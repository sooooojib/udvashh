"use server";

import { updateTag } from "next/cache";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { cacheTags } from "@/lib/db/cache-tags";
import { getCachedUserAttempts, getCachedUserMistakes, type UserAttempt } from "@/lib/db/cached-catalog";
import { getCachedExamQuestions } from "@/lib/db/cached-exams";
import { getAllExams, type ExamQuestion } from "@/lib/exams";
import { isCorrectAnswer, mistakeKey, type MistakeItem } from "@/lib/exam-answers";

export interface ExamAttempt {
  id: string;
  userId: string;
  examId: string;
  score: number;
  totalQuestions: number;
  selectedAnswers: Record<string, string>;
  completedAt: string;
}

/**
 * Saves or updates a user's exam attempt in Neon Database, and puts the wrong
 * answers in their Mistake Notebook. Skipped questions are not mistakes.
 */
export async function submitExamAttempt(
  examId: string,
  score: number,
  totalQuestions: number,
  selectedAnswers: Record<string | number, string>
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Unauthorized" };
    }

    const answersJson = JSON.stringify(selectedAnswers);

    const wrong: { number: number; answer: string }[] = [];
    const right: number[] = [];
    for (const q of getAllExams().find((e) => e.id === examId)?.questions ?? []) {
      const answer = selectedAnswers[q.number];
      if (!answer) continue;
      if (isCorrectAnswer(q, answer)) right.push(q.number);
      else wrong.push({ number: q.number, answer });
    }

    // One request, and either everything is saved or nothing is
    await sql.transaction([
      sql`
      INSERT INTO exam_attempts (
        user_id,
        exam_id,
        score,
        total_questions,
        selected_answers,
        completed_at,
        updated_at
      ) VALUES (
        ${session.id},
        ${examId},
        ${score},
        ${totalQuestions},
        ${answersJson}::jsonb,
        NOW(),
        NOW()
      )
      ON CONFLICT (user_id, exam_id) DO UPDATE SET
        score = EXCLUDED.score,
        total_questions = EXCLUDED.total_questions,
        selected_answers = EXCLUDED.selected_answers,
        completed_at = NOW(),
        updated_at = NOW()
    `,
      sql`
      INSERT INTO exam_mistakes (user_id, exam_id, question_number, wrong_answer)
      SELECT ${session.id}::uuid, ${examId}::text, w.number, w.answer
      FROM jsonb_to_recordset(${JSON.stringify(wrong)}::jsonb) AS w(number int, answer text)
      ON CONFLICT (user_id, exam_id, question_number) DO UPDATE SET
        wrong_answer = EXCLUDED.wrong_answer,
        times_wrong = exam_mistakes.times_wrong + 1,
        solved_at = NULL,
        updated_at = NOW()
    `,
      sql`
      UPDATE exam_mistakes SET solved_at = NOW(), updated_at = NOW()
      WHERE user_id = ${session.id} AND exam_id = ${examId} AND solved_at IS NULL
        AND question_number IN (SELECT jsonb_array_elements_text(${JSON.stringify(right)}::jsonb)::int)
    `,
    ]);

    updateTag(cacheTags.userAttempts(session.id));
    updateTag(cacheTags.userMistakes(session.id));

    return { success: true };
  } catch (err) {
    console.error("[Neon] Failed to save exam attempt:", err);
    return { success: false, error: (err as Error).message };
  }
}

/**
 * Retrieves all exam attempts for the currently logged-in user.
 */
export async function getUserExamAttempts(): Promise<Record<string, UserAttempt>> {
  try {
    const session = await getSession();
    if (!session) return {};
    return await getCachedUserAttempts(session.id);
  } catch (err) {
    console.error("[Neon] Failed to fetch user exam attempts:", err);
    return {};
  }
}

/**
 * Loads questions for a single exam on demand, so the /exams page does not embed
 * 5 MB of question JSON.
 */
export async function getExamQuestions(examId: string): Promise<ExamQuestion[]> {
  const session = await getSession();
  if (!session) return [];
  return getCachedExamQuestions(examId);
}

/** The logged-in user's Mistake Notebook, without the question text. */
export async function getUserMistakes(): Promise<MistakeItem[]> {
  const session = await getSession();
  if (!session) return [];
  try {
    const exams = new Map(getAllExams().map((e) => [e.id, e]));
    return (await getCachedUserMistakes(session.id)).flatMap((m) => {
      const exam = exams.get(m.examId);
      if (!exam?.questions.some((q) => q.number === m.number)) return [];
      return [{ ...m, examTitle: exam.title, subject: exam.subject }];
    });
  } catch (err) {
    console.error("[Neon] Failed to fetch mistakes:", err);
    return [];
  }
}

const MAX_QUESTIONS = 20;

/** Question text for the mistakes on screen, keyed by mistakeKey(). */
export async function getMistakeQuestions(
  wanted: { examId: string; number: number }[]
): Promise<Record<string, ExamQuestion>> {
  const session = await getSession();
  if (!session) return {};
  const items = wanted.slice(0, MAX_QUESTIONS);
  const examIds = [...new Set(items.map((m) => m.examId))];
  const questions = new Map(
    await Promise.all(examIds.map(async (id) => [id, await getCachedExamQuestions(id)] as const))
  );
  return Object.fromEntries(
    items.flatMap((m) => {
      const question = questions.get(m.examId)?.find((q) => q.number === m.number);
      return question ? [[mistakeKey(m), question]] : [];
    })
  );
}

/** Saves one answer given in the Mistake Notebook. A right answer marks it solved. */
export async function answerMistake(
  examId: string,
  number: number,
  answer: string
): Promise<{ success: boolean }> {
  const session = await getSession();
  const question = getAllExams()
    .find((e) => e.id === examId)
    ?.questions.find((q) => q.number === number);
  if (!session || !question || !/^[A-D]$/.test(answer)) return { success: false };

  try {
    if (isCorrectAnswer(question, answer)) {
      await sql`
        UPDATE exam_mistakes SET solved_at = NOW(), updated_at = NOW()
        WHERE user_id = ${session.id} AND exam_id = ${examId} AND question_number = ${number}
      `;
    } else {
      await sql`
        UPDATE exam_mistakes
        SET wrong_answer = ${answer}, times_wrong = times_wrong + 1, solved_at = NULL, updated_at = NOW()
        WHERE user_id = ${session.id} AND exam_id = ${examId} AND question_number = ${number}
      `;
    }
    // Not expireTagQuietly: coming back to this page must not show the old list
    updateTag(cacheTags.userMistakes(session.id));
    return { success: true };
  } catch (err) {
    console.error("[Neon] Failed to save mistake answer:", err);
    return { success: false };
  }
}

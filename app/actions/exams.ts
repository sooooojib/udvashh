"use server";

import { updateTag } from "next/cache";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { cacheTags } from "@/lib/db/cache-tags";
import { getCachedUserAttempts, type UserAttempt } from "@/lib/db/cached-catalog";
import { getCachedExamQuestions } from "@/lib/db/cached-exams";
import type { ExamQuestion } from "@/lib/exams";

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
 * Saves or updates a user's exam attempt in Neon Database.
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

    await sql`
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
    `;

    updateTag(cacheTags.userAttempts(session.id));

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

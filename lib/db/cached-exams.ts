// Separate from cached-catalog.ts so pages without exams do not load the 5 MB exams.json.
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { cacheTags } from "@/lib/db/cache-tags";
import { getAllExams, type ExamQuestion } from "@/lib/exams";

const WEEK = 60 * 60 * 24 * 7;

/**
 * One exam's questions from Neon, which has image edits made on the site. Falls
 * back to exams.json. The key includes a hash of the exam's JSON so re-scraped
 * content is picked up; import it into Neon before deploying.
 */
export async function getCachedExamQuestions(examId: string): Promise<ExamQuestion[]> {
  const exam = getAllExams().find((e) => e.id === examId);
  if (!exam) return [];

  const contentHash = createHash("sha1").update(JSON.stringify(exam.questions)).digest("hex");
  try {
    return await unstable_cache(
      async () => {
        const rows = await sql`SELECT questions FROM exams WHERE id = ${examId} LIMIT 1`;
        // Throw so the fallback is not cached
        if (!Array.isArray(rows[0]?.questions)) throw new Error("Exam not found in Neon");
        return rows[0].questions as ExamQuestion[];
      },
      ["exam-questions", examId, contentHash],
      { revalidate: WEEK, tags: [cacheTags.exam(examId)] }
    )();
  } catch (err) {
    console.warn(`[Neon] Failed to fetch questions for ${examId}, falling back to local:`, err);
    return exam.questions;
  }
}

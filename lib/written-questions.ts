import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { cacheTags } from "@/lib/db/cache-tags";

export type WrittenQuestion = {
  id: number;
  /** As printed, e.g. "৪৫তম বিসিএস" or "43rd BCS" */
  bcs: string[];
  number: string;
  /** Printed page of the book */
  page: number;
  section: string;
  /** Markdown with \( \) maths, as printed */
  question: string;
  /** Empty when the book gives no solution */
  solution: string;
  /** Multi-part questions: the part before the sub-questions, shown above the solution */
  intro?: string;
  /** Fits no class topic; shown under the subject's last class */
  extra?: boolean;
  /** Set when the subject is sorted by hand */
  topic?: string;
  /** The BCS exam it came in, as a number */
  exam?: number | null;
};

export type WrittenClassQuestions = {
  classTitle: string;
  questions: WrittenQuestion[];
  /** Hand-sorted subjects only: the written exams that are counted, oldest first */
  exams?: number[];
  topics?: { id: string; name: string; hint: string }[];
};

// The upload script cannot clear this cache. Change UPLOADED and publish after an upload
// to show it at once; otherwise it shows within a day.
const DAY = 60 * 60 * 24;
const UPLOADED = "2026-12-18h";

const fromNeon = unstable_cache(
  async (slug: string): Promise<WrittenClassQuestions | null> => {
    const rows = await sql`SELECT data FROM written_class_questions WHERE slug = ${slug}`;
    return (rows[0]?.data as WrittenClassQuestions) ?? null;
  },
  ["written-class-questions", UPLOADED],
  { revalidate: DAY, tags: [cacheTags.bcsQuestions] }
);

/** Past BCS written questions for a class, or null. Check canSeeBcsQuestions first. */
export async function getWrittenClassQuestions(videoTitle: string): Promise<WrittenClassQuestions | null> {
  const slug = videoTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return null;
  try {
    // git ignores data/private, so only the computer that made the files has them
    let data: WrittenClassQuestions | null;
    try {
      const file = await readFile(path.join(process.cwd(), "data", "private", "written-questions", `${slug}.json`), "utf8");
      data = JSON.parse(file) as WrittenClassQuestions;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = await fromNeon(slug);
    }
    return data?.classTitle === videoTitle && data.questions.length ? data : null;
  } catch (error) {
    // The class page must still open
    console.error("Could not read written questions:", error);
    return null;
  }
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { cacheTags } from "@/lib/db/cache-tags";
import type { BcsClassQuestions } from "./bcs-trend";

// The upload script cannot clear this cache. Change UPLOADED and publish after an upload
// to show it at once; otherwise it shows within a day.
const DAY = 60 * 60 * 24;
const UPLOADED = "2026-12-17b";

// git ignores data/private, so only the computer that made the questions has the files
const readPrivate = async (folder: string, name: string) => {
  try {
    return await readFile(path.join(process.cwd(), "data", "private", folder, name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
};

const classFromNeon = unstable_cache(
  async (slug: string): Promise<BcsClassQuestions | null> => {
    const rows = await sql`SELECT data FROM bcs_class_questions WHERE slug = ${slug}`;
    return (rows[0]?.data as BcsClassQuestions) ?? null;
  },
  ["bcs-class-questions", UPLOADED],
  { revalidate: DAY, tags: [cacheTags.bcsQuestions] }
);

const imageFromNeon = unstable_cache(
  async (name: string): Promise<string | null> => {
    const rows = await sql`SELECT png_base64 FROM bcs_question_images WHERE name = ${name}`;
    return (rows[0]?.png_base64 as string) ?? null;
  },
  ["bcs-question-image", UPLOADED],
  { revalidate: DAY, tags: [cacheTags.bcsQuestions] }
);

/** Past BCS questions for a class, or null when there are none. Check canSeeBcsQuestions first. */
export async function getBcsClassQuestions(videoTitle: string): Promise<BcsClassQuestions | null> {
  const slug = videoTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return null;
  try {
    const file = await readPrivate("bcs-questions", `${slug}.json`);
    const data = file ? (JSON.parse(file.toString("utf8")) as BcsClassQuestions) : await classFromNeon(slug);
    return data?.classTitle === videoTitle ? data : null;
  } catch (error) {
    // The class page must still open
    console.error("Could not read BCS questions:", error);
    return null;
  }
}

/** The PNG of a question, or null. `name` must already be checked: it becomes part of a file path. */
export async function getBcsImage(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const file = await readPrivate("bcs-images", name);
  if (file) return new Uint8Array(file);
  const base64 = await imageFromNeon(name);
  return base64 ? new Uint8Array(Buffer.from(base64, "base64")) : null;
}

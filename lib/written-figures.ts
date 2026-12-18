import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { cacheTags } from "@/lib/db/cache-tags";
import { WRITTEN_IMAGE_NAME } from "@/lib/written-questions";
import type { FigureCrop } from "@/lib/written-figure-crop";

/**
 * Crops of the written-book pictures that the owner set on the site. A crop is a box on the page scan;
 * the site shows that part of the scan instead of the picture. Removing the crop brings the picture back.
 * Check canSeeBcsQuestions (to read) or isSiteAdmin (to change) first.
 */

// Same marker as lib/written-questions.ts: change it after an upload
const DAY = 60 * 60 * 24;
const UPLOADED = "2026-12-19c";

export const SCAN_PAGE = /^p\d{4}$/;

const isCrop = (c: unknown): c is FigureCrop =>
  Array.isArray(c) && c.length === 4 && c.every((v) => typeof v === "number" && v >= 0 && v <= 1000) && c[2] - c[0] >= 5 && c[3] - c[1] >= 5;

const scanFromNeon = unstable_cache(
  async (page: string): Promise<string | null> => {
    const rows = await sql`SELECT jpeg_base64 FROM written_page_scans WHERE page = ${page}`;
    return (rows[0]?.jpeg_base64 as string) ?? null;
  },
  ["written-page-scan", UPLOADED],
  { revalidate: DAY, tags: [cacheTags.bcsQuestions] }
);

/** The page scan a crop is taken from (1400 px wide JPEG) */
export async function getPageScan(page: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!SCAN_PAGE.test(page)) return null;
  try {
    return new Uint8Array(await readFile(path.join(process.cwd(), "data", "private", "written-bank", "web-scans", `${page}.jpg`)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const base64 = await scanFromNeon(page);
  return base64 ? new Uint8Array(Buffer.from(base64, "base64")) : null;
}

/** Every crop set on the site. Not cached: a saved crop shows at once. */
export async function getFigureCrops(): Promise<Record<string, FigureCrop>> {
  try {
    const rows = await sql`SELECT name, crop FROM written_figure_crops`;
    return Object.fromEntries(rows.filter((r) => isCrop(r.crop)).map((r) => [r.name as string, r.crop as FigureCrop]));
  } catch (error) {
    // No table yet, or the database is away: the pictures show as cut from the book
    console.error("Could not read picture crops:", error);
    return {};
  }
}

/** The box the picture was first cut with, to start the editor from */
export async function getOriginalCrop(name: string): Promise<FigureCrop | null> {
  if (!WRITTEN_IMAGE_NAME.test(name)) return null;
  const rows = await sql`SELECT crop FROM written_question_images WHERE name = ${name}`;
  return isCrop(rows[0]?.crop) ? (rows[0].crop as FigureCrop) : null;
}

export async function saveFigureCrop(name: string, crop: unknown): Promise<FigureCrop> {
  if (!WRITTEN_IMAGE_NAME.test(name)) throw new Error("Bad picture name");
  if (!isCrop(crop)) throw new Error("Bad box");
  const box = crop.map((v) => Math.round(v * 10) / 10) as FigureCrop;
  await sql`INSERT INTO written_figure_crops (name, crop) VALUES (${name}, ${JSON.stringify(box)}::jsonb)
            ON CONFLICT (name) DO UPDATE SET crop = EXCLUDED.crop, updated_at = NOW()`;
  return box;
}

export async function removeFigureCrop(name: string): Promise<void> {
  if (!WRITTEN_IMAGE_NAME.test(name)) throw new Error("Bad picture name");
  await sql`DELETE FROM written_figure_crops WHERE name = ${name}`;
}

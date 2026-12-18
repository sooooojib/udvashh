import { sql } from "@/lib/db";
import { WRITTEN_IMAGE_NAME } from "@/lib/written-questions";
import { pageToPicture, pictureToPage, type FigureCrop } from "@/lib/written-figure-crop";

/**
 * Crops of the written-book pictures that the owner set on the site. The site shows that part of the picture;
 * removing the crop shows the whole picture again. A crop is saved as a box on the book page (so it stays right
 * when the pictures are cut again) and is handed to the page as a box on the picture.
 * Check canSeeBcsQuestions (to read) or isSiteAdmin (to change) first.
 */

const isCrop = (c: unknown): c is FigureCrop =>
  Array.isArray(c) && c.length === 4 && c.every((v) => typeof v === "number" && v >= 0 && v <= 1000) && c[2] - c[0] >= 5 && c[3] - c[1] >= 5;

/** Every crop set on the site, as a box on its picture. Not cached: a saved crop shows at once. */
export async function getFigureCrops(): Promise<Record<string, FigureCrop>> {
  try {
    const rows = await sql`SELECT c.name, c.crop, i.crop AS picture
                           FROM written_figure_crops c JOIN written_question_images i ON i.name = c.name`;
    const out: Record<string, FigureCrop> = {};
    for (const r of rows) {
      if (!isCrop(r.crop) || !isCrop(r.picture)) continue;
      const crop = pageToPicture(r.crop, r.picture);
      if (isCrop(crop)) out[r.name as string] = crop;   // a crop that no longer overlaps the picture is left out
    }
    return out;
  } catch (error) {
    // The database is away: the pictures show whole
    console.error("Could not read picture crops:", error);
    return {};
  }
}

/** Save a crop given as a box on the picture. Returns it as the page will show it. */
export async function saveFigureCrop(name: string, crop: unknown): Promise<FigureCrop> {
  if (!WRITTEN_IMAGE_NAME.test(name)) throw new Error("Bad picture name");
  if (!isCrop(crop)) throw new Error("Bad box");
  const rows = await sql`SELECT crop FROM written_question_images WHERE name = ${name}`;
  const picture = rows[0]?.crop;
  if (!isCrop(picture)) throw new Error("No such picture");
  const onPage = pictureToPage(crop, picture);
  await sql`INSERT INTO written_figure_crops (name, crop) VALUES (${name}, ${JSON.stringify(onPage)}::jsonb)
            ON CONFLICT (name) DO UPDATE SET crop = EXCLUDED.crop, updated_at = NOW()`;
  return pageToPicture(onPage, picture);
}

export async function removeFigureCrop(name: string): Promise<void> {
  if (!WRITTEN_IMAGE_NAME.test(name)) throw new Error("Bad picture name");
  await sql`DELETE FROM written_figure_crops WHERE name = ${name}`;
}

/** How the owner set a picture on the site: its width in pixels (none: the standard size) and how many lines it was moved (+ down, - up). */
export type FigureLayout = { width?: number; shift?: number };

/** Every picture size and line move set on the site. Not cached: a change shows at once. */
export async function getFigureLayouts(): Promise<Record<string, FigureLayout>> {
  try {
    const rows = await sql`SELECT name, width, shift FROM written_figure_layout`;
    const out: Record<string, FigureLayout> = {};
    for (const r of rows) {
      const layout: FigureLayout = {};
      if (typeof r.width === "number" && r.width > 0) layout.width = r.width;
      if (typeof r.shift === "number" && r.shift !== 0) layout.shift = r.shift;
      if (layout.width || layout.shift) out[r.name as string] = layout;
    }
    return out;
  } catch (error) {
    console.error("Could not read picture sizes:", error);
    return {};
  }
}

/** Save a picture's width (null: back to the standard size) and line move. */
export async function saveFigureLayout(name: string, width: unknown, shift: unknown): Promise<FigureLayout> {
  if (!WRITTEN_IMAGE_NAME.test(name)) throw new Error("Bad picture name");
  const w = width === null || width === undefined ? null : Number(width);
  const s = Number(shift ?? 0);
  if (w !== null && (!Number.isInteger(w) || w < 60 || w > 1400)) throw new Error("Bad width");
  if (!Number.isInteger(s) || Math.abs(s) > 200) throw new Error("Bad move");
  if (w === null && s === 0) {
    await sql`DELETE FROM written_figure_layout WHERE name = ${name}`;
    return {};
  }
  await sql`INSERT INTO written_figure_layout (name, width, shift) VALUES (${name}, ${w}, ${s})
            ON CONFLICT (name) DO UPDATE SET width = EXCLUDED.width, shift = EXCLUDED.shift, updated_at = NOW()`;
  return { ...(w ? { width: w } : {}), ...(s ? { shift: s } : {}) };
}

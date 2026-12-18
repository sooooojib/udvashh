import { promises as fs } from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";

/**
 * Crop tool for the written-book pictures. The page scans and pictures live only in
 * data/private on the admin's own computer (never on GitHub or Vercel), so the tool
 * only works when the site runs locally with `npm run dev`.
 */
const ROOT = process.cwd();
const FIGURES = path.join(ROOT, "data/private/written-figures");
const SCANS = path.join(ROOT, "data/private/written-bank/hires");
const QUESTIONS = path.join(ROOT, "data/private/written-questions");
const CROP_ONE = path.join(ROOT, "scripts/written-classes/figures/crop_one.py");

/** "p0306-1.png" (one picture) or "p0702-g7-11.png" (several pictures joined), so a name cannot leave the folder */
export const PICTURE_NAME = /^p\d{4}-(\d{1,2}|g\d{1,2}-\d{1,2})\.png$/;
export const SCAN_NAME = /^p\d{4}$/;

import type { FigureCrop } from "@/lib/written-figure-crop";

export type Crop = FigureCrop; // ymin, xmin, ymax, xmax, 0-1000 of the page

export interface CropItem {
  name: string;
  page: number;
  desc: string;
  crop: Crop;
  hand: boolean;
  /** No box was found: draw one; the questions show it once it is saved and the pictures are rebuilt */
  todo: boolean;
  questions: number[];
}

export async function figureCropAvailable(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development") return false;
  try {
    await fs.access(path.join(FIGURES, "index.json"));
    await fs.access(SCANS);
    return true;
  } catch {
    return false;
  }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

type IndexEntry = { page: number; desc: string; crop?: Crop; hand?: boolean; todo?: boolean };

/** Every picture the written questions show, with the questions that show it */
export async function listCropItems(): Promise<CropItem[]> {
  const index = await readJson<Record<string, IndexEntry>>(path.join(FIGURES, "index.json"), {});
  const groups = await readJson<Record<string, IndexEntry>>(path.join(FIGURES, "groups.json"), {});
  const used = new Map<string, Set<number>>();
  const texts: [number, string][] = [];
  for (const file of await fs.readdir(QUESTIONS)) {
    if (!file.endsWith(".json")) continue;
    const data = await readJson<{ questions: { id: number; question: string; solution: string; intro?: string }[] }>(
      path.join(QUESTIONS, file),
      { questions: [] },
    );
    for (const q of data.questions) {
      const text = `${q.question}\n${q.solution}\n${q.intro ?? ""}`;
      texts.push([q.id, text]);
      for (const m of text.matchAll(/\(fig:([^)]+)\)/g)) {
        if (!used.has(m[1])) used.set(m[1], new Set());
        used.get(m[1])!.add(q.id);
      }
    }
  }
  const all = { ...index, ...groups };
  // Not cropped yet: found by its description, still in the questions as text
  for (const [name, entry] of Object.entries(index)) {
    if (!entry.todo) continue;
    used.set(name, new Set(texts.filter(([, t]) => t.includes(entry.desc)).map(([id]) => id)));
  }
  return [...used.entries()]
    .filter(([name]) => all[name]?.crop)
    .map(([name, ids]) => ({
      name,
      page: all[name].page,
      desc: all[name].desc,
      crop: all[name].crop!,
      hand: Boolean(all[name].hand),
      todo: Boolean(all[name].todo),
      questions: [...ids].sort((a, b) => a - b),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function readPicture(name: string): Promise<Buffer | null> {
  if (!PICTURE_NAME.test(name)) return null;
  return fs.readFile(path.join(FIGURES, name)).catch(() => null);
}

export async function readScan(page: string): Promise<Buffer | null> {
  if (!SCAN_NAME.test(page)) return null;
  return fs.readFile(path.join(SCANS, `${page}.jpg`)).catch(() => null);
}

/** Save a hand-set crop and cut the picture again; later rebuilds keep it (hand.json) */
export async function saveCrop(name: string, crop: Crop): Promise<void> {
  if (!PICTURE_NAME.test(name)) throw new Error("Bad picture name");
  if (crop.length !== 4 || crop.some((v) => !Number.isFinite(v) || v < 0 || v > 1000)) throw new Error("Bad box");
  await promisify(execFile)("python3", [CROP_ONE, name, ...crop.map(String)], { timeout: 60_000 });
}

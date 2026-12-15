import rawExams from "@/data/exams.json";

export interface ExamQuestion {
  number: number;
  question: string;
  questionImages?: string[];
  options?: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  optionImages?: {
    A?: string;
    B?: string;
    C?: string;
    D?: string;
  };
  correctAnswer?: "A" | "B" | "C" | "D";
  hasImage?: boolean;
  solution?: string;
  solutionImages?: string[];
  solutionPdfs?: string[];
  content?: string; // for written exams
}

export type ExamCategory = "daily" | "weekly" | "written";

export interface ExamItem {
  id: string;
  title: string;
  type: "MCQ" | "Written";
  category: ExamCategory;
  subject: string;
  dateTime: string;
  duration: string;
  course: string;
  pdfUrl?: string;
  totalQuestions: number;
  questions: ExamQuestion[];
}

export const SUBJECTS = [
  "General Science",
  "Bangladesh Affairs",
  "International Affairs",
  "Math",
  "Mental Ability",
  "English Language",
  "English Literature",
  "Bangla Language",
  "Bangla Literature",
  "ICT",
  "Ethics",
  "Geography",
] as const;

export type SubjectType = (typeof SUBJECTS)[number] | "Comprehensive";

export function getExamCategory(title: string, type?: string): ExamCategory {
  const t = title.toLowerCase();
  if (type === "Written" || t.includes("written") || t.includes("biweekly")) {
    return "written";
  }
  if (t.includes("weekly")) {
    return "weekly";
  }
  return "daily";
}

export function getExamSubject(title: string): SubjectType {
  const t = title.toLowerCase();
  if (t.includes("science")) return "General Science";
  if (t.includes("bangladesh affairs")) return "Bangladesh Affairs";
  if (t.includes("international affairs")) return "International Affairs";
  if (t.includes("math")) return "Math";
  if (t.includes("mental ability")) return "Mental Ability";
  if (t.includes("english literature")) return "English Literature";
  if (t.includes("english language") || t.includes("english")) return "English Language";
  if (t.includes("bangla literature")) return "Bangla Literature";
  if (t.includes("bangla language") || t.includes("bangla")) return "Bangla Language";
  if (t.includes("computer") || t.includes("ict")) return "ICT";
  if (t.includes("ethics")) return "Ethics";
  if (t.includes("geography")) return "Geography";
  return "Comprehensive";
}

let cachedExams: ExamItem[] | null = null;
let cachedDbExams: ExamItem[] | null = null;

export function getAllExams(): ExamItem[] {
  if (cachedExams) return cachedExams;

  cachedExams = (rawExams as any[]).map((e) => {
    const title = (e.title || "Exam").replace(/^Live\s*\n?/i, "").trim();
    const type = e.type === "Written" ? "Written" : "MCQ";
    const category = getExamCategory(title, type);
    const subject = getExamSubject(title);

    return {
      // Stored in exams.json. Never derive from array position: new exams are
      // added at the top, which would shift every ID and break saved attempts.
      id: e.id,
      title,
      type,
      category,
      subject,
      dateTime: e.dateTime || "",
      duration: e.duration || "15 min",
      course: e.course || "",
      pdfUrl: e.pdfUrl || undefined,
      totalQuestions: e.totalQuestions || e.questions?.length || 0,
      questions: e.questions || [],
    };
  });

  return cachedExams;
}

export async function getAllExamsFromDb(): Promise<ExamItem[]> {
  if (cachedDbExams) return cachedDbExams;

  try {
    const { sql } = await import("@/lib/db");
    const rows = await sql`
      SELECT id, title, category, subject, type, duration, date_time, course, pdf_url, total_questions, questions
      FROM exams
      ORDER BY id ASC
    `;

    if (rows && rows.length > 0) {
      cachedDbExams = rows.map((r: any) => ({
        id: r.id,
        title: r.title,
        category: r.category as ExamCategory,
        subject: r.subject,
        type: r.type as "MCQ" | "Written",
        duration: r.duration || "15 min",
        dateTime: r.date_time || "",
        course: r.course || "",
        pdfUrl: r.pdf_url || undefined,
        totalQuestions: r.total_questions || 0,
        questions: r.questions || [],
      }));

      // Sort numerically by id (e.g. exam-1, exam-2, ..., exam-100)
      cachedDbExams.sort((a, b) => {
        const numA = parseInt(a.id.replace(/\D/g, ""), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ""), 10) || 0;
        return numA - numB;
      });

      return cachedDbExams;
    }
  } catch (err) {
    console.warn("[Exams] Failed to fetch from Neon DB, falling back to local JSON:", err);
  }

  return getAllExams();
}

export function getExamStats() {
  const exams = getAllExams();
  let daily = 0;
  let weekly = 0;
  let written = 0;
  let totalQuestions = 0;

  for (const exam of exams) {
    if (exam.category === "daily") daily++;
    else if (exam.category === "weekly") weekly++;
    else if (exam.category === "written") written++;
    totalQuestions += exam.totalQuestions || exam.questions?.length || 0;
  }

  return {
    total: exams.length,
    daily,
    weekly,
    written,
    totalQuestions,
  };
}

/**
 * Normalizes a Live Class video title to a matching key (e.g. "bangladesh affairs-10", "bangla language-01")
 */
export function normalizeLiveClassToExamKey(title: string): string | null {
  const numMatch = title.match(/(\d+)\s*$/);
  if (!numMatch) return null;
  const num = parseInt(numMatch[1], 10);
  const padNum = String(num).padStart(2, "0");

  const t = title.toLowerCase();
  let subjectKey = "";
  if (t.includes("bengali language") || t.includes("bangla language")) subjectKey = "bangla language";
  else if (t.includes("bengali literature") || t.includes("bangla literature")) subjectKey = "bangla literature";
  else if (t.includes("english language")) subjectKey = "english language";
  else if (t.includes("english literature")) subjectKey = "english literature";
  else if (t.includes("mathematical reasoning") || t.includes("math")) subjectKey = "math";
  else if (t.includes("mental ability")) subjectKey = "mental ability";
  else if (t.includes("international affairs")) subjectKey = "international affairs";
  else if (t.includes("bangladesh affairs")) subjectKey = "bangladesh affairs";
  else if (t.includes("computer") || t.includes("ict")) subjectKey = "computer";
  else if (t.includes("general science") || t.includes("science")) subjectKey = "general science";
  else if (t.includes("geography")) subjectKey = "geography";
  else if (t.includes("ethics")) subjectKey = "ethics";

  if (!subjectKey) return null;
  return `${subjectKey}-${padNum}`;
}

/**
 * Normalizes a Daily Live Exam title to the same matching key format
 */
export function normalizeExamToKey(title: string): string | null {
  const numMatch = title.match(/(\d+)\s*$/);
  if (!numMatch) return null;
  const num = parseInt(numMatch[1], 10);
  const padNum = String(num).padStart(2, "0");

  const t = title.toLowerCase();
  let subjectKey = "";
  if (t.includes("bangla language") || t.includes("bengali language")) subjectKey = "bangla language";
  else if (t.includes("bangla literature") || t.includes("bengali literature")) subjectKey = "bangla literature";
  else if (t.includes("english language")) subjectKey = "english language";
  else if (t.includes("english literature")) subjectKey = "english literature";
  else if (t.includes("math")) subjectKey = "math";
  else if (t.includes("mental ability")) subjectKey = "mental ability";
  else if (t.includes("international affairs")) subjectKey = "international affairs";
  else if (t.includes("bangladesh affairs")) subjectKey = "bangladesh affairs";
  else if (t.includes("computer")) subjectKey = "computer";
  else if (t.includes("general science") || t.includes("science")) subjectKey = "general science";
  else if (t.includes("geography")) subjectKey = "geography";
  else if (t.includes("ethics")) subjectKey = "ethics";

  if (!subjectKey) return null;
  return `${subjectKey}-${padNum}`;
}

/**
 * Finds the corresponding Daily Live Exam for a given Live Class video title instantly in-memory
 */
export function getConnectedDailyExam(videoTitle: string): ExamItem | null {
  const key = normalizeLiveClassToExamKey(videoTitle);
  if (!key) return null;

  const exams = getAllExams();
  for (const exam of exams) {
    if (exam.category === "daily") {
      const examKey = normalizeExamToKey(exam.title);
      if (examKey === key) {
        return exam;
      }
    }
  }

  return null;
}

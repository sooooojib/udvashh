import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("❌ Error: Missing DATABASE_URL in environment.");
  process.exit(1);
}

const sql = neon(DATABASE_URL);

export function getExamCategory(title, type) {
  const t = (title || "").toLowerCase();
  if (type === "Written" || t.includes("written") || t.includes("biweekly")) {
    return "written";
  }
  if (t.includes("weekly")) {
    return "weekly";
  }
  return "daily";
}

export function getExamSubject(title) {
  const t = (title || "").toLowerCase();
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

async function main() {
  console.log("🚀 Starting Neon Exams Migration...");

  // 1. Ensure uuid-ossp extension
  await sql`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`;

  // 2. Create exams table
  console.log("📦 Creating/verifying 'exams' table...");
  await sql`
    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      type TEXT NOT NULL,
      duration TEXT,
      date_time TEXT,
      course TEXT,
      pdf_url TEXT,
      total_questions INTEGER NOT NULL,
      questions JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_exams_category ON exams(category)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_exams_subject ON exams(subject)`;

  // 3. Create exam_attempts table
  console.log("📦 Creating/verifying 'exam_attempts' table...");
  await sql`
    CREATE TABLE IF NOT EXISTS exam_attempts (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
      exam_id TEXT REFERENCES exams(id) ON DELETE CASCADE NOT NULL,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      selected_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
      completed_at TIMESTAMPTZ DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, exam_id)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_id ON exam_attempts(user_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_exam_attempts_exam_id ON exam_attempts(exam_id)`;

  // 4. Read exams.json
  const dataPath = path.join(__dirname, "../data/exams.json");
  console.log(`📖 Reading exam dataset from: ${dataPath}`);
  const rawExams = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  console.log(`📊 Found ${rawExams.length} exams in data/exams.json.`);

  // IDs are permanent: exam_attempts rows reference them
  const ids = rawExams.map((e) => e.id);
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
    throw new Error("Every exam in data/exams.json needs a unique, permanent 'id'.");
  }

  // Admins upload, resize and delete images on the site, which only updates Neon.
  // Keep those edits: any image field already present in Neon wins (an empty one
  // means the image was deleted). Pass --overwrite-images to use the JSON instead.
  const IMAGE_FIELDS = ["questionImages", "solutionImages", "optionImages"];
  const siteImages = new Map();
  if (!process.argv.includes("--overwrite-images")) {
    const rows = await sql`
      SELECT e.id, q->>'number' AS number,
        q->'questionImages' AS "questionImages",
        q->'solutionImages' AS "solutionImages",
        q->'optionImages' AS "optionImages",
        q->'hasImage' AS "hasImage"
      FROM exams e, jsonb_array_elements(e.questions) q
      WHERE q ?| ${IMAGE_FIELDS}::text[]
    `;
    for (const row of rows) siteImages.set(`${row.id}:${row.number}`, row);
    console.log(`🖼️  Keeping image data for ${siteImages.size} questions already in Neon.`);
  }

  const withSiteImages = (examId, question) => {
    const saved = siteImages.get(`${examId}:${question.number}`);
    if (!saved) return question;
    const merged = { ...question };
    for (const field of [...IMAGE_FIELDS, "hasImage"]) {
      if (saved[field] !== null) merged[field] = saved[field];
    }
    return merged;
  };

  // 5. Batch insert / upsert into Neon
  console.log("⏳ Uploading exams to Neon Database...");
  let uploaded = 0;
  let changed = 0;

  for (let i = 0; i < rawExams.length; i++) {
    const e = rawExams[i];
    const id = e.id;
    const title = (e.title || "Exam").replace(/^Live\s*\n?/i, "").trim();
    const type = e.type === "Written" ? "Written" : "MCQ";
    const category = getExamCategory(title, type);
    const subject = getExamSubject(title);
    const duration = e.duration || "15 min";
    const dateTime = e.dateTime || "";
    const course = e.course || "";
    const pdfUrl = e.pdfUrl || null;
    const questions = (e.questions || []).map((q) => withSiteImages(id, q));
    const totalQuestions = e.totalQuestions || questions.length || 0;

    const written = await sql`
      INSERT INTO exams (
        id,
        title,
        category,
        subject,
        type,
        duration,
        date_time,
        course,
        pdf_url,
        total_questions,
        questions,
        updated_at
      ) VALUES (
        ${id},
        ${title},
        ${category},
        ${subject},
        ${type},
        ${duration},
        ${dateTime},
        ${course},
        ${pdfUrl},
        ${totalQuestions},
        ${JSON.stringify(questions)}::jsonb,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        category = EXCLUDED.category,
        subject = EXCLUDED.subject,
        type = EXCLUDED.type,
        duration = EXCLUDED.duration,
        date_time = EXCLUDED.date_time,
        course = EXCLUDED.course,
        pdf_url = EXCLUDED.pdf_url,
        total_questions = EXCLUDED.total_questions,
        questions = EXCLUDED.questions,
        updated_at = NOW()
      WHERE (
        exams.title, exams.category, exams.subject, exams.type, exams.duration, exams.date_time,
        exams.course, exams.pdf_url, exams.total_questions, exams.questions
      ) IS DISTINCT FROM (
        EXCLUDED.title, EXCLUDED.category, EXCLUDED.subject, EXCLUDED.type, EXCLUDED.duration, EXCLUDED.date_time,
        EXCLUDED.course, EXCLUDED.pdf_url, EXCLUDED.total_questions, EXCLUDED.questions
      )
      RETURNING id
    `;
    changed += written.length;

    uploaded++;
    if (uploaded % 20 === 0 || uploaded === rawExams.length) {
      console.log(`✅ Checked ${uploaded} / ${rawExams.length} exams (${changed} new or changed)...`);
    }
  }

  // 6. Verify count in Neon
  const countResult = await sql`SELECT count(*)::int as count FROM exams`;
  const byCategory = await sql`
    SELECT category, count(*)::int as count FROM exams GROUP BY category ORDER BY count DESC
  `;

  console.log("\n🎉 Migration completed successfully!");
  console.log(`📊 Total exams in Neon: ${countResult[0].count}`);
  console.log("📂 Breakdown by category:", byCategory);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});

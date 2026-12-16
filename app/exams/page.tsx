import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth/session";
import { getAllExams } from "@/lib/exams";
import { getUserExamAttempts, getUserMistakes } from "@/app/actions/exams";
import { ExamHub } from "@/components/exams/exam-hub";
import { ExamProgressBars } from "@/components/exams/exam-progress-bars";
import { GraduationCap, NotebookPen } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Live Exams | অবনতি",
  description: "Comprehensive BCS preliminary & written live exams with official solutions.",
};

export default async function ExamsPage() {
  const session = await getSession();
  if (!session) redirect("/login?redirectTo=/exams");

  const [exams, userAttempts, mistakes] = await Promise.all([
    getAllExams(),
    getUserExamAttempts(),
    getUserMistakes(),
  ]);

  // Strip massive 4,343 questions array from initial list payload (drops page HTML from 5.09 MB to ~15 KB!)
  // Questions for a specific exam are fetched on-demand when a user clicks to view/take the exam.
  const examSummaries = exams.map(({ questions, ...summary }) => ({
    ...summary,
    questions: [],
  }));

  const toSolve = mistakes.filter((m) => !m.solved).length;

  const adminEmail = process.env.ADMIN_EMAIL;
  const isOwner =
    process.env.NODE_ENV !== "production" ||
    (adminEmail
      ? adminEmail
          .split(",")
          .map((e) => e.trim().toLowerCase())
          .includes(session.email?.toLowerCase() || "")
      : true);

  return (
    <main className="flex-1 px-3.5 sm:px-5 lg:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto w-full space-y-6 sm:space-y-8 min-h-[calc(100dvh-4rem)] animate-page-enter overflow-x-hidden">
      {/* Academic Page Header: Deep Burgundy (#881337) Icon & Clean Heading */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[#881337] text-white shadow-xs dark:bg-[#881337] dark:text-[#FFF1F2]">
          <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#881337] dark:text-[#FFE4E6] py-1">
          Live Exams
        </h1>
        <Link
          href="/exams/mistakes"
          className="ml-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#881337]/25 bg-[#FFF1F2] px-3 sm:px-4 text-xs sm:text-sm font-bold text-[#881337] transition-colors hover:border-[#881337]/50 dark:border-[#881337]/40 dark:bg-[#881337]/20 dark:text-[#FDA4AF] dark:hover:border-[#FDA4AF]/50"
        >
          <NotebookPen className="h-4 w-4 shrink-0" />
          <span>
            <span className="hidden sm:inline">Mistake </span>Notebook
          </span>
          {toSolve > 0 && (
            <span className="rounded-full bg-[#881337] px-2 py-0.5 text-[11px] tabular-nums text-white">{toSolve}</span>
          )}
        </Link>
      </div>

      {/* Progress bars — Daily / Weekly / Written completion overview */}
      <ExamProgressBars initialExams={examSummaries} userAttempts={userAttempts} />

      {/* Interactive Exam Hub */}
      <ExamHub
        initialExams={examSummaries}
        initialUserAttempts={userAttempts}
        isAdmin={isOwner}
      />
    </main>
  );
}

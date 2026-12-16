import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { getUserMistakes } from "@/app/actions/exams";
import { MistakeNotebook } from "@/components/exams/mistake-notebook";

export const metadata: Metadata = {
  title: "Mistake Notebook | অবনতি",
  description: "Solve the exam questions you got wrong until you get them right.",
};

export default async function MistakesPage() {
  const session = await getSession();
  if (!session) redirect("/login?redirectTo=/exams/mistakes");

  const mistakes = await getUserMistakes();

  return (
    <main className="flex-1 px-3.5 sm:px-5 lg:px-6 py-6 sm:py-8 max-w-[62rem] mx-auto w-full space-y-6 min-h-[calc(100dvh-4rem)] animate-page-enter">
      <div>
        <Link
          href="/exams"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-[#881337] dark:hover:text-[#FDA4AF]"
        >
          <ArrowLeft className="h-4 w-4" />
          Live Exams
        </Link>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#881337] dark:text-[#FFE4E6] py-1">
          Mistake Notebook
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Questions you got wrong. Answer one correctly and it moves to Solved.
        </p>
      </div>
      <MistakeNotebook initialMistakes={mistakes} />
    </main>
  );
}

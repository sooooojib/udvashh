"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { ArrowRight, FileQuestion, Landmark, ListChecks } from "lucide-react";
import type { BcsClassQuestions, OptionKey } from "@/lib/bcs-trend";

const BcsQuestionsModal = dynamic(() => import("./bcs-questions-modal").then((m) => m.BcsQuestionsModal), {
  ssr: false,
});

const chip =
  "inline-flex items-center gap-1 rounded-lg border border-border/40 bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground dark:bg-black/40 dark:text-[#9AA7AE]";

/** The small box on the class page. Everything else is in the window it opens. */
export function BcsQuestionsCard({ data }: { data: BcsClassQuestions }) {
  const [open, setOpen] = React.useState(false);
  // Kept here so closing the window does not lose the answers
  const [answers, setAnswers] = React.useState<Record<string, OptionKey>>({});
  const [checked, setChecked] = React.useState<Record<string, boolean>>({});
  const button = React.useRef<HTMLButtonElement>(null);

  return (
    <>
      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#881337]/20 bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-[#881337]/30 dark:bg-[#111820]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#881337] text-white">
            <Landmark className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-heading text-base font-bold tracking-tight sm:text-lg">BCS Questions</h3>
            <div className="flex flex-wrap gap-2">
              <span className={chip}>
                <FileQuestion className="h-3 w-3 text-[#BE123C] dark:text-[#FDA4AF]" />
                {data.questions.length} past questions
              </span>
              <span className={chip}>
                <ListChecks className="h-3 w-3 text-[#BE123C] dark:text-[#FDA4AF]" />
                {data.topics.length} topics
              </span>
            </div>
          </div>
        </div>
        <button
          ref={button}
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#881337] px-5 text-sm font-bold text-white transition-colors hover:bg-[#BE123C]"
        >
          Open questions
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <BcsQuestionsModal
          data={data}
          answers={answers}
          setAnswers={setAnswers}
          checked={checked}
          setChecked={setChecked}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}

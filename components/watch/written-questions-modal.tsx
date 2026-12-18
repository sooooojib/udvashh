"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { describePattern, rateImportance, type Importance } from "@/lib/bcs-trend";
import type { WrittenClassQuestions, WrittenQuestion } from "@/lib/written-questions";
import { WrittenMarkdown } from "./written-markdown";

const tagChip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-[#881337]/15 bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#881337] dark:border-[#881337]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]";
const plainChip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-[#1F2C34] dark:bg-black/40 dark:text-[#9AA7AE]";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"} BCS`;

function Question({ q }: { q: WrittenQuestion }) {
  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5 dark:border-[#1F2C34] dark:bg-[#111820]">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {q.number && <span className={plainChip}>প্রশ্ন {q.number}</span>}
        {!q.bcs.length && q.exam && <span className={tagChip}>{ordinal(q.exam)}</span>}
        {q.bcs.map((b) => (
          <span key={b} className={tagChip}>
            {b}
          </span>
        ))}
        <span className={plainChip}>বইয়ের পৃষ্ঠা {q.page}</span>
        {q.section && (
          <span title={q.section} className={cn(plainChip, "max-w-[18rem] truncate")}>
            {q.section}
          </span>
        )}
      </div>
      <div className="space-y-2 text-sm sm:text-base">
        {q.parts.map((p, i) => (
          <div key={i} className="space-y-1">
            {p.heading && (
              <div className="font-semibold text-foreground">
                <WrittenMarkdown text={p.heading} />
              </div>
            )}
            {p.markdown && <WrittenMarkdown text={p.markdown} />}
          </div>
        ))}
      </div>
    </article>
  );
}

const IMPORTANCE: Record<Importance, string> = {
  High: "border-[#BE123C]/30 bg-[#FFF1F2] text-[#BE123C] dark:border-[#FB7185]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]",
  Medium: "border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  Low: "border-sky-500/30 bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400",
  None: "border-border/40 bg-muted/60 text-muted-foreground dark:border-[#1F2C34] dark:bg-black/40",
};

/** Hand-sorted subjects: topics with how often they came, then the questions of each topic. */
function TopicView({ data }: { data: Required<Pick<WrittenClassQuestions, "exams" | "topics">> & WrittenClassQuestions }) {
  const { exams } = data;
  const trends = data.topics
    .map((t) => {
      const own = data.questions
        .filter((q) => q.topic === t.id)
        .sort((a, b) => (b.exam ?? 0) - (a.exam ?? 0) || a.id - b.id);
      const perExam = exams.map((e) => own.filter((q) => q.exam === e).length);
      const cameIn = perExam.filter(Boolean).length;
      const extra = t.id.startsWith("extra-");
      return {
        ...t,
        own,
        cameIn,
        extra,
        importance: rateImportance(cameIn, exams.length),
        pattern: extra ? "" : describePattern(perExam),
      };
    })
    .filter((t) => t.own.length)
    .sort((a, b) => Number(a.extra) - Number(b.extra) || b.cameIn - a.cameIn || b.own.length - a.own.length);
  const jump = (id: string) => document.getElementById(`wt-${id}`)?.scrollIntoView({ block: "start", behavior: "smooth" });

  return (
    <>
      <section className="rounded-2xl border border-border/60 p-4 sm:p-5 dark:border-[#1F2C34]">
        <h3 className="mb-1 font-heading text-base font-bold">Topics</h3>
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
          Counted: the {exams.length} written exams in the book ({exams.join(", ")}th BCS). High: came in at least half of
          them. Medium: at least a quarter. Low: less often.
        </p>
        <ul className="divide-y divide-border/60 dark:divide-[#1F2C34]">
          {trends.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => jump(t.id)}
                className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 py-2.5 text-left hover:text-[#881337] dark:hover:text-[#FDA4AF]"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.hint}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className={plainChip}>
                    {t.cameIn} of {exams.length} exams · {t.own.length} Qs
                  </span>
                  <span className={cn("rounded-md border px-2 py-0.5 text-[11px] font-bold", IMPORTANCE[t.importance])}>
                    {t.importance}
                  </span>
                </span>
              </button>
              {t.pattern && t.pattern !== "No clear change" && t.pattern !== "Too few to show a trend" && (
                <p className="pb-2 text-xs text-muted-foreground">{t.pattern}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
      {trends.map((t) => (
        <section key={t.id} id={`wt-${t.id}`} className="scroll-mt-4 space-y-4 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-base font-bold">{t.name}</h3>
            <span className={cn("rounded-md border px-2 py-0.5 text-[11px] font-bold", IMPORTANCE[t.importance])}>
              {t.importance}
            </span>
          </div>
          {t.own.map((q) => (
            <Question key={q.id} q={q} />
          ))}
        </section>
      ))}
    </>
  );
}

export function WrittenQuestionsModal({ data, onClose }: { data: WrittenClassQuestions; onClose: () => void }) {
  const body = React.useRef<HTMLDivElement>(null);
  const close = React.useRef(onClose);
  React.useEffect(() => {
    close.current = onClose;
  });

  // Stops the page behind from scrolling and the video from taking the keys
  React.useEffect(() => {
    const root = document.documentElement;
    document.body.dataset.modalOpen = "true";
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    body.current?.focus();
    const handleKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      delete document.body.dataset.modalOpen;
      root.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const inClass = data.questions.filter((q) => !q.extra);
  const extra = data.questions.filter((q) => q.extra);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Written Questions"
      data-modal-open="true"
      className="fixed inset-0 z-[999999] flex items-center justify-center bg-white/95 backdrop-blur-3xl sm:p-4 md:p-6 dark:bg-[#070B0E]/95"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex h-[100dvh] w-full max-w-[1100px] flex-col overflow-hidden border-border/80 bg-white shadow-2xl sm:h-[96vh] sm:rounded-3xl sm:border dark:border-[#1F2C34] dark:bg-[#0D1318]">
        <header className="shrink-0 space-y-2 px-4 py-3 sm:px-6 md:px-8 dark:bg-[#111820]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#881337]/15 bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-bold text-[#881337] dark:border-[#881337]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]">
                <FileText className="h-3 w-3" />
                Written Questions
              </span>
              <span className={plainChip}>{data.questions.length} Qs</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[#FFF1F2] hover:text-[#881337] dark:hover:bg-[#881337]/20 dark:hover:text-[#FDA4AF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <h2 className="truncate font-heading text-sm font-bold tracking-tight sm:text-base md:text-lg">{data.classTitle}</h2>
        </header>

        <div
          ref={body}
          tabIndex={-1}
          className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 py-5 outline-none sm:px-6 sm:py-7 md:px-8"
        >
          <div className="mx-auto max-w-[57rem] space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              From the written question bank book. The text was read from the page pictures by machine and checked; if
              something looks wrong, check the printed page shown on the question.
            </p>
            {data.exams && data.topics ? (
              <TopicView data={{ ...data, exams: data.exams, topics: data.topics }} />
            ) : (
              inClass.map((q) => <Question key={q.id} q={q} />)
            )}
            {!data.topics && extra.length > 0 && (
              <>
                <h3 className="pt-4 font-heading text-base font-bold">Not in any class ({extra.length})</h3>
                <p className="text-xs text-muted-foreground">
                  Written questions of this subject that no class topic covers, such as essays, letters and translations.
                </p>
                {extra.map((q) => (
                  <Question key={q.id} q={q} />
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WrittenClassQuestions, WrittenQuestion } from "@/lib/written-questions";
import { WrittenMarkdown } from "./written-markdown";

const tagChip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-[#881337]/15 bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#881337] dark:border-[#881337]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]";
const plainChip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:border-[#1F2C34] dark:bg-black/40 dark:text-[#9AA7AE]";

function Question({ q, open, toggle }: { q: WrittenQuestion; open: boolean; toggle: () => void }) {
  return (
    <article className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5 dark:border-[#1F2C34] dark:bg-[#111820]">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {q.number && <span className={plainChip}>প্রশ্ন {q.number}</span>}
        {q.bcs.map((b) => (
          <span key={b} className={tagChip}>
            {b}
          </span>
        ))}
        <span className={plainChip}>বইয়ের পৃষ্ঠা {q.page}</span>
        {q.section && <span className={cn(plainChip, "max-w-full truncate")}>{q.section}</span>}
      </div>
      <div className={cn("relative text-sm sm:text-base", !open && "max-h-56 overflow-hidden")}>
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
        {!open && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card to-transparent dark:from-[#111820]" />
        )}
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="mt-3 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#881337] hover:bg-[#FFF1F2] dark:text-[#FDA4AF] dark:hover:bg-[#881337]/20"
      >
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {open ? "Show less" : "Show all"}
      </button>
    </article>
  );
}

export function WrittenQuestionsModal({ data, onClose }: { data: WrittenClassQuestions; onClose: () => void }) {
  const [open, setOpen] = React.useState<Record<number, boolean>>({});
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
  const allOpen = data.questions.every((q) => open[q.id]);
  const toggle = (id: number) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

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
                onClick={() => setOpen(allOpen ? {} : Object.fromEntries(data.questions.map((q) => [q.id, true])))}
                className="rounded-xl border border-border/60 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-[#881337]/30 hover:bg-[#FFF1F2] hover:text-[#881337] dark:border-[#1F2C34] dark:hover:bg-[#881337]/20 dark:hover:text-[#FDA4AF]"
              >
                {allOpen ? "Shorten all" : "Open all"}
              </button>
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
            {inClass.map((q) => (
              <Question key={q.id} q={q} open={!!open[q.id]} toggle={() => toggle(q.id)} />
            ))}
            {extra.length > 0 && (
              <>
                <h3 className="pt-4 font-heading text-base font-bold">Not in any class ({extra.length})</h3>
                <p className="text-xs text-muted-foreground">
                  Written questions of this subject that no class topic covers, such as essays, letters and translations.
                </p>
                {extra.map((q) => (
                  <Question key={q.id} q={q} open={!!open[q.id]} toggle={() => toggle(q.id)} />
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

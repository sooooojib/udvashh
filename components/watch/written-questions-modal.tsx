"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { BarChart3, CheckCircle2, FileQuestion, FileText, Lightbulb, Maximize2, Minimize2, RotateCcw, X, XCircle } from "lucide-react";
import { getTopicTrends } from "@/lib/bcs-trend";
import { cn } from "@/lib/utils";
import type { WrittenClassQuestions, WrittenOption, WrittenQuestion } from "@/lib/written-questions";
import { DOT_STYLE, LINE_STYLE, STRETCH_KEY, TopicsTable, readStretched } from "./bcs-questions-modal";
import { WrittenMarkdown } from "./written-markdown";

type Tab = "topics" | "questions" | "solutions";

const TABS: { id: Tab; label: string; icon: typeof FileQuestion }[] = [
  { id: "topics", label: "Topics", icon: BarChart3 },
  { id: "questions", label: "Questions", icon: FileQuestion },
  { id: "solutions", label: "Solutions", icon: Lightbulb },
];

const chip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground sm:text-[13px] dark:border-[#1F2C34] dark:bg-black/40 dark:text-[#9AA7AE]";
const examChip =
  "inline-flex items-center whitespace-nowrap rounded-md border border-[#881337]/15 bg-[#FFF1F2] px-2 py-0.5 text-xs font-semibold text-[#881337] sm:text-[13px] dark:border-[#881337]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]";

const ordinal = (n: number) => {
  const tens = n % 100;
  return `${n}${tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
};

// Questions the book answers with the very same text are shown in one card: each question with its own tags, then the answer once.
// (Long answers only, so two short answers that happen to match never join.)
function groupBySolution(list: WrittenQuestion[]) {
  const groups: WrittenQuestion[][] = [];
  const bySolution = new Map<string, WrittenQuestion[]>();
  for (const q of list) {
    const key = q.solution.trim();
    const group = key.length >= 120 ? bySolution.get(key) : undefined;
    if (group) group.push(q);
    else {
      const fresh = [q];
      groups.push(fresh);
      if (key.length >= 120) bySolution.set(key, fresh);
    }
  }
  return groups;
}

const CHOICE_PICTURE = /^!\[([^\]]*)\]\(fig:([\w.-]+\.png)\)$/;

/** A choice's text; a choice that is a picture from the book (a word's mirror image) shows as that picture */
function ChoiceText({ text }: { text: string }) {
  const picture = text.match(CHOICE_PICTURE);
  if (picture)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/written-image/${picture[2]}`}
        alt={picture[1].replace(/^চিত্র:\s*/, "")}
        className="h-7 w-auto max-w-full rounded bg-white px-1.5 py-0.5 sm:h-8"
      />
    );
  if (!text) return <span className="text-muted-foreground">see the picture</span>;
  return <WrittenMarkdown text={text} labels={false} />;
}

/** Mental ability MCQ: choose, then Check answers shows right and wrong; Solutions shows the book's answer */
function Choices({
  q,
  picked,
  view,
  onPick,
}: {
  q: WrittenQuestion & { mcq: NonNullable<WrittenQuestion["mcq"]> };
  picked?: WrittenOption;
  view: "open" | "checked" | "solution";
  onPick: (key: WrittenOption) => void;
}) {
  const open = view === "open";
  return (
    <div className="grid grid-cols-1 gap-2.5 pt-3 sm:grid-cols-2 sm:gap-3.5">
      {(Object.keys(q.mcq.options) as WrittenOption[]).map((key) => {
        const chosen = view !== "solution" && picked === key;
        const isRight = view !== "open" && q.mcq.answer === key;
        const isWrong = view === "checked" && chosen && !isRight;
        return (
          <button
            key={key}
            type="button"
            disabled={!open}
            aria-pressed={open ? chosen : undefined}
            onClick={() => onPick(key)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left text-sm transition-all duration-150 sm:gap-3 sm:p-4 sm:text-base",
              open && "cursor-pointer",
              open && !chosen && "hover:border-[#881337]/50 hover:bg-[#FFF1F2]/60 dark:hover:border-[#881337]/40 dark:hover:bg-[#881337]/15",
              chosen && open && "border-[#881337] bg-[#FFF1F2] font-medium text-[#27272A] ring-1 ring-[#881337]/30 dark:border-[#BE123C] dark:bg-[#881337]/25 dark:text-[#FFE4E6]",
              isRight && "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300",
              isWrong && "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300",
              !(chosen && open) && !isRight && !isWrong && "border-border/60 bg-muted/20 text-[#27272A] dark:border-[#1F2C34] dark:bg-[#0A0F12]/40 dark:text-[#E8EDF0]"
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold sm:h-7 sm:w-7 sm:text-sm",
                isRight
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : isWrong
                  ? "border-[#BE123C] bg-[#BE123C] text-white"
                  : chosen
                  ? "border-[#881337] bg-[#881337] text-white"
                  : "border-border/80 bg-background text-muted-foreground dark:border-[#1F2C34] dark:bg-black"
              )}
            >
              {key}
            </span>
            <span className="min-w-0 flex-1 leading-snug">
              <ChoiceText text={q.mcq.options[key]} />
            </span>
            {isRight && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-emerald-500" aria-label="Right answer" />}
            {isWrong && <XCircle className="ml-auto h-5 w-5 shrink-0 text-[#BE123C]" aria-label="Your answer, wrong" />}
          </button>
        );
      })}
    </div>
  );
}

function QuestionCard({
  index,
  qs,
  solution,
  picks,
  checked,
  onPick,
}: {
  index: number;
  qs: WrittenQuestion[];
  solution: boolean;
  picks: Record<number, WrittenOption>;
  checked: Record<number, boolean>;
  onPick: (id: number, key: WrittenOption) => void;
}) {
  const q = qs[0];
  return (
    <article
      data-question={q.id}
      className="mx-auto w-full max-w-[57rem] rounded-2xl border border-border/60 bg-card p-4 sm:p-6 dark:border-[#1F2C34] dark:bg-[#111820]"
    >
      {qs.map((one, n) => (
        <div key={one.id} className={cn(n > 0 && "mt-4 border-t border-dashed border-border/70 pt-4 dark:border-[#1F2C34]")}>
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-sm font-bold text-muted-foreground">
              {index}
              {qs.length > 1 && String.fromCharCode(97 + n)}.
            </span>
            {!one.bcs.length && one.exam && <span className={examChip}>{ordinal(one.exam)} BCS</span>}
            {one.bcs.map((b) => (
              <span key={b} className={examChip}>
                {b}
              </span>
            ))}
            {!one.bcs.length && !one.exam && <span className={chip}>বইয়ে বিসিএস উল্লেখ নেই</span>}
            <span className={chip}>বইয়ের পৃষ্ঠা {one.page}</span>
          </div>
          <div className="text-base font-medium leading-[1.7] text-foreground sm:text-[18px]">
            <WrittenMarkdown text={one.mcq ? one.mcq.stem : solution && one.intro !== undefined ? one.intro : one.question} chips={one.bcs} />
          </div>
          {one.mcq && (
            <Choices
              q={{ ...one, mcq: one.mcq }}
              picked={picks[one.id]}
              view={solution ? "solution" : checked[one.id] ? "checked" : "open"}
              onPick={(key) => onPick(one.id, key)}
            />
          )}
        </div>
      ))}
      {solution && (
        <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-base leading-[1.7] sm:p-5 sm:text-[18px] dark:bg-emerald-950/20">
          {q.sharedFrom !== undefined && q.solution && !qs.some((x) => x.id === q.sharedFrom) ? (
            // The answer was written for another question (the book answers a row of questions once): show that one
            <div className="mb-4 rounded-lg border border-border/60 bg-card/70 p-3 text-sm sm:text-base dark:border-[#1F2C34]">
              <p className="mb-1 text-sm font-medium text-muted-foreground">
                The book gives one answer for a row of similar questions. It answers this one together with:
              </p>
              {q.sharedQuestion ? <WrittenMarkdown text={q.sharedQuestion} /> : null}
            </div>
          ) : (
            qs.length > 1 && (
              <p className="mb-3 text-sm font-medium text-muted-foreground">The book gives one answer for these {qs.length} questions.</p>
            )
          )}
          {q.solution ? (
            <WrittenMarkdown text={q.solution} marks={false} />
          ) : (
            <p className="text-muted-foreground">The book gives no solution for this question.</p>
          )}
        </div>
      )}
    </article>
  );
}

export function WrittenQuestionsModal({ data, onClose }: { data: WrittenClassQuestions; onClose: () => void }) {
  const hasTopics = Boolean(data.exams && data.topics);
  // The book's topic tables count every exam a topic came in; here a question asked in several exams is one question,
  // so subjects that have those counts use them. The others count their questions.
  const forTrends = React.useMemo(
    () =>
      data.topics?.some((t) => t.book)
        ? data.topics.flatMap((t) =>
            Object.entries(t.book ?? {}).flatMap(([bcs, n]) => Array.from({ length: n }, () => ({ bcs: Number(bcs), topic: t.id })))
          )
        : data.questions.map((q) => ({ bcs: q.exam ?? 0, topic: q.topic ?? "" })),
    [data]
  );
  const trends = React.useMemo(
    () => (data.exams && data.topics ? getTopicTrends({ exams: data.exams, topics: data.topics, questions: forTrends }) : []),
    [data, forTrends]
  );
  const [tab, setTab] = React.useState<Tab>(hasTopics ? "topics" : "questions");
  const [topic, setTopic] = React.useState<string | null>(null);
  const [stretched, setStretched] = React.useState(readStretched);
  // Mental ability MCQs: the chosen option per question, and which ones were checked
  const [picks, setPicks] = React.useState<Record<number, WrittenOption>>({});
  const [checked, setChecked] = React.useState<Record<number, boolean>>({});
  const body = React.useRef<HTMLDivElement>(null);
  const progress = React.useRef<HTMLDivElement>(null);

  const stretch = (next: boolean) => {
    setStretched(next);
    try {
      localStorage.setItem(STRETCH_KEY, String(next));
    } catch {}
  };

  // Written straight to the element, so scrolling does not redraw every question
  const showProgress = () => {
    const box = body.current;
    if (!box || !progress.current) return;
    const room = box.scrollHeight - box.clientHeight;
    progress.current.style.width = `${room > 0 ? Math.min(100, (box.scrollTop / room) * 100) : 100}%`;
  };
  React.useEffect(showProgress, [tab, topic, stretched]);

  const onKey = React.useRef<(e: KeyboardEvent) => void>(() => {});
  React.useEffect(() => {
    onKey.current = (e) => {
      if (e.key === "Escape") {
        if (stretched) stretch(false);
        else onClose();
      } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        stretch(!stretched);
      }
    };
  });

  // Stops the page behind from scrolling and the video from taking the keys
  React.useEffect(() => {
    const root = document.documentElement;
    document.body.dataset.modalOpen = "true";
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "auto";
    document.body.style.overflow = "hidden";
    body.current?.focus();
    const handleKey = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      delete document.body.dataset.modalOpen;
      root.style.overflow = "";
      root.style.scrollbarGutter = "";
      document.body.style.overflow = "";
    };
  }, []);

  // In the order of the topics table, newest exam first inside a topic; extra ("Not in any class") always at the end
  const order = new Map(trends.map((t, i) => [t.id, i]));
  const EXTRA_FILTER = "__extra__";
  const hasUnlistedExtra = hasTopics && data.questions.some((q) => q.extra && !order.has(q.topic ?? ""));
  const list = data.questions
    .filter((q) => (!topic ? true : topic === EXTRA_FILTER ? Boolean(q.extra && !order.has(q.topic ?? "")) : q.topic === topic))
    .sort((a, b) =>
      hasTopics
        ? Number(!!a.extra) - Number(!!b.extra) || (order.get(a.topic ?? "") ?? 99) - (order.get(b.topic ?? "") ?? 99) || (b.exam ?? 0) - (a.exam ?? 0) || a.id - b.id
        : Number(!!a.extra) - Number(!!b.extra) || a.id - b.id
    );

  const toTop = () => requestAnimationFrame(() => body.current?.scrollTo({ top: 0 }));

  const openTab = (next: Tab) => {
    if (next === tab) return;
    // Questions and solutions have different heights: stay on the same question
    const box = body.current;
    const top = box?.getBoundingClientRect().top ?? 0;
    const current =
      tab !== "topics" && next !== "topics" && box && box.scrollTop > 0
        ? [...box.querySelectorAll<HTMLElement>("[data-question]")].find((el) => el.getBoundingClientRect().bottom > top + 80)
            ?.dataset.question
        : undefined;
    setTab(next);
    if (!current) return toTop();
    requestAnimationFrame(() => box?.querySelector(`[data-question="${current}"]`)?.scrollIntoView({ block: "start" }));
  };

  const chooseTopic = (id: string | null) => {
    setTopic(id);
    if (tab === "topics") setTab("questions");
    toTop();
  };

  const sides = cn("px-4 sm:px-6 md:px-8", stretched && "md:px-10 lg:px-12");
  const tabs = hasTopics ? TABS : TABS.filter((t) => t.id !== "topics");
  const groups = groupBySolution(list);
  const mcqs = list.filter((q) => q.mcq);
  const toCheck = mcqs.filter((q) => picks[q.id] && !checked[q.id]);
  const done = mcqs.filter((q) => checked[q.id]);
  const right = done.filter((q) => picks[q.id] === q.mcq?.answer).length;
  const pick = (id: number, key: WrittenOption) =>
    setPicks((prev) => {
      const { [id]: chosen, ...rest } = prev;
      return chosen === key ? rest : { ...rest, [id]: key }; // a second click clears it
    });
  const checkAnswers = () => setChecked((prev) => ({ ...prev, ...Object.fromEntries(toCheck.map((q) => [q.id, true])) }));
  const tryAgain = () => {
    const ids = new Set(mcqs.map((q) => q.id));
    setPicks((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.has(Number(id)))));
    setChecked((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.has(Number(id)))));
    toTop();
  };
  const extraStart = topic ? -1 : groups.findIndex((g) => g[0].extra);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Written Questions"
      data-modal-open="true"
      className={cn(
        "fixed inset-0 z-[999999] flex items-center justify-center bg-white/95 backdrop-blur-3xl dark:bg-[#070B0E]/95",
        !stretched && "sm:p-4 md:p-6"
      )}
      onClick={(e) => !stretched && e.target === e.currentTarget && onClose()}
    >
      <div
        className={cn(
          "flex w-full flex-col overflow-hidden bg-white dark:bg-[#0D1318]",
          stretched
            ? "h-full"
            : "h-[100dvh] max-w-[1360px] border-border/80 shadow-2xl sm:h-[96vh] sm:rounded-3xl sm:border dark:border-[#1F2C34]"
        )}
      >
        <header className={cn("shrink-0 space-y-2.5 py-3 dark:bg-[#111820]", sides)}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#881337]/15 bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-bold text-[#881337] dark:border-[#881337]/30 dark:bg-[#881337]/20 dark:text-[#FDA4AF]">
                <FileText className="h-3 w-3" />
                Written Questions
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground dark:border-[#1F2C34] dark:bg-black/40 dark:text-[#9AA7AE]">
                <FileQuestion className="h-3 w-3 text-[#BE123C] dark:text-[#FDA4AF]" />
                {data.questions.length} Qs
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => stretch(!stretched)}
                title={stretched ? "Restore windowed view (Esc)" : "Stretch to full screen (F)"}
                aria-label={stretched ? "Restore windowed view" : "Stretch to full screen"}
                className={cn(
                  "flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  stretched
                    ? "border-[#881337] bg-[#881337] text-white"
                    : "border-border/60 text-muted-foreground hover:border-[#881337]/30 hover:bg-[#FFF1F2] hover:text-[#881337] dark:border-[#1F2C34] dark:hover:bg-[#881337]/20 dark:hover:text-[#FDA4AF]"
                )}
              >
                {stretched ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{stretched ? "Restore" : "Stretch"}</span>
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

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="min-w-0 truncate font-heading text-sm font-bold tracking-tight sm:text-base md:text-lg">
              {data.classTitle}
            </h2>
            <div
              role="tablist"
              className="flex shrink-0 rounded-xl border border-border/40 bg-muted/70 p-1 dark:border-[#1F2C34] dark:bg-black/50"
            >
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => openTab(id)}
                  className={cn(
                    "flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:text-sm",
                    tab === id ? "bg-[#881337] text-white" : "text-muted-foreground hover:text-[#881337] dark:hover:text-[#FDA4AF]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Shows how far down the list you are, like the exam window */}
        <div className="h-0.5 w-full shrink-0 bg-border/60 dark:bg-white/10" aria-hidden="true">
          <div
            ref={progress}
            className="h-full w-0 bg-gradient-to-r from-[#881337] via-[#BE123C] to-[#E11D48] transition-[width] duration-75 ease-out dark:from-[#FDA4AF] dark:via-[#FB7185] dark:to-[#F43F5E]"
          />
        </div>

        {tab !== "topics" && hasTopics && (
          <div className={cn("no-scrollbar flex shrink-0 gap-6 overflow-x-auto border-b border-border/60 dark:border-[#1F2C34]", sides)}>
            {[
              { id: null as string | null, name: "All topics", importance: undefined },
              ...trends,
              ...(hasUnlistedExtra
                ? [{ id: EXTRA_FILTER as string | null, name: "Not in any class", importance: "None" as const }]
                : []),
            ].map((t) => {
              const chosen = topic === t.id;
              return (
                <button
                  key={t.id ?? "all"}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => chooseTopic(t.id)}
                  className={cn(
                    "flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2 border-b-2 pt-0.5 text-sm transition-colors",
                    chosen
                      ? cn("font-semibold text-foreground", LINE_STYLE[t.importance ?? "All"])
                      : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.importance && <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", DOT_STYLE[t.importance])} />}
                  {t.name}
                  <span className="text-xs font-normal tabular-nums text-muted-foreground">
                    {t.id === EXTRA_FILTER
                      ? data.questions.filter((q) => q.extra && !order.has(q.topic ?? "")).length
                      : t.id
                      ? data.questions.filter((q) => q.topic === t.id).length
                      : data.questions.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div
          ref={body}
          role="tabpanel"
          tabIndex={0}
          onScroll={showProgress}
          className={cn("no-scrollbar flex-1 overflow-y-auto overscroll-contain py-5 outline-none sm:py-7", sides)}
        >
          {tab === "topics" && data.exams ? (
            <TopicsTable exams={data.exams} trends={trends} questions={forTrends} onChoose={chooseTopic} kind="written" />
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {tab === "questions" && done.length > 0 && (
                <div
                  role="status"
                  className="mx-auto flex max-w-[57rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-[#FFF1F2] px-4 py-2 text-sm text-[#881337] dark:bg-[#881337]/20 dark:text-[#FFE4E6]"
                >
                  <span className="font-bold">
                    {right} of {done.length} right
                  </span>
                  <span className="flex gap-4 font-semibold">
                    <button type="button" onClick={() => openTab("solutions")} className="min-h-[40px] cursor-pointer underline underline-offset-4 hover:no-underline">
                      See solutions
                    </button>
                    <button type="button" onClick={tryAgain} className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 underline underline-offset-4 hover:no-underline">
                      <RotateCcw className="h-4 w-4" /> Try again
                    </button>
                  </span>
                </div>
              )}
              {groups.map((qs, i) => (
                <React.Fragment key={qs[0].id}>
                  {i === extraStart && (
                    <h3 className="mx-auto max-w-[57rem] pt-4 font-heading text-sm font-bold text-muted-foreground">
                      Not in any class: written questions of this subject that no class topic covers
                    </h3>
                  )}
                  <QuestionCard index={i + 1} qs={qs} solution={tab === "solutions"} picks={picks} checked={checked} onPick={pick} />
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {tab === "questions" && mcqs.length > 0 && (
          <footer className={cn("flex shrink-0 items-center justify-between gap-3 border-t border-border/80 py-3 dark:border-[#1F2C34] dark:bg-[#111820]", sides)}>
            <span className="text-sm tabular-nums text-muted-foreground">
              Answered <strong className="font-bold text-foreground">{mcqs.filter((q) => picks[q.id]).length}</strong> of {mcqs.length}
            </span>
            <button
              type="button"
              onClick={checkAnswers}
              disabled={toCheck.length === 0}
              className="min-h-[44px] cursor-pointer rounded-xl bg-[#881337] px-5 text-sm font-bold text-white transition-colors hover:bg-[#BE123C] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#881337]"
            >
              Check answers
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
}

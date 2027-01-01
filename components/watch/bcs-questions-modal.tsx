"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { BarChart3, CheckCircle2, FileQuestion, Landmark, Lightbulb, Maximize2, Minimize2, RotateCcw, X, XCircle } from "lucide-react";
import {
  getTopicTrends,
  type BcsClassQuestions,
  type BcsQuestion,
  type Importance,
  type OptionKey,
  type TopicTrend,
} from "@/lib/bcs-trend";
import { LatexRenderer } from "@/components/exams/latex-renderer";
import { FullScreen } from "./book-figure";
import { cn } from "@/lib/utils";

// The same setting as the exam window, so both open the way the user left them
export const STRETCH_KEY = "udvash_exam_stretched";

export const readStretched = () => {
  try {
    return localStorage.getItem(STRETCH_KEY) === "true";
  } catch {
    return false;
  }
};

type Tab = "topics" | "questions" | "solutions";

const TABS: { id: Tab; label: string; icon: typeof FileQuestion }[] = [
  { id: "topics", label: "Topics", icon: BarChart3 },
  { id: "questions", label: "Questions", icon: FileQuestion },
  { id: "solutions", label: "Solutions", icon: Lightbulb },
];

export const IMPORTANCE_STYLE: Record<Importance, string> = {
  High: "text-[#BE123C] dark:text-[#FDA4AF]",
  Medium: "text-amber-700 dark:text-amber-400",
  Low: "text-sky-700 dark:text-sky-400",
  None: "text-muted-foreground",
};

export const DOT_STYLE: Record<Importance, string> = {
  High: "bg-[#BE123C] dark:bg-[#FB7185]",
  Medium: "bg-amber-500 dark:bg-amber-400",
  Low: "bg-sky-500 dark:bg-sky-400",
  None: "bg-foreground/25",
};

/** A number in the Topics table. Darker when the exam had two or more questions. */
const COUNT_STYLE: Record<Importance, { one: string; more: string }> = {
  High: {
    one: "bg-[#BE123C]/10 text-[#9F1239] dark:bg-[#FB7185]/15 dark:text-[#FDA4AF]",
    more: "bg-[#BE123C] text-white dark:bg-[#E11D48]",
  },
  Medium: {
    one: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
    more: "bg-amber-700 text-white",
  },
  Low: {
    one: "bg-sky-500/10 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300",
    more: "bg-sky-700 text-white",
  },
  // Never used for a number: a "None" topic has no questions in these exams
  None: { one: "", more: "" },
};

/** The line under the chosen topic has the colour of its importance, like its dot. */
export const LINE_STYLE: Record<Importance | "All", string> = {
  All: "border-foreground",
  High: "border-[#BE123C] dark:border-[#FB7185]",
  Medium: "border-amber-500 dark:border-amber-400",
  Low: "border-sky-500 dark:border-sky-400",
  None: "border-foreground/40",
};

const keyOf = (q: BcsQuestion) => `${q.bcs}:${q.number}`;
const acceptedOf = (q: BcsQuestion): OptionKey[] => q.disputed || (q.answer ? [q.answer] : []);

const ordinal = (n: number) => {
  const tens = n % 100;
  return `${n}${tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
};

interface BcsQuestionsModalProps {
  data: BcsClassQuestions;
  answers: Record<string, OptionKey>;
  setAnswers: React.Dispatch<React.SetStateAction<Record<string, OptionKey>>>;
  checked: Record<string, boolean>;
  setChecked: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onClose: () => void;
}

export function BcsQuestionsModal({ data, answers, setAnswers, checked, setChecked, onClose }: BcsQuestionsModalProps) {
  const { exams, questions } = data;
  const trends = React.useMemo(() => getTopicTrends(data), [data]);
  const [tab, setTab] = React.useState<Tab>("topics");
  const [topic, setTopic] = React.useState<string | null>(null);
  const [stretched, setStretched] = React.useState(readStretched);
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
  React.useEffect(showProgress, [tab, topic, checked, stretched]);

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
    // Lets the arrow and page keys scroll the questions straight away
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

  const shown = questions.filter((q) => !topic || q.topic === topic);
  // Newest first already, so the older and special exams only need to move to the end
  const list = [...shown.filter((q) => exams.includes(q.bcs)), ...shown.filter((q) => !exams.includes(q.bcs))];
  const toCheck = list.filter((q) => answers[keyOf(q)] && !checked[keyOf(q)]);
  const done = list.filter((q) => checked[keyOf(q)]);
  const right = done.filter((q) => acceptedOf(q).includes(answers[keyOf(q)])).length;
  const scored = list.filter((q) => !q.unscored);

  const toTop = () => requestAnimationFrame(() => body.current?.scrollTo({ top: 0 }));

  const openTab = (next: Tab) => {
    if (next === tab) return;
    // Questions and solutions have different heights: stay on the same question
    const box = body.current;
    const top = box?.getBoundingClientRect().top ?? 0;
    const current =
      tab !== "topics" && next !== "topics" && box && box.scrollTop > 0
        ? [...box.querySelectorAll<HTMLElement>("[data-question]")].find(
            (el) => el.getBoundingClientRect().bottom > top + 80
          )?.dataset.question
        : undefined;
    setTab(next);
    if (!current) return toTop();
    requestAnimationFrame(() =>
      box?.querySelector(`[data-question="${current}"]`)?.scrollIntoView({ block: "start" })
    );
  };

  const chooseTopic = (id: string | null) => {
    setTopic(id);
    if (tab === "topics") setTab("questions");
    toTop();
  };

  const markChecked = () => {
    setChecked((prev) => ({ ...prev, ...Object.fromEntries(toCheck.map((q) => [keyOf(q), true])) }));
    toTop();
  };

  const tryAgain = () => {
    const keys = new Set(done.map(keyOf));
    const without = <T,>(all: Record<string, T>) =>
      Object.fromEntries(Object.entries(all).filter(([key]) => !keys.has(key))) as Record<string, T>;
    setAnswers(without);
    setChecked(without);
  };

  const sides = cn("px-4 sm:px-6 md:px-8", stretched && "md:px-10 lg:px-12");

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BCS Questions"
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
                <Landmark className="h-3 w-3" />
                BCS Questions
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border/40 bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground dark:border-[#1F2C34] dark:bg-black/40 dark:text-[#9AA7AE]">
                <FileQuestion className="h-3 w-3 text-[#BE123C] dark:text-[#FDA4AF]" />
                {questions.length} Qs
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
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => openTab(id)}
                  className={cn(
                    "flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:text-sm",
                    tab === id
                      ? "bg-[#881337] text-white"
                      : "text-muted-foreground hover:text-[#881337] dark:hover:text-[#FDA4AF]"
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

        {tab !== "topics" && (
          <div className={cn("no-scrollbar flex shrink-0 gap-6 overflow-x-auto border-b border-border/60 dark:border-[#1F2C34]", sides)}>
            {[{ id: null, name: "All topics", importance: undefined }, ...trends].map((t) => {
              const chosen = topic === t.id;
              return (
                <button
                  key={t.id ?? "all"}
                  type="button"
                  aria-pressed={chosen}
                  title={t.importance && (t.importance === "None" ? "Not in the counted exams" : `${t.importance} importance`)}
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
                    {t.id ? data.questions.filter((q) => q.topic === t.id).length : data.questions.length}
                    <span className="sr-only"> questions{t.importance && (t.importance === "None" ? ", not in the counted exams" : `, ${t.importance} importance`)}</span>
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
          {tab === "topics" ? (
            <TopicsTable exams={exams} trends={trends} questions={questions} onChoose={chooseTopic} />
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {tab === "questions" && done.length > 0 && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-[#FFF1F2] px-4 py-2 text-sm text-[#881337] dark:bg-[#881337]/20 dark:text-[#FFE4E6]"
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
              {list.map((q, i) => (
                <React.Fragment key={keyOf(q)}>
                  {!exams.includes(q.bcs) && (i === 0 || exams.includes(list[i - 1].bcs)) && (
                    <h3 className={cn("font-heading text-sm font-bold text-muted-foreground", i > 0 && "pt-4")}>
                      Older and special exams
                    </h3>
                  )}
                  <QuestionCard
                    index={i + 1}
                    question={q}
                    answer={answers[keyOf(q)]}
                    view={tab === "solutions" ? "solution" : checked[keyOf(q)] ? "checked" : "open"}
                    onAnswer={(answer) =>
                      setAnswers((prev) => {
                        const { [keyOf(q)]: chosen, ...rest } = prev;
                        // A second click on the chosen option clears it
                        return chosen === answer ? rest : { ...rest, [keyOf(q)]: answer };
                      })
                    }
                  />
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {tab === "questions" && (
          <footer className={cn("flex shrink-0 items-center justify-between gap-3 border-t border-border/80 py-3 dark:border-[#1F2C34] dark:bg-[#111820]", sides)}>
            <span className="text-sm tabular-nums text-muted-foreground">
              Answered{" "}
              <strong className="font-bold text-foreground">{list.filter((q) => answers[keyOf(q)]).length}</strong> of{" "}
              {scored.length}
            </span>
            <button
              type="button"
              onClick={markChecked}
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

export function TopicsTable({
  exams,
  trends,
  questions,
  onChoose,
  kind = "general",
}: {
  exams: number[];
  trends: TopicTrend[];
  questions: Pick<BcsQuestion, "bcs" | "topic">[];
  onChoose: (id: string) => void;
  /** Written exams count differently: only the ones in the book */
  kind?: "general" | "written";
}) {
  // "extra-" topics are not taught in the class, so they do not count here
  const examsWithQuestion = exams.filter((bcs) =>
    questions.some((q) => q.bcs === bcs && !q.topic.startsWith("extra-"))
  ).length;
  const noTrend = trends.every((t) => !t.pattern.startsWith("Coming"));
  const row = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 md:grid-cols-[minmax(0,1fr)_25rem_5.5rem]";
  // Same rule as the sentence above: "Not in class" topics are shown, but not added up
  const hasExtra = trends.some((t) => t.id.startsWith("extra-"));
  const perExamTotal = exams.map((_, i) =>
    trends.reduce((sum, t) => sum + (t.id.startsWith("extra-") ? 0 : t.perExam[i]), 0)
  );
  const hasNone = trends.some((t) => t.importance === "None");
  const marks = "col-span-2 grid grid-cols-12 tabular-nums md:col-span-1 md:col-start-2 md:row-start-1";

  return (
    <div className="space-y-6">
      <p className="max-w-[60ch] text-base leading-relaxed sm:text-lg">
        <strong className="font-bold">
          {examsWithQuestion} of the {kind === "written" ? `${exams.length} written exams in the book` : `last ${exams.length} general BCS exams`}
        </strong>{" "}
        had a question from this class. The numbers show how many came in each exam. Choose a topic to see its questions.
      </p>

      <div>
        <div
          aria-hidden="true"
          className={cn(row, "border-b-2 border-foreground/80 pb-2 text-xs font-semibold text-muted-foreground")}
        >
          <span className="pb-1 md:pb-0"><span className="hidden md:inline">Topic</span><span className="md:hidden">BCS exam</span></span>
          <span className={cn(marks, "text-center")}>
            {exams.map((bcs) => (
              <span key={bcs}>{bcs}</span>
            ))}
          </span>
          <span className="hidden text-right md:col-start-3 md:block">Importance</span>
        </div>
        <ul>
          {trends.map((t) => (
            <li key={t.id} className="border-b border-border/50 dark:border-[#1F2C34]">
              <button
                type="button"
                onClick={() => onChoose(t.id)}
                className={cn(
                  row,
                  "group w-full cursor-pointer gap-y-2.5 py-3.5 text-left transition-colors hover:bg-muted/50 md:py-3"
                )}
              >
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:text-[#881337] dark:group-hover:text-[#FDA4AF]">
                    {t.name}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {t.cameIn > 0
                      ? `${t.counted} ${t.counted === 1 ? "question" : "questions"} in ${t.cameIn} of ${exams.length} exams`
                      : "Only in older or special exams"}
                    {t.pattern.startsWith("Coming") && `. ${t.pattern}`}
                  </span>
                </span>
                <span className={cn(marks, "row-start-2 justify-items-center")} aria-hidden="true">
                  {t.perExam.map((count, i) => (
                    <span
                      key={exams[i]}
                      className={cn(
                        "flex h-7 w-6 items-center justify-center rounded-[5px] text-sm sm:w-7",
                        count > 0
                          ? cn("font-bold", COUNT_STYLE[t.importance][count > 1 ? "more" : "one"])
                          : "text-foreground/25"
                      )}
                    >
                      {count || "–"}
                    </span>
                  ))}
                </span>
                <span
                  className={cn(
                    "col-start-2 row-start-1 text-right text-sm font-bold md:col-start-3",
                    IMPORTANCE_STYLE[t.importance]
                  )}
                >
                  {t.importance}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className={cn(row, "gap-y-2 pt-3 text-sm")}>
          <span className="font-semibold">{hasExtra ? "All class topics" : "All topics"}</span>
          <span className={cn(marks, "row-start-2 text-center font-bold")}>
            {perExamTotal.map((count, i) => (
              <span key={exams[i]} className={cn(count === 0 && "font-normal text-foreground/25")}>
                {count || "–"}
              </span>
            ))}
          </span>
        </div>
      </div>

      <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
        <strong className={IMPORTANCE_STYLE.High}>High</strong>: came in at least half of these exams.{" "}
        <strong className={IMPORTANCE_STYLE.Medium}>Medium</strong>: at least a quarter.{" "}
        <strong className={IMPORTANCE_STYLE.Low}>Low</strong>: less often, not never.
        {hasNone && (
          <>
            {" "}
            <strong className={IMPORTANCE_STYLE.None}>None</strong>: not in these exams, only in older or special ones.
          </>
        )}
        {hasExtra && " “Not in class” topics are not added to the class total."}
        {noTrend && " No topic here is clearly rising or falling."} Past exams cannot tell you what will come next.
      </p>
    </div>
  );
}

/** Questions mark the word they ask about with <u>; everything else is plain text. */
function QuestionText({ text }: { text: string }) {
  return text.split(/(<u>.*?<\/u>)/).map((part, i) =>
    part.startsWith("<u>") ? (
      <u key={i} className="underline-offset-4">
        {part.slice(3, -4)}
      </u>
    ) : (
      <MathText key={i} text={part} />
    )
  );
}

/** Powers, roots and logs are stored as \( ... \). A plain $ sign stays a plain $ sign. */
function MathText({ text }: { text: string }) {
  return text.includes("\\(") ? <LatexRenderer content={text} /> : text;
}

/** Always on white: the drawings are black lines. `shown` is the width on screen. */
function BcsPicture({ name, alt, width, height, shown }: { name: string; alt: string; width: number; height: number; shown: number }) {
  const [full, setFull] = React.useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      title="View full screen"
      onClick={() => setFull(true)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setFull(true))}
      className="mx-auto w-fit max-w-full cursor-zoom-in rounded-xl border border-border/60 bg-white p-3 sm:p-4 dark:border-[#1F2C34]"
    >
      {full && createPortal(<FullScreen src={`/api/bcs-image/${name}.png`} alt={alt} onClose={() => setFull(false)} />, document.body)}
      {/* eslint-disable-next-line @next/next/no-img-element -- needs the login cookie, so it cannot go through the image optimizer */}
      <img
        src={`/api/bcs-image/${name}.png`}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        className="h-auto max-w-full"
        style={{ width: Math.round(shown) }}
      />
    </div>
  );
}

/** A picture in the book's solution is a line of its own: [pic book-428-1 640x420 | what it shows] */
const BOOK_PICTURE = /^\[pic (book-\d+-\d) (\d+)x(\d+) \| (.*)\]$/;

const BOOK_LABEL_PREFIX = String.raw`\s*(?:(?:[0-9০-৯]{1,2}|[ivx]{1,4}|[a-h]|[ক-ঞ])[.)।]\s+|\((?:[0-9০-৯]{1,2}|[ivx]{1,4}|[a-h]|[ক-ঞ])\)\s+)?`;
const BOOK_LABEL_COLON = new RegExp(`^(${BOOK_LABEL_PREFIX})([^\\s:ঃ*|=\\\\[(!০-৯0-9][^:ঃ\\n*=\\\\।?|[\\]$]{0,56}?)\\s*([:ঃ])\\s+(?=\\S)`);

/** Bolds a short "Label:" prefix at the start of a Preli solution line, matching Written & Live Exams. */
function BookLine({ text }: { text: string }) {
  if (!text.includes("::")) {
    const m = text.match(BOOK_LABEL_COLON);
    if (m) {
      const label = m[2].trim();
      const qMatch = label.match(/^(['‘"“])/);
      const unclosedQuote = qMatch && !label.slice(1).includes(qMatch[1] === "‘" ? "’" : qMatch[1] === "“" ? "”" : qMatch[1]);
      const unclosedParen = (label.match(/\(/g) || []).length > (label.match(/\)/g) || []).length;
      if (!unclosedQuote && !unclosedParen && label.split(/\s+/).length <= 7 && /[A-Za-z\u0980-\u09E5\u09F0-\u09FF]/.test(label)) {
        return (
          <>
            {m[1]}
            <strong className="font-semibold text-foreground">
              {label}
              {m[3]}
            </strong>{" "}
            <MathText text={text.slice(m[0].length)} />
          </>
        );
      }
    }
  }
  return <MathText text={text} />;
}

/** The book's solution: one paragraph per line. Lines with the same number of " – " cells in a row are a table. */
function BookText({ text }: { text: string }) {
  const blocks: { cells: number; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    const parts = BOOK_PICTURE.test(line) ? [line] : line.split(" – ");
    // Prose paragraphs like "কর্কটক্রান্তি রেখা – এই রেখার অপর নাম...।" have full multi-sentence prose after " – "; not a table row
    const isProseDash = parts.length === 2 && parts[1].length > 100 && parts[1].includes("।");
    const cells = isProseDash ? 1 : parts.length;
    const last = blocks[blocks.length - 1];
    if (cells > 1 && last?.cells === cells) last.lines.push(line);
    else blocks.push({ cells, lines: [line] });
  }
  return blocks.map(({ cells, lines }, i) => {
    const picture = cells === 0 && lines[0].match(BOOK_PICTURE);
    if (picture) {
      const [, name, width, height, alt] = picture;
      const [w, h] = [Number(width), Number(height)];
      // The files are sharper than they need to be, so shown smaller: at most 420 wide and 300 high
      return <BcsPicture key={i} name={name} alt={alt} width={w} height={h} shown={Math.min(420, w * 0.6, (300 * w) / h)} />;
    }
    return cells > 1 && lines.length > 1 ? (
      <div key={i} className="mx-auto w-fit max-w-full overflow-x-auto">
        <table className="border-collapse text-left text-[0.9em]">
          <tbody>
            {lines.map((line, row) => (
              <tr key={row}>
                {line.split(" – ").map((cell, col) => (
                  <td key={col} className="border border-emerald-500/20 px-3 py-1.5 align-top">
                    <MathText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p key={i}><BookLine text={lines[0]} /></p>
    );
  });
}

function QuestionCard({
  index,
  question,
  answer,
  view,
  onAnswer,
}: {
  index: number;
  question: BcsQuestion;
  answer?: OptionKey;
  /** open: can be answered. checked: shows right and wrong. solution: shows the answer and why. */
  view: "open" | "checked" | "solution";
  onAnswer: (answer: OptionKey) => void;
}) {
  const accepted = acceptedOf(question);
  const { options } = question;
  const canAnswer = view === "open" && !question.unscored;

  return (
    <article
      data-question={keyOf(question)}
      className="scroll-mt-3 space-y-4 rounded-2xl border border-border/70 p-4 sm:p-6 dark:border-[#1F2C34] dark:bg-[#111820]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg border border-[#881337]/20 bg-[#FFF1F2] px-1 text-sm font-bold tabular-nums text-[#881337] dark:bg-[#881337]/25 dark:text-[#FDA4AF]">
          {index}
        </span>
        <p className="min-w-0 flex-1 whitespace-pre-line text-base font-medium leading-[1.7] sm:text-[18px]">
          <QuestionText text={question.question} />
        </p>
        <span className="shrink-0 pt-1 text-xs font-semibold text-muted-foreground sm:text-sm">
          {ordinal(question.bcs)} BCS{question.cancelled && " (cancelled)"}
        </span>
      </div>

      {question.image && (
        // Small ones are shown larger than they are
        <BcsPicture name={`${question.bcs}-${question.number}`} {...question.image} shown={Math.min(460, question.image.width * 1.5)} />
      )}

      {question.unscored && view !== "solution" && (
        <p className="max-w-[70ch] text-sm font-medium leading-relaxed text-amber-700 sm:text-base dark:text-amber-400">
          {question.unscored}
        </p>
      )}

      {options && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(Object.keys(options) as OptionKey[]).map((key) => {
            const picked = view !== "solution" && answer === key;
            const isRight = view !== "open" && accepted.includes(key);
            const isWrong = view === "checked" && picked && !isRight;
            return (
              <button
                key={key}
                type="button"
                disabled={!canAnswer}
                aria-pressed={canAnswer ? picked : undefined}
                onClick={() => onAnswer(key)}
                className={cn(
                  "flex min-h-[50px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors sm:text-base",
                  isRight
                    ? "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-300"
                    : isWrong
                    ? "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : picked
                    ? "border-[#881337] bg-[#FFF1F2] font-medium dark:border-[#BE123C] dark:bg-[#881337]/25"
                    : "border-border/60 dark:border-[#1F2C34]",
                  canAnswer && "cursor-pointer",
                  canAnswer && !picked && "hover:border-[#881337]/50 hover:bg-[#FFF1F2]/60 dark:hover:bg-[#881337]/15"
                )}
              >
                <span className={cn("w-4 shrink-0 text-center font-bold", !isRight && !isWrong && !picked && "text-muted-foreground")}>
                  {key}
                </span>
                <span className="min-w-0 flex-1 leading-snug"><MathText text={options[key]} /></span>
                {isRight && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" aria-label="Right answer" />}
                {isWrong && <XCircle className="h-5 w-5 shrink-0 text-[#BE123C]" aria-label="Your answer, wrong" />}
              </button>
            );
          })}
        </div>
      )}

      {view === "solution" && (
        <div className="mx-auto w-full max-w-[57rem] rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-base leading-[1.7] sm:p-5 sm:text-[18px] dark:bg-emerald-950/20">
          {question.disputed && (
            <p className="font-semibold text-amber-700 dark:text-amber-400">
              Disputed: the sources do not agree. {accepted.join(" or ")} is counted as right here.
            </p>
          )}
          {question.note && <p><MathText text={question.note} /></p>}
          {question.book && (
            <div className={cn("space-y-2", (question.note || question.disputed) && "mt-3 border-t border-emerald-500/20 pt-3")}>
              <BookText text={question.book.text} />
              <p className="text-xs text-muted-foreground">Book, page {question.book.page}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Lightbulb, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { answerMistake, getMistakeQuestions } from "@/app/actions/exams";
import { isCorrectAnswer, mistakeKey, type MistakeItem } from "@/lib/exam-answers";
import { parseImageMeta } from "@/lib/exam-image-meta";
import type { ExamQuestion } from "@/lib/exams";
import { cn } from "@/lib/utils";
import { ExamImageDropzone } from "./exam-image-dropzone";
import { InterLineSolution } from "./inter-line-solution";
import { LatexRenderer } from "./latex-renderer";

const PAGE_SIZE = 10;
const MIXED = "Comprehensive";
const subjectLabel = (subject: string) => (subject === MIXED ? "Weekly (mixed)" : subject);
const nothing = () => {};

type Tab = "open" | "solved";

export function MistakeNotebook({ initialMistakes }: { initialMistakes: MistakeItem[] }) {
  const [mistakes, setMistakes] = React.useState(initialMistakes);
  const [questions, setQuestions] = React.useState<Record<string, ExamQuestion>>({});
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [failed, setFailed] = React.useState(false);

  // The list is fixed when a tab or subject is chosen, so an answered question
  // stays in place with its solution instead of disappearing.
  const pick = React.useCallback(
    (tab: Tab, subject: string, from: MistakeItem[]) => ({
      tab,
      subject,
      count: PAGE_SIZE,
      keys: from
        .filter((m) => m.solved === (tab === "solved") && (subject === "all" || m.subject === subject))
        .map(mistakeKey),
    }),
    []
  );
  const [view, setView] = React.useState(() => pick("open", "all", initialMistakes));

  const choose = (tab: Tab, subject: string) => {
    const inTab = mistakes.some((m) => m.solved === (tab === "solved") && m.subject === subject);
    setAnswers({});
    setFailed(false);
    setView(pick(tab, inTab ? subject : "all", mistakes));
  };

  const byKey = React.useMemo(() => new Map(mistakes.map((m) => [mistakeKey(m), m])), [mistakes]);
  const shown = view.keys.slice(0, view.count);
  const missing = shown.filter((key) => !questions[key]);
  const missingKeys = missing.join();

  React.useEffect(() => {
    if (!missingKeys || failed) return;
    let active = true;
    getMistakeQuestions(
      missingKeys.split(",").map((key) => {
        const [examId, number] = key.split(":");
        return { examId, number: Number(number) };
      })
    )
      .then((found) => {
        if (!active) return;
        setQuestions((prev) => ({ ...prev, ...found }));
        if (missingKeys.split(",").some((key) => !found[key])) setFailed(true);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [missingKeys, failed]);

  const handleAnswer = async (mistake: MistakeItem, question: ExamQuestion, answer: string) => {
    const key = mistakeKey(mistake);
    if (answers[key]) return;
    const correct = isCorrectAnswer(question, answer);
    setAnswers((prev) => ({ ...prev, [key]: answer }));
    const update = (change: Partial<MistakeItem>) =>
      setMistakes((prev) => prev.map((m) => (mistakeKey(m) === key ? { ...m, ...change } : m)));
    update(
      correct
        ? { solved: true }
        : { solved: false, wrongAnswer: answer, timesWrong: mistake.timesWrong + 1 }
    );

    const result = await answerMistake(mistake.examId, mistake.number, answer).catch(() => ({ success: false }));
    if (!result.success) {
      update(mistake);
      setAnswers((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      toast.error("Your answer was not saved. Check your internet and answer again.");
    }
  };

  if (mistakes.length === 0) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card px-6 py-14 text-center dark:border-[#1F2C34]">
        <p className="font-heading text-lg font-bold">No mistakes saved yet</p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
          Submit a Daily or Weekly exam. Every question you get wrong will be saved here.
        </p>
        <Link
          href="/exams"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#881337] px-5 text-sm font-bold text-white hover:bg-[#BE123C]"
        >
          Choose an exam
        </Link>
      </div>
    );
  }

  const openCount = mistakes.filter((m) => !m.solved).length;
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "open", label: "To solve", count: openCount },
    { id: "solved", label: "Solved", count: mistakes.length - openCount },
  ];
  const subjects = new Map<string, number>();
  for (const m of mistakes) {
    if (m.solved === (view.tab === "solved")) subjects.set(m.subject, (subjects.get(m.subject) || 0) + 1);
  }
  // Keep the chosen subject visible after its last question is solved
  if (view.subject !== "all" && !subjects.has(view.subject)) subjects.set(view.subject, 0);
  const chips: [string, number][] = [
    ["all", tabs.find((t) => t.id === view.tab)!.count],
    ...[...subjects].sort((a, b) => Number(a[0] === MIXED) - Number(b[0] === MIXED) || b[1] - a[1]),
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="inline-flex rounded-xl border border-border/80 bg-muted/60 p-1 dark:border-[#1F2C34] dark:bg-black/40">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={view.tab === tab.id}
              onClick={() => choose(tab.id, view.subject)}
              className={cn(
                "min-h-[40px] rounded-lg px-4 text-sm font-bold transition-colors cursor-pointer",
                view.tab === tab.id ? "bg-[#881337] text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label} <span className="tabular-nums opacity-80">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {chips.map(([subject, count]) => (
            <button
              key={subject}
              type="button"
              aria-pressed={view.subject === subject}
              onClick={() => choose(view.tab, subject)}
              className={cn(
                "min-h-[40px] rounded-full border px-3.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                view.subject === subject
                  ? "border-[#881337] bg-[#FFF1F2] text-[#881337] dark:border-[#FDA4AF]/60 dark:bg-[#881337]/25 dark:text-[#FFE4E6]"
                  : "border-border/80 bg-card text-foreground/80 hover:border-[#881337]/40 dark:border-[#1F2C34]"
              )}
            >
              {subject === "all" ? "All subjects" : subjectLabel(subject)}{" "}
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          ))}
        </div>
      </div>

      {view.keys.length === 0 && (
        <p className="rounded-2xl border border-border/70 bg-card px-6 py-12 text-center text-sm text-muted-foreground dark:border-[#1F2C34]">
          {view.tab === "open"
            ? "Nothing left to solve here. Well done."
            : "Nothing solved yet. Questions move here when you answer them correctly."}
        </p>
      )}

      {shown.map((key) => {
        const mistake = byKey.get(key);
        const question = questions[key];
        if (!mistake || !question) return null;
        return (
          <MistakeCard
            key={key}
            mistake={mistake}
            question={question}
            answer={answers[key]}
            onAnswer={(answer) => handleAnswer(mistake, question, answer)}
          />
        );
      })}

      {failed ? (
        <div className="py-6 text-center text-sm">
          <p className="text-muted-foreground">The questions did not load.</p>
          <button
            type="button"
            onClick={() => setFailed(false)}
            className="mt-2 min-h-[44px] px-4 font-bold text-[#881337] underline cursor-pointer dark:text-[#FDA4AF]"
          >
            Load again
          </button>
        </div>
      ) : missing.length > 0 ? (
        <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading questions
        </p>
      ) : (
        view.keys.length > view.count && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setView((v) => ({ ...v, count: v.count + PAGE_SIZE }))}
              className="min-h-[44px] rounded-xl border border-border/80 bg-card px-5 text-sm font-bold hover:border-[#881337]/40 hover:text-[#881337] cursor-pointer dark:border-[#1F2C34] dark:hover:text-[#FDA4AF]"
            >
              Show {Math.min(PAGE_SIZE, view.keys.length - view.count)} more
            </button>
          </div>
        )
      )}
    </div>
  );
}

function MistakeCard({
  mistake,
  question,
  answer,
  onAnswer,
}: {
  mistake: MistakeItem;
  question: ExamQuestion;
  answer?: string;
  onAnswer: (answer: string) => void;
}) {
  const correct = isCorrectAnswer(question, answer);
  const options = Object.entries(question.options || {});

  return (
    <article className="rounded-2xl border border-border/70 bg-card p-4 sm:p-6 space-y-4 dark:border-[#1F2C34] dark:bg-[#111820]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          {mistake.examTitle}, question {mistake.number}
        </span>
        {mistake.timesWrong > 1 && (
          <span className="font-semibold text-[#BE123C] dark:text-[#FDA4AF]">Wrong {mistake.timesWrong} times</span>
        )}
      </div>

      {(question.questionImages || []).some((src) => parseImageMeta(src).line === 0) && (
        <ExamImageDropzone
          examId={mistake.examId}
          questionNumber={mistake.number}
          target="question"
          images={(question.questionImages || []).filter((src) => parseImageMeta(src).line === 0)}
        />
      )}
      <LatexRenderer
        content={question.question}
        as="h2"
        className="text-base sm:text-[18px] font-medium leading-[1.7] text-[#27272A] dark:text-[#E8EDF0]"
      />
      {(question.questionImages || []).some((src) => parseImageMeta(src).line !== 0) && (
        <ExamImageDropzone
          examId={mistake.examId}
          questionNumber={mistake.number}
          target="question"
          images={(question.questionImages || []).filter((src) => parseImageMeta(src).line !== 0)}
        />
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        {options.map(([key, text]) => {
          const image = question.optionImages?.[key as "A" | "B" | "C" | "D"];
          const isRight = Boolean(answer) && isCorrectAnswer(question, key);
          const isPickedWrong = answer === key && !isRight;
          return (
            <button
              key={key}
              type="button"
              disabled={Boolean(answer)}
              onClick={() => onAnswer(key)}
              className={cn(
                "flex min-h-[52px] items-center gap-3 rounded-xl border p-3 text-left text-sm sm:text-base transition-colors",
                !answer && "cursor-pointer hover:border-[#881337]/50 hover:bg-[#FFF1F2]/60 dark:hover:bg-[#881337]/15",
                isRight
                  ? "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-300"
                  : isPickedWrong
                  ? "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                  : "border-border/60 bg-muted/20 text-[#27272A] dark:border-[#1F2C34] dark:bg-[#0A0F12]/40 dark:text-[#E8EDF0]"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-sm font-bold",
                  isRight
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : isPickedWrong
                    ? "border-[#BE123C] bg-[#BE123C] text-white"
                    : "border-border/80 bg-background text-muted-foreground dark:border-[#1F2C34] dark:bg-black"
                )}
              >
                {key}
              </span>
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image.split("#")[0]}
                  alt={`Option ${key}`}
                  style={{ width: parseImageMeta(image).width }}
                  className="max-h-40 max-w-full rounded-lg bg-white object-contain p-1"
                />
              ) : (
                <LatexRenderer content={text} as="span" className="min-w-0 flex-1 leading-snug" />
              )}
              {isRight && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-emerald-500" />}
              {isPickedWrong && <XCircle className="ml-auto h-5 w-5 shrink-0 text-[#BE123C]" />}
            </button>
          );
        })}
      </div>

      {answer && (
        <>
          <p
            role="status"
            className={cn(
              "text-sm font-semibold",
              correct ? "text-emerald-700 dark:text-emerald-400" : "text-[#BE123C] dark:text-[#FDA4AF]"
            )}
          >
            {correct ? "Correct. Moved to Solved." : "Not yet. Read the solution and try it again next time."}
          </p>
          {(question.solution || (question.solutionImages && question.solutionImages.length > 0)) && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:p-5 space-y-3 dark:bg-emerald-950/20">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400">
                <Lightbulb className="h-4 w-4" />
                <span>Solution & Explanation:</span>
              </div>
              <InterLineSolution
                examId={mistake.examId}
                questionNumber={mistake.number}
                solution={question.solution}
                solutionImages={question.solutionImages}
                onImageAdded={nothing}
                onImageDeleted={nothing}
                onImageUpdated={nothing}
              />
            </div>
          )}
        </>
      )}
    </article>
  );
}

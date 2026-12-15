"use client";

import * as React from "react";
import { LatexRenderer } from "./latex-renderer";
import { formatSolution } from "@/lib/format-solution";
import { layoutSolution, splitLines } from "@/lib/solution-layout";
import { SolutionTable } from "./solution-line";
import { cn } from "@/lib/utils";
import { Award } from "lucide-react";

interface WrittenQuestionLine {
  text: string;
  mark: string | null;
  /** There was an empty line above this one */
  afterBlank: boolean;
}

interface WrittenQuestionRendererProps {
  content?: string | null;
  className?: string;
}

/**
 * Detects whether a line represents question marks/points allocation
 * e.g. "২.৫", "২. ৫", "৫", "১০", "২০", "1 × 5 = 5", "5 × 6 = 30", "15", "[৫]", "(২.৫)"
 */
export function isMarksLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // 1. Bengali / English decimals or integers: 2.5, ২.৫, ২. ৫, 5, ৫, 10, ১০, ২০
  if (/^(\d+|[০-৯]+)(\s*\.\s*(\d+|[০-৯]+))?$/.test(trimmed)) return true;

  // 2. Multiplication / distribution: 1 × 5 = 5, 5 × 6 = 30, ১ × ৫ = ৫, 1x5=5
  if (/^(\d+|[০-৯]+)\s*[x×*]\s*(\d+|[০-৯]+)\s*=\s*(\d+|[০-৯]+)$/i.test(trimmed)) return true;

  // 3. Bracketed marks: [৫], (৫), [২.৫], [10], [1 × 5 = 5]
  if (/^[\[\(](\d+|[০-৯]+)(\s*\.\s*(\d+|[০-৯]+))?[\]\)]$/.test(trimmed)) return true;
  if (/^[\[\(](\d+|[০-৯]+)\s*[x×*]\s*(\d+|[০-৯]+)\s*=\s*(\d+|[০-৯]+)[\]\)]$/i.test(trimmed)) return true;

  // 4. Words: [মান: ৫], নম্বর: ২.৫, [Marks: 5], Marks - 10
  if (/^[\[\(]?(নম্বর|মান|marks)\s*[:=\-]?\s*(\d+|[০-৯]+)(\s*\.\s*(\d+|[০-৯]+))?[\]\)]?$/i.test(trimmed)) return true;
  if (/^[\[\(]?(\d+|[০-৯]+)(\s*\.\s*(\d+|[০-৯]+))?\s*(নম্বর|marks|mark)?[\]\)]?$/i.test(trimmed) && trimmed.length <= 14) return true;

  return false;
}

/**
 * Cleans and normalizes marks strings:
 * "২. ৫" -> "২.৫", "1x5=5" -> "1 × 5 = 5", "[৫]" -> "৫"
 */
export function cleanMarks(raw: string): string {
  let m = raw.trim();
  // Normalize internal spaces in decimals: "২. ৫" -> "২.৫"
  m = m.replace(/([০-৯\d])\s*\.\s*([০-৯\d])/g, "$1.$2");
  // Even spacing: "৪×১০ = ৪০" -> "৪ × ১০ = ৪০"
  m = m.replace(/\s*[x×*]\s*/g, " × ").replace(/\s*([=+])\s*/g, " $1 ");
  // Strip outer brackets if present: "[৫]" -> "৫"
  m = m.replace(/^[\[\(](.*?)[\]\)]$/, "$1").trim();
  // Strip redundant "মান:" or "Marks:" prefix if already in text
  m = m.replace(/^(মান|নম্বর|marks)\s*[:=\-]?\s*/i, "").trim();
  return m;
}

// Marks at the end of a line: "... আলোচনা করুন। ২.৫", "... উত্তর দিন। ৪ × ৫ = ২০", "... topics: 25 + 25 = 50"
const NUM = "(?:\\d{1,3}|[০-৯]{1,3})(?:\\s*\\.\\s*(?:\\d+|[০-৯]+))?";
const TRAILING_MARKS = new RegExp(`^(.*[^\\s=+×*/<>-])\\s+(${NUM}(?:\\s*[x×*+]\\s*${NUM})*(?:\\s*=\\s*${NUM})?)$`, "s");

/** Splits question text into lines, with the marks taken off the end of each one */
export function parseWrittenContent(rawText?: string | null): WrittenQuestionLine[] {
  const result: WrittenQuestionLine[] = [];
  let afterBlank = false;

  for (const line of splitLines(formatSolution(rawText))) {
    if (!line) {
      afterBlank = true;
      continue;
    }
    const prev = result[result.length - 1];
    if (isMarksLine(line)) {
      // Marks on their own line belong to the question above
      // and a total like "৪ × ৫ = ২০" belongs to the instruction above (ক), (খ)...
      const intro = line.includes("=") ? result.findLast((l) => !l.mark && !/^\(/.test(l.text)) : undefined;
      const owner = intro ?? prev;
      if (owner && !owner.mark) owner.mark = cleanMarks(line);
      else result.push({ text: "", mark: cleanMarks(line), afterBlank });
    } else {
      const m = line.match(TRAILING_MARKS);
      result.push({ text: m ? m[1] : line, mark: m ? cleanMarks(m[2]) : null, afterBlank });
    }
    afterBlank = false;
  }
  return result;
}

/** Most model answers start by repeating their question, so it need not be shown twice. */
export function repeatsQuestion(solution?: string | null, question?: string | null): boolean {
  const letters = (text?: string | null) =>
    (text || "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "").replace(/^[কখগঘঙab]/, "");
  const start = letters(question).slice(0, 28);
  return Boolean(start) && letters(solution).slice(0, 400).includes(start);
}

function MarksBadge({ mark, bangla }: { mark: string; bangla: boolean }) {
  return (
    <span className="exam-marks-badge shrink-0 self-end sm:self-start sm:mt-0.5" title={`Marks: ${mark}`}>
      <Award className="h-3.5 w-3.5 opacity-80 shrink-0 text-[#881337] dark:text-[#FDA4AF]" />
      <span className="marks-label">{bangla ? "মান:" : "Marks:"}</span>
      <span className="marks-value">{mark}</span>
    </span>
  );
}

export function WrittenQuestionRenderer({
  content,
  className,
}: WrittenQuestionRendererProps) {
  const lines = React.useMemo(() => parseWrittenContent(content), [content]);
  const layout = React.useMemo(() => layoutSolution(lines.map((l) => l.text)), [lines]);
  if (lines.length === 0) return null;

  const bangla = /[\u0980-\u09FF]/.test(content || "");

  return (
    <div
      className={cn(
        "text-sm sm:text-base md:text-lg leading-relaxed text-[#27272A] dark:text-[#E8EDF0]",
        className
      )}
    >
      {lines.map((line, idx) => {
        const { kind, isHeader, marker } = layout[idx];
        const prev = lines[idx - 1];

        if (kind === "table") {
          if (!isHeader) return null; // drawn with the first row
          let end = idx + 1;
          while (layout[end]?.kind === "table" && !layout[end].isHeader) end++;
          return (
            <div key={idx} className="mt-4">
              <SolutionTable rows={layout.slice(idx, end)} />
            </div>
          );
        }

        const hasMarker = kind === "item" && marker;
        const gap = !prev ? "" : line.afterBlank || prev.text.length > 160 ? "mt-4 sm:mt-5" : "mt-2";

        return (
          <div key={idx} className={cn("flex flex-col gap-1.5 sm:flex-row sm:justify-between sm:gap-6", gap)}>
            <div className="flex min-w-0 flex-1 gap-2">
              {hasMarker && <span className="min-w-6 shrink-0">{marker}</span>}
              <LatexRenderer
                content={hasMarker ? line.text.slice(marker.length).trim() : line.text}
                as="div"
                className="min-w-0 flex-1 whitespace-pre-wrap"
              />
            </div>
            {line.mark && <MarksBadge mark={line.mark} bangla={bangla} />}
          </div>
        );
      })}
    </div>
  );
}

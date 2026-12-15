"use client";

import * as React from "react";
import { LatexRenderer } from "./latex-renderer";
import type { SolutionLine } from "@/lib/solution-layout";
import { cn } from "@/lib/utils";

/** Formulas and short working steps stay close together; full sentences get more room. */
const isStep = (line: SolutionLine) =>
  line.kind === "text" && !line.label && (/^(\\[([]|[=∴⇒⇔]|বা,)/.test(line.body) || line.body.length < 60);

/** Space above a line, depending on what it is and what comes before it. */
export function lineGap(line: SolutionLine, prev?: SolutionLine): string {
  if (!prev) return "";
  if (line.kind === "question") {
    if (line.startsPart && prev.kind !== "question") {
      return "mt-7 sm:mt-9 border-t border-emerald-600/20 pt-6 sm:pt-7 dark:border-emerald-400/15";
    }
    return prev.kind === "question" ? "mt-2" : "mt-6";
  }
  if (line.kind === "heading") return "mt-5 sm:mt-6";
  if (line.kind === "marks") return prev.kind === "marks" ? "mt-0.5" : "mt-5";
  if (line.kind === "table" || prev.kind === "table") return "mt-3";
  if (line.kind === "term") return "mt-4";
  if (prev.kind === "term") return "mt-0.5";
  if (prev.kind === "heading") return "mt-2";
  if (prev.kind === "question") return "mt-3";
  if (line.kind === "item") return prev.kind === "item" ? "mt-2" : "mt-2.5";
  if (isStep(line) && isStep(prev)) return "mt-2";
  return "mt-3";
}

const TEXT = "text-sm sm:text-base leading-[1.8] sm:leading-[1.8] text-[#27272A]/90 dark:text-[#C9D1D9]";

export function SolutionLineView({ line }: { line: SolutionLine }) {
  if (line.kind === "question") {
    return (
      <LatexRenderer
        content={line.body}
        as="p"
        className={cn(
          "max-w-[54rem] whitespace-pre-wrap text-sm sm:text-[17px] leading-[1.7] sm:leading-[1.7] text-[#18181B] dark:text-[#F0F4F7]",
          // A whole passage in bold is hard to read
          line.body.length <= 320 && "font-semibold"
        )}
      />
    );
  }

  if (line.kind === "heading") {
    return (
      <LatexRenderer
        content={line.body}
        as="p"
        className={cn(
          "text-sm sm:text-base font-bold leading-normal",
          line.isAnswer ? "text-emerald-700 dark:text-emerald-400" : "text-[#881337] dark:text-[#FDA4AF]"
        )}
      />
    );
  }

  const isMarks = line.kind === "marks";
  const isBullet = line.marker && /^[•·◦➤✓-]$/.test(line.marker);

  return (
    <div
      className={cn(
        "flex max-w-[54rem] gap-2",
        isMarks ? "text-xs sm:text-sm leading-[1.7] sm:leading-[1.7] text-muted-foreground" : TEXT
      )}
    >
      {line.marker && (
        <span
          className={cn(
            "shrink-0",
            isBullet ? "w-3 text-center" : "min-w-6",
            !isMarks && "font-semibold text-emerald-700 dark:text-emerald-400"
          )}
        >
          {isBullet ? "•" : line.marker}
        </span>
      )}
      <div className="min-w-0 flex-1 whitespace-pre-wrap">
        {line.label && (
          <>
            <LatexRenderer
              content={line.label}
              className={cn("font-semibold", !isMarks && "text-[#18181B] dark:text-[#F0F4F7]")}
            />{" "}
          </>
        )}
        <LatexRenderer content={line.body} />
      </div>
    </div>
  );
}

export function SolutionTable({ rows }: { rows: SolutionLine[] }) {
  const head = rows[0].isHeader ? rows[0] : null;
  const body = head ? rows.slice(1) : rows;
  const cell = "border-b border-r border-border/60 px-3 py-2 sm:px-4 sm:py-2.5 text-left align-top last:border-r-0";
  // Bullets inside one cell go on their own lines
  const lines = (text: string) => text.replace(/\s*·\s+/g, "\n• ").trim();

  return (
    <div className="w-fit max-w-full overflow-x-auto rounded-xl border border-border/60 bg-card">
      <table className={cn("border-collapse", TEXT)}>
        {head && (
          <thead>
            <tr className="bg-emerald-500/10">
              {head.cells!.map((c, i) => (
                <th key={i} className={cn(cell, "font-semibold text-[#18181B] dark:text-[#F0F4F7]")}>
                  <LatexRenderer content={c} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((row, r) => (
            <tr key={r} className="last:[&>td]:border-b-0">
              {row.cells!.map((c, i) => (
                <td key={i} className={cn(cell, "min-w-24", i === 0 && c.length < 40 && "font-medium")}>
                  <LatexRenderer content={lines(c)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

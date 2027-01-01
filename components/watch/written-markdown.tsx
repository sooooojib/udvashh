"use client";

import * as React from "react";
import { LatexRenderer } from "@/components/exams/latex-renderer";
import { BookFigure, FigureCropsContext } from "./book-figure";
import type { FigureLayout } from "@/lib/written-figures";
import { fixMathLine } from "@/lib/fix-math";

// Marks ("1×5=5") are printed only in questions: in a solution the same shape is a working
const ShowMarks = React.createContext(true);
// The BCS exams the card already shows as chips; a tag in the text naming only these is left out
const ChipExams = React.createContext<string[]>([]);
const examNumbers = (text: string) => text.match(/[০-৯0-9]+/g) ?? [];

// The book text uses a small part of markdown: tables, lists, **bold**, a few headings and quotes.
// Line breaks matter, so every line stays its own line.

const clean = (s: string) =>
  s
    // Collapse multi-line figure alt text so line-splitting never breaks ![...](fig:...)
    .replace(/!\[([^\]]*)\]\((fig:[^)]+)\)/g, (_, alt, fig) => `![${alt.replace(/\s*\n\s*/g, " ").trim()}](${fig})`)
    // Convert HTML lists cleanly (inline inside table cells, bulleted outside)
    .replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) =>
      inner
        .replace(/<li[^>]*>/gi, "• ")
        .replace(/<\/li>/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(sup|sub|b|i|span|p|div|strong|em|ul|ol|li)[^>]*>/gi, "");

// Maths stays whole; only the text around it is decorated
const MATH = /(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?!\$)[^$\n]+?\$)/;

// (a) (ii) (খ) (১) at any place, and "০১." "1." "ii." at the start of a line
const LABEL = String.raw`(?:^|(?<=\s))\((?:[a-z]|[ivx]{1,4}|[ক-ঙ]|[0-9০-৯]{1,2})\)|^\s*(?:[0-9০-৯]{1,2}|[ivx]{1,4})[.)](?=\s)`;
// 1×5=5, 3 × 10 = 30, 10+7+3=20 (standing alone), and a bare mark after "words." or ":" at the end of an instruction
// A sum inside a longer working ("৯x + ১২ + ৫৪ = ১২০ - ৯x") is maths, not marks: nothing may be added on either side.
const ALONE_BEFORE = String.raw`(?<![\w০-৯.]|[+\-−×÷=*/^]\s*)`;
const ALONE_AFTER = String.raw`(?![\w(০-৯]|\s*[+\-−×÷=*/^])`;
const MARKS = String.raw`${ALONE_BEFORE}(?:[0-9০-৯]+\s*[×xX]\s*[0-9০-৯]+\s*[=\-]\s*[0-9০-৯]+|[0-9০-৯]+(?:\s*\+\s*[0-9০-৯]+)+\s*=\s*[0-9০-৯]+)${ALONE_AFTER}|(?<=(?:words\)?|passage|following|essay|below|items|sentences|questions|text|letter|report|paragraph|summary)[.:]?\s+)[0-9]{1,2}\s*$`;
const TAG = String.raw`\[[^\]\n]*(?:বিসিএস|BCS)[^\]\n]*\]`;
const DECOR = new RegExp(`(${TAG})|(${MARKS})|(${LABEL})`, "gi");

function Decorated({ text }: { text: string }) {
  const showMarks = React.useContext(ShowMarks);
  const chips = React.useContext(ChipExams);
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(DECOR)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [whole, tag, marks] = m;
    if (tag && chips.length && examNumbers(tag).every((n) => chips.includes(n))) {
      // the card already shows this question's BCS exams as chips: not a second time in the text
      if (out.length && typeof out[out.length - 1] === "string") out[out.length - 1] = (out[out.length - 1] as string).trimEnd();
    } else if (tag) {
      out.push(
        <span key={at} className="mx-0.5 inline-block whitespace-nowrap rounded-md bg-[#FFF1F2] px-1.5 py-px align-middle text-[0.72em] font-semibold text-[#881337] dark:bg-[#881337]/20 dark:text-[#FDA4AF]">
          {tag.slice(1, -1).trim()}
        </span>
      );
    } else if (marks && !showMarks) {
      out.push(marks);
    } else if (marks) {
      out.push(
        <span key={at} className="ml-1 inline-block whitespace-nowrap rounded-md border border-border/60 px-1.5 py-px align-middle text-[0.72em] font-semibold tabular-nums text-muted-foreground dark:border-[#1F2C34]">
          Marks {marks.trim()}
        </span>
      );
    } else {
      out.push(
        <strong key={at} className="font-bold text-[#881337] dark:text-[#FDA4AF]">
          {whole}
        </strong>
      );
    }
    last = at + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function Plain({ text }: { text: string }) {
  return (
    <>
      {/* the book's maths often runs over several lines: each line is repaired on its own */}
      {fixMathLine(text).split(MATH).map((piece, i) =>
        i % 2 ? <LatexRenderer key={i} content={piece} /> : piece ? <Decorated key={i} text={piece} /> : null
      )}
    </>
  );
}

// The book underlines the words a question asks about
function Underlined({ text }: { text: string }) {
  return (
    <>
      {text.split(/<u>([\s\S]*?)<\/u>/g).map((piece, i) =>
        i % 2 ? (
          <u key={i} className="decoration-[#BE123C]/60 underline-offset-4">
            <Plain text={piece} />
          </u>
        ) : piece ? (
          <Plain key={i} text={piece} />
        ) : null
      )}
    </>
  );
}

// A picture cut from the book: ![what it shows](fig:p0306-1.png), served only to allowed accounts
const FIGURE = /!\[([^\]]*)\]\(fig:(p\d{4}-(?:\d{1,2}|g\d{1,2}-\d{1,2})\.png)\)/;

function Inline({ text }: { text: string }) {
  const parts = clean(text).split(FIGURE);
  if (parts.length > 1) {
    // split() gives text, alt, name, text, alt, name, ...
    return (
      <>
        {parts.map((piece, i) =>
          i % 3 === 2 ? (
            <BookFigure key={i} name={piece} alt={parts[i - 1].replace(/^চিত্র:\s*/, "")} />
          ) : i % 3 === 0 && piece ? (
            <InlineText key={i} text={piece} />
          ) : null
        )}
      </>
    );
  }
  return <InlineText text={text} />;
}

function InlineText({ text }: { text: string }) {
  // Require non-star content inside **...** so literal (**) or *********** never trigger accidental bolding
  const pieces = clean(text).split(/\*\*(?=[^\s*])([^\n]+?)(?<=[^\s*])\*\*/g);
  return (
    <>
      {pieces.map((piece, i) =>
        piece ? (
          i % 2 ? (
            <strong key={i} className="font-semibold text-foreground">
              <Underlined text={piece} />
            </strong>
          ) : (
            <Italic key={i} text={piece} />
          )
        ) : null
      )}
    </>
  );
}

/** *quote* in italics. Maths is left alone, and a star next to a space or a letter (2 * 3, a*b) is not italics. */
const ITALIC = /(?<![*\w\\])\*(?![*\s])([^*\n]+?)(?<![\s*\\])\*(?![*\w])/g;

const HAS_ITALIC = new RegExp(ITALIC.source);

function Italic({ text }: { text: string }) {
  const parts = text.split(new RegExp(MATH.source, "g"));
  if (!parts.some((p, i) => i % 2 === 0 && HAS_ITALIC.test(p))) return <Underlined text={text} />;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <Underlined key={i} text={part} />
        ) : (
          part.split(ITALIC).map((bit, j) =>
            bit ? (j % 2 ? <em key={`${i}-${j}`}><Underlined text={bit} /></em> : <Underlined key={`${i}-${j}`} text={bit} />) : null
          )
        )
      )}
    </>
  );
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

function Table({ rows }: { rows: string[] }) {
  const body = rows.filter((r) => !/^\|?\s*:?-{2,}/.test(r.trim()));
  const hasHead = rows.length > 1 && /^\|?\s*:?-{2,}/.test(rows[1]?.trim() ?? "");
  const [head, ...rest] = hasHead ? body : [null, ...body];
  const headCells = head ? cells(head) : null;
  const bodyRows = rest.map((r) => cells(r!));
  const colCount = Math.max(headCells?.length ?? 0, ...bodyRows.map((r) => r.length));
  const pad = (row: string[]) => (row.length < colCount ? [...row, ...Array(colCount - row.length).fill("")] : row);
  return (
    <div className="my-2 mx-auto w-fit max-w-full overflow-x-auto">
      <table className="border-collapse text-[0.9em]">
        {headCells && (
          <thead>
            <tr>
              {pad(headCells).map((c, i) => (
                <th key={i} className="border border-border/60 bg-muted/60 px-2 py-1.5 text-left font-semibold dark:border-[#1F2C34] dark:bg-black/40">
                  <Inline text={c} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {bodyRows.map((r, ri) => (
            <tr key={ri}>
              {pad(r).map((c, i) => (
                <td key={i} className="border border-border/60 px-2 py-1.5 align-top dark:border-[#1F2C34]">
                  <Inline text={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A \begin{aligned} ... \end{aligned} block written over several lines is one piece of maths (its rows end in "\\"):
 * put it on one line as display maths, without the \( \) the book put around single cells. KaTeX has no tabular: array.
 */
function joinBlocks(text: string): string {
  return text.replace(/\\begin\{(\w+\*?)\}[\s\S]*?\\end\{\1\}/g, (block) =>
    block.includes("\n")
      ? "\\[" + block.replace(/\\[()[\]]/g, "").replace(/\{tabular\}/g, "{array}").replace(/\s*\n\s*/g, " ") + "\\]"
      : block
  );
}

/** marks={false} for solutions: no "Marks" badges there */
// "System Software: ...", "১. Application Layer: ...", "(ক) প্রথমত: ...", "Cache memory এর কাজ:":
// a short label (up to 7 words, optionally after a list marker) ending in a colon is bold.
// Not option lines "(ক) Chase: Mental" (labels={false}), analogies "Cloth :: ?", times "৭:৪৫", links, visarga words, or maths.
const LABEL_PREFIX = String.raw`\s*(?:■\s+)?(?:(?:[0-9০-৯]{1,2}|[ivx]{1,4}|[a-h]|[ক-ঞ])[.)।]\s+|\((?:[0-9০-৯]{1,2}|[ivx]{1,4}|[a-h]|[ক-ঞ])\)\s+)?`;
const LABEL_COLON = new RegExp(`^(${LABEL_PREFIX})([^\\s:ঃ*|=\\\\[(!০-৯0-9][^:ঃ\\n*=\\\\।?|[\\]]{0,56}?)\\s*([:ঃ])(?=\\s|$)`);
function boldLabel(line: string) {
  if (line.includes("::") || line.includes("](fig:")) return line; // analogies; pictures "![চিত্র: ...](fig:...)"
  const m = line.match(LABEL_COLON);
  if (!m) return line;
  const label = m[2].trim();
  // Don't half-bold a quoted title/sentence when its opening quote isn't closed before the colon
  const qMatch = label.match(/^(['‘"“])/);
  if (qMatch) {
    const close = qMatch[1] === "‘" ? "’" : qMatch[1] === "“" ? "”" : qMatch[1];
    if (!label.slice(1).includes(close)) return line;
  }
  // Don't split inside an unclosed parenthesis like "হযরত মুহাম্মদ (স:)"
  if ((label.match(/\(/g) || []).length > (label.match(/\)/g) || []).length) return line;
  if (label.split(/\s+/).length > 7 || !/[A-Za-z\u0980-\u09E5\u09F0-\u09FF]/.test(label)) return line;
  return `${m[1]}**${label}${m[3]}**${line.slice(m[0].length)}`;
}

/**
 * Pictures the owner moved on the site: each move steps over one line of text. The picture is taken out of its
 * line and becomes a line of its own. A table counts as one line, so a picture never lands inside it.
 */
function moveFigures(text: string, layouts: Record<string, FigureLayout>) {
  const moved = Object.entries(layouts).filter(([name, l]) => l.shift && text.includes(`(fig:${name})`));
  if (!moved.length) return text;
  const lines = text.split("\n");
  const isRow = (i: number) => lines[i]?.trim().startsWith("|");
  for (const [name, { shift = 0 }] of moved) {
    const at = lines.findIndex((l) => l.includes(`(fig:${name})`));
    const token = lines[at].match(new RegExp(String.raw`!\[[^\]]*\]\(fig:${name.replace(/[.]/g, "\\.")}\)`))?.[0];
    if (!token) continue;
    const rest = lines[at].replace(token, "");
    let p = at + 1; // where the picture goes: before lines[p]
    if (rest.trim()) lines[at] = rest.trimEnd();
    else {
      lines.splice(at, 1);
      p = at;
    }
    for (let n = 0; n < Math.abs(shift); n++) {
      if (shift > 0) {
        let j = p;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j >= lines.length) break;
        while (isRow(j + 1) && isRow(j)) j++;
        p = j + 1;
      } else {
        let j = p - 1;
        while (j >= 0 && !lines[j].trim()) j--;
        if (j < 0) break;
        while (isRow(j - 1) && isRow(j)) j--;
        p = j;
      }
    }
    lines.splice(p, 0, token);
  }
  return lines.join("\n");
}

/** labels: bold a short "word:" at the start of a line (off for MCQ choices such as "Chase: Mental") */
/** chips: the BCS exams the card shows as chips; a "[৪৭ ও ৩৬তম বিসিএস]" tag naming only these is not shown again */
export function WrittenMarkdown({
  text,
  marks = true,
  labels = true,
  chips,
}: {
  text: string;
  marks?: boolean;
  labels?: boolean;
  chips?: string[];
}) {
  const { layouts } = React.useContext(FigureCropsContext);
  const lines = moveFigures(joinBlocks(clean(text)), layouts).split("\n");
  const out: React.ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (t.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(lines[i++]);
      i--;
      out.push(<Table key={i} rows={rows} />);
    } else if (!t) {
      out.push(<div key={i} className="h-2" />);
    } else if (/^---+$/.test(t)) {
      out.push(<hr key={i} className="my-2 border-border/60 dark:border-[#1F2C34]" />);
    } else if (/^#+ /.test(t)) {
      out.push(
        <p key={i} className="mt-2 font-semibold text-foreground">
          <Inline text={t.replace(/^#+ /, "")} />
        </p>
      );
    } else if (/^>/.test(t)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>/.test(lines[i].trim())) {
        quoteLines.push(lines[i++].trim().replace(/^>+\s*/, ""));
      }
      i--;
      while (quoteLines.length && !quoteLines[0]) quoteLines.shift();
      while (quoteLines.length && !quoteLines[quoteLines.length - 1]) quoteLines.pop();
      if (quoteLines.length > 0) {
        out.push(
          <blockquote
            key={i}
            className="my-1.5 space-y-1 border-l-2 border-[#881337]/40 pl-3.5 italic"
          >
            {quoteLines.map((qLine, qi) =>
              qLine ? (
                <p key={qi}>
                  <Inline text={qLine} />
                </p>
              ) : (
                <div key={qi} className="h-1.5" />
              )
            )}
          </blockquote>
        );
      }
    } else if (/^[-*•] /.test(t)) {
      out.push(
        <p key={i} className="flex gap-2 pl-1">
          <span aria-hidden className="select-none text-[#BE123C] dark:text-[#FDA4AF]">•</span>
          <span>
            <Inline text={labels ? boldLabel(t.slice(2)) : t.slice(2)} />
          </span>
        </p>
      );
    } else {
      out.push(
        <p key={i}>
          <Inline text={labels ? boldLabel(line) : line} />
        </p>
      );
    }
  }
  return (
    <ShowMarks.Provider value={marks}>
      <ChipExams.Provider value={chips ? chips.flatMap(examNumbers) : []}>
        <div className="space-y-1.5 leading-[1.7]">{out}</div>
      </ChipExams.Provider>
    </ShowMarks.Provider>
  );
}

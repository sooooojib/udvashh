/**
 * Works out what each line of a solution is, so it can be styled for reading.
 *
 * It only labels lines. It never splits, joins, reorders or rewrites them: photo
 * positions are saved as line numbers (#line=N), so the line count must not change.
 */
export type LineKind = "question" | "heading" | "marks" | "item" | "table" | "term" | "text";

export interface SolutionLine {
  kind: LineKind;
  /** Bullet or number shown in its own column, e.g. "•", "১।", "(i)" */
  marker?: string;
  /** Bold lead-in, e.g. "ভূমিকা:" or "Audacious" */
  label?: string;
  /** The rest of the line */
  body: string;
  /** Cells of a table row */
  cells?: string[];
  /** First row of a table */
  isHeader?: boolean;
  /** Starts a new sub-question: (ক), (খ)... */
  startsPart?: boolean;
  /** Heading that opens the answer itself, not the marking guide */
  isAnswer?: boolean;
}

const MATH = /(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\\\([\s\S]*?\\\)|\$(?!\$)[\s\S]*?\$)/g;
const MARKS = /^(?:নম্বর\s*ব[ণন]্টন|marks?\s+distribution|number\s+distribution)/i;
const NOTE = /^\[\s*বি\s*[.:ঃ]?\s*দ্র/;
const ANSWER = /^(?:নমুনা\s*উত্তর|উত্তর|সমাধান|sample\s+answers?|answers?|correct\s+version|translation)\s*:?$/i;
const GUIDE = /^(?:উত্তর লেখার\s*)?নির্দেশনা ও নম্বর ব[ণন]্টন\s*:/;
const PART = /^\(\s*[ক-ঞa-h]\s*\)/;
const MARKER =
  /^([•·◦➤✓-]|[০-৯]{1,2}[.)।]|\d{1,2}[.)।]|\([০-৯\d]{1,2}\)|\((?:[ivx]{1,5}|[a-h]|[ক-ঞ])\)|(?:[ivx]{1,5}|[a-h]|[ক-ঞ])[.)])\s+(?!(?:ও|নং|এবং|হতে|থেকে|এ|এর|and|is|are)\s)(?=\S)/;

/** Splits text into lines. A line break inside a formula does not split it. */
export function splitLines(text: string): string[] {
  return text
    .replace(MATH, (m) => m.replace(/\n/g, "\u0002"))
    .split("\n")
    .map((l) => l.trim().replace(/\u0002/g, "\n"));
}

const letters = (text?: string | null) => (text || "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

/** Splits "A | B | C" into cells. A "|" inside a formula is not a divider. */
export function tableCells(line: string): string[] | null {
  const formulas: string[] = [];
  const safe = line.replace(MATH, (m) => `\u0001${formulas.push(m) - 1}\u0001`);
  const cells = safe.split(/\s+\|\s+/);
  if (cells.length < 2) return null;
  return cells.map((c) => c.replace(/\u0001(\d+)\u0001/g, (_, i) => formulas[Number(i)]).trim());
}

function splitLabel(text: string): { label?: string; body: string } {
  // "ভূমিকা: ..." or "Application Layer: ..." — require whitespace after colon so "10:30", "পৌন:পুনিক", "(স:)" never split
  const m = text.match(/^([^:ঃ।|=\\$]{2,60}?)\s?([:ঃ])\s+(?=\S)/);
  if (!m) return { body: text };
  const label = m[1].trim();
  // Skip unclosed quotes or unclosed parentheses before the colon
  const qMatch = label.match(/^(['‘"“])/);
  if (qMatch) {
    const close = qMatch[1] === "‘" ? "’" : qMatch[1] === "“" ? "”" : qMatch[1];
    if (!label.slice(1).includes(close)) return { body: text };
  }
  if ((label.match(/\(/g) || []).length > (label.match(/\)/g) || []).length) return { body: text };
  if (/[\p{L}\p{M}]{2}/u.test(label) && label.split(/\s+/).length <= 7) {
    return { label: `${label}${m[2]}`, body: text.slice(m[0].length) };
  }
  return { body: text };
}

export function layoutSolution(lines: string[], question?: string | null): SolutionLine[] {
  const asked = letters(question);
  const rows = lines.map(tableCells);
  const isRow = (i: number) =>
    Boolean(rows[i]) && (rows[i - 1]?.length === rows[i]!.length || rows[i + 1]?.length === rows[i]!.length);

  let inMarks = false;
  // After "Answer:" a line that also appears in the question is part of the answer
  let answering = false;

  return lines.map((line, i): SolutionLine => {
    if (isRow(i)) {
      const isHeader = !(isRow(i - 1) && rows[i - 1]!.length === rows[i]!.length);
      return { kind: "table", cells: rows[i]!, isHeader, body: line };
    }

    // Written exams repeat the question inside the answer
    const plain = letters(line);
    const isPart = Boolean(asked) && PART.test(line);
    if (asked && (isPart || (plain.length >= (answering ? 40 : 14) && asked.includes(plain)))) {
      inMarks = false;
      if (isPart) answering = false;
      return { kind: "question", startsPart: isPart, body: line };
    }

    if (NOTE.test(line)) return { kind: "marks", body: line };
    if (MARKS.test(line)) {
      inMarks = true;
      answering = true;
      return { kind: "marks", ...splitLabel(line), ...(/:$/.test(line) ? { label: line, body: "" } : {}) };
    }

    const marker = line.match(MARKER)?.[1];
    const rest = marker ? line.slice(line.match(MARKER)![0].length) : line;

    if (GUIDE.test(line)) {
      inMarks = false;
      answering = true;
      return { kind: "heading", body: line };
    }

    if (
      !marker &&
      (ANSWER.test(line) ||
        (line.length <= 60 &&
          /:$/.test(line) &&
          !/[\\$]/.test(line) &&
          !/[।?!]/.test(line) &&
          !/(?:যথা|যেমন|হলো|হল|নিম্নরূপ)\s*:$/.test(line)))
    ) {
      inMarks = false;
      answering = true;
      return { kind: "heading", isAnswer: ANSWER.test(line), body: line };
    }

    if (inMarks) return { kind: "marks", marker, body: rest };
    if (marker) return { kind: "item", marker, ...splitLabel(rest) };

    // Vocabulary: "Audacious = দুঃসাহসী; Bold, Daring."
    const term = !asked && line.match(/^([A-Z][A-Za-z' /-]{1,32}?)\s*=\s*(?=.*[\u0980-\u09FF])/);
    if (term && !/[\\$]/.test(line)) {
      return { kind: "term", label: term[1], body: `= ${line.slice(term[0].length)}` };
    }

    return { kind: "text", ...splitLabel(line) };
  });
}

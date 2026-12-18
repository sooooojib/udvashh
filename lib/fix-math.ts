/**
 * The written book's maths often spans several lines: "\(" on one line, "\)" a few lines later (or never),
 * and the lines between have no markers at all. The site shows one line at a time, so each line is repaired
 * here: a "\(" with no end is closed at the end of the line, a "\)" with no start gets one, and a run of
 * LaTeX with no markers (\frac, \Rightarrow, \therefore ...) is marked as maths. Bangla words stay text;
 * Bangla digits count as maths. "\text{...}" is kept with its maths.
 */

// Bangla letters and the danda: text, not maths (Bangla digits ০-৯ are U+09E6-09EF and are left out)
const WORD = /[\u0980-\u09E5\u09F0-\u09FF\u0964\u0965]/;
// "\(...\)", "\[...\]", "$$...$$", "$...$" already complete on the line
const DONE = /\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?!\$)[^$\n]+?\$/g;
const COMMAND = /\\[a-zA-Z]+|\\[()[\]]/;   // a command, or a lone \( \) \[ \]

export function fixMathLine(line: string): string {
  if (!line.includes("\\")) return line;
  // "A\B" (set difference) is not a command: \setminus
  line = line.replace(/(?<=[A-Za-z)ᶜ]\s?)\\([A-EU])(?![a-zA-Z])/g, "\\setminus $1");
  let out = "";
  let last = 0;
  for (const m of line.matchAll(DONE)) {
    out += fixText(line.slice(last, m.index)) + m[0];
    last = (m.index ?? 0) + m[0].length;
  }
  return out + fixText(line.slice(last));
}

/** Text with no complete maths in it: find the runs of LaTeX and mark them */
function fixText(text: string): string {
  if (!COMMAND.test(text)) return text;
  // Split into runs of maths-like characters and runs of Bangla words. "\text{...}" belongs to the maths.
  const runs: { math: boolean; s: string }[] = [];
  let i = 0;
  while (i < text.length) {
    // "\\text{...}" and any "{...}" (a \\frac{মোট}{৪} part) stay with the maths around them
    const textGroup = /^(?:\\text)?\{[^{}]*\}/.exec(text.slice(i));
    const piece = textGroup ? textGroup[0] : text[i];
    const math = textGroup ? true : !WORD.test(piece);
    const prev = runs[runs.length - 1];
    if (prev && prev.math === math) prev.s += piece;
    else runs.push({ math, s: piece });
    i += piece.length;
  }
  return runs
    .map(({ math, s }) => {
      if (!math || !COMMAND.test(s)) return s;
      // Keep spaces and punctuation at the edges outside: "আছে, \(x = 1" -> "আছে, \(x = 1\)"
      const lead = /^[\s,;:।]*/.exec(s)![0];
      const tail = /[\s,;:।]*$/.exec(s.slice(lead.length))![0];
      const body = s
        .slice(lead.length, s.length - tail.length)
        .replace(/\\[()[\]]/g, "")
        .trim();
      return body ? `${lead}\\(${body}\\)${tail}` : lead + tail;
    })
    .join("");
}

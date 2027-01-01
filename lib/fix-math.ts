/**
 * The written book's maths often spans several lines: "\(" on one line, "\)" a few lines later (or never),
 * and the lines between have no markers at all — or use raw ASCII notation like "^6C_4", "2^(1-x)", "S_10",
 * "I_1 + I_2 = I_3", "log_k a", "sqrt[25]{...}". The site shows one line at a time, so each line is repaired
 * here: incomplete "\(" / "\)" are closed, runs of LaTeX or ASCII superscript/subscript math are normalized
 * and wrapped in "\(...\)", while Bangla prose, SQL identifiers (Class_Roll), and blank lines (_____) stay text.
 */

// Bangla letters and the danda: text, not maths (Bangla digits ০-৯ are U+09E6-09EF and stay with maths)
const WORD = /[\u0980-\u09E5\u09F0-\u09FF\u0964\u0965]/;
// "\(...\)", "\[...\]", "$$...$$", "$...$" already complete on the line
const DONE = /\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?!\$)[^$\n]+?\$/g;
const COMMAND = /\\[a-zA-Z]+|\\[()[\]]/; // a LaTeX command, or a lone \( \) \[ \]

// Raw ASCII math indicators (excludes SQL/code identifiers like Class_Roll, blanks _____, and stray _quote)
const ASCII_COMB = /\^(?:\{?[0-9০-৯a-zA-Z]+\}?)[CP]_(?:\{?[0-9০-৯a-zA-Z]+\}?)/;
const ASCII_CARET = /(?:[0-9০-৯a-zA-Z)√²³¹]|\})\^(?:[({-]?[0-9০-৯a-zA-Z])/;
const ASCII_SUB =
  /(?<![A-Za-z_])(?:log|sin|cos|tan|lim|[A-Za-zΠΣ])_(?:\{[^{}]+\}|[0-9০-৯∞]+|in\b|out\b|[a-zA-Z](?![a-z_]))/;
const ASCII_SQRT = /\bsqrt\[/;

function hasMath(text: string): boolean {
  return COMMAND.test(text) || ASCII_COMB.test(text) || ASCII_CARET.test(text) || ASCII_SUB.test(text) || ASCII_SQRT.test(text);
}

/** Normalize raw ASCII superscript/subscript math (e.g. ^6C_4, 2^(1-x), S_10, I_in) into valid KaTeX LaTeX. */
function normalizeAsciiMath(raw: string): string {
  let s = raw;

  // 1. Bare sqrt[n]{...} -> \sqrt[n]{...}
  s = s.replace(/(?<!\\)\bsqrt\[/g, "\\sqrt[");

  // 2. Combinations / permutations: ^6C_4, ^15C_3, ^nC_1, ^9P_2, ^১০C_৫ -> {}^{6}C_{4}
  s = s.replace(
    /\^\{?([0-9০-৯a-zA-Z]+)\}?([CP])_\{?([0-9০-৯a-zA-Z]+)\}?(?![0-9০-৯a-zA-Z_])/g,
    "{}^{$1}$2_{$3}"
  );

  // 3. Parenthesized exponents: ^((x+1)/2), ^(q-r), ^(-1), ^(a²+ab+b²) -> ^{...}
  //    Match balanced parens up to 1 level of nesting inside ^(...)
  s = s.replace(/\^\(((?:[^()]|\([^()]*\))+)\)/g, "^{$1}");

  // 4. Signed or multi-char unbraced exponents: ^-1, ^-x, ^16, ^১৬, ^25 -> ^{-1}, ^{16}
  s = s.replace(/\^(-[0-9০-৯a-zA-Z]+|[0-9০-৯]{2,})/g, "^{$1}");

  // 5. Subscripts: I_in / I_out -> I_{\text{in}}, S_10 / S_৮ / S_∞ -> S_{10} / S_{\infty}
  s = s.replace(/(?<![A-Za-z_])([A-Za-z])_(in|out)\b/g, "$1_{\\text{$2}}");
  s = s.replace(/(?<![A-Za-z_])(log|sin|cos|tan|lim|[A-Za-zΠΣ])_([0-9০-৯]{2,}|∞)/g, (_, b, sub) =>
    `${b}_{${sub === "∞" ? "\\infty" : sub}}`
  );

  // 6. Unicode superscript runs (e.g. xyᵖ⁻¹, a², x³, 2¹) — only when not already right after ^
  s = s.replace(/(?<!\^)([⁰¹²³⁴⁵⁶⁷⁸⁹ᵖʳⁿ⁻]+)/g, (run) => {
    const map: Record<string, string> = {
      "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
      "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
      "ᵖ": "p", "ʳ": "r", "ⁿ": "n", "⁻": "-",
    };
    const ascii = [...run].map((ch) => map[ch] ?? ch).join("");
    return `^{${ascii}}`;
  });

  // 7. Unicode roots: ³√3 -> \sqrt[3]{3}, √5 -> \sqrt{5}, √(x+1) -> \sqrt{x+1}
  s = s.replace(/\^\{3\}√\(([^)]+)\)/g, "\\sqrt[3]{$1}");
  s = s.replace(/\^\{3\}√([0-9০-৯a-zA-Z]+)/g, "\\sqrt[3]{$1}");
  s = s.replace(/√\(([^)]+)\)/g, "\\sqrt{$1}");
  s = s.replace(/√([0-9০-৯a-zA-Z]+)/g, "\\sqrt{$1}");

  // 8. Unicode operators & standard functions
  s = s
    .replace(/Π_/g, "\\prod_")
    .replace(/Σ_/g, "\\sum_")
    .replace(/Σ/g, "\\sum ")
    .replace(/⇒/g, "\\Rightarrow ")
    .replace(/∴/g, "\\therefore ")
    .replace(/∵/g, "\\because ")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .replace(/≠/g, "\\neq ")
    .replace(/≤/g, "\\leq ")
    .replace(/≥/g, "\\geq ")
    .replace(/±/g, "\\pm ")
    .replace(/∞/g, "\\infty ")
    .replace(/∩/g, "\\cap ")
    .replace(/∪/g, "\\cup ")
    .replace(/(?<![\\a-zA-Z])(log|sin|cos|tan)(?![a-zA-Z])/g, "\\$1");

  // 9. Prevent KaTeX "Double superscript" when something like a^{2}^{3} occurred
  s = s.replace(/\^\{([^{}]+)\}\^\{([^{}]+)\}/g, "^{($1)($2)}");

  return s;
}

export function fixMathLine(line: string): string {
  if (!line.includes("\\") && !line.includes("^") && !line.includes("_") && !line.includes("sqrt[")) {
    return line;
  }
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

/** Text with no complete maths in it: find the runs of LaTeX or ASCII math and mark them */
function fixText(text: string): string {
  if (!hasMath(text)) return text;

  // Split into runs of maths-like characters and runs of Bangla words (or leading list markers / equation tags).
  // "\text{...}" and "{...}" stay with the maths around them.
  const runs: { math: boolean; s: string }[] = [];
  let i = 0;
  while (i < text.length) {
    // Keep leading list markers like "(a) ", "(i) ", "i. ", "1. ", "a. " outside math so Decorated styles them in burgundy
    if (i === 0) {
      const leadMarker = /^\s*(?:\((?:[a-z]|[ivx]{1,4}|[ক-ঙ]|[0-9০-৯]{1,2})\)|(?:[0-9০-৯]{1,2}|[ivx]{1,4}|[a-h])[.)])\s+/.exec(text);
      if (leadMarker) {
        runs.push({ math: false, s: leadMarker[0] });
        i += leadMarker[0].length;
        continue;
      }
    }
    // Keep trailing dotted equation labels like " ........ (i)" or " ....... (1)" outside math
    const eqDots = /^\s*\.{3,}\s*(?:\([0-9ivx]+\))?/.exec(text.slice(i));
    if (eqDots && !eqDots[0].includes("∞")) {
      runs.push({ math: false, s: eqDots[0] });
      i += eqDots[0].length;
      continue;
    }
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
      if (!math || !hasMath(s)) return s;
      // Keep spaces, brackets/parens wrapping Bangla notes, and punctuation at the edges outside:
      // e.g. "আছে, \(x = 1" -> "আছে, \(x = 1\)", "[3^x = a ধরে]" -> "[\(3^x = a\) ধরে]"
      const lead = /^[\s,;:।[\]]*/.exec(s)![0];
      const tail = /[\s,;:।[\]]*$/.exec(s.slice(lead.length))![0];
      let body = s
        .slice(lead.length, s.length - tail.length)
        .replace(/\\[()[\]]/g, "")
        .trim();
      if (!body) return lead + tail;

      // Balance outer "(" or ")" if a Bangla phrase was split right after "(" or before ")"
      let extraLead = "";
      let extraTail = "";
      while (body.startsWith("(") && (body.match(/\(/g) || []).length > (body.match(/\)/g) || []).length) {
        extraLead += "(";
        body = body.slice(1).trimStart();
      }
      while (body.endsWith(")") && (body.match(/\)/g) || []).length > (body.match(/\(/g) || []).length) {
        extraTail = ")" + extraTail;
        body = body.slice(0, -1).trimEnd();
      }
      if (!body) return lead + extraLead + extraTail + tail;

      // Only run ASCII-math normalization when raw ASCII math is present (don't disturb clean LaTeX)
      if (!COMMAND.test(body) || ASCII_COMB.test(body) || ASCII_CARET.test(body) || ASCII_SUB.test(body) || ASCII_SQRT.test(body)) {
        body = normalizeAsciiMath(body);
      }

      return `${lead}${extraLead}\\(${body}\\)${extraTail}${tail}`;
    })
    .join("");
}

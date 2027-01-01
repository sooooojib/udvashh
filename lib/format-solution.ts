/**
 * Prepare scraped solution text for display.
 *
 * Line breaks come from the original page, so this keeps them exactly as they are.
 * Do not add rules that guess where a sentence, heading or formula should break:
 * they split flowing text and formulas in the wrong places.
 */
export function formatSolution(text?: string | null): string {
  if (!text) return "";

  return text
    .replace(/^\s*(?:Solution|সমাধান|ব্যাখ্যা)\s*:\s*/i, "")
    .replace(/\[images\]/g, "")
    // Invisible characters that can disturb spacing and direction
    .replace(/[\u200b\u200e\u200f\ufeff]/g, "")
    // Symbol-font bullets and list bullets: one style, each on its own line
    .replace(/\s*(?:[●•▪★⁃❖\uf0b7]\ufe0e?)\s*/g, "\n• ")
    // Raw markdown `# ` list/heading markers scraped from portal -> clean bullet (preserves line count)
    .replace(/^#+\s+/gm, "• ")
    // Missing space between sentences: "হয়।সুইচ" -> "হয়। সুইচ", "Reforms.প্রশাসনিক" -> "Reforms. প্রশাসনিক"
    .replace(/।([A-Za-z\u0980-\u09FF])/g, "। $1")
    .replace(/([A-Za-z]{2,}\.)([\u0980-\u09FF])/g, "$1 $2")
    .replace(/[ \t]+/g, " ")
    .replace(/^ | $/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

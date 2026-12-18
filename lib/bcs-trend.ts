export type OptionKey = "A" | "B" | "C" | "D";

export interface BcsQuestion {
  bcs: number;
  number: number;
  topic: string;
  /** From the 24th BCS exam that was cancelled and held again */
  cancelled?: true;
  question: string;
  /** Served by /api/bcs-image, only to signed-in users */
  image?: { width: number; height: number; alt: string };
  /** Missing when our source has no option pictures */
  options?: Record<OptionKey, string>;
  /** null when the question is unscored */
  answer: OptionKey | null;
  /** Why it cannot be answered here: no right option, or the options are missing */
  unscored?: string;
  /** Set when trusted sources give different answers: every answer they give */
  disputed?: OptionKey[];
  /** Our own short note. Empty when the book's solution says it all */
  note: string;
  /** The solution as printed in the user's question bank book */
  book?: { page: number; text: string };
}

export interface BcsClassQuestions {
  classTitle: string;
  /** The general BCS exams that are counted, oldest first */
  exams: number[];
  topics: { id: string; name: string; hint: string }[];
  questions: BcsQuestion[];
}

/** "None": the topic came in none of the counted exams (only older or special ones) */
export type Importance = "High" | "Medium" | "Low" | "None";

export interface TopicTrend {
  id: string;
  name: string;
  hint: string;
  /** Questions per counted exam, in the order of `exams` */
  perExam: number[];
  /** How many counted exams had this topic */
  cameIn: number;
  /** Questions in counted exams */
  counted: number;
  /** Questions from older and special exams, shown for practice only */
  extra: number;
  importance: Importance;
  pattern: string;
}

/** High: at least half of the exams. Medium: at least a quarter. Low: fewer, but not never. None: never. */
export function rateImportance(cameIn: number, exams: number): Importance {
  if (cameIn === 0) return "None";
  if (cameIn * 2 >= exams) return "High";
  return cameIn * 4 >= exams ? "Medium" : "Low";
}

/**
 * Compares the older half of the exams with the newer half. With so few exams
 * and many topics, a gap of 3 often happens by chance, so it takes 4.
 */
export function describePattern(perExam: number[]): string {
  const cameIn = perExam.filter(Boolean).length;
  if (cameIn < 5) return "Too few to show a trend";
  const half = Math.floor(perExam.length / 2);
  const older = perExam.slice(0, half).filter(Boolean).length;
  const newer = perExam.slice(-half).filter(Boolean).length;
  if (newer - older >= 4) return "Coming more often";
  if (older - newer >= 4) return "Coming less often";
  return "No clear change";
}

/** Only the exam and topic of each question are used, so written questions work too */
export type TrendInput = Pick<BcsClassQuestions, "exams" | "topics"> & { questions: Pick<BcsQuestion, "bcs" | "topic">[] };

export function getTopicTrends({ exams, topics, questions }: TrendInput): TopicTrend[] {
  return topics
    .map((topic) => {
      const own = questions.filter((q) => q.topic === topic.id);
      const perExam = exams.map((bcs) => own.filter((q) => q.bcs === bcs).length);
      const cameIn = perExam.filter(Boolean).length;
      const counted = perExam.reduce((sum, n) => sum + n, 0);
      return {
        ...topic,
        perExam,
        cameIn,
        counted,
        extra: own.length - counted,
        importance: rateImportance(cameIn, exams.length),
        // "Not in class" topics mix many subjects, so a trend would mean nothing
        pattern: topic.id.startsWith("extra-") ? "No clear change" : describePattern(perExam),
      };
    })
    .sort((a, b) => b.cameIn - a.cameIn || b.counted - a.counted);
}

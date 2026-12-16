// Type-only import: lib/exams.ts loads the 5 MB exams.json, which must stay out of the browser.
import type { ExamQuestion } from "@/lib/exams";

export function isCorrectAnswer(question: ExamQuestion, answer: string | undefined): boolean {
  if (!answer) return false;
  if (question.correctAnswer) return answer === question.correctAnswer;
  const text = question.options?.[answer as keyof NonNullable<ExamQuestion["options"]>];
  return Boolean(text && question.solution?.includes(text));
}

export interface MistakeItem {
  examId: string;
  number: number;
  examTitle: string;
  subject: string;
  wrongAnswer: string;
  timesWrong: number;
  solved: boolean;
}

export const mistakeKey = (m: { examId: string; number: number }) => `${m.examId}:${m.number}`;

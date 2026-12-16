import { revalidateTag } from "next/cache";

/**
 * Cache tags for the Neon reads in cached-catalog.ts.
 *
 * Clear only the tag whose data changed. Do not use revalidatePath for this: it
 * also drops every cached query used by that path, for all users.
 *
 * - Server Action, user should see the change now: updateTag(tag)
 * - Server Action, no need to re-render the page:   expireTagQuietly(tag)
 * - Route Handler:                                  revalidateTag(tag, { expire: 0 })
 */
export const cacheTags = {
  catalog: "videos-catalog",
  pdfs: "video-pdfs",
  userProgress: (userId: string) => `user-progress-${userId}`,
  userAttempts: (userId: string) => `user-attempts-${userId}`,
  userMistakes: (userId: string) => `user-mistakes-${userId}`,
  bcsQuestions: "bcs-questions",
  exam: (examId: string) => `exam-questions-${examId}`,
};

/**
 * Expires a tag without making the calling Server Action re-render the current
 * page (a nonzero `expire` skips that). Used for frequent playback saves.
 */
export function expireTagQuietly(tag: string): void {
  revalidateTag(tag, { expire: 1 });
}

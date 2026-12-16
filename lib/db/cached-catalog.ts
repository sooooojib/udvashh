import { cache } from "react";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { cacheTags } from "@/lib/db/cache-tags";
import type { Video } from "@/components/dashboard/video-card";
import type { VideoPdfItem } from "@/app/actions/pdf";

// Every write clears its tag, so these are only safety nets for edits made
// directly in the Neon console.
const WEEK = 60 * 60 * 24 * 7;
const HOUR = 60 * 60;

// Neon returns Date objects, but cached values come back as JSON strings.
// Normalize so cache hits and misses have the same shape.
const iso = (value: unknown): string | null =>
  value ? new Date(value as string | Date).toISOString() : null;

/** All videos with PDF counts, ordered by position. One query, shared by every page and user. */
const getAllVideos = cache(
  unstable_cache(
    async (): Promise<Video[]> => {
      const rows = await sql`
        SELECT
          v.id, v.youtube_video_id, v.playlist_id, v.title, v.description,
          v.thumbnail_url, v.position, v.duration, v.published_at, v.privacy_status,
          COUNT(vp.id)::int AS pdf_count
        FROM videos v
        LEFT JOIN video_pdfs vp ON vp.video_id = v.id
        GROUP BY v.id
        ORDER BY v.position ASC
      `;
      return rows.map((row) => ({
        ...row,
        published_at: iso(row.published_at),
        has_pdf: row.pdf_count > 0,
      })) as Video[];
    },
    ["all-videos"],
    { revalidate: WEEK, tags: [cacheTags.catalog, cacheTags.pdfs] }
  )
);

const getAllPdfs = cache(
  unstable_cache(
    async (): Promise<VideoPdfItem[]> => {
      const rows = await sql`
        SELECT id, video_id, title, source_type, file_url, file_size::float8 AS file_size,
          storage_path, file_id, created_at, updated_at
        FROM video_pdfs
        ORDER BY created_at ASC
      `;
      return rows.map((row) => ({
        ...row,
        created_at: iso(row.created_at),
        updated_at: iso(row.updated_at),
      })) as VideoPdfItem[];
    },
    ["all-video-pdfs"],
    { revalidate: WEEK, tags: [cacheTags.catalog, cacheTags.pdfs] }
  )
);

export async function getCachedVideos(): Promise<Video[]> {
  return getAllVideos();
}

export async function getCachedVideosByPlaylists(playlistIds: string[]): Promise<Video[]> {
  const ids = new Set(playlistIds);
  return (await getAllVideos()).filter((v) => v.playlist_id && ids.has(v.playlist_id));
}

export async function getCachedVideoByYoutubeId(youtubeVideoId: string): Promise<Video | null> {
  return (await getAllVideos()).find((v) => v.youtube_video_id === youtubeVideoId) ?? null;
}

export async function getCachedVideoPdfs(videoId: string): Promise<VideoPdfItem[]> {
  return (await getAllPdfs()).filter((pdf) => pdf.video_id === videoId);
}

export interface UserProgress {
  video_id: string;
  watched: boolean;
  progress_seconds: number;
  watched_at: string | null;
  last_watched_at: string | null;
  updated_at: string | null;
}

/** One user's progress on every video. */
export const getCachedUserProgress = cache(async (userId: string): Promise<UserProgress[]> =>
  unstable_cache(
    async () => {
      const rows = await sql`
        SELECT video_id, watched, progress_seconds, watched_at, last_watched_at, updated_at
        FROM watch_progress
        WHERE user_id = ${userId}
      `;
      return rows.map((row) => ({
        video_id: row.video_id as string,
        watched: row.watched === true,
        progress_seconds: Number(row.progress_seconds) || 0,
        watched_at: iso(row.watched_at),
        last_watched_at: iso(row.last_watched_at),
        updated_at: iso(row.updated_at),
      }));
    },
    ["user-progress", userId],
    { revalidate: HOUR, tags: [cacheTags.userProgress(userId)] }
  )()
);

export async function getCachedWatchedVideoIds(userId: string): Promise<string[]> {
  return (await getCachedUserProgress(userId)).filter((p) => p.watched).map((p) => p.video_id);
}

export interface UserAttempt {
  score: number;
  total: number;
  selectedAnswers: Record<string, string>;
}

/** One user's exam attempts, keyed by exam ID. */
export const getCachedUserAttempts = cache(
  async (userId: string): Promise<Record<string, UserAttempt>> =>
    unstable_cache(
      async () => {
        const rows = await sql`
          SELECT exam_id, score, total_questions, selected_answers
          FROM exam_attempts
          WHERE user_id = ${userId}
        `;
        return Object.fromEntries(
          rows.map((row) => [
            row.exam_id,
            {
              score: row.score,
              total: row.total_questions,
              selectedAnswers: row.selected_answers || {},
            },
          ])
        );
      },
      ["user-attempts", userId],
      { revalidate: HOUR, tags: [cacheTags.userAttempts(userId)] }
    )()
);

export interface UserMistake {
  examId: string;
  number: number;
  wrongAnswer: string;
  timesWrong: number;
  solved: boolean;
}

/** Every question one user has answered wrong. Least recently answered first, so a repeat comes after the others. */
export const getCachedUserMistakes = cache(async (userId: string): Promise<UserMistake[]> =>
  unstable_cache(
    async () => {
      const rows = await sql`
        SELECT exam_id, question_number, wrong_answer, times_wrong, solved_at IS NOT NULL AS solved
        FROM exam_mistakes
        WHERE user_id = ${userId}
        ORDER BY updated_at, exam_id, question_number
      `;
      return rows.map((row) => ({
        examId: row.exam_id as string,
        number: Number(row.question_number),
        wrongAnswer: row.wrong_answer as string,
        timesWrong: Number(row.times_wrong),
        solved: row.solved === true,
      }));
    },
    ["user-mistakes", userId],
    { revalidate: HOUR, tags: [cacheTags.userMistakes(userId)] }
  )()
);

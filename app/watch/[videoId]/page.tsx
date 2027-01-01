import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  getCachedVideoByYoutubeId,
  getCachedVideosByPlaylists,
  getCachedVideoPdfs,
  getCachedUserProgress,
} from "@/lib/db/cached-catalog";
import { getSession } from "@/lib/auth/session";
import { VideoPlayer } from "@/components/watch/video-player";
import { BcsQuestionsCard } from "@/components/watch/bcs-questions-card";
import { WrittenQuestionsCard } from "@/components/watch/written-questions-card";
import { VideoPdfSection } from "@/components/watch/video-pdf-section";
import { getUserExamAttempts } from "@/app/actions/exams";
import { getPlaylistName } from "@/lib/youtube/playlists";
import { INTENSIVE_PLAYLISTS, getIntensivePlaylistName } from "@/lib/youtube/intensive-playlists";
import { SUBJECT_HACKS_PLAYLISTS, getSubjectHacksPlaylistName } from "@/lib/youtube/subject-hacks-playlists";
import { compareVideos } from "@/lib/utils/format";
import { getConnectedDailyExam, type ExamItem } from "@/lib/exams";
import { getCachedExamQuestions } from "@/lib/db/cached-exams";
import { canSeeBcsQuestions, isSiteAdmin } from "@/lib/bcs-access";
import { getBcsClassQuestions } from "@/lib/bcs-questions";
import { getWrittenClassQuestions } from "@/lib/written-questions";
import { getFigureCrops, getFigureLayouts } from "@/lib/written-figures";

interface WatchPageProps {
  params: Promise<{ videoId: string }>;
  searchParams?: Promise<{ t?: string }>;
}

export async function generateMetadata({
  params,
}: WatchPageProps): Promise<Metadata> {
  try {
    const { videoId } = await params;
    const video = await getCachedVideoByYoutubeId(videoId);

    return {
      title: video ? `${video.title} | অবনতি` : "Watch | অবনতি",
    };
  } catch {
    return {
      title: "Watch | অবনতি",
    };
  }
}

export default async function WatchPage({ params, searchParams }: WatchPageProps) {
  const { videoId } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const urlTimestamp = resolvedSearchParams.t ? parseInt(resolvedSearchParams.t, 10) : undefined;
  const session = await getSession();
  if (!session) redirect(`/login?redirectTo=/watch/${videoId}`);

  const adminEmail = process.env.ADMIN_EMAIL;
  const allowedAdmins = adminEmail
    ? adminEmail.split(",").map((e) => e.trim().toLowerCase())
    : [];

  const isOwner =
    allowedAdmins.length === 0 ||
    allowedAdmins.includes(session.email?.toLowerCase() || "");

  // Fetch the video by youtube_video_id (cached at server level)
  const video = await getCachedVideoByYoutubeId(videoId);
  if (!video) notFound();

  // Use cached DB privacy status immediately for instantaneous page delivery
  const currentPrivacy = video.privacy_status;

  // Resolve connected Daily Exam metadata, then fetch latest Neon questions (with admin image edits)
  const baseConnectedExam: ExamItem | null = getConnectedDailyExam(video.title);

  // All cached: a repeat visit runs no Neon queries
  const [playlistRows, pdfRows, userProgress, userAttempts, connectedQuestions, bcsQuestions, writtenQuestions] = await Promise.all([
    getCachedVideosByPlaylists(video.playlist_id ? [video.playlist_id] : []),
    getCachedVideoPdfs(video.id),
    getCachedUserProgress(session.id),
    baseConnectedExam ? getUserExamAttempts() : null,
    baseConnectedExam ? getCachedExamQuestions(baseConnectedExam.id) : null,
    canSeeBcsQuestions(session.email) ? getBcsClassQuestions(video.title) : null,
    canSeeBcsQuestions(session.email) ? getWrittenClassQuestions(video.title) : null,
  ]);
  const connectedExam: ExamItem | null = baseConnectedExam
    ? { ...baseConnectedExam, questions: connectedQuestions?.length ? connectedQuestions : baseConnectedExam.questions }
    : null;

  // Picture crops set on the site; not cached, so a saved crop shows at once
  const [figureCrops, figureLayouts] = writtenQuestions ? await Promise.all([getFigureCrops(), getFigureLayouts()]) : [{}, {}];

  const progress = userProgress.find((p) => p.video_id === video.id);
  const isWatched = progress?.watched === true;
  const dbProgressSeconds = progress?.progress_seconds ?? 0;
  const initialProgressSeconds =
    typeof urlTimestamp === "number" && !isNaN(urlTimestamp) && urlTimestamp > 0
      ? urlTimestamp
      : dbProgressSeconds;
  const connectedExamAttempt = (connectedExam && userAttempts?.[connectedExam.id]) || null;

  let nextVideoId: string | null = null;
  let videoPosition = video.position;

  if (playlistRows.length > 0) {
    playlistRows.sort(compareVideos);

    const currentIndex = playlistRows.findIndex(
      (v) => v.youtube_video_id === video.youtube_video_id
    );

    if (currentIndex !== -1) {
      videoPosition = currentIndex;
      if (currentIndex + 1 < playlistRows.length) {
        nextVideoId = playlistRows[currentIndex + 1].youtube_video_id;
      }
    }
  }

  const isIntensive = INTENSIVE_PLAYLISTS.some(
    (p) => p.id === video.playlist_id
  );
  const isSubjectHacks = SUBJECT_HACKS_PLAYLISTS.some(
    (p) => p.id === video.playlist_id
  );

  let moduleName = "Live Classes";
  let moduleHref = "/live-classes";
  let moduleType: "live" | "intensive" | "subject-hacks" = "live";
  let playlistName = getPlaylistName(video.playlist_id);

  if (isIntensive) {
    moduleName = "Intensive Classes";
    moduleHref = "/intensive-classes";
    moduleType = "intensive";
    playlistName = getIntensivePlaylistName(video.playlist_id);
  } else if (isSubjectHacks) {
    moduleName = "Subject Hacks";
    moduleHref = "/subject-hacks";
    moduleType = "subject-hacks";
    playlistName = getSubjectHacksPlaylistName(video.playlist_id);
  }

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 md:py-10 min-h-[calc(100dvh-4rem)] animate-page-enter">
      <VideoPlayer
        videoId={video.id}
        youtubeVideoId={video.youtube_video_id}
        title={video.title}
        description={video.description}
        duration={video.duration}
        position={videoPosition}
        playlistName={playlistName}
        moduleName={moduleName}
        moduleHref={moduleHref}
        moduleType={moduleType}
        initialWatched={isWatched}
        initialProgressSeconds={initialProgressSeconds}
        nextVideoId={nextVideoId}
        isAdmin={isOwner}
        privacyStatus={currentPrivacy}
        connectedExam={connectedExam}
        initialExamAttempt={connectedExamAttempt}
      />

      {bcsQuestions && <BcsQuestionsCard data={bcsQuestions} />}
      {writtenQuestions && <WrittenQuestionsCard data={writtenQuestions} crops={figureCrops} layouts={figureLayouts} canCrop={isSiteAdmin(session.email)} />}

      <VideoPdfSection
        videoId={video.id}
        initialPdfs={pdfRows}
        isAdmin={isOwner}
        moduleType={moduleType}
        isDriveConnected={Boolean(
          process.env.GOOGLE_APPS_SCRIPT_URL ||
            process.env.GOOGLE_DRIVE_REFRESH_TOKEN
        )}
      />
    </main>
  );
}

import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions } from "@/lib/bcs-access";
import { getWrittenImage, WRITTEN_IMAGE_NAME } from "@/lib/written-questions";

/** Pictures cut from the written question book. Private like the questions: only for allowed accounts. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });

  const { name } = await params;
  if (!canSeeBcsQuestions(session.email) || !WRITTEN_IMAGE_NAME.test(name)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const png = await getWrittenImage(name);
    if (!png) return new Response("Not found", { status: 404 });
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read written picture:", error);
    return new Response("Could not load the picture", { status: 500 });
  }
}

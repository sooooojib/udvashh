import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions } from "@/lib/bcs-access";
import { getBcsImage } from "@/lib/bcs-questions";

/** Pictures of past BCS questions. Private like the questions: only for allowed accounts. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });

  const { name } = await params;
  // Only "<bcs>-<question>.png" or "book-<page>-<picture>.png", so the path cannot leave the folder
  if (!canSeeBcsQuestions(session.email) || !/^(\d{1,2}-\d{1,3}|book-\d{1,3}-\d)\.png$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const png = await getBcsImage(name);
    if (!png) return new Response("Not found", { status: 404 });
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read BCS picture:", error);
    return new Response("Could not load the picture", { status: 500 });
  }
}

import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions } from "@/lib/bcs-access";
import { getPageScan, SCAN_PAGE } from "@/lib/written-figures";

/** A page scan of the written book, for cropped pictures and the crop editor. Only for allowed accounts. */
export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Sign in first", { status: 401 });

  const { page } = await params;
  if (!canSeeBcsQuestions(session.email) || !SCAN_PAGE.test(page)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const jpeg = await getPageScan(page);
    if (!jpeg) return new Response("Not found", { status: 404 });
    return new Response(jpeg, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read page scan:", error);
    return new Response("Could not load the page", { status: 500 });
  }
}

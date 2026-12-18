import { getSession } from "@/lib/auth/session";
import { isSiteAdmin } from "@/lib/bcs-access";
import { saveFigureLayout } from "@/lib/written-figures";

/** { name, width: pixels or null for the standard size, shift: lines moved (+ down, - up) }. The site owner only. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !isSiteAdmin(session.email)) return new Response("Not found", { status: 404 });
  try {
    const { name, width, shift } = (await request.json()) as { name?: unknown; width?: unknown; shift?: unknown };
    const layout = await saveFigureLayout(String(name ?? ""), width, shift);
    return Response.json({ ok: true, layout });
  } catch (error) {
    console.error("Could not save the picture size:", error);
    return Response.json({ ok: false, error: "Could not save" }, { status: 400 });
  }
}

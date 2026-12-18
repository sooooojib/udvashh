import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions, isSiteAdmin } from "@/lib/bcs-access";
import { getOriginalCrop, removeFigureCrop, saveFigureCrop } from "@/lib/written-figures";
import { WRITTEN_IMAGE_NAME } from "@/lib/written-questions";

/** ?name=p0306-1.png: the box the picture was first cut with, to start the crop editor */
export async function GET(request: Request) {
  const session = await getSession();
  const name = new URL(request.url).searchParams.get("name") ?? "";
  if (!session || !canSeeBcsQuestions(session.email) || !WRITTEN_IMAGE_NAME.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    return Response.json({ original: await getOriginalCrop(name) });
  } catch (error) {
    console.error("Could not read the picture's box:", error);
    return Response.json({ original: null });
  }
}

/** { name, crop: [ymin, xmin, ymax, xmax] } in 0-1000 of the page. The site owner only. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !isSiteAdmin(session.email)) return new Response("Not found", { status: 404 });
  try {
    const { name, crop } = (await request.json()) as { name?: unknown; crop?: unknown };
    const saved = await saveFigureCrop(String(name ?? ""), crop);
    return Response.json({ ok: true, crop: saved });
  } catch (error) {
    console.error("Could not save the crop:", error);
    return Response.json({ ok: false, error: "Could not save the crop" }, { status: 400 });
  }
}

/** ?name=p0306-1.png: remove the crop, so the picture shows as cut from the book again. The site owner only. */
export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session || !isSiteAdmin(session.email)) return new Response("Not found", { status: 404 });
  try {
    await removeFigureCrop(new URL(request.url).searchParams.get("name") ?? "");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not remove the crop:", error);
    return Response.json({ ok: false, error: "Could not remove the crop" }, { status: 400 });
  }
}

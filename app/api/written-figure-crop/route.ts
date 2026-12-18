import { getSession } from "@/lib/auth/session";
import { isSiteAdmin } from "@/lib/bcs-access";
import { removeFigureCrop, saveFigureCrop } from "@/lib/written-figures";

/** { name, crop: [ymin, xmin, ymax, xmax] } in 0-1000 of the picture. The site owner only. */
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

/** ?name=p0306-1.png: remove the crop, so the whole picture shows again. The site owner only. */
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

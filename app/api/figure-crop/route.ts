import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions } from "@/lib/bcs-access";
import { figureCropAvailable, readPicture, readScan, saveCrop, type Crop } from "@/lib/figure-crop";

/** Crop tool: admins only, and only on the local copy of the site (the files are not deployed). */
async function allowed(): Promise<boolean> {
  const session = await getSession();
  return Boolean(session && canSeeBcsQuestions(session.email) && (await figureCropAvailable()));
}

/** ?scan=p0306 gives the page scan, ?pic=p0306-1.png gives the current picture */
export async function GET(request: Request) {
  if (!(await allowed())) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const scan = url.searchParams.get("scan");
  const pic = url.searchParams.get("pic");
  const body = scan ? await readScan(scan) : pic ? await readPicture(pic) : null;
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": scan ? "image/jpeg" : "image/png",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** { name, crop: [ymin, xmin, ymax, xmax] } with 0-1000 page coordinates */
export async function POST(request: Request) {
  if (!(await allowed())) return new Response("Not found", { status: 404 });
  try {
    const { name, crop } = (await request.json()) as { name: string; crop: Crop };
    await saveCrop(String(name), (crop ?? []).map(Number) as Crop);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save the crop:", error);
    return Response.json({ ok: false, error: "Could not save the crop" }, { status: 400 });
  }
}

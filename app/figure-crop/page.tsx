import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth/session";
import { canSeeBcsQuestions } from "@/lib/bcs-access";
import { figureCropAvailable, listCropItems } from "@/lib/figure-crop";
import { FigureCropper } from "@/components/figure-crop/figure-cropper";

export const metadata: Metadata = { title: "Crop pictures", robots: { index: false } };

/** Fix the crop of a written-book picture by hand. Local copy of the site only. */
export default async function FigureCropPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canSeeBcsQuestions(session.email) || !(await figureCropAvailable())) notFound();

  const items = await listCropItems();
  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="text-xl font-semibold">Crop pictures</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Pick a picture, drag a box on the page, then save. Saved crops are kept when the pictures are rebuilt.
      </p>
      <FigureCropper items={items} />
    </main>
  );
}

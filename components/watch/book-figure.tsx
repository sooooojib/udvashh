"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Crop as CropIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CropBoxEditor } from "@/components/figure-crop/crop-box-editor";
import { cropStyles, pageOfPicture, type FigureCrop } from "@/lib/written-figure-crop";

type FigureCrops = {
  /** Crops the owner set on the site, by picture name */
  crops: Record<string, FigureCrop>;
  /** The site owner: may crop pictures and remove crops */
  canCrop: boolean;
  setCrop: (name: string, crop: FigureCrop | null) => void;
};

export const FigureCropsContext = React.createContext<FigureCrops>({ crops: {}, canCrop: false, setCrop: () => {} });

/**
 * A picture cut from the written book. When the owner set a crop on the site, that part of the page scan
 * is shown instead. Rendered inside text paragraphs, so it uses only inline elements (spans).
 */
export function BookFigure({ name, alt }: { name: string; alt: string }) {
  const { crops, canCrop } = React.useContext(FigureCropsContext);
  const [editing, setEditing] = React.useState(false);
  const crop = crops[name];
  const frame = "my-2 block rounded-lg border border-border/60 bg-white p-1 dark:border-[#1F2C34]";

  let picture: React.ReactNode;
  if (crop) {
    const { outer, inner } = cropStyles(crop);
    picture = (
      <span className={frame} style={{ width: "fit-content", maxWidth: "100%" }}>
        <span role="img" aria-label={alt} className="block" style={{ ...outer, width: outer.maxWidth }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/written-scan/${pageOfPicture(name)}`} alt="" loading="lazy" style={inner} />
        </span>
      </span>
    );
  } else {
    picture = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/written-image/${name}`} alt={alt} loading="lazy" className={`${frame} h-auto max-w-full`} />
    );
  }

  if (!canCrop) return picture;
  return (
    <span className="group relative block w-fit max-w-full">
      {picture}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-medium text-white opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <CropIcon className="h-3.5 w-3.5" aria-hidden />
        {crop ? "Cropped · change" : "Crop"}
      </button>
      {editing && createPortal(<CropDialog name={name} alt={alt} onClose={() => setEditing(false)} />, document.body)}
    </span>
  );
}

/** Draw the box on the page scan, then save; or remove the crop to show the picture as cut from the book. */
function CropDialog({ name, alt, onClose }: { name: string; alt: string; onClose: () => void }) {
  const { crops, setCrop } = React.useContext(FigureCropsContext);
  const saved = crops[name];
  const [original, setOriginal] = React.useState<FigureCrop | null>(null);
  const [box, setBox] = React.useState<FigureCrop | null>(saved ?? null);
  const [status, setStatus] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  // Start from the saved crop, or from the box the picture was first cut with
  React.useEffect(() => {
    let live = true;
    fetch(`/api/written-figure-crop?name=${encodeURIComponent(name)}`)
      .then((r) => (r.ok ? r.json() : { original: null }))
      .then((d: { original: FigureCrop | null }) => {
        if (!live) return;
        setOriginal(d.original);
        setBox((b) => b ?? d.original ?? [300, 100, 600, 900]);
      })
      .catch(() => live && setBox((b) => b ?? [300, 100, 600, 900]));
    return () => {
      live = false;
    };
  }, [name]);

  // The questions window behind listens for Escape and "f": this dialog takes the keys first
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  async function save() {
    if (!box) return;
    setBusy(true);
    setStatus("Saving…");
    try {
      const res = await fetch("/api/written-figure-crop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, crop: box }),
      });
      const d = (await res.json()) as { ok: boolean; crop?: FigureCrop };
      if (!res.ok || !d.ok || !d.crop) throw new Error();
      setCrop(name, d.crop);
      onClose();
    } catch {
      setStatus("Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setStatus("Removing…");
    try {
      const res = await fetch(`/api/written-figure-crop?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setCrop(name, null);
      onClose();
    } catch {
      setStatus("Could not remove the crop. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop the picture"
      className="fixed inset-0 z-[1000000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-5xl rounded-2xl bg-card p-4 shadow-xl sm:p-5 dark:bg-[#111820]">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-semibold">Crop the picture</h2>
          <Button onClick={save} disabled={!box || busy}>
            Save crop
          </Button>
          {original && (
            <Button variant="outline" onClick={() => setBox(original)} disabled={busy}>
              Start from the book&apos;s cut
            </Button>
          )}
          {saved && (
            <Button variant="outline" onClick={remove} disabled={busy}>
              Remove crop
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          Drag on the page to draw a box, inside it to move it, or an edge to resize it.
          {saved ? " Remove crop shows the picture as it was cut from the book." : ""}
          {status && <span className="ml-2 font-medium text-foreground">{status}</span>}
        </p>
        {box ? (
          <CropBoxEditor src={`/api/written-scan/${pageOfPicture(name)}`} alt={alt} box={box} onChange={setBox} />
        ) : (
          <p className="text-sm text-muted-foreground">Loading the page…</p>
        )}
      </div>
    </div>
  );
}

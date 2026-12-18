"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Crop as CropIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CropBoxEditor } from "@/components/figure-crop/crop-box-editor";
import { cropStyles, WHOLE, type FigureCrop } from "@/lib/written-figure-crop";

type FigureCrops = {
  /** Crops the owner set on the site, by picture name: a box on the picture */
  crops: Record<string, FigureCrop>;
  /** The site owner: may crop pictures and remove crops */
  canCrop: boolean;
  setCrop: (name: string, crop: FigureCrop | null) => void;
};

export const FigureCropsContext = React.createContext<FigureCrops>({ crops: {}, canCrop: false, setCrop: () => {} });

const FRAME = "mx-auto my-2 block rounded-lg border border-border/60 bg-white p-1 dark:border-[#1F2C34]";

/**
 * A picture cut from the written book; when the owner cropped it on the site, only that part shows.
 * Rendered inside text paragraphs, so it uses only inline elements (spans).
 */
export function BookFigure({ name, alt }: { name: string; alt: string }) {
  const { crops, canCrop } = React.useContext(FigureCropsContext);
  const [editing, setEditing] = React.useState(false);
  const crop = crops[name];
  const src = `/api/written-image/${name}`;

  const picture = crop ? (
    <CroppedPicture src={src} alt={alt} crop={crop} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" className={`${FRAME} h-auto max-w-full`} />
  );

  if (!canCrop) return picture;
  return (
    <span className="group relative mx-auto block w-fit max-w-full">
      {picture}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="absolute right-2 top-4 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-medium text-white opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <CropIcon className="h-3.5 w-3.5" aria-hidden />
        Crop
      </button>
      {editing && createPortal(<CropDialog name={name} alt={alt} src={src} onClose={() => setEditing(false)} />, document.body)}
    </span>
  );
}

/** Only the crop of the picture: a frame of the crop's shape with the picture moved inside it */
function CroppedPicture({ src, alt, crop }: { src: string; alt: string; crop: FigureCrop }) {
  const img = React.useRef<HTMLImageElement>(null);
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  const measure = React.useCallback(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth) setSize({ width: el.naturalWidth, height: el.naturalHeight });
  }, []);
  React.useEffect(measure, [measure]); // loaded from the cache before React was ready

  if (!size) {
    // Until the picture's size is known it loads out of sight
    return (
      <span className={FRAME} style={{ width: 160, height: 100, overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} src={src} alt="" onLoad={measure} style={{ visibility: "hidden" }} />
      </span>
    );
  }
  const { width, frame, inner } = cropStyles(crop, size);
  // A width in pixels, never wider than the space (max-width). Not "min(100%, ...)": the Crop button's
  // wrapper is as wide as its content, and a % width inside it would shrink the picture to nothing.
  return (
    <span className={FRAME} style={{ width: `${width + 10}px`, maxWidth: "100%" }}>
      <span role="img" aria-label={alt} className="block" style={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" style={inner} />
      </span>
    </span>
  );
}

/** Crop the picture itself: drag its edges in. Remove crop shows the whole picture again. */
function CropDialog({ name, alt, src, onClose }: { name: string; alt: string; src: string; onClose: () => void }) {
  const { crops, setCrop } = React.useContext(FigureCropsContext);
  const saved = crops[name];
  const [box, setBox] = React.useState<FigureCrop>(saved ?? WHOLE);
  const [status, setStatus] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  // The questions window behind listens for Escape and "f": this dialog takes the keys first
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const whole = box.every((v, i) => Math.abs(v - WHOLE[i]) < 1);

  async function remove() {
    if (!saved) return onClose();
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

  async function save() {
    if (whole) return remove(); // nothing cut away: the same as no crop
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop the picture"
      className="fixed inset-0 z-[1000000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-4xl rounded-2xl bg-card p-4 shadow-xl sm:p-5 dark:bg-[#111820]">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-semibold">Crop the picture</h2>
          <Button onClick={save} disabled={busy}>
            Save
          </Button>
          <Button variant="outline" onClick={() => setBox(WHOLE)} disabled={busy || whole}>
            Whole picture
          </Button>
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
          Drag an edge or corner of the red box inwards to cut that part away, or drag inside the box to move it.
          {status && <span className="ml-2 font-medium text-foreground">{status}</span>}
        </p>
        <div className="mx-auto bg-white p-2" style={{ width: "min(100%, 860px)" }}>
          <CropBoxEditor src={src} alt={alt} box={box} onChange={setBox} />
        </div>
      </div>
    </div>
  );
}

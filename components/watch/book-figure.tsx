"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Crop as CropIcon, Maximize2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CropBoxEditor } from "@/components/figure-crop/crop-box-editor";
import { cropStyles, WHOLE, type FigureCrop } from "@/lib/written-figure-crop";
import type { FigureLayout } from "@/lib/written-figures";

type FigureCrops = {
  /** Crops the owner set on the site, by picture name: a box on the picture */
  crops: Record<string, FigureCrop>;
  /** The site owner: may crop, resize and move pictures */
  canCrop: boolean;
  setCrop: (name: string, crop: FigureCrop | null) => void;
  /** Sizes and line moves the owner set on the site, by picture name */
  layouts: Record<string, FigureLayout>;
  setLayout: (name: string, layout: FigureLayout) => void;
};

export const FigureCropsContext = React.createContext<FigureCrops>({
  crops: {},
  canCrop: false,
  setCrop: () => {},
  layouts: {},
  setLayout: () => {},
});

const FRAME = "mx-auto my-2 block rounded-lg border border-border/60 bg-white p-1 dark:border-[#1F2C34]";
/** The standard size of a picture, unless the owner resized it */
const STANDARD_WIDTH = 460;
const STANDARD_HEIGHT = 340;
const MENU_ITEM =
  "flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted";

async function saveLayout(name: string, layout: FigureLayout) {
  const res = await fetch("/api/written-figure-layout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, width: layout.width ?? null, shift: layout.shift ?? 0 }),
  });
  const d = (await res.json()) as { ok: boolean; layout?: FigureLayout };
  if (!res.ok || !d.ok || !d.layout) throw new Error();
  return d.layout;
}

/**
 * A picture cut from the written book, at a standard size; when the owner cropped it on the site, only that part shows.
 * A click opens it full screen. The owner gets a menu instead (move a line up or down, full screen, crop, reset size)
 * and a corner to drag for another size.
 * Rendered inside text paragraphs, so it uses only inline elements (spans).
 */
export function BookFigure({ name, alt }: { name: string; alt: string }) {
  const { crops, canCrop, layouts, setLayout } = React.useContext(FigureCropsContext);
  const [editing, setEditing] = React.useState(false);
  const [full, setFull] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const [live, setLive] = React.useState<number | null>(null);
  const [error, setError] = React.useState("");
  const box = React.useRef<HTMLSpanElement>(null);
  const crop = crops[name];
  const layout = layouts[name] ?? {};
  const width = live ?? layout.width;
  const src = `/api/written-image/${name}`;

  React.useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  async function change(next: FigureLayout) {
    const before = layout;
    setLayout(name, next); // shows at once; put back if saving fails
    setError("");
    try {
      setLayout(name, await saveLayout(name, next));
    } catch {
      setLayout(name, before);
      setError("Could not save. Try again.");
    }
  }

  // Drag the corner: the new width is saved when the mouse is let go (2x delta since figure is centered)
  function startResize(e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const start = box.current?.getBoundingClientRect().width ?? STANDARD_WIDTH;
    const room = (box.current?.parentElement?.parentElement?.getBoundingClientRect().width ?? 1200) - (canCrop ? 40 : 0);
    const x0 = e.clientX;
    let w = Math.round(start);
    let dragged = false;
    const move = (ev: PointerEvent) => {
      dragged = true;
      w = Math.round(Math.max(80, Math.min(Math.max(160, room), start + (ev.clientX - x0) * 2)));
      setLive(w);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      document.body.style.userSelect = "";
      setLive(null);
      if (dragged && w !== Math.round(start)) {
        change({ ...layout, width: w });
      }
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }

  const picture = crop ? (
    <CroppedPicture src={src} alt={alt} crop={crop} width={width} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      className={`${FRAME} h-auto max-w-full select-none`}
      style={width ? { width: `${width}px` } : { maxWidth: `min(100%, ${STANDARD_WIDTH}px)`, maxHeight: STANDARD_HEIGHT, width: "auto" }}
    />
  );

  const figureBox = (
    <span ref={box} className="group relative inline-block max-w-full align-middle">
      <span
        role="button"
        tabIndex={0}
        title={canCrop ? "Picture options" : "View full screen"}
        className={canCrop ? "block cursor-pointer" : "block cursor-zoom-in"}
        onClick={() => (canCrop ? setMenu((m) => !m) : setFull(true))}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), canCrop ? setMenu((m) => !m) : setFull(true))}
      >
        {picture}
      </span>
      {canCrop && (
        <span
          aria-hidden
          onPointerDown={startResize}
          title="Drag to resize"
          className="absolute bottom-3 right-1 h-4 w-4 cursor-se-resize rounded-sm border-b-2 border-r-2 border-[#881337]/60 opacity-60 group-hover:opacity-100"
        />
      )}
      {menu && canCrop && (
        <span className="absolute left-2 top-3 z-40 flex min-w-[190px] flex-col gap-0.5 rounded-2xl border border-border/80 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:bg-[#111820]/95">
          <span className="mb-0.5 border-b border-border/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Picture options
          </span>
          <button type="button" className={MENU_ITEM} onClick={() => (setMenu(false), setFull(true))}>
            <Maximize2 className="h-3.5 w-3.5 text-muted-foreground" /> View full screen
          </button>
          <button type="button" className={MENU_ITEM} onClick={() => (setMenu(false), setEditing(true))}>
            <CropIcon className="h-3.5 w-3.5 text-muted-foreground" /> Crop
          </button>
          {(layout.width || layout.shift) && (
            <button type="button" className={MENU_ITEM} onClick={() => (setMenu(false), change({}))}>
              <RotateCcw className="h-3.5 w-3.5 text-amber-600" /> Reset size and place
            </button>
          )}
        </span>
      )}
    </span>
  );

  return (
    <span className="my-2 flex w-full flex-col items-center">
      <span className="inline-flex max-w-full flex-nowrap items-center gap-2 align-middle">
        {figureBox}
        {canCrop && (
          <span className="flex shrink-0 flex-col gap-1 select-none">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                change({ ...layout, shift: (layout.shift ?? 0) - 1 });
              }}
              title="Move up one line"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-zinc-700/60 bg-zinc-900/90 text-zinc-200 shadow-xs transition-all hover:bg-[#881337] hover:text-white active:scale-95 dark:border-zinc-700 dark:bg-zinc-800/90"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                change({ ...layout, shift: (layout.shift ?? 0) + 1 });
              }}
              title="Move down one line"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-zinc-700/60 bg-zinc-900/90 text-zinc-200 shadow-xs transition-all hover:bg-[#881337] hover:text-white active:scale-95 dark:border-zinc-700 dark:bg-zinc-800/90"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </span>
        )}
      </span>
      {error && <span className="block text-center text-xs font-medium text-rose-600">{error}</span>}
      {editing && createPortal(<CropDialog name={name} alt={alt} src={src} onClose={() => setEditing(false)} />, document.body)}
      {full && createPortal(<FullScreen src={src} alt={alt} crop={crop} onClose={() => setFull(false)} />, document.body)}
    </span>
  );
}

/** The picture as large as the screen allows. Click anywhere or press Escape to close. */
export function FullScreen({ src, alt, crop, onClose }: { src: string; alt: string; crop?: FigureCrop; onClose: () => void }) {
  // The questions window behind listens for Escape: this takes the keys first
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || "Picture"}
      className="fixed inset-0 z-[1000000] flex cursor-zoom-out items-center justify-center overflow-auto bg-black/80 p-3 sm:p-8"
      onClick={(e) => {
        e.stopPropagation(); // the picture behind opens this on click: the click must not reach it
        onClose();
      }}
    >
      {crop ? (
        <CroppedPicture src={src} alt={alt} crop={crop} width={Math.min(window.innerWidth * 0.92, 1400)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="max-h-[92vh] max-w-[95vw] rounded-lg bg-white p-2" />
      )}
      <button type="button" aria-label="Close" className="fixed right-4 top-4 rounded-full bg-white/90 p-2 text-black">
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

/** Only the crop of the picture: a frame of the crop's shape with the picture moved inside it */
function CroppedPicture({ src, alt, crop, width: shown }: { src: string; alt: string; crop: FigureCrop; width?: number }) {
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
  // A width in pixels, never wider than the space (max-width). Not "min(100%, ...)": the wrapper is as wide
  // as its content, and a % width inside it would shrink the picture to nothing.
  // Standard size: no wider than STANDARD_WIDTH, and no taller than STANDARD_HEIGHT.
  const height = ((crop[2] - crop[0]) / 1000) * size.height; // the crop's own height in pixels
  const standard = Math.min(width, STANDARD_WIDTH, (STANDARD_HEIGHT * width) / Math.max(1, height));
  return (
    <span className={FRAME} style={{ width: `${Math.round(shown ?? standard) + 10}px`, maxWidth: "100%" }}>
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

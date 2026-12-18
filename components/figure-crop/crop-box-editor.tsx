"use client";

import { useRef } from "react";
import type { FigureCrop } from "@/lib/written-figure-crop";

type Mode = { kind: "draw" | "move" | "resize"; edges: string; x: number; y: number; start: FigureCrop };

const EDGE = 10; // px from an edge that grabs it

/** A page scan with a red box: drag empty space to draw a new box, inside it to move it, an edge or corner to resize it. */
export function CropBoxEditor({
  src,
  alt,
  box,
  onChange,
}: {
  src: string;
  alt: string;
  box: FigureCrop;
  onChange: (box: FigureCrop) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const mode = useRef<Mode | null>(null);

  function point(e: React.PointerEvent): [number, number] {
    const r = area.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, v)) * 10) / 10;
    return [clamp(((e.clientY - r.top) / r.height) * 1000), clamp(((e.clientX - r.left) / r.width) * 1000)];
  }

  function onDown(e: React.PointerEvent) {
    const r = area.current!.getBoundingClientRect();
    const [y, x] = point(e);
    const px = (v: number, size: number) => (v / 1000) * size;
    const ex = e.clientX - r.left;
    const ey = e.clientY - r.top;
    const [y0, x0, y1, x1] = box;
    let edges = "";
    const inX = ex > px(x0, r.width) - EDGE && ex < px(x1, r.width) + EDGE;
    const inY = ey > px(y0, r.height) - EDGE && ey < px(y1, r.height) + EDGE;
    if (inX && Math.abs(ey - px(y0, r.height)) < EDGE) edges += "t";
    if (inX && Math.abs(ey - px(y1, r.height)) < EDGE) edges += "b";
    if (inY && Math.abs(ex - px(x0, r.width)) < EDGE) edges += "l";
    if (inY && Math.abs(ex - px(x1, r.width)) < EDGE) edges += "r";
    const inside = y > y0 && y < y1 && x > x0 && x < x1;
    mode.current = { kind: edges ? "resize" : inside ? "move" : "draw", edges, x, y, start: box };
    if (!edges && !inside) onChange([y, x, y, x]);
    area.current!.setPointerCapture(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const m = mode.current;
    if (!m) return;
    const [y, x] = point(e);
    const [y0, x0, y1, x1] = m.start;
    if (m.kind === "draw") onChange([Math.min(m.y, y), Math.min(m.x, x), Math.max(m.y, y), Math.max(m.x, x)]);
    else if (m.kind === "move") {
      const dy = Math.max(-y0, Math.min(1000 - y1, y - m.y));
      const dx = Math.max(-x0, Math.min(1000 - x1, x - m.x));
      onChange([y0 + dy, x0 + dx, y1 + dy, x1 + dx]);
    } else {
      onChange([
        m.edges.includes("t") ? Math.min(y, y1 - 5) : y0,
        m.edges.includes("l") ? Math.min(x, x1 - 5) : x0,
        m.edges.includes("b") ? Math.max(y, y0 + 5) : y1,
        m.edges.includes("r") ? Math.max(x, x0 + 5) : x1,
      ]);
    }
  }

  function onUp() {
    const m = mode.current;
    mode.current = null;
    // a click without dragging makes no box: go back to the one before
    if (m?.kind === "draw" && (box[2] - box[0] < 5 || box[3] - box[1] < 5)) onChange(m.start);
  }

  const pct = (v: number) => `${v / 10}%`;
  return (
    <div
      ref={area}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      className="relative cursor-crosshair touch-none select-none border border-border"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} className="block w-full" />
      <div
        className="pointer-events-none absolute border-2 border-red-500 bg-red-500/10"
        style={{ top: pct(box[0]), left: pct(box[1]), height: pct(box[2] - box[0]), width: pct(box[3] - box[1]) }}
      />
    </div>
  );
}

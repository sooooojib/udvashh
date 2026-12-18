"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Crop, CropItem } from "@/lib/figure-crop";

type Mode = { kind: "draw" | "move" | "resize"; edges: string; x: number; y: number; start: Crop };

const EDGE = 10; // px from an edge that grabs it

/** Page scan with the crop box: drag empty space to draw, inside to move, an edge or corner to resize. */
export function FigureCropper({ items: initial }: { items: CropItem[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState("");
  const [onlyHand, setOnlyHand] = useState(false);
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [selected, setSelected] = useState<string | null>(initial[0]?.name ?? null);
  const [box, setBox] = useState<Crop | null>(initial[0]?.crop ?? null);
  const [status, setStatus] = useState("");
  const [version, setVersion] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const mode = useRef<Mode | null>(null);

  const item = items.find((i) => i.name === selected) ?? null;
  const shown = useMemo(() => {
    const f = filter.trim();
    return items.filter(
      (i) =>
        (!onlyHand || i.hand) &&
        (!onlyTodo || i.todo) &&
        (!f || String(i.page) === f || i.questions.some((q) => String(q) === f) || i.name.includes(f)),
    );
  }, [items, filter, onlyHand, onlyTodo]);

  function pick(i: CropItem) {
    setSelected(i.name);
    setBox(i.crop);
    setStatus("");
  }

  function point(e: React.PointerEvent): [number, number] {
    const r = area.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, v)) * 10) / 10;
    return [clamp(((e.clientY - r.top) / r.height) * 1000), clamp(((e.clientX - r.left) / r.width) * 1000)];
  }

  function onDown(e: React.PointerEvent) {
    if (!box) return;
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
    if (!edges && !inside) setBox([y, x, y, x]);
    area.current!.setPointerCapture(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const m = mode.current;
    if (!m) return;
    const [y, x] = point(e);
    const [y0, x0, y1, x1] = m.start;
    if (m.kind === "draw") setBox([Math.min(m.y, y), Math.min(m.x, x), Math.max(m.y, y), Math.max(m.x, x)]);
    else if (m.kind === "move") {
      const dy = Math.max(-y0, Math.min(1000 - y1, y - m.y));
      const dx = Math.max(-x0, Math.min(1000 - x1, x - m.x));
      setBox([y0 + dy, x0 + dx, y1 + dy, x1 + dx]);
    } else {
      setBox([
        m.edges.includes("t") ? Math.min(y, y1 - 5) : y0,
        m.edges.includes("l") ? Math.min(x, x1 - 5) : x0,
        m.edges.includes("b") ? Math.max(y, y0 + 5) : y1,
        m.edges.includes("r") ? Math.max(x, x0 + 5) : x1,
      ]);
    }
  }

  function onUp() {
    mode.current = null;
  }

  async function save() {
    if (!item || !box) return;
    setStatus("Saving…");
    const res = await fetch("/api/figure-crop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: item.name, crop: box }),
    });
    if (!res.ok) {
      setStatus("Could not save");
      return;
    }
    setItems((all) => all.map((i) => (i.name === item.name ? { ...i, crop: box, hand: true, todo: false } : i)));
    setVersion((v) => v + 1);
    setStatus(item.todo ? "Saved. Rebuild the pictures (run.sh) to add it to its questions." : "Saved");
  }

  const pct = (v: number) => `${v / 10}%`;

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-[280px_1fr]">
      <aside className="flex max-h-[80vh] flex-col gap-2">
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Page or question number"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyHand} onChange={(e) => setOnlyHand(e.target.checked)} />
          Only ones set by hand
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} />
          Only ones that need a crop ({items.filter((i) => i.todo).length})
        </label>
        <p className="text-xs text-muted-foreground">{shown.length} pictures</p>
        <ul className="flex-1 overflow-y-auto rounded-lg border border-border">
          {shown.map((i) => (
            <li key={i.name}>
              <button
                onClick={() => pick(i)}
                className={`w-full border-b border-border px-3 py-2 text-left text-sm hover:bg-muted ${
                  i.name === selected ? "bg-muted font-medium" : ""
                }`}
              >
                <span className="block">
                  Page {i.page} · {i.name.replace(".png", "")} {i.todo ? <span className="text-red-600">· needs a crop</span> : i.hand && <span className="text-teal-600">· by hand</span>}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  Q {i.questions.join(", ")} · {i.desc}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {item && box ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={save}>Save crop</Button>
            <Button variant="outline" onClick={() => setBox(item.crop)}>
              Undo changes
            </Button>
            <span className="text-sm text-muted-foreground">{status}</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <div
              ref={area}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              className="relative cursor-crosshair touch-none select-none border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/figure-crop?scan=${item.name.slice(0, 5)}`}
                alt={`Page ${item.page}`}
                draggable={false}
                className="block w-full"
              />
              <div
                className="pointer-events-none absolute border-2 border-red-500 bg-red-500/10"
                style={{ top: pct(box[0]), left: pct(box[1]), height: pct(box[2] - box[0]), width: pct(box[3] - box[1]) }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Saved picture</p>
              {item.todo ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                  Not cropped yet. The questions show only the text until you draw a box and save.
                </p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/figure-crop?pic=${item.name}&v=${version}`}
                  alt={item.desc}
                  className="w-full border border-border bg-white"
                />
              )}
              <p className="text-xs text-muted-foreground">{item.desc}</p>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">No picture selected.</p>
      )}
    </div>
  );
}

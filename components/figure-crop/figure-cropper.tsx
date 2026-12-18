"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Crop, CropItem } from "@/lib/figure-crop";
import { CropBoxEditor } from "./crop-box-editor";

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
            <CropBoxEditor
              src={`/api/figure-crop?scan=${item.name.slice(0, 5)}`}
              alt={`Page ${item.page}`}
              box={box}
              onChange={setBox}
            />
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

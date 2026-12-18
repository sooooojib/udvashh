"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { ArrowRight, FileText } from "lucide-react";
import type { WrittenClassQuestions } from "@/lib/written-questions";
import type { FigureCrop } from "@/lib/written-figure-crop";
import type { FigureLayout } from "@/lib/written-figures";
import { FigureCropsContext } from "./book-figure";

const WrittenQuestionsModal = dynamic(() => import("./written-questions-modal").then((m) => m.WrittenQuestionsModal), {
  ssr: false,
});

/** The small box on the class page. The questions are in the window it opens. */
export function WrittenQuestionsCard({
  data,
  crops: savedCrops = {},
  layouts: savedLayouts = {},
  canCrop = false,
}: {
  data: WrittenClassQuestions;
  /** Picture crops set on the site */
  crops?: Record<string, FigureCrop>;
  /** Picture sizes and line moves set on the site */
  layouts?: Record<string, FigureLayout>;
  /** The site owner may crop pictures */
  canCrop?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  // Kept here, so a crop saved in the window stays when it is closed and opened again
  const [crops, setCrops] = React.useState(savedCrops);
  const [layouts, setLayouts] = React.useState(savedLayouts);
  const figureCrops = React.useMemo(
    () => ({
      crops,
      canCrop,
      setCrop: (name: string, crop: FigureCrop | null) =>
        setCrops((all) => {
          const next = { ...all };
          if (crop) next[name] = crop;
          else delete next[name];
          return next;
        }),
      layouts,
      setLayout: (name: string, layout: FigureLayout) => setLayouts((all) => ({ ...all, [name]: layout })),
    }),
    [crops, layouts, canCrop]
  );
  const button = React.useRef<HTMLButtonElement>(null);
  const extra = data.questions.filter((q) => q.extra).length;

  return (
    <>
      <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-[#881337]/20 bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-[#881337]/30 dark:bg-[#111820]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#881337] text-white">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-heading text-base font-bold tracking-tight sm:text-lg">Written Questions</h3>
            <span className="inline-flex items-center gap-1 rounded-lg border border-border/40 bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground dark:bg-black/40 dark:text-[#9AA7AE]">
              {data.questions.length - extra} past written questions{extra ? ` + ${extra} not in any class` : ""}
            </span>
          </div>
        </div>
        <button
          ref={button}
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#881337] px-5 text-sm font-bold text-white transition-colors hover:bg-[#BE123C]"
        >
          Open written
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <FigureCropsContext.Provider value={figureCrops}>
          <WrittenQuestionsModal
            data={data}
            onClose={() => {
              setOpen(false);
              button.current?.focus();
            }}
          />
        </FigureCropsContext.Provider>
      )}
    </>
  );
}

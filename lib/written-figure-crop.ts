import type { CSSProperties } from "react";

/** A box on a book page: [ymin, xmin, ymax, xmax], each 0-1000 of the page height or width */
export type FigureCrop = [number, number, number, number];

/** Every page scan of the written book is 2550 × 3299 (the site has 1400 × 1811 copies) */
export const SCAN_WIDTH_OVER_HEIGHT = 2550 / 3299;

/** The page a picture is on: "p0306-1.png" -> "p0306" */
export const pageOfPicture = (name: string) => name.slice(0, 5);

/**
 * Styles that show only the box of a page scan: the outer box has the crop's shape,
 * the scan inside is scaled and moved so the box fills it.
 */
export function cropStyles([y0, x0, y1, x1]: FigureCrop): { outer: CSSProperties; inner: CSSProperties } {
  const w = x1 - x0;
  const h = y1 - y0;
  return {
    outer: {
      position: "relative",
      overflow: "hidden",
      aspectRatio: `${w * SCAN_WIDTH_OVER_HEIGHT} / ${h}`,
      // no bigger than the 1400 px scan allows
      maxWidth: `min(100%, ${Math.round((w / 1000) * 1400)}px)`,
    },
    inner: {
      position: "absolute",
      width: `${(1000 / w) * 100}%`,
      maxWidth: "none",
      left: `${(-x0 / w) * 100}%`,
      top: `${(-y0 / h) * 100}%`,
    },
  };
}

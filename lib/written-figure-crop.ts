import type { CSSProperties } from "react";

/** A box [ymin, xmin, ymax, xmax], each 0-1000 of the height or width (of a book page, or of a picture) */
export type FigureCrop = [number, number, number, number];

/** The whole picture: no crop */
export const WHOLE: FigureCrop = [0, 0, 1000, 1000];

const clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, v)) * 10) / 10;

/**
 * A crop is saved as a box on the book page, so it stays right when the picture is cut again.
 * `picture` is the box the picture itself was cut with. These turn one into the other.
 */
export function pageToPicture([y0, x0, y1, x1]: FigureCrop, picture: FigureCrop): FigureCrop {
  const [py0, px0, py1, px1] = picture;
  const h = py1 - py0;
  const w = px1 - px0;
  return [clamp(((y0 - py0) / h) * 1000), clamp(((x0 - px0) / w) * 1000), clamp(((y1 - py0) / h) * 1000), clamp(((x1 - px0) / w) * 1000)];
}

export function pictureToPage([y0, x0, y1, x1]: FigureCrop, picture: FigureCrop): FigureCrop {
  const [py0, px0, py1, px1] = picture;
  const h = (py1 - py0) / 1000;
  const w = (px1 - px0) / 1000;
  const r = (v: number) => Math.round(v * 10) / 10;
  return [r(py0 + y0 * h), r(px0 + x0 * w), r(py0 + y1 * h), r(px0 + x1 * w)];
}

/**
 * Styles that show only part of a picture. `size` is the picture's own size in pixels.
 * The frame has the crop's shape (put it in a box `width` pixels wide at most); the picture inside is scaled and moved so the crop fills it.
 */
export function cropStyles(
  [y0, x0, y1, x1]: FigureCrop,
  size: { width: number; height: number }
): { width: number; frame: CSSProperties; inner: CSSProperties } {
  const w = x1 - x0;
  const h = y1 - y0;
  return {
    // the crop's own width in pixels: the frame around it is never wider
    width: Math.round((w / 1000) * size.width),
    frame: {
      position: "relative",
      overflow: "hidden",
      width: "100%",
      aspectRatio: `${w * size.width} / ${h * size.height}`,
    },
    inner: {
      position: "absolute",
      width: `${(1000 / w) * 100}%`,
      maxWidth: "none",
      height: "auto",
      left: `${(-x0 / w) * 100}%`,
      top: `${(-y0 / h) * 100}%`,
    },
  };
}

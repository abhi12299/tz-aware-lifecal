import { COLORS, COLUMNS } from "@/lib/calendar/constants";
import { n, text } from "./svg";
import type { Design } from "./types";

/**
 * The original wallpaper: one dot per day. It is laid out in whole pixels, not
 * canvas units, so phones already using it get the same picture as before.
 */
export const classic: Design = {
  name: "Dots",
  description: "The original. One dot for every day, with today in orange.",
  draw({ height, scale, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const width = Math.round(1000 * scale);
    const pixelHeight = Math.round(height * scale);
    const rows = Math.ceil(daysInYear / COLUMNS);
    const padX = Math.round(width * 0.06);
    const padTop = Math.round(pixelHeight * 0.3);
    const padBottom = Math.round(pixelHeight * 0.14);
    const gridWidth = width - 2 * padX;
    const gridHeight = pixelHeight - padTop - padBottom;
    const cell = Math.min(gridWidth / COLUMNS, gridHeight / rows);
    const dot = Math.round(cell * 0.78);
    const gapY = Math.round(cell - dot);
    const gapX = Math.round(gapY * 1.5);
    const usedWidth = COLUMNS * dot + (COLUMNS - 1) * gapX;
    const usedHeight = rows * dot + (rows - 1) * gapY;
    const left = padX + Math.round((gridWidth - usedWidth) / 2);
    const top = padTop + Math.round((gridHeight - usedHeight) / 2);

    const dots = Array.from({ length: daysInYear }, (_, i) => {
      const day = i + 1;
      const cx = left + dot / 2 + (i % COLUMNS) * (dot + gapX);
      const cy = top + dot / 2 + Math.floor(i / COLUMNS) * (dot + gapY);
      const fill =
        day < dayOfYear
          ? COLORS.past
          : day === dayOfYear
            ? COLORS.today
            : COLORS.future;
      const today = motion && day === dayOfYear ? ` class="${uid}today"` : "";
      return `<circle${today} cx="${n(cx)}" cy="${n(cy)}" r="${n(dot / 2)}" fill="${fill}"/>`;
    }).join("");

    const size = Math.round(width * 0.03);
    const percent = Math.round((dayOfYear / daysInYear) * 100);
    const label = text(
      [
        { value: `${daysLeft}d left`, fill: COLORS.today },
        { value: `  · ${percent}%`, fill: COLORS.text },
      ],
      {
        x: width / 2,
        y: pixelHeight - Math.round(padBottom * 0.45) - size * 0.293,
        size,
      },
    );

    const style = motion
      ? `<style>.${uid}today{animation:${uid}today 2.4s ease-in-out infinite}@keyframes ${uid}today{50%{opacity:.45}}</style>`
      : "";

    return `${style}<g transform="scale(${1 / scale})"><rect width="${width}" height="${pixelHeight}" fill="${COLORS.background}"/>${dots}${label}</g>`;
  },
};

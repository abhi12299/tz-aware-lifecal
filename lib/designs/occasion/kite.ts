import { n } from "../svg";

/** The papers they are made of. */
export const PINK = "#d81f68";
export const YELLOW = "#f7b718";
export const BLUE = "#2456b8";
export const RED = "#d92f28";
export const VIOLET = "#6c35a0";
export const TEAL = "#0f9a94";
export const CREAM = "#f6ead2";
export const ORANGE = "#ee6a1f";
export const GREEN = "#3f9a3a";

/** How the second colour is cut. All in halves of the width of a kite. */
const CUTS = {
  half: "M0 -.95L1 -.05L0 .95Z",
  lower: "M-1 -.05H1L0 .95Z",
  foot: "M-.6 .35H.6L0 .95Z",
  front: "M0 -.95L1 -.05L.7 .25L0 -.38L-.7 .25L-1 -.05Z",
  wings: "M1 -.05L.5 -.5V.45ZM-1 -.05L-.5 -.5V.45Z",
  quarters: "M0 -.95L-1 -.05H0ZM0 -.05H1L0 .95Z",
  disc: "M0 -.42C.53 -.42 .53 .36 0 .36C-.53 .36 -.53 -.42 0 -.42Z",
} as const;

export interface Paper {
  main: string;
  other: string;
  cut: keyof typeof CUTS;
}

export const paper = (
  main: string,
  other: string,
  cut: Paper["cut"],
): Paper => ({ main, other, cut });

const BODY = "M0 -.95L1 -.05L0 .95L-1 -.05Z";

/** A path that is given in halves of the width, at its size. */
const sized = (path: string, half: number) =>
  path.replace(/-?\.?\d+(\.\d+)?/g, (part) => n(Number(part) * half));

/** Its plain outline, for a shadow. */
export const outline = (half: number) => sized(BODY, half);

/** How far below its middle it touches the ground if it is turned that much. */
export function depthOf(turn: number): number {
  const angle = (turn * Math.PI) / 180;
  const corners = [
    [-0.27, 1.2],
    [0.27, 1.2],
    [-1, -0.05],
    [1, -0.05],
  ];
  return Math.max(
    ...corners.map(([x, y]) => x * Math.sin(angle) + y * Math.cos(angle)),
  );
}

/**
 * A kite from the front, `half` as wide: two papers, the bamboo behind them, and
 * the small fin at its end.
 */
export function drawKite(
  { main, other, cut }: Paper,
  half: number,
  tone: (color: string) => string,
  { shade = 0.16, isDarkRight = true } = {},
): string {
  const path = (d: string, look: string) =>
    `<path d="${sized(d, half)}" ${look}/>`;
  // The wind bends it along its spine, so one half has less light.
  const papers =
    path("M0 .76L.27 1.2H-.27Z", `fill="${tone(other)}"`) +
    path(BODY, `fill="${tone(main)}"`) +
    path(CUTS[cut], `fill="${tone(other)}"`) +
    path(
      `M0 -.95L${isDarkRight ? 1 : -1} -.05L0 .95Z`,
      `fill="#1d1233" fill-opacity="${n(shade)}"`,
    );
  if (half < 7) return papers;
  const cane = `fill="none" stroke="${tone("#5b3b22")}" stroke-opacity=".75" stroke-width="${n(Math.max(0.5, 0.032 * half))}"`;
  return papers + path("M0 -.95V.95M-1 -.05Q0 -1.13 1 -.05", cane);
}

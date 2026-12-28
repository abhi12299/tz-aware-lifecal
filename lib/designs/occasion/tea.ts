import { n } from "../svg";
import type { Evening } from "./lights";
import { oval, round, type Tone } from "./tabletop";

const POT =
  "M-6.4 -5.2C-6.4 -8.6 -3.6 -10 0 -10C3.6 -10 6.4 -8.6 6.4 -5.2C6.4 -2 4 0 2.8 0H-2.8C-4 0 -6.4 -2 -6.4 -5.2Z";

/** A pot of white china with blue flowers. */
export function teapot(evening: Evening, tone: Tone): string {
  const [white, blue] = [tone("#f3f4ef"), tone("#3566ac")];
  const flower = (x: number, y: number, r: number) =>
    [0, 72, 144, 216, 288]
      .map((turn) => {
        const angle = (turn * Math.PI) / 180;
        return `<circle cx="${n(x + r * Math.sin(angle))}" cy="${n(y - r * Math.cos(angle))}" r="${n(0.62 * r)}"/>`;
      })
      .join("");
  return (
    `<path d="M5.2 -8.2C10.6 -10.4 11.4 -3 5.4 -2.6" fill="none" stroke="${white}" stroke-width="1.3"/>` +
    round(
      evening,
      "M-5.4 -3.4C-8.6 -4 -8.2 -8 -10.8 -9.4L-9.6 -10.5C-7 -9.8 -7 -7.4 -5 -7.4Z",
      white,
    ) +
    round(evening, POT, white) +
    `<g fill="${blue}">${flower(-1.6, -5.2, 1.15)}${flower(2.6, -3.8, 0.8)}</g><path d="M-5.6 -2.6Q0 .6 5.6 -2.6" fill="none" stroke="${blue}" stroke-width=".5"/>` +
    round(evening, "M-3.6 -9.5Q-3.2 -11.7 0 -11.7Q3.2 -11.7 3.6 -9.5Z", white) +
    `<path d="M-3.8 -9.5Q0 -8.7 3.8 -9.5" fill="none" stroke="${blue}" stroke-width=".55"/><circle cy="-12.4" r="1" fill="${blue}"/>`
  );
}

/** A cup with tea in it. */
export function teacup(evening: Evening, tone: Tone): string {
  return (
    round(
      evening,
      "M-3.4 -4.2C-3.4 -1.4 -2.2 0 -1.5 0H1.5C2.2 0 3.4 -1.4 3.4 -4.2Z",
      tone("#f3f4ef"),
    ) +
    `<path d="${oval(0, -4.2, 3.4, 0.8)}" fill="${tone("#b06a24")}" stroke="${tone("#3566ac")}" stroke-width=".4"/>`
  );
}

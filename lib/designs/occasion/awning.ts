import type { Balcony } from "../land/balcony";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { paint } from "./paint";

/** Sizes in metres: how far its front hangs down, one stripe, and a cane. */
const SIZE = { deep: 0.034, bow: 0.013, stripe: 0.052, cane: 0.018 };

/**
 * An awning of striped cloth at our wall, over the whole table: its two posts,
 * which stand behind all that is on the table, and the cloth. It is as high as
 * our eyes, so all we see of that is the edge that hangs down in front. It ends
 * at the horizon and never hides anything in the sky.
 */
export function drawAwning(
  evening: Evening,
  { metre, table }: Balcony,
  /** Where the fire below it is. */
  fire: number,
): { posts: string; cloth: string } {
  const { horizon, k, strength } = evening;
  const top = horizon + 0.5 * k;
  const [left, right] = [table.x - table.rx - 1, table.x + table.rx + 1];
  const count = 2 * Math.round((right - left) / (2 * SIZE.stripe * metre)) + 1;
  const wide = (right - left) / count;
  const low = top + SIZE.deep * metre;
  const stripes = Array.from({ length: count }, (_, i) => {
    const x = left + i * wide;
    const color = i % 2 ? "#f6ead2" : "#d4602c";
    // The fire shines through the cloth, most of all right above it.
    const near = Math.exp(-(((x + wide / 2 - fire) / (0.34 * metre)) ** 2));
    const fill = mix(
      paint(evening, color, top, { open: 1.02 }),
      mix(color, "#5a2414", 0.5 - 0.42 * near),
      0.9 * strength,
    );
    return `<path d="M${n(x)} ${n(top)}h${n(wide + 0.2)}V${n(low)}q${n(-wide / 2)} ${n(2 * SIZE.bow * metre)} ${n(-wide - 0.2)} 0Z" fill="${fill}"/>`;
  });
  const cane = mix(paint(evening, "#c9a65c", top), "#a8763c", 0.7 * strength);
  const inset = 0.03 * metre;
  const posts = [left + inset, right - inset].map(
    (x) => `M${n(x)} ${n(top)}V${n(table.y - 0.2 * table.ry)}`,
  );
  return {
    posts: `<path d="${posts.join("")}" stroke="${cane}" stroke-width="${n(SIZE.cane * metre)}"/>`,
    cloth: `${stripes.join("")}<path d="M${n(left - 3)} ${n(top + 0.9)}H${n(right + 3)}" stroke="${cane}" stroke-width="${n(0.012 * metre)}" stroke-linecap="round"/>`,
  };
}

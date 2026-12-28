import type { Mason, Paint, Ring } from "./kit";

/** Half the width of an iron tower on four legs, outside and inside. */
interface Lattice {
  outer: Ring;
  inner: Ring;
}

const halfAt = (points: Ring, y: number): number => {
  const next = points.findIndex(([, at]) => at >= y);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1][0];
  const [[a, from], [b, to]] = [points[next - 1], points[next]];
  return a + ((b - a) * (y - from)) / (to - from);
};

/** Iron legs that lean together, braced with crosses all the way up. */
export function lattice(
  m: Mason,
  { outer, inner }: Lattice,
  paint: Paint,
  beam: number,
) {
  const top = outer[outer.length - 1][1];
  const join = inner[inner.length - 1][1];
  const mesh = (x: number, y: number) => {
    const wide = halfAt(outer, y);
    const hollow = y < join ? halfAt(inner, y) : 0;
    const leg = wide - hollow;
    // Crosses about as tall as a leg is wide, seen through each other.
    const across = (Math.abs(x) - hollow) / leg;
    const up = y / (leg * 1.15);
    const cross = Math.min(
      Math.abs(((across + up) % 1) - 0.5),
      Math.abs(((across - up + 99) % 1) - 0.5),
    );
    const near = Math.min(1, (m.dot * 1.4) / leg);
    return 0.56 + 0.34 * near + (cross > 0.36 ? 0.24 : 0);
  };
  for (const way of [-1, 1]) {
    const side = (points: Ring): Ring => points.map(([x, y]) => [x * way, y]);
    const ring = [...side(outer), ...side(inner).reverse()];
    m.fill([ring], { ...paint, turn: 0.5 * way, mesh });
    m.line(side(outer), [beam, beam * 0.5], { ...paint, turn: 0.9 * way });
    m.line(side(inner), [beam * 0.8, beam * 0.4], {
      ...paint,
      turn: -0.9 * way,
      open: 0.6,
    });
  }
  return { top, join };
}

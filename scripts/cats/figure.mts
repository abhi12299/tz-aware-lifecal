import {
  type Axes,
  add,
  bone,
  cross,
  curveChain,
  dot,
  ear,
  egg,
  type Fur,
  type Shape,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

/**
 * A cat built from measured places. They are given as they are seen: right,
 * up and toward us, in centimetres, by a camera that looks a little down.
 */
export const LOOK = 0.34;
const TURN = Math.hypot(1, LOOK);
const [COS, SIN] = [1 / TURN, LOOK / TURN];
/** From a place in the view to one in the room, where the ground is level. */
export const place = ([u, v, z]: Vec): Vec => [
  u,
  v * COS + z * SIN,
  z * COS - v * SIN,
];
/** How far toward us a ball lies that rests on the ground, seen at a height. */
export const onGround = (v: number, r: number) => (r - v * COS) / SIN;

/** A round mass, or a bone with its flesh. */
export type Part = { tag: string; melt: number } & (
  | { at: Vec; radii: Vec; turn?: Vec }
  | { from: Vec; to: Vec; r: [number, number] }
);

export interface Figure {
  body: Part[];
  /** Right, up and how thick, from the rump to the tip. It lies on the ground. */
  tail: Vec[];
  /** Where they stand, how big they are and where their toes point. */
  paws: { at: [number, number]; r: number; way: [number, number] }[];
  head: { at: Vec; nose: Vec; crown: Vec };
  /** In the axes of the head: right, up and forward. Pairs are given once. */
  skull: (Part & { isPair?: boolean })[];
  ears: { root: Vec; up: Vec; open: Vec; tall: number; wide: number }[];
}

type Coat = Partial<Fur> & Pick<Fur, "long">;
const FUR: Record<string, Coat> = {
  body: { long: 1.3, lift: 0.24 },
  chest: { long: 1.8, lift: 0.3 },
  neck: { long: 1.3, lift: 0.26 },
  thigh: { long: 1.25, lift: 0.24 },
  arm: { long: 0.85, lift: 0.18, dense: 1.4 },
  hock: { long: 0.6, lift: 0.14 },
  // Of a leg that does not stand.
  paw: { long: 0.3, lift: 0.08 },
  toe: { long: 0.3, lift: 0.08 },
  head: { long: 0.7, lift: 0.14 },
  cheek: { long: 0.95, lift: 0.2 },
  bridge: { long: 0.25, lift: 0.1 },
  nose: { long: 0.05, lift: 0 },
  muzzle: { long: 0.28, lift: 0.12 },
  chin: { long: 0.35, lift: 0.14 },
  eye: { long: 0.2, lift: 0.1 },
  tuft: { long: 1.05, lift: 0.42, dense: 1.6 },
  ball: { long: 0.05, lift: 0 },
};

export interface Head {
  axes: Axes;
  local: (p: Vec) => Vec;
  at: (p: Vec) => Vec;
}

export function headOf({ head }: Figure): Head {
  const forward = unit(head.nose);
  const up = unit(sub(head.crown, scale(forward, dot(head.crown, forward))));
  const axes: Axes = [cross(up, forward), up, forward];
  const middle = place(head.at);
  return {
    axes,
    at: ([x, y, z]) =>
      add(
        middle,
        add(add(scale(axes[0], x), scale(axes[1], y)), scale(axes[2], z)),
      ),
    local: (p) => {
      const d = sub(p, middle);
      return axes.map((a) => dot(d, a)) as Vec;
    },
  };
}

/** A paw with four toes, that points somewhere along the ground. */
function paw({ at, r, way }: Figure["paws"][number]): Shape[] {
  const [x, , z] = place([...at, onGround(at[1], r)]);
  const l = Math.hypot(...way);
  const [fx, fz] = [way[0] / l, way[1] / l];
  const fur = { flow: [fx, -0.2, fz] as Vec, long: 0.3, lift: 0.08 };
  const spot = (side: number, up: number, on: number): Vec => [
    x + (fz * side + fx * on) * r,
    up * r,
    z + (-fx * side + fz * on) * r,
  ];
  const turn: Vec = [0, (Math.atan2(fx, fz) * 180) / Math.PI, 0];
  return [
    egg("paw", spot(0, 0.8, -0.12), [r, r * 0.82, r * 1.28], fur, {
      melt: 0.9,
      turn,
    }),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => {
      const outer = Math.abs(i) > 1;
      return egg(
        "toe",
        spot(i * 0.5, 0.52, outer ? 0.72 : 0.96),
        [r * 0.335, r * (outer ? 0.56 : 0.66), r * (outer ? 0.62 : 0.72)],
        fur,
        { melt: 0.2, turn },
      );
    }),
  ];
}

/** `flow` says how the hair of the body lies. */
export function shapesOf(
  figure: Figure,
  flow: Fur["flow"] = [0, -1, 0],
): Shape[] {
  const { body, tail, paws, skull, ears } = figure;
  const head = headOf(figure);
  const out = (v: Vec) => sub(head.at(v), head.at([0, 0, 0]));
  // Hair lies away from the nose, over the brow and back along the cheeks.
  const comb = (p: Vec): Vec => {
    const [x, y, z] = head.local(p);
    return out([x * 0.6, (y + 3) * 0.75, z - 8.4]);
  };
  const joints = tail.map(
    ([u, v, r]) =>
      [...place([u, v, onGround(v, r)]), r] as [number, number, number, number],
  );
  return [
    ...body.map((part) => {
      const fur = { flow, ...FUR[part.tag] };
      return "at" in part
        ? egg(part.tag, place(part.at), part.radii, fur, part)
        : bone(
            part.tag,
            place(part.from),
            place(part.to),
            ...part.r,
            fur,
            part,
          );
    }),
    ...curveChain("tail", joints, { long: 0.85, lift: 0.2 }, { steps: 4 }),
    ...paws.flatMap(paw),
    ...skull.flatMap((part) =>
      (part.isPair ? [-1, 1] : [1]).map((s) => {
        const side = ([x, y, z]: Vec) => head.at([x * s, y, z]);
        const fur = { flow: comb, ...FUR[part.tag] };
        return "at" in part
          ? egg(part.tag, side(part.at), part.radii, fur, {
              melt: part.melt,
              axes: head.axes,
            })
          : bone(
              part.tag,
              side(part.from),
              side(part.to),
              ...part.r,
              fur,
              part,
            );
      }),
    ),
    ...ears.map(({ root, up, open, tall, wide }) =>
      ear(head.at(root), out(up), out(open), tall, wide, { long: 0.35 }),
    ),
  ];
}

/** A head held as another is, but leaning over by so many degrees. */
export function tipped(
  { nose, crown }: Figure["head"],
  degrees: number,
  at: Vec,
): Figure["head"] {
  const axis = unit([0, LOOK, 1]);
  const [c, s] = [
    Math.cos((degrees * Math.PI) / 180),
    Math.sin((degrees * Math.PI) / 180),
  ];
  const lean = (p: Vec): Vec =>
    add(
      add(scale(p, c), scale(cross(axis, p), s)),
      scale(axis, dot(axis, p) * (1 - c)),
    );
  return { at, nose: lean(nose), crown: lean(crown) };
}

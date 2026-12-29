/**
 * What a cat or a thing does to the light on the wood around it. It is worked
 * out beforehand with the rest, for a grid of places on the sill, seen from
 * above: how much still gets there of the light from all around, and of each
 * of the lights.
 */
export const FLOOR = {
  /** Places for each centimetre. */
  perCm: 2.5,
  /** How many centimetres go past the picture on each side, for long shadows. */
  side: 30,
  /** From how far behind the middle to how far before it. */
  back: -32,
  front: 20,
  /** All around, left, above, right, the lamp, small flames. */
  lights: 6,
};

/** How far a place on the wood goes down in the picture as it comes nearer. */
export const SLOPE = 0.129;

type Frame = readonly [
  left: number,
  bottom: number,
  right: number,
  top: number,
];

export const floorSize = ([left, , right]: Frame) => ({
  across: Math.ceil((right - left + 2 * FLOOR.side) * FLOOR.perCm),
  deep: Math.ceil((FLOOR.front - FLOOR.back) * FLOOR.perCm),
});

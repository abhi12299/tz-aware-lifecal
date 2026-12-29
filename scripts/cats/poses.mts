import { asleep } from "./asleep.mts";
import { DRESSES } from "./dress.mts";
import type { Model, Thing } from "./groom.mts";
import { loaf } from "./loaf.mts";
import { looking } from "./looking.mts";
import { lying } from "./lying.mts";
import {
  bauble,
  butterPot,
  carpStand,
  confetti,
  diya,
  doughBowl,
  kite,
  leafParcels,
  mandarins,
  mooncakes,
  pinwheel,
  powderBowl,
  powders,
  pumpkin,
  rabbitLantern,
  redLantern,
  ricePlate,
  spinningTop,
  spool,
  streamer,
  tulips,
  waterPistol,
} from "./props.mts";
import { reaching } from "./reaching.mts";
import { seated } from "./seated.mts";
import { Solid, type Vec } from "./solid.mts";
import { LIGHTS } from "./worn.mts";

/** Something that stands on the sill by itself, seen the way the cat is. */
function still(thing: Thing, frame: Model["frame"]): Model {
  return {
    solid: new Solid([]),
    tone: () => 0,
    things: [thing],
    hairs: 0,
    lights: LIGHTS,
    // As flat as the sill is seen.
    toward: [0, 0.13, 1],
    up: [0, 1, 0],
    ground: { at: [0, 0, 0], normal: [0, 1, 0] },
    frame,
  };
}

const perCm = 12.7;
/** A cat in the lights that all of them share. */
const lit = (make: () => Model) => ({
  make: () => ({ ...make(), lights: LIGHTS }),
  perCm,
});
/** Each picture that is stored, and how many dots a centimetre of it gets. */
export const POSES: Record<string, { make: () => Model; perCm: number }> = {
  greet: lit(() => seated()),
  lie: lit(() => lying()),
  "greet-reach": lit(() => reaching()),
  "lie-asleep": lit(() => asleep()),
  "lie-asleep-across": lit(() => asleep("across")),
  "look-out": lit(() => looking()),
  "look-ahead": lit(() => looking("ahead")),
  "lie-loaf": lit(() => loaf()),
  "greet-christmas": lit(() => seated(DRESSES.christmas, 5)),
  "greet-party": lit(() => seated(DRESSES.party, -4)),
  "greet-lamps": lit(() => seated(DRESSES.lamps, 0)),
  "greet-colors": lit(() => seated(DRESSES.colors, -7)),
  "greet-lanterns": lit(() => seated(DRESSES.lanterns, -6)),
  "greet-pot": lit(() => seated(DRESSES.pot, 6)),
  "greet-witch": lit(() => seated(DRESSES.witch, 0)),
  "greet-sachet": lit(() => seated(DRESSES.sachet, -6)),
  "greet-jasmine": lit(() => seated(DRESSES.jasmine, 5)),
  "lie-pomelo": lit(() => lying(DRESSES.pomelo)),
  "lie-flowers": lit(() => lying(DRESSES.flowers)),
  "lie-thread": lit(() => lying(DRESSES.thread)),
  "lie-asleep-christmas": lit(() => asleep("cheek", DRESSES.christmasNap)),
  diya: { make: () => still(diya(), [-4, -1.2, 5.2, 3.8]), perCm },
  bauble: { make: () => still(bauble(), [-4.2, -1.4, 10.4, 7.6]), perCm },
  "bowl-red": {
    make: () => {
      const spills: Vec[] = [
        [4.6, 0, 1.6],
        [-1.2, 0, 4.9],
      ];
      const bowl = powderBowl(powders[0], { spills, isTouched: true });
      return still(bowl, [-7.4, -1.8, 7.6, 6.2]);
    },
    perCm,
  },
  "bowl-blue": {
    make: () => {
      const bowl = powderBowl(powders[1], { spills: [[-4.6, 0, 2.4]] });
      return still(bowl, [-7.4, -1.8, 7.6, 6.2]);
    },
    perCm,
  },
  "bowl-gold": {
    make: () => still(powderBowl(powders[2]), [-7.4, -1.8, 7.6, 6.2]),
    perCm,
  },
  mandarins: { make: () => still(mandarins(), [-8.5, -1.8, 8.5, 10.5]), perCm },
  pumpkin: { make: () => still(pumpkin(), [-10.6, -2.2, 10.6, 18.5]), perCm },
  pot: { make: () => still(butterPot(), [-7.6, -2, 11, 15.6]), perCm },
  kite: { make: () => still(kite(), [-15, -2, 22, 37]), perCm },
  spool: { make: () => still(spool(), [-3.6, -1.2, 20, 8]), perCm },
  streamer: { make: () => still(streamer(), [-11, -13, 12.4, 6.4]), perCm },
  confetti: { make: () => still(confetti(), [-23, -2.4, 25, 3.4]), perCm },
  pinwheel: { make: () => still(pinwheel(), [-9.6, -1.4, 8.4, 29.4]), perCm },
  "kite-warm": {
    make: () =>
      still(
        kite({ one: "#f2a93b", two: "#cf3f55", bow: "#2b8f8a" }),
        [-15, -2, 22, 37],
      ),
    perCm,
  },
  carps: { make: () => still(carpStand(), [-9.6, -1.6, 11.6, 26]), perCm },
  rabbit: { make: () => still(rabbitLantern(), [-7.4, -1.8, 7.4, 22]), perCm },
  mooncakes: { make: () => still(mooncakes(), [-8.2, -1.8, 8.2, 9]), perCm },
  parcels: { make: () => still(leafParcels(), [-9, -1.6, 11.5, 10.5]), perCm },
  top: { make: () => still(spinningTop(), [-5, -1.6, 5.6, 8]), perCm },
  tulips: { make: () => still(tulips(), [-9, -1.8, 9, 27]), perCm },
  dough: { make: () => still(doughBowl(), [-8.4, -1.8, 12.4, 13]), perCm },
  pistol: { make: () => still(waterPistol(), [-9, -1.8, 9.6, 12.4]), perCm },
  songpyeon: { make: () => still(ricePlate(), [-8.6, -1.8, 8.6, 8]), perCm },
  lantern: { make: () => still(redLantern(), [-9.4, -1.8, 12.6, 20]), perCm },
};

import { barbecue } from "./barbecue";
import { children } from "./children";
import { christmas } from "./christmas";
import { chuseok } from "./chuseok";
import { diwali } from "./diwali";
import { dragonboat } from "./dragonboat";
import { halloween } from "./halloween";
import { handi } from "./handi";
import { holi } from "./holi";
import { kitefest, kites } from "./kites";
import { lunar } from "./lunar";
import { midautumn } from "./midautumn";
import { fire, flowers } from "./midsummer";
import { nauryz } from "./nauryz";
import { party } from "./party";
import { rakhi } from "./rakhi";
import type { Drawings } from "./scene";
import { songkran } from "./songkran";
import { streamers } from "./streamers";

/**
 * One drawing for each custom. Those without one only show their name. The page
 * loads this file only when a holiday is near, so import it nowhere else there.
 */
export const FESTIVE: Drawings = {
  party,
  mochi: party,
  tree: christmas,
  tree7: christmas,
  kites,
  kitefest,
  lamps: diwali,
  lanterns: lunar,
  colors: holi,
  flowers,
  fire,
  water: songkran,
  thread: rakhi,
  pumpkin: halloween,
  streamers,
  children,
  pot: handi,
  boat: dragonboat,
  harvest: chuseok,
  moon: midautumn,
  grill: barbecue,
  tents: nauryz,
};

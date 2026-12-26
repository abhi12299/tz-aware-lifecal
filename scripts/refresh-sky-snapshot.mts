/**
 * Saves a fresh copy of the sky lists to lib/astronomy/snapshot.json. The site
 * refreshes them by itself; this copy is only for when a source is down.
 *
 * Run with: pnpm refresh-sky
 */

import { writeFileSync } from "node:fs";
import {
  loadComets,
  loadFlybys,
  loadShowers,
  loadStars,
} from "../lib/astronomy/feeds.ts";

const [starList, showers, comets, flybys] = await Promise.all([
  loadStars(),
  loadShowers(),
  loadComets(),
  loadFlybys(),
]);
writeFileSync(
  new URL("../lib/astronomy/snapshot.json", import.meta.url),
  `${JSON.stringify({ starList, showers, comets, flybys })}\n`,
);
console.log(
  `${starList.stars.length} stars, ${showers.length} showers, ${comets.length} comets, ${flybys.length} flybys`,
);

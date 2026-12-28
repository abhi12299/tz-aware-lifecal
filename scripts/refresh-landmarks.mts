/**
 * Saves a fresh copy of where the landmarks stand to
 * lib/terrain/landmarks.json. The site refreshes it by itself; this copy is
 * only for when the source is down.
 *
 * Run with: pnpm refresh-landmarks
 */

import { readFileSync, writeFileSync } from "node:fs";
import { type Facts, loadFacts } from "../lib/terrain/landmark-facts.ts";
import { LANDMARKS } from "../lib/terrain/landmark-list.ts";

const file = new URL("../lib/terrain/landmarks.json", import.meta.url);
const saved: Facts = JSON.parse(readFileSync(file, "utf8"));
const ids = LANDMARKS.map(({ id }) => id);
const facts = { ...saved, ...(await loadFacts(ids, saved)) };
const kept = Object.fromEntries(
  ids.filter((id) => facts[id]).map((id) => [id, facts[id]]),
);
writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`);
console.log(`${Object.keys(kept).length} of ${ids.length} landmarks`);

import type { DrawingName } from "@/lib/terrain/landmark-list";
import * as america from "./america";
import * as asia from "./asia";
import * as east from "./east";
import * as europe from "./europe";
import * as india from "./india";
import * as nature from "./nature";
import type { Drawing } from "./types";

export const DRAWINGS: Record<DrawingName, Drawing> = {
  ...america,
  ...asia,
  ...east,
  ...europe,
  ...india,
  ...nature,
};

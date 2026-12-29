import { join } from "node:path";
import sharp from "sharp";
import type { CoatName } from "./coat-list";
import { loadCoats } from "./coats";

/** Gets stored cats ready on the server, from the files that the site serves. */
export const readCoats = (names: CoatName[]) =>
  loadCoats(names, async (file) => {
    const { data, info } = await sharp(join(process.cwd(), "public", file))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { wide: info.width, tall: info.height, data };
  });

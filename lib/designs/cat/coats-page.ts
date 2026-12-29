import { loadCoats, missedCoats } from "./coats";

/** Gets the cats that the page left out of its last drawing. */
export const fetchMissedCoats = () =>
  loadCoats(missedCoats(), async (file) => {
    const answer = await fetch(`/${file}`);
    if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
    const picture = await createImageBitmap(await answer.blob(), {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
    const { width: wide, height: tall } = picture;
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = tall;
    const pen = canvas.getContext("2d", { willReadFrequently: true });
    if (!pen) throw new Error("No canvas to read a picture with");
    pen.drawImage(picture, 0, 0);
    const from = pen.getImageData(0, 0, wide, tall).data;
    // A page gets four numbers a dot, of which the last is always the same.
    const data = new Uint8Array(wide * tall * 3);
    for (let i = 0, j = 0; i < from.length; i += 4) {
      data[j++] = from[i];
      data[j++] = from[i + 1];
      data[j++] = from[i + 2];
    }
    return { wide, tall, data };
  });

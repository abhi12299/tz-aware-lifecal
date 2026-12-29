/**
 * Draws the cat of Window seat, hair by hair, and stores how
 * each dot of them takes the light, in public/cats. Takes some minutes:
 * `node scripts/build-cats.mts [name ...]`.
 */
import { fork } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { bake } from "./cats/groom.mts";
import { POSES } from "./cats/poses.mts";

const OUTPUT = join(import.meta.dirname, "../public/cats");
const LIST = join(import.meta.dirname, "../lib/designs/cat/coat-list.ts");
/** At once, so that the computer stays usable. */
const HANDS = Number(process.env.HANDS ?? 3);

async function build(name: string) {
  const { make, perCm } = POSES[name];
  const model = make();
  const { wide, tall, layers, floor } = bake(model, perCm);
  const byte = (v: number, gain: number) =>
    Math.min(255, Math.max(0, Math.round(v * gain * 255)));
  const lights = Object.keys(model.lights);
  const parts = [
    ["tone", "ambient", "alpha"],
    lights.slice(0, 3),
    [lights[3], "pink", lights[4] ?? ""],
    ["red", "green", "blue"],
  ];
  const cells = floor.reduce((sum, { length }) => sum + length, 0);
  const rows = Math.ceil(cells / (wide * 3));
  const out = Buffer.alloc((tall * 4 + rows) * wide * 3);
  parts.forEach((names, k) => {
    names.forEach((layer, c) => {
      const from = layers[layer];
      if (!from) return;
      for (let i = 0; i < from.length; i++) {
        // Nothing is kept where there is no hair, so that it packs well.
        if (layers.alpha[i] < 0.004) continue;
        out[(k * wide * tall + i) * 3 + c] = byte(from[i], 1);
      }
    });
  });
  // Last comes what it does to the light on the wood, one light after another.
  let at = wide * tall * 12;
  for (const layer of floor)
    for (const v of layer) out[at++] = 255 - byte(Math.min(1, v), 1);
  const png = await sharp(out, {
    raw: { width: wide, height: tall * 4 + rows, channels: 3 },
  })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  writeFileSync(join(OUTPUT, `${name}.png`), png);
  console.log(
    `${name}: ${wide} x ${tall}, ${Math.round(png.length / 1024)} KB`,
  );
}

const names = process.argv.slice(2);
mkdirSync(OUTPUT, { recursive: true });
if (process.env.CAT) await build(process.env.CAT);
else {
  // `list` alone only writes the list again, after a merge.
  const queue = names.length
    ? names.filter((name) => name !== "list")
    : Object.keys(POSES);
  const hand = async () => {
    for (let name = queue.shift(); name; name = queue.shift())
      await new Promise<void>((done, fail) => {
        const child = fork(import.meta.filename, [], {
          env: { ...process.env, CAT: name },
        });
        child.on("exit", (code) =>
          code ? fail(new Error(`${name} failed`)) : done(),
        );
      });
  };
  await Promise.all(Array.from({ length: HANDS }, hand));
  const rows = Object.entries(POSES).map(([name, { make, perCm }]) => {
    const { frame, eyes } = make();
    const seen = eyes?.length
      ? `, eyes: [${eyes.map((e) => `[${e.map((v = 1) => +v.toFixed(2)).join(", ")}]`).join(", ")}]`
      : "";
    return `  ${JSON.stringify(name)}: { perCm: ${perCm}, frame: [${frame.join(", ")}]${seen} },`;
  });
  const list = `/** Made by scripts/build-cats.mts. The frame is in centimetres. */
export const COATS = {
${rows.join("\n")}
} satisfies Record<
  string,
  {
    perCm: number;
    /** Left, bottom, right and top. */
    frame: [number, number, number, number];
    /** Where its open eyes are, how big, and how high the lid is. */
    eyes?: [x: number, y: number, r: number, lid?: number][];
  }
>;

export type CoatName = keyof typeof COATS;
`;
  if (readFileSync(LIST, { encoding: "utf8", flag: "a+" }) !== list)
    writeFileSync(LIST, list);
}

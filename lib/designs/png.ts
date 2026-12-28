const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc(bytes: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < bytes.length; i++)
    c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ~c;
}

function chunk(name: string, body: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(body.length + 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) bytes[4 + i] = name.charCodeAt(i);
  bytes.set(body, 8);
  view.setUint32(body.length + 8, crc(bytes.subarray(4, body.length + 8)));
  return bytes;
}

/** Makes bytes smaller, in the format that PNG wants (zlib). */
type Pack = (raw: Uint8Array) => Uint8Array;

let pack: Pack = store;

/**
 * Lets the server use the packing that comes with Node. A page has nothing of
 * the kind that can answer at once, but its pictures are small. The PNG is
 * ready much sooner for it: the drawing passes through three programs, and
 * each has to read all of it.
 */
export function packPicturesWith(better: Pack) {
  pack = better;
}

/** Wraps bytes the way PNG wants them, without making them any smaller. */
function store(raw: Uint8Array): Uint8Array {
  const LIMIT = 65535;
  const blocks = Math.ceil(raw.length / LIMIT);
  const bytes = new Uint8Array(raw.length + blocks * 5 + 6);
  const view = new DataView(bytes.buffer);
  bytes.set([0x78, 0x01]);
  let a = 1;
  let b = 0;
  for (let i = 0; i < raw.length; i++) {
    a += raw[i];
    b += a;
    // The sums only need cutting back before they outgrow a whole number.
    if (i % 4096 === 4095 || i === raw.length - 1) {
      a %= 65521;
      b %= 65521;
    }
  }
  for (let i = 0; i < blocks; i++) {
    const part = raw.subarray(i * LIMIT, (i + 1) * LIMIT);
    const at = 2 + i * (LIMIT + 5);
    bytes[at] = i === blocks - 1 ? 1 : 0;
    view.setUint16(at + 1, part.length, true);
    view.setUint16(at + 3, ~part.length, true);
    bytes.set(part, at + 5);
  }
  view.setUint16(bytes.length - 4, b);
  view.setUint16(bytes.length - 2, a);
  return bytes;
}

/**
 * A picture as a link that can go straight into an SVG. Takes four bytes a
 * pixel: red, green, blue and opacity. Written by hand because this runs both
 * in the page and on the server, and neither can wait for a packing library.
 * One that is `isSoft`, with little change from dot to dot, packs much smaller
 * if each dot is written as its difference from the last one.
 */
export function pngLink(
  width: number,
  height: number,
  pixels: Uint8ClampedArray,
  isSoft = false,
): string {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6], 8);

  // Each row starts with a byte that says how it was filtered: 0 is not at all,
  // and 1 is by the dot on its left.
  const row = width * 4;
  const raw = new Uint8Array((row + 1) * height);
  for (let y = 0; y < height; y++) {
    const to = y * (row + 1) + 1;
    raw.set(pixels.subarray(y * row, (y + 1) * row), to);
    if (!isSoft) continue;
    raw[to - 1] = 1;
    for (let i = row - 1; i >= 4; i--) raw[to + i] -= raw[to + i - 4];
  }

  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", header),
    chunk("IDAT", pack(raw)),
    chunk("IEND", new Uint8Array(0)),
  ];
  // Several times faster than spreading the bytes, and this runs on every frame
  // of "Play the day".
  let text = "";
  for (const part of parts)
    for (let i = 0; i < part.length; i += 8192)
      text += String.fromCharCode.apply(
        null,
        part.subarray(i, i + 8192) as unknown as number[],
      );
  return `data:image/png;base64,${btoa(text)}`;
}

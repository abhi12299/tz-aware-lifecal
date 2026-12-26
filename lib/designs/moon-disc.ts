import {
  BRIGHTNESS,
  HEIGHT,
  MOON_MAP_SIZE as MAP,
  RELIEF,
  SHADES,
} from "./moon-map";
import { pngLink } from "./png";
import { channels, clamp } from "./svg";

const RAD = Math.PI / 180;
const HALF = MAP / 2;

/** Slopes are drawn steeper than they are, or a disc this small hides them. */
const STEEPNESS = 3;

/** Reads a map into a square of numbers from 0 to 1, stretched past its edge. */
function unpack(text: string): Float32Array {
  const map = new Float32Array(MAP * MAP);
  let next = 0;
  for (let row = 0; row < MAP; row++) {
    const reach = Math.sqrt(HALF ** 2 - (row + 0.5 - HALF) ** 2);
    const first = Math.floor(HALF - reach + 0.5);
    const last = MAP - 1 - first;
    for (let column = first; column <= last; column++) {
      const code = text.charCodeAt(next++);
      map[row * MAP + column] = (code - (code > 92 ? 41 : 40)) / (SHADES - 1);
    }
    map.fill(map[row * MAP + first], row * MAP, row * MAP + first);
    map.fill(map[row * MAP + last], row * MAP + last, (row + 1) * MAP);
  }
  return map;
}

let surface: Float32Array | null = null;

/**
 * Three numbers for each pixel of the map: brightness, then how fast the ground
 * climbs to the east and to the north. Kept side by side to be read together.
 */
function readSurface(): Float32Array {
  if (surface) return surface;
  const brightness = unpack(BRIGHTNESS);
  const height = unpack(HEIGHT);
  surface = new Float32Array(MAP * MAP * 3);
  // Two pixels apart, on a map that is two Moon radii wide.
  const scale = (RELIEF * STEEPNESS * HALF) / 2;
  for (let i = MAP; i < MAP * (MAP - 1); i++) {
    surface[i * 3] = brightness[i];
    surface[i * 3 + 1] = (height[i + 1] - height[i - 1]) * scale;
    surface[i * 3 + 2] = (height[i - MAP] - height[i + MAP]) * scale;
  }
  return surface;
}

/** Eases from 0 to 1 as `value` goes from `from` to `to`. */
function ease(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

const EARTHLIGHT = [150, 178, 235];

/** Earth's shadow on the disc, measured in Moon radii from the disc's centre. */
export interface EarthShadow {
  x: number;
  y: number;
  radius: number;
}

const NO_SHADOW = [1, 1, 1];
/** Sunlight bent through Earth's air: deep red inside, paler at the edge. */
const SHADOW_HEART = [0.36, 0.1, 0.07];
const SHADOW_RIM = [0.86, 0.44, 0.3];

/** How much red, green and blue light still gets to a spot in an eclipse. */
function throughShadow(
  x: number,
  y: number,
  { x: atX, y: atY, radius }: EarthShadow,
): number[] {
  const away = Math.hypot(x - atX, y - atY);
  const inside = 1 - ease(radius - 0.07, radius + 0.05, away);
  // Outside the full shadow, Earth still hides part of the Sun for a while.
  const outside = 0.8 + 0.2 * ease(radius, radius + 1, away);
  const depth = ease(0.1, 1, away / radius);
  return SHADOW_HEART.map((heart, i) => {
    const red = heart + (SHADOW_RIM[i] - heart) * depth;
    return outside + (red - outside) * inside;
  });
}

/**
 * The Moon as a picture, `radius` pixels from the middle to the edge, lit the
 * way it is now. Directions are degrees clockwise from the top of the picture.
 */
export function moonPicture({
  radius,
  north,
  sunward,
  elongation,
  color,
  sky,
  night,
  shadow,
}: {
  radius: number;
  /** Where the Moon's north pole points. */
  north: number;
  /** Where the Sun is, which is where the lit side faces. */
  sunward: number;
  /** Angle between the Sun and Moon: 0 is new, 180 is full. */
  elongation: number;
  /** Colour of the brightest ground. */
  color: string;
  sky: string;
  /** 1 in full night, 0 by day, when the sky shines over the dark part. */
  night: number;
  shadow?: EarthShadow;
}): { size: number; link: string } {
  const map = readSurface();
  const size = 2 * Math.ceil(radius) + 2;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const lit = channels(color);
  const behind = channels(sky);

  // Everything below is worked out with the Moon's north at the top.
  const [sinNorth, cosNorth] = [Math.sin(north * RAD), Math.cos(north * RAD)];
  const turn = (sunward - north) * RAD;
  const sunEast = Math.sin(turn) * Math.sin(elongation * RAD);
  const sunNorth = Math.cos(turn) * Math.sin(elongation * RAD);
  const sunFront = -Math.cos(elongation * RAD);
  // Seen from the Moon, Earth is full when the Moon is new.
  const earthlight =
    night ** 2 * 0.11 * ((1 + Math.cos(elongation * RAD)) / 2) ** 2;
  // The Moon's own glow still shows a little over its dark side.
  const hide = night ** 2 * 0.55;

  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      let x = (column + 0.5 - size / 2) / radius;
      let y = (size / 2 - row - 0.5) / radius;
      const away = Math.sqrt(x * x + y * y);
      const cover = clamp((1 - away) * radius + 0.5, 0, 1);
      if (cover === 0) continue;
      const inside = Math.min(1, 0.995 / away);
      x *= inside;
      y *= inside;
      const e = x * cosNorth - y * sinNorth;
      const u = x * sinNorth + y * cosNorth;
      const front = Math.sqrt(1 - x * x - y * y);

      const mapX = (e + 1) * HALF - 0.5;
      const mapY = (1 - u) * HALF - 0.5;
      const right = mapX - Math.floor(mapX);
      const down = mapY - Math.floor(mapY);
      // Blend the four pixels of the map around this spot.
      const a = (Math.floor(mapY) * MAP + Math.floor(mapX)) * 3;
      const b = a + 3;
      const c = a + MAP * 3;
      const d = c + 3;
      const shareA = (1 - right) * (1 - down);
      const shareB = right * (1 - down);
      const shareC = (1 - right) * down;
      const shareD = right * down;
      const brightness =
        map[a] * shareA + map[b] * shareB + map[c] * shareC + map[d] * shareD;
      const climbE =
        map[a + 1] * shareA +
        map[b + 1] * shareB +
        map[c + 1] * shareC +
        map[d + 1] * shareD;
      const climbN =
        map[a + 2] * shareA +
        map[b + 2] * shareB +
        map[c + 2] * shareC +
        map[d + 2] * shareD;

      // Tip the ground by its slope, then see how squarely the Sun hits it.
      const outward = climbE * e + climbN * u;
      const faceE = e * (1 + outward) - climbE;
      const faceN = u * (1 + outward) - climbN;
      const faceF = front * (1 + outward);
      const facing =
        (faceE * sunEast + faceN * sunNorth + faceF * sunFront) /
        Math.sqrt(faceE * faceE + faceN * faceN + faceF * faceF);
      // Past the shadow edge only the odd peak still catches the light.
      const sunUp = ease(
        -0.12,
        0.1,
        e * sunEast + u * sunNorth + front * sunFront,
      );
      const sunlight = Math.max(0, facing) * sunUp;
      // Moon dust throws light back the way it came, so a full Moon is almost
      // evenly bright instead of fading to its edge like a ball.
      const glare =
        0.62 * ((2 * sunlight) / (sunlight + Math.max(front, 0.08))) +
        0.38 * sunlight;

      const ground = 0.36 + 0.94 * brightness;
      // Lift the dim ground near the shadow edge the way an eye would, then
      // level off near white, so Tycho's rays keep their shape. Square roots
      // because this runs for every pixel, and other powers are slow.
      const seen = ground * Math.sqrt(glare * Math.sqrt(glare));
      const squared = seen * seen;
      const day = seen / Math.sqrt(Math.sqrt(1 + squared * squared));
      const earth = ground * earthlight;
      const at = (row * size + column) * 4;
      const rest = 1 - day;
      const veil = hide * rest * rest * rest;
      const alpha = 1 - (1 - hide) * rest;
      const dim = shadow ? throughShadow(x, y, shadow) : NO_SHADOW;
      for (let i = 0; i < 3; i++) {
        const shade =
          lit[i] * day * dim[i] + behind[i] * veil + EARTHLIGHT[i] * earth;
        pixels[at + i] = alpha > 0 ? shade / alpha : 0;
      }
      pixels[at + 3] = 255 * alpha * cover;
    }
  return { size, link: pngLink(size, size, pixels) };
}

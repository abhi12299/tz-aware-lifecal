# [lifecal](https://tz-aware-lifecal.vercel.app/)

A timezone-aware year progress calendar that generates dynamic iPhone wallpapers. Pick a design, set it as your lock screen, and it is drawn again each morning via iOS Shortcuts.

## Designs

| `design` | Name | What it shows |
|----------|------|---------------|
| `live` | Live sky | The real sky at your place and hour: Sun, Moon, planets, stars, meteors, eclipses |
| `daylight` | Daylight | Each day as wide as its hours of sun at your latitude |
| `loom` | Loom | A rug that gains ten knots a day, with a new pattern each month |
| `countdown` | Countdown | The days left as a giant number that fills up, in new colours each month |
| `horizon` | Long day | The year as one day: sunrise on 1 January, sunset on 31 December |
| `moon` | Moonlight | Tonight's real moon, ringed by a ray for each night of the year |
| `classic` | Dots | The original grid, one dot per day |

Each design is one function in `lib/designs` that returns an SVG. The website plays it with its animation. The API turns the same drawing into a PNG, because a wallpaper set by a Shortcuts automation is a still picture: iOS does not take SVG or GIF wallpapers, and Live Photos have to be set by hand.

## How it works

1. Pick a design and your iPhone model so the wallpaper renders at native resolution
2. Create a daily automation in the iOS Shortcuts app
3. The automation fetches a fresh calendar image from the API and sets it as your lock screen

## API

`GET /api/days?design=horizon&width=1179&height=2556`

| Parameter | Required | Description |
|-----------|----------|-------------|
| `width` | Yes | Image width in pixels (1–3000) |
| `height` | Yes | Image height in pixels (1–3000) |
| `design` | No | One of the designs above. Defaults to `classic` |
| `tz` | No | IANA timezone (e.g. `America/New_York`). Without it, uses Vercel's IP lookup, then the server timezone |
| `lat`, `lon` | No | Where you are, in degrees, for the designs that show the sky. One decimal place is plenty. Without both, uses Vercel's IP lookup, then the main city of the timezone |
| `date` | No | Draw another day, as `YYYY-MM-DD` |
| `time` | No | Draw another time of day, as `HH:MM`, for Live sky |
| `format` | No | `svg` returns the animated drawing instead of a PNG |

## How the live sky stays right

Positions of the Sun, Moon and planets, rise and set times, moon phases, eclipses, solstices and close pairs are calculated in `lib/astronomy`, so they never go out of date. Checked against [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), the Sun and Moon are within 0.005° and the planets within 0.1°.

Lists that come from outside are refreshed by the site itself:

| List | Source | Refreshed |
|------|--------|-----------|
| Comets | JPL Small-Body Database | Daily |
| Asteroid flybys | JPL close approach table | Every 12 hours |
| Meteor showers | Stellarium, following the IMO calendar | Weekly |
| Stars | Yale Bright Star Catalogue, on two mirrors | Monthly |

Each list is checked before it is used. If a source is down or sends something odd, the last good copy stays, and `lib/astronomy/snapshot.json` is the final fallback. Run `pnpm refresh-sky` now and then to update that file.

## Getting started

```bash
# Install dependencies
pnpm install

# Run dev server
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start
```

## Tech stack

- Next.js 16 (App Router)
- Tailwind CSS v4
- `next/og` ImageResponse for dynamic image generation
- Biome for linting/formatting

# [lifecal](https://tz-aware-lifecal.vercel.app/)

A timezone-aware year progress calendar that generates dynamic iPhone wallpapers. Pick a design, set it as your lock screen, and it is drawn again each morning via iOS Shortcuts.

## Designs

| `design` | Name | What it shows |
|----------|------|---------------|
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
| `lat` | No | Latitude in degrees, for Daylight and Moonlight. Without it, uses Vercel's IP lookup, then a guess from the timezone |
| `date` | No | Draw another day, as `YYYY-MM-DD` |
| `format` | No | `svg` returns the animated drawing instead of a PNG |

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

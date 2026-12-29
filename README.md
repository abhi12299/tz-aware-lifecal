# [lifecal](https://tz-aware-lifecal.vercel.app/)

A timezone-aware year progress calendar that generates dynamic iPhone wallpapers. Pick a design, set it as your lock screen, and it is drawn again each morning via iOS Shortcuts.

## Designs

| `design` | Name | What it shows |
|----------|------|---------------|
| `live` | Live sky | The real sky at your place and hour: Sun, Moon, planets, stars, meteors, eclipses and weather |
| `countdown` | Countdown | The days left as a giant number that fills up, in new colours each month |
| `horizon` | Long day | The year as one day: sunrise on 1 January, sunset on 31 December |
| `moon` | Moonlight | The Moon as it looks now, ringed by a ray for each night of the year |
| `classic` | Dots | The original grid, one dot per day |
| `window` | Window seat | A cat on the sill, and outside it the same sky as Live sky. It dresses up for festivals |

Each design is one function in `lib/designs` that returns an SVG. The website plays it with its animation. The API turns the same drawing into a picture, because a wallpaper set by a Shortcuts automation is a still picture: iOS does not take SVG or GIF wallpapers, and Live Photos have to be set by hand.

Pictures are always PNG, which keeps every dot. A JPEG of a cloudy sky is a third of the size, but it shifts colours around letters, stars and thin lines, even at quality 98. Vercel draws them in Mumbai (`regions` in `vercel.json`), close to the person who uses them most; the free plan allows one region.

[DESIGN.md](DESIGN.md) says how the wallpapers and the website should look, with the sizes, colours and safe areas to keep to.

## How it works

1. Pick a design and tap **Add to iPhone** to download its shortcut
2. Add it, choose the wallpaper it should update, and switch on its automation
3. The shortcut fetches a fresh image from the API and sets it as your lock screen: at each hour you switch on for Live sky, just after midnight for the rest

The shortcut files are in `public/shortcuts` and need iOS 27.2 or later. Run `pnpm build-shortcuts` on a Mac to make them again after adding or renaming a design. The setup dialog also has steps for doing it by hand on older versions.

iOS adds every automation switched off, and only the owner of the phone can turn it on. It has no hourly repeat and resets one to daily (seen on iOS 27.2.1), so Live sky comes with 24 daily times instead.

## API

`GET /api/days?design=horizon&width=1179&height=2556`

| Parameter | Required | Description |
|-----------|----------|-------------|
| `width` | Yes | Image width in pixels (1–3000) |
| `height` | Yes | Image height in pixels (1–3000) |
| `screen` | No | Replaces `width` and `height`: the screen in points as a phone reports it, such as `393x852` |
| `design` | No | One of the designs above. Defaults to `classic` |
| `tz` | No | IANA timezone (e.g. `America/New_York`). Without it, uses Vercel's IP lookup, then the server timezone |
| `lat`, `lon` | No | Where you are, in degrees, for the designs that show the sky. One decimal place is plenty. Without both, uses Vercel's IP lookup, then the main city of the timezone |
| `date` | No | Draw another day, as `YYYY-MM-DD` |
| `time` | No | Draw another time of day, as `HH:MM`, for Live sky |
| `land` | No | Landscape for Live sky: `coast`, `plains`, `hills`, `mountains` or `desert`. Found from the place if left out |
| `format` | No | `svg` returns the animated drawing instead of a picture |

## How the live sky stays right

Positions of the Sun, Moon and planets, rise and set times, moon phases, eclipses, solstices and close pairs are calculated in `lib/astronomy`, so they never go out of date. Checked against [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), the Sun and Moon are within 0.005° and the planets within 0.1°.

Lists that come from outside are refreshed by the site itself:

| List | Source | If it is down or slow | Refreshed |
|------|--------|-----------------------|-----------|
| Comets | JPL Small-Body Database | Minor Planet Center | Daily |
| Asteroid flybys | JPL close approach table | ESA NEO Coordination Centre | Every 12 hours |
| Meteor showers | Stellarium on GitHub, following the IMO calendar | The same file on jsDelivr | Weekly |
| Stars | Yale Bright Star Catalogue at VizieR | Its copies at Harvard and NASA HEASARC | Monthly |

The next source is asked when the one before it fails, or has not answered in 5 seconds. Each list is checked before it is used. A picture never waits for them: it takes the last good copy, and a new one is fetched after the picture has been sent. If there is no copy within half a second, `lib/astronomy/snapshot.json` is used. Run `pnpm refresh-sky` now and then to update that file.

## Weather

Live sky draws the weather where you are: clouds as thick as the real cover, rain, snow, fog and thunderstorms, with a line about what is on its way. The Sun, Moon, planets and stars show through all of it.

- **Now** comes from the nearest airport, if one within 40 km and 400 m of your height has reported in the last 80 minutes. The reports of all airports come in one file from the [Aviation Weather Center](https://aviationweather.gov/), renewed every ten minutes, so that site never learns where you are.
- **The hours around it**, and now if there is no such airport, come from seven forecasts by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), which is free for sites without adverts or subscriptions. Rain or snow counts when five of the seven have it. The site passes on your place rounded to a tenth of a degree, about 10 km, and nothing else. A forecast up to three hours old is used at once and renewed after the picture has been sent, because the weather services themselves only renew theirs every one to six hours.

A picture waits at most 2.5 seconds for either. If the airports are late, the last file is used where its reports are recent enough. If there is no forecast at all, the sky is drawn without weather. All of this is in `lib/stored-copy.ts`.

If Open-Meteo is down, or has not answered in 1.5 seconds, and there is no recent copy, the forecast comes from [MET Norway](https://api.met.no/) instead ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), turned into this site's own weather names). It is one forecast instead of seven. It also gets the rounded place and nothing else about the visitor. MET Norway asks every app to say who it is, so requests carry the address of this repository. If you run your own copy, change `USER_AGENT` in `lib/weather/met-norway.ts`.

`date` and `time` in the link work with weather only from a day back to a day and a half ahead, which is as far as the forecast that is fetched goes.

## Landscapes

The land under Live sky follows the place. Every place on Earth is measured the same way, and the land is worked out from that, dot by dot, and lit by the Sun or Moon where they really stand. Around eighty places also show the landmark they are known for.

- **Shape** comes from the heights at 49 points up to 28 km around, from Open-Meteo (Copernicus DEM), or from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS if that is down or busy. Those tiles also hold the sea floor, so at or below sea level the water map of the [Copernicus DEM](https://registry.opendata.aws/copernicus-dem/) on AWS tells open sea from low land, such as the shore of the Caspian (produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved). It is asked for the square degree a place lies in and nothing else. Sea or a big lake nearby means coast; how much the land rises and falls tells plains, hills and mountains apart.
- **What grows there** comes from the usual rain and warmth of each month over many years, from [NASA POWER](https://power.larc.nasa.gov/), or from the last two years at Open-Meteo if that is down. They are corrected for the height of the place. `lib/terrain/climate.ts` turns them into bare ground, dry grass, savanna, fields, forest or tundra, roughly after Köppen, and into ice where it never thaws. It cannot see what people did: where the climate allows both woods and farms, it draws both.
- **Towns** stand in and around the big cities listed in `lib/terrain/cities.ts`, 289 of them from GeoNames (CC BY 4.0). The buildings go by the part of the world: flats, offices or old houses. The largest ones on flat land have a raised railway.

The same kind of land differs from place to place: half are mirrored, and hills, trees and roofs follow the coordinates.

Each place is looked up once and kept for 90 days. The first picture at a new place waits up to 3.5 seconds for it. If it is late or fails, the land is ordinary hills in the same style. Add `land=coast`, `plains`, `hills`, `mountains` or `desert` to the link to choose the shape yourself.

### Landmarks

India Gate stands in the skyline of Delhi, Mount Fuji behind the woods of Fujiyoshida, the Golden Gate Bridge across the water of San Francisco. The land stays what the measurements say; the landmark only gets a place in it, with the same light, haze, fog and snow.

- **Which ones** there are is a list in `lib/terrain/landmark-list.ts`. It holds only the choice: the id of each at [Wikidata](https://www.wikidata.org/) and the drawing for it.
- **Where they stand and how tall they are** comes from Wikidata (CC0). The site asks for all of them in one question, the same for everybody, so Wikidata never learns where you are. A position more than 5 km from the saved copy is not believed. The answer is kept for 30 days. A picture waits at most half a second for it and otherwise uses `lib/terrain/landmarks.json`. Run `pnpm refresh-landmarks` now and then to update that file.
- **How far off you see them** follows from their height: 14 to 25 km for a building, and the whole of its city, and up to 110 km for a mountain. The nearest one is drawn. Where a city has two, they take turns by day.

They are drawings, larger beside a low town than in life, and they show one side whichever way you live from them. Their lights go down between 1 and 6 in the morning, though the real ones keep hours of their own.

To add one, add a row to the list and a drawing under the same name in `lib/designs/landmark`, built from the parts there, then run `pnpm refresh-landmarks`. With `land=` in the link there is no landmark, unless that is the kind of land the place has anyway.

## Festivals

On a few days a year Live sky shows what people put out: lamps and fireworks at Diwali, a lit tree at Christmas, fireworks, flags and balloons at New Year, a bonfire and coloured powder at Holi, lanterns at the Chinese New Year and kites on India's Independence Day.

The dates are not in the code. They come from [Google's public holiday calendars](https://support.google.com/calendar/answer/13748345), one for each country, which reach a few years ahead. Your timezone says which country that is, and only its name is passed on. A festival shows where it is a public holiday, and New Year wherever the calendar has it on 1 January, day off or not. Which state or province you are in comes from a map in the code: borders by [Natural Earth](https://www.naturalearthdata.com/) (public domain), and between the states of India by [DataMeet](https://projects.datameet.org/maps/states/) ([CC BY 2.5 IN](https://creativecommons.org/licenses/by/2.5/in/)) through [geoBoundaries](https://www.geoboundaries.org/). Without your place, the preview takes the main city of your timezone from the [timezone database](https://www.iana.org/time-zones) (public domain).

Each calendar is fetched once a week and the last copy is kept. The first picture in a country waits up to 2.5 seconds for it. If there is no copy yet and it is late or fails, that day looks like any other. Which drawing goes with which holiday is a short table in `lib/occasions/occasions.ts`.

## Where the Sun, Moon and planets come from

The Moon in Live sky is lit pixel by pixel from real maps of its colour and height, with the phase, tilt and eclipse shadow worked out for your place and hour. Jupiter is a real map too. The other planets are drawings, with their true phase and tilt, except that Saturn's rings never close up and Venus never quite thins to nothing. All of them are far bigger than life so you can tell what they are.

The Sun and Moon share one scale, so they match each other as they do in the sky, and grow and shrink a little with their distance. The planets are drawn bigger still: at that scale even Jupiter would be a dot. The Sun turns once in 27 days with the right tilt, and its spots come and go over weeks, but they are made up, not the spots of the day.

| Map | Source |
|-----|--------|
| Moon colour and height | NASA's Scientific Visualization Studio, from Lunar Reconnaissance Orbiter's camera and laser altimeter ([CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)) |
| Jupiter | NASA/JPL/Space Science Institute, from Cassini (PIA07782) |

The cut-down copies in `lib/designs/moon-map.ts` and `lib/designs/jupiter-map.ts` are made by `pnpm build-sky-maps <folder>`. The links to the originals are at the top of `scripts/build-sky-maps.mts`.

## Where the cat comes from

The cat of Window seat is built in code, hair by hair, by `pnpm build-cats`. It writes one picture for each pose and thing into `public/cats`, with the light from each side kept apart, and the list of them in `lib/designs/cat/coat-list.ts`. Run it again after changing anything in `scripts/cats`; it takes some minutes, or name the ones that changed: `pnpm build-cats greet greet-party`.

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
- [Sharp](https://sharp.pixelplumbing.com) to turn the drawing into a picture
- Biome for linting/formatting

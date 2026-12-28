# lifecal design guide

An iPhone glance should tell you the time, show one change in the sky or year, and reward a second look. Put fine detail where the eye will go, such as the Moon’s sunlit edge or the moving waterline in a number. Leave enough space around it that the change is visible tomorrow. Each wallpaper is a still picture. The website lets people try other moments and install a Shortcut.

## Frame for the lock screen

Use a 1000-unit width and H = 1000 × pixel height / pixel width. Positions below are fractions of H from the top. Sizes, radii, widths and clearances are canvas units. These are design margins for the supplied iOS overlays. Custom clocks, widgets, zoom and notifications can cover more.

| Height | What belongs there |
| --- | --- |
| 0–.08 | Background only under the cutout. |
| .08–.25 | White iOS date and time. No wallpaper type, discs, bolts or meteor heads. Dim texture progressively toward the middle 80% of the width. |
| .25–.335 | Reserve for widgets. Small stars and diffuse cloud may continue through it. Keep the top of important art below .335. |
| .335–.60 | Main sky, a moving disc, a constellation or the upper part of the calendar. Straight up is .335H + 68, so even an overhead Sun or Moon clears the widgets. Bolts, meteors, planets and names stay below .335H too. One projection serves bodies, stars and trails. |
| .60–.70 | Sky meets land. Keep the astronomical horizon at .665. Let a rising or setting disc pass behind land. Draw land to both edges. |
| .70–.86 | Live sky information. In calendar designs allow art to .84, then a gap before the caption. |
| .86–.96 | Keep clear for iOS buttons. Only the single calendar caption may sit here, centred in x = 285–715, baseline .922. |
| .96–1 | Leave clear for the home indicator. |

Keep the complete Sun and Moon at least 24 from the sides except where land covers them. Ease the projected centre and its trail together. Keep planet rings and comet heads 24 inside. Halos, stars and weather can bleed. Keep sky label ink within x = 45–955 and 12 from a ridge, disc or another label. Test the entire glyph box and ring, including its tilt. If pushing one body clear of another puts it outside, try the nearest free inward angle. Reserve the bodies before placing names. Try right, left, below, above and further up, and take the nearest place, letting one faint star weigh as much as one step further away. Keep most of a line between two names, or they read as one. Low sky near sunset can be too bright for white letters, so count a place as taken where the sky, its glow and its haze leave less than 4:1. That is only an estimate made without the clouds. The goal, measured on the finished picture, stays 4.5:1, and names over bright cloud or fog still miss it. Drop a name if no place is free.

## Live sky type and reading order

Use the existing Noto Sans Regular outlines. A size of 36 gives 14.5 pt on a 402 pt screen and 13.5 pt on a 375 pt screen. Use size and position to separate jobs. No extra font file is needed.

| Content | Size | Baseline and alignment |
| --- | --- | --- |
| Conditions and temperature | 40 | .731 centre. Use .722 if a forecast follows. |
| Short forecast, when present | 32 | .745 centre |
| Next Sun change and second key time | 36 | .776 at x = 80 left and 920 right |
| Daylight, twilight or phase | 32 | .799 at the same edges |
| One event, then planet list if applicable | 33 and 32 | .832 and .855 centre. A single line sits at .838. White for the first, the supporting colour for the second. |
| Planet and constellation names | 30 and 28 | Adjacent to their objects from .34 to the local skyline |
| Calendar caption | 36 | .922 centre |

On short frames (H < 1950) allow at least 40 units between paired baselines and 50 between groups. Use .711/.735 for two weather lines, .764/.787 for the columns, .826/.849 for two closing lines and .834 for one. Check descenders against .86H. With no forecast keep the first row at .72 on short frames. With no weather, move the columns and closing group up .018 (.014 on short frames) and leave the remaining space open.

Use textWidth before drawing. Each column gets 395 with a 50-unit centre gutter. Centred lines get 850. Shorten “12h 51m of daylight” to “12h 51m daylight” when tight. “Golden hour 10:00 pm” is 379 at 36. All five planets after “Behind clouds:” with commas and a final “and” take about 846 at 32. Check every generated string for missing glyphs. Keep the text floor at 32 outside the sky. Shorten, then omit an optional fact instead of scaling the whole block down.

Use white for weather and key times, #E0E7EF for supporting lines over cool land and #F6E6DE over warm land. Target 7:1 for the lead fact and at least 4.5:1 for all wallpaper text. Keep relative luminance behind white lead text ≤ .10 and behind those secondary colours ≤ .13. Darken the foreground smoothly from .64, so that it is dark enough by .72 and no edge shows. Never use a black label box. For the simulated white iOS overlay aim for ≥ 4.5:1 behind the date and ≥ 3:1 behind the large clock, measured on the actual background. Check the brightest 1% of pixels within the glyphs. Treat single specks against numerals as collisions too.

### Choose what earns a line

1. Conditions, then one forecast change if known. Write “Snow, 25°” with no F or C, as the iPhone does. People in the United States get Fahrenheit and everyone else Celsius. Omit missing weather.
2. Lead with the next sunrise or sunset, or a polar state. Through daylight use solar noon, golden hour, daylight duration or darkness. From evening golden hour to sunrise pair the Sun with Moon rise or set and phase. Use “New moon” or “Full moon” when the rounded value is 0% or 100%. Avoid repeating a phase in the event row.
3. Give one local event the first closing line. Prefer an eclipse that can be seen from there, then a shower at its peak, the name of a festival, a close pairing, then a seasonal change, then a future peak. A daylight trend can fill an otherwise empty daytime row. Keep day copy about the Sun and daylight. Keep Moon facts and planet lists for evening through dawn.
4. Reserve the last line at night for “Look for Venus and Jupiter” or “Behind clouds: Venus and Jupiter” under cloud. This covers the observing period. The list may name a planet that rises later. In the sky, label only bodies that are drawn. Omit the line when the list is empty. Keep a rare event if it competes with a second event.

Use local times, a space before am or pm, sentence case and no final period. Do not use “today”, “tonight” or a days-left count on Live sky. Avoid unsupported punctuation and raw catalogue names with missing characters.

## Light and detail

Retain the altitude-based morning and evening interpolation. Use these anchors in the shared sky gradient at .08, .42 and .66. Leave the top darker than the middle.

| Light | High | Middle | Horizon | Near land |
| --- | --- | --- | --- | --- |
| Night | #070A1D | #121A3F | #26305F | #080B1C |
| Dawn | #1C2350 | #6A4D8C | #F3A78C | #2A2150 |
| Morning | #2B5A92 | #7FABC9 | #FBDCAE | #1C3659 |
| High Sun | #1F6FB0 | #5FA8D8 | #D3ECF1 | #143C58 |
| Late light | #3B4C85 | #CF8270 | #FFC772 | #352C4C |
| Sunset | #2B2657 | #A13F63 | #FF8D50 | #221B40 |
| Dusk | #10122F | #33285F | #A0466A | #0C0F28 |

- Give the Sun and Moon equal scale, about 120 diameter with the existing distance variation. Preserve solar grain, spots and edge darkening. Preserve lunar terrain, earthlight, phase and orientation. Keep shadow geometry exact during eclipses. Darken the occulting disc toward #15182D as coverage approaches total. Save the full corona for totality.
- Keep enlarged planets at radii 8–17 plus Saturn’s rings. Make the brightest planet’s halo weaker than the Moon’s. Keep the real coloured stars at radii 1.1–5.4. Use just 2 or 3 named figures. Prefer planets over figure names. Use a 1.5–1.8 stroke at .22–.30 alpha for links. Protect text with 8 units of extra space from nearby links, dots, streaks and rain. Preserve the star field by choosing clear label positions first.
- In clear skies keep the trail at width 3, pitch 15. Use the land’s dark colour when the sky at the top of the trail is a pale blue, and white in warm light and at night. Break the path whenever it dips out of view. Limit meteors to 3 strong streaks per shower, 80–170 long and 4.4 wide at the head, with a shared radiant and fading tails. Keep them off figure lines, names and the clock.
- Put clouds behind the bodies. Keep their perspective and the warm edge facing the light. Desaturate toward grey by up to 58% at full cover, then mix toward #1C2433 by up to 20% in rain and 34% in storms. Cap the combined foreground weather wash over celestial bodies at .25. Let the cloud background carry the stronger effect. Avoid bright white behind a daylight crescent.
- Use 18–48 unit rain strokes that fade in from their upper end, with one wind direction. Rain and snow go round names, the Sun, the Moon and planets. Reduce their alpha by 75% behind the clock. Keep quiet soft snow at radii 2.6–6.8, no more than 220 flakes before clipping. Finish both above .70. Use one bolt starting below .34, with 1–3 thinner branches and one diffuse flash. Fog lies low over the land.
- In Long day keep the mountains as cut silhouettes, with the 12 month shapes. Only filled ridges break the skyline. Never draw future ridges as outlines. Live sky is about the place, so its land follows the rules below.

## Landscapes in Live sky

Measurements decide the land, never the name of a place. Heights give its shape: coast, plains, hills, mountains or desert. Rain and warmth give what grows on it: bare ground, dry grass, savanna, fields, forest or tundra, and ice where it never thaws. Any shape can meet any climate. A town stands near a big city, palms where it is warm all year, snow on high peaks. If the lookup fails, the land is the ordinary hills in this same style, so a failure never looks like one.

### One picture, one light

The Moon, the Sun and the clouds are worked out dot by dot from where the light really is. So is the land. This is the rule that everything else here follows from.

- Every slope, wall and crown takes its light from the real height and side of the Sun, and at night from the Moon at its real phase. East sides light up in the morning and west sides in the evening. A new Moon leaves only shapes and lamps.
- Shade takes its colour from the light table above, a sixth of the way from “far” to “near”, and turns nearly grey under a high Sun. Never shade with black or brown.
- Distance is air. Everything fades toward the colour of the sky just above the horizon, more the farther it is, and warmer near a low Sun. A thing at our feet keeps about 95% of its own colour, a thing in the far distance about 25%.
- Haze pales the lower sky and takes the far row away. Fog is thickest low down, so roofs and peaks float clear of it. Both lie behind the Sun, Moon and planets.
- Do not draw land as flat shapes. Beside a mapped Moon they look like another picture.

### The view from the roof

Compose every scene as seen from just above the trees near us: one dark, broken edge close by, a middle distance where something catches the light, and a long pale distance. One line leads across it and goes out of sight behind something.

- The strip runs from .59 to .724 of the height. The flat horizon is at .665. Heights below are units above it on a tall screen, and shrink with the height of a short one.
- Keep the sky low at x 85–185 and 830–935 on level land. The Sun and Moon come up and go down there.
- Shade the land smoothly to the “near” colour between .668 and .722, before the shade for the words goes over it. Nothing important belongs below .69.
- Never let the top of the strip cut a peak. Draw the whole view lower instead, all in one measure, with 24 units free above the highest point.
- Half of the places are mirrored, everything in them together, and the small folds, trees and roofs follow the place. A whole city, or one degree of latitude and longitude, shares one look, so that a trip across town changes nothing.

| Land | Shapes | What catches the light |
| --- | --- | --- |
| Cities on flat land | Two high blocks at x 244–420, a lower group at 688–828, the far city gathering near 550. Flats, offices, or old houses with a spire and a dome, by part of the world | End walls, and the glass of a few rooms at sunset |
| The largest of them | The same, with a low town seen between the piers of a raised railway | End walls, and the train |
| Plains | A level horizon, strips of crops that open like a fan, one spreading tree 65 high at x 305, a dark hedge coming in from the other side | A band of pale stubble |
| Hills | A wooded shoulder 102 high at x 235, a nearer spur falling the other way, a pale hill in the gap | A meadow on the shoulder |
| Mountains | One uneven massif, a low pass, a farther range through it, firs close to us | Snow, and the edges of the ridges |
| Desert | One dune 92 high at x 345 whose edge winds down toward us, a low swell far off | The edge of the dune |
| Coast | A ruler-level sea, a headland 49 high on one side, a beach that hooks in from the other with rocks or two palms | A broken path below the Sun or Moon, which stops at land |
| Ice | Long low drifts and a few far peaks, no trees | The tops of the drifts |

### What grows there

The colours are in `lib/designs/land/growth.ts`. Woods and fields share one set, the others have their own.

| Cover | Ground | Trees |
| --- | --- | --- |
| Bare | Warm rock and dust, cut by gullies. Level and dry is sand | None. Palms by the sea only near a town |
| Dry grass | Straw, a little green in the folds | A few in the open where winters are mild, none on mountains |
| Savanna | Gold and olive | Single broad trees and small clumps |
| Fields | Crops, meadows and woods | Woods that also frame the view |
| Forest | On flat land tree tops to the horizon and one river that winds toward us | Broad, or firs where winters freeze |
| Tundra | Moss green and brown. On flat land ponds that give back the sky | None |

Only woods and fields put dark trees along the near edge. On open land nothing stands close to us, because nothing would.

### People

- A town in hills, mountains, desert or by the sea is a small ribbon, lower than the land around it. Towers never stand above peaks. In the desert it lies in the gap beside the dune. By the sea a wall along the water carries every house.
- Lit windows follow the hour: about 4 in 10 at half past seven in the evening, 1 in 20 at three in the morning. A dark wet or foggy day has a few.
- The railway belongs to cities that reach 24 km out or more, except old ones. The train has four cars, stands clear of the flats, is not there every hour, and stops for the night. It is a drawing, not a timetable.
- No famous buildings. They compete with the Sun, promise a view that may be wrong, and make ordinary places second best.

- A single tree needs a dark footprint and roots, or it floats. Its shadow fades with the air, as the tree does.

### Speed

One dot for each pixel of the phone, and only from the top of the land down. The server packs the pictures inside the drawing with zlib. Keep loops over dots free of new arrays, take noise from the table, look at waves every third dot, and give no colour to slopes that others hide.

The land costs time and bytes. On the same 11 scenes and machine, Live sky with cut silhouettes took 144 ms and 712 KB for each picture, and with this land it takes 185 ms and 869 KB. Do not let it grow from there. Measure the two versions in turns, because runs at different times on a busy machine differ by more than the change.

## Festivals and occasions in Live sky

On a few days a year the people in the view put something out, and it is seen from the same roof at the same distance as always. Nothing is laid over the picture. Look for it on the second glance: about 18 days a year in India and Singapore, 3 to 11 elsewhere, and nothing on all the others.

| Occasion | What is out | When |
| --- | --- | --- |
| Diwali, Tihar, Deepavali | Two or three short rows of clay lamps on roof edges and a balcony, some on each of a few small roofs, a row on a sea wall, under a lone tree or on the sand | After dark. About a third of the rows the evening before, few left after 2 am |
| Christmas | One tree with 11 to 18 small lights, one in five a muted red. It is a fir, a palm or the big tree that stands there, or a small fir set up in a town | After dark on the eve and the day |
| Holi | One small bonfire on open ground, or in a gap between the trees of a street, away from the lamps. The day itself has only its name | Dusk to midnight on the evening before, embers until 3. Only when the date is sure |
| Eid | Bulbs on a strand in shallow curves, between poles over a street, between two roofs or in the big tree | After dark on the eve and the day, and on each day that people may keep |
| Lunar New Year, Tet | The same strand with five red paper lanterns | After dark, eve and two evenings |
| Independence Day of India | Three paper kites, 17, 12.5 and 10 across, that lean with one wind. The nearest has a string that fades out | By day, elsewhere each hour |
| New Year | One gold firework, 17 to 29 in radius, partly behind the land, and one dim echo. Only the name in Japan and China | 23:50 to 1 am |

- One idea for each occasion and one occasion at a time. The day itself comes before the evening before another.
- Everything stands between .55 and .695 of the height, on something real: a ledge, a pole, a tree. A lone tree, a field or a beach will do for lamps and lights. Bare hills, desert, ice and open sea stay dark, and only the name is there. Fireworks need a town in sight.
- It comes last. Names, discs and lines have their places already. A light may stand anywhere before solid land, but between leaves and above roofs it is in the sky. There its heart keeps 12 from names and discs and 3 from stars, lines and the dotted trails, and its glow never reaches a name or a disc. If there is no room it moves, gets smaller, or is left out. The skyline that places planets and names does not count it.
- Lamps glow wider in haze. In fog the heart of a light fades and its glow stays, but a far town that has gone in the haze has no strand. Rain leaves only the lamps under a balcony. No kites and no fireworks in rain, snow, storm or fog, and no bonfire in rain.
- Lamps are #FFC36B like windows, so their rows go on dark edges, never over glass. Bulbs are paler, #FFEDD2.
- No symbols of a faith or a country, no flags or their colours, no greeting. The Moon in the picture is already the real one.
- The words are the plain name used there, in the row for events, on the day only. It gives way to an eclipse and to a shower at its peak.

### Dates and places

`lib/occasions/occasions.ts` is one table: name, date rule, custom, places. To add an occasion, add a row.

- Dates come from rules, never from a list of years. Diwali and Holi are lunar days, judged for all of India at the hour the custom looks at. The Chinese year follows the solstice and the new moons, on Beijing or Hanoi time.
- Months of the Islamic year begin when the crescent is seen at sunset, and the rules only estimate when that will be: from the place itself in South Asia, from Mecca in most Arab countries, and in South East Asia from heights and distances around the agreed 3 and 6.4 degrees.
- No calculation can say that a crescent was seen. Parts of a country, and people within it, go by Mecca or by their own sighting. So a feast is only named where the rule of the country and that of Mecca are both sure of one date. Otherwise every possible day gets its lights and none gets a name. Almanacs are divided about Diwali and Holi in some years, and those are handled the same way.
- The timezone names the country, and the coordinates must fit it: within 52 degrees of its clock and 27 of the latitude of its main city. Lists say where a custom is public, so a place on none of them gets nothing.
- Left out: Easter, Halloween, Republic Day and national fireworks, which cannot be seen from a roof or need a list of their own, and clouds of Holi powder, which read as smoke.

## Four calendars

- Countdown keeps the very tall custom digits, two wave surfaces and 12 hues. Put the empty number half way in contrast between the background and the liquid. That gives 2.3–3:1 on each side. Asking for 3:1 against the background in every month would leave June with only 1.6:1 between full and empty, and the level would vanish. Test 3, 2 and 1 digits and the final zero.
- Long day keeps the year as one solar arc and one additional solid ridge per month. Distinguish past and future on the arc with opacities around .75 and .36 in white, or .60 and .34 in the land’s dark colour when the sky is pale. A radius 5 point marks the first of each month. Shade the Sun from its middle to its edge, without markings.
- Moonlight keeps the 236 radius Moon, 365 or 366 rays and amber day hand. The face is the same mapped Moon as in Live sky, drawn 128 dots from middle to edge, which is as fine as the map goes. Faint earthlight and a 1.5 rim at .28 locate the new Moon. Preserve the direction of the illuminated side in both hemispheres.
- Dots keeps its 15 columns, rounded pixel positions and #FF6B35 current day on #1C1C1E. Keep the partial last row. Pair days left with an explicit elapsed percentage. Use the calendar caption zone across all four designs.

## Website

Show an iPhone wallpaper before asking someone to install it. Make the purpose and schedule clear before the first tap. Let the artwork supply the changing colour.

- Use Geist Sans. Set heading at 52/56 px desktop, 34/38 phone, 30/34 at 320. Use weight 600 and −.03em. Set body at 18/27 and 16/24 respectively, controls 16/22 medium, setup title 22/28, step headings 17/24, captions 14/20 and compact picker labels 13/18. Use tabular figures for preview dates and times. Reserve Geist Mono for the manual URL.
- Use canvas #08080A, sheet #121318, fields #1B1D24, text #F7F7FA, supporting copy #BBC0CB, quiet copy #9CA3B2, control borders #777F90, decorative lines #2A2C35. Keep #FF6B35 for the lifecal dot, selected position and keyboard focus. Keep a white primary button with #101116 text. Target ≥ 4.5:1 on normal text and ≥ 3:1 on large text, functional outlines and icons.
- Work in 4 px steps. At 900 px and up use a centred 1000 px maximum with 32 px gutters, 72 px column gap, phone 312 px across on the right. At 760–899 use 24 px gutters, 32 px gap, phone 250 px. Align the phone with the title. Use a 56 px header, 24 px before the title, 12 px before the summary, 24 between tasks and 8 within a control.
- Below 760 px use one column and 16 px gutters. Keep a short heading, one description, a visible “Set up wallpaper” action, the phone and the five choices close together. Use a phone 176 px wide, or 156 below 390 px, beside five 60 px picker rows with a separate full-width preview option for reading the details. At 320 px, put a 164 px phone above a single row of five thumbnails. Show the selected name and description. Keep the five native radios. At narrow widths use five thumbnails with a single visible selected name and accessible names for all. Give the selected thumbnail a 2 px white outline, 3 px offset and a check mark. Focus gets a distinct 2 px orange ring.
- Keep the date, time with am or pm, and reset next to the preview controls. Label the section “Preview”. Put the check mark on the thumbnail, never beside a name. Offer the date for all five, time for Live sky. Let users see the picture while adjusting. On small screens use a compact preview and controls together, with the full-size view one tap away. State that changes here only affect the preview. Explain approximate location and missing weather when relevant.
- Use buttons ≥ 48 px high, targets ≥ 44 × 44 including close, copy, summaries and range hit areas. Use 10 px control radii and 16 px on the setup sheet. Set the sheet to at most 560 px wide and 92dvh tall with safe-area padding, a persistent header and one scroll region. Make prerequisites visible before the download. Retain every tested setup step, check, troubleshooting answer, data disclosure and manual path. Highlight literal iOS actions in medium weight. Keep the alternative for older versions easy to find.
- Use a labelled modal dialog. Move focus into it, contain Tab, allow Escape and return focus. Name the preview for screen readers, keep simulated chrome decorative and announce copy success or failure. At 200% text and 320 CSS px let labels and instructions wrap. Keep the footer stacked with 12 px gap on phones.

## Decided by the owner

These are settled. Do not reopen them in a review.

- The Sun and Moon share one scale at about 12% of the width, both in real detail. Planets are larger than life so that they can be seen.
- Weather may dim the Sun, Moon, planets and stars, but never hides them. Falling snow stays quiet.
- Live sky never says “today”, “tonight” or how many days are left. Under cloud its planet line reads “Behind clouds: …”.
- By day its words are about the day. Moon facts and planets appear from golden hour to sunrise.
- The five designs stay. Dots is the original and must stay recognisable to people who already use it.

## Verification

Compare native-size PNG crops and phone-width views with date, clock, widgets and controls. Include 750 × 1334, 1206 × 2622 and 1320 × 2868. Check January, June and December, eclipse, polar night, high Sun, horizon conjunction, cloud, storm, fog, both snow frames and a missing forecast. Check picker, setup, keyboard and return from setup at 320, 402, 820 and 1440 CSS px. Compare median render time and bytes on the same scenes and machine. Aim near 15 ms SVG and 150–300 ms PNG, and investigate a median size or time increase over 10%. Prefer reusing paths, gradients and existing texture maps to additional full-frame filters.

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

Keep the complete Sun and Moon at least 24 from the sides except where land covers them. Ease the projected centre and its trail together. Keep planet rings and comet heads 24 inside. Halos, stars and weather can bleed. Keep sky label ink within x = 45–955 and 12 from a ridge, disc or another label. Test the entire glyph box and ring, including its tilt. If pushing one body clear of another puts it outside, try the nearest free inward angle. Reserve the bodies before placing names. Try right, left, below, above and further up, and take the nearest place, letting one faint star weigh as much as one step further away. Keep most of a line between two names, or they read as one. Drop a name if no place is free.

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
3. Give one local event the first closing line. Prefer an eclipse in progress, then an event at its peak or close pairing, then a seasonal change, then a future peak. A daylight trend can fill an otherwise empty daytime row. Keep day copy about the Sun and daylight. Keep Moon facts and planet lists for evening through dawn.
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
- Use 18–48 unit rain strokes that fade in from their upper end, with one wind direction. Rain and snow go round names, the Sun, the Moon and planets. Reduce their alpha by 75% behind the clock. Keep quiet soft snow at radii 2.6–6.8, no more than 220 flakes before clipping. Finish both above .70. Use one bolt starting below .34, with 1–3 thinner branches and one diffuse flash. Put fog in the valleys between layers, strongest near .66, gone at .72.
- Keep the mountains as cut silhouettes. Use the 12 month shapes in Long day. Only filled ridges break the skyline. Live sky is not about the year, so it always has all twelve. Never draw future ridges as outlines.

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

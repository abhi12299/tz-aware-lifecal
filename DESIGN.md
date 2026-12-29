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

Measurements decide the land, never the name of a place. A landmark is the one thing that belongs to a place alone, and it changes nothing about the land it stands in. Heights give its shape: coast, plains, hills, mountains or desert. Rain and warmth give what grows on it: bare ground, dry grass, savanna, fields, forest or tundra, and ice where it never thaws. Any shape can meet any climate. A town stands near a big city, palms where it is warm all year, snow on high peaks. If the lookup fails, the land is the ordinary hills in this same style, so a failure never looks like one.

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

- A single tree needs a dark footprint and roots, or it floats. Its shadow fades with the air, as the tree does.

### Landmarks

A place with a landmark is the same calm picture with one thing in it that people there know. A place without one is not second best: it looks exactly as it would if there were no landmarks at all.

- One for each picture. Where a city has two, they take turns by day.
- Draw a thing by what makes it known, in its true proportions, with no more detail than the houses beside it have. If it could be any tower or dome, leave it out.
- Taller things are drawn taller, but by the logarithm of their height: 60 units for a gate, 138 for the highest tower. A wide one stays within 216 units unless its drawing asks for more. A mountain reaches 112 at most, or 136 if it has to rise out of a range, and gets smaller and paler with distance.
- It stands where it belongs: in the gap between the blocks, at the end of the town by the sea, out in the water, on the crest of a hill, in the sand, or behind all the land. Blocks, trees and the railway make room and keep lower beside it. Where nothing high is built around it in life, as at the Taj Mahal, the whole town stays below its shoulders. A mountain that stands alone has flat land before it. One that belongs to a range keeps its neighbours, and only a pass opens in front of it.
- Never mirror one. The land flips, the statue's arm and the tower's lean do not.
- It takes its light from the Sun or Moon like every wall. At night it is lit about as much as in life, by lamps that stand on the ground, and a quarter of that from 1 to 6. What has no lights is a dark shape. Never let one shine brighter than the Moon.
- The Sun and Moon may set behind it. Planets step to its side, and the trail, star lines and meteors stop 8 units short of it, or they look like part of it.
- Treat the sacred places of every faith alike: the same light, the same detail, no signs or writing. Leave out sites that are contested, or that the people they belong to do not want shown.

### Speed

One dot for each pixel of the phone, and only from the top of the land down. The server packs the pictures inside the drawing with zlib. Keep loops over dots free of new arrays, take noise from the table, look at waves every third dot, and give no colour to slopes that others hide.

The land costs time and bytes. On the same 11 scenes and machine, Live sky with cut silhouettes took 144 ms and 712 KB for each picture, and with this land it takes 185 ms and 869 KB. A landmark adds about 15 ms and 10 KB, and nothing where there is none. Do not let it grow from there. Measure the two versions in turns, because runs at different times on a busy machine differ by more than the change.

## Festivals and occasions in Live sky

On a few days a year people put something out, and it is seen from the same roof as always. The main thing is in a place close to us, with an echo of it in the town or in the sky. Each holiday has its own place, light and mood. All other days look as they always did.

| Festival | What is out | When |
| --- | --- | --- |
| Diwali, Deepavali, Tihar | Clay lamps, a marigold garland and a rangoli on our own terrace wall. After dark up to 17 sky lanterns, three small fireworks and short rows of lamps in town | From noon the day before until 5 am after the main evening. Half the lamps and six lanterns the evening before. When anything falls two lamps burn under clay covers and nothing flies |
| Christmas | On the roof next door a fir of 2.9 metres with tinsel, baubles and about 60 small lamps, presents at its foot, a wreath on the closed door and a garland along the wall. In snow the roof is white and a small snowman stands there. Up to four rows of warm bulbs in town, or one lit fir in a wood | All day, from noon of the day before until noon of the day after. Lights after dark. No presents in rain |
| New Year | On the roof next door coloured bulbs and paper flags on a string, small bulbs along every edge and in bows below the kerb. The door is open and there is light inside. Rows of bulbs on up to seven other roofs, and more windows lit than usual. Four fireworks, but ten from 23:50 to 1 am as the year begins, four until 2 am and none until the next evening. By day the flags, a paper chain and seven balloons. When anything falls all paper is taken in, and the bulbs are lit all day | From 21:00 on 31 December to the end of 1 January |
| Holi | Plates of powder and a water gun on the terrace wall, and bursts of powder over the land. The evening before, a bonfire on open ground | Powder by day in dry weather: full from 8 am until three and a half hours before sunset, then fewer and paler clouds, and none once the Sun is down. Plates from 3 am to midnight, under glass covers when anything falls. By the sea the yard of the fire ends in a shore, on the side of the beach. The wood from noon, the fire from dusk to midnight, embers until 3, no fire when anything falls: then the wood waits unlit under a sheet with a lamp |
| Chinese, Lunar and Vietnamese New Year | On the porch next door three red silk lanterns, a string of firecrackers and a mandarin tree, in Vietnam a branch of peach or apricot blossom. After dark they light the wall, and there are four fireworks in red and gold, six as the year begins, two on the evening after | From noon the day before until noon two days after |
| Independence Day of India | Up to four large paper kites, the nearest on a pink thread from a reel on the roof next door, and spare kites at the wall. At night small warm lights on the roof and the kites asleep | All day. Kites fly from soon after sunrise until just after sunset |
| Makar Sankranti | Up to 13 kites from many roofs. After dark up to seven paper lanterns on the nearest line, and up to two smaller rows farther off | Kites by day, lanterns until 23:00 |
| Halloween | On a terrace wall three carved pumpkins with candles, a string of bulbs with a paper ghost and three paper bats, and a bowl of sweets. Up to 14 bats over the roofs from sunset. When anything falls no candles, paper or sweets, and in snow white caps on wall and pumpkins | 31 October by day and after dark, and the night after it until dawn |
| Raksha Bandhan | A brass plate with three rakhis, sweets, rice and red powder on our terrace wall, with a marigold and one clay lamp. In rain or snow it is under a glass cover | All day. The lamp burns from dusk to midnight |
| Janmashtami | High over a narrow lane a painted clay pot with a coconut hangs on a rope between two houses, with marigolds, mango leaves and three strips of paper. After dark bulbs light both walls. No paper when anything falls | All day and until noon of the day after. Bulbs from just before sunset until 1 am |
| Chuseok | In a corner of a Korean yard a table with half-moon rice cakes, two blue-and-red silk lanterns and a persimmon tree | From noon of the day before to the end of the day. The lanterns glow from shortly before sunset. The table is taken in when anything falls |
| Mid-Autumn Festival | A paper rabbit on wheels, moon cakes, tea and a pomelo on our balcony table, with two lanterns on a rod, one of them a carp in Vietnam. A parasol in the rain. In Taiwan a clay stove with food on its grate, in the rain under a parasol, or under a low awning at the wall where the sky has no room for one | All day, and in the night until noon. In Taiwan the stove is laid until 15:00, lit until midnight, and holds only ash until noon |
| Children's Day in Japan | On a pole at the house next door a wheel of arrows, a streamer in five colours and a black, a red and a blue carp. After dark a lamp on the kerb and the open door light them | All day and night. When anything falls, three smaller carp hang dry under the eave beside the door in the light of a lamp, and only the wheel is on the pole |
| Children's Day elsewhere | On our own terrace wall three pinwheels in painted pots, three balloons tied to the post, chalk drawings, and a paper plane by day | All day and night. When anything falls only the pinwheels, in fog no balloons and no plane |
| Songkran, Thingyan | On a tiled counter on our terrace a silver bowl with petals, a water gun that leans on a full bucket, and two arcs of water from a pipe. Coloured bulbs after dark | On the days in the calendar. Water is thrown from 8:00 to 23:00 in dry weather |
| Dragon Boat Festival | A toy dragon boat on the terrace wall, dumplings in a steamer, herbs and pouches on the post, and a race where there is sea | All day. The toy boat is lit after dark. The race is by day, not in thunder, fog or snow |
| Nauryz | Two felt yurts on a green rise, a swing, a pot over a fire and a laid table. After dark open doors, bulbs and firelight | All day and night. No pot and table in rain or snow, nor from 1:00 to 6:30 |
| Midsummer in Sweden | On a green hill next to us, by a red wooden house, a pole of up to 12.8 metres with leaves and flowers. People dance around it, and a table is laid. Lamps are lit while the Sun is low | On the eve and the day, dancers from noon to 1 am in dry weather. The torches are out when anything falls |
| Midsummer in Finland and the Baltic countries | A great fire on a rock in the water, with a pier, a cabin and people on our shore. Where there is no water, a smaller one on a meadow | The wood stands ready by day on the eve. The fire burns in dry weather from about 9 pm until 3 am, with embers until 6. Ashes on the day after |

- In the moving preview the Sun and Moon first glide to their places. What people put out appears once they stand still, so that neither passes behind it.
- One festival at a time. If two meet, the country's own one comes before one that is kept worldwide (marked in the table of drawings: New Year, Christmas, Halloween), also on the evening before it. Among its own a day off comes before a day that is only listed, then the day itself before the evening before another, then the one that is at home in that part of the country. If the first one has nothing to show at that hour or in that weather, the next one may. The words always name the country's own festival of that day, even where it has no drawing and another one has the picture.
- Everything stands on something real: the roof next door, a wall, a table, a pole, a tree. Only what flies needs nothing: balloons, kites, sky lanterns, bats and fireworks. Fireworks and balloons can be over any land, because we stand on a house ourselves and somebody lives there. Without a town in sight there are four fireworks at most. Ice and open sea stay as they are, and only the name is there.
- Nothing stands in front of a landmark. A place close to us takes the other side. If a low Sun and a low Moon are on both sides, the Sun stays free. Lightning comes down beside such a place, never on it. Powder fades out before it. The string of a kite ends well clear of its top, or it would look tied to it. Fireworks go up well above it, or beside it if it is slimmer than they are. A mountain is land like the rest.
- Fireworks go no higher than .53 of the height, and .475 while there are ten. They may cover small stars without a name, never a line, a name or a disc. Behind trees and roofs their lowest trails may sink, but over water and fields they stay whole above the horizon.
- It comes last. Names, discs and lines have their places already. A light may stand anywhere before solid land, but between leaves and above roofs it is in the sky. There its heart keeps 12 from names and discs and 3 from stars, lines and the dotted trails, and its glow never reaches a name or a disc. If there is no room it moves, gets smaller, or is left out. The skyline that places planets and names does not count it.
- Lamps glow wider in haze. In fog the heart of a light fades and its glow stays, but a far town that has gone in the haze has no lights. Paper and open flames never stay out when anything falls, snow included (`evening.isFalling`): they are taken in, put out or under a cover. No kites, balloons, sky lanterns, bats or fireworks in rain, snow, storm or fog.
- Lamps are #FFC36B like windows, so their rows go on dark edges, never over glass. Strings have six bulbs in turn: #FFEDD2, #EF6A55, #FFD27A, #86D694, #FFEDD2, #7FB4F0. Flags and garlands are matt paper, mixed toward the air.
- No symbols of a faith or a country and no greeting. The words are the plain name, in the row for events, on the day only. It gives way to an eclipse and to a shower at its peak.

### The roof next door

The main thing of a holiday is close to us, on the flat roof of the next house, because a thing of its real size is only seen on a phone if it is near. `lib/designs/land/roof.ts` draws the roof and `lib/designs/occasion/sizes.ts` has the sizes in metres.

- One main thing, at least 110 pixels high or wide on 1206. Lights have a heart of 5 pixels or more. If a thing is too small to see, bring it nearer and never make it bigger.
- The edge of the roof is 16 metres off and 1.63 below our eyes, and a metre there has 54 units. That is the measure for all that stands on it. The door is 2 metres high, so that everybody can compare.
- Contrast comes from what is behind. The wall of the room for the stairs is plain and pale, so a dark thing stands before it by day. After dark the lights of the thing itself fall on that wall, the floor and the kerb. By day there is a shadow on the wall and a bright side toward the Sun, and never an outline or a glow.
- The walls of the house below can just be seen, so that the roof is no floating slab. They sink into the shade between .712 and .75, later than the land. After dark light falls on them, on the floor and on the kerb, always with clear edges.
- It is in the lower right, or as in a mirror in the lower left if a landmark, a palm, or the Sun or Moon coming up or going down is on the right.
- It is only there on the days it is used. We stand on a house ourselves, so it can be anywhere on land, but not at sea and not on ice.
- It stays above the words. If a long line of them reaches below it on a short screen, it is a little higher, and what hangs from its edge begins with a whole bow after them.
- A string hangs between two poles on the kerb. The second one stands where it is clear of planets, names, the Sun and the Moon. Without room for it the string ends at the wall.
- To test a picture, make it 402 pixels wide and show it to somebody who does not know the day. They should name the thing within three seconds.

### Other near places

Not every holiday is on the roof: the thing, its light, the place and the mood should make each one look like itself. A thing always has its real size, so a place is chosen by how far off the thing has to be. To make something larger or smaller in the picture, move it nearer or farther, and never change its size.

| Place, in `lib/designs/land/` | How far off | Who uses it |
| --- | --- | --- |
| `balcony.ts`, a round table on our balcony | 2.7 metres | Mid-Autumn |
| `parapet.ts`, our own terrace wall that runs away from us | 1.5 to 4.5 metres | Diwali, Raksha Bandhan, Children's Day outside Japan |
| `ledge.ts`, the top of a terrace wall with a post at its end | 4 metres, 200 units a metre | Holi, Halloween, Dragon Boat |
| `counter.ts`, a tiled counter on our terrace | 4 metres | Songkran |
| `lane.ts`, a rope between two houses | 4.7 metres, 185 units a metre | Janmashtami |
| `court.ts`, the corner of a yard with a tree behind its wall | 4.6 to 6 metres | Chuseok |
| `porch.ts`, the porch of the house next door | 8 metres, 108 units a metre | Lunar New Year |
| `roof.ts`, the flat roof next door | 16 metres, 54 units a metre | New Year, Christmas, kites, Children's Day in Japan |
| `meadow.ts` and `knoll.ts`, green rises | about 70 metres | Nauryz, Midsummer |
| `yard.ts`, open ground in the town | about 100 metres | the fire of Holi |
| `lakeside.ts`, a rock in the open water and our shore | as the water has it | the fire of Midsummer |

- Each is a `NearPlace` that says how it is drawn, how large a metre is there and which part of the view it fills. A holiday names the one it needs, and has a file in `lib/designs/occasion/` and one line in the list in `index.ts` there.
- Walls close to us go into the shade beside long weather words (`shadeAt` in `near.ts`), and what hangs or stands there keeps clear of them.
- What rises far above the horizon is put up only after planets and names have their places. A near place asks for that with `heights`: it takes the free side, or stands lower if both have something.
- If a holiday has nothing to show at an hour or in a weather, it says so with `isShown`. Then its place is not there either, and another festival of the same day may have the picture.
- Things close to us look pasted on if their colours are stronger than the rest of the picture. Everything matt goes through `paint()`, with a bright and a shaded side and no dark outline, and what it stands on goes on into the shade below.

- Gradients for things on a near place are made with `scene.nearby`. On the left the place is a mirror image, and with `scene.evening` the Sun would be on the wrong side of them.
- A holiday may take at most half as long again as the same picture without it, on the built site and with the PNG. An opacity on a group, a mask or a clip path makes the renderer paint a sheet as large as the whole picture, however small the thing is: about 2 ms for an opacity and 24 for a mask. Mix the shade into the colours instead, and draw each thing once, over the shade. Light that has to fade out beside long words is drawn in thin strips (`fadeIn` in `shade.ts`).
- The drawings are in `festive.ts`, and the page loads that file only when a holiday is within two days of the day it shows. Import it nowhere else in the page.
- Small people are only at Midsummer and in the racing boats. None in the rain, but for the crews.

### Rules of single holidays

- **Christmas.** The fir, the garland and the wreath are drawn dot by dot in `fir.ts`, and each shape is kept for its size. Change sizes in metres in `SIZE`, never the picture. The tree gets smaller where a name, a planet, the Sun or the Moon is above the wall. Lights in town are warm white only, and never right behind the tree.
- **Halloween.** Its wall is drawn again in `over`, because the shade behind the words makes it dull. Its light must fade out above the words. Pumpkins end about at the horizon; `fitted` keeps them clear of what is low in the sky. Bats in flight stay nearly black, because paler ones are lost in the night sky.
- **Diwali.** Our own terrace wall is .17 below our eyes. Nothing on it is taller than that, or it would stand before the sky. The gaps between the lamps grow with distance, or the far ones hide each other. Sky lanterns are 1 metre high and 11 to 120 metres off, and get their places before the fireworks do.
- **Holi.** Powder is one coarse picture in which colours add up, with sharp grains on top. Every burst starts from a street, a field, a roof or our own wall, never from water. The plot of the fire (`yard.ts`) lies over the shade behind the words, so it ends above the next line of words. That line is higher on short screens and without weather. No masks or see-through groups there: one mask cost 25 ms.
- **Lunar New Year.** If neither side is free the house stands lower; never make the lanterns smaller. `lantern.ts` draws any lantern from its size, shape and colours.
- **Kites.** The wind blows away from the roof next door, so all kites lean one way and all lines run back toward it. A line ends on a roof that no other line uses, or fades out before the land. Kites keep off the dotted way of the Sun, but a thin line may cross it. No kite on Independence Day has green, or orange with white, because that would be the flag. Lanterns always hang in a row on a line that can be seen, so that nobody takes them for stars or for the sky lanterns of Diwali.
- **Raksha Bandhan.** It is small on purpose, so never move the plate nearer to show more of it. It ends about 19 units below the horizon, clear of a low Sun behind the trees. Nothing on it is drawn smaller than two dots. One lamp only, because a row would be Diwali.
- **Janmashtami.** The pot is 42 centimetres wide and the windows are 1.2 metres high, so make it larger only by bringing the lane closer. It hangs before plain wall, never before a window. The rope always ends at a pier on each roof wall. Each wall is lit in its own colour, in a small pool around the pot, and is nearly night at its edges. The shadow of the pot is one faint soft drop that begins behind it. Apart from it, it looks like a stain, and with the coconut in it, or dark, like a person.
- **Chuseok.** `STANDS` in `court.ts` lists how the yard can stand, the best way first. The tree in `land/persimmon.ts` is the same in every picture, because the yard works out from its leaves how much sky it needs. Change its shape only there, and never leave out single leaves. There are two trees: the full one, and a smaller one that leans away from the Moon in the evening, with its trunk on the ground beside the wall. From sunset on the yard stays on one side (`steady`). Each more way to stand is one more jump from hour to hour.
- **Mid-Autumn.** The rabbit is a lantern and not a toy: the same folds, wire and trims as the round ones, and a dot of paint for an eye. The full Moon is the real one, so never draw another. The rod with the lanterns and the parasol give way to it: `balconyFor` takes its setups from best to last. What is on the table goes into `over`, because the shade behind the words makes lit paper grey.
- **Children’s Day.** The carps are 2.6, 2.1 and 1.6 metres long; never make them larger. The wind changes with the hour and is never quite calm, or nobody would see a carp. Without room for all of them the ribbons or single carps stay in. Pinwheels are 24 to 26 centimetres across and stay, like the balloons, below about 90 units above the horizon. Their colours are muted, without pure white or yellow. Chalk is darker than the wall by day and paler after dark.
- **Songkran.** The water goes over the wall, and into the bucket where a landmark or something in the sky is in the way. The light of the bulbs is a gradient in picture coordinates, so a thing that is drawn through a transform needs its own direction for it, as `gun()` has.
- **Dragon Boat.** The size of a racing boat follows from how far below the horizon it is (`LANES` in `race.ts`), and it stays beside or above the words. Things on the post are drawn in `over` with a shade of their own and fade beside long words.
- **Nauryz.** The rise is nine metres below our eyes, so the yurts stay below the horizon and hide nothing in the sky. The rise is a part of the land: never fade its ground out on all sides, but let the shade begin lower there (`seen` in `NearPlace`) and run the ground back into the plain or to the feet of the trees. By the sea it ends in a low bank with bushes, and in open water in a beach (`land/bank.ts`), on the side with the beach and the rocks if it can. Its ground is a coarse picture without sharp edges, and only yurts and plants are drawn for every dot. Keep grain out of both, or the picture gets heavy. The ornament is worked out on the round felt in `yurt.ts`, so change sizes in metres there. Ribbons and smoke blow the same way.
- **Midsummer.** The pole has sky or a pale slope behind it, never dark woods, and may move a little or be shorter to keep clear of the Sun, the Moon and names (`minds` in `NearPlace`). The great fire stands in the water of the view itself, and never in a lake of its own. No fire on the day after the eve.

### Dates and places

- Dates, names and countries come from Google's public holiday calendars, one for each country, fetched once a week and kept. The code has no festival dates, only the addresses of the calendars. A calendar that comes in half is not used. If a calendar cannot be reached the last copy is used, and before there is one the day is an ordinary day.
- The country comes from the timezone, by the timezone database in the runtime. The coordinates must fit it: within 52 degrees of its clock and 30 of the latitude of the main city of its timezone, if the timezone has one.
- A festival shows where its calendar lists it as a public holiday. New Year shows wherever it is listed, since India and others do not have the day off. Only dates listed in the calendar can bring out a drawing. Days off in place of a festival do not count, and for New Year only the entry for 1 January does.
- `lib/occasions/occasions.ts` only says which drawing goes with which name in the calendars. To add a festival, add a row there and a drawing.
- `lib/occasions/where.ts` says in which countries and in which parts of them a day is kept in the way that is drawn. Elsewhere there is only its name, or nothing. It can take a drawing away, but never adds a day. The reasons and the sources are in [HOLIDAYS.md](HOLIDAYS.md), place by place. The part of a country comes from the position, looked up on the server in `lib/terrain/region.ts`, and only counts if it lies in the country of the timezone.
- Days “off for” a festival, “observed” ones and dates that do not exist are left out. Add a name to `DRAWINGS` with its end, not only with its beginning.
- Some days are shown in a country whose own calendar leaves them out: Halloween in India, with its date from the British calendar, and the Mid-Autumn Festival in Vietnam and Singapore, with its date from the Chinese one, which lists the day itself and not the day after. Nepal gets Tihar from India's Diwali in the years that its own calendar does not have yet. `BORROWED` in `festivals-data.ts` has them. If the other calendar cannot be reached, its last copy counts, and without one the day is an ordinary day. `MOVED` puts a festival back on its own day where the calendar only has the day off beside it.

## Window seat

The view of Live sky from indoors, with one cat on the sill. The sky, the land, the weather and the festivals outside are drawn by the same code, so whatever holds for Live sky holds here.

### The cat

- It is a ginger tabby with green eyes and white paws, built like a real one: ears that grow out of the skull, cheeks, a neck and shoulders, and fur that lies along the body. About 60,000 broad strokes of fur are combed over a solid body, its face, bib and stripes are drawn on that by hand, and the light on all of it is worked out ahead of time. What is kept for each pose is how much light reaches every dot from the left, from above, from the right, from all around, from the lamp in the room and from small flames on the sill. The drawing then only adds up the light of the hour.
- It sits with its face to us, reaches out with a paw, lies with its head up, lies like a loaf, sleeps in two ways, or looks out with its back to us, straight ahead or to one side. The height of the Sun, the day and the hour decide which. One pose holds for a whole hour, and in no city that was counted does it turn its back for four hours in a row. That is for sunset and for a low Moon: most evening hours show its face.
- The light of the sky shows along the edge of its fur.
- It hides nothing that is up. The Sun, the Moon and the planets have their places first, and then the cat moves along the sill or turns round. After those it makes room for a landmark, and so does what stands on the sill. Names, lines and the dotted trails keep off its fur.
- If a stored cat cannot be read, the plain one in the same pose takes its place, and there is always a picture.
- It looks content: mouth closed, eyes open or asleep, never frightened, never in danger.

### What it wears

On a festival it wears one thing, with one or two things on the sill at the most. Other days have nothing.

| Custom | Festival | On the cat | On the sill |
| --- | --- | --- | --- |
| `lamps` | Diwali, Deepavali, Tihar | A marigold garland | Four clay lamps, lit once the Sun is down |
| `tree`, `tree7` | Christmas, also in January | A knitted hat, also asleep from ten | A glass bauble |
| `party` | New Year | A paper hat | Paper streamers and confetti |
| `mochi` | New Year in Japan | Nothing | A wooden top, with its paw on it, and mandarins |
| `colors` | Holi | Powder in its fur | Three brass bowls of powder. On the evening before, two of them, and the cat is still clean |
| `kites` | Independence Day of India | Nothing | A spool of string and a paper kite |
| `kitefest` | Makar Sankranti | Nothing | The same in the colours of the Sun |
| `lanterns` | Chinese, Lunar and Vietnamese New Year | A red cord with a bell | A red lantern and mandarins |
| `thread` | Raksha Bandhan | A thread round its foreleg | Nothing |
| `pot` | Janmashtami | Butter on its paw and nose | A clay pot of butter |
| `pumpkin` | Halloween | A witch's hat | A pumpkin, lit after dark |
| `moon` | Mid-Autumn | Nothing | A rabbit lantern and mooncakes |
| `grill` | Mid-Autumn in Taiwan | A knitted pomelo cap | Mooncakes |
| `streamers` | Children's Day of Japan | Nothing | Carp streamers on a stand that it reaches for |
| `children` | Children's Day elsewhere | Nothing | A pinwheel in a jar of sweets, with its paw on it |
| `harvest` | Chuseok | Nothing | A plate of rice cakes |
| `boat` | Dragon Boat Festival | A scented pouch on a cord | Rice parcels |
| `flowers`, `fire` | Midsummer | A crown of flowers | Nothing |
| `tents` | Nauryz | Nothing | A bowl of fried dough and tulips in a jar |
| `water` | Songkran, Thingyan | A jasmine garland | A toy water pistol, with its paw on it |
| `none` | A day that is only named | Nothing | Nothing. It is an ordinary day for the cat |

- What goes with each custom is in `OUTFITS` in `lib/designs/cat/festive.ts`. Every custom needs a line there, or the code does not compile.
- The cat goes with the view: one function, `occasionOf`, picks the festival for both, so they are the same if two meet on a day.
- What people have put out close to us is seen through the window as in Live sky. The cat, and what is tall on the sill, keep off it if there is room. The Sun, the Moon, planets and the landmark come first.
- Lightning strikes beside the cat, never behind it.
- It keeps its place for the hour, but for when the place outside goes to the other side.
- When the cat sleeps, what it had its paw on lies beside it, clear of its fur.
- Things rest on the fur with weight, press on it where they lie, and take the same light and shadow as the cat.
- Nothing to wear that means much to a nation or a faith. A dog in the white felt hat of Kyrgyzstan caused anger there, so the cat has none.
- Flames stay well away from fur, tail and whiskers.
- When it shows and where comes from the calendars, by the same rules as in Live sky. `lib/designs/cat/festive.ts` only says what goes with which custom.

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
- Below 760 px use one column and 16 px gutters. Keep a short heading, one description, a visible “Set up wallpaper” action, the phone and the six choices close together. Use a phone 176 px wide, or 156 below 390 px, beside six 60 px picker rows with a separate full-width preview option for reading the details. At 320 px, put a 164 px phone above a single row of six thumbnails. Show the selected name and description. Keep the six native radios. At narrow widths use six thumbnails with a single visible selected name and accessible names for all. Give the selected thumbnail a 2 px white outline, 3 px offset and a check mark. Focus gets a distinct 2 px orange ring.
- Keep the date, time with am or pm, and reset next to the preview controls. Label the section “Preview”. Put the check mark on the thumbnail, never beside a name. Offer the date for all six, time for Live sky and Window seat. Let users see the picture while adjusting. On small screens use a compact preview and controls together, with the full-size view one tap away. State that changes here only affect the preview. Explain approximate location and missing weather when relevant.
- Use buttons ≥ 48 px high, targets ≥ 44 × 44 including close, copy, summaries and range hit areas. Use 10 px control radii and 16 px on the setup sheet. Set the sheet to at most 560 px wide and 92svh tall with safe-area padding, a header that stays in view and one scroll region, which is the sheet itself. Make prerequisites visible before the download. Retain every tested setup step, check, troubleshooting answer, data disclosure and manual path. Highlight literal iOS actions in medium weight. Keep the alternative for older versions easy to find.
- Use a labelled modal dialog. Move focus into it, contain Tab, allow Escape and return focus. Name the preview for screen readers, keep simulated chrome decorative and announce copy success or failure. At 200% text and 320 CSS px let labels and instructions wrap. Keep the footer stacked with 12 px gap on phones.

## Decided by the owner

These are settled. Do not reopen them in a review.

- The Sun and Moon share one scale at about 12% of the width, both in real detail. Planets are larger than life so that they can be seen.
- Weather may dim the Sun, Moon, planets and stars, but never hides them. Falling snow stays quiet.
- Live sky never says “today”, “tonight” or how many days are left. Under cloud its planet line reads “Behind clouds: …”.
- By day its words are about the day. Moon facts and planets appear from golden hour to sunrise.
- The seven balloons of New Year’s Day float loose in the sky. They only have to stay clear of the Sun, the Moon, names and landmarks.
- Holidays are fun. Fireworks are there at New Year and Diwali wherever those are kept, also in Delhi, and paper flags on New Year’s Day. Bans on fireworks and missing proof for a detail are no reason to leave out joy. Which festival belongs to which place still needs a source.
- Halloween is shown in all of India too, playful and not scary.
- The wall of Holi has no hand prints.
- The plate of Raksha Bandhan is as small in the picture as the lamps of Diwali, also if the rakhis can hardly be read.
- If two festivals fall on one day, the country’s own one has priority.
- The Mid-Autumn Festival is shown in Vietnam and Singapore too, although their calendars do not list it.
- On Diwali sky lanterns rise over the roofs after dark. They fly, so they need no support.
- Chuseok and Children’s Day have a cheerful picture that people there would recognise, although no source says what has to be in it.
- The things of a holiday are easy to see: near us, with light and contrast, at their real size.
- The five designs stay. Dots is the original and must stay recognisable to people who already use it.

## Verification

Compare native-size PNG crops and phone-width views with date, clock, widgets and controls. Include 750 × 1334, 1206 × 2622 and 1320 × 2868. Check January, June and December, eclipse, polar night, high Sun, horizon conjunction, cloud, storm, fog, both snow frames and a missing forecast. Check picker, setup, keyboard and return from setup at 320, 402, 820 and 1440 CSS px. Compare median render time and bytes on the same scenes and machine. Aim near 15 ms SVG and 150–300 ms PNG, and investigate a median size or time increase over 10%. Prefer reusing paths, gradients and existing texture maps to additional full-frame filters.

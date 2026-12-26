# Loop queue

Each round's agents take work from this list. Read it before you start, along
with [LESSONS.md](LESSONS.md).

Take the top **open** item that fits your area. Claim it by opening a PR that
names the item in the title or the body. In that same PR, check the item off
(`[x]`), add the PR number, and move it under Done. One item per PR.

Skip anything under **Needs Quinn**. That one is waiting on a decision.

Rank is by how much a non-technical first-time visitor would notice, against
the bar of a crisp, fast, cinematic Earth. A laptop frame is 1440x900. A phone
frame is 390x844. Shots from the first 2026-12-08 live pass of
https://roamingeye.org are in `docs/loop-queue-preview/`. The second pass,
after those merges had deployed, is in `docs/loop-review-2-preview/`. The
third pass, after #1377, #1378, #1379, #1381, #1382, and #1383 had deployed,
is in `docs/loop-review-3-preview/`. The fourth pass, after #1385, #1386, #1387, and #1388 had deployed, and
again after #1389 deployed, is in `docs/loop-review-4-preview/`. The fifth
pass, after #1392, #1393, #1394, #1395, #1396, and #1397 had deployed, is in
`docs/loop-review-5-preview/`. The sixth pass, after #1399, #1400, #1401,
#1402, and #1403 had deployed, is in `docs/loop-review-6-preview/`. The
seventh pass, after #1404 had deployed, is in `docs/loop-review-7-preview/`.
The eighth pass, after #1406, #1408, and #1409 had deployed, is in
`docs/loop-review-8-preview/`. The ninth pass, after #1410, #1411, #1413,
#1414, #1415, and #1416 had deployed, is in `docs/loop-review-9-preview/`.
The tenth pass, after #1418, #1419, #1420, #1421, #1422, #1423, #1424,
#1425, #1426, and #1427 had deployed, is in `docs/loop-review-10-preview/`.
The eleventh pass, after #1430, #1431, #1432, #1433, #1434, #1435, and
#1436 had deployed, is in `docs/loop-review-11-preview/`. The twelfth
pass, after #1437, #1438, #1440, #1441, #1442, #1443, and #1444 had
deployed, and again after #1445, #1446, and #1447, is in
`docs/loop-review-12-preview/`. The thirteenth pass, after #1451
through #1459 had deployed, is in `docs/live-review-13/`. #1460, #1461,
and #1462 landed while those frames were being taken. #1463 and
#1464 landed after the last frame. The fourteenth pass, after #1465
through #1471 had deployed, is in `docs/live-review-14/`. #1472 landed
after the last frame. The fifteenth pass, after #1472 through #1482 had
deployed, is in `docs/live-review-15/`. The sixteenth pass, after
#1483, #1484, #1486, #1487, #1488, #1489, and #1490 had deployed, is in
`docs/live-review-16/`. The seventeenth pass, after #1492, #1493, and
#1494 had deployed, is in `docs/live-review-17/`.

## Landed on main during this pass

These were still wrong on https://roamingeye.org when the shots in
`docs/loop-queue-preview/` were taken. They merged to `main` while this queue
was being written, and the live site had not caught up. Do not take them again.

- [x] **Ask answer card for quakes said "USGS, last hour" under a 24 hour
      count.** `sourceAge` now says "updated 5 minutes ago" (`49b10bf1`).
      The live card still showed "USGS, last hour". Shots:
      `docs/loop-queue-preview/phone-quake-answer.jpg`,
      `docs/loop-queue-preview/desk-quake.jpg`.

- [x] **Ask "where is the ISS" named the wrong water, and the two cards
      covered the phone.** `placeOver` now names a narrow sea before the
      ocean (`62f1d5a5`, Red Sea box in `src/ask/ocean.ts`). The phone follow
      card was slimmed (`d19be88d`). The live pass still showed the sentence
      in a one-word strip over a torn photo, with the station card (NORAD
      25544, ISS (ZARYA)) covering the lower half. Shots:
      `docs/loop-queue-preview/phone-iss.jpg`,
      `docs/loop-queue-preview/desk-iss.jpg`.

- [x] **Satellite source cards were too wordy.** Main now leads with a short
      fact and a "More about this satellite" control. The live Data sources
      page still showed the long NOAA-20 and Terra paragraphs. Shots:
      `docs/loop-queue-preview/desk-sources.jpg`,
      `docs/loop-queue-preview/phone-sources.jpg`. The station card that
      covered that page is checked off under Done (#1378).

- [x] **The Saharan tour stop was a steep tilt, and the picture cards stayed
      up.** Tilt on that tour is now 24 degrees, and tour cinema hides the
      picture cards, search, and chart while a story plays (`9a4a0583`).
      The timeline and the story card stay. The second live pass found the
      plume and the coast on screen, so this is checked off under Done.
      Before shots: `docs/loop-queue-preview/desk-sahara.jpg`,
      `docs/loop-queue-preview/phone-sahara.jpg`.

- [x] **On a phone the Ask answer was a one-word strip.** The card is mounted
      on `document.body`, so the old width rule under `#app` never applied
      and the desktop width went negative. Main now sets the phone width in
      a `max-width: 540px` rule on `.answer-card` itself. The live pass
      measured the card at 29px wide, covering the search box, with Close
      sitting in the photo. Shot:
      `docs/loop-queue-preview/phone-quake-answer.jpg`.

- [x] **A story never got the screen because the picture cards stayed up.**
      Tour cinema hides the toolbar while a story plays. The first live
      desktop shot still shows the rail. Shot:
      `docs/loop-queue-preview/desk-sahara.jpg`. The second pass shows the
      rail hidden. Checked off under Done.

- [x] **Precipitation moved off the slow GLDAS month.** Rain is now the first
      day of the month from GPM IMERG (`2c34cd29`). There is no monthly IMERG
      layer on GIBS, so this is a daily rate, not the rain for the whole
      month. Soil moisture stays on GLDAS.

## Needs Quinn

- [ ] **Screenshot weight.** `docs/` holds 1125 PNGs, about 574 MB, measured
      on 2026-12-08 after the merges that landed during this pass. Consider a
      lighter screenshot policy. Do not delete or recompress the existing
      preview folders. This item needs a decision from Quinn.

## Live check, 8 December 2026 (third pass)

Ask flows were checked on https://roamingeye.org at `index-Dg62OGAu.js`
(main `47ea0a28`). Rain, the dust tour, the phone layer sheet, and Data
sources were checked on the previous publish of that same main,
`index-SX6l9Zwf.js` (`fb107294`). The commit between them only changes the
quake answer.

- A quake question stays on the Greenery globe. The card said "12 earthquakes
  of magnitude 4.5 or larger in the last 24 hours. Turn the globe to see all
  of them." and "USGS, updated just now." The picture stayed a map, with
  land and a few marks, not a torn photo and not a blur. The phone card is
  the width of the screen. Shots:
  `docs/loop-review-3-preview/desk-quake.jpg`,
  `docs/loop-review-3-preview/phone-quake.jpg`.
- Data sources opened while the station card said Following. The card did
  not cover the title or the satellite cards. The cards are one short fact
  and More about this satellite. Shot:
  `docs/loop-review-3-preview/desk-sources.jpg`.
- At 1440x900 the picture cards are one row, and Borders, Cities, Plates,
  Volcanoes, Earthquakes, and Time zones are on screen. Data sources, Open
  source, Give feedback, and Data status are buttons under the citation.
  Shot: `docs/loop-review-3-preview/desk-home.jpg`.
- On a phone the layer sheet uses everyday headings, one info icon per row,
  and starts under the search. Scrolled to the end, Land shape sits above
  the timeline. Shot:
  `docs/loop-review-3-preview/phone-layers-end.jpg`.
- The Sahara tour hides the side rail. June 2020 shows the dust stream, the
  African coast, and the Atlantic, at a 24 degree tilt, on a laptop and on
  a phone. Shots: `docs/loop-review-3-preview/desk-sahara.jpg`,
  `docs/loop-review-3-preview/phone-sahara.jpg`.
- Rain over South America is blue, then purple, then white. The legend says
  "Blue is light rain. Purple is heavier. White is the heaviest." The date
  is "Rain on 7 Dec". Shot: `docs/loop-review-3-preview/desk-rain.jpg`.

Still wrong on that deploy: the open items below.

## Live check, 9 December 2026 (fourth pass)

Checked on https://roamingeye.org at `index-BDFAFWIk.js` (main `4d5f4958`).
The pages branch said `Deploy 4d5f495`. #1389 had not merged when the shots
were taken. It was open by the time the scorecard was written, and it was
not on this deploy. The other open pull request was #1299.

- The picture row at 1440x900 shows two whole cards, Greenery and Smoke &
  dust, with Then & now, Share, and Save video. An arrow moves the row. The
  dock reads "NASA Terra satellite, monthly · Nov 2026". Shot:
  `docs/loop-review-4-preview/desk-home.jpg`.
- The More menu says Picture style, Copy picture link, and Save video.
  Keyboard shortcuts and Dark theme are on the laptop menu. Shot:
  `docs/loop-review-4-preview/desk-more.jpg`.
- On a phone the same menu stops above the timeline. Scrolled to the end,
  Dark theme is the control under the finger and sits 22px clear of the
  dock. With the station card open, a tap on Data sources hits the menu.
  Shots: `docs/loop-review-4-preview/phone-more-scrolled.jpg`,
  `docs/loop-review-4-preview/phone-more-station.jpg`.
- The phone picture cards say Save video. Shot:
  `docs/loop-review-4-preview/phone-cards.jpg`.
- "where is the ISS now" frames the station at altitude 1.50 and the card
  says Following. On a laptop the sentence was "The space station is over
  the Pacific Ocean" at 2.30 N, 117.28 W, and the marker sat in open water
  west of Mexico. On a phone a few minutes later the same sentence was at
  25.22 S, 96.04 W, and the marker sat in open water with the coast in the
  corner. This orbit was not the China border, so that frame was not
  re-shot. The sentence matched the water under the marker both times.
  Shots: `docs/loop-review-4-preview/desk-iss.jpg`,
  `docs/loop-review-4-preview/phone-iss.jpg`.
- A quake question said "12 earthquakes of magnitude 4.5 or larger in the
  last 24 hours. Turn the globe to see all of them." and "USGS, updated 3
  minutes ago." The picture stayed a map. Shot:
  `docs/loop-review-4-preview/desk-quake.jpg`.
- The layer list heading is Snow & ice and the only row under it is Snow
  cover, on a laptop and on a phone. About this layer for Snow cover still
  prints the dataset id. The dock line stays the plain source name. On a
  phone that line shows once the dock stays open. Shots:
  `docs/loop-review-4-preview/desk-layers.jpg`,
  `docs/loop-review-4-preview/phone-layers.jpg`,
  `docs/loop-review-4-preview/phone-source.jpg`.

Still wrong on this deploy: the open items below. #1389 then deployed as
`index-BwOFQaxa.js` (main `65c13c1`).

- Greenery is selected and the land stays dark on that asset. Eight seconds
  after the curtain, the NDVI tiles have come back (HTTP 200) and a close
  view of the Amazon is a black field with country borders. The Greenery
  card is green, and a NASA map of November 2026 for that same box is
  bright green. The dock shot in `docs/menu-polish-preview/after-dock-1440x900.jpg`
  is this same dark land, in the dark theme. A light-theme load is dark
  land too. Shots: `docs/loop-review-4-preview/desk-greenery.jpg`,
  `docs/loop-review-4-preview/desk-amazon.jpg`.

## Live check, 9 December 2026 (fifth pass)

Checked on https://roamingeye.org at `index-BOdhfqM5.js` (main `08d5b982`).
The pages branch said `Deploy 08d5b98`. That build includes #1392, #1393,
#1394, #1395, #1396, and #1397. Shots: `docs/loop-review-5-preview/`.

- The home globe at 1440x900 is green on the night side. The Americas read
  as a map, not a black field. A close view of the Amazon (lat -3.40, lon
  -62.00, alt 0.35) is green, with the blocky 1 km grid this layer has up
  close. Shots: `docs/loop-review-5-preview/desk-home.jpg`,
  `docs/loop-review-5-preview/desk-amazon.jpg`.
- On a phone, the welcome card does not carry "Loading imagery". The story
  behind it is still the tilted April 2024 view. Stop leaves a flat globe
  (pitch 0), the same whole-Earth framing a later visit opens on. Shots:
  `docs/loop-review-5-preview/phone-welcome.jpg`,
  `docs/loop-review-5-preview/phone-stop.jpg`.
- Orbit here sits in the black gap under that phone globe, clear of the
  limb, on the first Stop and on a later visit. The credits wrap onto two
  full lines. They are not cut short. The info icon sits at the end of that
  line and does not cover the words. Shots:
  `docs/loop-review-5-preview/phone-stop.jpg`,
  `docs/loop-review-5-preview/phone-dock.jpg`.
- A later visit opens the phone dock with the colour scale and "NASA Terra
  satellite, monthly" under it. After Stop the dock is the short bar: the
  layer, the date, the years, and the credits. The source line is not on
  screen until the bar is opened. Shot:
  `docs/loop-review-5-preview/phone-dock.jpg`.
- Searching Paris on a phone shows the streets, the river, and a small
  "Near here, Paris" chip beside Orbit here (about 132 by 44 pixels). The
  chip does not cover the photo. Tokyo was still a flat colour at 12
  seconds and a street photo at 28, with the same small chip. Shots:
  `docs/loop-review-5-preview/phone-paris.jpg`,
  `docs/loop-review-5-preview/phone-tokyo.jpg`,
  `docs/loop-review-5-preview/phone-tokyo-early.jpg`.
- Searching Paris on a laptop zooms to the street names (the 10th
  arrondissement, the Seine) and stays one olive colour. A second load
  waited 30 seconds. 102 satellite photo tiles (server.arcgisonline.com)
  had already come back HTTP 200, and the dock said November was in, not
  "Loading imagery". The picture was still flat. Tokyo at the same laptop
  size was the same flat colour with neighbourhood names. The desktop Near
  here card stays the full card, at the left, which is what #1397 left in
  place. Shots: `docs/loop-review-5-preview/desk-paris.jpg`,
  `docs/loop-review-5-preview/desk-tokyo.jpg`.
- Draw region on the green part of South America offers "See this area
  close up". The chip appears and, at 12 seconds, was still looking for a
  clear photo. The dock said "Loading a close-up photo". Shot:
  `docs/loop-review-5-preview/desk-study.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 9 December 2026 (sixth pass)

City search and the drawn close-up were checked on
https://roamingeye.org at `index-S5ThpW90.js` (main `6e256f7e`, the pages
branch said `Deploy 6e256f7`). That build includes #1399, #1400, #1401,
and #1402. Phone Stop was checked again after #1403 deployed, at
`index-Lkgq0Cm4.js` (main `552446c9`, `Deploy 552446c`). That commit only
moves the phone globe. #1404 was open and not on either deploy, so the
close-up was judged from the live picture. Shots:
`docs/loop-review-6-preview/`.

- After Stop on a phone, and on a later visit, the Earth sits in the
  middle of the space under the search. The colour scale and "NASA Terra
  satellite, monthly" are open. N, 3D, and Orbit here sit clear of the
  limb, and 3D is not stuck on. Shot:
  `docs/loop-review-6-preview/phone-stop.jpg`.
- Searching Paris on a laptop shows the streets, the river, and the Royal
  Palace Garden. The dark roof is gone. The dock says Satellite photo, and
  the year bar is not on screen. Near here says "Nothing else nearby right
  now." Only a few blocks stand up. Shot:
  `docs/loop-review-6-preview/desk-paris.jpg`.
- Searching Tokyo shows the streets and the palace gardens. The year bar
  is gone, and Near here says nothing is nearby. The buildings are plain
  grey boxes. Shot: `docs/loop-review-6-preview/desk-tokyo.jpg`.
- Draw region on the green of northern South America, then See this area
  close up, paints several November days into one picture. It is cloud and
  haze, with a stair-step edge and black cuts. The banner says "Cloud or
  no photo for part of this area on this day." The Greenery chart stays
  open on the left. The year bar is hidden. Shot:
  `docs/loop-review-6-preview/desk-study.jpg`.
- On a phone, More, then Draw region, on the coast of northern Peru, then
  the same button: the picture is mostly cloud, with a stair-step black
  edge. The control still says Greenery, and the year bar stays. A large
  Near here card covers the lower photo and lists fires about 99 km and
  105 km away. The Greenery chart chip sits under the banner, not on it.
  Shot: `docs/loop-review-6-preview/phone-study.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 9 December 2026 (seventh pass)

Checked on https://roamingeye.org at `index-DHER6l5N.js` (main `96d2180e`).
The pages branch said `Deploy 96d2180`. That build is #1404 on top of the
sixth pass. The only other open pull request was #1299. Shots:
`docs/loop-review-7-preview/`.

- After Stop on a phone, the Earth sits in the middle, flat, with the
  colour scale and "NASA Terra satellite, monthly" open. N, 3D, and
  Orbit here sit clear of the limb, and 3D is not stuck on. Shot:
  `docs/loop-review-7-preview/phone-home.jpg`.
- The home globe at 1440x900 is green. Africa reads as a map. Stop leaves
  the welcome tilt, which a wide window keeps.
- "where is the ISS now" says "The space station is over China." The
  marker sits on eastern China, and the card says Following.
- Stories, opened on its own, plays Canada's smoke summer over Canada in
  June 2023. The side rail is hidden. The same story after the station
  question stays on China. That is an open item below.
- Data sources shows one short fact per satellite and More about this
  satellite. The station card does not cover the title.
- Searching Tokyo or Paris shows the streets. Tokyo's buildings are plain
  grey boxes. Paris shows the Royal Palace Garden and only a few blocks.
  The dock is a wide bar that says Satellite photo twice, and the year
  bar is gone. Near here says nothing is nearby.
- Draw region on the green of the Amazon, then See this area close up.
  The picture shows the river and the forest, from several November days.
  The stair-step edge from the sixth pass is gone. On a laptop the photo
  is a rectangle in a black field, the Greenery chart stays open, and the
  dock still has the colour scale and the year bar. On a phone the photo
  is a band with the bright green month above and below, the dock says
  Greenery, the year bar stays, the chart is a chip, and Near here is a
  small chip. Shots: `docs/loop-review-7-preview/desk-study.jpg`,
  `docs/loop-review-7-preview/phone-study.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 9 December 2026 (eighth pass)

The home globe, the question, the cities, the close-up, and Data sources
were checked on https://roamingeye.org at `index-B3nyQfvl.js` (main
`63b463d7`, pages branch `Deploy 63b463d`). That build includes #1406,
#1408, and #1409. #1410 merged while this was being written and deployed
as `index-DBS4gY1V.js` (`Deploy d3cef3f`). The story-after-the-station
check below is that second asset. #1411 was open and not on either
deploy, so the close-up was judged from the live picture. The other open
pull request was #1299. Shots: `docs/loop-review-8-preview/`.

- The home globe at 1440x900, after Stop, is green and still tilted from
  the welcome. Africa reads as a map. The dock says Greenery, Nov 2026.
  The first script is smaller, and the home picture looks the same. Shot:
  `docs/loop-review-8-preview/desk-home.jpg`.
- On a phone the welcome sits over the globe, with three plain examples,
  and the planet stays visible above the card. After Stop the Earth is
  flat, in the middle, with the colour scale and "NASA Terra satellite,
  monthly · Nov 2026". N, 3D, and Orbit here sit clear of the limb, and
  3D is not stuck on. Shots:
  `docs/loop-review-8-preview/phone-welcome.jpg`,
  `docs/loop-review-8-preview/phone-home.jpg`.
- "how many earthquakes today" said "16 earthquakes of magnitude 4.5 or
  larger in the last 24 hours. Turn the globe to see all of them." and
  "USGS, updated just now." The picture stayed a map. On a phone the dock
  grew for the quake key, the layer pill showed "G.", and the month sat
  on the play button. Shot:
  `docs/loop-review-8-preview/phone-ask.jpg`.
- A story opened on its own plays Canada's smoke summer over Canada. The
  side rail is hidden on a laptop. On a phone the card is the strip at
  the bottom, and the picture is Canada.
- On `index-B3nyQfvl.js`, opening that story while the station card said
  Following left the globe on the station (the Indian Ocean near
  Australia) with the orbit line. #1410 then deployed as
  `index-DBS4gY1V.js`. The same steps on that asset let the station go.
  The story frames Canada, and the orbit line is gone. Shots of the fix:
  `docs/loop-review-8-preview/desk-story-fixed.jpg`,
  `docs/loop-review-8-preview/phone-story-fixed.jpg`. The earlier asset:
  `docs/loop-review-8-preview/desk-story-followed.jpg`,
  `docs/loop-review-8-preview/phone-story-followed.jpg`.
- Data sources shows one short fact per satellite and More about this
  satellite. The title is not covered.
- Searching Tokyo, after the photo settles, shows the streets and the
  palace gardens. The blocks take a colour from the photo, and they have
  no roofs. The dock is a short pill, "Satellite photo", and one line,
  "Esri, Maxar, and others". The year bar is gone. Near here says nothing
  is nearby. A frame while the tiles are still uploading is one olive
  colour. Paris shows the streets, the river, and the Royal Palace
  Garden, and only a scatter of blocks. The dock is the same short pill.
  Shots: `docs/loop-review-8-preview/desk-tokyo.jpg`,
  `docs/loop-review-8-preview/desk-paris.jpg`.
- Draw region on the green of the Amazon, then See this area close up.
  The dock says "Satellite photo, Nov 2026" and "NASA, Sentinel-2 and
  Landsat". The year bar and the greenness scale stay hidden. On a laptop
  the photo is a square of forest and cloud, the monthly map shows around
  it, and the Greenery chart stays open. Near here was not on screen.
  The chip says "Cloud or no photo for part of this area on this day".
  On a phone the photo is a band, the bright green month shows above it
  and below it, the chart is a chip, and the dock says "Satellite photo,
  Nov 2026". Shots: `docs/loop-review-8-preview/desk-study.jpg`,
  `docs/loop-review-8-preview/phone-study.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 9 December 2026 (ninth pass)

The home globe, the station, the quake question, the dust layer, and Data
sources on a laptop were checked on https://roamingeye.org at
`index-BwANa98h.js` (main `0bd47858`, pages branch `Deploy 0bd4785`). That
build includes #1410, #1411, #1413, #1414, and #1415. #1416 then deployed
as `index-DjSzLRIz.js` (main `1db31552`, `Deploy 1db3155`). The cities, the
close-up, and the phone pass below are that second asset. #1416 changes
buildings and the credit line. The other open pull request was #1299.
Shots: `docs/loop-review-9-preview/`.

- The home globe at 1440x900 is green. The Americas read as a map, with
  country names. The dock says Greenery, Nov 2026. A first visit shows the
  welcome over a tilted Africa, with three plain examples, and Stop leaves
  that tilt. Shots: `docs/loop-review-9-preview/desk-home.jpg`,
  `docs/loop-review-9-preview/desk-welcome.jpg`.
- On a phone the welcome sits over the globe, with the same three examples,
  and the planet stays visible above the card. After Stop the Earth is
  flat, in the middle, with the colour scale and "NASA Terra satellite,
  monthly · Nov 2026". N, 3D, and Orbit here sit clear of the limb. Shots:
  `docs/loop-review-9-preview/phone-welcome.jpg`,
  `docs/loop-review-9-preview/phone-home.jpg`.
- "how many earthquakes today" said "16 earthquakes of magnitude 4.5 or
  larger in the last 24 hours. The biggest group is around Papua New
  Guinea." and "USGS, updated just now." The picture changed to Today's
  Earth, 8 Dec. The marks glow and the larger ones are bigger. On a laptop
  one mark is sliced by the time bar. On a phone the same question said 15
  earthquakes and "The biggest group is around Indonesia." The card is the
  width of the screen. The dock is one pill, "Today's Earth", not a crushed
  bar. No place name is on that phone globe, and one glowing mark is cut
  off at the edge of the Earth. Shots:
  `docs/loop-review-9-preview/desk-quake.jpg`,
  `docs/loop-review-9-preview/phone-quake.jpg`.
- "where is the ISS now" said the station was over the Pacific Ocean, and
  the card said Following. The daily picture around the station is cut into
  hard rectangles, and Alaska is sliced off the clouds. Opening Canada's
  smoke summer then let the station go: the follow card was gone and the
  view moved to Canada. A story opened on its own frames Canada on Smoke
  and dust. On a phone the card is the strip, the names are on the map, and
  the dock says Smoke and dust, Jun 2023. Shots:
  `docs/loop-review-9-preview/desk-iss.jpg`,
  `docs/loop-review-9-preview/desk-iss-story.jpg`,
  `docs/loop-review-9-preview/phone-story.jpg`.
- Data sources shows one short fact per satellite and More about this
  satellite. The title is not covered. On a phone the NOAA-20 picture is
  the satellite, once it has loaded. Shots:
  `docs/loop-review-9-preview/desk-sources.jpg`,
  `docs/loop-review-9-preview/phone-sources.jpg`.
- Searching Tokyo, after the photo settles, shows the streets and the
  palace gardens. The blocks have a flat shaded top. They still read as
  boxes. The dock is the short pill, "Satellite photo", and "Esri, Maxar,
  and others". Near here says nothing is nearby. Paris shows the streets,
  the river, and the arrondissements, and almost no blocks. Shots:
  `docs/loop-review-9-preview/desk-tokyo.jpg`,
  `docs/loop-review-9-preview/desk-paris.jpg`.
- Draw region on the Amazon, then See this area close up. The dock says
  "Satellite photo, Nov 2026" and "NASA, Sentinel-2 and Landsat". The
  Greenery chart is a chip, and on a tighter box Near here is a chip too.
  A wide box stays a rectangle in the middle of a blurry picture, with
  black squares and hard white blocks inside it. A smaller box comes
  closer, and a white stripe still cuts the forest. The chip says which
  day, and "Cloud or no photo for part of this area on this day". Shots:
  `docs/loop-review-9-preview/desk-study.jpg`,
  `docs/loop-review-9-preview/desk-study-tight.jpg`.
- Smoke and dust for June 2020 is an orange wash from Africa toward the
  Atlantic. A dark rectangle sits on the West African coast. The Canada
  story makes the same layer readable because the country names are there.
  Shot: `docs/loop-review-9-preview/desk-dust.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 10 December 2026 (tenth pass)

Checked on https://roamingeye.org. The home globe, the welcome, the
earthquake question, the station, Data sources, and the phone cities were
on `index-BouSzqCp.js` (main `3731e280`, pages branch `Deploy 3731e28`).
That build includes #1424. The laptop close-up was on `index-DixgP-hK.js`
(main `1cf0bf1f`, `Deploy 1cf0bf1`), which adds #1425 and #1426. Canada's
smoke, June 2020 dust, the laptop cities, the phone story, and the phone
close-up were on `index-Beuak5d_.js` (main `a19852b7`, `Deploy a19852b`),
which adds #1427. #1428 merged after these shots (main `bf33ae8d`), so the
smoke pictures are the haze before that contrast change. #1425, #1426, and
#1427 do not change Today's picture, the station card, or city blocks, so
the earlier shots of those still match. The open pull request was #1299.
Shots: `docs/loop-review-10-preview/`.

- A first visit at 1440x900 shows the welcome over a tilted Africa, with
  three plain examples. Stop leaves that tilt on the November greenery
  map. The dock says Greenery, Nov 2026. On a phone the same welcome sits
  over the globe, and Stop leaves a flat Earth in the middle, with the
  colour scale and "NASA Terra satellite, monthly · Nov 2026". N, 3D, and
  Orbit here sit clear of the limb. Shots:
  `docs/loop-review-10-preview/desk-welcome.jpg`,
  `docs/loop-review-10-preview/desk-home.jpg`,
  `docs/loop-review-10-preview/phone-welcome.jpg`,
  `docs/loop-review-10-preview/phone-home.jpg`.
- "how many earthquakes today" said "17 earthquakes of magnitude 4.5 or
  larger in the last 24 hours. The biggest group is around Papua New
  Guinea." and "USGS, updated just now. Magnitude 4.5 and up." The laptop
  frames that country, with Indonesia and Australia named. The marks
  disappear into the clouds. The same question on a phone said "The
  biggest group is in the Pacific." The card is the width of the screen.
  The dock is one pill, Today's Earth. The picture shows one thin blue
  mark and no place name. Shots:
  `docs/loop-review-10-preview/desk-quake.jpg`,
  `docs/loop-review-10-preview/phone-quake.jpg`.
- "where is the ISS now" matched the water under the station both times:
  the Indian Ocean on a laptop, Mongolia on a phone. The card said
  Following. The laptop card leads with NORAD 25544. A thin white line
  crosses that photo. The phone card says the height and speed in one
  line. Both daily pictures are striped, and one side is brighter. Shots:
  `docs/loop-review-10-preview/desk-iss.jpg`,
  `docs/loop-review-10-preview/phone-iss.jpg`,
  `docs/loop-review-10-preview/desk-today-wide.jpg`.
- Data sources shows one short fact per satellite and More about this
  satellite. The title is not covered. On a phone the NOAA-20 picture is
  the satellite. Shots:
  `docs/loop-review-10-preview/desk-sources.jpg`,
  `docs/loop-review-10-preview/phone-sources.jpg`.
- Canada's smoke summer, June 2023, shows the land and the ocean. The
  plume is a soft brown haze over Canada, not a cream disc and not a flat
  red block. The year numbers sit clear of the sentence "Clear air shows
  the land and ocean. Yellow is a light haze. Brown is thick smoke or
  dust." On a phone the card is the strip, and Canada, the United States,
  and Greenland are named. June 2020 dust is a smooth plume from Africa
  across the Atlantic, with the coast showing through, and no dark
  rectangle. Shots:
  `docs/loop-review-10-preview/desk-canada-june.jpg`,
  `docs/loop-review-10-preview/phone-story.jpg`,
  `docs/loop-review-10-preview/desk-dust.jpg`.
- Search Paris and wait until the streets are in. The river and the
  neighbourhoods are there, and almost no buildings. There is no round
  fade patch. Search Tokyo and wait the same way. The towers are pale and
  see-through, and they still read as boxes. The palace gardens stay
  open. Do not invent a wall where the footprint data has none. Shots:
  `docs/loop-review-10-preview/desk-paris.jpg`,
  `docs/loop-review-10-preview/desk-tokyo.jpg`,
  `docs/loop-review-10-preview/phone-paris.jpg`,
  `docs/loop-review-10-preview/phone-tokyo.jpg`.
- Draw a region over the Amazon and choose See this area close up. The
  big white blocks and the blue box line are gone. On a laptop a flat
  green strip stays down the left, and the photo ends in a hard line
  above the dock. A faint straight tone step remains in the picture. On
  a phone the photo fills the screen. White cloud is still in it, and
  the same faint step runs down the forest. The note says some cloud is
  still in the picture. Shots:
  `docs/loop-review-10-preview/desk-study.jpg`,
  `docs/loop-review-10-preview/phone-study.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 11 December 2026 (eleventh pass)

Checked on https://roamingeye.org at `index-BwUmFsM5.js` (main `95bcf1cb`,
pages branch `Deploy 95bcf1c`). That build includes #1430, #1431, #1432,
#1433, #1434, #1435, and #1436. #1437 and #1438 merged after these shots
and are not on this asset. The open pull request was #1299. Shots:
`docs/loop-review-11-preview/`.

- A first visit at 1440x900 shows the welcome over a tilted Africa, with
  three plain examples. Stop leaves that tilt on the November greenery map.
  The dock says Greenery, Nov 2026. On a phone the same welcome sits over
  the globe, and Stop leaves a flat Earth in the middle, with the colour
  scale and "NASA Terra satellite, monthly · Nov 2026". N, 3D, and Orbit
  here sit clear of the limb. Shots:
  `docs/loop-review-11-preview/desk-welcome.jpg`,
  `docs/loop-review-11-preview/desk-home.jpg`,
  `docs/loop-review-11-preview/phone-welcome.jpg`,
  `docs/loop-review-11-preview/phone-home.jpg`.
- "how many earthquakes today" said "12 earthquakes of magnitude 4.5 or
  larger in the last 24 hours. The biggest group is around Japan." and
  "USGS, updated just now. Magnitude 4.5 and up." The laptop and the phone
  both name Japan, and the discs sit on the clouds with a dark outline. The
  phone card is the width of the screen. A hint, "Slide this bar to move
  through the years", floats over the picture while the dock is the day
  Dec 10 and the quake key, not a year bar. Shots:
  `docs/loop-review-11-preview/desk-quake.jpg`,
  `docs/loop-review-11-preview/phone-quake.jpg`.
- Zooming that answer out, the wide Pacific does not show the pale vertical
  glare bands from the tenth pass. The ocean reads dark blue and the clouds
  are white. The dock says "Dec 10 colour, glare from Dec 9." Shot:
  `docs/loop-review-11-preview/desk-today-wide.jpg`.
- "where is the ISS now" matched the water both times: "The space station
  is over the Atlantic Ocean." The laptop card leads with International
  Space Station, then "420 km up, moving at 27,600 km/h, over the Atlantic
  Ocean." The phone line is the height and the speed. The path is a thick
  pale-blue band across the picture. On a laptop it runs under the side
  panel. On a phone the station card sits in the same row as 3D and Orbit
  here. Shots: `docs/loop-review-11-preview/desk-iss.jpg`,
  `docs/loop-review-11-preview/phone-iss.jpg`.
- Data sources shows one short fact per satellite and More about this
  satellite. The title is not covered. On a phone the NOAA-20 picture is
  the satellite. Shots: `docs/loop-review-11-preview/desk-sources.jpg`,
  `docs/loop-review-11-preview/phone-sources.jpg`.
- Canada's smoke summer, June 2023, shows brown plumes over Canada. The
  United States stays the land and the ocean stays blue. The sentence says
  this story shows thinner smoke too. June 2020 Smoke and dust keeps a
  plume from Africa across the Atlantic, with the coast showing through,
  and no dark rectangle. Shots:
  `docs/loop-review-11-preview/desk-story.jpg`,
  `docs/loop-review-11-preview/phone-story.jpg`,
  `docs/loop-review-11-preview/desk-dust.jpg`,
  `docs/loop-review-11-preview/phone-dust.jpg`.
- Search Paris and wait for the blocks. They stand, then stop at a hard
  circle. Outside that circle the ground is a flat colour and the fringe
  is speckled. Up close the walls are speckled blocks on the satellite
  photo. The dock says Satellite photo. The view is tilted and the 3D
  button is dark. Search Tokyo the same way. The middle towers are solid
  and the palace gardens stay open. The outer edge fades into scattered
  pale bits on that flat colour, and the 3D button is dark there too.
  Tapping the dark button on a tilted Paris lays the picture flat. Shots:
  `docs/loop-review-11-preview/desk-paris.jpg`,
  `docs/loop-review-11-preview/phone-paris.jpg`,
  `docs/loop-review-11-preview/phone-paris-close.jpg`,
  `docs/loop-review-11-preview/desk-tokyo.jpg`,
  `docs/loop-review-11-preview/phone-tokyo.jpg`.
- Draw a region over the Amazon and choose See this area close up. The
  left green strip and the hard line above the dock are gone. The photo
  fills the laptop and the phone. On a laptop a straight pale band still
  runs down the right of the forest, and the edge beside the panel is
  darker. The note says cloud was filled from 23 Nov 2026. On a phone the
  same kind of box is a continuous picture, and the note says some cloud
  is still in the picture. Shots:
  `docs/loop-review-11-preview/desk-study.jpg`,
  `docs/loop-review-11-preview/phone-study.jpg`.

Nothing from this live pass is still open.

## Live check, 11 December 2026 (twelfth pass)

Checked on https://roamingeye.org. The welcome, the home globe, the poles,
the quake question, the station, Paris, and Tokyo on a laptop are
`index-Bs-6CjTK.js` (main `ecf3d5d6`, pages branch `Deploy ecf3d5d`). That
build includes #1444, #1445, and #1446. The drawn close-up, Compare, Data
sources, and every phone frame are `index-Vw1Vzlt1.js` (main `8f213ffe`,
pages branch `Deploy 8f213ff`), which adds #1447. #1448 deployed as
`index-BRjx6wCW.js` after the last frame, so these shots still show the old
colour-bar decimals. That wording is already on main and is not reopened
here. #1449, which makes story stops easy to step through, landed after
these frames. This pass did not reshoot the stories. Shots:
`docs/loop-review-12-preview/`.

- A first visit at 1440x900 shows the welcome over a tilted Africa in April
  2024, with three plain examples. Stop leaves November 2026 greenery, still
  tilted, and the year sentence is on screen because the year bar is.
  Today's Earth is a dark blue ocean, white clouds, and the land in colour.
  The dock says "Dec 10 colour, glare from Dec 9." The Greenery card is not
  outlined while that photo is showing. The 3D button stays blue while the
  view is tilted. On a phone the same welcome sits over Algeria in April 2024. Today's Earth on a phone is a full globe, Africa in the middle,
  Dec 10, with N, 3D, and Orbit here clear of the limb. Shots:
  `docs/loop-review-12-preview/desk-welcome.jpg`,
  `docs/loop-review-12-preview/desk-landing.jpg`,
  `docs/loop-review-12-preview/desk-home.jpg`,
  `docs/loop-review-12-preview/phone-welcome.jpg`,
  `docs/loop-review-12-preview/phone-landing.jpg`,
  `docs/loop-review-12-preview/phone-home.jpg`.
- "how many earthquakes today" said "12 earthquakes of magnitude 4.5 or
  larger in the last 24 hours. The biggest group is around Japan." and
  "USGS, updated just now. Magnitude 4.5 and up." The discs sit on the
  clouds over Japan, on a laptop and on a phone. The year sentence stays
  off that one-day dock. The phone card is the width of the screen, and
  N, 3D, and Orbit here sit above the dock. Shots:
  `docs/loop-review-12-preview/desk-quake.jpg`,
  `docs/loop-review-12-preview/phone-quake.jpg`.
- "where is the ISS now" matched the water: "The space station is over the
  Pacific Ocean." The laptop card leads with International Space Station,
  then "420 km up, moving at 27,600 km/h, over the Pacific Ocean." The path
  is a thin blue line, labeled "ISS path, next 90 min." On a phone the
  station card sits under N, 3D, and Orbit here, with a gap. The top of
  that phone Earth is the dark polar night. Shots:
  `docs/loop-review-12-preview/desk-iss.jpg`,
  `docs/loop-review-12-preview/phone-iss.jpg`.
- Look north on Today's Earth. The winter pole is a large empty navy disc,
  and the clouds stop in a torn ring. Look south the same way. Antarctica
  reads as a photo of ice. Shots:
  `docs/loop-review-12-preview/desk-north.jpg`,
  `docs/loop-review-12-preview/desk-south.jpg`.
- Search Paris and zoom in. The streets are a real photo and the 3D button
  is blue. Up close the walls are plain grey blocks. Faint floor lines show
  on a face, and the walls do not take the colour of the photo. Search Tokyo
  the same way. The palace gardens stay open, the blocks thin into the
  photo, and the 3D button is blue. On a phone both cities keep the 3D
  button lit, and Near here stays a small chip. Shots:
  `docs/loop-review-12-preview/desk-paris.jpg`,
  `docs/loop-review-12-preview/phone-paris.jpg`,
  `docs/loop-review-12-preview/desk-tokyo.jpg`,
  `docs/loop-review-12-preview/phone-tokyo.jpg`.
- Draw a region over the Amazon and choose See this area close up. The
  laptop and the phone show a continuous forest and a river. The note says
  a Sentinel-2 photo from 30 Nov 2026, with cloud filled from an earlier
  day in November, and that some cloud is still in the picture. The
  Greenery chart is a chip. Shots:
  `docs/loop-review-12-preview/desk-study.jpg`,
  `docs/loop-review-12-preview/phone-study.jpg`.
- Compare opens with Then and Now both reading Greenery, Nov 2026, so the
  split does not show a change. The line starts under the search and stops
  above the timeline. A phone has a Done button. Shots:
  `docs/loop-review-12-preview/desk-compare.jpg`,
  `docs/loop-review-12-preview/phone-compare.jpg`.
- Data sources leads with a short fact and More about this satellite. The
  title is not covered. On a phone the first card is NOAA-20, and the
  picture is the satellite. Shots:
  `docs/loop-review-12-preview/desk-sources.jpg`,
  `docs/loop-review-12-preview/phone-sources.jpg`.

Still wrong on this deploy: the open items below.

## Live check, 11 December 2026 (thirteenth pass)

Checked on https://roamingeye.org. The home globe, Today's Earth, the
winter north, Compare, the planet question, the live layers, the map
details, Share view, Data sources, and Data status are
`index-BzMYd81r.js` (main `14d8bcf8`, pages branch `Deploy 14d8bcf`),
which includes #1451 through #1459. The Paris street frames were taken
after the site moved to `index-CxvzvYaX.js` (main `d3ada849`, pages
branch `Deploy d3ada84`), which also includes #1460, #1461, and #1462.
#1463 and #1464 landed after the last frame. The fire pictures still
show the older, larger dots. Shots: `docs/live-review-13/`.

- A laptop at 1440x900 opens on the Americas in November 2026 greenery.
  A phone at 390x844 opens on Africa. The colour bar reads Barren, Some
  plants, Lush green. N, 3D, and Orbit here sit clear of the limb.
  Shots: `docs/live-review-13/desk-home.jpg`,
  `docs/live-review-13/phone-home.jpg`.
- Today's Earth is clouds over a dark ocean. The note says the picture
  is from Dec 10, with bright glare filled from Dec 9. The winter north
  is ice and cloud, not an empty navy disc. On a phone the same photo
  is a full globe and the note wraps through "Dec 9." Shots:
  `docs/live-review-13/desk-today.jpg`,
  `docs/live-review-13/phone-today.jpg`,
  `docs/live-review-13/desk-north.jpg`,
  `docs/live-review-13/phone-north.jpg`.
- Compare opens on Greenery, Nov 2016 against Greenery, Nov 2026, on a
  laptop and on a phone. The two halves differ as soon as the split
  appears. The phone has a Done button. Shots:
  `docs/live-review-13/desk-compare.jpg`,
  `docs/live-review-13/phone-compare.jpg`.
- Ask the planet. Earthquakes today says 11 earthquakes of magnitude
  4.5 or larger in the last 24 hours, the biggest group around Japan,
  USGS, updated just now. The marks sit on Japan. The phone card is the
  width of the screen and leaves N, 3D, and Orbit here clear. Shots:
  `docs/live-review-13/desk-ask.jpg`,
  `docs/live-review-13/desk-ask-answer.jpg`,
  `docs/live-review-13/phone-ask.jpg`,
  `docs/live-review-13/phone-ask-answer.jpg`.
- Weather now draws the wind and says light wind from the
  south-southwest, 7 miles an hour on a laptop and 6 miles an hour on a
  phone. The card also says the data was last updated 9 days ago.
  Cyclones says the list was last updated 11 days ago and that no
  hurricanes or tropical storms are active. Data status at the same
  time calls cyclones Healthy, newest data Dec 11, 2026, 8:27 PM UTC,
  and "5 storms on the map." Active fires on a laptop draws the orange
  hot spots. Plates, volcanoes, and time zones read in plain words:
  plate lines, eruption triangles, and local clocks such as 8:25 pm.
  Shots: `docs/live-review-13/desk-weather.jpg`,
  `docs/live-review-13/phone-weather.jpg`,
  `docs/live-review-13/desk-cyclones.jpg`,
  `docs/live-review-13/phone-cyclones.jpg`,
  `docs/live-review-13/desk-fires.jpg`,
  `docs/live-review-13/phone-fires.jpg`,
  `docs/live-review-13/desk-plates.jpg`,
  `docs/live-review-13/phone-plates.jpg`,
  `docs/live-review-13/desk-volcanoes.jpg`,
  `docs/live-review-13/phone-volcanoes.jpg`,
  `docs/live-review-13/desk-timezones.jpg`,
  `docs/live-review-13/phone-timezones.jpg`.
- Search Paris. The dock says Satellite photo and the 3D button is
  blue. The Greenery card stays outlined. Up close the walls have a
  grid of windows, a lighter roof edge, and a darker base. On a phone
  the streets between the blocks are the photograph. On the laptop
  frame a stretch of the ground was still a flat colour. Near here is a
  chip on the phone and a card with Close on the laptop. Shots:
  `docs/live-review-13/desk-paris.jpg`,
  `docs/live-review-13/desk-paris-close.jpg`,
  `docs/live-review-13/phone-paris.jpg`,
  `docs/live-review-13/phone-paris-close.jpg`.
- Share view turns into "Link copied!" on a laptop, and the phone More
  menu shows those words on a light pill. Data sources leads with
  NOAA-20, a short fact, and Close. Data status shows 12 healthy and 2
  delayed, with Close. Shots: `docs/live-review-13/desk-share.jpg`,
  `docs/live-review-13/phone-share.jpg`,
  `docs/live-review-13/desk-sources.jpg`,
  `docs/live-review-13/phone-sources.jpg`,
  `docs/live-review-13/desk-status.jpg`,
  `docs/live-review-13/phone-status.jpg`.

## Live check, 13 December 2026 (fourteenth pass)

Checked on https://roamingeye.org while it served `index-D_8yXQEj.js`
(main `cb75f30e`, pages branch `Deploy cb75f30`), which includes #1465
through #1471. #1472 deployed after the last frame
(`index-CVmLdnfe.js`). Shots: `docs/live-review-14/`.

- A laptop at 1440x900 opens on the Americas in November 2026 greenery,
  with country pills for the United States, Mexico, and Brazil. A phone
  at 390x844 opens on Africa. The colour bar reads Barren, Some plants,
  Lush green. N, 3D, and Orbit here sit clear of the limb. On a phone
  the whole Earth still hides the country names. Shots:
  `docs/live-review-14/desk-home.jpg`,
  `docs/live-review-14/phone-home.jpg`,
  `docs/live-review-14/desk-welcome.jpg`,
  `docs/live-review-14/phone-welcome.jpg`.
- Today's Earth is a real satellite picture from Dec 12, with glare
  filled from Dec 11. The laptop north is ice and cloud. On a phone the
  same pole has a large flat teal wedge, and the date line is a hard
  cut on both sizes. Shots: `docs/live-review-14/desk-today.jpg`,
  `docs/live-review-14/phone-north.jpg`,
  `docs/live-review-14/desk-dateline.jpg`,
  `docs/live-review-14/phone-dateline.jpg`.
- Weather now says "Steady wind from the southeast, 9 miles an hour" on
  a laptop and was updated 8 minutes ago on a laptop and a phone. The
  trails show on the ocean. Cyclones draws Yani and one more mark (2 in
  the page). Data status says "2 storms on the map" and marks the saved
  storm file Delayed, newest data Nov 30. Active fires are orange hot
  spots, not a carpet. On a phone the fires dock cuts the pill and the
  sentence. Shots: `docs/live-review-14/desk-weather.jpg`,
  `docs/live-review-14/phone-weather.jpg`,
  `docs/live-review-14/desk-cyclones.jpg`,
  `docs/live-review-14/desk-status.jpg`,
  `docs/live-review-14/desk-fires.jpg`,
  `docs/live-review-14/phone-fires.jpg`.
- Borders are readable on desert, green land, and the ocean. The key
  says "Country borders and coasts". Quake rings keep a dark rim and the
  key is Shallow, Middle, Deep. Volcano triangles, plate lines, city
  dots, and local clocks (such as 8:12 am) read in plain words. Shots:
  `docs/live-review-14/desk-borders.jpg`,
  `docs/live-review-14/desk-quakes.jpg`,
  `docs/live-review-14/desk-volcanoes.jpg`,
  `docs/live-review-14/desk-plates.jpg`,
  `docs/live-review-14/desk-cities.jpg`,
  `docs/live-review-14/desk-timezones.jpg`.
- Search Paris or Tokyo. The dock says Satellite photo, the Greenery
  card is not outlined, and the 3D button is on. The ground is one olive
  colour, and Paris is split by a hard vertical cut. A phone search
  reached that dock, and the screenshot never returned. Shots:
  `docs/live-review-14/desk-paris.jpg`,
  `docs/live-review-14/desk-paris-close.jpg`,
  `docs/live-review-14/desk-tokyo.jpg`,
  `docs/live-review-14/desk-tokyo-close.jpg`.
- Ask the planet. Earthquakes today says 20 earthquakes of magnitude
  4.5 or larger in the last 24 hours, the biggest group around
  Indonesia, USGS, updated just now. Compare opens on Greenery, Nov
  2016 against Nov 2026. On a laptop the divider cuts the United States
  pill in half. A drawn region shows a chart that is still "Checking
  past years..." with the line stopping around 2014. Shots:
  `docs/live-review-14/desk-ask-answer.jpg`,
  `docs/live-review-14/desk-compare.jpg`,
  `docs/live-review-14/phone-compare.jpg`,
  `docs/live-review-14/desk-chart.jpg`,
  `docs/live-review-14/phone-chart.jpg`.
- The phone story card says "Saharan dust crosses the Atlantic" in
  full, on the dark page and the light page. Near here on a laptop
  shows three whole rows (Akagisan, Hakoneyama, Fujisan), each with its
  shape line. Settings in light and dark keep a filled Close and a
  pressed theme. The light-page pause mark on a phone is two readable
  bars. Share view says "Link copied!" on a laptop. On a phone the More
  menu is closed, so those words are not on screen. Data sources leads
  with NOAA-20. Data status shows 12 healthy and 2 delayed. Shots:
  `docs/live-review-14/phone-story.jpg`,
  `docs/live-review-14/phone-story-light.jpg`,
  `docs/live-review-14/desk-near.jpg`,
  `docs/live-review-14/phone-settings-light.jpg`,
  `docs/live-review-14/phone-save-light.jpg`,
  `docs/live-review-14/desk-share.jpg`,
  `docs/live-review-14/phone-share.jpg`,
  `docs/live-review-14/desk-sources.jpg`,
  `docs/live-review-14/desk-status.jpg`.

The live review 14 items are checked off under Done. What is still open is the August queue below.

## Live check, 13 December 2026 (fifteenth pass)

Checked on https://roamingeye.org while it served `index-COtxGKNI.js`
(main `75c5c5b9`, pages branch `Deploy 75c5c5b`), which includes #1472
through #1482. Shots: `docs/live-review-15/`.

- A laptop at 1440x900 opens on the Americas in November 2026 greenery,
  dark and light, with a thin blue limb and a quiet night sky. Country
  pills for the United States, Mexico, and Brazil are whole. A phone at
  390x844 opens on Africa. The colour bar reads Barren, Some plants,
  Lush green. The footer credit wraps "Open-Meteo" at the hyphen, and
  the info icon sits clear of those words. Shots:
  `docs/live-review-15/desk-home.jpg`,
  `docs/live-review-15/desk-home-light.jpg`,
  `docs/live-review-15/phone-home.jpg`,
  `docs/live-review-15/phone-home-light.jpg`.
- Search Paris, Tokyo, or New York. The dock says Satellite photo and
  "Esri, Maxar, and others", and the ground is a real satellite picture,
  not a flat olive or black field. Tokyo and New York show 3D blocks
  with varied heights on that photo. Paris at the same search altitude
  is streets and the Seine. On a phone the open satellite dock puts the
  info icon on the last word of that credit, in dark and in light.
  Shots: `docs/live-review-15/desk-paris.jpg`,
  `docs/live-review-15/desk-tokyo.jpg`,
  `docs/live-review-15/desk-newyork.jpg`,
  `docs/live-review-15/phone-paris.jpg`,
  `docs/live-review-15/phone-paris-light.jpg`.
- Today's Earth at a tilted north (lat 84) is ice and cloud on a laptop
  and a phone. The teal wedge is gone. The date line has no hard white
  gap. A faint vertical join remains, the same one the seam fix shipped
  with. Shots: `docs/live-review-15/desk-north.jpg`,
  `docs/live-review-15/phone-north.jpg`,
  `docs/live-review-15/desk-dateline.jpg`,
  `docs/live-review-15/phone-dateline.jpg`.
- Compare on a laptop puts THEN and NOW above the timeline. The United
  States pill is whole, to the left of the divider. Shot:
  `docs/live-review-15/desk-compare.jpg`.
- A drawn greenery region finishes "320 months (2000 to 2026)" with a
  plain low, average, and high, and "How this is measured" stays
  closed. Download CSV and Copy CSV are on the card, including on a
  phone. The line notes that NASA did not release Apr 2025. Shots:
  `docs/live-review-15/desk-chart.jpg`,
  `docs/live-review-15/phone-chart.jpg`.
- On a phone, Active fires shows the full "Satellite photo" pill and
  the sentence "Satellite photo, so the live marks stay easy to see."
  Share view closes More and shows one centered "Link copied!" pill, in
  dark and in light. Shots: `docs/live-review-15/phone-fires.jpg`,
  `docs/live-review-15/phone-fires-light.jpg`,
  `docs/live-review-15/phone-share.jpg`,
  `docs/live-review-15/phone-share-light.jpg`.

## Live check, 15 December 2026 (sixteenth pass)

Checked on https://roamingeye.org while it served `index-DH2yeeVS.js`
(main `c8ed0cc3`, pages branch `Deploy c8ed0cc`), which includes #1489
and #1490. The asset changed from `index-COtxGKNI.js`. Shots:
`docs/live-review-16/`.

- A laptop at 1440x900 opens on the Americas in November 2026 greenery,
  dark and light, with a thin blue limb and a quiet night sky. A phone
  at 390x844 opens on Africa. A wide Pacific hash on that phone snaps
  back to the same whole Earth. The colour bar reads Barren, Some
  plants, Lush green. The footer credit wraps "Open-Meteo", and the
  info icon sits clear of those words. Shots:
  `docs/live-review-16/desk-home.jpg`,
  `docs/live-review-16/desk-home-light.jpg`,
  `docs/live-review-16/phone-home.jpg`,
  `docs/live-review-16/phone-home-light.jpg`,
  `docs/live-review-16/desk-wide.jpg`,
  `docs/live-review-16/phone-wide.jpg`.
- An explicit wide view on a laptop (lat 0, lon -160, alt 2.6) holds
  the Pacific, blue water, a thin limb, and the Pacific Ocean pill.
  Shot: `docs/live-review-16/desk-wide.jpg`.
- Japan at country zoom (lat 36.5, lon 138.2, alt 0.38) keeps that hash
  on a laptop and a phone, dark and light. The sea is blue photograph
  water, not the black page. The greenery on the land stays sharp. A
  faint straight line still shows in the water, clearer on the phone.
  Shots: `docs/live-review-16/desk-japan.jpg`,
  `docs/live-review-16/desk-japan-light.jpg`,
  `docs/live-review-16/phone-japan.jpg`,
  `docs/live-review-16/phone-japan-light.jpg`.
- Paris at the city search is a satellite photo of the streets and the
  Seine. The dock says Satellite photo and the full credit "Esri,
  Maxar, and others". On a phone the info icon sits on the dock's top
  row and that credit is on the line under it, in dark and in light.
  The neighbourhood names on the phone are still all capitals with a
  black outline. Shots: `docs/live-review-16/desk-paris.jpg`,
  `docs/live-review-16/phone-paris.jpg`,
  `docs/live-review-16/phone-credit.jpg`,
  `docs/live-review-16/phone-credit-light.jpg`.
- Tokyo tilted with 3D on is the same satellite photo, and the
  buildings are stacks of plain blue-grey blocks. The names are still
  capitals, on the laptop and the phone. The phone credit is readable
  there too. Shots: `docs/live-review-16/desk-tokyo.jpg`,
  `docs/live-review-16/phone-tokyo.jpg`.

The phone credit item stays checked under Done. Neighbourhood names are
done. The tilted-city blocks item below is still open.

## Live check, 16 December 2026 (seventeenth pass)

Checked on https://roamingeye.org while it served `index-ZwZ9xXGL.js`
(main `7f893d29`), which includes #1492, #1493, and #1494. Desktop is
1440x900 on a fast link. Phone is 390x844, software WebGL, a 4x CPU
slowdown, and Chrome Slow 4G (150 ms, 1.6 Mbps down). The writeup and
the ranked list are in `docs/live-review-17/README.md`. Shots:
`docs/live-review-17/`.

- The first globe is a real planet. The slow phone curtain hid at about
  2.7 seconds with the words "Loading Earth…". The welcome then plays
  an older month over Africa (Apr 2024 on a laptop, Jul 2024 on a
  phone) while the note still says the newest data is Nov 2026. Shots:
  `docs/live-review-17/desk-cold.jpg`,
  `docs/live-review-17/phone-cold.jpg`.
- Typing Austin on the slow phone shows "Searching…" for 37 seconds,
  then two Oregon wildfires. On a laptop those rows appear in about 1
  second, and Enter flies to that fire. Shots:
  `docs/live-review-17/phone-search-wait.jpg`,
  `docs/live-review-17/desk-austin.jpg`.
- "where is it night right now" becomes "Go to It Night Right Now" and
  the globe stays put. "volcanoes" lists parks. "hurricanes" is renamed
  Cyclones. "Eiffel Tower" sits on a street address over Africa. France
  flies there and adds no sentence. Shots:
  `docs/live-review-17/desk-night.jpg`,
  `docs/live-review-17/desk-volcanoes.jpg`,
  `docs/live-review-17/desk-hurricanes.jpg`,
  `docs/live-review-17/desk-eiffel.jpg`,
  `docs/live-review-17/desk-france.jpg`.
- Play reaches the year 2000 in about 3 seconds, and the newest-month
  note stays. Two scrolls in land on unlabeled sand. Shots:
  `docs/live-review-17/desk-play.jpg`,
  `docs/live-review-17/phone-play.jpg`,
  `docs/live-review-17/desk-zoom-hold.jpg`.
- Share view does copy the link. The phone layer list uses plain names.
  Tapping "Earthquakes today" answers and moves to Russia. The phone
  picture under the dots is blocky. Shots:
  `docs/live-review-17/desk-share-ok.jpg`,
  `docs/live-review-17/phone-share-ok.jpg`,
  `docs/live-review-17/phone-layer-menu.jpg`,
  `docs/live-review-17/phone-ask-chip.jpg`.

The sea line and the Great Lakes were not rechecked. The tilted-city
item is still open. Pull request 1495 is parked.

## Open

The twentieth pass is what a first visit still trips after #1537
through #1542. The nineteenth-pass and seventeenth-pass items below
are still open unless a later pass checked them off.

- [ ] **Phone Explore clips Sunrise now.** On a 390px phone the row
      shows Countries, Fires burning in Chad, then only "Su" before
      Hide. The chip is still named Sunrise now, and a swipe can bring
      the rest into view, but the first screen does not say the whole
      name.

- [ ] **Phone search covers N.** Type Austin. The list sits on the
      north button. Shot: `docs/live-review-19/phone-austin.jpg`.
      Live Review 20 found the Austin list ending above N.

The seventeenth pass is what a first visit actually trips. The
tilted-city blocks item is still open. The faint sea line and the
black Great Lakes were not rechecked.

- [ ] **"Where is it night right now" becomes a fake place.** Type that
      sentence and press Enter. The box says "Go to It Night Right Now"
      and the globe stays on Africa. Shot:
      `docs/live-review-17/desk-night.jpg`.

- [ ] **"Volcanoes" does not show volcanoes.** The list is parks, a
      sanctuary, and a 1961 path at Tristan da Cunha. The Volcanoes
      switch in the side panel stays off. Shot:
      `docs/live-review-17/desk-volcanoes.jpg`.

- [ ] **"Hurricanes" is renamed Cyclones, and the note is about glare.**
      The picture does show one storm, Bertrand. The search text
      changes to Cyclones, and the corner says bright glare was filled
      from Dec 14. Shot: `docs/live-review-17/desk-hurricanes.jpg`.

- [ ] **The Eiffel Tower never gets a turn.** The row is a full street
      address, and the globe stays on Africa. A second try showed no
      row for 12 seconds. Shot: `docs/live-review-17/desk-eiffel.jpg`.

- [ ] **The first screen is a lesson about an old month.** The welcome
      plays over Africa in 2024 while the note says the newest data is
      Nov 2026. The three tries read like homework. On a phone the card
      covers the lower half. Shots:
      `docs/live-review-17/desk-cold.jpg`,
      `docs/live-review-17/phone-cold.jpg`.

- [ ] **Scrolling in leaves you in unlabeled sand.** Two scrolls switch
      the dock to Satellite photo, hide the time bar, and show sand
      with no place name. It is still a soft photo 12 seconds later.
      Shots: `docs/live-review-17/desk-spin.jpg`,
      `docs/live-review-17/desk-zoom-hold.jpg`.

- [ ] **The controls assume a specialist.** The side panel, the footer
      of office names, and the phone … menu (Find software, Picture
      style, Copy picture link) sit on top of a first visit. The
      earthquake sentence says "magnitude 4.5" and "USGS". Shots:
      `docs/live-review-17/desk-cold.jpg`,
      `docs/live-review-17/phone-share.jpg`,
      `docs/live-review-17/phone-ask-chip.jpg`.

- [ ] **A tilted city is stacks of plain blocks.** Search for Tokyo or
      New York, wait for the satellite photo, then press 3D. The
      buildings are blue-grey boxes. They are not pictures of the real
      walls and roofs. The ground photograph under them is fine.
      Pull request 1495 is parked. Its phone shot of Tokyo with
      Greenery on was a black screen. Shots:
      `docs/live-review-15/desk-tokyo.jpg`,
      `docs/live-review-16/desk-tokyo.jpg`,
      `docs/live-review-16/phone-tokyo.jpg`.

- [ ] **A faint straight line still crosses the Sea of Japan at country zoom (#lat=36.5&lon=138.2&alt=0.38), roughly where two photo tiles meet.**

- [ ] **The Great Lakes are black at country zoom.** Open Greenery over
      the United States (lat 39, lon -98, altitude 0.85 on a laptop,
      0.7 on a phone) and wait for the tiles. The lakes are black
      shapes with a pale jagged edge. The open ocean stays blue. This
      is missing water colour, separate from the faint lines in the
      sea. Shots: `docs/shots/earth-gap-2/before-desk-us.jpg`,
      `docs/shots/earth-gap-2/before-phone-us.jpg`.

## Still open from the August queue

Checked against `main` on 2026-12-08. These are lower than the open items
above: a first visit does not trip them. The long writeups that used to live
here are folded into one line plus how they were checked. Not re-measured
in the second live pass.

- [ ] **8. Land-cover freshness is still a yearly hand check.** The pin in
      `src/lib/timeline.ts` is January 2024. GIBS DescribeDomains for
      `MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual` on 2026-12-08 returned
      `2024-01-01/2024-01-01/P1Y` (window asked from 2023 through 2027). No
      bump is due. Check again when a new year appears.

## Dropped this pass

- **A phone held upright should open the panel folded.** Fixed. `applyCollapsed`
  in `src/main.ts` now folds whenever the width is 540px or less, not only
  when the height is under 460px. The live phone at 390x844 opened on a short
  timeline bar (about 98px), not the old half-screen panel.

- **The fold control is covered by the draw button on a short window.**
  Dropped. `#draw` now lives in the top-right actions pill (`nav#actions` in
  `index.html`, "one pill of view actions" in `src/style.css`). It no longer
  shares the bottom corner with `#hud-collapse`. Not re-hit-tested at 310px
  of height.

- **The note that the panel can fold, and the question of folding it on a
  tall phone.** Dropped as a status note. The fold shipped, and the tall-phone
  default is the item marked fixed above. The leftover question was item 9,
  now checked off under Done.

## Done

<!-- The shipping PR moves its item here, with the PR number. -->

- [x] **Search and place cards for everyday tries.** A searched city,
      landmark, country, or wonder now opens with local time, weather or
      a plain fallback, one short line about the place, and See it over
      time, Share this spot, and Save postcard. Surprise me and Discover
      wonders keep Another surprise, Share this spot, and See it over
      time on the card. Phone Discover now stops above N, Whole Earth,
      and Orbit here. The entry stayed under 50 kB gzip. (#1542)

- [x] **Phone Discover covers Whole Earth and Orbit here.** The Discover
      menu on a 390px phone now ends above N, Whole Earth, and Orbit
      here. (#1542)

- [x] **Loop 3 HUD and aurora framing polish.** On a 1440 laptop, Hide
      sat on Draw after Countries joined Explore. From 1280px through
      1599px the Explore row now drops under the actions pill, so
      Countries, Fires burning in Chad, Sunrise now, and Hide stay
      clear. On a 390px phone the Texas pill sits above the Greenery
      dock, the top bar shows Measure, Save, Places, and Share, and
      Northern Lights opens pulled back and tilted on the oval. (#1541)

- [x] **Loop 2 activation and shareability for the Dec 20 everyday tries.**
      Explore chips, Discover, Surprise me, Tours, and What's here now
      count toward activation. Share this spot, Share this tour, and Save
      postcard use the phone share sheet or a copied link. Tours and
      wonders open from `#tour=` and `#wonder=`. The entry stayed at
      42.6 kB gzip. (#1540)

- [x] **Phone Austin search stacked the place card on the 20 year history, and a laptop search put that card on the layer panel.** (#1539) The place card and the history card now keep separate slots on a 390px phone and a 1440px laptop, clear of the timeline. Near here starts under Explore so its title stays whole. What's here leaves a gap beside 3D. The Wonders list stops above the laptop timeline and stays shorter on a phone. Save postcard keeps one Close button, and Escape still closes it.

- [x] **The date often stays on Jul 2026 after Close.** Several first
      loads still showed Jul 2026 and "5 months behind". Cold loads now
      open on Nov 2026, and the lag line waits until capabilities
      settle. (#1537) Shots: `docs/live-review-19/desk-home.jpg`,
      `docs/live-review-19/phone-home.jpg`.

- [x] **Laptop welcome hides Explore.** On 1440x900 the welcome card
      squeezed the Explore row to 60px, the chips vanished, and Hide
      sat on Draw. The welcome line also wrapped onto Close, and the
      sunrise chip was cut. Explore now drops under the welcome card,
      the line stops at "Try a place.", and the sunrise chip says
      Sunrise now. (#1535) Shots: `docs/live-review-19/desk-cold.jpg`,
      `docs/live-review-19/desk-home.jpg`.

- [x] **A cold phone took longer to show the first globe after the new Discover tries.** Live Review 18 measured 2.4s on the live site, with eager JS at 228.0 kB gzip and the entry at 42.6 kB. Discover drawers, games, and their large lists now load when that try opens or when Discover opens. The first image starts, the globe draws, and the curtain can lift before the rest of the page is wired. A local Fast 4G phone median moved from 1.8s to 1.5s. The entry is 42.8 kB gzip and eager JS is 228.2 kB. (#1534)

- [x] **Search for a home town waits, then offers a wildfire.** Type
      Austin. On a slow phone the list says "Searching…" for 37
      seconds, then shows wildfires in Clackamas, Oregon. On a laptop
      those rows appear in about 1 second, and Enter flies to that
      fire instead of Austin, Texas. "Search all places" does list the
      Texas city, plus a row that says "NDVI +15%". (#1524) Shots:
      `docs/live-review-17/phone-search-wait.jpg`,
      `docs/live-review-17/desk-austin-list.jpg`,
      `docs/live-review-17/desk-austin.jpg`.
      Live Review 18 still listed the Oregon fires first. When those
      fire rows are the only local match, the box now asks the world
      geocoder, and Austin, Texas ranks above those fires.

- [x] **A country search only flies there.** Search, Explore, and More
      now open a Country Card with the flag, region, capital, local
      time, population, languages, money, and a short everyday fact.
      Fly to capital, Next country, and Random country sit on the card.
      The fact list stays in a lazy chunk. (#1521) Shot:
      `docs/live-review-17/desk-france.jpg`.

- [x] **Cinema mode hides the controls and glides across Earth views.**
      One tap in More, or a search for cinema mode, screensaver, or
      full screen globe, fills the window with the globe. Sixteen
      curated views pause, then glide on, with a short caption and a
      small Pause, Next, Previous, and Exit pill. Escape puts the
      usual controls back. The player loads only when asked. (#1513)

- [x] **Surprise me flies to a curated Earth wonder.** A Surprise me
      button sits next to search on a laptop and on the phone search
      row. The lazy deck holds 40 places, shuffles without repeating
      until the cycle ends, flies there with a tilt, and opens a compact
      Wonder Card with Another surprise, Share this spot, and Close.
      (#1504)

- [x] **Pressing play jumps to the year 2000 while the note still says
      the newest month.** (#1497) Play at the newest month starts about
      two years back and moves forward. The freshness note hides while
      it plays, and during the welcome. The welcome stays on the newest
      month. Shots: `docs/shots/plain-controls/`,
      `docs/live-review-17/desk-play.jpg`,
      `docs/live-review-17/phone-play.jpg`.
- [x] **The first half minute had a story and three searches, and nothing happening on Earth right now.** (#1498) A small Explore row offers live highlights the app already knows: a storm, fires, and where sunrise is crossing. A storm flies close enough to show the cloud swirl, keeps those clouds in the daily photo, and draws a short gold arrow for the heading. Fires turn on the daily photo. Sunrise flies to the day and night line on the shaded map. The globe drifts slowly until you touch it. On a phone the chips are one row under the search field, clear of "Ask the planet", and the drag hint is a short toast. On a desk the Explore label stays off the Satellite date. Hide removes the row. The row loads after the first picture. Shots: `docs/shots/first-visit/`.

- [x] **City names are shouted in capitals and sit on the streets.** (#1494)
      Neighbourhood names use mixed case, a thin halo, and a size that
      follows the place: a district is larger than a quarter, which is
      larger than a small block. Rivers stay italic in a soft blue-white.
      A city shows a handful of names, clear of each other and of the
      panels, on a laptop and on a phone. Country names on the wide globe
      are unchanged. Shots: `docs/shots/city-labels/`.

- [x] **The night side of a colour map was as bright as noon.** (#1492) The
      default globe now keeps a light night on colour maps, so Asia at
      local midnight is dark green instead of the daytime legend
      colour, and city lights show when the whole night side is in
      view. Empty water on that map is filled with the same sun, so the
      night sea goes dark with the land and the day photograph stays.
      They fade out once you are close enough that a light would
      turn into a white blob. The day side, such as the United States
      at noon, stays the legend colour. A deeper night is still the
      settings switch. Shots: `docs/shots/earth-gap-2/`.

- [x] **Faint straight lines show in the sea at country zoom.** (#1493) The hard
      brightness step the first blend painted across the Sea of Japan is gone.
      Open water beside the join stays close to the photograph, on a phone and
      on a laptop, and the vertical line left of Honshu is smaller. The sea
      stays blue and the greenery stays sharp. Shots: `docs/shots/sea-seams/`.

- [x] **The phone photo credit hides its last word under the info icon.** (#1489)
      On a phone, Satellite photo keeps the info icon on the top row and
      puts "Esri, Maxar, and others" on the line under it. The words stay
      full size, in dark and light, at 360, 390, and 430px. The footer
      credit is unchanged. Shots: `docs/shots/phone-credit/`.

- [x] **A city search says Satellite photo and the ground is a flat colour.** (#1482) Search Paris or Tokyo and the dock says Satellite photo. The ground is the satellite picture: streets, the Seine, and the Tokyo moat and palace gardens, not one olive fill. Paris is no longer split into a pale half and a near-black half. A phone search renders the same streets. Shots: `docs/city-search-ground-preview/`.

- [x] **Today's Earth still shows a flat teal wedge at the phone north pole, and a hard cut at the date line.** (#1479) The far side of the polar cap is drawn with the rest of the cap, so the teal base colour no longer shows through. The date line eases brightness across a few degrees, and a missing fine tile stays on its parent until both sides are ready, so the white gap and the straight cut are gone. Shots: `docs/todays-earth-seam-preview/`.

- [x] **From the city view, 3D blocks were one grey colour and the city ended in a hard line.** (#1478) Sunlit faces stay warm and shaded faces stay cool, roofs vary (slate, clay, gravel, a dark membrane, a planted terrace), and a tall tower reads cooler than a row. The far blocks fade into the photo before they stop. A raised slab draws as a thin deck, and a bridge glow is narrower. Shots: `docs/city-3d-upgrade-preview/`.

- [x] **On a phone, Active fires cuts the dock sentence.** (#1476) The pill now reads "Satellite photo" and the line under it reads through to "easy to see." The date and the source name stay inside the dock. Quake keys, the wind sentence, storm notes, and the greenery border note were checked at 390px. Shots: `docs/phone-fires-share-preview/`.

- [x] **On a phone, Share view leaves no confirmation on screen.** (#1476) A successful copy shows "Link copied!" in a pill on the page, in dark and light, and the live region still says "Link copied". A desktop copy still uses only the button pill. Shots: `docs/phone-fires-share-preview/`.

- [x] **A drawn history chart stops around 2014 while it is still checking past years.** (#1477) A drawn Greenery chart starts at the newest year and finishes through the latest month. While it loads, the card names the year. One missing year stays a gap and the rest of the line keeps going. Shots: `docs/history-chart-preview/`.

- [x] **Compare slices the United States name.** (#1475) On a laptop, Compare opens on Greenery, Nov 2016 against Nov 2026. The date badges now sit above the timeline, and a country or ocean name that would cross the line moves wholly to one side. The United States pill stays whole. On a phone the badges stay in the gap above the globe. Shots: `docs/compare-label-preview/`.

- [x] **State and province lines show up too early, and a phone is a mesh.** (#1474) Country coasts stay as they were. State lines stay off on the Europe and North Africa view, and a narrow screen waits longer still. They come in thinner once a state is large enough to read, and county lines wait until the view is inside one state. Shots: `docs/borders-declutter-preview/`.

- [x] **From orbit the Earth was a flat disc with a thick blue ring.** (#1472) The day limb is now a thin blue line, pale at the outer edge, and the light page uses a wider, quieter halo with the stars off. The night sky keeps a few faint stars. The ocean and the daily photo darken slightly toward the edge so the sphere reads as round, and the colour maps stay even. Shots: `docs/globe-atmosphere-preview/`.

- [x] **Borders were a faint grey trace, and the note said "on the data".** (#1471) Country lines now keep a dark edge so they stay readable on bright land, dark ocean, and a satellite photo, without turning into a heavy stroke. Country and ocean names sit in a dark pill and skip a neighbour they would cover. The key and the button say "Country borders and coasts". Shots: `docs/borders-preview/`.

- [x] **Weather now and Cyclones do not match Data status.** (#1470) Weather now was drawing a wind file from 2 Dec and saying the feed was 9 days old. Cyclones was reading an empty storm file from 30 Nov. Data status counted forecast rows on the live map, so it said 5 storms while the map had 3. Weather now asks for a live forecast when that saved grid is older than the window Data status uses, and the card says that age. Cyclones reads the same hurricane map as the Tropical cyclones row, with the same edit time, and both count each storm once. The saved files stay listed as delayed, and those rows say the globe is using the live sources. Shots: `docs/live-feed-card-preview/`.

- [x] **A city search leaves the Greenery card selected.** (#1470) Search Paris and the dock says Satellite photo. The Greenery card no longer keeps the blue outline, on a desktop or on a phone. A layer change from a link, a question, or a story still highlights that layer's card. Shots: `docs/live-feed-card-preview/`.

- [x] **On a phone, a long story title was cut off.** (#1468) The collapsed card said "Saharan dust crosses the Atlan..." because "Step 2 of 4" shared the title row. The pill now sits on its own line and the title uses the full width. Back, Next, and Exit stay 44px, and the card stays clear of the timeline. The desktop card is unchanged. Shots: `docs/story-title-phone-preview/`.

- [x] **Earthquake and city markers were hard to read, and their cards spoke in codes.** (#1467) Earthquake rings now keep a dark rim so they show on green land and on the ocean. The key says Shallow, Middle, Deep, and Light to moderate, Moderate to strong, Strong to major. A quake card says the size in words, how long ago, and how deep, with no clock code. A city card says about how many people live there, and the local time without a UTC code. City names sit in a dark pill and skip a name that would cover a larger one. Close is a filled pill. Shots: `docs/quake-city-cards-preview/`.

- [x] **Stories read like a control panel, and the stop count was "2 of 4".** (#1466) The list and the playing card now use everyday sentences. The card says "Step 2 of 4". Back, Next, and Exit are pills, 44px on a phone, and a click does not leave a ring. The plate is solid in dark and light, and it stays clear of the name, the search, and the timeline. Shots: `docs/stories-warm-preview/`.

- [x] **Active fires covered Africa from far away, and Today's Earth had a faint line at 180 degrees.** (#1464) From a wide view the hot spots are now small pinpoints, so the coast stays visible, and they grow as you move closer. The daily mosaic crossfades where the left and right edges meet, including through the winter north pole. The ice fill is unchanged. Shots: `docs/fire-seam-preview/`.

- [x] **Settings used technical names, and a phone sheet washed the words out.** (#1461) Appearance, Day and night sunlight, picture styles, and the globe switches now use plain words. Light and Dark both keep a strong pressed state. The phone sheet is solid and Close is a filled button. Shots: `docs/settings-preview/`.

- [x] **Up close, Paris walls are still plain grey blocks.** (#1459) Search Paris and zoom in. The walls now have window bays, a darker ground floor, and a light edge along the roof, and neighbouring blocks are not one colour. Roofs have a little grain and a rim, and the base sits darker on the photo. From the city view the fine windows fade out, so the wide picture stays clean. Tokyo's towers keep their height, and the 3D button stays blue. Shots: `docs/city-facade-preview/`.

- [x] **Then and now opens on the same month on both sides.** (#1458) Compare now opens on an earlier date. A long record, such as Greenery, opens about ten years back, so the badges say Nov 2016 and Nov 2026 and the two halves of the globe differ as soon as the split appears. A shorter record opens on its earliest step, and a record under a year opens about six months back. The bar still moves either side. Shots: `docs/compare-dates-hud-preview/`.

- [x] **A zoomed laptop view covers the RoamingEye name with the coordinates.** (#1458) The coordinate line now sits under the wordmark, and Near here and the Greenery chart drop below that line. On a phone the line sits under the search. The name stays fully visible. Shots: `docs/compare-dates-hud-preview/`.

- [x] **Weather now, Cyclones, and Active fires were hard to read.** (#1457) Wind now says the strength and the direction in plain words, and the trails stay visible on the ocean. A storm card says the wind and where the storm is headed, and the gold path and the pale area show on the photo. Hot spots read as orange dots. Close is a button that does not keep a ring after a click. Shots: `docs/live-layers-polish-preview/`.

- [x] **A cold phone was slower to show the first globe, and the first script was nearing its size cap.** (#1455) The home picture is unchanged. Compare, Share view, earthquakes, sharper imagery, and the close-up chip load when they are used, so the first script is 39.1 kB gzip and a phone reaches the globe in 1.6s. Shots: `docs/entry-trim-preview/`.

- [x] **The winter north of Today's Earth is an empty dark circle.** (#1454)
      Look north on Today's Earth. The pole now shows ice, land, and cloud
      from an older sunlit day, and the edge fades instead of ending in a
      torn ring. The south ice cap is unchanged. Shots:
      `docs/winter-pole-preview/`.

- [x] **Ask the planet opened on a wall of tiny chips, and the list sat on the picture panel.** (#1453) An empty box now offers five plain starters, then the stories. On a wide screen the list sits on the map, clear of the logo and the picture panel. On a phone it leaves N, 3D, Orbit here, and the dock on screen. A question the globe cannot answer says so in plain words, and Close is a button that does not keep a ring after a click. Shots: `docs/ask-polish-preview/`.

- [x] **A dark needle sticks up in the Paris city view, and close-up roofs look blue-grey.** (#1452) Search Paris. Thin parts and a boosted height no longer extrude into a spike, and a real tower stays tall. Close up, courtyard roofs are a warmer stone that sits with the photo. The tree-lined boulevard still shows in the satellite picture. Shots: `docs/city-spike-fix-preview/`.

- [x] **Share view, Data sources, and Data status were harder to read than the globe.** (#1451) Share view now says "Link copied!" on a light pill, and on a phone the More menu stays open so that line is on screen. Data sources and Data status say Close on a 44px button. A click does not leave a blue ring. Tab still shows it. Status words stay on one line, and the long catalog names sit behind Official names. Shots: `docs/modals-polish-preview/`.

- [x] **A story never said which stop you were on, and Next jumped to another tour.** (#1449) The card now says "1 of 4". Back and Next step through the stops, and Exit and Close stay easy to see. The words name the places in plain language. On a phone the strip sits above the timeline, and the story list no longer lets the credit line show through. Shots: `docs/stories-polish-preview/`.

- [x] **The Then and now line ran through the logo, the search, and the timeline.** (#1447) The split now starts under the search and stops above the timeline. The badges say Then and Now, with the picture name and the month. On a phone, Done sits beside More and closes the comparison. Dragging the line leaves the map where it is. Shots: `docs/compare-polish-preview/`.

- [x] **The winter polar cap is a jagged teal band.** (#1446) Ask how many earthquakes today when the view looks north, for example toward Japan. Where the daily photo stops for polar night, the picture now fades into a dark blue night instead of a bright teal edge. Clouds stay bright, land keeps its colours, and the quake marks stay on the picture. Shots: `docs/polar-blend-preview/`.

- [x] **City buildings are still plain boxes.** (#1444) Search Paris and zoom in. Close up, the walls have floor lines and a roof edge, in a grey that sits with the photo. From the city view each block keeps a shaded face and a thin parapet. The dark line that cut through central Paris is gone. Search Tokyo the same way. The towers stay solid and shaded. Shots: `docs/city-arch-preview/`.

- [x] **A drawn close-up is striped like blinds, and a cloud fill is a grey block.** (#1443) Draw a region over the Amazon and choose See this area close up. The sharp photo still fills the laptop and the phone. The horizontal light and dark bands are gone, and a grey cloud fades into the forest instead of ending in a hard rectangle. Some cloud can still be in the picture. Shots: `docs/closeup-bands-fix-preview/`.

- [x] **The first earthquake question tells you to slide through the years.** (#1442) Ask "how many earthquakes today". The year sentence stays off a one-day dock and Today's Earth, and it comes back only when a multi-year slider is on screen and can be moved. The station card's Close button no longer draws a blue box when the card opens from a question. Tab still shows the ring. Shots: `docs/quake-hint-preview/`.

- [x] **Today's Earth ocean is still a flat grey, with faint sun-glint streaks.** (#1441) The home globe and "how many earthquakes today", on a laptop and on a phone. Pale streaks on the water are filled, and deep water reads as a dark blue. Clouds stay white, land keeps its colours, and the quake marks stay on the picture. Shots: `docs/ocean-glare-preview/`.

- [x] **A laptop close-up still has a straight pale band.** (#1440) The sharp photo now fills the laptop edge to edge. The pale band down the right of the forest and the darker edge beside the panel are gone. The phone picture stays one continuous photo. Some cloud can still be in the picture. Shots: `docs/closeup-polish-preview/`.

- [x] **The station path is a thick band, and it runs under the side panel.** (#1437) Ask "where is the ISS now". On this pass the path was a heavy pale-blue ribbon, and on a phone the station card sat in the same row as 3D and Orbit here. #1437 merged after those shots. It draws a thin line that narrows, and lifts Orbit above the card. The shots here are the old band. Shots: `docs/loop-review-11-preview/desk-iss.jpg`, `docs/loop-review-11-preview/phone-iss.jpg`.

- [x] **Paris buildings stop in a hard circle, and Tokyo's rim is pale scraps.** (#1438) Search Paris and wait for the streets. The blocks now continue into the surrounding neighbourhoods and thin out as whole buildings, so there is no round cutoff and the walls are not speckled. Search Tokyo the same way. The towers at the edge stay solid instead of breaking into pale fragments. The 3D button stays blue while that view is tilted. Shots: `docs/city-polish-preview/`.

- [x] **A laptop close-up still ends in a flat green strip.** (#1432) Draw a region over the Amazon and choose See this area close up. The left green strip and the hard line above the dock are gone, and the photo fills the laptop and the phone. A straight pale band on the right of a laptop forest is still open. Shots: `docs/loop-review-11-preview/desk-study.jpg`, `docs/loop-review-11-preview/phone-study.jpg`.

- [x] **The laptop station card says NORAD 25544.** (#1436) Ask "where is the ISS now". The laptop card now leads with International Space Station, then the height, the speed, and the water, for example "440 km up, moving at 27,500 km/h, over the Atlantic Ocean". The catalog number stays behind Details. The phone line is the height and the speed. Shots: `docs/iss-path-preview/`.

- [x] **The station's path looks like a scratch on the photo.** (#1436) The same question. The path is a soft blue glow that fades behind the station, with an arrow ahead, a small station icon, and the words "ISS path, next 90 min". A quake's country name steps off its red mark. Shots: `docs/iss-path-preview/`.

- [x] **The named earthquake group has no marks, and the phone says the Pacific.** (#1435) Ask "how many earthquakes today". The discs are back on the clouds at the place the card names, for example Papua New Guinea, on a laptop and on a phone. The phone card uses that same place, not a tighter group and not the Pacific. The glare fill from the day before stays. Shots: `docs/quake-marks-restore-preview/`.

- [x] **Paris is a flat photo, and Tokyo's towers are pale ghosts.** (#1434) Search Paris and wait for the streets. The blocks from the footprint data now stand with solid walls and roofs, tall enough to read as a city. The palace gardens stay open. Search Tokyo the same way. The towers are solid and shaded, not pale see-through boxes. A footprint with no measured height stays flat when it is a shed or a garden. Shots: `docs/city-buildings-preview/`.

- [x] **Today's picture is cut by pale vertical stripes, and one side is brighter.** (#1433) Ask "how many earthquakes today" or "where is the ISS now". Pale glare on the water is filled from the day before when that day was open ocean. Bright cloud and coloured land stay. Grey high-latitude land is darkened so the top of the phone is not a flat wash. The dock says the day and that glare comes from the day before. The hard tile cuts stay gone, because each pixel is matched on its own. Shots: `docs/today-stripes-preview/`.

- [x] **A drawn close-up still has a soft edge, a seam, and a hazy photo.** (#1432) The photo now fills the laptop and the phone, a tilted seam is blended into the ground beside it, a flat hazy pass is a little crisper, and the white scrap in the phone corner is gone. Shots: `docs/closeup-seamless-preview/`.

- [x] **The earthquake group the card names is one faint mark.** (#1431) Ask "how many earthquakes today". The marks now sit on the clouds with a dark outline, sized by magnitude, and the place the card names is labeled. On a phone the card and the picture name that place, for example around Papua New Guinea, instead of the Pacific. Shots: `docs/quake-group-preview/`.

- [x] **Canada's smoke summer is a speck over Quebec.** (#1430) June 2023 now shows the plumes over Quebec and Alberta, and the drift toward New York, with soft edges. Quiet land stays the photo. The story sentence says this view shows thinner smoke too, and the bar still runs from 0 to 0.9. The plain Smoke and dust view of June 2020 keeps the Atlantic plume. Shots: `docs/canada-smoke-preview/`.

- [x] **Smoke is a light tan wash, and the thick plumes barely show.** (#1428) June 2023 now leaves near-zero air clear, so the United States and the quiet parts of Canada show the land. The plumes over Quebec and northern Alberta are a darker brown, and the edges stay soft. A June 2020 Smoke and dust view keeps the Atlantic plume and does not tint the whole continent. The year slider, the colour bar, and the sentence stay on their own rows. Shots: `docs/smoke-contrast-preview/`.

- [x] **Smoke looks like an orange shape, and the laptop key covers the years.** (#1427) Canada's smoke summer and the Smoke and dust view now fade with the haze. Thin smoke is a pale yellow you can see through, and thick smoke is a deep brown. The edge is soft. On a laptop the year slider, the colour bar, and the sentence each have their own row. The phone bar is unchanged. Shots: `docs/smoke-haze-preview/`.

- [x] **A laptop close-up is still white rectangles and swath bands.** (#1426) On a laptop the drawn photo showed big white cloud blocks, straight swath edges, and the blue box line. The close-up now keeps the least cloudy pixel from the clear days of the month, feathers a straight swath, and hides that line once the photo is up. If some cloud is left, the banner still says so. The phone photo stays a clean picture. Shots: `docs/closeup-cloudfree-preview/`.

- [x] **Canada's smoke summer is a cream ball, and the smoke is hard to see.** (#1425) June 2023 and the Smoke and dust view now leave clear air transparent, so land and ocean show through. Yellow is a light haze and brown is thick smoke or dust. The key still runs from 0 to 0.9. Shots: `docs/smoke-story-visible-preview/`.

- [x] **Today's picture tears into straight cuts.** (#1424) A missing satellite pass is black in the daily photo, so the blue globe showed through as a hard straight edge. That black is now filled from the previous day when that day has a picture there. Small black specks are painted over, and a hole that is still empty fades into the base map. A brightness step between two real passes is left alone, because shifting it cut a new line through the clouds. Shots: `docs/today-seams-preview/`.

- [x] **A laptop quake answer names a place and looks at the open ocean.** (#1423) Ask "how many earthquakes today". The camera frames the group the card names, in the open area left of the side panel, with the place name readable and the discs apart. A phone group that was already framed stays there. Shots: `docs/quake-frame-preview/`.

- [x] **A story opened after an earthquake question keeps the quake key.** (#1422) Ask about earthquakes, close the card, then open Canada's smoke summer. The story now clears that key, the faint dots, and the true-colour photo the answer borrowed. Close leaves the haze key and no quake marks. Shots: `docs/story-clears-ask-preview/`.

- [x] **On a phone, a quake answer shows no place names, and some marks are cut off.** (#1421) Ask "how many earthquakes today". Country and sea names stay readable on the true-colour Earth, for example Indonesia and Australia on a phone and the Pacific on a laptop. The counted marks are flat glowing discs in the band above the pill and below the card. The laptop still names the same group, for example around Papua New Guinea. Shots: `docs/phone-quake-labels-preview/`.

- [x] **Paris buildings are a near-black carpet with a hard edge.** (#1420) Walls now keep the satellite picture after dark, and a low roof stays a touch cooler than the wall. Each short block takes one sun so neighbours separate. The loaded square fades out before its flat side, so the default Paris view has no straight cut. Tokyo's towers still shade by face. Shots: `docs/paris-tone-preview/`.

- [x] **Smoke and dust is a blurry stain with a hard block.** (#1419) Open Smoke and dust on June 2020, over the Atlantic. The plume was an orange wash, and a dark rectangle sat on the West African coast. The globe now shows the plumes with soft edges, and the colour bar matches. The darkest colour is every column at 0.9 or above. Shots: `docs/smoke-crisp-preview/`.

- [x] **A drawn close-up is still a broken photo.** (#1418) On a laptop the photo sat in the middle of the open screen and the true-colour ground around it was a blur. Cloud was a hard white rectangle. The photo now fills the open screen, on a laptop and on a phone, with a small margin, and the edge fades into a sharper base. Where the clearest day still has cloud, tile seams are blended, and a second clear day that was already loaded fills those pixels. The banner says so in plain words. Shots: `docs/closeup-fill-2-preview/`.

- [x] **City blocks are tinted boxes with no roofs.** (#1416) Buildings now come from Overture Maps, which has the Paris footprints OpenFreeMap left out. If that archive does not answer, the square falls back to OpenFreeMap. A low simple block grows a hip roof, and every roof is a darker shade of the photo. A footprint with no measured height stays on the photo, so a 12 m guess does not hide the towers. The palace gardens stay open. Shots: `docs/paris-buildings-preview/`.

- [x] **An earthquake answer hides the quakes it counted.** (#1415) Ask "how many earthquakes today". The counted quakes are large glowing marks sized by magnitude. One from the last hour pulses, and the biggest wears a soft ring. A live answer (quakes, fires, storms, the station) shows the plain true-colour Earth until Close, which puts the previous picture back. On a phone the sheet folds to one line while the answer is open, and the time bar and the keys are one tap away. Shots: `docs/ask-live-markers-preview/`.

- [x] **On a phone, an earthquake answer crushes the time bar.** (#1414) Ask "how many earthquakes today". The layer pill keeps Greenery, the month stays clear of the play button, and the quake key sits in two short rows under the time bar. The card names the group the camera shows, for example around Indonesia, instead of telling you to turn the globe. Shots: `docs/phone-quake-sheet-preview/`.

- [x] **A drawn close-up still leaves the chart up.** (#1413) On a laptop the Greenery chart folds to a small chip during a close-up, and Near here does the same so it does not cover the photo. Closing the close-up opens the chart again. If the day is mostly cloud, the banner names the clearest recent day already fetched, in plain words. Shots: `docs/closeup-chart-preview/`.

- [x] **A close-up photo does not cover the view.** (#1411) Draw a box on the Amazon and choose See this area close up. The photo now fills the open screen, on a laptop and on a phone, with a small margin. Around it the globe shows the ordinary satellite picture, not a black field and not the Greenery colours. Shots: `docs/closeup-fill-preview/`.

- [x] **A story opened while the station is followed stays on the station.** (#1410) Asking where the station is, then opening Canada's smoke summer, now lets the station go. The follow card hides, the orbit line goes with it, and the story frames Canada. A tour, an Ask fly-to, or a city search does the same. Following the station while a story plays ends the story. Shots: `docs/story-station-preview/`.

- [x] **A drawn close-up stays grey, and the dock still says Greenery.** (#1409) The clearest pass was already kept, and the picture stayed hazy because the satellite JPEG uses a flat stretch. A hazy pass now gets a contrast lift, and a colourful day, a dark forest, and bright sand stay as drawn. A stair or a black notch fades at the rim, and the Greenery map shows where there is no photo. While the close-up is open the dock says "Satellite photo" and the month, and the year slider and the greenness scale stay hidden on a phone and a laptop. Closing it restores Greenery. The chart stays open. Shots: `docs/study-edges-preview/`.

- [x] **Searching a city shows grey blocks instead of buildings.** (#1408) At 1440x900, Tokyo's blocks take a colour from the satellite photo under each footprint, with a soft sun shade, and a new block fades in. Paris still shows only a scatter: the zoom-14 tiles are mostly tiny footprints or courtyard outlines marked hidden in 3D, and zoom 15 is empty, so those street walls were not invented. Shots: `docs/city-buildings-preview/`.

- [x] **Under Satellite photo, the dock is a wide empty bar that says the name twice.** (#1408) On a laptop the bar shrinks to the pill and one line, "Esri, Maxar, and others". The pill still says Satellite photo, once. A phone keeps the full-width sheet. Shots: `docs/city-buildings-preview/`.

- [x] **The first script was full, so every new feature had to squeeze.** (#1406) The entry chunk was 50.0 kB gzip against a 50 kB cap. Charts, Draw region, the hover readout, and the freshness probe now load after the first globe, and the first page does not preload them. The entry is 43.8 kB gzip. The home picture is the same. A cold phone load still hides the curtain at 1.8s. Shots: `docs/entry-trim-preview/`.

- [x] **The close-up of a drawn region is white cloud, with a stair-step edge and a black cut.** (#1404) Neighbouring passes already filled the box, and the picture kept the cloudy pixels, a stair-step edge, and a black cut. The close-up now keeps the least cloudy real pixel from the month, including Landsat where it helps, blends the seams, and smooths a thin stair-step. A part with no clear picture still says "Cloud or no photo for part of this area on this day". On a phone, Near here stays a small chip. The desktop card is unchanged. Shots: `docs/study-clear-preview/`.

- [x] **After Stop on a phone, the whole-Earth globe sits high, with a black
      gap under it.** (#1403) At 390x844 the globe now sits in the middle of
      the space between the search bar and the dock, with the same gap above
      and below, and the lower limb clear of Orbit here. The colour scale and
      the source name stay open, on the first Stop and on a later visit.
      Shots: `docs/phone-globe-center-preview/`.

- [x] **A city photo still has a dark patch, a year slider, and far-off fires.** (#1402) The dark shape over the Royal Palace Garden was the Louvre outline, which stays flat, so the garden photo shows. The year slider steps aside while the dock says Satellite photo. The Greenery timeline is unchanged. A laptop city search lists only what is within about 18 km, and says "Nothing else nearby right now." when nothing is that close. Shots: `docs/city-flaws-preview/`.

- [x] **On a laptop, searching a city stays a flat colour.** (#1401) At
      1440x900 a search for Paris or Tokyo now paints the satellite photo,
      not one olive field, after the tiles return. The dock says Satellite
      photo and hides the greenness scale. Buildings stand up where the
      footprints exist. The whole-Earth Greenery view is unchanged. Shots:
      `docs/city-sharp-preview/`.

- [x] **After Stop on a phone, the colour scale and the source name stay folded.** (#1400) First visit and a later visit at 390x844 now both open the dock, so the colour scale and "NASA Terra satellite, monthly" are on screen. The welcome card and a short window stay on the short bar. The globe stays clear of N, 3D, and Orbit here. Shots: `docs/phone-stop-dock-preview/`.

- [x] **The close-up of a drawn region is a black swath, and on a phone the chart covers it.** (#1399) A Sentinel-2 day is a slanted strip, so most of a wide box was black, with a notch in the photo. The close-up now paints neighbouring days together, frames out empty edges, and says "Cloud or no photo for part of this area on this day" when a part still has no picture. On a phone the Greenery chart folds to a chip so the photo is what you see. Shots: `docs/study-photo-fill-preview/`.

- [x] **On a phone, Orbit here touches the globe, the credits are cut off, the source name is hidden, and Near here covers a city photo.** (#1397) At 390x844 the whole-Earth view now sits clear of the button stack, the credits wrap onto two lines, and the open dock shows "NASA Terra satellite, monthly" under the colour scale. A city search starts as a small Near here chip and only lists what is within about 18 km. Desktop still shows the full card. Shots: `docs/phone-tidy-preview/`.

- [x] **7. The high-resolution study region still has no way in.** (#1396)
      Draw region now offers "See this area close up" on the chart. That
      drapes a sharp photo of the box and shows the chip. Search still does
      not open one. Shots: `docs/study-region-preview/`.

- [x] **13. Greenery stays a black map.** (#1393) The home layer keeps the
      NASA colours, so the Americas stay green after dusk. Up close the
      month previews leave connections free, and the globe shell stays up
      until a terrain tile is drawn, so the Amazon is green instead of
      stars and borders. Shots: `docs/greenery-fix-preview/`.

- [x] **On a phone, the open timeline crowds the globe.** (#1395) At 390x844
      the year hint and the N, 3D, and Orbit here buttons sat on the globe,
      and the open dock took the lower third. The hint shows once this
      visit, then goes away. The buttons are a slim stack at the left edge,
      above the dock. The open dock is the layer row, the timeline, and the
      colour scale, and the source line waits behind About. Desktop is
      unchanged. Shots: `docs/phone-crowded-preview/`.

- [x] **2. Searching a city fills the window with a green blur.** (#1394) A catalog
      city used to open about 200 km up (`alt=0.02697` on Greenery), so the
      window was a soft green field and the streets never arrived. The fourth
      pass landed on that same altitude. The search now lands close enough
      for the satellite photo to show the city, and the month fades there
      because it cannot resolve a street. Shots: `docs/city-search-preview/`.

- [x] **11. On a phone, the welcome leaves the globe tilted and the dock
      will not stay open.** (#1392) Stop now lands the phone on the same flat
      globe a later visit gets. The colour scale and "NASA Terra satellite,
      monthly" stay open. A tilt from the 3D button still folds the dock
      once, and opening it again keeps it open. Shots:
      `docs/phone-welcome-preview/`.

- [x] **12. On a phone, "Loading imagery..." sits on the welcome card.**
      (#1392) The chip stays hidden while the welcome is up, and comes back
      with the dock after Stop. The story buttons stay clear. Shots:
      `docs/phone-welcome-preview/`.

- [x] **9. A short laptop window can still open the bottom panel over the
      middle of the view.** (#1390) The dock is one short row, so at 1280x720,
      1366x768, 1440x900, 1440x1200 and 1920x1080 the middle stays on the
      globe. A 1024x600 window does too. The old note assumed the tall panel.

- [x] **10. On some tall windows an open chart may still cover the colour
      ramp.** (#1390) The ramp sits on the right of that dock, so a chart on the left
      does not meet it at those sizes, even after the readout grows. At
      1280x720 the chart was still pinned over the name. It now sits under
      the wordmark, clear of the ramp. The phone dock is unchanged.

- [x] **The phone More menu said "Save PNG", and its first three rows sat a step left.** (#1389)
      The row says Save picture. Share view, Compare, and Draw region use
      the same icon column and the same gap as the rows under them. Shots:
      `docs/menu-polish-preview/`.

- [x] **Opening the phone More menu washed the page to a pale blank.** (#1389)
      The menu is a solid sheet, and a thin dark veil sits over the globe so
      the Earth stays visible, the way it does behind the other sheets.

- [x] **The timeline source line was still tiny grey mono.** (#1389) "NASA
      Terra satellite, monthly" and the date beside it use the normal dock
      type, at a size and contrast you can read. The phone dock has to be
      opened before that line is on screen.

- [x] **6. The timeline prints the dataset id.** (#1388) Under the year bar
      the dock said `MODIS_Terra_L3_NDVI_Monthly`. It now says a plain source
      name from the layer, such as "NASA Terra satellite, monthly", and the
      raw id stays in About this layer. The Snow & ice heading no longer
      repeats the only row under it. That row is Snow cover. Shots:
      `docs/dock-copy-preview/`.

- [x] **1. Asking where the station is does not show the station.** (#1387)
      From the tilted welcome view, "where is the ISS now" kept lat 15 lon 2
      and zoomed into Africa until Greenery was a blur. The camera now frames
      the station, and the sentence names the place under it. Shots:
      `docs/iss-ocean-preview/`.

- [x] **3. On a phone, the More menu runs under the timeline.** (#1386) At 390x844
      with a coarse pointer each row is 44px, so Keyboard shortcuts and
      Dark theme sat on the bottom sheet, and an open station card covered
      the lower rows. The menu now stops above the sheet, sits in front of
      that card, and scrolls. Shots: `docs/menu-copy-preview/`.

- [x] **4. Every picture card says "Clip".** (#1386) The action now says Save video,
      and the row stays compact. Shots: `docs/menu-copy-preview/`.

- [x] **5. The More menu still says "Look".** (#1386) The row, the settings label,
      and the picker title now say Picture style. Shots:
      `docs/menu-copy-preview/`.

- [x] **The laptop picture row cut the third card off mid-word.** (#1386) After
      #1379 the sideways strip was tiny, so the third card looked broken
      and more layers were easy to miss. Two cards now fit whole, the photo
      fades at the edge, and an arrow moves the row. The words stay
      readable, and Borders through Earthquakes stay on screen at 1440x900
      and at 1280x720. Shots: `docs/menu-copy-preview/`.

- [x] **The phone first-globe time jumped from 0.8s to 2.7s on one cold load.**
      (#1385) Those two scorecard cells were single loads of roamingeye.org. Seven
      cold loads at 390x844, with a 4x CPU slowdown and Fast 4G, median 1.7s
      on current main and 1.6s on the tree from before #1364. The asset that
      scored 2.7s (`index-U05uSSNn.js`) measures 1.7s the same way.
      `npm run loop:score` now records that median. Shots:
      `docs/first-globe-time-preview/`.

- [x] **An earthquake answer disagrees with the dots, and the map smears.**
      (#1383) The card counted the last 24 hours while the globe drew the
      whole month, and the flight dove in until Greenery was a blur. While
      the answer is up, the dots are that count, the camera stays where the
      monthly picture is still a map, and the card says to turn the globe
      for the rest. Shots: `docs/quake-answer-preview/`.

- [x] **Rain on the daily map was dark green, so it looked like forest.** (#1382)
      The globe and the legend are now blue, then purple, then white. The About
      card is three short sentences, with the rest behind More. Shots:
      `docs/rain-palette-preview/`.
- [x] **On a phone, the layer list is hard to scan.** (#1381) "About this
      layer" repeated under every row, the headings said Cryosphere,
      Atmosphere, and Terrain, and the top of the sheet sat tight under the
      search. Headings are now everyday words (Snow & ice, Air, Land), each
      row has one info icon, and the sheet starts clear of the search. The
      desktop menu shares the headings and the icons. Shots:
      `docs/phone-layer-list-preview/`.

- [x] **4. On a laptop, the live layers sit below the window.** (#1379) The picture
      cards filled the right rail, so Borders started under a 900px window
      and Cities, Volcanoes and Earthquakes were off screen. The pictures are
      now one sideways row, and those layers sit in two columns under it, so
      they are on screen at 1440x900 and at 1280x720. A phone keeps the tall
      grid. Shots: `docs/laptop-rail-preview/`.

- [x] **8. The credit line under the timeline is tiny.** (#1379) Data sources, Open
      source and Give feedback were 16px words in the citation. They now sit
      on their own row of buttons, and the citation stays the smaller line
      above them. Shots: `docs/laptop-rail-preview/`.

- [x] **5. The station card stays on top of Data sources.** (#1378) Full-page panels
      live inside the app shell, and the station card and the answer card
      mount on the page behind it, so the card painted over the title and
      the search field. The shell now sits above those cards while Data
      sources, Find software, Data status, or the shortcuts sheet is open.
      Closing the page puts the card back, still Following. The second live
      pass still showed the cover at `index-U05uSSNn.js`. Shot:
      `docs/loop-review-2-preview/desk-sources-followed.jpg`, and the fix in
      `docs/overlay-fixes-preview/`.
- [x] **6. On a phone, the layer list runs under the timeline.** (#1378) On main the
      sheet already ends on the bottom bar, and the rows below Rain scroll
      into that box. The live shot was the previous deploy. The last row
      is now pinned as reachable above the timeline. Second-pass shot:
      `docs/loop-review-2-preview/phone-layers.jpg`. Fix shots:
      `docs/overlay-fixes-preview/layers-open-phone-390x844.jpg`,
      `docs/overlay-fixes-preview/layers-scrolled-phone-390x844.jpg`.
- [x] **7. The More menu says "Imagery URL".** (#1378) The row now says "Copy picture
      link". It still copies the address of the satellite picture on screen,
      including both months while comparing. Picture style replaced Look
      in the menu later.
      Shot: `docs/loop-review-2-preview/phone-more.jpg`.
- [x] **A tilted tour stop sat under the story card and the timeline.**
      (#1370, #1374) Confirmed on https://roamingeye.org at
      `index-U05uSSNn.js` (main `ac487b00`). Cinema mode hides the picture
      cards, the search, and the top buttons. The Sahara stop holds a 24
      degree tilt, and the dust stream, the African coast, and the Atlantic
      are on screen at 1440x900 and at 390x844. The story card and the
      timeline stay. Shots:
      `docs/loop-review-2-preview/desk-sahara.jpg`,
      `docs/loop-review-2-preview/phone-sahara.jpg`.
- [x] **Ask earthquakes replaces the globe with a torn satellite photo.**
      (#1377) A quake question turns the quake marks on and leaves the base
      picture alone. The same rule covers the other answers: only a greenness
      question is about a science layer. The live site at `index-U05uSSNn.js`
      still showed the torn photo. That deploy had not caught up. Shots:
      `docs/ask-globe-preview/`, and the previous deploy in
      `docs/loop-review-2-preview/desk-quake.jpg`.

- [x] **A chart you opened stays up after you ask something else.** (#1377)
      A new answer closes a chart that is about a different layer. A
      greenness question keeps a greenery chart. The live site at
      `index-U05uSSNn.js` still left the Greenery chart up. Shots:
      `docs/ask-globe-preview/`, and the previous deploy in
      `docs/loop-review-2-preview/desk-quake-chart.jpg`.
- [x] **Precipitation currency.** (#1372) Rain now uses the daily GPM IMERG rate
      (`IMERG_Precipitation_Rate`), addressed as the first day of the selected
      month. GIBS has no monthly IMERG layer, and `GPM_3IMERGM` is not in
      GetCapabilities. DescribeDomains on 8 December 2026 ended at 7 December
      2026, so the newest picture is about a week old instead of about five
      months. Months from June 2000 still scrub for Then and now and Compare.
      Soil moisture stays on GLDAS.
- [x] **A phone held in landscape reached none of the nine map overlays.**
      (#1027) Closed by keying the bottom-bar layout on height as well as
      width, which is the fix the item itself named, and by paying the vertical
      budget that had stopped it. The overlay column is capped so centring
      always clears the top-right buttons, and a toggle stands 60.6px, so the
      column shows its first one only above 460px: at 844x390, 932x430, 740x360
      and 667x375 a hit test reached 0 of 9, against a 15px sliver of bar still
      wearing its "more items this way" fade. With the bar across the bottom it
      is 9 of 9 at all four, and the row's scroll width is inside its client
      width, so none of them needs a sideways swipe either.
      What the item filed as the blocker was the panel: 266px against a
      360-430px viewport, whose top went to -33px at 740x360 and -18px at
      667x375 once the bar took its 3.6rem. #1023's fold is what pays for it,
      and the second decision that item left open is made here in the narrowest
      form it can be — the panel opens folded below the same 460px the bar takes
      over at, and nowhere else. The reason it is defensible is what the fold
      keeps: the layer selector and the provenance line, so the product ID and
      the month are rendered in the default state and no citation sits behind a
      gesture. Panel tops are now 228, 268, 182 and 197px, the fold control is
      on screen at each, and the centre of the view hit-tests to the globe.
      Rotating into landscape is treated as the same event as booting into it,
      since it arrives at the same off-screen panel; rotating back out leaves
      the reader's own choice alone. The 461px arm on the column rules is what
      keeps the two layouts exclusive: 1024x600 and every taller viewport is
      byte-identical, which e2e/landscape-overlays.spec.ts pins alongside the
      four landscape sizes.

- [x] **A phone drops the layer's caption, and with it the caveat.** (#1025)
      Closed by moving the caption rather than by finding it height. The item
      had converged on "wait for a collapsible panel", and the re-measurement
      that #1023 asked for confirmed the fold does not reach this case: the
      fold is `max-height: 720px` and the caption hide is `max-width: 540px`,
      so a 390x844 portrait phone — the viewport `hover-tooltip.spec.ts`
      guards — gets the caption dropped and no fold control to pay for it.
      The height arithmetic re-ran the same way it did before: +19px on nine
      layers and +34px on the widest two, against 53px of clearance between
      the panel and the volcano point at 390x844, which CI's taller text
      metrics (~35-50px) already spend. So the naive un-hide is still red, and
      `landcover` at that width already covers the point with the caption off.
      What the item had not questioned was the assumption that the caption must
      live under the color bar. Its other copy was `option.title` on each
      dropdown entry, which is the right place and the wrong mechanism: a
      touch screen cannot hover, so on exactly the widths that drop the caption
      the `title` is inert. Rendering that same string as a visible second
      line inside each option costs the HUD nothing — the dropdown panel is
      `position: absolute` with `max-height: 46vh; overflow-y: auto`, and it is
      already single-column below 540px, which is the same boundary the legend
      hides at. So all eleven captions are readable on a phone, in the place a
      reader is choosing a layer, and the panel over the globe is byte-identical
      in height — pinned by an assertion that the panel's top is unchanged
      across opening the dropdown. The legend rule stays, with its comment
      rewritten from "retire it" to where the caveat went.

- [x] **The keyboard aim named the ground but never the marker on it.**
      (#988) The pointer readout has two modes: `pickMarker` and
      `pickLine` name an overlay record when one is under the cursor, and
      only when none is does it fall back to `describe`, the
      coordinates-plus-territory text. The keyboard aim added in #977 called
      `describe` alone, so the five registered sources — cities, volcanoes,
      the earthquake magnitude bands, the user's location and the plate
      linework — were unreachable without a pointer: a keyboard user who
      arrowed a volcano into the middle of the view read its latitude, never
      that it was a volcano, and because the spoken aim called `describe`
      directly too, a screen-reader user heard the same. That left 1,196
      bundled GVP volcanoes, the live USGS M4.5+ feed and the Bird (2003)
      linework with no keyboard path at all, against a doc comment on
      `describe` asserting the aim "must read identically" to what the
      cursor gets. The aim is the camera subpoint and `camera.lookAt(0,0,0)`
      puts that at NDC (0, 0) by construction, so the pointer's own hit test
      answers for the reticle unchanged — same sources, same thresholds, same
      marker-over-line precedence — and sharing the ray is what keeps the two
      readouts from drifting rather than a second copy of the logic. What the
      filing left open was the offset: a record can be named while Enter
      charts a subpoint up to 76km away. It is named without snapping or
      qualifying, on two measurements. The hit radius IS the marker's own
      drawn radius — `POINT_THRESHOLD` 0.012 against markers of size
      0.022–0.024, all `sizeAttenuation` — so a hit means the reticle is
      inside the dot on screen rather than near it. And naming a record was
      never a promise about what gets charted: the pointer has always named a
      marker while its own click probed the raw surface point under the
      cursor, so Enter charting the subpoint is the existing contract, not a
      new discrepancy. Snapping the aim instead would move the reticle off the
      point the arrow keys steer and the hash records, which is the one thing
      about this aim that cannot move. The assertions boot on an isolated
      volcano and pin the record in the readout and in the live region, pin
      the reticle still dead centre, and pin the two ways the aim must stay
      quiet: 1.24° off the same volcano, and directly over it with the overlay
      switched off.

- [x] **The phone bottom bar sat on the credits line.** (#983) At 540px
      and under the overlay toolbar becomes a bar pinned across the bottom of
      the screen, and the bottom overlay moves up to clear it — by a flat
      3.6rem, against a bar that measures 76px. The 18px shortfall put the last
      line of the attribution underneath the bar, so the taps meant for the
      "Data providers" button, the repository link and the feedback link went
      to the toolbar instead: all three were dead on a 430x932 Pro Max and at
      the 540px breakpoint, two on a 360px Android, one on a 390px iPhone,
      where the row wraps and only its second line is buried. The bar's panel
      is translucent, so the links still showed through it greyed out and the
      row read as a styling choice rather than three dead controls — only a hit
      test named the toolbar as what received the tap. Toolbar.ts already
      observes the bar to keep its overflow fade in step and now publishes its
      measured height as `--toolbar-height`, and the credits line is lifted by
      the shortfall between that and the reserve already applied; the home
      indicator comes along for free, since `env(safe-area-inset-bottom)` is
      inside the bar's own padding and so inside that number. The lift is on
      the credits line alone rather than on the reserve, because the overlay is
      bottom-anchored and raising it carries the HUD panel up too — which is
      exactly what the first attempt did, and the panel landed on the globe
      point hover-tooltip.spec.ts hovers at 390px, green locally and red on CI
      where the panel's text wraps taller. Desktop widths are untouched. The
      assertions hit-test every control in the row at four phone sizes, drive a
      real tap at the providers button's own coordinates, and pin the panel
      above as unmoved when the bar's height changes.

- [x] **A pixel of window height cost two layer toggles.** (#981) The toolbar
      column is capped so that centring it always leaves the 200px the
      Share/Save/Compare buttons occupy, and short windows anchored it at that
      200px outright — but the short-window rule also tightened the cap by a
      further 130px, reserving room it said the bottom HUD needed. The HUD panel
      is 880px wide and centred, so it was never in the bar's column: at 1366px
      there is 152px of clear air between them, and at the narrow desktop widths
      where the boxes do meet, the 18–66px they share is the panel's empty right
      margin. Above the breakpoint the bar had always run 156–191px down into
      the panel's band at those widths without covering a single control, so the
      reserve bought clearance the layout did not need. What it did buy was a
      step at the breakpoint: 421px of column at 821px tall and 290px at 820px,
      so dragging a window one pixel shorter dropped two of the nine toggles and
      a third of the layer switcher went behind the fade. Both layouts now share
      the one cap, so the column shortens smoothly with the window instead —
      five of nine toggles on screen at 1366x768 where three were, four at 720px
      tall where two were, and two at 560px tall where the old cap left 30px of
      column and no whole toggle at all. Nothing moved horizontally and no
      control changed size; the assertions pin the absence of the step and the
      panel's clicks at the widths where the boxes overlap, since the honest
      risk here is a future panel growing wide enough to reach the bar.

- [x] **The reticle marked a point the panel was covering.** (#980) The aim the
      keyboard turns the globe under is the camera subpoint — it renders at the
      exact centre of the canvas and it is the point Enter charts, so unlike a
      cursor it cannot be moved somewhere roomier without lying about which
      pixel it names. The bottom panel is the half of that pair that could have
      moved and did not: it measured 301px tall at 900px of viewport and 301px
      at 540px, height-invariant, so it was the panel that climbed over the aim
      as the window shortened. Below about 722px tall the crosshair was drawn
      over the HUD, naming a pixel of the globe the HUD was covering; at the
      665px a 1366x768 laptop leaves after browser chrome it sat on the layer
      selector's own label, and by 600px on the colour ramp. Since a third of
      the panel's height was the spacing between its rows rather than anything
      written in them, that spacing carries the fix and the words do not: every
      caption, the legend source note and the provenance line render at full
      size and full length, and no claim or citation moved. The threshold is
      pinned by assertions rather than by the measurement that motivated it,
      because the panel's captions accrete and a purely visual fix would have
      been eaten by the next clause added to the source note without anything
      going red.

- [x] **The keyboard had no aim on the globe.** (#977) Arrow keys turned the
      globe and Enter charted the point in the middle of the view, but nothing
      said where that point was. A pointer aims with a cursor and the hover
      readout follows it; a keyboard has no cursor, and the camera subpoint it
      turns the globe under was neither drawn nor named. The only way to find
      out where you had arrived was to press Enter and read the probe that
      opened — a fetch, a panel and a dismissal, to answer which way am I
      facing — and a screen-reader user got silence either way, because the
      readout the cursor gets is a visual tooltip with no live region behind
      it. A reticle now marks the point so the keys have a visible target, and
      the same readout the cursor gets names it, offset clear so the pixel
      being named is never covered by the thing naming it. The description is
      shared by both paths so they cannot drift apart. The live region speaks
      the aim once the turning stops rather than on every press, since a held
      arrow key and the damping after it would otherwise narrate dozens of
      points the user was only passing over. It re-aims on any camera change,
      not just key presses, because a fly-to from search or a drag begun while
      the canvas still holds focus would leave the readout naming a point that
      has left the middle of the view. It appears only on focus-visible, so
      clicking the globe raises nothing — a pointer user already has an aim —
      and it never takes pointer events, so the mark cannot swallow a drag or
      displace the globe in a hit test.

- [x] **Drawing a study region could not be done by keyboard.** (#975) The
      "Draw region" button is an ordinary button, so a keyboard reached draw
      mode perfectly well and then hit a wall. Arming the mode disables
      OrbitControls, so that a drag sweeps a box instead of turning the globe,
      and both of the canvas key handlers bailed out on exactly that flag —
      which meant the arrow keys and Enter the globe had just been given went
      dead the moment draw mode came on. The one instruction in the HUD was to
      drag on the globe, a gesture the user who had just arrived there could
      not make, and Escape, which nothing mentioned at that moment, was the
      only way back out. A drag is two corners plus the travel between them,
      and a keyboard cannot express that as a single gesture, so it splits
      into the two corners alone, taken from wherever the arrow keys have
      aimed the camera. That is the model the globe already uses: Enter acts
      on the point in the middle of the view, and while draw mode is armed it
      means a corner goes here. The outline rubber-bands off the camera
      subpoint on every arrow press, so the box can be seen while it is being
      framed rather than only once it has been taken, which is what a drag
      gives a pointer user. A second corner landing on the first keeps the
      first one rather than cancelling: a single arrow press moves in one axis
      only, so pressing Enter, an arrow, then Enter produces a flat box the
      usable-bounds check turns down, and that is the likeliest honest
      mistake — dropping someone out of the mode for it would cost them the
      corner they had already placed, so they stay armed and are told to turn
      further. Arming also hands focus to the canvas, the way opening a dialog
      does, because every gesture the mode accepts happens on the globe and
      focus was being left behind on the button; disarming leaves focus alone,
      so Escape does not pull it away from whatever the user has moved on to.
      Documenting the keys added a fourth group to the help overlay, which
      surfaced a separate defect it had been carrying: the shortcut list
      scrolls once it outgrows the panel and held nothing focusable, so there
      was no way to reach the lower shortcuts without a pointer. It now takes
      focus itself and carries the same accent ring as every other stop.

- [x] **The globe could not be operated by keyboard at all.** (#974) The canvas
      has declared `role="application"` since the first commit — a role that
      tells a screen reader to stop intercepting keystrokes and hand them to
      the app, on the understanding that the app has its own bindings. It had
      none: no `tabindex` on the canvas and no `keydown` listener anywhere on
      it, so the globe, the primary control, was the one thing in the app a
      keyboard could not reach, and the role was turning a user's reading mode
      off in exchange for nothing. The help overlay was honest about the gap
      rather than hiding it, listing Drag, Scroll, Click and Hover — four
      pointer gestures and no keys. The canvas now takes focus and paints the
      same 2px accent ring every other control gets, arrow keys turn the globe,
      plus and minus zoom between the bounds the wheel already uses, and Enter
      charts the point in the middle of the view. That point is the camera
      subpoint: a pointer names its own target and a keyboard has to be given
      one, and the only point a keyboard user has already aimed at is the one
      the arrows steer. It is also what the shareable hash records as the
      camera position, so a probe opened this way reproduces from its link like
      any other, and the search fly-to marker is drawn there so the charted
      point is visible and not only readable. The rotation step scales with
      altitude on the same ratio a drag uses, because six degrees reads as a
      nudge in orbit and crosses a continent near the surface; latitude stops
      at 85°, where a viewpoint still has a heading; longitude is left
      unwrapped so stepping east past the antimeridian continues. The keys are
      inert while something else owns the camera — the region drawer mid-drag,
      the flyer mid-flight — and inert while the search field has focus, which
      is asserted, since typing a place name must not fly the camera
      underneath it. Verified by reading the view back out of the shareable
      hash rather than the scene, which also proves a keyboard-driven view is
      reproducible from its link.

- [x] **The overlay toolbar stole the Compare button's clicks.** (#973) The
      column is centred vertically, so its top edge climbs as it grows. Issue
      #93 identified this exact collision with the top-right buttons and fixed
      it by anchoring the bar below them — but keyed that to a window height of
      820px, and the column has since grown to nine toggles and 609px tall,
      which puts its top edge over the Compare button on any window shorter
      than about 987px. The band from 821 to 1008px tall was therefore left
      unguarded, and it contains 1440x900 and 1280x900, two of the commonest
      laptop viewports. Clicking the middle of Compare there turned the HD
      tiles overlay off and never opened comparison mode, so the imagery
      silently dropped to low resolution; Share and Save lost their centres to
      the same overlap. Fixed by stating the invariant the breakpoint stood in
      for — the centred column is capped so that centring always leaves the
      200px the buttons occupy — which changes nothing above about 1009px tall
      and puts the top edge at exactly 200px below it, the same anchor the
      short-window rule already uses. Bottom clearance improves from 145px to
      200px at 900px tall. The cost is that seven of nine toggles are on screen
      at 1440x900 rather than nine, with the existing edge fade showing the
      rest. Asserted at three viewports plus a sweep of every height from 830
      to 1000, and mutation-tested. Two existing assertions had to move: both
      were pinned at 900px tall as a window with room, which this measurement
      shows was never true.

- [x] **The overlay toolbar hid most of its toggles on a laptop.** (#972) A
      window 820px tall or shorter caps the toolbar and scrolls it internally
      so the column clears the top-right buttons (issue #93), but nothing said
      so: four of the nine toggles are on screen at 1280x800, three at
      1366x768 and two at 1512x700, and the column scrolls with an overlay
      scrollbar that is painted only while scrolling — so at rest the bar
      looked like the whole set and Volcanoes and Quakes appeared not to
      exist. The edge fade that answers this already shipped for the phone
      bottom bar, but the code behind it measured only the horizontal axis,
      which in the capped column is exactly zero, and the gradient was scoped
      to the phone breakpoint. The measurement now picks whichever axis
      actually overflows and the short-window layout gets the same fade turned
      to run down the column. Asserted at three viewports, each checking its
      own premise that the bar overflows at that size, and both halves
      mutation-tested. One existing assertion had to change: the phone spec
      closed by requiring no fade at 1280x800 on the grounds that the desktop
      bar "never overflows", which was the defect recorded as expected
      behaviour — it now makes that point at a height with genuine room.

- [x] **The globe hover tooltip clipped instead of wrapping.** (#970) The
      readout was `white-space: nowrap`, and its placement only ever FLIPPED
      the box to the far side of the cursor — never clamped it — so a line
      wider than the window ran off the edge. Because the flip subtracts the
      full width, the overflow landed on the **left**, which is where an
      overlay record's name sits. Reproduced with the real bundled catalog
      rather than a synthetic string: hovering Tecuamburro put the box's left
      edge at −166px at 1280x800 and at −612px at 390x844, hiding the
      volcano's name at both — so this was never a phone-only defect, and the
      filed estimate of "narrower than ~1200px" was if anything conservative.
      The box now takes a viewport-relative `max-width` and wraps, and the
      offset is clamped to the viewport after the flip. The copy is untouched:
      the provenance #862, #865 and #943 added is all still rendered, on two
      lines at desktop and three at phone width. Offsets moved from
      `left`/`top` to a `transform`, because an offset written to `left` also
      shrinks the box's available width, so the width read back on the next
      pointermove would have been the width at the previous cursor position.
      Asserted at both widths in `e2e/hover-tooltip.spec.ts`, and both halves
      mutation-tested — dropping the clamp fails the phone case at `-187px`,
      restoring `nowrap` fails the wrap assertion at both.

- [x] **A successful overlay enable was the silent outcome.** (#964) Pressing a
      toolbar toggle flips `aria-pressed` immediately — right for the control,
      but it claims the overlay is drawn before its data exists. Measured
      against a feed held for 1.5 s, the button read `pressed` at t=250ms and
      the markers arrived at t=1500ms with no live region changing at all:
      `aria-busy` (#933) covered the wait and then simply vanished. Since the
      arrival of the markers is a change on the globe, and a screen reader
      cannot read the globe, the only outcome a non-sighted user could hear was
      the failure — which #961 had given a toast. A shared visually-hidden
      `role="status"` announcer now reports the result on exactly the enables
      that admitted to waiting, reusing the pending-indicator threshold: if the
      app said "waiting", it owes an ending. Instant cached toggles stay silent,
      because `aria-pressed` already carried that state and a second voice on
      all nine toolbar buttons would be chatter. Both halves are asserted, and
      both were mutation-tested — dropping the announcement fails the positive
      spec, announcing unconditionally fails the negative one with a spurious
      pair including a _disable_ that claims "shown".
- [x] **Sub-WCAG tap targets.** (#960) `.hint__shortcuts` was 21.6px — the
      only control in the app under the WCAG 2.2 AA floor of 24×24 (2.5.8) —
      and is now 24×24. The chrome buttons all cleared AA but were sized for a
      mouse (29–36px tall), so on a phone they were hittable but fiddly; they
      now take a 44px minimum under `@media (pointer: coarse)`. The query is
      keyed to the input device rather than a width breakpoint, so a narrow
      desktop window keeps its compact chrome and — usefully — the e2e suite,
      which runs a fine pointer in every project, measures the same geometry it
      did before. Two deliberate exclusions: the timeline steppers stay 26×26
      (they clear AA, and at 390px only 3.2px separates them from the 44px
      scrubber track, so a taller hit area would swallow slider drags — their
      centres are also 31.6px apart, so two 44px targets would overlap each
      other), and the search field stays 38px. Both are asserted, not assumed.
- [x] **The `theme-color` meta tracked the OS, not the app.** (#956) The two
      tags in `index.html` were keyed to `prefers-color-scheme`, so a phone
      browser's address bar stayed near-black when someone on a dark-preferring
      OS switched the app to light — the one piece of UA chrome `color-scheme`
      (#955) cannot reach, since it is painted outside the page. `ThemeToggle`
      now owns the tag the way it already owns `data-theme`: on every apply it
      collapses the pair to a single media-less tag and colours it from `--bg`,
      so the bar follows the stylesheet rather than a second hardcoded copy of
      the palette. The static pair stays as the pre-boot first-paint guess,
      which is the same OS fallback the theme resolver uses.
- [x] **Declare `color-scheme: light`/`dark` per theme.** (#955) The page
      declared none, so every widget the browser paints for itself — the
      scrollbars on the layer list, search results, toolbar and modal bodies,
      the native `<select>` popups in the software finder, the search field's
      clear button and caret, and the default focus ring — rendered light over
      the dark glass. It is declared on the `[data-theme]` blocks rather than a
      `prefers-color-scheme` query, so the UA chrome follows the theme the user
      picked instead of the one their OS prefers; those disagree the moment
      anyone touches the toggle. The run-3 focus-ring patch stays: `color-scheme`
      makes the UA fallback ring theme-appropriate, but it is still a ~1px
      hairline, so the app's own 2px accent ring remains the WCAG-grade one.
- [x] **The toast and the offline banner announce, not just appear.** (#954)
      Both already had the right roles (`alert`, `status`), so the original
      "no `aria-live`" framing was off — the real fault was that both were
      toggled with `hidden`, and a `display: none` live region is outside the
      accessibility tree. The banner's text was assigned once at construction
      and never changed again, so it could never announce; the toast wrote its
      message before unhiding. Both roots now stay rendered and the message is
      inserted into them, which is the mutation screen readers act on.
- [x] **Say what "current" means, per layer.** (#953) The timeline status row
      now carries a resting caption naming the layer's record end and how far
      behind the calendar it sits — "Newest data: Jun 2026 · 2 months behind
      Aug 2026", or "· annual product" for land cover — with the product-level
      reason on its tooltip, and the disabled forward stepper says why it
      stops. The lag is computed from the record end, so it follows the boot
      freshness probe rather than drifting.

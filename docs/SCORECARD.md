# Loop scorecard

One row per round. Cheap to refresh. `npm run loop:score` fills the columns
it can measure and appends a row. Phone first-globe time comes from
`npm run loop:phone` unless `LOOP_SCORE_PHONE` is already set. Smoke and the
reviewer score stay `n/a` unless you pass them in:

- `LOOP_SCORE_PHONE`, for example `1.6s` (skips the browser timer)
- `LOOP_SCORE_SMOKE`, for example `pass` or `not run`
- `LOOP_SCORE_REVIEW`, the score out of 10 and one line on why

Times are US Central. Phone first-globe time is the moment the loading
curtain starts to hide (`#loader` gains `is-hidden`), from navigation start.
The curtain then fades for 0.6 s, and that fade is not in the number.
`npm run loop:phone` cold-loads a local production preview 7 times at
390x844, device pixel ratio 2, software WebGL, a 4x CPU slowdown, and Fast
4G (165 ms, about 1.0 MB/s down). It reports the median. Eager JS is the
gzip size of every script linked from `dist/index.html` (the entry plus its
modulepreloads). Entry is that module script alone. Lazy chunks are not in
either number.

The August 2026 sheet (currency, reachability, file sizes) is in git history.
It is not this table.

| When (Central)      | Phone first globe | Eager JS kB | Entry kB | Unit tests | Smoke   | Open PRs | Merged since last | Review                                                                                                                                                                                                                   |
| ------------------- | ----------------- | ----------- | -------- | ---------- | ------- | -------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-08 15:47 CT | 0.8s              | 232.8       | 48.0     | 5735       | not run | 1        | n/a               | 6/10. The first globe is clear and the names are plain. The first question on a phone is a one-word strip over a torn photo.                                                                                             |
| 2026-12-08 16:38 CT | 2.7s              | 234.3       | 49.2     | 5752       | pass    | 2        | 5                 | 6/10. The Sahara tour now fills the screen and the phone answer is readable. Asking about quakes still tears the globe into a photo, and the station answer said the Indian Ocean while the view was the Pacific.        |
| 2026-12-08 17:49 CT | 1.7s              | 235.2       | 49.9     | 5776       | not run | 2        | 6                 | 7/10. One cold load is not a regression. Seven phone loads put the curtain at 1.7s, the same band as before today's merges.                                                                                              |
| 2026-12-08 17:50 CT | 2.1s              | 235.2       | 49.9     | 5770       | pass    | 1        | 6                 | 6/10. The wide globe, the dust tour, and a quake question now look like a map. Asking where the station is zooms into Africa and says the Atlantic, and searching Paris is a green blur.                                 |
| 2026-12-08 19:08 CT | 1.6s              | 234.7       | 49.3     | 5785       | 7/8     | 2        | 5                 | 5/10. Greenery is the home picture and the Amazon stays black after the tiles return. Paris is still a green blur. The station sentence and the phone menu held.                                                         |
| 2026-12-08 22:04 CT | 1.7s              | 235.0       | 49.7     | 5796       | 8/8     | 1        | 9                 | 6/10. The home globe is green and crisp, and a phone search can show the streets. A laptop search for Paris stays a flat colour after the satellite tiles return.                                                        |
| 2026-12-08 23:41 CT | 1.7s              | 235.4       | 50.0     | 5820       | 8/8     | 2        | 6                 | 6/10. The phone Earth sits in the middle and a city search shows the streets. Tokyo is still grey boxes, and a close-up is cloud with a jagged edge.                                                                     |
| 2026-12-09 01:08 CT | 1.7s              | 235.4       | 50.0     | 5828       | 8/8     | 1        | 2                 | 6/10. A city search shows the streets, and a drawn close-up can show a river. Tokyo is still grey boxes, the satellite dock repeats its name in an empty bar, and the close-up still says Greenery.                      |
| 2026-12-09 14:35 CT | 1.7s              | 228.4       | 43.8     | 5839       | 8/8     | 2        | 5                 | 6/10. The home globe is clear, a city search shows the streets, and the close-up dock names the photo. A drawn close-up is still a square in the monthly map, and on a phone an earthquake answer crushes the time bar.  |
| 2026-12-09 16:52 CT | 1.8s              | 229.3       | 44.5     | 5887       | 8/8     | 1        | 6                 | 6/10. The home globe is clear, a phone question is readable, and a story frames the place. Today's picture still tears into tiles, and a close-up is cut by white and black rectangles.                                  |
| 2026-12-09 20:01 CT | 1.7s              | 229.8       | 44.9     | 5924       | 8/8     | 1        | 12                | 6/10. The home globe is clear, a question is readable, and Canada's smoke sits on the land as haze. Today's picture is still cut by pale sun-glint stripes, and a close-up still ends in a flat green edge.              |
| 2026-12-11 12:04 CT | 1.8s              | 230.7       | 45.4     | 5964       | 9/9     | 1        | 8                 | 7/10. The home globe, a question, and Canada's smoke now read clearly, and the sun-glint stripes are gone. A city is still a circle of blocks on a flat colour, and the station path is a thick band.                    |
| 2026-12-11 15:05 CT | 1.9s              | 232.6       | 46.5     | 5999       | 9/9     | 1        | 13                | 8/10. The home globe, a question, and the station now read as a real Earth, and a city sits on a photo. Up close the walls are still grey boxes, and the winter north is an empty dark circle.                           |
| 2026-12-11 18:25 CT | 1.0s              | 221.7       | 39.7     | 6087       | 9/9     | 1        | 15                | 8/10. The winter north is ice, a city wall has windows, and a phone reaches the globe in 1.0s. Weather now says the wind is 9 days old, and Cyclones disagrees with Data status.                                         |
| 2026-12-13 01:50 CT | 1.1s              | 222.1       | 39.9     | 6116       | 9/9     | 1        | 7                 | 7/10. The home globe and a minutes-old wind read as a real planet, and Cyclones matches Data status. A city search still sits on a flat colour, with a dark cut through Paris, and the phone north pole is a teal wedge. |
| 2026-12-13 07:26 CT | 1.0s              | 221.9       | 39.4     | 6170       | 9/9     | 1        | 11                | 8/10. A city search shows the streets, and the phone north is ice and cloud. The info icon still sits on the last word of the phone photo credit.                                                                        |
| 2026-12-14 23:44 CT | 1.3s              | 222.0       | 39.5     | 6174       | 9/9     | 1        | 7                 | 8/10. The phone credit is whole and the sea at country zoom is blue. A faint seam still crosses that water, and a city is still capitals on plain blocks.                                                                |
| 2026-12-16 17:10 CT | 1.1s              | 222.0       | 39.5     | 6191       | 9/9     | 2        | 4                 | 5/10. The globe is clear and a suggested earthquake question answers, but a phone search for a city spins for 37 seconds and then lists an Oregon wildfire.                                                              |
| 2026-12-20 06:52 CT | 2.4s              | 228.0       | 42.6     | 6664       | 9/9     | 2        | 27                | 6/10. Discover and the new everyday tries work, and a city question answers in plain words. Typing Austin still lists two Oregon wildfires first, and a first visit still opens on Jul 2026.                             |
| 2026-12-25 14:16 CT | 1.9s              | 228.1       | 42.7     | 6672       | 9/9     | 7        | 6                 | 7/10. Austin, Texas now ranks first, the postcard names the ocean, and phone cards no longer stack. The laptop welcome still hides Explore, and the date often stays on Jul 2026.                                        |
| 2026-12-25 18:54 CT | 1.0s              | 227.7       | 42.9     | 6699       | not run | 5        | 10                | 8/10. Cold load opens on Nov 2026, laptop Explore stays readable, and search cards stack cleanly. A phone still clips Sunrise now to Su, and a city close-up stays a blur while the photo sharpens.                      |
| 2026-12-27 01:53 CT | 1.0s              | 232.9       | 44.9     | 6995       | not run | 4        | 42                | 8/10. Phone Sunrise now is whole, Discover opens the new Earth layers, and a place card names live weather. A city close-up still says Sharpening this photo, and August snow water is a scatter of coarse cells.        |
| 2026-12-27 14:17 CT | 1.0s              | 236.6       | 47.4     | 7120       | not run | 17       | 13                | 8/10. The view picker is easier to scan, Draw region offers sample areas, and Discover snowpack opens March. A city close-up can stay half soft, and phone Surface water stays on a dark whole Earth.                    |

The 15:47 row: the 0.8s phone time is one cold load of https://roamingeye.org at 390x844,
software WebGL, from navigation until the loading curtain hid (measured
0.84s). That load still showed the one-word answer strip. The strip, the sea
name, the satellite cards, tour cinema, and the GPM rain layer merged to main
after the load. Smoke was not run in this round. Bundle sizes and the PR
counts are from this tree. The open pull request was #1299. The unit
count is `npm test` on this tree, 5735 passed. `vitest list` undercounts
`it.each`.

The 16:38 row: the 2.7s phone time is one cold load of https://roamingeye.org
at 390x844, software WebGL, from navigation until the loading curtain hid
(measured 2.7s on `index-U05uSSNn.js`). Two loads of the previous asset were
2.5s. Smoke was the local Chromium `@smoke` set, 8 passed. The unit count is
`npm test` on this tree, 5752 passed. #1378 and #1379 added no unit tests.
Eager JS was rechecked after rebasing onto #1379 and is still 234.3 and
49.2. Merged since the 15:47 row is 5 (#1375 through #1379). Open pull
requests are this one and #1299. The review is of that live build. #1377,
#1378, and #1379 had not deployed yet. The torn photo, the station card on
Data sources, the laptop rail, and the tiny credit line were still on the
site. They are checked off in the queue.

The 17:49 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G (165 ms, about 1.0 MB/s down). The stop is the moment
`#loader` gains `is-hidden`, before the 0.6 s fade. On the rebased tree the
seven loads were 1.7s to 1.8s (`index-Dg62OGAu.js`). The same timer on
`27f74c91`, the tree before #1364, was 1.6s. The asset behind the 2.7s cell,
`index-U05uSSNn.js` at `ac487b00`, was 1.7s across seven loads, from 1.6s to
1.8s. A fresh unthrottled pass of https://roamingeye.org was 1.0s median, from
0.7s to 1.0s, which is the band the 0.8s cell came from. The 2.7s cell was one
slow load, not a regression in #1364 through #1381. Smoke was not run for this
row. The unit count is `npm test` on this tree, 5776 passed. Eager JS 235.2
and entry 49.9 are that tree, after #1382 and #1383. Merged since the 16:38
row is 6 (#1378 through #1383). The open pull request when the loads
finished was #1299. #1384 has since merged. This one (#1385) is open with
#1299. The 17:50 row beside this one waits until the fade finishes and does
not slow the CPU, so its 2.1s is a different clock.

The 17:50 row: the 2.1s phone time is the median of five cold loads of
https://roamingeye.org at 390x844, software WebGL, from navigation until the
loading curtain's fade finished. The five times were 1.7s, 2.1s, 2.1s, 2.3s,
and 2.8s. The globe started to show at a median of 1.3s, when the curtain
class was added. The asset was `index-Dg62OGAu.js` (main `47ea0a28`). Smoke
was the local Chromium `@smoke` set, 8 passed. The unit count is `npm test`
on this tree, 5770 passed. Eager JS is 235.2 and the entry is 49.9. Merged
since the 16:38 row is 6 (#1378 through #1383). The open pull request was
#1299. This review was not open yet. The ask flows in the review are of that
live build. Rain, the dust tour, the phone layer list, and Data sources were
checked on the previous asset, `index-SX6l9Zwf.js`, which is the same main
apart from the quake-answer commit.

The 19:08 row: the 1.6s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.6s to 1.7s
(`index-BDFAFWIk.js`, the same file https://roamingeye.org was serving for
main `4d5f4958`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set: 7 passed, and
"phone sheet advertises the toggles hidden past its edge" returned no hit on
Atmosphere glow. The same commit's required E2E smoke on GitHub passed
(run 48196961074). A paced local check of that row did hit Atmosphere glow,
so this cell is not a new queue item. The unit count is `npm test` on this
tree, 5785 passed. Eager JS is 234.7 and the entry is 49.3. Merged since the
17:50 row is 5 (#1384 through #1388). Open pull requests were #1299 and
#1389. The review was revised after `index-BwOFQaxa.js` (main `65c13c1`)
replaced that cached page. Greenery on the new asset stays black once the
tiles have returned. The phone time, smoke, and sizes are still the earlier
tree.

The 22:04 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s to 1.8s
(`index-BOdhfqM5.js`, the same file https://roamingeye.org was serving for
main `08d5b982`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set, 8 passed. The
unit count is `npm test` on this tree, 5796 passed. Eager JS is 235.0 and
the entry is 49.7. Merged since the 19:08 row is 9 (#1389 through #1397).
The open pull request was #1299. This review was not open yet. The review
is of that live build. Greenery is green at night and up close. A phone
search can show the streets. A laptop search for Paris stays a flat colour
after the satellite tiles return.

The 23:41 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s to 1.8s
(`index-Lkgq0Cm4.js`, the same file https://roamingeye.org was serving for
main `552446c9`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set, 8 passed. The
unit count is `npm test` on this tree, 5820 passed. Eager JS is 235.4 and
the entry is 50.0. Merged since the 22:04 row is 6 (#1398 through #1403).
Open pull requests were #1299 and #1404. This review was not open yet. City
search and the close-up were checked on `index-S5ThpW90.js` (main
`6e256f7e`). Phone Stop was checked on `index-Lkgq0Cm4.js`. The phone Earth
sits in the middle. Paris shows the streets. Tokyo is grey boxes. A close-up
is cloud with a jagged edge.

The 01:08 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s to 1.8s
(`index-DHER6l5N.js`, the same file https://roamingeye.org was serving for
main `96d2180e`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set, 8 passed. The
unit count is `npm test` on this tree, 5828 passed. Eager JS is 235.4 and
the entry is 50.0. Merged since the 23:41 row is 2 (#1405 and #1404). The
open pull request was #1299. This review was not open yet. The review is of
that live build. A drawn close-up shows the river, and the stair-step edge
is gone. Tokyo is still grey boxes. The satellite dock says its name twice.
The close-up dock still says Greenery. #1406 merged while this review was
waiting on checks, so it is not in the merged count. The live pass is still
`index-DHER6l5N.js`.

The 14:35 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s (`index-B3nyQfvl.js`, the
file https://roamingeye.org was serving for main `63b463d7`). The stop is the
moment `#loader` gains `is-hidden`, before the 0.6 s fade. Smoke was the
local Chromium `@smoke` set, 8 passed. The unit count is `npm test` on this
tree, 5839 passed. Eager JS is 228.4 and the entry is 43.8. Merged since the
01:08 row is 5 (#1406, #1407, #1408, #1409, and #1410). Open pull requests
were #1299 and #1411. This review was not open yet. The home globe, the
question, the cities, the close-up, and Data sources are of
`index-B3nyQfvl.js`. #1410 deployed as `index-DBS4gY1V.js` while the row was
being written. A story opened after the station on that asset frames Canada.
#1411 was not on either deploy. The close-up is still a square in the monthly
map. On a phone an earthquake answer crushes the time bar.

The 16:52 row: the 1.8s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s to 1.8s
(`index-DjSzLRIz.js`, the same file https://roamingeye.org was serving for
main `1db31552`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set, 8 passed. The
unit count is `npm test` on this tree, 5887 passed. Eager JS is 229.3 and
the entry is 44.5. Merged since the 14:35 row is 6 (#1412, #1411, #1413,
#1414, #1415, and #1416). The open pull request was #1299. This review was
not open yet. The home globe, the station, the quake question, the dust
layer, and Data sources on a laptop are of `index-BwANa98h.js` (main
`0bd47858`). #1416 deployed as `index-DjSzLRIz.js` while the pass was open.
The cities, the close-up, and the phone pass are that asset. A phone quake
answer is a readable card on a small pill. Today's picture still tears into
tiles, and a close-up is cut by white and black rectangles.

The 20:01 row: the 1.7s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.7s to 1.8s
(`index-Beuak5d_.js`, the same file https://roamingeye.org was serving for
main `a19852b7`). The stop is the moment `#loader` gains `is-hidden`, before
the 0.6 s fade. Smoke was the local Chromium `@smoke` set, 8 passed. The
unit count is `npm test` on this tree, 5924 passed. Eager JS is 229.8 and
the entry is 44.9. Merged since the 16:52 row is 12 (#1417, #1418, #1419,
#1420, #1421, #1422, #1423, #1424, #1425, #1426, #1427, and #1428). The open
pull request was #1299. This review was not open yet. The home globe, the
welcome, the quake question, the station, Data sources, and the phone cities
are of `index-BouSzqCp.js` (main `3731e280`). The laptop close-up is
`index-DixgP-hK.js` (main `1cf0bf1f`). Canada's smoke, June 2020 dust, the
laptop cities, the phone story, and the phone close-up are
`index-Beuak5d_.js`. #1428 merged after those shots, so they do not include
its contrast change. The hard tile cuts and the white close-up blocks are
gone. Today's picture is still striped, and a laptop close-up still ends in
a flat green edge.

The 12:04 row: the 1.8s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.8s (`index-BwUmFsM5.js`, the
same file https://roamingeye.org was serving for main `95bcf1cb`). The stop
is the moment `#loader` gains `is-hidden`, before the 0.6 s fade. Smoke was
the local Chromium `@smoke` set, 9 passed. The unit count is `npm test` on
this tree, 5964 passed. Eager JS is 230.7 and the entry is 45.4. Merged
since the 20:01 row is 8 (#1429, #1430, #1431, #1432, #1433, #1434, #1435,
and #1436). The open pull request was #1299. This review was not open yet.
The home globe, the welcome, the quake question, the station, Canada's
smoke, June 2020 dust, Data sources, the cities, and the close-up are of
`index-BwUmFsM5.js`. The sun-glint stripes and the left green close-up
strip are gone. A city is still a circle of blocks on a flat colour, and
the station path is a thick band. #1437 and #1438 merged while this row
was being written, so they are not in the merged count or in these shots.
#1437 slims the station path. #1438 lets city blocks thin out and lights
the 3D button. The buildings in that pass are still plain boxes.

The 15:05 row: the 1.9s phone time is the median of 7 cold loads of the local
production preview at 390x844, device pixel ratio 2, software WebGL, a 4x CPU
slowdown, and Fast 4G. The seven times were 1.8s, 1.9s, 1.9s, 1.9s, 1.9s,
1.8s, and 1.8s (`index-DE40Kdj9.js`, this tree, main `9cf5694c`). The stop
is the moment `#loader` gains `is-hidden`, before the 0.6 s fade. Smoke was
the local Chromium `@smoke` set, 9 passed. The unit count is `npm test` on
this tree, 5999 passed. Eager JS is 232.6 and the entry is 46.5. Merged
since the 12:04 row is 13 (#1437 through #1449). The open pull request was
#1299. This review was not open yet. The laptop welcome, home globe, poles,
quake question, station, Paris, and Tokyo are `index-Bs-6CjTK.js`. The
close-up, Compare, Data sources, and the phone frames are
`index-Vw1Vzlt1.js`. #1448 and #1449 deployed after the last frame. The
colour bar in these shots still shows decimals, and the stories were not
reshot. The ocean is dark blue, the station path is a thin line, and city
blocks sit on a photo. Up close the walls are still grey boxes, and the
winter north is an empty dark circle.

The 18:25 row: the 1.0s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.2s, 1.1s, 1.1s, 1.0s,
1.0s, 1.0s, and 1.0s (`index-CxvzvYaX.js`, main `d3ada849`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. Smoke was the local Chromium
`@smoke` set, 9 passed. The unit count is `npm test` on this tree, 6087
passed. Eager JS is 221.7 and the entry is 39.7 (`index-Kv43fho6.js`, main
`14d1c841`). Merged since the 15:05 row is 15 (#1450 through #1464). The
open pull request was #1299. This review was not open yet. The home globe,
Today's Earth, the winter north, Compare, the planet question, the live
layers, the map details, Share view, Data sources, and Data status are
`index-BzMYd81r.js` (main `14d8bcf8`). The Paris street frames and the
phone loads are `index-CxvzvYaX.js`. #1463 and #1464 merged after those
frames, so they are in the bundle numbers and not in the shots. The empty
navy pole is gone, Compare opens on Nov 2016 against Nov 2026, and a close
wall has a grid of windows. The wind card says the data is 9 days old, and
the storm layer does not match Data status.

The 01:50 row: the 1.1s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.2s, 1.1s, 1.1s, 1.1s,
1.1s, 1.1s, and 1.2s (`index-D_8yXQEj.js`, main `cb75f30e`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. Smoke was the local Chromium
`@smoke` set, 9 passed. The unit count is `npm test` on this tree,
6116 passed. Eager JS is 222.1 and the entry is 39.9
(`index-D_8yXQEj.js`, the same file the site was serving for those loads).
Merged since the 18:25 row is 7 (#1465 through #1471). #1463 and #1464
are already inside that row's count of 15. The open pull request was
#1299. This review was not open yet. Every frame is
`index-D_8yXQEj.js` (main `cb75f30e`, pages branch `Deploy cb75f30`).
#1472 merged after the last frame, so its limb and night sky are not in
these shots, this bundle, or the merged count. The wind card says the
data is 8 minutes old, and Cyclones draws 2 storms, the same count as
Data status. A city search says Satellite photo while the ground stays
one olive colour, and the phone north of Today's Earth still shows a
flat teal wedge.

The 07:26 row: the 1.0s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.2s, 1.0s, 1.0s, 1.0s,
1.1s, 1.0s, and 1.0s (`index-COtxGKNI.js`, main `75c5c5b9`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. Smoke was the local Chromium
`@smoke` set, 9 passed. The unit count is `npm test` on this tree,
6170 passed. Eager JS is 221.9 and the entry is 39.4
(`index-COtxGKNI.js`, the same file the site was serving for those loads).
Merged since the 01:50 row is 11 (#1472 through #1482). The open pull
request was #1299. This review was not open yet. Every frame is
`index-COtxGKNI.js` (main `75c5c5b9`, pages branch `Deploy 75c5c5b`).
The home globe has a thin blue limb, a city search shows the streets,
the phone north has no teal wedge, Compare keeps the United States name
whole, a drawn region finishes 320 months, and phone Share view is one
"Link copied!" pill. The open phone satellite dock still covers the last
word of "Esri, Maxar, and others".

The 23:44 row: the 1.3s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 2.0s, 1.7s, 1.2s, 1.2s,
2.1s, 1.2s, and 1.3s (`index-DH2yeeVS.js`, main `c8ed0cc3`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.4s. The median moved from 1.0s to
1.3s, with two of the seven loads at 2.0s and 2.1s. Smoke was the local
Chromium `@smoke` set, 9 passed. The unit count is `npm test` on this tree,
6174 passed. Eager JS is 222.0 and the entry is 39.5, up from 221.9 and
39.4 (`index-DH2yeeVS.js`, the same file the site was serving for those
loads). Merged since the 07:26 row is 7 (#1483, #1484, #1486, #1487, #1488,
#1489, and #1490). #1485 was closed without merging. The open pull request
was #1299. This review was not open yet. Every frame is
`index-DH2yeeVS.js` (main `c8ed0cc3`, pages branch `Deploy c8ed0cc`). The
asset changed from `index-COtxGKNI.js`. The home globe has a thin blue
limb, Japan at country zoom is blue water with sharp greenery, and the
phone credit reads "Esri, Maxar, and others" on its own line. The score
holds at 8. A faint straight seam still shows in that sea, clearer on a
phone, and a tilted city is still capitals on plain blocks.

The 17:10 row: the 1.1s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.6s, 1.0s, 1.1s, 1.1s,
1.8s, 1.1s, and 1.0s (`index-ZwZ9xXGL.js`, main `7f893d29`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.2s. The median moved from 1.3s to
1.1s. Smoke was the local Chromium `@smoke` set, 9 passed. The unit count
is `npm test` on this tree, 6191 passed. Eager JS is 222.0 and the entry
is 39.5, the same as the 23:44 row (`index-ZwZ9xXGL.js`, the same file the
site was serving for those loads). Merged since the 23:44 row is 4 (#1491,
#1492, #1493, and #1494). Open pull requests were #1299 and #1495. This
review was not open yet. Every frame is `index-ZwZ9xXGL.js` (main
`7f893d29`). The score drops from 8 to 5 because a normal visit is the
weight: the globe is clear, share copies a link, and "Earthquakes today"
answers, but a slow phone search for a city stays on "Searching…" for 37
seconds and then lists an Oregon wildfire. The full walk is in
`docs/live-review-17/README.md`.

The 06:52 row: the 2.4s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 3.0s, 1.9s, 2.4s, 2.4s,
2.3s, 3.1s, and 4.0s (`index-DESOY7XV.js`, main `8ca856f8`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 2.6s. The median moved from 1.1s to
2.4s. One unthrottled desktop load hid the curtain in 0.88s, and one
unthrottled phone load hid it in 0.92s. Smoke was the local Chromium
`@smoke` set, 9 passed. The unit count is `npm test` on this tree, 6664
passed. Eager JS is 228.0 and the entry is 42.6 (`index-C8WcwLBo.js` on
this tree after the phone hint move; the live file was
`index-DESOY7XV.js`). Merged since the 17:10 row is 27 (#1496 through
#1522). Open pull requests were #1299 and #1495. This review was not open
yet. The live site served `index-DESOY7XV.js` (main `8ca856f8`, pages
branch `Deploy 8ca856f`). The score rises from 5 to 6. A first visit now
has Discover, Surprise me, Happening now, Tours, Wonders, Northern Lights,
Guess Where, Day and Night, Countries, the Space Station view, Compare,
Measure, a What's here card, Save postcard, and My Places, and
"Earthquakes today" answers "19 earthquakes of 4.5 or bigger" with the
U.S. earthquake survey named under the sentence. The phone search for
Austin now returns in about half a second, then still lists two Oregon
wildfires before Search all places, which does find Austin, Texas. After
Close, several loads stayed on Jul 2026 while the note still said the
newest data is Nov 2026. On a 390px phone the drag hint sat on Orbit here
until this tree moved that pill into the open band to the right. On a
laptop the same hint still wraps into a skinny stack beside Hide. The
Explore chip "Sunrise is sweeping across the Americas" is cut on a phone.
A Save postcard caption still says "Greetings from Tokyo!" over the
Atlantic or Pacific. Opening several tries in one visit can leave cards
stacked on the left. Fire tile requests from NASA GIBS failed in this
pass, with no page errors.

The 14:16 row: the 1.9s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 2.2s, 2.2s, 1.9s, 1.9s,
1.9s, 2.0s, and 1.8s (`index-CWaMAqzI.js`, main `4098a126`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 2.1s. The median moved from 2.4s to
1.9s. One unthrottled desktop load hid the curtain in 0.7s, and one
unthrottled phone load hid it in 0.9s. Smoke was the local Chromium
`@smoke` set, 9 passed. The unit count is `npm test` on this tree, 6672
passed. Eager JS is 228.1 and the entry is 42.7 on the live file. After
the rebase onto #1534, this tree is 228.2 and 42.8. Merged since the 06:52 row is 6 (#1523, #1524,
#1525, #1531, #1532, and #1533). Open pull requests were #1299, #1495,
#1526, #1527, #1528, #1529, and #1534. This review was not open yet.
The live site served `index-CWaMAqzI.js` (main `4098a126`). The score
rises from 6 to 7. Typing Austin now lists Austin, Texas first. Save
postcard says "View from the Pacific Ocean" or "View from the Atlantic
Ocean". Opening Guess Where closes Northern Lights. The phone drag hint
stays clear of Orbit here, and the phone sunrise chip says Sunrise now.
Discover, Surprise me, Happening now, Tours, Day and Night, Northern
Lights, the Space Station view, Guess Where, and What's here all open
and read in plain words. On a 1440 laptop the welcome card still squeezes
Explore into a 60px strip, so the chips vanish and Hide sits on Draw.
This tree drops that row under the welcome card, shortens the welcome
line to "Earth right now. Try a place.", and names the sunrise chip
Sunrise now on a laptop too. After Close, several loads still showed
Jul 2026. The full walk is in `docs/live-review-19/README.md`.

The 18:54 row: the 1.0s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.0s, 1.0s, 1.0s, 1.0s,
1.0s, 1.0s, and 1.0s (`index-BHXKSoxH.js`, main `4dd386df`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. The median moved from 1.9s to
1.0s. One unthrottled desktop load hid the curtain in 0.85s, and one
unthrottled phone load hid it in 0.77s. Smoke was not run in this round.
The unit count is `npm test` on this tree, 6699 passed. Eager JS is 227.7
and the entry is 42.9 on the live file (32 scripts). Merged since the
14:16 row is 10 (#1526, #1534, #1535, #1536, #1537, #1538, #1539, #1540,
#1541, and #1542). Open pull requests were #1299, #1495, #1527, #1528,
and #1529. This review was not open yet. The live site served
`index-BHXKSoxH.js` (main `4dd386df`, pages branch `Deploy 4dd386d`).
The score rises from 7 to 8. Every cold load opened on Nov 2026, with no
Jul 2026 flash. The laptop welcome line reads "Earth right now. Try a
place.", and Explore shows Countries, Fires burning in Chad, Sunrise now,
and Hide under that card, clear of Draw. Austin lists Austin, Travis
County, Texas first on a laptop and a phone. The place card shows weather,
sunrise, and the three actions, and it stays off the dock. Tokyo lists
the capital first. A phone ocean tap opens What's here for the South
Atlantic, with weather and Share this spot, and without a stuck Sampling
line. Discover keeps its title pinned while the list scrolls, and the
phone menu ends above N, Whole Earth, and Orbit here. More puts Save
postcard first on a laptop, with the same row style as the other items.
Guess Where offers Today's Challenge and Endless. `#tour=ring-of-fire`
opens on Mount Fuji, stop 1 of 6, and Share this tour says Link copied.
`#wonder=grand-canyon` opens the Grand Canyon card. Share view says Link
copied on a laptop and a phone. What still trips a first visit: on a
390px phone the Explore row clips Sunrise now to "Su" beside Hide. A
city search still sits on a flat olive blur for a few seconds while the
dock says Sharpening this photo. One laptop Save postcard pass left the
preview image blank, while the phone preview drew the Atlantic globe.
The phone 20 year history card can still say Sampling just after it
opens. Nominatim from this review machine answered with a blocked
cross-origin search, so a few console lines mention that host. The
Austin list still ranked Austin, Texas first. App page errors: none.

The 01:53 row: the 1.0s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.1s, 1.0s, 1.0s, 1.0s,
1.0s, 1.0s, and 1.0s (`index-B-4vBlHp.js`, main `78bbadd6`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. The median stayed at 1.0s. An
earlier 7 load pass on `index-iyJc0-Ft.js` (main `40d46ecc`) was also
1.0s, from 1.0s to 1.7s. Smoke was not run in this round. The unit count
is `npm test` on this tree, 6995 passed. Eager JS is 232.9 and the entry
is 44.9 on the live file (34 scripts), and the local production build of
`78bbadd6` matches those sizes. Merged since the 18:54 row is 42 (#1544
through #1585). Open pull requests were #1299, #1495, #1527, and #1528.
This review was not open yet. The live site served `index-B-4vBlHp.js`
(main `78bbadd6`, pages branch `Deploy 78bbadd`). The longer desktop and
phone walk, including Tokyo weather, Austin history, night lights, Lake
Mead water, rain, snow water, Surprise me, and Happening now, ran while
the site still served `index-iyJc0-Ft.js` (main `40d46ecc`). After
`78bbadd6` published, cold load and the Austin and Tokyo lists were
checked again on the new file. The score stays at 8. Every cold load
opened on Nov 2026, with no Jul 2026 flash, no page errors, no console
errors, no HTTP 4xx or 5xx, and no Retry chip on the first screen. The
phone Explore row now shows Sunrise now in full. Discover opens with See
Earth in one minute, Night lights, and Lakes and rivers up close. Night
lights paints the 2016 city glow with a dark to bright key. Discover
Lake Mead shows the reservoir and the Colorado River as blue water in
August 2026, and the phone swipe no longer froze. Rain and snow paints
25 Dec with Drizzle, Steady rain, and A downpour. Snow water opens on
August 2025 with a 0 mm to 120 mm key. Tokyo lists the capital first.
The place card shows Clear sky, 7°C, today's low and high, and sunrise
and sunset, then "Over 20 years: greener, wetter, and noticeably warmer,
1.4°C." Austin lists Austin, Travis County, Texas first on a phone when
place search answers, and the card shows Clear sky, 12°C, wind, low and
high, and "Over 20 years: greener and 0.6°C warmer." Surprise me opens
Bora Bora on a laptop and Sahara dust on a phone, and Another spot moves
to a different curated card. Happening now lists live quakes with See it
on a laptop and a phone. What still trips a first visit: a city search
still sits on a soft photo for a few seconds while the card says
Sharpening this photo. August snow water over the Rockies is a scatter
of coarse purple cells, and a whole Earth view of that month is nearly
empty. Surface water still shows blocky orbital strips away from Lake
Mead. On one phone Happening now pass the drawer said Volcanoes 0 while
the laptop said Volcanoes 4, and the third quake card sat under the
timeline. On `index-iyJc0-Ft.js` the longer phone Austin list sat on N.
On `index-B-4vBlHp.js` that list ends above the welcome card and the
camera stack hides while the list is open. One earlier phone Austin
pass, while place search from this machine failed, listed two Oregon
wildfires and Search all places, with no Austin, Texas row. App page
errors: none.

The 14:17 row: the 1.0s phone time is the median of 7 cold loads of
https://roamingeye.org at 390x844, device pixel ratio 2, software WebGL, a
4x CPU slowdown, and Fast 4G. The seven times were 1.7s, 1.0s, 1.0s, 1.0s,
1.0s, 1.0s, and 1.0s (`index-BbIekAvU.js`, main `e807ea07`). The stop is
the moment `#loader` gains `is-hidden`, before the 0.6 s fade. The picture
was ready at 0.7s and the scripts at 1.1s. The median stayed at 1.0s. An
earlier idle 7 load pass was 1.2s, from 1.0s to 2.2s. A pass that ran
beside `npm test` was 1.7s, from 1.2s to 2.0s. Smoke was not run in this
round. The unit count is `npm test` on this tree, 7120 passed. Eager JS is
236.6 and the entry is 47.4 on the live file (37 scripts). Merged since
the 01:53 row is 13 (#1588, #1589, #1590, #1591, #1592, #1595, #1597,
#1598, #1599, #1600, #1603, #1607, and #1610). Open pull requests were
#1299, #1495, #1527, #1528, #1593, #1594, #1596, #1601, #1602, #1604,
#1605, #1606, #1608, #1609, #1611, #1612, and #1613. This review was not
open yet. The live site served `index-BbIekAvU.js` (main `e807ea07`, pages
branch `Deploy e807ea0`) for the whole walk. The score stays at 8. Every
cold load opened on Nov 2026 Greenery, with Sunrise now whole on a phone,
no page errors, and no Retry chip on the first screen. The laptop view
picker is easier to scan, with short lines under Satellite photo,
Greenery, Rain and snow, and Night lights. Draw region offers Amazon,
Lake Mead, and Houston as one-tap samples, and the Amazon card says the
area is lush green. Discover Mountain snowpack opens March 2025 with
Rockies snow on a laptop and a phone. Snow cover opens November over
Canada, and Smoke and dust opens August 2026 with a dust plume over West
Africa. A first-visit city search still flies. Tokyo lists the capital
first, and the card shows Clear sky, 0°C, today's low and high, and
sunrise and sunset. The Tokyo photo is readable after a few seconds.
Austin lists Austin, Travis County, Texas first. Weather on that card
can take longer: one pass still said Looking up Austin, and a later pass
showed Clear sky, 17°C. Discover Lake Mead starts as a tan blur with a
blue square, then shows the reservoir and the Colorado River on a laptop
and a phone. The timeline scrub from Nov 2026 to Mar 2026 works on both
sizes. A phone tap on Mali names the country. Asking how many earthquakes
today answers 13 earthquakes of 4.5 or bigger, with the group around
Indonesia. Rain and snow paints 26 Dec, and Night lights paints the 2016
city glow. What still keeps this from 9, ranked by how hard it hits a
first visit: a city close-up can stay half soft at 12 seconds, with a
blurred band down the photo, while the card says Sharpening this photo.
Surface water from the view card flies a laptop into a soft close-up that
still shows almost no lake after 20 seconds, and the same card on a phone
leaves a dark whole Earth on Nov 2026 with almost no water. Snow water
from More views still opens August 2025, says this month has little snow,
and paints coarse purple cells, while Discover snowpack opens March.
Austin search still lists two Oregon wildfires under the Texas rows, and
the phone list sits on the N button. Happening now said Volcanoes 0 and
All 17 on the first laptop pass, then Volcanoes 4 and All 21 later.
Storms stayed 0. On a phone the third quake card sits under the timeline,
and some fire cards say Fires burning in Earth. A tap often says live
weather is unavailable, including the Mali tap and several ocean taps,
while one later ocean tap did show Mostly clear, 24°C. The phone view
sheet cuts Smoke and dust at the timeline, so Snow cover and the other
extra views need a scroll. One laptop console line was a 429 from
stac.overturemaps.org, and search still answered. App page errors: none.

# Loop scorecard

One row per round. Cheap to refresh. `npm run loop:score` fills the columns
it can measure and appends a row. It leaves phone first-globe time, the smoke
result, and the reviewer score as `n/a` unless you pass them in:

- `LOOP_SCORE_PHONE`, for example `0.8s`
- `LOOP_SCORE_SMOKE`, for example `pass` or `not run`
- `LOOP_SCORE_REVIEW`, the score out of 10 and one line on why

Times are US Central. Phone first-globe time is the moment the loading
curtain hides. This repo has no Playwright timer for that, so the script
does not invent one. Eager JS is the gzip size of every script linked from
`dist/index.html` (the entry plus its modulepreloads). Entry is that module
script alone. Lazy chunks are not in either number.

The August 2026 sheet (currency, reachability, file sizes) is in git history.
It is not this table.

| When (Central)      | Phone first globe | Eager JS kB | Entry kB | Unit tests | Smoke   | Open PRs | Merged since last | Review                                                                                                                                                                                                            |
| ------------------- | ----------------- | ----------- | -------- | ---------- | ------- | -------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-08 15:47 CT | 0.8s              | 232.8       | 48.0     | 5735       | not run | 1        | n/a               | 6/10. The first globe is clear and the names are plain. The first question on a phone is a one-word strip over a torn photo.                                                                                      |
| 2026-12-08 16:38 CT | 2.7s              | 234.3       | 49.2     | 5752       | pass    | 2        | 5                 | 6/10. The Sahara tour now fills the screen and the phone answer is readable. Asking about quakes still tears the globe into a photo, and the station answer said the Indian Ocean while the view was the Pacific. |
| 2026-12-08 17:50 CT | 2.1s              | 235.2       | 49.9     | 5770       | pass    | 1        | 6                 | 6/10. The wide globe, the dust tour, and a quake question now look like a map. Asking where the station is zooms into Africa and says the Atlantic, and searching Paris is a green blur.                          |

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

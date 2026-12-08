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

| When (Central)      | Phone first globe | Eager JS kB | Entry kB | Unit tests | Smoke   | Open PRs | Merged since last | Review                                                                                                                       |
| ------------------- | ----------------- | ----------- | -------- | ---------- | ------- | -------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-08 15:42 CT | 0.8s              | 232.5       | 47.9     | 5727       | not run | 1        | n/a               | 6/10. The first globe is clear and the names are plain. The first question on a phone is a one-word strip over a torn photo. |

The 0.8s phone time is one cold load of https://roamingeye.org at 390x844,
software WebGL, from navigation until the loading curtain hid (measured
0.84s). That load still showed the one-word answer strip. The strip, the sea
name, the satellite cards, tour cinema, and the GPM rain layer merged to main
after the load. Smoke was not run in this round. Bundle sizes and the PR
counts are from this tree. The open pull request was #1299. The unit
count is `npm test` on this tree, 5727 passed. `vitest list` undercounts
`it.each`.

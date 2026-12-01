# Cyclones layer preview shots

Before and after screenshots for roadmap item 7c (active tropical cyclones).

## Files

- `before-cyclones-off.png`: default globe with the Cyclones overlay off.
- `after-irma-fixture.png`: Cyclones on with `?cyclonesPreview=1`, which loads
  `public/data/cyclones-preview.json` (Hurricane Irma, September 2017 fixture),
  framed on the storm.
- `after-irma-night.png`: the same fixture with the Night vision look.

Regenerate the after frames with `npm run dev`, then
`node scripts/capture-cyclones-preview.mjs`.

The preview query is for documentation and QA only. Production visitors read
the hourly NHC snapshot at `public/data/cyclones.json`.

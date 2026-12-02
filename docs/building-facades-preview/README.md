# Building facades

Tilted close view of Midtown Manhattan, before and after the window grids.

The share link stores a unit-globe latitude. These frames use the globe angle
for Midtown, pitched about 60 degrees, at the closest the camera can sit (a
few hundred metres up). Day is a June afternoon. Night is 10:30 pm in New
York, when the sun is below the horizon and the warm windows turn on.

Desktop frames are 1440 by 900. Phone frames are 390 by 844.

- `before-desktop-midtown-day.png` and `before-phone-midtown-day.png`: shaded
  blocks, no windows.
- `before-desktop-midtown-night.png` and `before-phone-midtown-night.png`: the
  same blocks after dark.
- `after-desktop-midtown-day.png` and `after-phone-midtown-day.png`: window
  grids, brick, concrete, and glass tones, lighter roofs.
- `after-desktop-midtown-night.png` and `after-phone-midtown-night.png`: the
  same view with a scatter of warm lit windows.

Regenerate the after frames with the dev server running:

```
node scripts/capture-building-facades-preview.mjs
```

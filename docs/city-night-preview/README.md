# City night ground

Tilted close view of Midtown Manhattan. At night the 3D buildings already
had warm windows, and the satellite photo under them stayed bright daylight.
These frames show that photo darkened and tinted once the sun is down, with
a street-light glow along the roads.

The share link stores a unit-globe latitude. These frames use the globe angle
for Midtown, pitched about 60 degrees, at the closest the camera can sit (a
few hundred metres up). Day is a June afternoon. Dusk is 4:32 pm in New York
on a December evening, just after sunset. Night is 10:30 pm.

Desktop frames are 1440 by 900. Phone frames are 390 by 844.

- `before-desktop-midtown-day.png` and `before-phone-midtown-day.png`: the
  daytime photo, unchanged.
- `before-desktop-midtown-dusk.png` and `before-phone-midtown-dusk.png`: the
  same view just after sunset, with the photo still bright.
- `before-desktop-midtown-night.png` and `before-phone-midtown-night.png`:
  lit windows over a bright daytime photo.
- `after-desktop-midtown-day.png` and `after-phone-midtown-day.png`: the same
  day view. The night darkening is hidden while the sun is up.
- `after-desktop-midtown-dusk.png` and `after-phone-midtown-dusk.png`: the
  photo part way to night, windows starting to light, streets starting to glow.
- `after-desktop-midtown-night.png` and `after-phone-midtown-night.png`: dark
  ground, warm windows, and lit streets.

Regenerate the after frames with the dev server running:

```
node scripts/capture-city-night-preview.mjs
```

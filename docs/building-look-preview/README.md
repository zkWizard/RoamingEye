# Building look

Tilted close views of Manhattan, before and after the building shading and the
ground-height fix.

The share link stores a unit-globe latitude. These frames use the globe angle
for Midtown and Lower Manhattan, pitched about 60 degrees, at the closest the
camera can sit (a few hundred metres up).

- `before-desktop-midtown.png` and `before-desktop-lower-manhattan.png`: 1440
  by 900. Plain white blocks, bases lifted off the photograph.
- `before-phone-midtown.png`: 390 by 844, same Midtown view.
- `after-desktop-midtown.png` and `after-desktop-lower-manhattan.png`: the same
  frames. Footprints sit on the terrain, and each face is shaded by the sun.
- `after-phone-midtown.png`: the phone frame.

Regenerate the after frames with the dev server running:

```
node scripts/capture-building-look-preview.mjs
```

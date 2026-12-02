# Phone load and frame time

Same views before and after the phone performance work. Nothing in the settled
picture is meant to change: same month, same dock, same buildings.

Shots are CSS pixels, 1440 by 900 and 390 by 844.

| View                  | Before                         | After                         |
| --------------------- | ------------------------------ | ----------------------------- |
| Default, desktop      | `before-desktop-default.png`   | `after-desktop-default.png`   |
| Default, phone        | `before-phone-default.png`     | `after-phone-default.png`     |
| Manhattan 3D, desktop | `before-desktop-manhattan.png` | `after-desktop-manhattan.png` |
| Manhattan 3D, phone   | `before-phone-manhattan.png`   | `after-phone-manhattan.png`   |

## How the numbers were taken

Both builds were the production preview (`npm run build` then `vite preview`)
in headless Chromium with software WebGL (SwiftShader). No GPU.

**Lighthouse 12**, mobile, simulated throttling, a fresh profile so the welcome
card is on screen. The welcome caption is the LCP element. It appears when the
first imagery arrives, so a slow first picture shows up here as a long LCP.
Lighthouse then stretches main-thread time the way it models a slow phone, which
is why these seconds are much larger than the real trace below.

**Real phone trace.** Viewport 390 by 844 at device pixel ratio 2, touch, slow
4G (150 ms latency, 1.6 Mbps down, 750 Kbps up) and a 4x CPU slowdown. The
welcome card is dismissed, matching a return visit. "First globe" is the time
from navigation until the loading curtain hides. Frame times are 89 frames
starting 2.5 seconds after that. On Manhattan the frame sample waits until
building tiles are actually drawing. The old curtain hid only after those tiles
were already up, so the before sample was the settled 3D view. The new curtain
hides earlier, and the wait keeps the two samples on the same settled view.

## Lighthouse, default view, welcome showing

| Metric                   | Before   | After    |
| ------------------------ | -------- | -------- |
| Performance score        | 0.27     | 0.30     |
| Largest contentful paint | 75.1 s   | 48.8 s   |
| Total blocking time      | 9,320 ms | 8,450 ms |
| Cumulative layout shift  | 0.002    | 0        |
| First contentful paint   | 4.1 s    | 3.8 s    |
| Speed index              | 12.7 s   | 8.4 s    |

## Real phone trace

### Default view

| Metric                   | Before  | After   |
| ------------------------ | ------- | ------- |
| First globe              | 3.17 s  | 2.66 s  |
| Median frame             | 33.4 ms | 49.9 ms |
| 95th percentile frame    | 83.3 ms | 83.3 ms |
| Largest contentful paint | 0.98 s  | 1.16 s  |
| Total blocking time      | 503 ms  | 917 ms  |
| Cumulative layout shift  | 0.397   | 0.004   |
| Draw calls in one frame  | 10      | 6       |

With the welcome dismissed, LCP is the wordmark, not the globe. The layout
shift of 0.397 was the phone dock painting wide at the top and then jumping
to the bottom when the script arrived. Lighthouse's simulated run did not
catch that jump (its CLS was already about 0). The real throttle did.

Frame time on the default view did not get faster on this software renderer.
The median moved from 33 ms to 50 ms and the 95th stayed at 83 ms. Draws
dropped because the photo terrain had not filled in yet at the sample.

### Manhattan 3D

| Metric                   | Before   | After   |
| ------------------------ | -------- | ------- |
| First globe              | 92.7 s   | 19.9 s  |
| Median frame             | 133.4 ms | 50.0 ms |
| 95th percentile frame    | 150.1 ms | 83.4 ms |
| Largest contentful paint | 0.54 s   | 7.08 s  |
| Total blocking time      | 6,082 ms | 546 ms  |
| Cumulative layout shift  | 0        | 0       |
| Draw calls in one frame  | 5,336    | 18      |

The old Manhattan curtain waited on a full-size shaded-relief image while
elevation tiles and building tiles shared the same slow connection. The first
picture is now a small one, so the curtain lifts while the sharp image and the
3D tiles finish. Building footprints in a tile are one mesh, so the settled
view draws 18 times instead of 5,336 and the frames are shorter. The blocks
are in the same places (see the shots). LCP on this trace got later: with the
welcome dismissed it is a late text paint, not the globe.

## What changed

- The first Earth image is 512 by 256, requested from a small script in the
  page head while the 3D code is still downloading. The 2048 by 1024 composite
  replaces it. A settled view is the sharp image.
- Month previews and the "what is the newest month" check wait until that
  first image is on screen, so they do not take the connection the curtain
  is waiting on.
- On a phone, the dock is already folded before the bundle runs, so the first
  paint matches the settled layout.
- Each building tile is one draw. The shared material is unchanged.
- If a short run of frames is slower than 25 fps, the resolution steps down
  once, then the existing two-second check takes over. A boot hitch cannot
  walk the resolution to the floor and leave it there.

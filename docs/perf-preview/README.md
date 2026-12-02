# Phone load and frame time

Same views before and after the phone performance work. The default view is
the same settled picture. The Manhattan frames were retaken after this branch
was rebased onto the facade shader: day is a June afternoon, night is 10:30 pm
in New York, when the warm windows turn on. That is the same Midtown camera as
the facade frames.

Shots are CSS pixels, 1440 by 900 and 390 by 844, except the prime frame below.

| View                         | Before                         | After                               |
| ---------------------------- | ------------------------------ | ----------------------------------- |
| Default, desktop             | `before-desktop-default.png`   | `after-desktop-default.png`         |
| Default, phone               | `before-phone-default.png`     | `after-phone-default.png`           |
| Manhattan 3D, desktop, day   | `before-desktop-manhattan.png` | `after-desktop-manhattan-day.png`   |
| Manhattan 3D, phone, day     | `before-phone-manhattan.png`   | `after-phone-manhattan-day.png`     |
| Manhattan 3D, desktop, night | `before-desktop-manhattan.png` | `after-desktop-manhattan-night.png` |
| Manhattan 3D, phone, night   | `before-phone-manhattan.png`   | `after-phone-manhattan-night.png`   |

`after-phone-prime.png` is the default view on a 3x phone (390 by 844 CSS
pixels, the file is 1170 by 2532), taken 300 ms after the 512 by 256 image
appears and before the sharp composite replaces it. The globe draws that
canvas at 2x, which is its pixel cap, so the small image is soft on a 3x
screen. The loading curtain has already hidden.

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
| Median frame             | 33.4 ms | 33.4 ms |
| 95th percentile frame    | 83.3 ms | 66.8 ms |
| Largest contentful paint | 0.98 s  | 1.15 s  |
| Total blocking time      | 503 ms  | 626 ms  |
| Cumulative layout shift  | 0.397   | 0.004   |
| Draw calls in one frame  | 10      | 6       |

With the welcome dismissed, LCP is the wordmark, not the globe. The layout
shift of 0.397 was the phone dock painting wide at the top and then jumping
to the bottom when the script arrived. Lighthouse's simulated run did not
catch that jump (its CLS was already about 0). The real throttle did.

Frame time on the default view did not get faster on this software renderer.
An earlier run of the same trace measured a 50 ms median. This retake, after
the facade rebase, measured 33 ms, the same as before, and a 95th of 67 ms.
Draws dropped because the photo terrain had not filled in yet at the sample.

### Manhattan 3D

| Metric                   | Before   | After   |
| ------------------------ | -------- | ------- |
| First globe              | 92.7 s   | 19.8 s  |
| Median frame             | 133.4 ms | 50.0 ms |
| 95th percentile frame    | 150.1 ms | 83.4 ms |
| Largest contentful paint | 0.54 s   | 7.06 s  |
| Total blocking time      | 6,082 ms | 603 ms  |
| Cumulative layout shift  | 0        | 0.009   |
| Draw calls in one frame  | 5,336    | 12      |

The old Manhattan curtain waited on a full-size shaded-relief image while
elevation tiles and building tiles shared the same slow connection. The first
picture is now a small one, so the curtain lifts while the sharp image and the
3D tiles finish. Each building tile is one mesh. That grouping belongs to the
facade shader on main, and this branch leaves it in place, so the window grid,
the wall materials, and the lit night windows render the same way. The settled
view draws 12 times instead of 5,336 and the frames are shorter. LCP on this
trace got later: with the welcome dismissed it is a late text paint, not the
globe.

## What changed

- The first Earth image is 512 by 256, requested from a small script in the
  page head while the 3D code is still downloading. The 2048 by 1024 composite
  replaces it. A settled view is the sharp image.
- Month previews and the "what is the newest month" check wait until that
  first image is on screen, so they do not take the connection the curtain
  is waiting on.
- On a phone, the dock is already folded before the bundle runs, so the first
  paint matches the settled layout.
- Each building tile stays one draw, which is how the facade shader already
  draws the window grid, the wall materials, and the lit night windows.
- If a short run of frames is slower than 25 fps, the resolution steps down
  once, then the existing two-second check takes over. A boot hitch cannot
  walk the resolution to the floor and leave it there.

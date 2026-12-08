# Startup check after 7 December

About 38 changes landed on 7 December (looks, Ask the planet, tours, crisper
science layers, live feed caching, and new icons). This note measures the
opening download before that day, on main after it, and after the fix in this
change. The picture on screen did not change. The opening view still shows
Greenery for November 2026.

Shots are CSS pixels, desktop 1440 by 900 and phone 390 by 844, taken from a
local production preview once the loading curtain has lifted. Software WebGL,
no GPU. The welcome story is dismissed, the same as a return visit.

## What changed

The app used to wait on one large science file before it could run. That file
held the timeline and the legend, which the first picture needs, and also the
probe notes, which the first picture does not draw. The page listed the file
as something not to preload, so the browser discovered it only after the entry
file had parsed.

The timeline, legend, and quake list now sit in one smaller file that is
preloaded with the entry. Probe notes download later, when someone asks about
a place. Street building drawings are no longer pulled into the opening
download. They still load when a close 3D view needs them.

## Bundle size

Gzip sizes use the same Node gzip as `scripts/check-bundle-size.mjs`.

Eager JS is the entry file plus every file the HTML preloads. Blocking JS is
every file the entry must finish before the app can run. Before this change
those two numbers differed, because the science file was a static import that
the HTML deliberately did not preload.

|             |    6 Dec | Main, 8 Dec |    After |
| ----------- | -------: | ----------: | -------: |
| Entry chunk |  45.1 kB |     47.2 kB |  47.3 kB |
| Eager JS    | 213.9 kB |    218.1 kB | 230.6 kB |
| Blocking JS | 259.6 kB |    265.3 kB | 230.6 kB |
| Stylesheet  |  17.1 kB |     23.8 kB |  23.8 kB |

Eager JS went up because the timeline and legend moved out of the hidden
science file and into a preloaded file (21.1 kB). Blocking JS, the number
that has to finish before the globe code runs, dropped by 34.7 kB. The probe
notes file is 13.2 kB and is no longer on that path. The entry stays under
its 50 kB cap. The three.js file is unchanged at 143.5 kB (cap 148). The
terrain file went from 35.5 kB to 36.7 kB (cap 40) because the Earth shape
math moved in with the terrain code. Building drawings went from 9.5 kB to
7.5 kB (cap 28). That spare room was already there, so the caps stay put.

6 December is commit `05bd0841`, the last main commit before 7 December
(20:00 US Central on 6 December). Main on 8 December is `e64d24bc`.

## Time to a globe

Median of three loads. Cache off.

Phone is 390 by 844 at device pixel ratio 2, touch, a 4x CPU slowdown, and
Fast 4G: 165 ms latency, about 1.0 MB/s down, about 0.17 MB/s up. Desktop is
1440 by 900 with no slowdown.

First globe is the moment the loading curtain hides. Sharp globe is the moment
the 2048 by 1024 picture replaces the small starter picture.

6 December and main were measured in one pass. The after column is a later
pass on the same machines. In that later pass, main was phone first 1.62 s
and sharp 8.88 s, desktop first 0.96 s and sharp 4.54 s.

|                           |   6 Dec | Main, 8 Dec |   After |
| ------------------------- | ------: | ----------: | ------: |
| Phone, first globe        |  1.61 s |      1.62 s |  1.64 s |
| Phone, sharp globe        |  8.08 s |      8.76 s |  9.45 s |
| Phone, requests in 10 s   |     122 |         127 |     127 |
| Phone, bytes in 10 s      |  6.4 MB |      6.6 MB |  7.0 MB |
| Desktop, first globe      |  0.94 s |      0.98 s |  0.92 s |
| Desktop, sharp globe      |  4.83 s |      4.24 s |  4.47 s |
| Desktop, requests in 10 s |     202 |         213 |     222 |
| Desktop, bytes in 10 s    | 31.9 MB |     31.8 MB | 32.3 MB |

The phone's first globe did not move. It is waiting on the small NASA starter
picture, not on the JavaScript this change removed. The sharp picture stays in
the same band. NASA tile time moves more than this change does, and two of
the earlier after loads sat near 10 s while one matched 6 December. The bytes
are almost all imagery tiles.

7 December itself added about 2 kB to the entry and about 6 kB to the
blocking JavaScript, plus about 7 kB to the stylesheet. The first globe on a
phone stayed about 1.6 s.

## First frame

Desktop before

![Desktop first frame before](before-desktop-1440x900.png)

Desktop after

![Desktop first frame after](after-desktop-1440x900.png)

Phone before

![Phone first frame before](before-phone-390x844.png)

Phone after

![Phone first frame after](after-phone-390x844.png)

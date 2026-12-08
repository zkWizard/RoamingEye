# Probe inversion validation

_How accurate is the point/region probe, really?_ This page answers that with
numbers, honestly — including where the tool is weak.

## What is validated

RoamingEye's probe reconstructs a physical value by sampling a pixel of NASA
GIBS's **rendered** imagery and inverting its colour through our legend
gradient onto the layer's physical scale. GIBS publishes the **colormap** it
draws each layer with — the authoritative mapping from data value to colour.
So we can measure the probe's inversion directly: feed every colour in GIBS's
colormap through our production inversion and compare the recovered value to
the true one.

The residuals below are the **real accuracy of the inversion pipeline** for
each calibrated layer, and they are re-measured twice over:

- **On every change**, offline, against a pinned copy of the same colormaps
  (`src/lib/gibsColormaps.json`, retrieved from GIBS and regenerated with
  `node scripts/snapshot-colormaps.mjs`). Editing a legend gradient, a probe
  scale or a unit conversion changes the real accuracy, so that edit fails CI
  until these figures are re-committed
  (`src/lib/gibsColormapSnapshot.test.ts`).
- **Weekly**, over the network, against the live colormaps
  (`contract/inversion-validation.contract.test.ts`) — which also re-checks
  the pinned copy, so the offline ramps cannot quietly go stale if NASA
  re-renders a palette.

This table is kept in sync with the measured figures by a CI drift-guard.

## Results (precipitation, air temperature, and sea surface temp re-measured 2026-08-11; soil moisture 2026-08-12; others 2026-07-09)

| Layer                 | RMSE                   | Colours recovered | Verdict                           |
| --------------------- | ---------------------- | ----------------- | --------------------------------- |
| Vegetation (NDVI)     | **0.024** (scale 0–1)  | 140 / 140         | Good — usable for absolute values |
| Precipitation         | **20.19** mm/hr        | 109 / 109         | Rough at the heavy end            |
| Air temperature (2 m) | **0.485** K            | 180 / 180         | Good — usable for absolute values |
| Aerosol optical depth | **0.13** (scale 0–0.9) | 180 / 180         | Good — usable for absolute values |
| Sea surface temp      | **1.0** °C             | 213 / 213         | Good — usable for absolute values |
| Soil moisture         | **0.23** kg/m²         | 50 / 50           | Good — usable for absolute values |
| Land surface temp     | **0.317** K            | 250 / 250         | Good — usable for absolute values |

Land surface temperature was the last all-no-data layer: until 2026-08-13 its
legend was a hand-drawn blue → green → yellow → red gradient, while GIBS renders
`MODIS_Land_Surface_Temp` as a full-spectrum rainbow (magenta → violet → blue →
cyan → green → yellow → orange → red) over 200.3–349.7 K. The two had so little
in common that **all 250 published ramp colours** fell outside the no-data
threshold: the probe returned no value at all for any land pixel, at any date,
and the layer carried no RMSE to quote. Rebuilding the stops on that colormap's
hue corners moved it from unreadable to the tightest temperature layer in the
table. Note that the ramp's cold stop is GIBS's magenta with red pulled 197 →
194 — pure magenta sits 58 units from the published colour, inside the 60-unit
no-data threshold, so the unmodified hue would let an off-gradient magenta pixel
read as a 200 K measurement.

Precipitation was a monthly GLDAS rate (`0.27 mm/day` over `50 / 50` colours)
until 2026-12-08. The rain layer is now GPM IMERG, one day of the month, in
mm/hr, on a logarithmic green-to-red ramp. All 109 closed rain colours invert.
The darkest reds are held at a clearly red `#5e0000` so a blank black pixel
is not read as the heaviest rain, and those darker reds therefore come back
as about 36 mm/hr. That is what lifts the error to 20.19 mm/hr. Light rain,
the green end of the bar, is much tighter than that average.

2 m air temperature was `19.0 K` over `46 / 90` colours until 2026-08-11. Its
legend was a hand-drawn five-stop gradient that opened on violet, which is
GIBS's _below-220 K_ overflow colour rather than the blue it paints at 220 K,
ran through a green the ramp never reaches, and ended on a dark red GIBS never
paints either. Half the ramp therefore sat further from the gradient than the
no-data threshold and was rejected outright, and what did invert was biased by
the misplaced ends. GIBS draws the layer by interpolating nine ColorBrewer
Spectral anchors across 220–310 K; taking the nine stops from that colormap
reproduces the rendered ramp instead of approximating it, and the layer joined
precipitation at the top of the table. The same treatment for the remaining
approximate gradients is
[#170](https://github.com/zkWizard/RoamingEye/issues/170).

That fidelity was bought with a little noise headroom, and the trade is worth
stating: the Spectral ramp passes through a near-white pale-yellow shoulder
around 271 K where consecutive temperatures differ by only a channel or two, so
JPEG-scale colour noise can slide a reading there further than elsewhere on the
bar (`probe.accuracy.test.ts` bounds it at 0.162 of the scale, versus 0.014
median across the whole ramp). The table's RMSE is measured on the colormap's
exact colours; readings near 271 K carry this extra transport uncertainty on
top.

Air temperature's denominator was also corrected on 2026-08-11, from 90 to
the ramp's true 180. GIBS prints that colormap's tooltips rounded to whole
kelvin while the ramp itself steps 0.5 K, so 90 entries show a zero-width
range ("222 – 222") and the parser had been discarding them as unusable. A
zero-width printed range still names a value — its midpoint — so they are now
kept, and with the rebuilt stops all 180 invert (RMSE 0.485 K over the full
ramp). Half of this colormap had never been measured before the correction,
and the place panel, which decodes rendered pixels through these same
entries, had been resolving each of those 90 colours to its nearest
surviving neighbour — exactly 0.5 K away in every case.

Sea surface temperature was `5.1 °C` over `128 / 213` colours until
2026-08-11. Its legend was a smooth cool-to-warm gradient, but GIBS renders
MODIS SST on a _spectral_ ramp — magenta and deep blue for cold water,
green/yellow through the subtropics, red at the warm end. The two ramps
disagree most in the middle, and the effect was not subtle: **all 27 ramp
colours between 20 °C and 24 °C fell outside the no-data distance**, so
ordinary subtropical water probed as "no data", while a true 8 °C inverted to
0.0 °C. Rebuilding the stops from that colormap recovers every published ramp
colour.

One deliberate exception remains at the cold end. GIBS's 0–2 °C colours sit
only **53 units** from the black it renders where the L3 product carries no
SST — inside the 60-unit no-data threshold — so drawing them faithfully would
turn land, sea ice, and cloud into plausible near-freezing water. The legend
therefore anchors its cold end at GIBS's ~2 °C hue instead. Empty pixels stay
rejected; the price is absolute accuracy below ~4 °C, where RMSE is 2.8 °C
against 0.1–0.4 °C over the rest of the ramp. Water that cold is also where
MODIS most often reports no SST at all. Separately, a heavily compressed
near-black pixel (≳ 20 per channel away from black) can still reach the deep
blue cold stops; the place card addresses that with its own tighter threshold.

Soil moisture was `8.2 kg/m²` over `21 / 50` colours until 2026-08-12. Its
legend was a hand-drawn brown → teal gradient, but GIBS renders the layer on a
reversed _spectral_ ramp (red = dry, yellow-green mid, blue = wet), so the two
palettes agreed almost nowhere: 29 of 50 ramp colours — the whole dry end below
12 kg/m², most of the 19–35 kg/m² mid-range, and the wettest bin — were
rejected outright as no-data, and what did invert came back biased dry by
6.3 kg/m². Rebuilding the stops from that colormap recovers every ramp colour
and drops the residual to the quantization floor. The same treatment for the
remaining approximate gradients is
[#170](https://github.com/zkWizard/RoamingEye/issues/170).

## What this means (and doesn't)

- **Absolute values** now invert tightly for every dynamic layer —
  precipitation, air temperature, sea surface temperature, soil moisture, and
  aerosol optical depth all take their stops from the colormap GIBS renders
  with, so inversion is tight across each whole ramp. Only land-surface
  temperature remains unreadable: its gradient misses GIBS's cold-end colours
  entirely, so those pixels read as no-data.
- **Relative and temporal analysis is far more robust.** Trends (seasonal
  Mann-Kendall / Sen's slope), anomalies, and seasonality depend on the
  _ordering_ of values, not their absolute calibration, and survive a
  monotone inversion error. This is the intended primary use of the probe, and
  every export is labelled `APPROXIMATE`.
- **This does not validate the GIBS L3 products** against ground truth — that
  is the instrument teams' published validation, which we cite (see
  [`DATA_SOURCES.md`](../DATA_SOURCES.md) and the per-dataset DOIs). We validate
  only our reconstruction of the rendered imagery.

## The path to accurate absolute values

The fix is to invert against **GIBS's real colormap entries** rather than our
decorative gradient — which would collapse these residuals to the quantization
floor. That is tracked as [#170](https://github.com/zkWizard/RoamingEye/issues/170)
and is the natural next flagship for the probe.

Publishing these numbers — the weak ones included — is deliberate: a research
instrument earns trust by stating its limits precisely, not by claiming uniform
accuracy.

# Lessons

Newest first. One or two lines on what slowed a run down, or what the brief missed.

- Rain moved to a 0.1 degree daily map while the dust fix was open. A level 5 IMERG tile repeats each cell for about 6 pixels, so the cap belongs at level 2, not the old quarter-degree level.
- The Sahara block is real MERRA-2 haze. GIBS level 3 matches level 0 pixel for pixel, and level 5 repeats each cell into about 40 pixel squares. Capping the zoom removes the rectangle, but the native grid still stair-steps until a three-texel blur rounds the cells.
- Tour cinema fades the layer list out, so it is still painted for a moment. The safe-area check has to follow `data-tour-cinema`, or the picture stays framed in the old gap until the fade ends. On a phone the strip's Exit control is only an icon unless the word is shown.
- 2026-12-08 rain freshness: GIBS has no monthly IMERG layer (`GPM_3IMERGM` is not in capabilities). The usable product is the daily rate, and its heaviest reds sit inside the no-data black distance, so the legend stops at a red that still clears black. The old hydrology tests assumed a monthly kg/m²/s total, which a one-day mm/hr rate must not be turned into.
- The sources photo well was already dark. Sentinel-2 still looked white because the white is inside the picture, and a viewer that flattens transparency onto white looks unchanged. Check the file composited on `#070b12`.
- The phone follow card and the answer card were already kept off the station. What still filled the screen was the four labeled rows and the full-width Following button. Nearby card work landed on main while this was in progress, so start from the latest main.
- 2026-12-08 tour stop framing: Sliding the picture until the horizon touches the top still leaves the place in a thin band, because a steep tilt parks the camera far south of that place. On a phone the story card is the bottom cover, and the compass stack is not a side panel.
- 2026-12-08: The phone answer-card rule was nested under `#app`, but the card is mounted on `document.body`, so at 390px the desktop width went negative and the card became a one-word strip over the station. Forcing that card to one line then cut "United States" down to "United", so the short card keeps two lines.
- The station's place was named from the position captured before the country index loaded, and the Red Sea sits inside the coarse Indian Ocean box, so the sentence and the marker could name different places.
- Satellite cards need a short fact beside the sourced sentence. Reusing the long sentence puts the footnote back on the card. A closed row stays one height because the grid stretches, but `height: 100%` on the card keeps that stretch after "More about this satellite" opens, so the neighbours turn into empty boxes.

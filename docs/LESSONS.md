# Lessons

- 2026-12-08: The phone answer-card rule was nested under `#app`, but the card is mounted on `document.body`, so at 390px the desktop width went negative and the card became a one-word strip over the station. Forcing that card to one line then cut "United States" down to "United", so the short card keeps two lines.
- The station's place was named from the position captured before the country index loaded, and the Red Sea sits inside the coarse Indian Ocean box, so the sentence and the marker could name different places.
- Satellite cards need a short fact beside the sourced sentence. Reusing the long sentence puts the footnote back on the card. A closed row stays one height because the grid stretches, but `height: 100%` on the card keeps that stretch after "More about this satellite" opens, so the neighbours turn into empty boxes.

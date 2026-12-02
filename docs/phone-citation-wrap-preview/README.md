# Phone citation line preview

Shots for the fix that lets the phone legend's citation line wrap.
Phone is 390x844 and 360x780 (DPR 3), with the legend row open. Before is
the live site on 2026-12-02, after is a local build of this branch.

- Smoke & dust, 390 wide: the product ID ran past the screen edge and the
  month was cut off. After, it breaks inside the ID and the month shows.
- Rain, 360 wide: the line ran a few pixels past the panel edge. After, the
  year moves to a second line inside the panel.

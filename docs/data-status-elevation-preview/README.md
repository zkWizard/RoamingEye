# Data status elevation check

Screenshots for the change that checks the elevation tile with GET instead of
HEAD. The elevation host sends a cross-site header for GET and not for HEAD,
so a HEAD looks like a failure whenever the tile is not already cached.

Before is today's main with that HEAD blocked the way the browser blocks it.
After is this branch. Phone is 390x844, desktop is 1440x900.

- Before: Elevation tiles reads Down, "An elevation tile did not answer."
- After: Elevation tiles reads Healthy, and the file date is shown. Base map
  tiles still use HEAD and stay Healthy.

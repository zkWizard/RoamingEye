# City name handoff

A search for a city lands around 100 metres per pixel. Before this change the
big city name had already faded out there, so the map showed a stream or a
suburb (Le Petit-Rosne, Warabi) and almost no city name. The name now stays
fully visible until 70 metres per pixel, when neighbourhood names are at full
strength, and it is gone by 35 metres per pixel, before street labels fill a
close view. This follows up on the city labels from #1291.

Shots are desktop 1440x900 and phone 390x844, after the fly-to settles.
Cities are turned on. The close Paris shot is the street-level view, where
the big city name should be gone.

| View                  | Before                     | After                           |
| --------------------- | -------------------------- | ------------------------------- |
| Paris, desktop        | `before-desktop-paris.png` | `after-desktop-paris.png`       |
| Paris, phone          | `before-phone-paris.png`   | `after-phone-paris.png`         |
| Tokyo, desktop        | `before-desktop-tokyo.png` | `after-desktop-tokyo.png`       |
| Tokyo, phone          | `before-phone-tokyo.png`   | `after-phone-tokyo.png`         |
| Paris, close, desktop |                            | `after-desktop-paris-close.png` |

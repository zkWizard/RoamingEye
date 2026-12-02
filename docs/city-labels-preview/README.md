# City-zoom labels

Tilted city views at desktop (1440x900) and phone (390x844). Before shots are
the previous map: a city name, and no names for neighbourhoods, roads, parks,
or water. After shots add those labels from OpenFreeMap. Words stay upright
when the globe is tilted, with a light fill and a dark ring so they stay
readable on grey buildings and on dark water.

| View                       | Before                                 | After                                 |
| -------------------------- | -------------------------------------- | ------------------------------------- |
| Manhattan, desktop         | `before-desktop-manhattan.png`         | `after-desktop-manhattan.png`         |
| Manhattan, phone           | `before-phone-manhattan.png`           | `after-phone-manhattan.png`           |
| San Francisco Bay, desktop | `before-desktop-san-francisco-bay.png` | `after-desktop-san-francisco-bay.png` |
| San Francisco Bay, phone   | `before-phone-san-francisco-bay.png`   | `after-phone-san-francisco-bay.png`   |
| London, desktop            | `before-desktop-london.png`            | `after-desktop-london.png`            |
| London, phone              | `before-phone-london.png`              | `after-phone-london.png`              |

Regenerate with `npm run dev`, then `node scripts/capture-city-labels-preview.mjs`.
`PREFIX=before` captures the comparison shots.

# Mobile UI preview (390×844)

Screenshots of the compact phone layout at iPhone 14 width.

| File                                | State                                                        |
| ----------------------------------- | ------------------------------------------------------------ |
| `before-390x844.png`                | Prior layout (cluttered dock, full attribution, action pill) |
| `before-globe-framing-390x844.png`  | Compact bar with globe limb clipped on the right (390×844)   |
| `before-round-globe-390x844.png`    | Stretched, cropped phone globe after the view-offset fit     |
| `after-default-390x844.png`         | Compact timeline bar, collapsed legend sheet, credits line   |
| `after-legend-expanded-390x844.png` | Legend and data details expanded                             |
| `after-menu-open-390x844.png`       | More menu with Draw / Compare / Share                        |
| `after-desktop-1280x900.png`        | Desktop layout after mobile polish (no regression check)     |

Regenerate after images with the preview server on port 4173:

```bash
npm run build && npm run preview &
node scripts/capture-mobile-ui-preview.mjs
```

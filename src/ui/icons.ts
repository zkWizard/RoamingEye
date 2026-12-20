/** Inline SVG icons (currentColor-aware) for the toolbar and search UI. */

const wrap = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  graticule: wrap(
    `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/><path d="M5.6 6.5c3.5 2.2 9.3 2.2 12.8 0M5.6 17.5c3.5-2.2 9.3-2.2 12.8 0"/>`
  ),
  borders: wrap(
    `<path d="M4.2 8.2 7.4 4.6h4.1L14.8 6.2 19.4 4.8l1.2 4.4-1.7 4.6-3.2 2.4H9.6L6.2 18.2 4 13.2Z"/><path d="M7.4 4.6 6.5 11.4 6.2 18.2"/><path d="M11.5 5.1 10.6 11.6 11.2 16.6"/>`
  ),
  timezones: wrap(
    `<circle cx="12" cy="12" r="8.2"/><path d="M12 7.2V12l2.8 1.8"/><path d="M3.2 12h2M18.8 12h2"/>`
  ),
  cities: wrap(
    `<path d="M3 21h18"/><path d="M5 21V8l5-3v16"/><path d="M10 21V11l6-2v12"/><path d="M16 21V9l3 1.5V21"/><path d="M7.5 9.5v0M7.5 12.5v0M13 13v0M13 16v0"/>`
  ),
  atmosphere: wrap(
    `<circle cx="12" cy="12" r="6"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>`
  ),
  quakes: wrap(
    `<path d="M2 12h4l2-5 3 10 3-8 2 4.5L17.5 12H22"/><circle cx="12" cy="12" r="10"/>`
  ),
  plates: wrap(
    `<circle cx="12" cy="12" r="9"/><path d="M3.6 9.5 8 11l3-4 2.5 6 3.5-2 3.4 1.5"/><path d="M8 11l-1.5 9M13.5 13 12 20.8"/>`
  ),
  volcanoes: wrap(
    `<path d="M9.5 9 4 20h16L14.5 9"/><path d="M9.5 9c1 .9 2-.9 2.5 0s1.7.9 2.5 0"/><path d="M12 5.5v0M9 3.5v0M15 3.5v0"/>`
  ),
  currents: wrap(
    `<path d="M3.5 8.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 3.3-1.6 4.8-.4"/><path d="M3.5 12.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 3.3-1.6 4.8-.4"/><path d="M3.5 16.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 3.3-1.6 4.8-.4"/>`
  ),
  wind: wrap(
    `<path d="M4 8.5h8.5a2.2 2.2 0 1 0-2-2.2"/><path d="M4 12.5h12.5a2.2 2.2 0 1 1-2 2.2"/><path d="M4 16.5h6"/>`
  ),
  cyclones: wrap(
    `<path d="M12 3a6.5 6.5 0 0 1 4.2 11.5l-2.2 4.6a.8.8 0 0 1-1.5-.6l1.5-3.2"/><path d="M8 20.5A6.5 6.5 0 0 1 12 4"/><path d="M9.5 12.5 7 15"/><path d="M14.5 9.5 17 7"/>`
  ),
  fires: wrap(
    `<path d="M12 21c3.1 0 5-2.1 5-4.8 0-2.3-1.5-3.8-2.5-5.3.2 1.5-.5 2.4-1.5 2.4.4-2-.2-3.9-1-5.3C10.6 10.2 9 12.2 9 14.8 9 18.2 10.5 21 12 21Z"/><path d="M12 21c-1.1-1.3-1.5-2.4-1.1-3.7.7.5 1.6.2 2-.5"/>`
  ),
  today: wrap(
    `<circle cx="12" cy="12" r="7.2"/><path d="M12 4.8c2.2 2.1 2.2 10.3 0 14.4M12 4.8c-2.2 2.1-2.2 10.3 0 14.4M5 12h14"/>`
  ),
  hd: wrap(
    `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 9.5v5M11 9.5v5M7.5 12H11"/><path d="M14 9.5v5h1.8a2.5 2.5 0 0 0 0-5H14Z"/>`
  ),
  search: wrap(`<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>`),
  chevronLeft: wrap(`<path d="m14.5 6-6 6 6 6"/>`),
  chevronRight: wrap(`<path d="m9.5 6 6 6-6 6"/>`),
  play: wrap(
    `<path d="M8.5 6.2v11.6a.9.9 0 0 0 1.37.77l9.3-5.8a.9.9 0 0 0 0-1.54l-9.3-5.8a.9.9 0 0 0-1.37.77Z" fill="currentColor"/>`
  ),
  // Wide bars. A 2px mark on the dock's light face disappeared in screenshots.
  pause: wrap(
    `<rect x="6.2" y="4.8" width="4.4" height="14.4" rx="1.1" fill="currentColor"/><rect x="13.4" y="4.8" width="4.4" height="14.4" rx="1.1" fill="currentColor"/>`
  ),
  close: wrap(`<path d="M18 6 6 18M6 6l12 12"/>`),
  pin: wrap(
    `<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>`
  ),
  draw: wrap(
    `<path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16"/><path d="M11 4h2M11 20h2M4 11v2M20 11v2"/>`
  ),
} as const;

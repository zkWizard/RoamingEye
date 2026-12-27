/**
 * Keyboard & mouse controls, as pure data for the help overlay (press ?).
 *
 * Keep this list matching reality: the timeline bindings live in
 * ui/TimeSlider.ts, Escape handling in the individual panels, and the globe
 * gestures in main.ts / OrbitControls (see shortcuts.test.ts).
 */

export interface Shortcut {
  /** Key caps (or gesture names) to render as chips, e.g. ["←", "→"]. */
  keys: string[];
  /** What pressing them does, in plain words. */
  does: string;
}

export interface ShortcutGroup {
  title: string;
  items: Shortcut[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Timeline: click the ruler to focus it first",
    items: [
      { keys: ["←", "→"], does: "Step a month back / forward (also ↓ / ↑)" },
      { keys: ["PgDn", "PgUp"], does: "Jump a year back / forward" },
      { keys: ["Home", "End"], does: "Jump to the oldest / newest month" },
      { keys: ["Space"], does: "Play, pause, or choose how to watch" },
    ],
  },
  {
    title: "Globe: Tab to it first, or click it",
    items: [
      { keys: ["Drag"], does: "Rotate the globe (also ← → ↑ ↓)" },
      { keys: ["Scroll", "Pinch"], does: "Zoom in and out (also + / −)" },
      {
        keys: ["Click", "Enter"],
        does: "Chart this spot. Enter uses the middle of the view",
      },
      {
        keys: ["Hover"],
        does: "Read coordinates, country, and marker details",
      },
    ],
  },
  {
    title: "Measure: press the Measure button first",
    items: [
      {
        keys: ["Click", "Enter"],
        does: "Drop a stop on the globe. Two or more stops show the distance",
      },
      { keys: ["Esc"], does: "Leave Measure" },
    ],
  },
  {
    title: "Draw region: press the Draw region button first",
    items: [
      {
        keys: ["Drag", "Enter"],
        does: "Draw a box on the globe. By key: Enter takes a corner, arrows turn to the opposite one, Enter again charts it",
      },
      { keys: ["Esc"], does: "Cancel without drawing a box" },
    ],
  },
  {
    title: "Compare months: press Compare, then Tab to the divider",
    items: [
      {
        keys: ["←", "→"],
        does: "Sweep the divider a step at a time (hold Shift for a tenth of the width)",
      },
      { keys: ["PgDn", "PgUp"], does: "Sweep left / right in bigger jumps" },
      { keys: ["Home", "End"], does: "Sweep as far left / right as it goes" },
    ],
  },
  {
    title: "Search",
    items: [
      { keys: ["/", "Ctrl+K"], does: "Focus the search field" },
      {
        keys: ["Type"],
        does: "Find a place, layer, date, or story. Matches open under the field",
      },
      { keys: ["↑", "↓"], does: "Move through the matches" },
      {
        keys: ["Enter"],
        does: "Go to the highlighted match, or the top match if none is highlighted",
      },
      { keys: ["Esc"], does: "Clear the field and close the matches" },
    ],
  },
  {
    title: "General",
    items: [
      { keys: ["P"], does: "Play, pause, or choose how to watch" },
      { keys: ["?"], does: "Open this overlay" },
      { keys: ["Esc"], does: "Close open panels, pickers, and this overlay" },
    ],
  },
];

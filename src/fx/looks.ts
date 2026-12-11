/**
 * One-tap looks. Natural is the untouched globe: the share link omits it,
 * and the full-screen pass is not loaded.
 *
 * The cinematic finish is not a look. It is an optional glow, vignette, and
 * grain that can sit on any look, including Natural. It stays off until
 * someone turns it on, so Natural by itself still costs nothing.
 */

export const LOOKS = [
  { id: "natural", label: "Natural" },
  { id: "night", label: "Green night" },
  { id: "thermal", label: "Heat colours" },
  { id: "noir", label: "Black and white" },
  { id: "crt", label: "Old TV" },
  { id: "blueprint", label: "Blueprint" },
] as const;

export type LookId = (typeof LOOKS)[number]["id"];

const LOOK_IDS: ReadonlySet<string> = new Set(LOOKS.map((look) => look.id));

export function isLookId(value: string): value is LookId {
  return LOOK_IDS.has(value);
}

export function lookLabel(id: LookId): string {
  for (const look of LOOKS) {
    if (look.id === id) return look.label;
  }
  return "Natural";
}

/** Every look except Natural darkens the page behind the globe (`is-footage`). */
export function lookUsesFootage(id: LookId): boolean {
  return id !== "natural";
}

/** Shader branch for a look. Natural is 0 and never needs the pass by itself. */
export function lookMode(id: LookId): number {
  switch (id) {
    case "night":
      return 1;
    case "thermal":
      return 2;
    case "noir":
      return 3;
    case "crt":
      return 4;
    case "blueprint":
      return 5;
    default:
      return 0;
  }
}

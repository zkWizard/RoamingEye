/**
 * A satellite photo visit hides the monthly globe only after the close
 * picture is actually on the terrain. Hiding it first left a pale empty
 * canvas while the canyon tiles were still on the way.
 */
export function photoCoverReady(input: {
  photoBase: boolean;
  surfaceMeshes: number;
  photoPainted: boolean;
}): boolean {
  if (!input.photoBase) return false;
  return input.surfaceMeshes >= 1 && input.photoPainted;
}

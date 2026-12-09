/**
 * A live quake answer keeps country and sea names on the true-colour photo.
 *
 * The photo turns coastlines off, and the names live with those lines.
 * This flag lets the names stay while the lines stay off. The borders
 * overlay and the small hook in main.ts both read it.
 */

let held = false;

export function setAnswerNames(on: boolean): void {
  held = on;
}

export function answerNamesOn(): boolean {
  return held;
}

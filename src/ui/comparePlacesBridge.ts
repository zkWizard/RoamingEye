/** Lets the globe dismiss Compare places without importing the card. */
let dismiss = (): void => {};

export function onDismissComparePlaces(fn: () => void): void {
  dismiss = fn;
}

export function dismissComparePlaces(): void {
  dismiss();
}

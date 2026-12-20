import { mountCinema, type CinemaHost } from "./mount";

export type { CinemaHost };

let stopActive: (() => void) | null = null;

/**
 * Load point for Cinema mode. The playlist, player, and pills stay out of
 * the first script until someone asks to watch.
 */
export async function startCinema(host: CinemaHost): Promise<void> {
  stopActive?.();
  stopActive = mountCinema(host);
}

export function stopCinema(): void {
  stopActive?.();
  stopActive = null;
}

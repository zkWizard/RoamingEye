import { setLiveDetail } from "../satellites/menu";
import type { CyclonesHost } from "./overlay";
import { CyclonesOverlay } from "./overlay";

/**
 * Build the cyclones overlay into the shared scene group (lazy load entry).
 */
export async function mountCyclonesOverlay(
  root: import("three").Group,
  host: CyclonesHost,
  dataUrl?: string
): Promise<CyclonesOverlay> {
  const overlay = new CyclonesOverlay(
    root,
    host,
    (detail) => {
      if (detail) setLiveDetail("cyclones", detail);
      else setLiveDetail("cyclones", "Active Atlantic and East Pacific storms");
    },
    dataUrl
  );
  await overlay.ensureLoaded!();
  return overlay;
}

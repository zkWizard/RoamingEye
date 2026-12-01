import { setLiveDetail } from "../satellites/menu";
import type { FiresHost } from "./overlay";
import { FiresOverlay } from "./overlay";

const REST_DETAIL = "Hot spots worldwide, US fire outlines";

/**
 * Build the fires overlay into the shared scene group (lazy load entry).
 */
export async function mountFiresOverlay(
  root: import("three").Group,
  host: FiresHost
): Promise<FiresOverlay> {
  const overlay = new FiresOverlay(root, host, (detail) => {
    setLiveDetail("fires", detail || REST_DETAIL);
  });
  await overlay.ensureLoaded();
  return overlay;
}

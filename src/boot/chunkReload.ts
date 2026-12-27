/**
 * One reload when a lazy chunk 404s after a deploy.
 *
 * Vite fires `vite:preloadError` on window when a dynamic import's preloaded
 * file fails. The first time in a tab we reload the same URL, hash included,
 * so the camera view comes back on the new build. The sessionStorage mark
 * makes a second failure surface normally instead of reloading forever.
 *
 * This is a classic script in the document head, not an entry-chunk import:
 * it has to be listening before the module graph asks for those chunks, and
 * it must not spend the app bundle budget.
 */

export const CHUNK_RELOAD_KEY = "roamingeye:chunk-reload";

export type ChunkReloadStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type ChunkReloadDecision = "reload" | "surface";

/**
 * "reload" the first time this tab sees a stale chunk. "surface" if this tab
 * already reloaded for one, or if sessionStorage cannot be used.
 */
export function decideChunkReload(
  storage: ChunkReloadStorage,
  key = CHUNK_RELOAD_KEY
): ChunkReloadDecision {
  try {
    if (storage.getItem(key) !== null) return "surface";
    storage.setItem(key, "1");
    return "reload";
  } catch {
    return "surface";
  }
}

/** Classic script. Keep the guard in step with `decideChunkReload`. */
export function chunkReloadSource(): string {
  return `(function () {
  var key = ${JSON.stringify(CHUNK_RELOAD_KEY)};
  window.addEventListener("vite:preloadError", function (event) {
    // A chunk fetch that fails while the browser is offline is not a stale
    // deploy. Reloading then would drop the offline banner and the page.
    if (navigator.onLine === false) return;
    // After the globe is up, a failed on-demand chunk is something the page
    // can name. Reloading would wipe that message, including a land-cover
    // read that asks the visitor to reload.
    if (window.__APP_READY__ === true) return;
    try {
      if (sessionStorage.getItem(key) !== null) return;
      sessionStorage.setItem(key, "1");
    } catch (err) {
      return;
    }
    event.preventDefault();
    // reload() requests this same URL, hash included, so the camera view survives.
    window.location.reload();
  });
})();`;
}

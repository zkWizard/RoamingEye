/**
 * The sources page lives at `#sources` and `#sources/<id>`.
 *
 * View links (`#layer=`) stay the hash the globe writes. This shape is
 * separate so a shared sources link is not mistaken for a camera link.
 * main.ts keeps the same pattern and must not import the sources registry.
 */

const SOURCES_HASH = /^#sources(?:\/([a-z0-9-]+))?$/;

/**
 * `undefined` when the hash is not the sources page.
 * `null` for `#sources`. A string is the layer, feed, or satellite id.
 */
export function sourceSlugFromHash(hash: string): string | null | undefined {
  const match = SOURCES_HASH.exec(hash);
  if (!match) return undefined;
  return match[1] ?? null;
}

export function sourcesHash(slug?: string | null): string {
  return slug ? `#sources/${slug}` : "#sources";
}

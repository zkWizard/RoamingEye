import {
  LAST_GOOD_FEEDS,
  recallLastGood,
  rememberLastGood,
} from "../../lib/lastGood";
import { isAbortError } from "../../lib/net";
import { fallbackTileUrl } from "../../lib/tileFallback";
import { gibsWmtsTileUrl, type TileAddress } from "../../lib/tiles";
import {
  TODAY_LOOKBACK_DAYS,
  TODAY_PRODUCTS,
  TODAY_UNAVAILABLE_LABEL,
  type TodayProduct,
} from "./sources";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** The UTC calendar day before `iso`, or `iso` when it is not a date. */
export function previousUtcDay(iso: string): string {
  const parsed = Date.parse(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) return iso;
  return utcDay(-1, parsed);
}

/** UTC calendar day, YYYY-MM-DD, shifted by whole days from `now`. */
export function utcDay(offsetDays: number, now = Date.now()): string {
  const date = new Date(now + offsetDays * 86_400_000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Yesterday first, then older days, `TODAY_LOOKBACK_DAYS` long. */
export function candidateDays(now = Date.now()): string[] {
  return Array.from({ length: TODAY_LOOKBACK_DAYS }, (_, index) =>
    utcDay(-(index + 1), now)
  );
}

/**
 * Short day for the timeline, "Dec 1", or "Dec 31, 2025" when the photo
 * is from another year. Same words as the floating satellite label.
 */
export function timelineDayLabel(iso: string, now = Date.now()): string {
  const [year, month, day] = iso.split("-").map(Number);
  const monthName = MONTHS[(month ?? 1) - 1] ?? "Jan";
  const spoken = `${monthName} ${day}`;
  const sameYear = year === new Date(now).getUTCFullYear();
  return sameYear ? spoken : `${spoken}, ${year}`;
}

/**
 * Plain date label. Same UTC year omits the year ("Satellite view from
 * Nov 30"). A day that belongs to the previous year keeps it.
 */
export function satelliteViewLabel(iso: string, now = Date.now()): string {
  return `Satellite view from ${timelineDayLabel(iso, now)}`;
}

export function unavailableLabel(): string {
  return TODAY_UNAVAILABLE_LABEL;
}

export interface ResolvedDay {
  iso: string;
  product: TodayProduct;
}

/**
 * Newest finished day that `probe` accepts. Products are tried in order
 * for each day, then the next older day. `probe` reports false for a
 * miss (including a network error it already swallowed).
 */
export async function resolveLatestCompleteDay(
  probe: (product: TodayProduct, iso: string) => Promise<boolean>,
  now = Date.now()
): Promise<ResolvedDay | null> {
  for (const iso of candidateDays(now)) {
    for (const product of TODAY_PRODUCTS) {
      if (await probe(product, iso)) return { iso, product };
    }
  }
  return null;
}

/** Level-0 west tile: one image that tells us the day was published. */
export function todayProbeAddress(): TileAddress {
  return { level: 0, row: 0, col: 0 };
}

export function todayTileUrl(
  product: TodayProduct,
  iso: string,
  tile: TileAddress
): string {
  return gibsWmtsTileUrl(product.id, iso, product.wmts, tile);
}

/**
 * True when the response is an image. A 404 is a miss for that day and does
 * not try another host. A thrown fetch (offline, or a GIBS error that omits
 * CORS headers) tries gibs-a once before reporting a miss.
 */
export async function todayTileIsImage(
  fetchImpl: typeof fetch,
  url: string,
  signal?: AbortSignal
): Promise<boolean> {
  const primary = await probeTile(fetchImpl, url, signal);
  if (primary !== "error") return primary;
  const alt = fallbackTileUrl(url);
  if (!alt) return false;
  return (await probeTile(fetchImpl, alt, signal)) === true;
}

async function probeTile(
  fetchImpl: typeof fetch,
  url: string,
  signal?: AbortSignal
): Promise<boolean | "error"> {
  try {
    const response = await fetchImpl(url, { signal });
    await response.body?.cancel();
    const type = response.headers.get("content-type") ?? "";
    return response.ok && type.includes("image");
  } catch (err) {
    if (isAbortError(err)) throw err;
    return "error";
  }
}

/** Remember the day that just resolved, so a later outage can ask for it. */
export async function rememberToday(found: ResolvedDay): Promise<void> {
  await rememberLastGood(LAST_GOOD_FEEDS.trueColor, {
    iso: found.iso,
    productId: found.product.id,
  });
}

/** Last resolved day, or null. Marks the true-colour feed delayed. */
export async function recallToday(): Promise<ResolvedDay | null> {
  const cached = await recallLastGood<{ iso?: unknown; productId?: unknown }>(
    LAST_GOOD_FEEDS.trueColor
  );
  if (!cached) return null;
  const iso = cached.data.iso;
  const productId = cached.data.productId;
  if (typeof iso !== "string" || typeof productId !== "string") return null;
  const product = TODAY_PRODUCTS.find((item) => item.id === productId);
  if (!product) return null;
  return { iso, product };
}

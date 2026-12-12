function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function readUsgsHour(
  body: unknown
): { generatedMs: number; count: number } | null {
  if (!isRecord(body) || !isRecord(body.metadata)) return null;
  const generated = body.metadata.generated;
  const count = body.metadata.count;
  if (typeof generated !== "number" || !Number.isFinite(generated)) return null;
  if (typeof count !== "number" || !Number.isFinite(count)) return null;
  return { generatedMs: generated, count };
}

/**
 * Open-Meteo `current.time` has no zone suffix when `timezone=UTC`.
 * Treat a bare timestamp as UTC.
 */
export function parseOpenMeteoTime(value: string): number | null {
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
  const ms = Date.parse(zoned);
  return Number.isFinite(ms) ? ms : null;
}

export function readOpenMeteoTime(body: unknown): number | null {
  if (!isRecord(body) || !isRecord(body.current)) return null;
  if (typeof body.current.time !== "string") return null;
  return parseOpenMeteoTime(body.current.time);
}

/**
 * CelesTrak `EPOCH` can carry more than three fractional digits, which
 * `Date.parse` rejects in some engines. Keep milliseconds and assume UTC.
 */
export function parseEpoch(value: string): number | null {
  const trimmed = value.trim();
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?Z?$/.exec(
    trimmed
  );
  if (!match) return null;
  const frac = (match[2] ?? "").slice(0, 3).padEnd(3, "0");
  const ms = Date.parse(`${match[1]}.${frac}Z`);
  return Number.isFinite(ms) ? ms : null;
}

export function readNewestEpoch(body: unknown): number | null {
  if (!Array.isArray(body) || body.length === 0) return null;
  let newest: number | null = null;
  for (const item of body) {
    if (!isRecord(item) || typeof item.EPOCH !== "string") continue;
    const ms = parseEpoch(item.EPOCH);
    if (ms === null) continue;
    if (newest === null || ms > newest) newest = ms;
  }
  return newest;
}

export function readIsoField(body: unknown, field: string): number | null {
  if (!isRecord(body) || typeof body[field] !== "string") return null;
  const ms = Date.parse(body[field]);
  return Number.isFinite(ms) ? ms : null;
}

export function readArcGisEdit(body: unknown): number | null {
  if (!isRecord(body) || body.error) return null;
  if (!isRecord(body.editingInfo)) return null;
  const value = body.editingInfo.dataLastEditDate;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

export function readArcGisCount(body: unknown): number | null {
  if (!isRecord(body) || body.error) return null;
  if (typeof body.count !== "number" || !Number.isFinite(body.count))
    return null;
  return body.count;
}

/**
 * Unique storm names on the hurricane map.
 * One storm can have two forecast tracks, so a raw row count is higher
 * than the storms drawn on the globe. Null when this body is not a
 * feature list (a count-only reply still uses readArcGisCount).
 */
export function distinctStormNames(body: unknown): string[] | null {
  if (!isRecord(body) || body.error) return null;
  if (!Array.isArray(body.features)) return null;
  const names = new Set<string>();
  for (const feature of body.features) {
    if (!isRecord(feature)) continue;
    const props = isRecord(feature.attributes)
      ? feature.attributes
      : isRecord(feature.properties)
        ? feature.properties
        : null;
    if (!props || typeof props.STORMNAME !== "string") continue;
    const name = props.STORMNAME.trim();
    if (name) names.add(name.toUpperCase());
  }
  return [...names];
}

/** GIBS `layer-time-actual`, or the day we asked for when the header is absent. */
export function readLayerTime(
  header: string | null,
  fallbackIso: string
): number | null {
  if (header) {
    const ms = Date.parse(header);
    if (Number.isFinite(ms)) return ms;
  }
  const ms = Date.parse(`${fallbackIso}T00:00:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

export function readHttpDate(header: string | null): number | null {
  if (!header) return null;
  const ms = Date.parse(header);
  return Number.isFinite(ms) ? ms : null;
}

export function quakeDetail(count: number): string {
  if (count <= 0) {
    return "No magnitude 4.5 quake in the past hour. That is a normal quiet hour.";
  }
  if (count === 1) return "One magnitude 4.5 or larger quake in the past hour.";
  return `${Math.round(count)} magnitude 4.5 or larger quakes in the past hour.`;
}

export function stormDetail(count: number): string {
  if (count <= 0) return "No active storms.";
  if (count === 1) return "One storm on the map.";
  return `${Math.round(count)} storms on the map.`;
}

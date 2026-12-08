/**
 * Which of the five oceans named on the globe a point sits in,
 * once the country index has said it is not on land.
 * A coarse split for a sentence, not a shoreline.
 */

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

export function oceanAt(lat: number, lon: number): string {
  if (lat >= 66.5) return "Arctic Ocean";
  if (lat <= -60) return "Southern Ocean";
  const east = wrapLon(lon);
  if (lat > 0 && lat < 50 && east >= -100 && east < -70)
    return "Atlantic Ocean";
  if (east >= -70 && east < 20) return "Atlantic Ocean";
  if (lat < 30 && east >= 20 && east < 100) return "Indian Ocean";
  if (lat < 0 && east >= 100 && east < 120) return "Indian Ocean";
  return "Pacific Ocean";
}

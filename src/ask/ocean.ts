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
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return "Pacific Ocean";
  if (lat >= 66.5) return "Arctic Ocean";
  if (lat <= -60) return "Southern Ocean";
  const east = wrapLon(lon);
  // Atlantic basin. A wedge from longitude -100 used to call the Pacific
  // off Mexico, Central America, and Colombia the Atlantic.
  if (east >= -70 && east < 20) return "Atlantic Ocean";
  if (lat >= 23 && lat < 50 && east >= -81 && east < -70)
    return "Atlantic Ocean";
  if (lat >= 18 && lat <= 31 && east >= -98 && east < -81)
    return "Atlantic Ocean";
  if (lat >= 9 && lat < 23 && east >= -88.5 && east < -60)
    return "Atlantic Ocean";
  // Hudson Bay opens into the Atlantic, not the Pacific.
  if (lat >= 51 && east >= -96 && east < -70) return "Atlantic Ocean";
  if (lat < 30 && east >= 20 && east < 100) return "Indian Ocean";
  if (lat < 0 && east >= 100 && east < 120) return "Indian Ocean";
  return "Pacific Ocean";
}

interface SeaBox {
  name: string;
  south: number;
  north: number;
  west: number;
  east: number;
}

/**
 * Narrow seas the five-ocean split would misname. The Red Sea sits inside
 * the Indian Ocean box, and the Mediterranean inside the Atlantic one.
 * Land is decided before this, so a box may cover the surrounding shore.
 * Smaller basins come first where two boxes meet.
 */
const NARROW_SEAS: readonly SeaBox[] = [
  { name: "Red Sea", south: 12.4, north: 30.0, west: 32.2, east: 43.6 },
  { name: "Persian Gulf", south: 23.9, north: 30.4, west: 47.7, east: 56.5 },
  { name: "Gulf of Aden", south: 10.6, north: 15.2, west: 43.4, east: 51.9 },
  { name: "Andaman Sea", south: 5.0, north: 16.0, west: 92.0, east: 98.6 },
  { name: "Bay of Bengal", south: 6.0, north: 22.0, west: 80.0, east: 94.5 },
  { name: "Malacca Strait", south: 1.0, north: 6.0, west: 97.5, east: 104.2 },
  {
    name: "Gulf of Thailand",
    south: 6.2,
    north: 13.5,
    west: 99.4,
    east: 103.2,
  },
  { name: "Java Sea", south: -7.6, north: -2.6, west: 105.5, east: 116.0 },
  {
    name: "Mozambique Channel",
    south: -25.5,
    north: -11.5,
    west: 33.0,
    east: 44.0,
  },
  { name: "Hudson Bay", south: 51.5, north: 64.2, west: -95.0, east: -78.0 },
  { name: "Bass Strait", south: -41.0, north: -38.6, west: 144.6, east: 149.8 },
  { name: "Black Sea", south: 40.9, north: 47.3, west: 27.4, east: 41.8 },
  { name: "English Channel", south: 48.8, north: 51.3, west: -5.7, east: 1.7 },
  { name: "North Sea", south: 51.0, north: 61.5, west: -4.3, east: 9.3 },
  { name: "Baltic Sea", south: 53.5, north: 65.9, west: 9.0, east: 30.3 },
  {
    name: "Gulf of Mexico",
    south: 21.5,
    north: 30.7,
    west: -97.8,
    east: -81.0,
  },
  { name: "Caribbean Sea", south: 9.0, north: 22.0, west: -88.5, east: -62.0 },
  {
    name: "Gulf of California",
    south: 22.8,
    north: 31.8,
    west: -115.2,
    east: -109.0,
  },
  { name: "Yellow Sea", south: 33.0, north: 40.6, west: 118.6, east: 126.6 },
  { name: "Taiwan Strait", south: 22.6, north: 25.5, west: 117.6, east: 120.6 },
  {
    name: "East China Sea",
    south: 23.5,
    north: 33.3,
    west: 120.0,
    east: 131.2,
  },
  {
    name: "South China Sea",
    south: 1.0,
    north: 23.5,
    west: 105.0,
    east: 121.0,
  },
  { name: "Sea of Japan", south: 33.5, north: 51.6, west: 127.4, east: 142.3 },
  { name: "Caspian Sea", south: 36.5, north: 47.1, west: 46.6, east: 54.1 },
  { name: "Great Lakes", south: 41.2, north: 49.1, west: -92.6, east: -76.0 },
];

function inMediterranean(lat: number, east: number): boolean {
  if (east < -5.6 || east > 36.4 || lat < 30.1 || lat > 45.9) return false;
  // North of Spain is the Bay of Biscay, not this sea.
  if (east < 0 && lat > 43.3) return false;
  // Named on its own, above.
  if (lat >= 40.9 && east >= 27.4 && east <= 41.8) return false;
  return true;
}

/** A narrow sea or gulf, or null when the point is open ocean or land. */
export function seaAt(lat: number, lon: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const east = wrapLon(lon);
  if (inMediterranean(lat, east)) return "Mediterranean Sea";
  for (const sea of NARROW_SEAS) {
    if (
      lat >= sea.south &&
      lat <= sea.north &&
      east >= sea.west &&
      east < sea.east
    ) {
      return sea.name;
    }
  }
  return null;
}

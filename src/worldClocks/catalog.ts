/**
 * Major cities for the world clocks picker. Each row uses a real IANA
 * time zone so Intl.DateTimeFormat can print the local clock, including
 * daylight saving.
 */

export interface WorldCity {
  id: string;
  name: string;
  timeZone: string;
  lat: number;
  lon: number;
}

export const WORLD_CITIES: readonly WorldCity[] = [
  {
    id: "new-york",
    name: "New York",
    timeZone: "America/New_York",
    lat: 40.7128,
    lon: -74.006,
  },
  {
    id: "los-angeles",
    name: "Los Angeles",
    timeZone: "America/Los_Angeles",
    lat: 34.0522,
    lon: -118.2437,
  },
  {
    id: "chicago",
    name: "Chicago",
    timeZone: "America/Chicago",
    lat: 41.8781,
    lon: -87.6298,
  },
  {
    id: "denver",
    name: "Denver",
    timeZone: "America/Denver",
    lat: 39.7392,
    lon: -104.9903,
  },
  {
    id: "seattle",
    name: "Seattle",
    timeZone: "America/Los_Angeles",
    lat: 47.6062,
    lon: -122.3321,
  },
  {
    id: "miami",
    name: "Miami",
    timeZone: "America/New_York",
    lat: 25.7617,
    lon: -80.1918,
  },
  {
    id: "toronto",
    name: "Toronto",
    timeZone: "America/Toronto",
    lat: 43.6532,
    lon: -79.3832,
  },
  {
    id: "vancouver",
    name: "Vancouver",
    timeZone: "America/Vancouver",
    lat: 49.2827,
    lon: -123.1207,
  },
  {
    id: "mexico-city",
    name: "Mexico City",
    timeZone: "America/Mexico_City",
    lat: 19.4326,
    lon: -99.1332,
  },
  {
    id: "sao-paulo",
    name: "Sao Paulo",
    timeZone: "America/Sao_Paulo",
    lat: -23.5558,
    lon: -46.6396,
  },
  {
    id: "buenos-aires",
    name: "Buenos Aires",
    timeZone: "America/Argentina/Buenos_Aires",
    lat: -34.6037,
    lon: -58.3816,
  },
  {
    id: "bogota",
    name: "Bogota",
    timeZone: "America/Bogota",
    lat: 4.711,
    lon: -74.0721,
  },
  {
    id: "lima",
    name: "Lima",
    timeZone: "America/Lima",
    lat: -12.0464,
    lon: -77.0428,
  },
  {
    id: "santiago",
    name: "Santiago",
    timeZone: "America/Santiago",
    lat: -33.4489,
    lon: -70.6693,
  },
  {
    id: "london",
    name: "London",
    timeZone: "Europe/London",
    lat: 51.5074,
    lon: -0.1278,
  },
  {
    id: "dublin",
    name: "Dublin",
    timeZone: "Europe/Dublin",
    lat: 53.3498,
    lon: -6.2603,
  },
  {
    id: "paris",
    name: "Paris",
    timeZone: "Europe/Paris",
    lat: 48.8566,
    lon: 2.3522,
  },
  {
    id: "berlin",
    name: "Berlin",
    timeZone: "Europe/Berlin",
    lat: 52.52,
    lon: 13.405,
  },
  {
    id: "madrid",
    name: "Madrid",
    timeZone: "Europe/Madrid",
    lat: 40.4168,
    lon: -3.7038,
  },
  {
    id: "rome",
    name: "Rome",
    timeZone: "Europe/Rome",
    lat: 41.9028,
    lon: 12.4964,
  },
  {
    id: "amsterdam",
    name: "Amsterdam",
    timeZone: "Europe/Amsterdam",
    lat: 52.3676,
    lon: 4.9041,
  },
  {
    id: "lisbon",
    name: "Lisbon",
    timeZone: "Europe/Lisbon",
    lat: 38.7223,
    lon: -9.1393,
  },
  {
    id: "stockholm",
    name: "Stockholm",
    timeZone: "Europe/Stockholm",
    lat: 59.3293,
    lon: 18.0686,
  },
  {
    id: "warsaw",
    name: "Warsaw",
    timeZone: "Europe/Warsaw",
    lat: 52.2297,
    lon: 21.0122,
  },
  {
    id: "athens",
    name: "Athens",
    timeZone: "Europe/Athens",
    lat: 37.9838,
    lon: 23.7275,
  },
  {
    id: "istanbul",
    name: "Istanbul",
    timeZone: "Europe/Istanbul",
    lat: 41.0082,
    lon: 28.9784,
  },
  {
    id: "moscow",
    name: "Moscow",
    timeZone: "Europe/Moscow",
    lat: 55.7558,
    lon: 37.6173,
  },
  {
    id: "cairo",
    name: "Cairo",
    timeZone: "Africa/Cairo",
    lat: 30.0444,
    lon: 31.2357,
  },
  {
    id: "lagos",
    name: "Lagos",
    timeZone: "Africa/Lagos",
    lat: 6.5244,
    lon: 3.3792,
  },
  {
    id: "nairobi",
    name: "Nairobi",
    timeZone: "Africa/Nairobi",
    lat: -1.2921,
    lon: 36.8219,
  },
  {
    id: "johannesburg",
    name: "Johannesburg",
    timeZone: "Africa/Johannesburg",
    lat: -26.2041,
    lon: 28.0473,
  },
  {
    id: "dubai",
    name: "Dubai",
    timeZone: "Asia/Dubai",
    lat: 25.2048,
    lon: 55.2708,
  },
  {
    id: "riyadh",
    name: "Riyadh",
    timeZone: "Asia/Riyadh",
    lat: 24.7136,
    lon: 46.6753,
  },
  {
    id: "tel-aviv",
    name: "Tel Aviv",
    timeZone: "Asia/Jerusalem",
    lat: 32.0853,
    lon: 34.7818,
  },
  {
    id: "mumbai",
    name: "Mumbai",
    timeZone: "Asia/Kolkata",
    lat: 19.076,
    lon: 72.8777,
  },
  {
    id: "delhi",
    name: "Delhi",
    timeZone: "Asia/Kolkata",
    lat: 28.6139,
    lon: 77.209,
  },
  {
    id: "karachi",
    name: "Karachi",
    timeZone: "Asia/Karachi",
    lat: 24.8607,
    lon: 67.0011,
  },
  {
    id: "dhaka",
    name: "Dhaka",
    timeZone: "Asia/Dhaka",
    lat: 23.8103,
    lon: 90.4125,
  },
  {
    id: "bangkok",
    name: "Bangkok",
    timeZone: "Asia/Bangkok",
    lat: 13.7563,
    lon: 100.5018,
  },
  {
    id: "jakarta",
    name: "Jakarta",
    timeZone: "Asia/Jakarta",
    lat: -6.2088,
    lon: 106.8456,
  },
  {
    id: "singapore",
    name: "Singapore",
    timeZone: "Asia/Singapore",
    lat: 1.3521,
    lon: 103.8198,
  },
  {
    id: "hong-kong",
    name: "Hong Kong",
    timeZone: "Asia/Hong_Kong",
    lat: 22.3193,
    lon: 114.1694,
  },
  {
    id: "shanghai",
    name: "Shanghai",
    timeZone: "Asia/Shanghai",
    lat: 31.2304,
    lon: 121.4737,
  },
  {
    id: "beijing",
    name: "Beijing",
    timeZone: "Asia/Shanghai",
    lat: 39.9042,
    lon: 116.4074,
  },
  {
    id: "seoul",
    name: "Seoul",
    timeZone: "Asia/Seoul",
    lat: 37.5665,
    lon: 126.978,
  },
  {
    id: "tokyo",
    name: "Tokyo",
    timeZone: "Asia/Tokyo",
    lat: 35.6762,
    lon: 139.6503,
  },
  {
    id: "manila",
    name: "Manila",
    timeZone: "Asia/Manila",
    lat: 14.5995,
    lon: 120.9842,
  },
  {
    id: "sydney",
    name: "Sydney",
    timeZone: "Australia/Sydney",
    lat: -33.8688,
    lon: 151.2093,
  },
  {
    id: "melbourne",
    name: "Melbourne",
    timeZone: "Australia/Melbourne",
    lat: -37.8136,
    lon: 144.9631,
  },
  {
    id: "auckland",
    name: "Auckland",
    timeZone: "Pacific/Auckland",
    lat: -36.8509,
    lon: 174.7645,
  },
  {
    id: "honolulu",
    name: "Honolulu",
    timeZone: "Pacific/Honolulu",
    lat: 21.3069,
    lon: -157.8583,
  },
  {
    id: "anchorage",
    name: "Anchorage",
    timeZone: "America/Anchorage",
    lat: 61.2181,
    lon: -149.9003,
  },
];

export const STARTER_CITY_IDS = ["new-york", "london", "tokyo"] as const;

const BY_ID = new Map(WORLD_CITIES.map((city) => [city.id, city]));

export function cityById(id: string): WorldCity | undefined {
  return BY_ID.get(id);
}

function foldName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Match a typed city name, including a few everyday aliases. */
export function findCityByName(query: string): WorldCity | undefined {
  const folded = foldName(query);
  if (!folded) return undefined;
  const aliases: Record<string, string> = {
    nyc: "new-york",
    "new york city": "new-york",
    la: "los-angeles",
    "sao paulo": "sao-paulo",
    bombay: "mumbai",
    "hong kong": "hong-kong",
  };
  const aliasId = aliases[folded];
  if (aliasId) return cityById(aliasId);
  return WORLD_CITIES.find((city) => foldName(city.name) === folded);
}

export function citiesMatching(query: string): WorldCity[] {
  const folded = foldName(query);
  if (!folded) return [...WORLD_CITIES];
  return WORLD_CITIES.filter((city) => foldName(city.name).includes(folded));
}

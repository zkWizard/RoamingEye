import type { LatLng } from "./geo";

/**
 * One-tap city pairs for Measure. Each pair spans enough of the globe
 * that the curved path is easy to see on a first visit.
 */
export interface MeasureRoute {
  id: string;
  title: string;
  from: LatLng;
  to: LatLng;
}

export const MEASURE_ROUTES: readonly MeasureRoute[] = [
  {
    id: "new-york-london",
    title: "New York to London",
    from: { lat: 40.7128, lon: -74.006 },
    to: { lat: 51.5074, lon: -0.1278 },
  },
  {
    id: "tokyo-los-angeles",
    title: "Tokyo to Los Angeles",
    from: { lat: 35.6762, lon: 139.6503 },
    to: { lat: 34.0522, lon: -118.2437 },
  },
  {
    id: "cape-town-cairo",
    title: "Cape Town to Cairo",
    from: { lat: -33.9249, lon: 18.4241 },
    to: { lat: 30.0444, lon: 31.2357 },
  },
];

export function measureRouteById(id: string): MeasureRoute | undefined {
  return MEASURE_ROUTES.find((route) => route.id === id);
}

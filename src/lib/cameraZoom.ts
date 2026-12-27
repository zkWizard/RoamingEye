/**
 * Camera distance for a photographic globe.
 *
 * OrbitControls zooms by multiplying the distance to the globe's centre. Near
 * the surface that distance is almost constant (Earth's radius), so the wheel
 * ran out of travel around 400 km up — the old `minDistance` of 1.06 — and the
 * imagery never asked for a city tile. Zoom now multiplies altitude above the
 * local ellipsoid, which is what the picture on screen actually scales with.
 *
 * Distances are globe units. The terrain mesh is the WGS84 ellipsoid scaled by
 * {@link TERRAIN_SURFACE_SCALE} (see TerrainGlobe); radius 1 is the science
 * sphere, a little outside the highest summit.
 */

/** Matches the terrain group's scale in TerrainGlobe. */
export const TERRAIN_SURFACE_SCALE = 0.996;
export const WGS84_EQUATORIAL_RADIUS_M = 6_378_137;
/** WGS84 flattening. Polar radius is a·(1−f). */
const WGS84_F = 1 / 298.257223563;
const WGS84_B_OVER_A = 1 - WGS84_F;

/**
 * Closest the camera may sit to the ground, in metres. Near 250 m a 1440-wide
 * view spans a few city blocks and Esri's z18–z19 imagery is about one pixel
 * per screen pixel. Buildings are in the photograph, not the mesh, so this
 * does not have to clear a skyline.
 */
export const MIN_AGL_M = 250;
/**
 * Extra metres kept above sampled terrain when the ground itself is higher
 * than {@link MIN_AGL_M} (a plateau, a summit). Stops the camera entering the
 * mesh without pinning Houston to Everest's altitude.
 */
export const TERRAIN_CLEARANCE_M = 80;
/** Furthest zoom-out, from the globe centre. Unchanged from the orbital globe. */
export const MAX_CAMERA_DISTANCE = 4.5;
/**
 * One wheel notch or +/- press multiplies altitude by this (zoom out) or its
 * reciprocal (zoom in). Large enough that street level is a short spin of the
 * wheel, small enough that a city passes through districts on the way.
 */
export const ALTITUDE_ZOOM_STEP = 1.85;
/**
 * How quickly a wheel zoom glides to the altitude it asked for, per second.
 * The wheel sets a destination; the camera eases there instead of jumping,
 * so a spin stays one continuous move while the sharper tiles catch up.
 */
export const ZOOM_EASE_RATE = 16;
/** Search frames no closer than this, so a city opens as a city. Zoom continues. */
export const MIN_FLY_ALTITUDE_M = 1_800;

/** Geocentric radius of the scaled ellipsoid at a geodetic latitude, in globe units. */
export function ellipsoidRadiusUnits(latDeg: number): number {
  const lat = (latDeg * Math.PI) / 180;
  const sin = Math.sin(lat);
  const cos = Math.cos(lat);
  const b2 = WGS84_B_OVER_A * WGS84_B_OVER_A;
  const radiusOverA = Math.sqrt(
    (cos * cos + b2 * b2 * sin * sin) / (cos * cos + b2 * sin * sin)
  );
  return TERRAIN_SURFACE_SCALE * radiusOverA;
}

/** Metres above the scaled ellipsoid. Negative if the camera is inside it. */
export function metresAboveEllipsoid(distance: number, latDeg: number): number {
  const units = distance - ellipsoidRadiusUnits(latDeg);
  return (units / TERRAIN_SURFACE_SCALE) * WGS84_EQUATORIAL_RADIUS_M;
}

/**
 * Landing height for a city flight. The camera distance is measured at the
 * destination latitude. Using the latitude the camera is still leaving can
 * put a Tokyo landing below the equator radius, and the photo then thinks
 * the view is one metre up.
 */
export function flightDestinationAltitudeM(
  destinationDistance: number,
  destinationLat: number
): number {
  return Math.max(1, metresAboveEllipsoid(destinationDistance, destinationLat));
}

/**
 * Nearest the camera may come at this latitude. `elevationMetres` is the
 * terrain height above the ellipsoid when a tile has loaded; until then the
 * floor is {@link MIN_AGL_M} above the ellipsoid.
 */
export function minimumCameraDistance(
  latDeg: number,
  elevationMetres = 0
): number {
  const elev = Number.isFinite(elevationMetres)
    ? Math.max(0, elevationMetres)
    : 0;
  const aboveM = Math.max(MIN_AGL_M, elev + TERRAIN_CLEARANCE_M);
  return (
    ellipsoidRadiusUnits(latDeg) +
    (aboveM / WGS84_EQUATORIAL_RADIUS_M) * TERRAIN_SURFACE_SCALE
  );
}

/**
 * Multiply altitude (distance above `surfaceRadius`) by `factor` and clamp.
 * `limits.min` / `limits.max` are geocentric distances.
 */
export function altitudeZoomDistance(
  distance: number,
  surfaceRadius: number,
  factor: number,
  limits: { min: number; max: number }
): number {
  if (!(factor > 0) || !Number.isFinite(factor)) return distance;
  const minAgl = Math.max(0, limits.min - surfaceRadius);
  const maxAgl = Math.max(minAgl, limits.max - surfaceRadius);
  const agl = Math.max(distance - surfaceRadius, minAgl);
  const next = Math.min(maxAgl, Math.max(minAgl, agl * factor));
  return surfaceRadius + next;
}

/**
 * Altitude multiplier for one wheel event. Matches three.js OrbitControls'
 * deltaMode scaling, including the ×10 a trackpad pinch gets (`ctrlKey`),
 * and caps a single event so one wild swipe cannot skip from orbit to the
 * pavement. Positive deltaY zooms out.
 */
export function wheelAltitudeFactor(
  deltaY: number,
  deltaMode = 0,
  ctrlKey = false
): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 1;
  let delta = deltaY;
  if (deltaMode === 1) delta *= 16;
  else if (deltaMode === 2) delta *= 100;
  if (ctrlKey) delta *= 10;
  const notches = Math.max(-6, Math.min(6, delta / 100));
  return Math.pow(ALTITUDE_ZOOM_STEP, notches);
}

/**
 * Altitude multiplier for a two-finger pinch. Spreading the fingers zooms in
 * by the same ratio the fingers moved, which is how the ground stays stuck
 * to the gesture. Capped like a wheel event.
 */
export function pinchAltitudeFactor(
  previousSpan: number,
  nextSpan: number
): number {
  if (!(previousSpan > 0) || !(nextSpan > 0)) return 1;
  const raw = previousSpan / nextSpan;
  const lo = Math.pow(ALTITUDE_ZOOM_STEP, -6);
  const hi = Math.pow(ALTITUDE_ZOOM_STEP, 6);
  return Math.min(hi, Math.max(lo, raw));
}

/**
 * Glide `current` toward `target` (both geocentric distances). One frame
 * closes a fraction of the remaining altitude, so a burst of wheel ticks
 * stacks into one coast instead of a staircase. A long frame is capped so a
 * hitch cannot skip the whole glide.
 */
export function easedAltitudeDistance(
  current: number,
  target: number,
  surfaceRadius: number,
  deltaSeconds: number,
  rate = ZOOM_EASE_RATE
): { distance: number; settled: boolean } {
  if (!(deltaSeconds > 0) || !Number.isFinite(target)) {
    return { distance: current, settled: false };
  }
  const agl = Math.max(current - surfaceRadius, 0);
  const targetAgl = Math.max(target - surfaceRadius, 0);
  // A tenth of a second per frame. A longer slice would skip the glide,
  // and a shorter one leaves a zoom sitting still when a frame is slow.
  const alpha = 1 - Math.exp(-rate * Math.min(deltaSeconds, 0.1));
  const next = agl + (targetAgl - agl) * alpha;
  const span = Math.max(Math.abs(targetAgl - agl), 1e-8);
  const settled = Math.abs(next - targetAgl) <= Math.max(span * 0.012, 1e-7);
  return {
    distance: surfaceRadius + (settled ? targetAgl : next),
    settled,
  };
}

/** Ground metres per screen pixel at the nadir, for a perspective camera. */
export function nadirMetresPerPixel(
  altitudeMetres: number,
  viewportHeightPx: number,
  fovDeg: number
): number {
  const half = (fovDeg * Math.PI) / 180 / 2;
  const ground = 2 * Math.max(altitudeMetres, 1) * Math.tan(half);
  return ground / Math.max(1, viewportHeightPx);
}

/**
 * Metres per pixel along the view once the camera pitches. The near ground
 * under a slanted frustum resolves finer than the nadir figure, which is what
 * the tile error budget should follow.
 */
export function obliqueMetresPerPixel(
  altitudeMetres: number,
  viewportHeightPx: number,
  fovDeg: number,
  pitchDeg: number
): number {
  const pitch = (Math.min(89, Math.max(0, pitchDeg)) * Math.PI) / 180;
  const nadir = nadirMetresPerPixel(altitudeMetres, viewportHeightPx, fovDeg);
  return nadir * Math.max(0.22, Math.cos(pitch));
}

/**
 * Screen-space error target for the terrain tiles, in pixels.
 *
 * 1 px from orbit never settles: the whole disc stays in refinement. Up close
 * the view is a neighbourhood, and a target near 1 px is what makes z18–z19
 * imagery actually get requested. The blend keeps a city overview within
 * about one zoom level of the screen without a flood of tiles.
 */
export function terrainErrorTarget(
  metresPerPixel: number,
  pitchDeg = 0
): number {
  if (!(metresPerPixel > 0)) return 8;
  if (metresPerPixel >= 2500) return 8;
  if (metresPerPixel <= 4) {
    return pitchDeg >= 5 ? 1 : 1.25;
  }
  const t = (metresPerPixel - 4) / (2500 - 4);
  let target = 1.25 + t * (8 - 1.25);
  if (pitchDeg >= 5 && metresPerPixel < 80) {
    target = Math.min(target, 1.15);
  }
  return target;
}

/**
 * Pixels across the draped science texture.
 *
 * The terrain mesh stops at the photograph's error budget, and the science
 * colour is composited into one texture per mesh tile. At 256 that texture
 * is several source pixels stretched over the view, which reads as a blur.
 * This asks for enough texels that a source pixel survives, and never more
 * than 1024 so a wide view does not allocate a huge canvas on every tile.
 * 256 is the slippy tile size, so the result stays on that ladder.
 */
export function scienceOverlayResolution(
  metresPerPixel: number,
  nativeMetresPerPixel: number,
  pitchDeg = 0
): number {
  const minResolution = 256;
  const maxResolution = 1024;
  if (!(metresPerPixel > 0) || !(nativeMetresPerPixel > 0))
    return minResolution;
  const photo = terrainErrorTarget(metresPerPixel, pitchDeg);
  const meshTexel = photo * metresPerPixel;
  const raw = (minResolution * meshTexel) / nativeMetresPerPixel;
  const capped = Math.min(maxResolution, Math.max(minResolution, raw));
  const pow = 2 ** Math.ceil(Math.log2(capped));
  return Math.min(maxResolution, pow);
}

/**
 * Pixels across the satellite photo drawn on one terrain tile.
 *
 * The overlay composites into a canvas this many pixels on a side, and it
 * picks the Esri zoom from that size. 256 is one slippy tile. On a city
 * view that canvas is a coarse mosaic stretched over the streets, so the
 * photo goes soft. 512 asks for one zoom level more, which a laptop view
 * can finish and paint. A 1024 canvas on every tile in a wide view keeps
 * downloading after the bytes arrive and the ground stays the flat colour.
 * Orbit stays at 256.
 */
export function photoOverlayResolution(metresPerPixel: number): number {
  if (!(metresPerPixel > 0) || metresPerPixel >= 80) return 256;
  return 512;
}

/**
 * Error target while a drawn close-up is up. The ordinary target at a few
 * hundred metres per pixel stays near 3 px, and the margin around the photo
 * is then a coarse mosaic. Cap it near 1.5 px so the base asks for a finer
 * zoom, and leave orbit and street level on the ordinary target.
 */
export function studyBaseErrorTarget(
  metresPerPixel: number,
  pitchDeg = 0
): number {
  const usual = terrainErrorTarget(metresPerPixel, pitchDeg);
  if (!(metresPerPixel > 0) || metresPerPixel >= 8000) return usual;
  return Math.min(usual, 1.5);
}

/**
 * Photo canvas while a drawn close-up is up. 256 stretches one slippy tile
 * across the margin. 512 is one zoom finer and still paints. 1024 on every
 * tile never finishes, so this does not ask for it. Orbit stays at 256.
 */
export function studyPhotoResolution(metresPerPixel: number): number {
  const usual = photoOverlayResolution(metresPerPixel);
  if (!(metresPerPixel > 0) || metresPerPixel >= 4000) return usual;
  return Math.max(usual, 512);
}

/** True-scale relief on the unit globe. */
export const TERRAIN_HEIGHT_SCALE = 1;
/** Vertical exaggeration while the view is pitched for readable relief. */
export const TILT_TERRAIN_HEIGHT_SCALE = 1.75;
/** Close oblique relief. Kept near true scale so steep imagery does not streak. */
export const TILT_TERRAIN_HEIGHT_SCALE_CLOSE = 1.5;

/**
 * Terrain vertical scale: true scale when level, zoom-dependent exaggeration when
 * pitched so distant ridges read modestly and near relief is stronger.
 */
export function terrainHeightScale(
  obliqueMetresPerPixel: number,
  pitchDeg: number
): number {
  if (pitchDeg < 5) return TERRAIN_HEIGHT_SCALE;
  if (!(obliqueMetresPerPixel > 0)) return TILT_TERRAIN_HEIGHT_SCALE;
  if (obliqueMetresPerPixel >= 400) return TILT_TERRAIN_HEIGHT_SCALE;
  if (obliqueMetresPerPixel <= 12) return TILT_TERRAIN_HEIGHT_SCALE_CLOSE;
  const t = (obliqueMetresPerPixel - 12) / (400 - 12);
  return (
    TILT_TERRAIN_HEIGHT_SCALE_CLOSE +
    t * (TILT_TERRAIN_HEIGHT_SCALE - TILT_TERRAIN_HEIGHT_SCALE_CLOSE)
  );
}

/**
 * Near/far for the current altitude. A fixed near of 0.01 is ~64 km, which
 * clips the globe as soon as the camera comes closer than that. Up close the
 * ground fills the frustum and only a few kilometres of depth are in frame,
 * so the far plane comes in with it and the depth ratio stays modest.
 */
export function clipPlanes(
  distance: number,
  surfaceRadius: number
): { near: number; far: number } {
  const altitude = Math.max(distance - surfaceRadius, 1e-8);
  const near = Math.min(0.08, Math.max(altitude * 0.12, 1e-6));
  const far =
    distance > surfaceRadius + 0.35 ? 80 : Math.max(altitude * 40, near * 50);
  return { near, far };
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Nearest intersection of a ray with a sphere about the origin. `direction`
 * must be a unit vector. Null when the ray misses or only hits behind the
 * origin.
 */
export function raySpherePoint(
  origin: Vec3,
  direction: Vec3,
  radius: number
): Vec3 | null {
  const b =
    origin.x * direction.x + origin.y * direction.y + origin.z * direction.z;
  const c =
    origin.x * origin.x +
    origin.y * origin.y +
    origin.z * origin.z -
    radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t <= 1e-8) t = -b + s;
  if (t <= 1e-8) return null;
  return {
    x: origin.x + direction.x * t,
    y: origin.y + direction.y * t,
    z: origin.z + direction.z * t,
  };
}

/**
 * Ground point under a view ray.
 *
 * Outside the unit sphere the mesh hit is the one hover and probe have always
 * used. Inside it — street level, where the ellipsoid sits near 0.995 — that
 * mesh is behind the camera and a hit is the far side of the planet, so the
 * ray is intersected with the local ellipsoid instead.
 */
export function resolveGroundPoint(
  cameraLength: number,
  latDeg: number,
  origin: Vec3,
  direction: Vec3,
  meshPoint: Vec3 | null
): Vec3 | null {
  if (cameraLength >= 1) return meshPoint;
  return raySpherePoint(origin, direction, ellipsoidRadiusUnits(latDeg));
}

/**
 * Geocentric distance that fits a sphere inside a css-pixel box on a
 * full-canvas perspective camera. `boxWidth` and `boxHeight` are the chrome-free
 * area, already shrunk by the margin. The camera aspect must be the canvas
 * aspect: a shorter view offset stretches this sphere into an oval.
 */
export function phoneGlobeFitDistance(
  fovDeg: number,
  canvasWidth: number,
  canvasHeight: number,
  boxWidth: number,
  boxHeight: number,
  limbRadius = 1
): number {
  const radius = Math.max(limbRadius, 1e-4);
  const width = Math.max(canvasWidth, 1);
  const height = Math.max(canvasHeight, 1);
  const box = Math.max(1, Math.min(boxWidth, boxHeight, width));
  const tanHalf = Math.tan((fovDeg * Math.PI) / 180 / 2);
  const ratio = height / (box * tanHalf);
  return radius * Math.sqrt(1 + ratio * ratio);
}

/**
 * Amount to add to a symmetric perspective matrix element 9 so the globe's
 * centre lands on `aimY` (css pixels from the top of the canvas).
 *
 * A view offset that crops the canvas height stretches that circle into an
 * oval, because the shorter frustum is mapped onto the full buffer. A pure
 * vertical pan leaves both scales alone, so the limb stays round and only
 * slides into the gap between the header and the bottom sheet.
 */
export function phoneGlobeVerticalPan(
  canvasHeight: number,
  aimY: number
): number {
  const height = Math.max(canvasHeight, 1);
  const aim = Math.min(height, Math.max(0, aimY));
  return (2 * aim) / height - 1;
}

/**
 * Pan a close phone Then vs Now view so the chosen place sits in the open
 * strip above the story cards. A zero band leaves the camera where it is.
 */
export function thenNowPhonePan(
  canvasHeight: number,
  bandTop: number,
  bandBottom: number
): number {
  if (!(bandBottom > bandTop + 40)) return 0;
  return phoneGlobeVerticalPan(canvasHeight, (bandTop + bandBottom) / 2);
}

/**
 * Lower edge of the globe a reader can still see while a phone story strip
 * sits above the timeline. An open card is taller than that strip. Framing
 * keeps the strip's height so the subject does not jump when the card opens.
 * `gap` is the space between the strip and the timeline sheet.
 */
export function storyStripBandBottom(
  dockTop: number,
  cardTop: number,
  open: boolean,
  reservedHeight: number,
  gap = 8
): number {
  if (!(dockTop > 0)) return dockTop;
  const reserved =
    open && Number.isFinite(reservedHeight) ? Math.max(0, reservedHeight) : 0;
  const edge = reserved > 0 ? dockTop - reserved - Math.max(0, gap) : cardTop;
  if (edge > 0 && edge < dockTop) return edge;
  return dockTop;
}

/**
 * How long a straight flight should take, from the straight-line gap
 * between the start and the landing (globe units). A short hop stays
 * quick. Orbit to a city takes long enough for the photo to start,
 * and never so long that the trip feels stuck.
 */
export function flightDurationSeconds(span: number): number {
  if (!(span > 0)) return 0.9;
  return Math.min(2.6, Math.max(0.9, 0.85 + span * 0.95));
}

/** performance.now() when the current straight flight was asked for. */
let straightFlightAt = 0;

export interface FlightTarget {
  lat: number;
  lon: number;
  distance: number;
}

/** Where the camera is flying, so terrain can fetch that city on the way. */
let flightTarget: FlightTarget | null = null;

export function currentFlightTarget(): FlightTarget | null {
  return flightTarget;
}

export function clearFlightTarget(): void {
  flightTarget = null;
}

type FlightPoint = { x: number; y: number; z: number };

/**
 * Start a straight flight. The clock and the destination live in this
 * module so the first script only makes the call. An explicit duration
 * is kept. Otherwise the gap between the two points sets the length.
 */
export function beginStraightFlight(
  from: FlightPoint,
  to: FlightPoint,
  chosen: number | undefined,
  lat: number,
  lon: number,
  distance: number
): number {
  straightFlightAt = performance.now();
  flightTarget = { lat, lon, distance };
  if (typeof chosen === "number") return chosen;
  const span = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return flightDurationSeconds(span);
}

/**
 * Seconds of a fly-to to apply this frame.
 * A path may use a stalled slice, up to a quarter of a second.
 * A straight flight steps at most a tenth of a second, so one hitch
 * does not skip ahead. If slow frames would stretch the trip past
 * about three seconds (or past a longer duration the caller asked
 * for), later frames skip ahead and the camera still lands on time.
 */
export function flightFrameSeconds(
  delta: number,
  onPathOrPace:
    | boolean
    | {
        isOnPath?: boolean;
        /** performance.now() when the straight flight started. Tests pass this. */
        t0?: number;
        elapsed?: number;
        duration?: number;
        /** Wall seconds already spent. Tests pass this. The page uses the clock above. */
        wall?: number;
      }
    | null = false
): number {
  const raw = Math.max(0, delta);
  const safe = Math.min(0.25, raw);
  const pace =
    typeof onPathOrPace === "object" && onPathOrPace ? onPathOrPace : null;
  const onPath = pace ? Boolean(pace.isOnPath) : Boolean(onPathOrPace);
  if (onPath) return safe;
  const step = Math.min(safe, 0.1);
  const duration = pace?.duration ?? 0;
  if (!(duration > 0)) return step;
  const elapsed = Math.max(0, pace?.elapsed ?? 0);
  const left = duration - elapsed;
  if (!(left > step)) return Math.max(0, left);
  const started = pace?.t0 != null ? pace.t0 : straightFlightAt;
  const wall = pace?.wall ?? Math.max(0, (performance.now() - started) / 1000);
  const budget = Math.max(3, duration);
  if (wall + raw * 2 >= budget) return left;
  if (wall < budget * 0.4) return step;
  const target = duration * Math.min(1, (wall + raw) / budget);
  const jump = target - elapsed;
  return Math.min(left, Math.max(step, jump));
}

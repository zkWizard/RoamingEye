import { cinemaChromeFlag } from "./chrome";
import { CinemaSession } from "./session";
import { CINEMA_VISTAS, cinemaCaptionLine, type CinemaVista } from "./vistas";

export interface CinemaGaze {
  pitch: number;
  heading: number;
}

/** App hooks the lazy Cinema chunk needs. Kept small so main.ts stays lean. */
export interface CinemaHost {
  flyTo: (
    lat: number,
    lon: number,
    distance: number,
    duration: number | undefined,
    gaze: CinemaGaze,
    onDone?: () => void
  ) => void;
  holdCamera: () => void;
  showPhoto: () => void;
  prepare: () => void;
  announce: (message: string) => void;
  reduceMotion: boolean;
}

const FLIGHT_SEC = 3.2;
const GLIDE_SEC = 12;
const GLIDE_HEADING = 16;

/**
 * Draw the caption and control pills, hide the usual chrome, and walk
 * the curated playlist until the visitor leaves.
 */
export function mountCinema(host: CinemaHost): () => void {
  const session = new CinemaSession(CINEMA_VISTAS.length);
  const root = document.documentElement;
  const ui = buildUi();
  document.body.append(ui.caption, ui.controls);

  let token = 0;
  let lastTick = 0;
  let frame = 0;
  let hideTimer = 0;
  let stopped = false;

  const vistaAt = (index: number): CinemaVista =>
    CINEMA_VISTAS[index] ?? CINEMA_VISTAS[0];

  const paint = (): void => {
    const snap = session.snapshot();
    const flag = cinemaChromeFlag(snap.active);
    if (flag) root.dataset.cinema = flag;
    else delete root.dataset.cinema;
    ui.caption.hidden = !snap.active;
    ui.controls.hidden = !snap.active;
    if (!snap.active) return;
    const vista = vistaAt(snap.index);
    ui.place.textContent = vista.name;
    ui.region.textContent = vista.region;
    ui.line.textContent = vista.caption;
    ui.pause.textContent = snap.paused ? "Play" : "Pause";
    ui.pause.setAttribute("aria-label", snap.paused ? "Play" : "Pause");
    ui.caption.setAttribute("aria-label", cinemaCaptionLine(vista));
  };

  const showControls = (): void => {
    ui.controls.classList.add("is-awake");
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      if (
        !ui.controls.matches(":hover") &&
        !ui.controls.matches(":focus-within")
      ) {
        ui.controls.classList.remove("is-awake");
      }
    }, 2800);
  };

  const glide = (vista: CinemaVista): void => {
    if (host.reduceMotion || session.snapshot().paused) return;
    host.flyTo(vista.lat, vista.lon, vista.distance, GLIDE_SEC, {
      pitch: vista.pitch,
      heading: vista.heading + GLIDE_HEADING,
    });
  };

  const goTo = (index: number): void => {
    const vista = vistaAt(index);
    const mine = ++token;
    paint();
    host.announce(cinemaCaptionLine(vista));
    const duration = host.reduceMotion ? undefined : FLIGHT_SEC;
    host.flyTo(
      vista.lat,
      vista.lon,
      vista.distance,
      duration,
      { pitch: vista.pitch, heading: vista.heading },
      () => {
        if (stopped || mine !== token) return;
        if (session.snapshot().paused) return;
        glide(vista);
      }
    );
  };

  const leave = (): void => {
    if (stopped) return;
    stopped = true;
    token += 1;
    session.exit();
    host.holdCamera();
    paint();
    window.cancelAnimationFrame(frame);
    window.clearTimeout(hideTimer);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onPointer, true);
    ui.caption.remove();
    ui.controls.remove();
    host.announce("Cinema mode is off.");
  };

  const skip = (dir: 1 | -1): void => {
    if (!session.snapshot().active) return;
    if (dir === 1) session.next();
    else session.prev();
    goTo(session.snapshot().index);
    showControls();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (!session.snapshot().active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      session.escape();
      leave();
      return;
    }
    if (event.key === " " || event.key === "k" || event.key === "K") {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      togglePause();
    }
  };

  const onPointer = (): void => {
    if (session.snapshot().active) showControls();
  };

  const togglePause = (): void => {
    const snap = session.togglePause();
    if (snap.paused) host.holdCamera();
    else goTo(snap.index);
    paint();
    showControls();
  };

  ui.pause.addEventListener("click", () => togglePause());
  ui.next.addEventListener("click", () => skip(1));
  ui.prev.addEventListener("click", () => skip(-1));
  ui.exit.addEventListener("click", () => {
    session.exit();
    leave();
  });
  ui.controls.addEventListener("pointerenter", () => showControls());
  ui.controls.addEventListener("focusin", () => showControls());

  const tick = (now: number): void => {
    if (stopped) return;
    if (lastTick === 0) lastTick = now;
    const dt = now - lastTick;
    lastTick = now;
    if (session.tick(dt)) goTo(session.snapshot().index);
    frame = window.requestAnimationFrame(tick);
  };

  host.prepare();
  host.showPhoto();
  session.enter();
  paint();
  showControls();
  goTo(0);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onPointer, true);
  frame = window.requestAnimationFrame(tick);
  host.announce("Cinema mode is on. Press Escape to leave.");

  return leave;
}

function buildUi(): {
  caption: HTMLElement;
  controls: HTMLElement;
  place: HTMLElement;
  region: HTMLElement;
  line: HTMLElement;
  pause: HTMLButtonElement;
  next: HTMLButtonElement;
  prev: HTMLButtonElement;
  exit: HTMLButtonElement;
} {
  const caption = document.createElement("aside");
  caption.className = "cinema-caption";
  caption.hidden = true;
  caption.setAttribute("aria-live", "polite");

  const place = document.createElement("p");
  place.className = "cinema-caption__place";
  const region = document.createElement("p");
  region.className = "cinema-caption__region";
  const line = document.createElement("p");
  line.className = "cinema-caption__line";
  caption.append(place, region, line);

  const controls = document.createElement("div");
  controls.className = "cinema-controls";
  controls.hidden = true;
  controls.setAttribute("role", "toolbar");
  controls.setAttribute("aria-label", "Cinema mode");

  const prev = pillButton("Previous view", "Prev");
  const pause = pillButton("Pause", "Pause");
  const next = pillButton("Next view", "Next");
  const exit = pillButton("Exit Cinema", "Exit");
  controls.append(prev, pause, next, exit);

  return { caption, controls, place, region, line, pause, next, prev, exit };
}

function pillButton(label: string, text: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cinema-controls__button";
  button.setAttribute("aria-label", label);
  button.textContent = text;
  return button;
}

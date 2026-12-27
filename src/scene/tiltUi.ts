/**
 * Compass and the one-tap 3D button. Loaded after the first frame.
 */

export interface TiltUiHooks {
  getPitch: () => number;
  getHeading: () => number;
  toggle3d: () => void;
  northUp: () => void;
  /** Circle the place in view. A second call, or a grab, stops it. */
  onOrbit: () => void;
  isOrbiting: () => boolean;
  /** Pull back until the whole planet is in view. */
  onHome: () => void;
}

export function mountTiltUi(hooks: TiltUiHooks): void {
  if (document.querySelector(".tilt-dock")) return;
  const dock = document.createElement("div");
  dock.className = "tilt-dock";

  const compass = document.createElement("button");
  compass.type = "button";
  compass.className = "tilt-dock__compass";
  compass.title = "North up";
  compass.setAttribute("aria-label", "Point north up");
  compass.innerHTML = `<span class="tilt-dock__needle" aria-hidden="true">N</span>`;

  const tilt = document.createElement("button");
  tilt.type = "button";
  tilt.className = "tilt-dock__3d";
  tilt.textContent = "3D";
  tilt.title = "Tilt the view";
  tilt.setAttribute("aria-pressed", "false");
  // The face of the button is the word "3D". The accessible name has to
  // include that word (WCAG 2.5.3), then say what the press does.
  tilt.setAttribute("aria-label", "3D, tilt the view");

  const earth = document.createElement("button");
  earth.type = "button";
  earth.className = "tilt-dock__earth";
  earth.textContent = "Whole Earth";
  earth.title = "See the full planet";
  earth.setAttribute("aria-label", "Whole Earth, see the full planet");

  const orbit = document.createElement("button");
  orbit.type = "button";
  orbit.className = "tilt-dock__orbit";
  orbit.textContent = "Orbit here";
  orbit.title =
    "Slowly circle this place. Drag, scroll, or tap the globe to stop.";
  orbit.setAttribute("aria-pressed", "false");

  // A search flight pitches the city without a press on this button.
  // The face has to follow that pitch, or 3D stays dark over the buildings.
  let shownOn = false;
  let shownHeading = Number.NaN;
  let shownOrbit = false;
  const paint = (): void => {
    const heading = hooks.getHeading();
    if (!(Math.abs(heading - shownHeading) <= 0.05)) {
      shownHeading = heading;
      const needle = compass.querySelector<HTMLElement>(".tilt-dock__needle");
      if (needle) needle.style.transform = `rotate(${-heading}deg)`;
    }
    const on = hooks.getPitch() >= 5;
    if (on !== shownOn) {
      shownOn = on;
      tilt.setAttribute("aria-pressed", on ? "true" : "false");
    }
    const circling = hooks.isOrbiting();
    if (circling !== shownOrbit) {
      shownOrbit = circling;
      orbit.setAttribute("aria-pressed", circling ? "true" : "false");
      orbit.textContent = circling ? "Stop orbit" : "Orbit here";
    }
  };

  compass.addEventListener("click", () => {
    hooks.northUp();
    paint();
  });
  tilt.addEventListener("click", () => {
    hooks.toggle3d();
    paint();
  });
  orbit.addEventListener("click", () => {
    hooks.onOrbit();
    paint();
  });
  earth.addEventListener("click", () => {
    earth.classList.add("is-on");
    window.setTimeout(() => earth.classList.remove("is-on"), 700);
    hooks.onHome();
    paint();
  });

  dock.append(compass, tilt, earth, orbit);
  const corner = document.querySelector<HTMLElement>("#corner-stack");
  if (corner) {
    corner.append(dock);
    watchCornerStack(corner);
  } else {
    const app = document.querySelector("#app");
    if (app) app.append(dock);
    else document.body.append(dock);
  }
  paint();
  window.dispatchEvent(new Event("roamingeye:left-rail"));
  window.addEventListener("pointerup", paint);
  // A command starts the circle without a press on this button.
  window.addEventListener("roamingeye-orbit", paint);
  const follow = (): void => {
    paint();
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

/**
 * The place card stops above this column. The height changes when a legend
 * opens, so the card reads the live size instead of a guess.
 */
function watchCornerStack(stack: HTMLElement): void {
  const publish = (): void => {
    const height = Math.round(stack.getBoundingClientRect().height);
    document.documentElement.style.setProperty(
      "--corner-stack-height",
      `${height}px`
    );
  };
  publish();
  if (typeof ResizeObserver === "undefined") return;
  const observer = new ResizeObserver(() => {
    window.requestAnimationFrame(publish);
  });
  observer.observe(stack);
}

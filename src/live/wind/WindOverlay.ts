import type { Group, PerspectiveCamera, WebGLRenderer } from "three";
import { vector3ToLatLng } from "../../lib/geo";
import type { MapOverlay } from "../../overlays/types";
import { cssRamp, SPEED_STOPS, TEMP_STOPS } from "./ramp";
import { assessDataDelay, windCardDelayCopy } from "../../lib/dataDelay";
import { cuteIconBox } from "../../ui/cuteIcon";
import { DataDelayNotice } from "../../ui/DataDelayNotice";
import { formatWindReadout } from "./readout";
import { loadWindField } from "./loader";
import { sampleWind, type WindField } from "./field";
import { WindSimulation } from "./simulation";

/**
 * Live wind draped on the globe: a centre readout, a speed legend, and an
 * optional temperature colouring. The GPU work stays in this chunk.
 */
export async function mountWindOverlay(
  root: Group,
  renderer: WebGLRenderer
): Promise<MapOverlay> {
  const field = await loadWindField();
  const simulation = new WindSimulation(renderer, field);
  root.add(simulation.object);
  const hud = createHud(field);
  const host = document.querySelector("#app") ?? document.body;
  // The sentence stays on the globe. The card joins the shared legend
  // stack, so a phone can hide the legend while the sheet is open and
  // still leave the readout up.
  host.append(hud.readout);
  const stack = document.querySelector("#legend-stack");
  (stack ?? host).append(hud.root);
  let showTemperature = false;
  let lastReadout = "";
  let radar: {
    update(camera: PerspectiveCamera, active: boolean): void;
    notice: DataDelayNotice;
    observedAt(now?: number): number | null;
    visible(): boolean;
  } | null = null;

  const paintDelay = (now: number, shown: boolean): void => {
    const wind = assessDataDelay(
      { feed: "wind", updatedAt: field.header.time },
      now
    );
    const radarState =
      shown && radar?.visible()
        ? assessDataDelay(
            { feed: "radar", updatedAt: radar.observedAt(now) },
            now
          )
        : null;
    const copy = windCardDelayCopy(wind, radarState);
    hud.notice.showLine(shown ? copy.windText : "", shown && copy.windDelayed);
    radar?.notice.showLine(copy.radarText, copy.radarDelayed);
  };
  void import("../radar/mount").then(
    ({ mountRadar }) => {
      radar = mountRadar(root, hud.extra);
    },
    () => {
      // Wind still runs if the radar chunk cannot load.
    }
  );

  hud.temperature.addEventListener("click", () => {
    showTemperature = !showTemperature;
    hud.temperature.setAttribute("aria-pressed", String(showTemperature));
    simulation.setColorMode(showTemperature ? "temperature" : "speed");
    paintRamp(hud, showTemperature);
  });

  return {
    id: "weather",
    label: "Weather now",
    detail: "Animated wind, coloured by speed",
    group: "live",
    icon: "",
    object: root,
    update(camera: PerspectiveCamera) {
      const active = root.visible && !document.hidden;
      const showing = root.visible;
      hud.root.hidden = !showing;
      hud.readout.hidden = !showing;
      simulation.update(performance.now(), active, camera.position.length());
      radar?.update(camera, active);
      paintDelay(Date.now(), active);
      if (!active) return;
      const aim = vector3ToLatLng(camera.position);
      const sample = sampleWind(field, aim.lat, aim.lon);
      const text = sample
        ? formatWindReadout(sample, showTemperature)
        : "No wind in the middle of the view";
      if (text !== lastReadout) {
        lastReadout = text;
        hud.readout.textContent = text;
      }
    },
  };
}

interface Hud {
  root: HTMLElement;
  readout: HTMLElement;
  ramp: HTMLElement;
  low: HTMLElement;
  high: HTMLElement;
  hint: HTMLElement;
  notice: DataDelayNotice;
  temperature: HTMLButtonElement;
  extra: HTMLElement;
}

function paintRamp(hud: Hud, temperature: boolean): void {
  const stops = temperature ? TEMP_STOPS : SPEED_STOPS;
  hud.ramp.style.background = cssRamp(stops);
  hud.low.textContent = temperature ? "Cold" : "Calm";
  hud.high.textContent = temperature ? "Hot" : "Strong";
  hud.hint.textContent = temperature
    ? "Blue is cold. Yellow is warm. Red is hot."
    : "Blue is a light wind. Yellow is strong. Red is a storm.";
  hud.ramp.setAttribute(
    "aria-label",
    temperature
      ? "Air temperature from cold to hot"
      : "Wind from a light breeze to a storm"
  );
}

function createHud(field: WindField): Hud {
  const root = document.createElement("div");
  root.className = "weather-hud";
  root.hidden = true;

  const readout = document.createElement("p");
  readout.className = "weather-readout";
  readout.textContent = "Wind";

  const card = document.createElement("section");
  card.className = "weather-card";
  card.setAttribute("aria-label", "Wind now");

  const title = document.createElement("p");
  title.className = "weather-card__title";
  title.append(
    cuteIconBox("wind-gust", 18),
    document.createTextNode("Wind now")
  );

  const scale = document.createElement("div");
  scale.className = "weather-card__scale";
  const low = document.createElement("span");
  const ramp = document.createElement("div");
  ramp.className = "weather-card__ramp";
  ramp.setAttribute("role", "img");
  const high = document.createElement("span");
  scale.append(low, ramp, high);

  const hint = document.createElement("p");
  hint.className = "weather-card__hint";

  const notice = new DataDelayNotice({
    variant: "inline",
    showWhenFresh: true,
  });
  notice.render(
    { feed: "wind", updatedAt: field.header.time },
    false,
    Date.now()
  );

  const temperature = document.createElement("button");
  temperature.type = "button";
  temperature.className = "weather-card__temp";
  temperature.textContent = "Air temperature";
  temperature.setAttribute("aria-pressed", "false");

  const extra = document.createElement("div");
  extra.className = "weather-card__extra";
  extra.dataset.weatherExtra = "";

  card.append(title, scale, hint, notice.root, temperature, extra);
  root.append(card);

  const hud = {
    root,
    readout,
    ramp,
    low,
    high,
    hint,
    notice,
    temperature,
    extra,
  };
  paintRamp(hud, false);
  return hud;
}

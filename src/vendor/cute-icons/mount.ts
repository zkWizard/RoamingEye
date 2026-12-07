import { getCuteIcon } from "./icons";
import { createSpringAnimator } from "./engine/spring";
import { renderIconSvgMarkup } from "./engine/styles";

/**
 * Plain-DOM mount for the vendored Cute Icons drawings.
 *
 * Sound is not wired. The upstream player can chirp through Web Audio, and
 * this app keeps that off. Motion is the spring animator. When the reader
 * asks for reduced motion, `trigger` paints nothing and the icon stays still.
 */

const STROKE = 1.6;

export function mountCuteIcon(
  slot: HTMLElement,
  id: string,
  size: number
): void {
  if (slot.dataset.cuteMounted === id) return;
  const icon = getCuteIcon(id);
  if (!icon) return;
  slot.dataset.cuteMounted = id;
  slot.setAttribute("aria-hidden", "true");
  slot.classList.add("cute-icon");
  slot.innerHTML = renderIconSvgMarkup(icon, "outline", {
    size,
    strokeWidth: STROKE,
  });
  const svg = slot.querySelector("svg");
  if (!(svg instanceof SVGSVGElement)) return;
  svg.style.overflow = "visible";

  const animator = createSpringAnimator(svg, icon);
  const host = slot.closest("button, a, summary") ?? slot.parentElement ?? slot;

  const play = (): void => {
    if (!slot.isConnected) return;
    animator.trigger();
  };
  host.addEventListener("pointerenter", play);
  host.addEventListener("focusin", (event) => {
    if (event.target !== host) return;
    if (host.matches(":hover")) return;
    play();
  });
}

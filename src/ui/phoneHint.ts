/**
 * On a phone the slider hint is a bubble over the globe. Show it once
 * this visit, then dismiss it. An open dock hides it straight away,
 * because the bar is already on screen.
 */

const VISIT_KEY = "roamingeye:phone-hint";

export type PhoneHintAction =
  "leave" | "wait" | "dismiss-now" | "show-then-dismiss";

export function phoneHintAction(input: {
  phone: boolean;
  hintHidden: boolean;
  seenThisVisit: boolean;
  welcomeOpen: boolean;
  dockOpen: boolean;
}): PhoneHintAction {
  if (!input.phone || input.hintHidden) return "leave";
  if (input.seenThisVisit || input.dockOpen) return "dismiss-now";
  if (input.welcomeOpen) return "wait";
  return "show-then-dismiss";
}

let started = false;

/** Phone only. Safe to call again: the first call owns the timer. */
export function watchPhoneHint(): void {
  if (started) return;
  started = true;
  const phoneQuery = window.matchMedia("(max-width: 540px)");
  const hint = (): HTMLElement | null => document.getElementById("time-hint");
  const seen = (): boolean => {
    try {
      return sessionStorage.getItem(VISIT_KEY) === "seen";
    } catch {
      return false;
    }
  };
  const welcomeOpen = (): boolean => {
    const intro = document.getElementById("intro");
    return !!intro && !intro.hidden;
  };
  const dockOpen = (): boolean => {
    const controls = document.getElementById("controls");
    return !!controls && !controls.classList.contains("is-collapsed");
  };
  const dismiss = (): void => {
    const el = hint();
    if (el) el.hidden = true;
    document
      .querySelector(".timeline__track")
      ?.removeAttribute("aria-describedby");
    try {
      sessionStorage.setItem(VISIT_KEY, "seen");
    } catch {
      /* private mode: gone until the next load */
    }
  };

  let timer = 0;
  const apply = (): void => {
    const el = hint();
    const action = phoneHintAction({
      phone: phoneQuery.matches,
      hintHidden: el == null || Boolean(el.hidden),
      seenThisVisit: seen(),
      welcomeOpen: welcomeOpen(),
      dockOpen: dockOpen(),
    });
    if (action === "dismiss-now") {
      window.clearTimeout(timer);
      dismiss();
      return;
    }
    if (action !== "show-then-dismiss" || timer) return;
    timer = window.setTimeout(() => {
      timer = 0;
      if (!phoneQuery.matches || welcomeOpen()) return;
      dismiss();
    }, 4500);
  };

  document.getElementById("hud-collapse")?.addEventListener("click", () => {
    requestAnimationFrame(apply);
  });
  const intro = document.getElementById("intro");
  if (intro) {
    new MutationObserver(apply).observe(intro, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }
  phoneQuery.addEventListener("change", apply);
  apply();
}

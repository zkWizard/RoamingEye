import type { StormSearchCopy } from "../lib/search/stormBrief";

let root: HTMLElement | null = null;
let releaseStatus: (() => void) | null = null;

/**
 * Keep the plain storm sentence in the status row. A photo load would
 * otherwise replace it with the glare line. The watcher lives with the card,
 * not in the first-load script.
 */
function holdStatus(note: string): void {
  releaseStatus?.();
  const status = document.querySelector("#timeline-status");
  if (!(status instanceof HTMLElement)) return;
  const write = (): void => {
    if (status.textContent !== note) status.textContent = note;
    if (status.title !== "") status.title = "";
  };
  write();
  const watcher = new MutationObserver(write);
  watcher.observe(status, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  releaseStatus = () => {
    watcher.disconnect();
    releaseStatus = null;
    if (status.textContent === note) status.textContent = "";
  };
}

/** The storm a hurricane search landed on. Hides Near here while it is open. */
export function showStormSearchCard(copy: StormSearchCopy): void {
  if (!root) {
    root = document.createElement("aside");
    root.className = "searched-place";
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "About this storm");
    document.body.append(root);
    window.dispatchEvent(new Event("roamingeye:left-rail"));
  }
  root.replaceChildren();
  const head = document.createElement("div");
  head.className = "searched-place__head";
  const titles = document.createElement("div");
  titles.className = "searched-place__titles";
  const name = document.createElement("h2");
  name.className = "searched-place__name";
  name.textContent = copy.title;
  const note = document.createElement("p");
  note.className = "searched-place__description";
  note.textContent = copy.note;
  titles.append(name, note);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "searched-place__close";
  close.textContent = "Close";
  close.addEventListener("click", () => hideStormSearchCard());
  head.append(titles, close);
  root.append(head);
  for (const line of copy.lines) {
    const row = document.createElement("p");
    row.className = "searched-place__weather";
    row.textContent = line;
    root.append(row);
  }
  root.hidden = false;
  document.body.classList.add("searched-place-open");
  holdStatus(copy.note);
}

export function hideStormSearchCard(): void {
  releaseStatus?.();
  if (root) root.hidden = true;
  if (!document.querySelector(".searched-place:not([hidden])")) {
    document.body.classList.remove("searched-place-open");
  }
}

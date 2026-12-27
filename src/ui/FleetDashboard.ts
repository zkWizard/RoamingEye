import { pauseForNominatimRateLimit } from "../lib/geocoding";
import { FEEDS, CELESTRAK_MIN_ATTEMPT_MS } from "../live/feedHealth/config";
import { evaluate } from "../live/feedHealth/evaluate";
import { probeFeed } from "../live/feedHealth/probe";
import {
  REFRESH_MS,
  due,
  nextRetryAt,
  type Reading,
} from "../live/feedHealth/schedule";
import {
  REACHABLE_LABEL,
  STATUS_LABEL,
  type ProbeFailure,
  type ProbeResult,
  type Verdict,
} from "../live/feedHealth/types";
import { formatWhen } from "./fleetTime";
import { ICONS } from "./icons";
import { FocusTrap } from "./modal";

const CELESTRAK_KEY = "roamingeye:feed-celestrak";

interface CardEls {
  article: HTMLElement;
  state: HTMLElement;
  reachable: HTMLElement;
  newest: HTMLElement;
  explain: HTMLElement;
  detail: HTMLElement;
}

/**
 * Live feed health for the footer status page.
 *
 * One pass when the page opens, then again only after a few minutes, and
 * the space-station list no more than once every two hours. Failures are
 * retried on the next open so a single dropped request does not stick.
 */
export class FleetDashboard {
  private readonly container: HTMLElement;
  private readonly trap = new FocusTrap();
  private readonly status: HTMLElement;
  private readonly summary: HTMLElement;
  private readonly refreshButton: HTMLButtonElement;
  private readonly cards = new Map<string, CardEls>();
  private readonly readings = new Map<string, Reading>();
  private cycle: Promise<void> | null = null;
  private checking = false;
  private lastCycleAt = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    container.classList.add("providers", "fleet");
    container.setAttribute("role", "dialog");
    container.setAttribute("aria-modal", "true");
    container.setAttribute("aria-label", "Data status");
    container.innerHTML = `
      <div class="providers__backdrop"></div>
      <div class="providers__panel fleet__panel">
        <header class="providers__header fleet__header">
          <button class="providers__close" type="button">${ICONS.close}<span>Close</span></button>
          <div>
            <h2 class="providers__title fleet__title">Data status</h2>
            <p class="providers__intro fleet__intro">
              <span class="fleet__intro-lead">Each feed this globe uses<span class="fleet__intro-lead-more">, in plain words</span>.</span>
              <button type="button" class="fleet__intro-toggle" aria-expanded="false" aria-controls="fleet-intro-more">What do these mean?</button>
              <span id="fleet-intro-more" class="fleet__intro-more">Healthy means recent enough for its usual schedule. Delayed means it answered, but the newest data is late. Down means it did not answer. A check runs when you open this page, then no more than once every few minutes.</span>
            </p>
          </div>
        </header>
        <div class="providers__body fleet__body" tabindex="0">
          <div class="fleet__toolbar">
            <p class="fleet__status" aria-live="polite">Checking each source...</p>
            <button class="fleet__refresh" type="button" disabled>Check again in a few minutes</button>
          </div>
          <section class="fleet__summary" aria-label="Feed summary"></section>
          <ul class="fleet__feeds"></ul>
        </div>
        <footer class="providers__legend">
          <span>These checks stay in your browser.</span>
          <span class="providers__version">RoamingEye v${__APP_VERSION__}</span>
        </footer>
      </div>`;

    this.status = container.querySelector(".fleet__status") as HTMLElement;
    this.summary = container.querySelector(".fleet__summary") as HTMLElement;
    this.refreshButton = container.querySelector(
      ".fleet__refresh"
    ) as HTMLButtonElement;
    this.buildSummary();
    this.buildCards();
    this.hydrateCelesTrak();

    (
      container.querySelector(".providers__close") as HTMLButtonElement
    ).addEventListener("click", () => this.close());
    const introToggle = container.querySelector(
      ".fleet__intro-toggle"
    ) as HTMLButtonElement;
    introToggle.addEventListener("click", () => {
      const open = introToggle.getAttribute("aria-expanded") === "true";
      introToggle.setAttribute("aria-expanded", open ? "false" : "true");
    });
    (
      container.querySelector(".providers__backdrop") as HTMLElement
    ).addEventListener("click", () => this.close());
    this.refreshButton.addEventListener("click", () => {
      if (this.refreshButton.disabled) return;
      void this.refresh("interval");
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.trap.claims(event)) this.close();
    });
  }

  open(): void {
    const opening = !this.container.classList.contains("is-open");
    this.container.classList.add("is-open");
    this.container.setAttribute("aria-hidden", "false");
    this.trap.activate(
      this.container.querySelector(".fleet__panel") as HTMLElement
    );
    if (!opening) return;
    this.render();
    void this.refresh("open");
  }

  close(): void {
    if (!this.container.classList.contains("is-open")) return;
    this.container.classList.remove("is-open");
    this.container.setAttribute("aria-hidden", "true");
    this.trap.deactivate();
  }

  private buildSummary(): void {
    for (const status of ["healthy", "delayed", "down", "unchecked"] as const) {
      const item = document.createElement("div");
      item.className = "fleet__summary-item";
      const value = document.createElement("strong");
      value.className = `fleet__summary-value fleet__summary-value--${status}`;
      value.dataset.summary = status;
      value.textContent = "0";
      const caption = document.createElement("span");
      caption.textContent = STATUS_LABEL[status];
      item.append(value, caption);
      this.summary.append(item);
    }
  }

  private buildCards(): void {
    const list = this.container.querySelector(".fleet__feeds") as HTMLElement;
    for (const feed of FEEDS) {
      const item = document.createElement("li");
      const article = document.createElement("article");
      article.className = "fleet__feed";
      article.dataset.feed = feed.id;

      const header = document.createElement("div");
      header.className = "fleet__feed-head";
      const heading = document.createElement("h3");
      heading.className = "fleet__feed-name";
      heading.textContent = feed.name;
      const state = document.createElement("span");
      state.className = "fleet__state fleet__state--checking";
      state.textContent = "Checking";
      header.append(heading, state);

      const about = document.createElement("p");
      about.className = "fleet__about";
      about.textContent = feed.about;

      const facts = document.createElement("dl");
      facts.className = "fleet__facts";
      const reachable = this.fact(facts, "Reachable", "Checking");
      const newest = this.fact(facts, "Newest data", "Checking");
      this.fact(facts, "How often", feed.cadence);

      const explain = document.createElement("p");
      explain.className = "fleet__explain";
      explain.textContent = "Looking now.";
      const detail = document.createElement("p");
      detail.className = "fleet__detail";
      detail.hidden = true;

      article.append(header, about, facts, explain, detail);
      item.append(article);
      list.append(item);
      this.cards.set(feed.id, {
        article,
        state,
        reachable,
        newest,
        explain,
        detail,
      });
    }
  }

  private fact(list: HTMLElement, term: string, value: string): HTMLElement {
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.textContent = value;
    list.append(dt, dd);
    return dd;
  }

  private hydrateCelesTrak(): void {
    const reading = loadCelesTrak(Date.now());
    if (reading) this.readings.set("celestrak", reading);
  }

  private async refresh(reason: "open" | "interval"): Promise<void> {
    if (this.cycle) return this.cycle;
    const run = this.run(reason);
    this.cycle = run.finally(() => {
      this.cycle = null;
    });
    return this.cycle;
  }

  private async run(reason: "open" | "interval"): Promise<void> {
    const now = Date.now();
    const pending = FEEDS.filter((feed) =>
      due(feed, this.readings.get(feed.id), now, reason)
    );
    if (pending.length === 0) {
      this.render();
      return;
    }
    this.checking = true;
    this.lastCycleAt = now;
    this.render();
    await Promise.all(pending.map((feed) => this.checkOne(feed, now)));
    this.checking = false;
    this.render();
  }

  private async checkOne(
    feed: (typeof FEEDS)[number],
    now: number
  ): Promise<void> {
    let result: ProbeResult;
    try {
      result = await probeFeed(feed, {
        fetch: (input, init) => fetch(input, init),
        now,
        baseUrl: import.meta.env.BASE_URL,
        pauseNominatim: pauseForNominatimRateLimit,
      });
    } catch {
      result = { ok: false, failure: "network" };
    }
    const reading = { at: now, result };
    this.readings.set(feed.id, reading);
    if (feed.id === "celestrak") saveCelesTrak(reading);
    this.render();
  }

  private render(): void {
    const counts = { healthy: 0, delayed: 0, down: 0, unchecked: 0 };
    let pending = 0;
    const failed: { feed: (typeof FEEDS)[number]; reading: Reading }[] = [];
    for (const feed of FEEDS) {
      const card = this.cards.get(feed.id);
      if (!card) continue;
      const reading = this.readings.get(feed.id);
      if (!reading) {
        pending += 1;
        this.paintChecking(card);
        continue;
      }
      const verdict = evaluate(feed, reading.result, Date.now());
      counts[verdict.status] += 1;
      if (verdict.status === "down") failed.push({ feed, reading });
      this.paintVerdict(card, verdict);
    }
    for (const status of Object.keys(counts) as (keyof typeof counts)[]) {
      const node = this.summary.querySelector(`[data-summary="${status}"]`);
      if (node) node.textContent = String(counts[status]);
    }
    this.status.textContent = this.statusLine(failed, pending);
    const ready =
      !this.checking &&
      this.lastCycleAt > 0 &&
      Date.now() - this.lastCycleAt >= REFRESH_MS;
    this.refreshButton.disabled = !ready;
    this.refreshButton.textContent = this.checking
      ? "Checking..."
      : ready
        ? "Check again"
        : "Check again in a few minutes";
  }

  private statusLine(
    failed: readonly { feed: (typeof FEEDS)[number]; reading: Reading }[],
    pending: number
  ): string {
    if (this.checking || pending > 0) return "Checking each source...";
    if (failed.length > 0) {
      // CelesTrak is asked at most once every two hours, even after a miss,
      // so "reopen" would not retry it. Say when it will be tried instead.
      const retryAt = nextRetryAt(failed, Date.now());
      if (retryAt !== null) {
        return `Some sources are unavailable right now. To stay within each service's limits, they are checked again after ${formatWhen(retryAt, "instant")}.`;
      }
      return "Some sources are unavailable right now. Reopen this panel to try again.";
    }
    const when =
      this.lastCycleAt > 0
        ? formatWhen(this.lastCycleAt, "instant")
        : "the last saved check";
    return `Checked at ${when}.`;
  }

  private paintChecking(card: CardEls): void {
    card.article.dataset.status = "checking";
    card.article.removeAttribute("aria-busy");
    card.article.setAttribute("aria-busy", "true");
    card.state.className = "fleet__state fleet__state--checking";
    card.state.textContent = "Checking";
    card.reachable.textContent = "Checking";
    card.newest.textContent = "Checking";
    card.explain.textContent = "Looking now.";
    card.detail.hidden = true;
    card.detail.textContent = "";
  }

  private paintVerdict(card: CardEls, verdict: Verdict): void {
    card.article.dataset.status = verdict.status;
    card.article.removeAttribute("aria-busy");
    card.state.className = `fleet__state fleet__state--${verdict.status}`;
    card.state.textContent = STATUS_LABEL[verdict.status];
    card.reachable.textContent = REACHABLE_LABEL[verdict.reachable];
    card.newest.textContent = newestText(verdict);
    card.explain.textContent = verdict.explanation;
    card.detail.hidden = !verdict.detail;
    card.detail.textContent = verdict.detail ?? "";
  }
}

function newestText(verdict: Verdict): string {
  if (verdict.newestKind === "undated") return "Not published as one time";
  if (verdict.newestKind === "missing" || verdict.newestMs === null) {
    return "Not in this check";
  }
  return formatWhen(verdict.newestMs, verdict.newestKind);
}

function loadCelesTrak(now: number): Reading | null {
  try {
    const raw = sessionStorage.getItem(CELESTRAK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; result?: unknown };
    if (typeof parsed.at !== "number") return null;
    if (now - parsed.at >= CELESTRAK_MIN_ATTEMPT_MS) return null;
    if (!isProbeResult(parsed.result)) return null;
    return { at: parsed.at, result: parsed.result };
  } catch {
    return null;
  }
}

function saveCelesTrak(reading: Reading): void {
  try {
    sessionStorage.setItem(
      CELESTRAK_KEY,
      JSON.stringify({ at: reading.at, result: reading.result })
    );
  } catch {
    // Private mode can reject the write. The in-memory copy still covers this visit.
  }
}

function isProbeResult(value: unknown): value is ProbeResult {
  if (!value || typeof value !== "object") return false;
  const row = value as {
    ok?: unknown;
    failure?: unknown;
    newestMs?: unknown;
    quiet?: unknown;
  };
  if (row.ok === true) {
    const timeOk = row.newestMs === null || typeof row.newestMs === "number";
    return timeOk && typeof row.quiet === "boolean";
  }
  if (row.ok !== false || typeof row.failure !== "string") return false;
  const failures: ProbeFailure[] = [
    "network",
    "blocked",
    "http",
    "payload",
    "rate-limit",
  ];
  return failures.includes(row.failure as ProbeFailure);
}

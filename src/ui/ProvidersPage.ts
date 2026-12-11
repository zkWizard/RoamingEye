import "./sources.css";
import {
  DATA_ENTRIES,
  OTHER_SOURCES,
  SATELLITES,
  SOURCE_GROUPS,
  entryById,
  satelliteById,
  yearsInOrbit,
  type SatelliteFact,
  type SourceEntry,
  type SourceGroup,
} from "../lib/dataSources";
import {
  feedFreshnessLine,
  layerFreshnessLine,
} from "../lib/dataSourcesFreshness";
import { sourceSlugFromHash } from "../lib/sourceLink";
import { LAYERS, type LayerId } from "../lib/timeline";
import { pauseForNominatimRateLimit } from "../lib/geocoding";
import { FEEDS } from "../live/feedHealth/config";
import { evaluate } from "../live/feedHealth/evaluate";
import { probeFeed } from "../live/feedHealth/probe";
import type { ProbeResult } from "../live/feedHealth/types";
import { GIBS_ACKNOWLEDGMENT, citedDatasets } from "../lib/providers";
import { citationBundle, type CitationFormat } from "../lib/citation";
import { datasetArchive } from "../lib/datasetArchives";
import { citedVectorSources } from "../lib/citedVectorSources";
import { dataAvailabilityStatement } from "../lib/dataAvailability";
import { doiResolverUrl } from "../lib/doiLink";
import { FocusTrap } from "./modal";
import { ICONS } from "./icons";

type TabName = "satellites" | "layers";

function isLayerId(id: string): id is LayerId {
  return Object.prototype.hasOwnProperty.call(LAYERS, id);
}

/**
 * Data sources.
 *
 * The footer still calls this the providers page. The chunk name stays
 * ProvidersPage so the lazy-load check keeps finding it. The catalog is
 * src/lib/dataSources.ts.
 */
export class ProvidersPage {
  private readonly container: HTMLElement;
  private readonly trap = new FocusTrap();
  private readonly feedNotes = new Map<
    string,
    { text: string; delayed: boolean }
  >();
  private query = "";
  private group: SourceGroup | "all" = "all";
  private probed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    container.classList.add("providers");
    container.setAttribute("role", "dialog");
    container.setAttribute("aria-modal", "true");
    container.setAttribute("aria-labelledby", "sources-title");
    container.innerHTML = `
      <div class="providers__backdrop"></div>
      <div class="providers__panel">
        <header class="providers__header">
          <div>
            <h2 class="providers__title" id="sources-title">Data sources</h2>
            <p class="providers__intro">The globe reads a handful of satellites, then weather and map services for everything else.</p>
          </div>
          <button class="providers__close" type="button">${ICONS.close}<span>Close</span></button>
        </header>
        <div class="sources__tools">
          <div class="sources__tabs" role="tablist" aria-label="Source views">
            <button class="sources__tab" id="sources-tab-satellites" type="button" role="tab" aria-selected="true" aria-controls="sources-panel-satellites">Satellites</button>
            <button class="sources__tab" id="sources-tab-layers" type="button" role="tab" aria-selected="false" tabindex="-1" aria-controls="sources-panel-layers">Every layer</button>
          </div>
          <label class="sources__search">
            <span class="sr-only">Search sources</span>
            <input type="search" placeholder="Search satellites and layers" autocomplete="off" />
          </label>
        </div>
        <div class="providers__body"></div>
      </div>`;

    const body = container.querySelector(".providers__body") as HTMLElement;
    body.append(this.buildSatellites(), this.buildLayers());
    appendCiting(body);
    this.paintFreshness();

    const tabs = container.querySelector(".sources__tabs") as HTMLElement;
    tabs.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "[role='tab']"
      );
      if (!button) return;
      this.setTab(button.id.endsWith("layers") ? "layers" : "satellites");
    });
    tabs.addEventListener("keydown", (event) => {
      const buttons = Array.from(
        tabs.querySelectorAll<HTMLButtonElement>("[role='tab']")
      );
      const index = buttons.indexOf(
        document.activeElement as HTMLButtonElement
      );
      if (index < 0) return;
      let next: number;
      if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
      else if (event.key === "ArrowLeft")
        next = (index - 1 + buttons.length) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      else return;
      event.preventDefault();
      buttons[next].focus();
      buttons[next].click();
    });

    const search = container.querySelector(
      ".sources__search input"
    ) as HTMLInputElement;
    search.addEventListener("input", () => {
      this.query = search.value;
      this.applyFilter();
    });

    (
      container.querySelector(".providers__close") as HTMLButtonElement
    ).addEventListener("click", () => this.close(true));
    (
      container.querySelector(".providers__backdrop") as HTMLElement
    ).addEventListener("click", () => this.close(true));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.trap.claims(event)) this.close(true);
    });
    window.addEventListener("hashchange", () => {
      if (!container.classList.contains("is-open")) return;
      if (sourceSlugFromHash(location.hash) === undefined) {
        this.close(false);
        return;
      }
      this.applyRoute();
    });
  }

  open(): void {
    const first = !this.container.classList.contains("is-open");
    this.container.classList.add("is-open");
    this.container.setAttribute("aria-hidden", "false");
    if (first) {
      this.trap.activate(
        this.container.querySelector(".providers__panel") as HTMLElement
      );
      void this.startProbes();
    }
    this.applyRoute();
  }

  /** `restore` puts the globe's own link back. A live "where is it" leaves the hash alone. */
  close(restore = true): void {
    if (!this.container.classList.contains("is-open")) return;
    this.container.classList.remove("is-open");
    this.container.setAttribute("aria-hidden", "true");
    this.trap.deactivate();
    window.dispatchEvent(
      new CustomEvent("roamingeye:sources-closed", { detail: { restore } })
    );
  }

  private setTab(tab: TabName): void {
    for (const name of ["satellites", "layers"] as const) {
      const on = name === tab;
      const button = this.container.querySelector(
        `#sources-tab-${name}`
      ) as HTMLButtonElement;
      const panel = this.container.querySelector(
        `#sources-panel-${name}`
      ) as HTMLElement;
      button.setAttribute("aria-selected", String(on));
      button.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
    }
  }

  private applyRoute(): void {
    const slug = sourceSlugFromHash(location.hash);
    const satellite = slug ? satelliteById(slug) : undefined;
    const entry = slug ? entryById(slug) : undefined;
    if (satellite || entry) {
      this.query = "";
      this.group = "all";
      const search = this.container.querySelector(
        ".sources__search input"
      ) as HTMLInputElement;
      search.value = "";
      for (const chip of this.container.querySelectorAll<HTMLButtonElement>(
        ".sources__chip"
      )) {
        chip.setAttribute("aria-pressed", String(chip.dataset.group === "all"));
      }
    }
    this.applyFilter();
    this.setTab(entry ? "layers" : "satellites");
    for (const card of this.container.querySelectorAll(".is-target")) {
      card.classList.remove("is-target");
    }
    for (const details of this.container.querySelectorAll<HTMLDetailsElement>(
      "details.sources__more"
    )) {
      details.open = false;
    }
    if (!slug) return;
    const target = this.container.querySelector<HTMLElement>(
      `#source-${CSS.escape(slug)}`
    );
    if (!target || target.hidden) return;
    target.classList.add("is-target");
    const more = target.querySelector<HTMLDetailsElement>(
      "details.sources__more"
    );
    if (more) more.open = true;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({
      block: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
    target.focus({ preventScroll: true });
  }

  private applyFilter(): void {
    const query = this.query.trim().toLowerCase();
    let satellites = 0;
    for (const satellite of SATELLITES) {
      const card = this.card(satellite.id);
      const show = query === "" || haystack(satellite).includes(query);
      card.hidden = !show;
      if (show) satellites += 1;
    }
    let others = 0;
    for (const source of OTHER_SOURCES) {
      const card = this.card(source.id);
      const text =
        `${source.name} ${source.org} ${source.summary}`.toLowerCase();
      const show = query === "" || text.includes(query);
      card.hidden = !show;
      if (show) others += 1;
    }
    const satEmpty = this.container.querySelector(
      "#sources-satellites-empty"
    ) as HTMLElement;
    satEmpty.hidden = satellites + others > 0;
    const otherHeading = this.container.querySelector(
      "#sources-other-heading"
    ) as HTMLElement;
    otherHeading.hidden = others === 0;
    (
      this.container.querySelector("#sources-other-intro") as HTMLElement
    ).hidden = others === 0;

    let layers = 0;
    for (const entry of DATA_ENTRIES) {
      const card = this.card(entry.id);
      const groupOk = this.group === "all" || entry.group === this.group;
      const show =
        groupOk && (query === "" || entryHaystack(entry).includes(query));
      card.hidden = !show;
      if (show) layers += 1;
    }
    for (const section of this.container.querySelectorAll<HTMLElement>(
      "[data-source-group]"
    )) {
      const visible = section.querySelector(".sources__entry:not([hidden])");
      section.hidden = !visible;
    }
    const layerEmpty = this.container.querySelector(
      "#sources-layers-empty"
    ) as HTMLElement;
    layerEmpty.hidden = layers > 0;
  }

  private card(id: string): HTMLElement {
    const card = this.container.querySelector<HTMLElement>(
      `#source-${CSS.escape(id)}`
    );
    if (!card) throw new Error(`Missing source card ${id}`);
    return card;
  }

  private buildSatellites(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = "sources-panel-satellites";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "sources-tab-satellites");

    const lead = document.createElement("p");
    lead.className = "sources__lead";
    lead.textContent =
      "Short facts are on each card. Open More about this satellite for the full note and the page it came from.";
    panel.append(lead);

    const grid = document.createElement("div");
    grid.className = "sources__grid";
    for (const satellite of SATELLITES)
      grid.append(this.satelliteCard(satellite));
    panel.append(grid);

    const empty = document.createElement("p");
    empty.id = "sources-satellites-empty";
    empty.className = "sources__empty";
    empty.hidden = true;
    empty.textContent = "Nothing matches that search.";
    panel.append(empty);

    const heading = document.createElement("h3");
    heading.id = "sources-other-heading";
    heading.className = "sources__heading";
    heading.textContent = "Other sources";
    const intro = document.createElement("p");
    intro.id = "sources-other-intro";
    intro.className = "sources__section-intro";
    intro.textContent =
      "Not every layer comes from a satellite. These are the other services and datasets the globe reads.";
    const otherGrid = document.createElement("div");
    otherGrid.className = "sources__grid";
    for (const source of OTHER_SOURCES) {
      const card = document.createElement("article");
      card.className = "sources__other";
      card.id = `source-${source.id}`;
      card.tabIndex = -1;
      const name = document.createElement("h3");
      const link = document.createElement("a");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = source.name;
      name.append(link);
      const text = document.createElement("p");
      text.textContent = `${source.summary} ${source.org}. ${source.licence}.`;
      card.append(name, text);
      otherGrid.append(card);
    }
    panel.append(heading, intro, otherGrid);
    return panel;
  }

  private satelliteCard(satellite: SatelliteFact): HTMLElement {
    const card = document.createElement("article");
    card.className = "sources__sat";
    card.id = `source-${satellite.id}`;
    card.tabIndex = -1;

    const frame = document.createElement("div");
    frame.className = "sources__frame";
    const photo = document.createElement("img");
    photo.className = "sources__photo";
    photo.alt = satellite.image.alt;
    photo.loading = "lazy";
    photo.decoding = "async";
    photo.src = `${import.meta.env.BASE_URL}sources/${satellite.image.file}`;
    frame.append(photo);

    const body = document.createElement("div");
    body.className = "sources__body";
    const kicker = document.createElement("div");
    kicker.className = "sources__kicker";
    const name = document.createElement("h3");
    name.className = "sources__name";
    name.textContent = satellite.name;
    const status = document.createElement("span");
    status.className = `sources__status sources__status--${satellite.status}`;
    status.textContent = satellite.statusLabel;
    kicker.append(name, status);

    const gives = document.createElement("p");
    gives.className = "sources__summary";
    gives.textContent = satellite.gives;

    const facts = document.createElement("dl");
    facts.className = "sources__glance";
    this.fact(
      facts,
      "Who runs it",
      satellite.operatorShort ?? satellite.operator
    );
    this.fact(facts, "Launched", satellite.launched ?? satellite.launchLabel);
    this.fact(facts, "Height", satellite.heightKm);
    this.fact(facts, "Sees a place", satellite.sees);
    this.factNode(facts, "Layers", this.layerLinks(satellite));

    body.append(kicker, gives, facts, this.satelliteMore(satellite));
    card.append(frame, body);
    return card;
  }

  private layerLinks(satellite: SatelliteFact): HTMLElement {
    const layers = document.createElement("span");
    layers.className = "sources__layer-links";
    let added = 0;
    for (const id of satellite.entryIds) {
      const entry = entryById(id);
      if (!entry) continue;
      if (added > 0) layers.append(document.createTextNode(", "));
      const link = document.createElement("a");
      link.href = `#sources/${entry.id}`;
      link.textContent = entry.name;
      layers.append(link);
      added += 1;
    }
    if (added === 0) layers.textContent = "None we show";
    return layers;
  }

  /** Sourced paragraphs, the page they came from, and where the satellite is. */
  private satelliteMore(satellite: SatelliteFact): HTMLElement {
    const more = document.createElement("details");
    more.className = "sources__more";
    const toggle = document.createElement("summary");
    toggle.textContent = "More about this satellite";
    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = `, ${satellite.name}`;
    toggle.append(spoken);
    more.append(toggle);

    const detail = document.createElement("div");
    detail.className = "sources__more-body";

    const note = document.createElement("p");
    note.className = "sources__detail-lead";
    note.textContent = satellite.summary;
    detail.append(note);

    const facts = document.createElement("dl");
    facts.className = "sources__facts";
    if (
      satellite.operatorShort &&
      satellite.operatorShort !== satellite.operator
    ) {
      this.fact(facts, "Who runs it", satellite.operator);
    }
    if (satellite.launched && satellite.launched !== satellite.launchLabel) {
      this.fact(facts, "Launch dates", satellite.launchLabel);
    }
    this.fact(facts, "Orbit", satellite.orbit);
    this.fact(facts, "Height", satellite.altitude);
    this.fact(facts, "How often", satellite.revisit);
    this.fact(facts, "Equator", satellite.equator);
    const years = yearsInOrbit(satellite.launchIso, new Date());
    this.fact(
      facts,
      "Years",
      years === 1 ? "1 year since launch." : `${years} years since launch.`
    );
    detail.append(facts);

    for (const instrument of satellite.instruments) {
      const block = document.createElement("div");
      block.className = "sources__instrument";
      const title = document.createElement("h4");
      title.textContent = instrument.name;
      const measures = document.createElement("p");
      measures.textContent = instrument.measures;
      const resolution = document.createElement("p");
      resolution.textContent = instrument.resolution;
      block.append(title, measures, resolution);
      detail.append(block);
    }

    if (satellite.entryIds.length > 0) {
      const fresh = document.createElement("p");
      fresh.className = "sources__fresh";
      fresh.dataset.satelliteFresh = satellite.id;
      detail.append(fresh);
    }

    if (satellite.locate && satellite.locate.length > 0) {
      const actions = document.createElement("div");
      actions.className = "sources__actions";
      for (const target of satellite.locate) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sources__locate";
        button.textContent = target.label;
        button.addEventListener("click", () => this.locate(target.noradId));
        actions.append(button);
      }
      detail.append(actions);
    }

    const cite = document.createElement("p");
    cite.className = "sources__note";
    const citeLink = document.createElement("a");
    citeLink.href = satellite.citeUrl;
    citeLink.target = "_blank";
    citeLink.rel = "noopener";
    citeLink.textContent = satellite.citeLabel;
    cite.append("Facts: ", citeLink);
    for (const extra of satellite.alsoCite ?? []) {
      const extraLink = document.createElement("a");
      extraLink.href = extra.url;
      extraLink.target = "_blank";
      extraLink.rel = "noopener";
      extraLink.textContent = extra.label;
      cite.append(", ", extraLink);
    }
    detail.append(cite);

    const credit = document.createElement("p");
    credit.className = "sources__credit";
    const creditLink = document.createElement("a");
    creditLink.href = satellite.image.creditUrl;
    creditLink.target = "_blank";
    creditLink.rel = "noopener";
    creditLink.textContent = satellite.image.credit;
    credit.append("Picture: ", creditLink);
    detail.append(credit);

    more.append(detail);
    return more;
  }

  private buildLayers(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = "sources-panel-layers";
    panel.hidden = true;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "sources-tab-layers");

    const chips = document.createElement("div");
    chips.className = "sources__chips";
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Filter by kind");
    const kinds: { id: SourceGroup | "all"; label: string }[] = [
      { id: "all", label: "All" },
      ...SOURCE_GROUPS,
    ];
    for (const kind of kinds) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sources__chip";
      chip.dataset.group = kind.id;
      chip.textContent = kind.label;
      chip.setAttribute("aria-pressed", String(kind.id === "all"));
      chip.addEventListener("click", () => {
        this.group = kind.id;
        for (const button of chips.querySelectorAll<HTMLButtonElement>(
          ".sources__chip"
        )) {
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.group === kind.id)
          );
        }
        this.applyFilter();
      });
      chips.append(chip);
    }
    panel.append(chips);

    const empty = document.createElement("p");
    empty.id = "sources-layers-empty";
    empty.className = "sources__empty";
    empty.hidden = true;
    empty.textContent = "Nothing matches that search.";
    panel.append(empty);

    for (const group of SOURCE_GROUPS) {
      const section = document.createElement("section");
      section.dataset.sourceGroup = group.id;
      const title = document.createElement("h3");
      title.className = "sources__group-title";
      title.textContent = group.label;
      section.append(title);
      for (const entry of DATA_ENTRIES) {
        if (entry.group !== group.id) continue;
        section.append(this.entryCard(entry));
      }
      panel.append(section);
    }
    return panel;
  }

  private entryCard(entry: SourceEntry): HTMLElement {
    const card = document.createElement("article");
    card.className = "sources__entry";
    card.id = `source-${entry.id}`;
    card.tabIndex = -1;
    const body = document.createElement("div");
    body.className = "sources__body";

    const name = document.createElement("h3");
    name.className = "sources__name";
    name.textContent = entry.name;
    const shows = document.createElement("p");
    shows.className = "sources__shows";
    shows.textContent = entry.shows;

    const facts = document.createElement("dl");
    facts.className = "sources__facts";
    const provider = document.createElement("a");
    provider.href = entry.providerUrl;
    provider.target = "_blank";
    provider.rel = "noopener";
    provider.textContent = entry.provider;
    this.factNode(facts, "Provider", provider);
    if (entry.satelliteIds.length > 0) {
      const satellites = document.createElement("span");
      entry.satelliteIds.forEach((id, index) => {
        const satellite = satelliteById(id);
        if (!satellite) return;
        if (index > 0) satellites.append(", ");
        const link = document.createElement("a");
        link.href = `#sources/${satellite.id}`;
        link.textContent = satellite.name;
        satellites.append(link);
      });
      this.factNode(facts, "Satellite", satellites);
    }
    this.fact(facts, "Sensor", entry.instrument);
    this.fact(facts, "Detail", entry.resolution);
    this.fact(facts, "Updates", entry.update);
    const licence = document.createElement("a");
    licence.href = entry.licenceUrl;
    licence.target = "_blank";
    licence.rel = "noopener";
    licence.textContent = entry.licence;
    this.factNode(facts, "Licence", licence);

    const catalog = document.createElement("details");
    catalog.className = "sources__catalog";
    const catalogSummary = document.createElement("summary");
    catalogSummary.textContent = "Official names";
    const catalogFacts = document.createElement("dl");
    catalogFacts.className = "sources__facts";
    this.fact(catalogFacts, "Product", entry.productId);
    this.fact(catalogFacts, "Dataset", entry.dataset);
    catalog.append(catalogSummary, catalogFacts);

    const cite = document.createElement("p");
    cite.className = "sources__note";
    const citeLink = document.createElement("a");
    citeLink.href = entry.citationUrl;
    citeLink.target = "_blank";
    citeLink.rel = "noopener";
    citeLink.textContent = entry.citation;
    cite.append("Credit: ", citeLink);

    const fresh = document.createElement("p");
    fresh.className = "sources__fresh";
    fresh.dataset.entryFresh = entry.id;

    body.append(name, shows, facts, catalog, fresh, cite);
    if (entry.note) {
      const note = document.createElement("p");
      note.className = "sources__note";
      note.textContent = entry.note;
      body.append(note);
    }
    card.append(body);
    return card;
  }

  private fact(list: HTMLDListElement, term: string, value: string): void {
    const dd = document.createElement("dd");
    dd.textContent = value;
    this.factNode(list, term, dd);
  }

  private factNode(list: HTMLDListElement, term: string, value: Node): void {
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd =
      value instanceof HTMLElement && value.tagName === "DD"
        ? value
        : document.createElement("dd");
    if (dd !== value) dd.append(value);
    list.append(dt, dd);
  }

  private locate(noradId: number): void {
    this.close(false);
    window.dispatchEvent(
      new CustomEvent("roamingeye:locate-satellite", { detail: noradId })
    );
  }

  private async startProbes(): Promise<void> {
    if (this.probed) return;
    this.probed = true;
    this.paintFreshness();
    const ids = new Set<string>();
    for (const entry of DATA_ENTRIES) {
      for (const id of entry.feedIds) {
        if (id !== "celestrak") ids.add(id);
      }
    }
    const now = Date.now();
    await Promise.all(
      [...ids].map(async (id) => {
        const feed = FEEDS.find((item) => item.id === id);
        if (!feed) return;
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
        if (!this.container.isConnected) return;
        this.feedNotes.set(
          id,
          feedFreshnessLine(evaluate(feed, result, Date.now()))
        );
        this.paintFreshness();
      })
    );
  }

  private paintFreshness(): void {
    for (const entry of DATA_ENTRIES) {
      const line = this.freshnessLine(entry);
      for (const node of this.container.querySelectorAll<HTMLElement>(
        `[data-entry-fresh="${CSS.escape(entry.id)}"]`
      )) {
        node.textContent = line.text;
        node.classList.toggle("is-late", line.delayed);
      }
    }
    for (const satellite of SATELLITES) {
      const node = this.container.querySelector<HTMLElement>(
        `[data-satellite-fresh="${CSS.escape(satellite.id)}"]`
      );
      if (!node) continue;
      const parts: string[] = [];
      let delayed = false;
      for (const id of satellite.entryIds) {
        const entry = entryById(id);
        if (!entry) continue;
        const line = this.freshnessLine(entry);
        parts.push(`${entry.name}: ${line.text}`);
        delayed = delayed || line.delayed;
      }
      node.textContent = parts.join(" ");
      node.classList.toggle("is-late", delayed);
    }
  }

  private freshnessLine(entry: SourceEntry): {
    text: string;
    delayed: boolean;
  } {
    const parts: string[] = [];
    let delayed = false;
    if (entry.layerId && isLayerId(entry.layerId)) {
      parts.push(layerFreshnessLine(LAYERS[entry.layerId]));
    }
    for (const id of entry.feedIds) {
      const feed = FEEDS.find((item) => item.id === id);
      const label = feed?.name ?? id;
      if (id === "celestrak") {
        parts.push(
          `${label}: positions update while that layer is on. Data status checks the orbit list at most every two hours.`
        );
        continue;
      }
      const note = this.feedNotes.get(id);
      if (!note) {
        parts.push(`${label}: Checking the newest date...`);
        continue;
      }
      parts.push(`${label}: ${note.text}`);
      delayed = delayed || note.delayed;
    }
    if (parts.length === 0) {
      return {
        text: "No live clock. What you see is the copy described above.",
        delayed: false,
      };
    }
    return { text: parts.join(" "), delayed };
  }
}

function haystack(satellite: SatelliteFact): string {
  const layers = satellite.entryIds
    .map((id) => entryById(id)?.name ?? "")
    .join(" ");
  return [
    satellite.name,
    satellite.operator,
    satellite.operatorShort ?? "",
    satellite.gives,
    satellite.summary,
    satellite.heightKm,
    satellite.sees,
    satellite.launched ?? "",
    satellite.launchLabel,
    satellite.statusLabel,
    layers,
    ...satellite.instruments.map((instrument) => instrument.name),
  ]
    .join(" ")
    .toLowerCase();
}

function entryHaystack(entry: SourceEntry): string {
  return [
    entry.name,
    entry.shows,
    entry.provider,
    entry.productId,
    entry.instrument,
    entry.dataset,
  ]
    .join(" ")
    .toLowerCase();
}

/** The publication list and the copy buttons. Same classes as before. */
function appendCiting(body: HTMLElement): void {
  const citing = document.createElement("section");
  citing.className = "providers__group providers__citing";
  const citingTitle = document.createElement("h3");
  citingTitle.className = "providers__group-title";
  citingTitle.textContent = "Citing the data";
  const citingIntro = document.createElement("p");
  citingIntro.className = "providers__desc";
  citingIntro.textContent =
    "Publishing work made with RoamingEye? Cite every source dataset you " +
    "used: the imagery products and the volcano, earthquake, " +
    "plate-boundary and basemap sources alike (a DOI resolves to its own " +
    "citation; the two sources without one say what to add): and " +
    "acknowledge the " +
    "imagery service:";
  const list = document.createElement("ul");
  list.className = "providers__datasets";
  for (const { dataset, usedBy } of citedDatasets()) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = doiResolverUrl(dataset.doi);
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = `${dataset.shortName} v${dataset.version}`;
    const rest = document.createElement("span");
    const archive = datasetArchive(dataset.doi);
    const publisher = archive ? ` · ${archive.abbreviation}` : "";
    rest.textContent = `: ${dataset.title}${publisher} (${usedBy.join(", ")})`;
    item.append(link, rest);
    list.appendChild(item);
  }
  for (const source of citedVectorSources()) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.doi ? doiResolverUrl(source.doi) : source.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent =
      source.version === undefined
        ? source.title
        : `${source.title} v${source.version}`;
    const rest = document.createElement("span");
    const attribution = source.publisher ?? source.containerTitle;
    rest.textContent = attribution
      ? `: ${attribution} (${source.usedBy.join(", ")})`
      : `: ${source.usedBy.join(", ")}`;
    item.append(link, rest);
    if (source.note) {
      const note = document.createElement("span");
      note.className = "providers__dataset-note";
      note.textContent = ` ${source.note}`;
      item.appendChild(note);
    }
    list.appendChild(item);
  }
  const ack = document.createElement("blockquote");
  ack.className = "providers__ack";
  ack.textContent = `“${GIBS_ACKNOWLEDGMENT}”`;

  const actions = document.createElement("div");
  actions.className = "providers__cite-actions";
  const makeCopyBtn = (label: string, compose: () => string): void => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "providers__cite-btn";
    btn.textContent = label;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    const flash = (text: string): void => {
      btn.textContent = text;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        btn.textContent = label;
      }, 1600);
    };
    btn.addEventListener("click", () => {
      navigator.clipboard
        .writeText(compose())
        .then(() => flash("Copied ✓"))
        .catch(() => flash("Copy failed"));
    });
    actions.appendChild(btn);
  };
  const makeBundleBtn = (label: string, format: CitationFormat): void =>
    makeCopyBtn(label, () => citationBundle(format));
  makeBundleBtn("Copy BibTeX", "bibtex");
  makeBundleBtn("Copy RIS", "ris");
  makeBundleBtn("Copy CSL-JSON", "csljson");
  makeCopyBtn("Copy availability statement", () => dataAvailabilityStatement());

  citing.append(citingTitle, citingIntro, list, ack, actions);
  body.appendChild(citing);
}

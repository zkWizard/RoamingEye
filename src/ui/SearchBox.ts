import {
  collectInstant,
  enterTarget,
  groupHits,
  omitCityStateTwins,
  partitionHits,
  rankSearchHits,
  hasStrongPlaceMatch,
  shouldFetchWorldPlaces,
} from "../lib/search/query";
import { askHint } from "../lib/search/intents";
import { starterHits } from "../lib/search/questions";
import { isSearchDismissKey, nextOptionIndex } from "../lib/search/keyboard";
import {
  matchSmartSuggest,
  mergeSmartHits,
  SMART_CATEGORIES,
  starterSuggestions,
  suggestionsForCategory,
  type SmartCategoryId,
} from "../lib/search/smartSuggest";
import { matchKnownPlaces } from "../lib/search/knownPlaces";
import type { SearchHit, SearchProvider } from "../lib/search/provider";
import type { ResultRow } from "../lib/search/query";
import { sparklinePoints } from "../lib/search/sparkline";
import { ICONS } from "./icons";
import { ThinkingOrb } from "./ThinkingOrb";

/** Stable ids so the input can point at the popup and its active option. */
const LIST_ID = "search-results";
const optionId = (index: number): string => `${LIST_ID}-option-${index}`;

/** Local providers answer from memory; this only keeps the popup from flashing. */
const DEBOUNCE_MS = 60;
/** Show "Searching…" only when a provider is still working after this. */
const SLOW_MS = 70;

/**
 * A search field (top-right). Instant providers fill the popup while the user
 * types; an explicit provider (Nominatim) is one row, and runs only when that
 * row is chosen or Enter is pressed with no instant hit. The box never reads
 * a hit's `data`: the caller does. See `docs/search-providers.md`.
 *
 * A city-like name whose only local rows are a same-named fire or story
 * also asks the world geocoder, so "Austin" can show Austin, Texas first.
 *
 * The popup is an ARIA 1.2 combobox. The rows are not focusable, so focus
 * stays on the input and `aria-activedescendant` points at the highlighted
 * option. That is what lets typing, arrowing, and selecting stay one gesture.
 *
 * What came back is spoken through the shared announcer. A live region that
 * arrives already holding its message has not changed, so a status row cannot
 * announce itself.
 */
export class SearchBox {
  private readonly root: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLParagraphElement;
  private readonly chips: HTMLDivElement;
  private readonly results: HTMLUListElement;
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;
  private suggestTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingTimer: ReturnType<typeof setTimeout> | undefined;
  private options: HTMLLIElement[] = [];
  private rows: ResultRow[] = [];
  private activeIndex = -1;
  /** Id of the hit last reported to `onActive`, so a repeat highlight is quiet. */
  private activeHitId: string | null = null;
  private generation = 0;
  private query = "";
  /** Query and mode of the rows now on screen, so a redraw can keep the highlight. */
  private listedQuery = "";
  private listedMode: "matches" | "suggestions" = "matches";
  /** True when the highlight came from the arrow keys, not a resting pointer. */
  private highlightFromKeyboard = false;
  /**
   * A redraw can slide a row under a pointer that has not moved. That hover
   * must not steal Enter from the top match. Arm hover again on the next move.
   */
  private pointerHighlightArmed = true;
  /** Category chip chosen on an empty field. Null shows the starter list. */
  private activeCategory: SmartCategoryId | null = null;
  /** Enter arrived before the rows did: take the top hit once they land. */
  private submitOnArrival = false;
  private pendingAnnounce: ReturnType<typeof setTimeout> | undefined;
  // One orb for the life of the box, moved into each "Searching…" row: the
  // rows are rebuilt on every keystroke, and it stops with the row it is in.
  private readonly orb = new ThinkingOrb("searching", 20, "search__orb");

  constructor(
    container: HTMLElement,
    private readonly providers: readonly SearchProvider[],
    private readonly onSelect: (hit: SearchHit) => void,
    private readonly announce: (message: string) => void = () => {},
    private readonly onActive: (hit: SearchHit | null) => void = () => {}
  ) {
    container.classList.add("search");
    this.root = container;
    // A <label>, not a <div>: the input is only ~20px tall, so on a phone the
    // icon and the field's padding: roughly half its visible height: were
    // dead pixels that swallowed the tap. Implicit label association makes the
    // whole field focus the input, at no cost to the accessible name (the icon
    // is aria-hidden, and the input's own aria-label still wins).
    container.innerHTML = `
      <label class="search__field">
        <span class="search__icon">${ICONS.search}</span>
        <input class="search__input" type="search" placeholder="Ask the planet…"
          autocomplete="off" autocapitalize="off" spellcheck="false"
          aria-label="Ask the planet, or search a place" role="combobox"
          aria-autocomplete="list" aria-expanded="false"
          aria-controls="${LIST_ID}" />
      </label>
      <div class="search__popup">
        <p class="search__hint" hidden></p>
        <div class="search__chips" hidden></div>
        <ul class="search__results" id="${LIST_ID}" role="listbox"></ul>
      </div>`;

    this.input = container.querySelector(".search__input") as HTMLInputElement;
    this.hint = container.querySelector(
      ".search__hint"
    ) as HTMLParagraphElement;
    this.chips = container.querySelector(".search__chips") as HTMLDivElement;
    this.results = container.querySelector(
      ".search__results"
    ) as HTMLUListElement;

    this.input.addEventListener("input", () => this.onInput());
    this.input.addEventListener("focus", () => this.onFocus());
    this.input.addEventListener("click", () => this.onFocus());
    this.input.addEventListener("keydown", (e) => this.onKeydown(e));
    this.results.addEventListener("pointermove", (e) => {
      this.pointerHighlightArmed = true;
      const row = (e.target as Element | null)?.closest(".search__result");
      if (!(row instanceof HTMLLIElement)) return;
      const index = this.options.indexOf(row);
      if (index < 0) return;
      this.highlightFromKeyboard = false;
      this.setActive(index);
    });
    document.addEventListener("pointerdown", (e) => {
      if (!container.contains(e.target as Node)) this.closeResults();
    });
  }

  /** Focus the field. "/" and Ctrl+K call this. */
  focus(): void {
    this.input.focus();
    this.input.select();
  }

  /**
   * Arrows move the highlight (wrapping, as the layer listbox does), Home/End
   * jump, Enter takes the highlighted row: or the top instant hit, when
   * nothing is highlighted yet: and Escape clears the field.
   */
  private onKeydown(e: KeyboardEvent): void {
    if (isSearchDismissKey(e.key)) {
      this.clear();
      return;
    }
    const count = this.options.length;
    if (count === 0) {
      if (e.key === "Enter") {
        e.preventDefault();
        this.queueSubmit();
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      this.commitEnter();
      return;
    }
    const next = nextOptionIndex(this.activeIndex, count, e.key);
    if (next === null) return;
    e.preventDefault();
    this.highlightFromKeyboard = true;
    this.setActive(next);
  }

  /** Enter before the popup exists: resolve, then take the top row. */
  private queueSubmit(): void {
    const query = this.input.value.trim();
    if (query.length < 2) return;
    this.submitOnArrival = true;
    this.query = query;
    clearTimeout(this.debounceTimer);
    void this.run(query);
  }

  private commitEnter(): void {
    const target = enterTarget(this.rows, this.activeIndex, this.query);
    if (target === null) return;
    if (target === "explicit") {
      const highlighted =
        this.activeIndex >= 0 ? this.rows[this.activeIndex] : undefined;
      const row =
        highlighted?.kind === "explicit"
          ? highlighted
          : this.rows.find((item) => item.kind === "explicit");
      if (row?.provider) void this.runExplicit(row.provider, this.query);
      return;
    }
    this.activate(target);
  }

  private onFocus(): void {
    clearTimeout(this.suggestTimer);
    // fill() focuses the empty field and only then inserts the text. Wait a
    // turn so that text is searched, while a field that stays empty suggests.
    this.suggestTimer = setTimeout(() => {
      this.suggestTimer = undefined;
      if (this.input.value.trim() !== "") return;
      void this.showSuggestions();
    }, 0);
  }

  private onInput(): void {
    const query = this.input.value.trim();
    this.query = query;
    this.submitOnArrival = false;
    this.activeCategory = null;
    clearTimeout(this.debounceTimer);
    clearTimeout(this.suggestTimer);
    this.suggestTimer = undefined;
    // Drop a suggestion load still in flight. It must not paint over this
    // query, and it must not be the thing that cancels the search below.
    this.generation += 1;
    if (query.length < 2) {
      if (query.length === 0) void this.showSuggestions();
      else this.closeResults();
      return;
    }
    this.paintLocalMatches(query);
    this.debounceTimer = setTimeout(() => void this.run(query), DEBOUNCE_MS);
  }

  /** Instant curated rows, before the place files or the event list answer. */
  private paintLocalMatches(query: string): void {
    const local = matchSmartSuggest(query);
    if (local.length === 0) return;
    const explicit = this.providers.filter(
      (provider) => provider.when === "explicit"
    );
    this.renderList(local, explicit, query);
  }

  /** Category chips, recent rows, and a short starter list. No geocoder. */
  private async showSuggestions(): Promise<void> {
    const pending = this.input.value.trim();
    if (pending.length >= 2) {
      void this.run(pending);
      return;
    }
    const generation = ++this.generation;
    clearTimeout(this.pendingTimer);
    try {
      const recent = this.providers.find(
        (provider) => provider.id === "recent"
      );
      const recentHits = recent?.suggest
        ? await Promise.resolve(recent.suggest())
        : [];
      if (generation !== this.generation) return;
      const typed = this.input.value.trim();
      // The field was filled while the suggestion lists were loading. A
      // focus-time load used to clear the keystroke timer and then return,
      // so the empty-field rows stayed up under a date or a place name.
      if (typed.length >= 2) {
        void this.run(typed);
        return;
      }
      if (typed.length === 1) {
        this.closeResults();
        return;
      }
      const hits = this.activeCategory
        ? suggestionsForCategory(this.activeCategory)
        : [...recentHits, ...starterSuggestions()];
      this.renderStarter(hits);
      this.watchTypedOverSuggestions(generation);
    } catch (err) {
      if (generation !== this.generation) return;
      console.warn("RoamingEye: suggestions failed", err);
      const typed = this.input.value.trim();
      if (typed.length >= 2) void this.run(typed);
      else this.closeResults();
    }
  }

  /**
   * Suggestions paint while the field is still empty. fill() can set the
   * value on the next turn; if that write does not produce an input event
   * the rows would stay. One later look is enough: a real keystroke has
   * already bumped the generation and scheduled its own search.
   */
  private watchTypedOverSuggestions(generation: number): void {
    setTimeout(() => {
      if (generation !== this.generation) return;
      const typed = this.input.value.trim();
      if (typed.length >= 2) void this.run(typed);
      else if (typed.length === 1) this.closeResults();
    }, 0);
  }

  private async run(query: string): Promise<void> {
    const generation = ++this.generation;
    const local = matchSmartSuggest(query);
    if (local.length === 0) this.armSlow(generation);
    const instant = this.providers.filter(
      (provider) => provider.when === "instant"
    );
    const soon = instant.filter((provider) => !provider.defer);
    const later = instant.filter((provider) => provider.defer);
    const explicit = this.providers.filter(
      (provider) => provider.when === "explicit"
    );
    try {
      const hits = await collectInstant(soon, query);
      if (generation !== this.generation) return;
      clearTimeout(this.pendingTimer);
      const committed = this.submitOnArrival;
      const localHits = mergeSmartHits(matchSmartSuggest(query), hits);
      this.renderList(localHits, explicit, query);
      // Enter already chose a place or a command. Do not wait for the
      // event file, and do not paint those rows over the flight.
      if (committed || generation !== this.generation) {
        return;
      }
      const extra =
        later.length === 0
          ? []
          : (
              await Promise.all(
                later.map((provider) =>
                  Promise.resolve(provider.search(query)).catch(() => [])
                )
              )
            ).flat();
      if (generation !== this.generation || this.submitOnArrival) return;
      const mergedLocal = mergeSmartHits(matchSmartSuggest(query), [
        ...hits,
        ...extra,
      ]);
      const world = explicit.find((provider) => provider.id === "nominatim");
      const known = world ? matchKnownPlaces(query) : [];
      let places: SearchHit[] = [];
      if (world && shouldFetchWorldPlaces(query, mergedLocal)) {
        this.armSlow(generation);
        if (known.length > 0) {
          this.renderList(
            mergeSmartHits(matchSmartSuggest(query), [
              ...hits,
              ...known,
              ...extra,
            ]),
            explicit,
            query
          );
        }
        places = [
          ...(await Promise.resolve(world.search(query)).catch(() => [])),
        ];
        if (places.length === 0) places = known;
        if (generation !== this.generation || this.submitOnArrival) return;
      } else if (known.length > 0 && !hasStrongPlaceMatch(mergedLocal, query)) {
        places = known;
      } else if (later.length === 0) {
        return;
      }
      clearTimeout(this.pendingTimer);
      this.renderList(
        mergeSmartHits(matchSmartSuggest(query), [
          ...hits,
          ...places,
          ...extra,
        ]),
        explicit,
        query
      );
    } catch (err) {
      if (generation !== this.generation) return;
      clearTimeout(this.pendingTimer);
      const world = this.providers.some(
        (provider) => provider.id === "nominatim"
      );
      const known = world ? matchKnownPlaces(query) : [];
      if (known.length > 0) {
        this.renderList(known, [], query);
        return;
      }
      console.warn("RoamingEye: search failed", err);
      this.renderMessage("Search unavailable: check connection");
    }
  }

  private async runExplicit(
    provider: SearchProvider,
    query: string
  ): Promise<void> {
    const generation = ++this.generation;
    this.submitOnArrival = false;
    this.armSlow(generation);
    try {
      const hits = await provider.search(query);
      if (generation !== this.generation) return;
      clearTimeout(this.pendingTimer);
      const known =
        provider.id === "nominatim" && hits.length === 0
          ? matchKnownPlaces(query)
          : [];
      if (hits.length === 0 && known.length === 0) {
        this.renderMessage("No matches");
      } else {
        this.renderList(hits.length > 0 ? hits : known, [], query);
      }
    } catch (err) {
      if (generation !== this.generation) return;
      clearTimeout(this.pendingTimer);
      if (err instanceof DOMException && err.name === "AbortError") return;
      const known = provider.id === "nominatim" ? matchKnownPlaces(query) : [];
      if (known.length > 0) {
        this.renderList(known, [], query);
        return;
      }
      console.warn("RoamingEye: search failed", err);
      this.renderMessage("Search unavailable: check connection");
    }
  }

  /** Speak the wait only if the provider is still going. */
  private armSlow(generation: number): void {
    clearTimeout(this.pendingTimer);
    this.pendingTimer = setTimeout(() => {
      if (generation === this.generation) this.renderPending();
    }, SLOW_MS);
  }

  private renderList(
    hits: readonly SearchHit[],
    explicit: readonly SearchProvider[],
    query: string,
    mode: "matches" | "suggestions" = "matches"
  ): void {
    const previous =
      this.highlightFromKeyboard &&
      query === this.listedQuery &&
      mode === this.listedMode &&
      this.activeIndex >= 0
        ? this.rows[this.activeIndex]
        : undefined;
    this.pointerHighlightArmed = false;
    this.clearPending();
    this.results.innerHTML = "";
    this.options = [];
    this.rows = [];

    const shown = rankSearchHits(omitCityStateTwins(hits), query);
    const parts = partitionHits(shown, query);
    const hint =
      mode === "matches" &&
      parts.primary.length === 0 &&
      parts.secondary.length === 0
        ? askHint(query)
        : null;
    this.appendHitGroups(parts.primary);
    // A sentence that missed still offers the same starters as an empty field.
    // They are rows, so a tap and the arrow keys share one list.
    if (hint) this.appendStarterRows();
    for (const provider of explicit) {
      this.appendRow({ kind: "explicit", provider }, query);
    }
    this.appendHitGroups(parts.secondary);

    this.listedQuery = query;
    this.listedMode = mode;
    const restored =
      previous === undefined
        ? -1
        : this.rows.findIndex((row) => sameResultRow(row, previous));
    if (restored < 0) this.highlightFromKeyboard = false;
    this.setActive(restored);
    if (mode === "suggestions") this.renderCategoryChips();
    else this.renderChips();
    this.showHint(hint);
    this.setOpen(this.rows.length > 0 || hint !== null);
    // Suggestions open because the field took focus, including a tab stop on
    // the way to another control. A count in the shared announcer would be
    // the first thing the next action hears ("12 suggestions", then "Link
    // copied"). The list itself is the suggestion. A query still announces
    // how many matches came back.
    if (mode === "matches") {
      if (shown.length === 1) this.announce("1 match");
      else if (shown.length > 1) this.announce(`${shown.length} matches`);
      else if (explicit.length > 0) {
        this.announce(explicit[0].label?.(query) ?? "Search all places");
      }
    }

    if (!this.submitOnArrival) return;
    this.submitOnArrival = false;
    const target = enterTarget(this.rows, -1, query);
    if (target === "explicit") {
      const row = this.rows.find((item) => item.kind === "explicit");
      if (row?.provider) void this.runExplicit(row.provider, query);
    } else if (typeof target === "number") {
      this.activate(target);
    }
  }

  private appendHitGroups(hits: readonly SearchHit[]): void {
    for (const group of groupHits(hits)) {
      const header = document.createElement("li");
      header.className = "search__group";
      header.setAttribute("role", "presentation");
      header.textContent = group.group;
      this.results.appendChild(header);
      for (const hit of group.hits) this.appendRow({ kind: "hit", hit });
    }
  }

  private appendRow(row: ResultRow, query = this.query): void {
    const index = this.rows.length;
    const hit = row.hit;
    const title =
      hit?.title ?? row.provider?.label?.(query) ?? "Search all places";
    const subtitle =
      hit?.subtitle ??
      (row.kind === "explicit" ? "More places on the map" : "");

    const li = document.createElement("li");
    li.className =
      row.kind === "explicit"
        ? "search__result search__result--world"
        : "search__result";
    li.id = optionId(index);
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", "false");
    li.innerHTML =
      `<span class="search__result-name">${escapeHtml(title)}</span>` +
      (subtitle
        ? `<span class="search__result-sub">${escapeHtml(subtitle)}</span>`
        : "");
    li.addEventListener("click", () => this.activate(index));
    // Track the pointer with the same highlight the arrows move, so hovering
    // and arrowing cannot leave two rows looking equally chosen. A row that
    // appears under a resting pointer does not count as a hover.
    li.addEventListener("pointerenter", () => {
      if (!this.pointerHighlightArmed) return;
      this.highlightFromKeyboard = false;
      this.setActive(index);
    });
    this.results.appendChild(li);
    this.options.push(li);
    this.rows.push(row);
  }

  /**
   * The in-flight state. A local query usually resolves before this timer, so
   * the popup is not replaced by "Searching…" on every keystroke. An explicit
   * world search, or the first load of the place lists, still reports itself.
   *
   * `aria-busy` marks the listbox as updating rather than empty. The row is
   * not announced on arrival: a fast answer resolves before a paint, and
   * speaking here would talk over its own result. The announcement is
   * deferred, and only a wait long enough to be worth reporting reaches it.
   */
  private renderPending(): void {
    this.renderMessage("Searching…", false, true);
    this.results.lastElementChild?.prepend(this.orb.canvas);
    this.orb.start();
    this.results.setAttribute("aria-busy", "true");
    clearTimeout(this.pendingAnnounce);
    this.pendingAnnounce = setTimeout(() => this.announce("Searching…"), 600);
  }

  /** Drop the in-flight marks: every terminal path passes through here. */
  private clearPending(): void {
    this.orb.stop();
    clearTimeout(this.pendingAnnounce);
    this.pendingAnnounce = undefined;
    this.results.removeAttribute("aria-busy");
  }

  /**
   * A single non-interactive status row (in flight / failure / no matches).
   * `speak` is false only for the in-flight row, which defers its own
   * announcement rather than making one on arrival. `keepSubmit` holds an
   * Enter that arrived before the rows, so the pending row does not drop it.
   */
  private showHint(text: string | null): void {
    if (!text) {
      this.hint.hidden = true;
      this.hint.textContent = "";
      return;
    }
    this.hint.hidden = false;
    this.hint.textContent = text;
  }

  /** The empty-field starters, under their own heading. */
  private appendStarterRows(): void {
    const header = document.createElement("li");
    header.className = "search__group";
    header.setAttribute("role", "presentation");
    header.textContent = "Try these";
    this.results.appendChild(header);
    for (const hit of starterHits()) this.appendRow({ kind: "hit", hit });
  }

  /** Empty-field list with the category chips above the rows. */
  private renderStarter(hits: readonly SearchHit[]): void {
    this.renderList(hits, [], "", "suggestions");
    if (this.activeCategory) {
      const label = SMART_CATEGORIES.find(
        (category) => category.id === this.activeCategory
      )?.label;
      this.showHint(label ? `${label} to try` : null);
      return;
    }
    this.showHint("Pick a topic, or try one of these");
  }

  private renderCategoryChips(): void {
    this.chips.replaceChildren();
    this.chips.hidden = false;
    this.chips.setAttribute("role", "toolbar");
    this.chips.setAttribute("aria-label", "Search topics");
    for (const category of SMART_CATEGORIES) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "search__chip";
      chip.textContent = category.label;
      chip.setAttribute(
        "aria-pressed",
        String(this.activeCategory === category.id)
      );
      chip.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });
      chip.addEventListener("click", () => {
        this.activeCategory =
          this.activeCategory === category.id ? null : category.id;
        void this.showSuggestions();
      });
      this.chips.append(chip);
    }
  }

  private renderChips(): void {
    this.chips.replaceChildren();
    this.chips.hidden = true;
    this.chips.removeAttribute("role");
    this.chips.removeAttribute("aria-label");
  }

  private renderMessage(text: string, speak = true, keepSubmit = false): void {
    this.clearPending();
    if (!keepSubmit) this.submitOnArrival = false;
    this.showHint(null);
    this.chips.replaceChildren();
    this.chips.hidden = true;
    this.results.innerHTML = "";
    this.options = [];
    this.rows = [];
    this.activeIndex = -1;
    this.listedQuery = "";
    this.listedMode = "matches";
    this.highlightFromKeyboard = false;
    this.input.removeAttribute("aria-activedescendant");

    const li = document.createElement("li");
    li.className = "search__message";
    // Not an option: it cannot be chosen, so it must not be counted as one by
    // anything walking the listbox. Nor is it a live region: it is created
    // holding its text, which announces nothing; the shared announcer speaks
    // it instead, and a second copy here would say it twice.
    li.setAttribute("role", "presentation");
    li.textContent = text;
    this.results.appendChild(li);
    this.setOpen(true);
    if (speak) this.announce(text);
  }

  /** Move the highlight; `-1` clears it. Focus stays on the input throughout. */
  private setActive(index: number): void {
    this.activeIndex = index;
    this.options.forEach((li, i) => {
      const on = i === index;
      li.classList.toggle("is-active", on);
      li.setAttribute("aria-selected", String(on));
    });
    const active = this.options[index];
    if (active) {
      this.input.setAttribute("aria-activedescendant", active.id);
      // The popup scrolls at 50vh, so a wrapped highlight can land off-screen.
      active.scrollIntoView({ block: "nearest" });
    } else {
      this.input.removeAttribute("aria-activedescendant");
    }
    this.publishActive();
  }

  /** Tell the app which row is highlighted, once per hit. */
  private publishActive(): void {
    const row = this.activeIndex >= 0 ? this.rows[this.activeIndex] : undefined;
    const hit = row?.kind === "hit" ? (row.hit ?? null) : null;
    const id = hit?.id ?? null;
    if (id === this.activeHitId) return;
    this.activeHitId = id;
    this.onActive(hit);
  }

  /**
   * A change line for one highlighted place. The box draws it; it does not
   * sample. A row that is no longer highlighted is left alone.
   */
  showChangePreview(
    hitId: string,
    preview: { text: string; values: readonly number[] }
  ): void {
    const index = this.rows.findIndex((row) => row.hit?.id === hitId);
    if (index < 0 || index !== this.activeIndex) return;
    const li = this.options[index];
    if (!li) return;
    let sub = li.querySelector<HTMLElement>(".search__result-sub");
    if (!sub) {
      sub = document.createElement("span");
      sub.className = "search__result-sub";
      li.appendChild(sub);
    }
    sub.replaceChildren();
    const spark = sparklineElement(preview.values);
    if (spark) sub.appendChild(spark);
    const label = document.createElement("span");
    label.className = "search__result-change";
    label.textContent = preview.text;
    sub.appendChild(label);
  }

  private activate(index: number): void {
    const row = this.rows[index];
    if (!row) return;
    if (row.kind === "explicit" && row.provider) {
      void this.runExplicit(row.provider, this.query);
      return;
    }
    const hit = row.hit;
    if (!hit) return;
    this.input.value = hit.title;
    this.closeResults();
    this.onSelect(hit);
  }

  private setOpen(open: boolean): void {
    this.results.classList.toggle("is-open", open);
    // The popup overhangs the share and export buttons stacked below the field.
    // Those are siblings at the same z-index, and `.search` is first in the DOM,
    // so an equal-priority tie handed the overlap to them: a click on the right
    // end of the FIRST match landed on "Share view". The list cannot win that on
    // its own: `.search` is a stacking context, so a child's z-index is sealed
    // inside it: hence the lift belongs on the root, and only while it is open,
    // which keeps the collapsed field in its usual place in the stack.
    this.root.classList.toggle("is-open", open);
    // The answer card sits on the same band as a new question. Hide it
    // while the list is open so a row can be tapped, and bring it back
    // when the list closes.
    document.body.classList.toggle("search-open", open);
    this.input.setAttribute("aria-expanded", String(open));
  }

  /**
   * Dismissal: Escape, a click outside, or backspacing under two characters.
   * A result that lands afterwards must not reopen the popup: the generation
   * bump drops it.
   */
  private closeResults(): void {
    this.generation += 1;
    this.submitOnArrival = false;
    clearTimeout(this.debounceTimer);
    clearTimeout(this.suggestTimer);
    this.suggestTimer = undefined;
    clearTimeout(this.pendingTimer);
    this.clearPending();
    this.results.innerHTML = "";
    this.showHint(null);
    this.chips.replaceChildren();
    this.chips.hidden = true;
    this.options = [];
    this.rows = [];
    this.activeIndex = -1;
    this.listedQuery = "";
    this.listedMode = "matches";
    this.highlightFromKeyboard = false;
    this.pointerHighlightArmed = true;
    this.input.removeAttribute("aria-activedescendant");
    this.setOpen(false);
    this.activeCategory = null;
    if (this.activeHitId !== null) {
      this.activeHitId = null;
      this.onActive(null);
    }
  }

  private clear(): void {
    this.input.value = "";
    this.query = "";
    this.activeCategory = null;
    this.closeResults();
  }
}

const SPARK_WIDTH = 48;
const SPARK_HEIGHT = 16;

function sparklineElement(values: readonly number[]): SVGSVGElement | null {
  const points = sparklinePoints(values, SPARK_WIDTH, SPARK_HEIGHT);
  if (!points) return null;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "search__spark");
  svg.setAttribute("viewBox", `0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`);
  svg.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(svg.namespaceURI, "polyline");
  line.setAttribute("points", points);
  svg.appendChild(line);
  return svg;
}

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/** True when a redraw still shows the row the keyboard had highlighted. */
function sameResultRow(row: ResultRow, previous: ResultRow): boolean {
  if (row.kind !== previous.kind) return false;
  if (row.kind === "explicit") {
    return row.provider?.id === previous.provider?.id;
  }
  return row.hit?.id !== undefined && row.hit.id === previous.hit?.id;
}

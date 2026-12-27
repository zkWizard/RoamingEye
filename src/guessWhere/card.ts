import { GUESS_COPY, formatDistance, formatPoints } from "./copy";
import { readDailyScore } from "./dailyScore";
import {
  GAME_MAX,
  ROUND_COUNT,
  roundEmoji,
  starGlyphs,
  starRating,
} from "./scoring";
import { currentPlace, totalScore, type GameState } from "./state";

export interface GuessCardHandlers {
  onDaily: () => void;
  onEndless: () => void;
  onHint: () => void;
  onLock: () => void;
  onNext: () => void;
  onCopy: () => void;
  onAgain: () => void;
  onMix: () => void;
  onClose: () => void;
}

/**
 * Floating card for Guess Where. Mounted on document.body so it sits
 * above the globe chrome without covering the middle of the Earth.
 */
export class GuessCard {
  readonly root: HTMLElement;
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly handlers: GuessCardHandlers) {
    const root = document.createElement("aside");
    root.className = "guess-where";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", GUESS_COPY.title);
    this.root = root;
    document.body.append(root);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  flashCopied(): void {
    const button =
      this.root.querySelector<HTMLButtonElement>("[data-guess-copy]");
    if (!button) return;
    button.textContent = GUESS_COPY.copied;
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => {
      button.textContent = GUESS_COPY.copyScore;
    }, 1600);
  }

  render(state: GameState): void {
    this.root.dataset.phase = state.phase;
    this.root.replaceChildren();
    this.root.append(this.head(state));
    if (state.phase === "lobby") this.root.append(this.lobby());
    else if (state.phase === "guessing") this.root.append(this.guessing(state));
    else if (state.phase === "result") this.root.append(this.result(state));
    else this.root.append(this.done(state));
  }

  private head(state: GameState): HTMLElement {
    const head = document.createElement("div");
    head.className = "guess-where__head";
    const titles = document.createElement("div");
    const title = document.createElement("h2");
    title.className = "guess-where__title";
    title.textContent = GUESS_COPY.title;
    titles.append(title);
    if (state.phase === "guessing" || state.phase === "result") {
      const round = document.createElement("p");
      round.className = "guess-where__round";
      const soFar = totalScore(state);
      round.textContent =
        soFar > 0
          ? `${GUESS_COPY.round(state.roundIndex + 1, ROUND_COUNT)} · ${GUESS_COPY.scoreSoFar(soFar)}`
          : GUESS_COPY.round(state.roundIndex + 1, ROUND_COUNT);
      titles.append(round);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "guess-where__close";
    close.textContent = GUESS_COPY.close;
    close.addEventListener("click", () => this.handlers.onClose());
    head.append(titles, close);
    return head;
  }

  private lobby(): HTMLElement {
    const body = document.createElement("div");
    body.className = "guess-where__body";
    const lead = document.createElement("p");
    lead.className = "guess-where__lead";
    lead.textContent = GUESS_COPY.lobbyLead;
    const steps = document.createElement("ol");
    steps.className = "guess-where__steps";
    for (const line of [
      GUESS_COPY.stepRead,
      GUESS_COPY.stepTap,
      GUESS_COPY.stepLock,
    ]) {
      const item = document.createElement("li");
      item.textContent = line;
      steps.append(item);
    }
    const dailyScore = readDailyScore();
    const dailyHint =
      dailyScore === null
        ? GUESS_COPY.dailyHint
        : GUESS_COPY.dailyDone(formatPoints(dailyScore));
    const daily = modeButton(GUESS_COPY.daily, dailyHint, () =>
      this.handlers.onDaily()
    );
    const endless = modeButton(GUESS_COPY.endless, GUESS_COPY.endlessHint, () =>
      this.handlers.onEndless()
    );
    body.append(lead, steps, daily, endless);
    return body;
  }

  private guessing(state: GameState): HTMLElement {
    const body = document.createElement("div");
    body.className = "guess-where__body";
    const place = currentPlace(state);
    if (!place) return body;
    const clueLabel = document.createElement("p");
    clueLabel.className = "guess-where__kicker";
    clueLabel.textContent = GUESS_COPY.clueLabel;
    const clue = document.createElement("p");
    clue.className = "guess-where__clue";
    clue.textContent = place.clue1;
    body.append(clueLabel, clue);
    if (state.hintLevel === 1) {
      const hint = document.createElement("p");
      hint.className = "guess-where__clue guess-where__hint";
      hint.textContent = place.clue2;
      const region = document.createElement("p");
      region.className = "guess-where__region";
      region.textContent = `${GUESS_COPY.regionLabel}: ${place.region}`;
      body.append(hint, region);
    } else {
      const hintBtn = document.createElement("button");
      hintBtn.type = "button";
      hintBtn.className = "guess-where__ghost guess-where__hint-btn";
      hintBtn.textContent = GUESS_COPY.hint;
      hintBtn.addEventListener("click", () => this.handlers.onHint());
      const note = document.createElement("p");
      note.className = "guess-where__note guess-where__hint-note";
      note.textContent = GUESS_COPY.hintNote;
      body.append(hintBtn, note);
    }
    const tap = document.createElement("p");
    tap.className = "guess-where__note";
    tap.textContent = state.guess ? GUESS_COPY.pinDown : GUESS_COPY.tapGlobe;
    const lock = document.createElement("button");
    lock.type = "button";
    lock.className = "guess-where__primary";
    lock.dataset.guessLock = "true";
    lock.textContent = GUESS_COPY.lock;
    lock.disabled = !state.guess;
    lock.addEventListener("click", () => this.handlers.onLock());
    body.append(tap, lock);
    return body;
  }

  private result(state: GameState): HTMLElement {
    const body = document.createElement("div");
    body.className = "guess-where__body";
    const last = state.results[state.results.length - 1];
    if (!last) return body;
    const title = document.createElement("p");
    title.className = "guess-where__kicker";
    title.textContent = GUESS_COPY.resultTitle;
    const name = document.createElement("p");
    name.className = "guess-where__place";
    name.textContent = last.place.name;
    const dist = formatDistance(last.km);
    const howFar = document.createElement("p");
    howFar.className = "guess-where__clue";
    howFar.textContent = `${GUESS_COPY.miles(dist.miles)} (${GUESS_COPY.km(dist.km)}) away`;
    const points = document.createElement("p");
    points.className = "guess-where__points";
    points.textContent = GUESS_COPY.points(last.points);
    const legend = document.createElement("p");
    legend.className = "guess-where__legend";
    legend.textContent = GUESS_COPY.pinLegend;
    const fact = document.createElement("p");
    fact.className = "guess-where__fact";
    fact.textContent = last.place.fact;
    const next = document.createElement("button");
    next.type = "button";
    next.className = "guess-where__primary";
    next.textContent =
      state.roundIndex + 1 >= ROUND_COUNT
        ? GUESS_COPY.seeScore
        : GUESS_COPY.next;
    next.addEventListener("click", () => this.handlers.onNext());
    body.append(title, name, howFar, points, legend, fact, next);
    return body;
  }

  private done(state: GameState): HTMLElement {
    const body = document.createElement("div");
    body.className = "guess-where__body";
    const total = totalScore(state);
    const stars = starRating(total);
    const title = document.createElement("p");
    title.className = "guess-where__kicker";
    title.textContent = GUESS_COPY.finalTitle;
    const score = document.createElement("p");
    score.className = "guess-where__score";
    score.textContent = formatPoints(total);
    const outOf = document.createElement("p");
    outOf.className = "guess-where__note";
    outOf.textContent = GUESS_COPY.outOf(GAME_MAX);
    const starLine = document.createElement("p");
    starLine.className = "guess-where__stars";
    starLine.setAttribute("aria-label", GUESS_COPY.starsLabel(stars));
    starLine.textContent = starGlyphs(stars);
    const cheer = document.createElement("p");
    cheer.className = "guess-where__cheer";
    cheer.textContent = GUESS_COPY.cheer(stars);
    const list = document.createElement("ol");
    list.className = "guess-where__breakdown";
    for (const row of state.results) {
      const item = document.createElement("li");
      item.textContent = `${row.place.name}: ${formatPoints(row.points)}`;
      list.append(item);
    }
    const actions = document.createElement("div");
    actions.className = "guess-where__actions";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "guess-where__ghost";
    copy.dataset.guessCopy = "true";
    copy.textContent = GUESS_COPY.copyScore;
    copy.addEventListener("click", () => this.handlers.onCopy());
    const again = document.createElement("button");
    again.type = "button";
    again.className = "guess-where__ghost";
    again.textContent = GUESS_COPY.playAgain;
    again.addEventListener("click", () => this.handlers.onAgain());
    const mix = document.createElement("button");
    mix.type = "button";
    mix.className = "guess-where__primary";
    mix.textContent = GUESS_COPY.playMix;
    mix.addEventListener("click", () => this.handlers.onMix());
    actions.append(copy, again, mix);
    body.append(title, score, outOf, starLine, cheer, list, actions);
    return body;
  }
}

function modeButton(
  label: string,
  hint: string,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "guess-where__mode";
  const name = document.createElement("span");
  name.className = "guess-where__mode-name";
  name.textContent = label;
  const detail = document.createElement("span");
  detail.className = "guess-where__mode-hint";
  detail.textContent = hint;
  button.append(name, detail);
  button.addEventListener("click", onClick);
  return button;
}

export function shareText(state: GameState): string {
  const total = totalScore(state);
  const stars = starGlyphs(starRating(total));
  const mode =
    state.mode === "daily" ? GUESS_COPY.dailyName : GUESS_COPY.endlessName;
  const grid = state.results
    .map((row) => roundEmoji(row.points, row.hinted))
    .join("");
  return [
    `${GUESS_COPY.title} · ${mode}`,
    `${formatPoints(total)} / ${formatPoints(GAME_MAX)} ${stars}`,
    grid,
    "https://roamingeye.org",
  ].join("\n");
}

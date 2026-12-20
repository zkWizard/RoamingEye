import type { Wonder } from "./deck";

export type RandomFn = () => number;

/**
 * Walks a curated list in shuffled order. Nothing repeats until every
 * entry has been shown. The next cycle reshuffles, and the first pick of
 * that cycle is never the same as the last pick of the previous one.
 */
export class WonderDeck {
  private order: number[] = [];
  private cursor = 0;
  private lastIndex: number | null = null;

  constructor(
    private readonly wonders: readonly Wonder[],
    private readonly random: RandomFn = Math.random
  ) {
    if (wonders.length === 0) {
      throw new Error("Wonder deck needs at least one place");
    }
    this.reshuffle();
  }

  get size(): number {
    return this.wonders.length;
  }

  /** Next unseen wonder. Starts a new shuffled cycle after a full pass. */
  next(): Wonder {
    if (this.cursor >= this.order.length) this.reshuffle();
    const index = this.order[this.cursor];
    this.cursor += 1;
    this.lastIndex = index;
    return this.wonders[index];
  }

  private reshuffle(): void {
    const next = this.wonders.map((_, index) => index);
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(this.random() * (i + 1)));
      const swap = next[i];
      next[i] = next[j];
      next[j] = swap;
    }
    if (
      this.lastIndex !== null &&
      next.length > 1 &&
      next[0] === this.lastIndex
    ) {
      const swap = next[0];
      next[0] = next[1];
      next[1] = swap;
    }
    this.order = next;
    this.cursor = 0;
  }
}

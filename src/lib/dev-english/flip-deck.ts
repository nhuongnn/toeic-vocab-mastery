/** Free practice with flip cards. It is never saved and never changes the review schedule. */
export interface FlipDeck {
  /** Item ids still to recall; the first one is on screen. */
  queue: string[];
  /** Items forgotten at least once, in the order they were first missed. */
  missed: string[];
  total: number;
  /** Cards answered so far, counting repeats. */
  answered: number;
}

/** A forgotten card returns after this many others, or last when fewer are left. */
const REPEAT_AFTER = 5;

export function startDeck(itemIds: string[], random: () => number = Math.random): FlipDeck {
  const queue = [...itemIds];
  for (let last = queue.length - 1; last > 0; last -= 1) {
    const pick = Math.floor(random() * (last + 1));
    [queue[last], queue[pick]] = [queue[pick], queue[last]];
  }
  return { queue, missed: [], total: queue.length, answered: 0 };
}

export function answerCard(deck: FlipDeck, remembered: boolean): FlipDeck {
  const [current, ...rest] = deck.queue;
  if (current === undefined) return deck;
  const answered = deck.answered + 1;
  if (remembered) return { ...deck, queue: rest, answered };
  return {
    ...deck,
    queue: [...rest.slice(0, REPEAT_AFTER), current, ...rest.slice(REPEAT_AFTER)],
    missed: deck.missed.includes(current) ? deck.missed : [...deck.missed, current],
    answered,
  };
}

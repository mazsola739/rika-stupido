// Pure Stupido game logic: no React, no timers. The same functions can run on a server later.
import { DECK_SIZE, HAND_SIZE, ROWS, ROW_LENGTH, skullsFor, skullsOf } from './rules';

export type Game = {
  rows: number[][];          // 5 rows, ascending
  hands: number[][];         // per player, sorted
  pile: number[];            // draw pile (top = end)
  taken: number[][];         // cards each player has taken (penalty)
  played: (number | null)[]; // this round's card per player, until it is placed
  round: number;
  over: boolean;
};

// ---------- random ----------
export function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shuffled(rand: () => number) {
  const deck = Array.from({ length: DECK_SIZE }, (_, i) => i + 1);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// ---------- setup ----------
/** 10 cards to everyone, 5 cards start the rows, the rest is the draw pile. */
export function deal(players: number, seed: string): Game {
  const deck = shuffled(rng(seed));
  const hands = Array.from({ length: players }, () => deck.splice(-HAND_SIZE).sort((a, b) => a - b));
  const rows = Array.from({ length: ROWS }, () => [deck.pop()!]);
  return {
    rows,
    hands,
    pile: deck,
    taken: hands.map(() => []),
    played: hands.map(() => null),
    round: 1,
    over: false,
  };
}

// ---------- rules ----------
/** Row whose last card is lower than `card` and closest to it; -1 if card is lower than every row end. */
export function rowFor(rows: number[][], card: number): number {
  let best = -1;
  rows.forEach((row, i) => {
    const last = row[row.length - 1];
    if (last < card && (best === -1 || last > rows[best][rows[best].length - 1])) best = i;
  });
  return best;
}

export const rowSkulls = (row: number[]) => skullsOf(row);

/** Player puts a card down this round (removed from hand). */
export function play(g: Game, player: number, card: number): Game {
  return {
    ...g,
    hands: g.hands.map((h, i) => (i === player ? h.filter(c => c !== card) : h)),
    played: g.played.map((p, i) => (i === player ? card : p)),
  };
}

/** Takes a played (still face-down) card back into the hand, keeping the hand sorted. */
export function unplay(g: Game, player: number): Game {
  const card = g.played[player];
  if (card === null) return g;
  return {
    ...g,
    hands: g.hands.map((h, i) => (i === player ? [...h, card].sort((a, b) => a - b) : h)),
    played: g.played.map((p, i) => (i === player ? null : p)),
  };
}

/** Players who still have a played card to place, lowest card first. */
export function pendingOrder(g: Game): number[] {
  return g.played
    .map((card, player) => ({ card, player }))
    .filter((x): x is { card: number; player: number } => x.card !== null)
    .sort((a, b) => a.card - b.card)
    .map(x => x.player);
}

export type PlaceResult = { game: Game; row: number; took: number[] | null };

/** Whether placing this player's card needs them to pick a row first. */
export function needsRowChoice(g: Game, player: number) {
  const card = g.played[player];
  return card !== null && rowFor(g.rows, card) === -1;
}

/**
 * Places a player's played card.
 * - Normal case: after the closest lower row end; a 6th card takes the 5 and starts the row.
 * - Too-low card: `chosenRow` is required; the player takes that row and the card starts it.
 */
export function place(g: Game, player: number, chosenRow?: number): PlaceResult {
  const card = g.played[player];
  if (card === null) throw new Error('no card to place');
  let row = rowFor(g.rows, card);
  let took: number[] | null = null;
  const rows = g.rows.map(r => [...r]);

  if (row === -1) {
    if (chosenRow === undefined) throw new Error('row choice needed');
    row = chosenRow;
    took = rows[row];
    rows[row] = [card];
  } else if (rows[row].length >= ROW_LENGTH) {
    took = rows[row];
    rows[row] = [card];
  } else {
    rows[row].push(card);
  }

  return {
    row,
    took,
    game: {
      ...g,
      rows,
      played: g.played.map((p, i) => (i === player ? null : p)),
      taken: took ? g.taken.map((t, i) => (i === player ? [...t, ...took!] : t)) : g.taken,
    },
  };
}

/**
 * End of round: everyone draws one card, as long as the pile has a card for EVERY player.
 * The draw goes in this round's placing order (`order`: smallest card first).
 * After that nobody draws any more: the hands are played out, and the game is over when
 * every hand is empty.
 */
export function endRound(g: Game, order: number[] = g.hands.map((_, i) => i)): Game {
  if (g.hands.every(h => h.length === 0)) return { ...g, over: true };
  if (g.pile.length < g.hands.length) return { ...g, round: g.round + 1 }; // no more drawing
  const pile = [...g.pile];
  const drawn: number[] = [];
  for (const p of order) drawn[p] = pile.pop()!;
  g.hands.forEach((_, p) => { if (drawn[p] === undefined) drawn[p] = pile.pop()!; }); // anyone not in order
  const hands = g.hands.map((h, p) => [...h, drawn[p]].sort((a, b) => a - b));
  return { ...g, pile, hands, round: g.round + 1 };
}

/** Cards left in the pile that can still be drawn (full rounds for everyone); 0 = no more drawing. */
export const drawable = (g: Game) => g.pile.length - (g.pile.length % g.hands.length);

export const isOver = (g: Game) => g.over;

export const score = (g: Game, player: number) => skullsOf(g.taken[player]);

// ---------- simple bot ----------
/** Cost of a card if it were placed right now (ignores what others play). */
function cardCost(rows: number[][], card: number) {
  const r = rowFor(rows, card);
  if (r === -1) return Math.min(...rows.map(rowSkulls)) + 0.5;
  if (rows[r].length >= ROW_LENGTH) return rowSkulls(rows[r]);
  return 0;
}

export function botPickCard(g: Game, player: number, rand = Math.random): number {
  const hand = g.hands[player];
  const scored = hand.map(card => {
    const r = rowFor(g.rows, card);
    const gap = r === -1 ? 999 : card - g.rows[r][g.rows[r].length - 1];
    // Prefer safe cards; among safe ones, a small gap is less likely to be overtaken.
    return { card, cost: cardCost(g.rows, card) + gap / 200 + rand() * 0.3 };
  });
  scored.sort((a, b) => a.cost - b.cost);
  return scored[0].card;
}

/** A too-low card: take the row with the fewest skulls. */
export function botPickRow(g: Game): number {
  let best = 0;
  g.rows.forEach((r, i) => { if (rowSkulls(r) < rowSkulls(g.rows[best])) best = i; });
  return best;
}

export { skullsFor };

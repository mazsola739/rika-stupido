// Stupido rules (see the rules page).
export const DECK_SIZE = 120;  // cards 1..120
export const ROWS = 5;         // five rows on the table
export const ROW_LENGTH = 5;   // a row holds at most 5 cards; the 6th takes the row
export const HAND_SIZE = 10;
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 9;   // the original table: 4 left, 4 right, you at the bottom

/** Skulls are set by the last digit: 0→0, 1/6→1, 2/7→2, 3/8→3, 4/9→4, 5→5. */
export function skullsFor(n: number): number {
  const d = n % 10;
  if (d === 0) return 0;
  return d <= 5 ? d : d - 5;
}

export const skullsOf = (cards: number[]) => cards.reduce((s, c) => s + skullsFor(c), 0);

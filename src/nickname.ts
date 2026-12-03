import { takenNames } from './rooms';

// Nickname rules, shared by the login page and the settings page.
// The "taken" check is a mock until there is a server: the names of the mock players count as taken.

export const NICK_MIN = 3;
export const NICK_MAX = 16;

export type NickProblem = 'short' | 'long' | 'chars' | 'noLetter' | 'reserved' | 'taken';

const ALLOWED = /^[\p{L}\p{N}._-]$/u;
const RESERVED = ['rendszer', 'admin', 'moderator', 'robot', 'robotkez', 'stupido', 'rika'];

/** Case- and accent-insensitive form, so "kata" and "Káta" count as the same name. */
export const nickKey = (name: string) =>
  name.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The characters that are not allowed, each once (a space shows as "szóköz"). */
export function invalidChars(name: string): string[] {
  return [...new Set([...name.normalize('NFC').trim()].filter(c => !ALLOWED.test(c)))];
}

/** First problem with the name, checked in this order; null when it is fine. */
export function nickProblem(name: string, current?: string | null): NickProblem | null {
  const n = name.normalize('NFC').trim(); // pasted text may come decomposed (NFD)
  if ([...n].length < NICK_MIN) return 'short';
  if ([...n].length > NICK_MAX) return 'long';
  if (invalidChars(n).length) return 'chars';
  if (!/\p{L}/u.test(n)) return 'noLetter';
  const key = nickKey(n);
  if (current && key === nickKey(current)) return null; // your own name is always fine
  if (RESERVED.includes(key)) return 'reserved';
  if (takenNames().some(t => nickKey(t) === key)) return 'taken';
  return null;
}

/** Hungarian message for a problem (shown under the field). */
export function nickMessage(problem: NickProblem, name = ''): string {
  switch (problem) {
    case 'short': return `Legalább ${NICK_MIN} karakter kell.`;
    case 'long': return `Legfeljebb ${NICK_MAX} karakter lehet.`;
    case 'chars': {
      const bad = invalidChars(name).map(c => (c === ' ' ? 'szóköz' : `„${c}”`)).join(', ');
      return `Nem használható: ${bad}. Betű, szám, pont, kötőjel és aláhúzás lehet benne.`;
    }
    case 'noLetter': return 'Legyen benne legalább egy betű.';
    case 'reserved': return 'Ezt a nevet nem választhatod.';
    case 'taken': return 'Ez a becenév már foglalt.';
  }
}

/** Mock server round trip: resolves after a short delay with the problem (or null). */
export function checkNickname(name: string, current?: string | null): Promise<NickProblem | null> {
  return new Promise(resolve => window.setTimeout(() => resolve(nickProblem(name, current)), 350));
}

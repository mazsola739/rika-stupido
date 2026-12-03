// Matches you cannot sit back into: the ones you left (a robot hand plays for you) and the ones
// that are over (a finished match never starts again). Small sets of room ids in localStorage
// until there is a server.

const LEFT_KEY = 'stupido.leftRooms';
const DONE_KEY = 'stupido.doneRooms';
const MAX = 100; // keep only the most recent ones

function read(key: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(key, JSON.stringify(ids.slice(-MAX)));
    else localStorage.removeItem(key);
  } catch { /* ignore */ }
}

const add = (key: string, roomId: string) => write(key, [...read(key).filter(id => id !== roomId), roomId]);

/** Whether you have left this match (then you cannot come back). */
export const hasLeft = (roomId: string) => read(LEFT_KEY).includes(roomId);

/** Whether this match has already been played to the end. */
export const hasFinished = (roomId: string) => read(DONE_KEY).includes(roomId);

export type RoomEnd = 'left' | 'finished';

/** Why this room cannot be (re)entered, or null if it can. */
export const roomEnd = (roomId: string): RoomEnd | null =>
  hasLeft(roomId) ? 'left' : hasFinished(roomId) ? 'finished' : null;

/** Leaving is final: remember the room. */
export const markLeft = (roomId: string) => add(LEFT_KEY, roomId);

/** The match is over: opening its link again must not deal the same cards again. */
export const markFinished = (roomId: string) => add(DONE_KEY, roomId);

/** Forget a room (tests / support only; the UI never offers this). */
export function forgetLeft(roomId: string) {
  write(LEFT_KEY, read(LEFT_KEY).filter(id => id !== roomId));
  write(DONE_KEY, read(DONE_KEY).filter(id => id !== roomId));
}

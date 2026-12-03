import type { AvatarLook } from './avatarLook';

// Mock data until there is a server.
// Matchmaking is random: players cannot pick a room, and every room
// lives for exactly one match.

export type LeaderPeriod = 'all' | 'daily' | 'weekly';
export type LeaderRow = { name: string; avatar: number; points: number; wins: number; games: number };

const NAMES = ['Kata', 'Bence', 'Zoli', 'Nagyi', 'Peti', 'Réka', 'Dani', 'Eszter', 'Gergő', 'Lili', 'Misi', 'Anna'];

// Deterministic pseudo-random so the mock lists stay stable between renders.
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

// A longer list for the leaderboard, so it can fill the screen.
const BOARD_NAMES = [
  ...NAMES,
  'Ádám', 'Bálint', 'Csilla', 'Dóra', 'Emese', 'Ferenc', 'Gábor', 'Hanna', 'Ildikó', 'János',
  'Kinga', 'László', 'Márk', 'Noémi', 'Olivér', 'Panna', 'Rozi', 'Sára', 'Tamás', 'Vera',
  'Zsófi', 'Ábel', 'Benedek', 'Dorka', 'Erik', 'Flóra', 'Gréta', 'Hunor', 'Írisz', 'Jázmin',
  'Kristóf', 'Levente', 'Máté', 'Nóra', 'Orsi', 'Patrik', 'Regina', 'Szabolcs', 'Tímea', 'Viktor',
  'Zalán', 'Boglárka', 'Csongor', 'Dénes', 'Enikő', 'Fanni', 'Gyula', 'Helga', 'Imre', 'Judit',
  'Kornél', 'Luca', 'Marcell', 'Nándor', 'Petra', 'Richárd', 'Szilvi', 'Tibor', 'Vilma', 'Zsolt',
];

/** Mock: every name already used by someone (the nickname check treats these as taken). */
export const takenNames = (): string[] => [...new Set([...NAMES, ...BOARD_NAMES])];

function board(seed: number, scale: number): LeaderRow[] {
  const rnd = seeded(seed);
  return BOARD_NAMES.map((name, i) => {
    const games = Math.round(4 + rnd() * 40 * scale);
    const wins = Math.round(games * (0.2 + rnd() * 0.5));
    return { name, avatar: i, games, wins, points: wins * 25 + Math.round(rnd() * 60 * scale) };
  }).sort((a, b) => b.points - a.points);
}

export const mockLeaderboard: Record<LeaderPeriod, LeaderRow[]> = {
  all: board(7, 12),
  weekly: board(21, 2),
  daily: board(99, 0.4),
};

/** Mock board with the current player in it (deterministic per name), sorted by points. */
export function leaderboardFor(period: LeaderPeriod, me: string, avatar = 0): LeaderRow[] {
  const rows = mockLeaderboard[period];
  if (rows.some(r => r.name === me)) return rows;
  let h = 0;
  for (const c of me + period) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const max = rows[0]?.points ?? 1000;
  const points = Math.round(max * (0.15 + (h % 1000) / 1000 * 0.6));
  const games = 10 + (h % 90);
  const mine: LeaderRow = { name: me, avatar, points, games, wins: Math.round(games * 0.3) };
  return [...rows, mine].sort((a, b) => b.points - a.points);
}

// Room opens immediately at MAX_PLAYERS sign-ups; below MIN_PLAYERS the countdown restarts.
// If more than MAX_PLAYERS are waiting at once, several rooms open, split evenly (splitIntoRooms).
import { MAX_PLAYERS } from './game/rules';
export { MAX_PLAYERS, MIN_PLAYERS } from './game/rules';
export const QUEUE_SECONDS = 60; // room opens anyway after this, with fewer players

export type Player = { name: string; avatar: number; look?: AvatarLook; me?: boolean };

export function newMatchId() {
  return Math.random().toString(36).slice(2, 8);
}

export function randomOpponents(me: string, count = 3): Player[] {
  return NAMES.filter(n => n !== me)
    .sort(() => Math.random() - 0.5)
    .slice(0, count)
    .map(name => ({ name, avatar: NAMES.indexOf(name) }));
}

/** Mock players who "sign up" while you wait in the queue. */
/** Mock: everyone who might sign up (the regulars plus the leaderboard names), shuffled. */
export function mockQueuePool(me: string): Player[] {
  const names = [...new Set([...NAMES, ...BOARD_NAMES])].filter(n => n !== me);
  const all = takenNames();
  // stable face per name (its place in the full list), then shuffled
  return names.map(name => ({ name, avatar: all.indexOf(name) })).sort(() => Math.random() - 0.5);
}

/**
 * How many players go into each room when `n` players are waiting: as few rooms as possible
 * (at most MAX_PLAYERS each), with the players spread evenly. 14 -> [7, 7], 10 -> [5, 5],
 * 19 -> [7, 6, 6]. With n >= MAX_PLAYERS every room has at least MIN_PLAYERS.
 */
export function splitIntoRooms(n: number): number[] {
  if (n <= 0) return [];
  const rooms = Math.ceil(n / MAX_PLAYERS);
  const base = Math.floor(n / rooms);
  return Array.from({ length: rooms }, (_, i) => base + (i < n % rooms ? 1 : 0));
}

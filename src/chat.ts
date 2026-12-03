import { useSyncExternalStore } from 'react';

// Client-side chat store (mock until there is a server). Messages live per channel:
// 'lobby' for the lobby, `room:<id>` for a match. Anything can post (the game posts system
// lines such as "Kata kilépett, robotkéz ül a helyére."); components subscribe with useChat.

export type ChatMessage = {
  id: number;
  channel: string;
  from: string;          // sender's nickname ('' for system lines)
  text: string;
  color?: string;        // sender's chat colour ('' / undefined = default)
  system?: boolean;      // grey line without a sender
  me?: boolean;          // sent by the current user
  at: number;            // Date.now()
};

const MAX_PER_CHANNEL = 200;
const store = new Map<string, ChatMessage[]>();
const listeners = new Set<() => void>();
let nextId = 1;

const EMPTY: ChatMessage[] = [];

export function postChat(channel: string, msg: Omit<ChatMessage, 'id' | 'at' | 'channel'>) {
  const list = store.get(channel) ?? [];
  const next = [...list, { ...msg, channel, id: nextId++, at: Date.now() }].slice(-MAX_PER_CHANNEL);
  store.set(channel, next);
  listeners.forEach(l => l());
}

export const postSystem = (channel: string, text: string) => postChat(channel, { from: '', text, system: true });

export function chatMessages(channel: string): ChatMessage[] {
  return store.get(channel) ?? EMPTY;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Messages of one channel, re-rendering when a new one arrives. */
export function useChat(channel: string): ChatMessage[] {
  return useSyncExternalStore(subscribe, () => chatMessages(channel));
}

// ---------------------------------------------------------------------------
// Mock life (until there is a server): seeded history in the lobby, mock players
// chatting now and then, and the odd reply when you write something.
// ---------------------------------------------------------------------------

type Seed = { from: string; text: string; color?: string; system?: boolean; minutesAgo: number };

/** Puts a few older messages into an empty channel (does nothing if it has messages). */
export function seedChat(channel: string, seeds: Seed[]) {
  if ((store.get(channel)?.length ?? 0) > 0) return;
  const now = Date.now();
  const list = seeds
    .map(s => ({ from: s.from, text: s.text, color: s.color, system: s.system, channel, id: 0, at: now - s.minutesAgo * 60_000 }))
    .sort((a, b) => a.at - b.at)
    .map(m => ({ ...m, id: nextId++ }));
  store.set(channel, list);
  listeners.forEach(l => l());
}

// who "sits" in a channel (the game can tell us; otherwise the panel passes a fallback)
const members = new Map<string, string[]>();

/** Optional: the mock players who may chat in this channel (e.g. the other players of a room). */
export function setChatMembers(channel: string, names: string[]) {
  members.set(channel, names);
}

const LOBBY_LINES = [
  'Sziasztok! Ki jön egy körre?',
  'Jó estét mindenkinek!',
  'Ma valahogy csak a koponyák jönnek hozzám 💀',
  'Én benne vagyok, csak előbb kávé ☕',
  'Mindjárt csatlakozom, csak megetetem a macskát.',
  'Tegnap két koponyával nyertem, ilyen se volt még.',
  'Az ötösre végződő lapoktól mindig kiráz a hideg.',
  'Na, még egy kör és megyek aludni.',
  'Ki vezet ma a napi listán?',
  'Csak nyugi, ez csak egy játék 🙂',
  'Jó játékot mindenkinek!',
  'Valaki tartozik nekem egy visszavágóval 😄',
  'Ma szerencsés napom van, érzem.',
  'Kis lapokkal kezdeni okos dolog?',
  'Szép napot, csapat!',
  'Megjöttem! Mi a helyzet?',
  'Az utolsó körben elvittem egy egész sort. Fáj.',
  'Ki ül le még? Mindjárt nyílik a szoba.',
];

const ROOM_LINES = [
  'Na, ki viszi el a sort? 😏',
  'Ez fájt 💀',
  'Jó lap volt!',
  'Remélem, nem én teszem le a hatodikat…',
  'Hú, ez szoros lesz.',
  'Szép húzás!',
  'Ezt nem gondoltam végig 😅',
  'Még van esélyem!',
  'Na tessék, megint koponyák.',
  'Gyerünk, gyerünk…',
  'Ki tartogatja a nagy lapokat?',
  'Ezt a sort senki se akarja 😄',
];

const HELLO = /(^|[^\p{L}])(szia|sziasztok|szius|hali|hell[oó]|csá|csao|üdv|jó (reggelt|napot|estét))/iu;
const HELLO_REPLIES = ['Szia, {me}! 👋', 'Hali, {me}!', 'Üdv, {me}!', 'Szia! Jó, hogy itt vagy, {me}.'];
const QUESTION_REPLIES = ['Jó kérdés 🤔', 'Szerintem igen!', 'Passz 😄', 'Majd meglátjuk!'];
const OTHER_REPLIES = ['Így van!', 'Haha, igen 😄', 'Benne vagyok!', 'Egyetértek.', '🙂'];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

// some mock players have their own chat colour (stable per name)
const MOCK_COLORS = ['#f2c26b', '#f5a77e', '#f29ab8', '#c3a8f5', '#8fc8f5', '#86d9b0', '#c9e37a'];
function mockColor(name: string): string | undefined {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3 === 0 ? MOCK_COLORS[h % MOCK_COLORS.length] : undefined;
}

type Life = { count: number; me: string | null; fallback: string[]; stop: () => void };
const lives = new Map<string, Life>();

function sendersFor(channel: string, life: Life): string[] {
  const names = members.get(channel) ?? life.fallback;
  return names.filter(n => n && n !== life.me);
}

function runLife(channel: string, life: Life): () => void {
  const lobby = channel === 'lobby';
  const [min, max] = lobby ? [10_000, 25_000] : [20_000, 40_000];
  const lines = lobby ? LOBBY_LINES : ROOM_LINES;
  const recent: string[] = [];
  const history = chatMessages(channel);
  let lastFrom = history[history.length - 1]?.from ?? '';
  let lastReplied = 0;
  let tick = 0;
  const timers = new Set<number>();

  const say = (from: string, text: string) => {
    lastFrom = from;
    postChat(channel, { from, text, color: mockColor(from) });
  };

  const chatter = () => {
    const senders = sendersFor(channel, life).filter(n => n !== lastFrom);
    if (senders.length === 0) return;
    const fresh = lines.filter(l => !recent.includes(l));
    const text = pick(fresh.length ? fresh : lines);
    recent.push(text);
    if (recent.length > Math.min(8, lines.length - 2)) recent.shift();
    say(pick(senders), text);
  };

  const schedule = () => {
    tick = window.setTimeout(() => { chatter(); schedule(); }, min + Math.random() * (max - min));
  };
  schedule();

  // now and then someone answers you
  const unsubscribe = subscribe(() => {
    const list = chatMessages(channel);
    const last = list[list.length - 1];
    if (!last?.me || last.id === lastReplied) return;
    lastReplied = last.id;
    const greet = HELLO.test(last.text);
    if (!greet && Math.random() > (lobby ? 0.45 : 0.3)) return;
    const pool = greet ? HELLO_REPLIES : last.text.includes('?') ? QUESTION_REPLIES : OTHER_REPLIES;
    const t = window.setTimeout(() => {
      timers.delete(t);
      const senders = sendersFor(channel, life);
      if (senders.length) say(pick(senders), pick(pool).replace('{me}', last.from));
    }, 1500 + Math.random() * 3000);
    timers.add(t);
  });

  return () => {
    window.clearTimeout(tick);
    timers.forEach(t => window.clearTimeout(t));
    unsubscribe();
  };
}

function seedLobby(me: string | null, names: string[]) {
  const n = names.filter(x => x !== me);
  if (n.length < 4) return;
  seedChat('lobby', [
    { from: '', text: 'Üdv a lobbiban! Légy kedves a többiekkel.', system: true, minutesAgo: 42 },
    { from: n[0], text: 'Jó estét mindenkinek!', color: mockColor(n[0]), minutesAgo: 14 },
    { from: n[1], text: 'Szia! Ki jön egy körre?', color: mockColor(n[1]), minutesAgo: 12 },
    { from: n[2], text: 'Én benne vagyok, csak előbb kávé ☕', color: mockColor(n[2]), minutesAgo: 11 },
    { from: n[3], text: 'Tegnap elvittem egy teljes sort, még mindig fáj 💀', color: mockColor(n[3]), minutesAgo: 6 },
    { from: n[1], text: 'Haha, az a legrosszabb.', color: mockColor(n[1]), minutesAgo: 5 },
  ]);
}

/**
 * Starts the mock chatter of a channel (ref-counted: several panels share one).
 * `fallback` = names who may chat when setChatMembers was not called for the channel.
 * Returns the stop function.
 */
export function startMockChat(channel: string, me: string | null, fallback: string[]): () => void {
  let life = lives.get(channel);
  if (life) {
    life.count++;
    life.me = me;
    life.fallback = fallback;
  } else {
    if (channel === 'lobby') seedLobby(me, fallback);
    const created: Life = { count: 1, me, fallback, stop: () => {} };
    created.stop = runLife(channel, created);
    lives.set(channel, created);
    life = created;
  }
  const own = life;
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    own.count--;
    if (own.count <= 0) {
      own.stop();
      lives.delete(channel);
    }
  };
}

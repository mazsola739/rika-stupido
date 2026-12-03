import { useCallback, useEffect, useRef, useState } from 'react';
import { lookFromIndex, type AvatarLook } from './avatarLook';
import { MAX_PLAYERS, MIN_PLAYERS, QUEUE_SECONDS, mockQueuePool, newMatchId, splitIntoRooms, takenNames, type Player } from './rooms';

// Matchmaking queue rules:
// - The queue is always running and always visible: other players keep signing up.
// - You can sign up (join) and withdraw (leave) any time before the room opens.
// - When MAX_PLAYERS have signed up, the room opens at once.
// - If more than MAX_PLAYERS are waiting at the same moment (a crowd signed up together),
//   several rooms open at once and the players are split evenly: 14 -> 7 + 7, 19 -> 7 + 6 + 6.
// - Otherwise it opens when the countdown (QUEUE_SECONDS) runs out, with whoever is there,
//   as long as there are at least MIN_PLAYERS; if not, the countdown starts again.
// - If the room opens without you, a fresh queue starts gathering.
//
// This is a client-side mock. The same interface (queue, secondsLeft, joined, join, leave, onOpen)
// can later be backed by the server.

export type QueueState = {
  joined: boolean;
  queue: Player[];       // in sign-up order
  secondsLeft: number;
  join: () => void;
  leave: () => void;
};

// A mock player keeps one face everywhere: the avatar index is their place in takenNames()
// (= leaderboard order, = randomOpponents), not their position in a freshly shuffled pool.
const faceOf = new Map(takenNames().map((name, i): [string, number] => [name, i]));

const sameLook = (a: AvatarLook, b: AvatarLook) =>
  a.color === b.color && a.eyes === b.eyes && a.mouth === b.mouth && a.hat === b.hat;

// Everyone who may sign up next, shuffled; never someone wearing your exact face
// (no second "you" at the table).
const signUpPool = (me: Player): Player[] =>
  mockQueuePool(me.name)
    .map(p => ({ ...p, avatar: faceOf.get(p.name) ?? p.avatar }))
    .filter(p => !me.look || !sameLook(lookFromIndex(p.avatar), me.look));

const initialQueue = (me: Player) => signUpPool(me).slice(0, 1 + Math.floor(Math.random() * 3));

export function useMatchQueue(me: Player, onOpen: (matchId: string, players: Player[]) => void): QueueState {
  const [queue, setQueue] = useState<Player[]>(() => initialQueue(me));
  const [secondsLeft, setSecondsLeft] = useState(() => QUEUE_SECONDS - Math.floor(Math.random() * 25));
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const meRef = useRef(me);
  meRef.current = me;

  const joined = queue.some(p => p.me);

  const join = useCallback(() => {
    setQueue(q => (q.some(p => p.me) ? q : [...q, { ...me, me: true }]));
  }, [me]);

  const leave = useCallback(() => setQueue(q => q.filter(p => !p.me)), []);

  // countdown runs while anyone is waiting
  const waiting = queue.length > 0;
  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [waiting]);

  // mock: other players sign up at random intervals, all the time; now and then a whole
  // group arrives together (so a crowd can open several rooms at once)
  useEffect(() => {
    let timeout: number;
    const schedule = () => {
      timeout = window.setTimeout(() => {
        setQueue(q => {
          const group = Math.random() < 0.12 ? 4 + Math.floor(Math.random() * 10) : 1;
          const pool = signUpPool(meRef.current).filter(p => !q.some(x => x.name === p.name));
          return [...q, ...pool.slice(0, group)];
        });
        schedule();
      }, 2500 + Math.random() * 6000);
    };
    schedule();
    return () => window.clearTimeout(timeout);
  }, [me.name]);

  // open the room when full, or when time is up
  useEffect(() => {
    const full = queue.length >= MAX_PLAYERS;
    const timeUp = secondsLeft === 0;
    if (!full && !timeUp) return;
    if (!full && queue.length < MIN_PLAYERS) {
      setSecondsLeft(QUEUE_SECONDS); // not enough players yet: start again
      return;
    }
    // everyone waiting goes into a room: as few rooms as possible, split evenly, in sign-up order
    let from = 0;
    const rooms = splitIntoRooms(queue.length).map(size => queue.slice(from, (from += size)));
    setQueue([]);                     // a fresh queue starts gathering
    setSecondsLeft(QUEUE_SECONDS);
    const mine = rooms.find(r => r.some(p => p.me));
    if (mine) onOpenRef.current(newMatchId(), mine);
  }, [queue, secondsLeft]);

  return { joined, queue, secondsLeft, join, leave };
}

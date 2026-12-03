import { useCallback, useEffect, useState } from 'react';
import {
  botPickCard, botPickRow, deal, drawable, endRound, needsRowChoice, pendingOrder, place, play, rowSkulls, unplay, type Game,
} from './engine';

// Drives one Stupido match on the client: you are player 0, everyone else is a bot.
// Phases: choose -> reveal -> resolve (one card at a time, lowest first; may pause in
// chooseRow when your card is lower than every row end) -> next round ... -> over.

export type Phase = 'choose' | 'reveal' | 'resolve' | 'chooseRow' | 'over';

const ME = 0;
const STEP_MS = 750;

export function useStupido(names: string[], seed: string) {
  const [game, setGame] = useState<Game>(() => deal(names.length, seed));
  const [phase, setPhase] = useState<Phase>('choose');
  const [current, setCurrent] = useState<number | null>(null); // player whose card is being placed
  const [flashRow, setFlashRow] = useState<number | null>(null);
  const [log, setLog] = useState('1. kör: válassz egy lapot a kezedből!');
  // this round's acting order (player indexes, smallest card first), fixed at reveal
  const [order, setOrder] = useState<number[]>([]);

  // bots put down their card at random moments
  useEffect(() => {
    if (phase !== 'choose') return;
    const timers = names.map((_, i) =>
      i === ME ? 0 : window.setTimeout(() => {
        setGame(g => (g.played[i] !== null || !g.hands[i].length ? g : play(g, i, botPickCard(g, i))));
      }, 500 + Math.random() * 3500),
    );
    return () => timers.forEach(clearTimeout);
  }, [phase, game.round, names]);

  // everyone has played -> reveal, then resolve
  useEffect(() => {
    if (phase === 'choose' && game.played.every(p => p !== null)) {
      setOrder(pendingOrder(game));
      setPhase('reveal');
      setLog('Felfordítás! A lapok növekvő sorrendben kerülnek le.');
    }
    if (phase === 'reveal') {
      const t = window.setTimeout(() => setPhase('resolve'), 1300);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game.played]);

  // place cards one by one, lowest first
  useEffect(() => {
    if (phase !== 'resolve') return;
    const t = window.setTimeout(() => {
      const pending = pendingOrder(game);

      if (!pending.length) {
        const next = endRound(game, order); // draw in this round's placing order
        setCurrent(null);
        setFlashRow(null);
        setGame(next);
        if (next.over) {
          setPhase('over');
          setLog('Elfogytak a lapok: vége a játéknak!');
        } else {
          setPhase('choose');
          setOrder([]);
          const left = next.hands[ME].length;
          const note = drawable(next) ? ''
            : left === 1 ? ' (Ez az utolsó kör!)'
            : ` (Már nincs húzás: még ${left} lapot játszunk ki.)`;
          setLog(`${next.round}. kör: válassz egy lapot!${note}`);
        }
        return;
      }

      if (current === null) { setCurrent(pending[0]); return; } // highlight first

      const p = current;
      let row: number | undefined;
      if (needsRowChoice(game, p)) {
        if (p === ME) {
          setPhase('chooseRow');
          setLog(`${names[ME]}, válassz sort! A lapod minden sor végénél kisebb, azt a sort viszed el.`);
          return;
        }
        row = botPickRow(game);
      }
      const card = game.played[p]!;
      const res = place(game, p, row);
      setGame(res.game);
      setFlashRow(res.row);
      setCurrent(null);
      setLog(res.took
        ? `${names[p]} elvitte a(z) ${res.row + 1}. sort: ${-rowSkulls(res.took)} pont. A(z) ${card} új sort kezd.`
        : `${names[p]}: ${card} → ${res.row + 1}. sor`);
    }, current === null ? STEP_MS / 2 : STEP_MS);
    return () => clearTimeout(t);
  }, [phase, game, current, names, order]);

  const playCard = useCallback((card: number) => {
    if (phase !== 'choose') return;
    setGame(g => (g.played[ME] !== null ? g : play(g, ME, card)));
    setLog('Várakozás a többiekre…');
  }, [phase]);

  // while the others are still choosing, you can take your card back and pick another
  const takeBack = useCallback(() => {
    if (phase !== 'choose') return;
    setGame(g => unplay(g, ME));
    setLog('Visszavetted a lapod. Válassz újra!');
  }, [phase]);

  const chooseRow = useCallback((row: number) => {
    if (phase !== 'chooseRow') return;
    const card = game.played[ME]!;
    const res = place(game, ME, row);
    setGame(res.game);
    setFlashRow(row);
    setCurrent(null);
    setLog(`Elvitted a(z) ${row + 1}. sort: ${-rowSkulls(res.took ?? [])} pont. A(z) ${card} új sort kezd.`);
    setPhase('resolve');
  }, [phase, game]);

  return { game, phase, current, flashRow, log, order, playCard, takeBack, chooseRow, me: ME };
}

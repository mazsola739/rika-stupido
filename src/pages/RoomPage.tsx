import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject,
} from 'react';
import { Link, useBlocker, useLocation, useNavigate, useParams, type BlockerFunction } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { MAX_PLAYERS, randomOpponents, type Player } from '../rooms';
import { ROW_LENGTH } from '../game/rules';
import { drawable, rng, rowFor, rowSkulls, score } from '../game/engine';
import { useStupido } from '../game/useStupido';
import { lookFromIndex, type AvatarLook } from '../avatarLook';
import { postSystem, setChatMembers } from '../chat';
import { markFinished, markLeft, roomEnd, type RoomEnd } from '../leftRooms';
import Avatar from '../components/Avatar';
import RobotHand from '../components/RobotHand';
import SkullCard from '../components/SkullCard';
import ChatPanel from '../components/ChatPanel';
import '../styles/game.css';

// The table is designed at a fixed size (STAGE_W x STAGE_H, same as --stage-h in game.css)
// and scaled as a whole to fill the space. Its width stretches with the screen
// (STAGE_W_MIN..STAGE_W_MAX) so wide screens don't leave empty bands on the sides.
// Below MOBILE_W there is no scaling: the stacked phone layout (container query) takes over.
// MOBILE_W is where the scaled table drops to ~0.55 (still readable), so a 1024px screen with
// the chat open (724px left for the game) keeps the whole table on screen.
const STAGE_W_MIN = 1240;
const STAGE_W_MAX = 1760;
const STAGE_H = 960;
const STAGE_PAD = 28;      // breathing room around the scaled table
const MOBILE_W = 710;      // keep in sync with the @container query in game.css
const SEAT_ROWS = 12;      // seat rows of the table grid (game.css): 1-4 seats per side spread evenly
const TOAST_MS = 3500;
const IDLE_MS = 10000;     // reminder if you have not picked a card by then
const ANNOUNCE_MS = 4500;

// Mock departures: from round 2 on, every human opponent may leave at the start of a round;
// a robot hand takes the seat and plays on (game logic unchanged, the score stays).
const LEAVE_CHANCE = 0.02;
const MAX_LEAVERS = 2;

/** Returns 0 for "don't scale" (phone layout). */
function useFitScale(ref: RefObject<HTMLElement>) {
  const [fit, setFit] = useState({ scale: 0, width: STAGE_W_MIN });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width < MOBILE_W) { setFit({ scale: 0, width: STAGE_W_MIN }); return; }
      const scale = Math.min((width - STAGE_PAD) / STAGE_W_MIN, (height - STAGE_PAD) / STAGE_H, 1.6);
      setFit({ scale, width: Math.max(STAGE_W_MIN, Math.min(STAGE_W_MAX, (width - STAGE_PAD) / scale)) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return fit;
}

/** Everyone starts at 0; each skull taken is a minus point. */
const points = (skulls: number) => (skulls ? `−${skulls}` : '0');

/** Grid rows of seat r out of n on one side of the table: the seats spread evenly down the side. */
const seatRows = (r: number, n: number) => {
  const span = SEAT_ROWS / Math.max(1, n);
  return `${r * span + 1} / span ${span}`;
};

// ---------------------------------------------------------------- dialog

function Dialog({ labelledBy, describedBy, onClose, className = '', children }: {
  labelledBy: string; describedBy?: string; onClose: () => void; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const box = ref.current;
    const before = document.activeElement as HTMLElement | null;
    (box?.querySelector<HTMLElement>('[data-autofocus]') ?? box?.querySelector<HTMLElement>('button, a[href]'))?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !box) return;
      // keep Tab inside the dialog
      const items = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before?.isConnected) before.focus();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true"
        aria-labelledby={labelledBy} aria-describedby={describedBy}>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- seat

type TurnState = 'waiting' | 'acting' | 'done';

function Seat({ p, look, robot, skulls, ready, choosing, order, turn, mini, me, className = '', style }: {
  p: Player; look: AvatarLook; robot?: boolean; skulls: number;
  ready: boolean; choosing: boolean;    // choosing phase: ready = card is down
  order?: number; turn?: TurnState;     // acting order this round (1 = smallest card), after the reveal
  mini?: ReactNode; me?: boolean; className?: string; style?: CSSProperties;
}) {
  const cls = [
    'gseat', me && 'is-me', robot && 'is-robot', choosing && ready && 'is-ready',
    order !== undefined && `turn-${turn}`, className,
  ].filter(Boolean).join(' ');
  const name = robot ? 'Robotkéz' : p.name;

  let status: ReactNode = null;
  let statusLabel = '';
  if (order !== undefined) {
    status = `${order}.`;
    statusLabel = turn === 'acting' ? `${order}. a sorban, most lép` : `${order}. a sorban`;
  } else if (choosing && ready) {
    status = (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
        <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
    statusLabel = 'letette a lapját';
  } else if (choosing) {
    status = <span className="gseat-dots" aria-hidden><i /><i /><i /></span>;
    statusLabel = 'választ';
  }

  return (
    <div className={cls} style={style}>
      <span className="gseat-status" role="img" aria-label={statusLabel || undefined} aria-hidden={!statusLabel}>
        {status}
      </span>
      <span className={`gseat-score ${skulls ? 'is-minus' : ''}`} title="Pontok (koponyák)">
        <span className="g-skull" aria-hidden />
        <span className="sr-only">Pont: </span>{points(skulls)}
      </span>
      <span className="gseat-avatar">
        {robot ? <RobotHand size={80} title={`Robotkéz (${p.name} helyett)`} /> : <Avatar look={look} size={80} title={p.name} />}
        {mini !== undefined && <span className="gseat-mini">{mini}</span>}
      </span>
      <span className="gseat-name" title={robot ? `Robotkéz (${p.name} helyett)` : p.name}>
        {name}
        {me && <span className="gseat-note"> (te)</span>}
        {robot && <span className="gseat-note"> ({p.name} helyett)</span>}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- page

export default function RoomPage() {
  const { roomId = 'x' } = useParams();
  // Check again when the page comes back from the back/forward cache: leaving it counted.
  const [restored, setRestored] = useState(0);
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setRestored(n => n + 1); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ended = useMemo(() => roomEnd(roomId), [roomId, restored]);
  return ended ? <RoomClosed reason={ended} /> : <Match key={roomId} roomId={roomId} />;
}

/** Shown when you open a match you left (leaving is final) or one that is already over. */
function RoomClosed({ reason }: { reason: RoomEnd }) {
  const left = reason === 'left';
  return (
    <div className="room-left">
      <section className="card room-left-card" aria-labelledby="left-title">
        {left ? (
          <RobotHand size={112} className="room-left-art" title="Robotkéz a helyeden" />
        ) : (
          <span className="room-left-art room-done-art" aria-hidden>
            <SkullCard back /><SkullCard back /><SkullCard back />
          </span>
        )}
        <h1 id="left-title">{left ? 'Ebből a meccsből kiléptél' : 'Ez a meccs már véget ért'}</h1>
        <p className="muted">
          {left
            ? 'Aki kilép vagy újratölti az oldalt, nem ülhet vissza. A helyeden robotkéz játszik.'
            : 'Egy lejátszott meccs nem indul újra. Új meccshez a lobbiban csatlakozhatsz.'}
        </p>
        <Link to="/lobby" replace className="btn btn-primary btn-lg">Vissza a lobbiba</Link>
      </section>
    </div>
  );
}

const greeted = new Set<string>(); // rooms whose chat already got the "match started" line

function Match({ roomId }: { roomId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useSettings();
  const channel = `room:${roomId}`;

  const players = useMemo<Player[]>(() => {
    const fromQueue = (location.state as { players?: Player[] } | null)?.players;
    // Direct visit / reload: no server yet, so make up a full table.
    const list = fromQueue ?? [{ name: user!, avatar: 0, look: settings.avatar, me: true }, ...randomOpponents(user!, 8)];
    const mine = list.find(p => p.me || p.name === user);
    return (mine ? [mine, ...list.filter(p => p !== mine)] : list).slice(0, MAX_PLAYERS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, user]);

  const names = useMemo(() => players.map(p => p.name), [players]);
  const { game, phase, current, flashRow, log, order, playCard, takeBack, chooseRow, me } = useStupido(names, roomId);
  const [selected, setSelected] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { scale, width: stageWidth } = useFitScale(stageRef);
  // small scales: names and notices grow a little so they stay readable (game.css --boost)
  const boost = scale ? Math.min(1.3, Math.max(1, 0.7 / scale)) : 1;

  const running = phase !== 'over';
  const revealed = phase !== 'choose';
  const myTurnToPick = phase === 'choose' && game.played[me] === null;

  useEffect(() => {
    if (greeted.has(roomId)) return;
    greeted.add(roomId);
    postSystem(channel, `Elkezdődött a meccs, ${players.length} játékos ül az asztalnál. Jó játékot!`);
  }, [roomId, channel, players.length]);

  // ---- mock departures: a robot hand takes the seat
  const [robots, setRobots] = useState<number[]>([]);
  const [announce, setAnnounce] = useState<string | null>(null);
  const checkedRound = useRef(1);
  useEffect(() => {
    if (phase !== 'choose' || game.round <= checkedRound.current) return;
    checkedRound.current = game.round;
    const rand = rng(`${roomId}:leave:${game.round}`); // same room + round -> same outcome
    const leaving = players
      .map((_, i) => i)
      .filter(i => i !== me && !robots.includes(i) && rand() < LEAVE_CHANCE)
      .slice(0, MAX_LEAVERS - robots.length);
    if (!leaving.length) return;
    setRobots(r => [...r, ...leaving]);
    leaving.forEach(i => postSystem(channel, `${players[i].name} kilépett. Robotkéz ül a helyére.`));
    setAnnounce(leaving.length === 1
      ? `${players[leaving[0]].name} kilépett. Robotkéz ül a helyére.`
      : `${leaving.map(i => players[i].name).join(' és ')} kiléptek. Robotkezek ülnek a helyükre.`);
  }, [phase, game.round, roomId, players, robots, me, channel]);
  // who may chat in the room: the other players still at the table (not the robot hands)
  useEffect(() => {
    setChatMembers(channel, players.filter((_, i) => i !== me && !robots.includes(i)).map(p => p.name));
  }, [channel, players, robots, me]);
  useEffect(() => {
    if (!announce) return;
    const t = window.setTimeout(() => setAnnounce(null), ANNOUNCE_MS);
    return () => clearTimeout(t);
  }, [announce]);

  // ---- leaving for good (button, browser Back, closing the tab)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const leavingRef = useRef(false);
  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      running && !leavingRef.current && currentLocation.pathname !== nextLocation.pathname,
    [running],
  );
  const blocker = useBlocker(shouldBlock);
  const leaveOpen = confirmOpen || blocker.state === 'blocked';

  const stay = () => {
    setConfirmOpen(false);
    if (blocker.state === 'blocked') blocker.reset();
  };
  const leave = () => {
    leavingRef.current = true;
    markLeft(roomId);
    postSystem(channel, `${user} kilépett. Robotkéz ül a helyére.`);
    setConfirmOpen(false);
    if (blocker.state === 'blocked') blocker.proceed(); // go where Back was heading
    else navigate('/lobby', { replace: true });
  };

  // Reloading or closing the tab is leaving too, otherwise a reload would deal the same match
  // again from round 1. pagehide only comes once the browser's "leave?" prompt was accepted.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const gone = () => { if (!leavingRef.current) markLeft(roomId); };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', gone);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', gone);
    };
  }, [running, roomId]);

  // a finished match is never dealt again (its link shows "this match is over")
  useEffect(() => {
    if (phase === 'over') markFinished(roomId);
  }, [phase, roomId]);

  // ---- game over
  const [resultsOpen, setResultsOpen] = useState(true);
  const ranking = useMemo(() => {
    if (phase !== 'over') return [];
    const rows = players.map((p, i) => ({ p, i, s: score(game, i) })).sort((a, b) => a.s - b.s);
    return rows.map(r => ({ ...r, rank: rows.findIndex(x => x.s === r.s) + 1 })); // ties share a rank
  }, [phase, players, game]);
  const displayName = (i: number) => (robots.includes(i) ? 'Robotkéz' : players[i].name);
  const winners = ranking.filter(r => r.rank === 1);
  const resultTitle = !winners.length ? ''
    : winners.length > 1 ? (winners.some(w => w.i === me) ? 'Holtversenyben nyertél!' : 'Holtverseny az élen!')
    : winners[0].i === me ? 'Nyertél!' : `${displayName(winners[0].i)} nyert!`;
  const announcedEnd = useRef(false);
  useEffect(() => {
    if (phase !== 'over' || announcedEnd.current || !winners.length) return;
    announcedEnd.current = true;
    postSystem(channel, `Vége a meccsnek. ${winners.map(w => displayName(w.i)).join(', ')} nyert.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, winners.length]);
  const backToLobby = () => navigate('/lobby', { replace: true });

  // ---- the info toast: only when it is your move. It slides in when you have to pick a card
  // (hides after TOAST_MS), stays while you have to pick a row, and comes back with a reminder
  // if you have not moved for IDLE_MS.
  const [toastOn, setToastOn] = useState(false);
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    setNudge(false);
    if (!myTurnToPick) { setToastOn(false); return; }
    setToastOn(true);
    const hide = window.setTimeout(() => setToastOn(false), TOAST_MS);
    const remind = window.setTimeout(() => setNudge(true), IDLE_MS);
    return () => { clearTimeout(hide); clearTimeout(remind); };
  }, [myTurnToPick, game.round]);
  const urgent = phase === 'chooseRow' || nudge;
  const toastText = nudge ? 'Rád várunk! Válassz egy lapot a kezedből.' : log;
  const toastShown = urgent || toastOn;

  // ---- picking a card: click it, it lifts and the place where it would go lights up yellow.
  // Clicking that yellow place puts the card down; clicking the card again drops the choice.
  const onHandClick = (n: number) => {
    if (!myTurnToPick) return;
    setSelected(selected === n ? null : n);
  };
  const playSelected = () => {
    if (!myTurnToPick || selected === null) return;
    playCard(selected);
    setSelected(null);
  };
  useEffect(() => {
    if (selected === null) return;
    // Esc drops the choice, unless a dialog (or the chat drawer) is open and takes the Esc
    const dialogShown = () => [...document.querySelectorAll('[aria-modal="true"]')].some(d => {
      const cs = getComputedStyle(d);
      return cs.display !== 'none' && cs.visibility !== 'hidden';
    });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !dialogShown()) setSelected(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected]);

  // Where the selected card would go: the next free place of its row (the red 6th place when the
  // row is full). Lower than every row end: the red place of every row lights up (you take a row).
  const target = myTurnToPick && selected !== null ? (() => {
    const r = rowFor(game.rows, selected);
    return r === -1 ? { row: -1, slot: ROW_LENGTH } : { row: r, slot: Math.min(game.rows[r].length, ROW_LENGTH) };
  })() : null;

  const rimCard = (i: number) => {
    const card = game.played[i];
    if (card === null) return null;
    return revealed ? <SkullCard n={card} highlight={current === i} /> : <SkullCard back />;
  };

  const seatOf = (i: number, extra: { className?: string; style?: CSSProperties } = {}) => (
    <Seat
      key={names[i]}
      p={players[i]}
      look={i === me ? settings.avatar : players[i].look ?? lookFromIndex(players[i].avatar)}
      robot={robots.includes(i)}
      skulls={score(game, i)}
      choosing={phase === 'choose'}
      ready={game.played[i] !== null}
      order={order.includes(i) ? order.indexOf(i) + 1 : undefined}
      turn={game.played[i] === null ? 'done' : current === i ? 'acting' : 'waiting'}
      mini={i === me ? undefined : rimCard(i)}
      me={i === me}
      {...extra}
    />
  );

  // Opponents split evenly between the two sides (the left gets the odd one), each side spread
  // down the table; you sit at the bottom with your hand. Phones: one grid of tiles.
  const opp = players.map((_, i) => i).filter(i => i !== me);
  const half = Math.ceil(opp.length / 2);
  const leftSide = opp.slice(0, half);
  const rightSide = opp.slice(half);
  const phoneCols = opp.length <= 4 ? opp.length : Math.ceil(opp.length / 2);
  const hand = game.hands[me];

  const canDraw = drawable(game) > 0;
  const pileText = canDraw ? `${game.pile.length} lap a pakliban` : 'Nincs több húzás';
  const myCard = game.played[me];

  return (
    <div className="room">
      <ChatPanel channel={channel} />

      <div className={`room-main ${announce ? 'has-announce' : ''}`}>
        <header className="room-bar">
          <div className="room-bar-info">
            <span className="room-brand">Stupido</span>
            <span className="room-round">{running ? `${game.round}. kör` : 'Vége a meccsnek'}</span>
            {running && <span className="room-pile">{pileText}</span>}
            <span className="room-uc" title="Az oldal még épül: az ellenfelek és a csevegés egyelőre gépi.">Under construction</span>
          </div>
          <div className="room-bar-actions">
            {!running && !resultsOpen && (
              <button type="button" className="btn btn-sm room-btn" onClick={() => setResultsOpen(true)}>Eredmény</button>
            )}
            {running ? (
              <button type="button" className="btn btn-sm room-exit" onClick={() => setConfirmOpen(true)}>
                <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden>
                  <path d="M8 3.5H4.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1H8M12.5 6.5 16 10l-3.5 3.5M16 10H7.5"
                    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Kilépés
              </button>
            ) : (
              <button type="button" className="btn btn-sm btn-primary" onClick={backToLobby}>Vissza a lobbiba</button>
            )}
          </div>
        </header>

        <div className="stage" ref={stageRef}>
          <div className="gtable" style={scale ? {
            width: stageWidth,
            transform: `translate(-50%, -50%) scale(${scale})`,
            '--boost': boost.toFixed(3),
          } as CSSProperties : undefined}>
            <div className="table-wood" aria-hidden />

            {/* top edge of the table: the draw pile, or a short announcement */}
            <div className="table-top">
              <div className={`table-pile ${announce ? 'is-hidden' : ''}`} aria-hidden={!!announce}>
                {canDraw && (
                  <span className="pile-stack" aria-hidden>
                    <SkullCard back /><SkullCard back /><SkullCard back />
                  </span>
                )}
                <span className="pile-text">
                  <span className="pile-label">Húzópakli</span>
                  <span className="pile-count">{canDraw ? `${game.pile.length} lap` : 'Nincs több húzás'}</span>
                </span>
              </div>
              <div className={`game-announce ${announce ? 'is-shown' : ''}`} role="status">
                {announce && <><span className="announce-art" aria-hidden><RobotHand size={30} /></span><span>{announce}</span></>}
              </div>
            </div>

            <div className="seats-opp" style={{ '--cols': phoneCols } as CSSProperties}>
              <div className="seats-col seats-left">
                {leftSide.map((i, r) => seatOf(i, { style: { gridRow: seatRows(r, leftSide.length) } }))}
              </div>
              <div className="seats-col seats-right">
                {rightSide.map((i, r) => seatOf(i, { className: 'is-mirror', style: { gridRow: seatRows(r, rightSide.length) } }))}
              </div>
            </div>
            {leftSide.map((i, r) => (
              <div key={i} className="rim-slot rim-left" style={{ gridRow: seatRows(r, leftSide.length) }}>{rimCard(i)}</div>
            ))}
            {rightSide.map((i, r) => (
              <div key={i} className="rim-slot rim-right" style={{ gridRow: seatRows(r, rightSide.length) }}>{rimCard(i)}</div>
            ))}

            <div className={`felt ${phase === 'chooseRow' ? 'is-choosing' : ''}`} role="group" aria-label="Sorok">
              {game.rows.map((row, r) => {
                const cells = Array.from({ length: ROW_LENGTH + 1 }, (_, c) => {
                  const isTarget = !!target && (target.row === r || target.row === -1) && c === target.slot;
                  const danger = c === ROW_LENGTH;
                  const cls = ['felt-slot', danger && 'is-danger', danger && row.length >= ROW_LENGTH && 'is-hot', isTarget && 'is-target']
                    .filter(Boolean).join(' ');
                  return (
                    <div key={c} className={cls}
                      {...(isTarget ? {
                        role: 'button', tabIndex: 0, 'aria-label': `Lerakom ide a(z) ${selected}-es lapot`,
                        title: 'Kattints ide a lerakáshoz',
                        onClick: playSelected,
                        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playSelected(); }
                        },
                      } : {})}>
                      {row[c] !== undefined && <SkullCard n={row[c]} />}
                      {isTarget && <span className="target-ghost" aria-hidden>{selected}</span>}
                      {danger && !isTarget && (
                        phase === 'chooseRow'
                          ? <span className="row-skulls"><span className="g-skull" aria-hidden />{rowSkulls(row)}</span>
                          : <span className="g-skull danger-mark" aria-hidden />
                      )}
                    </div>
                  );
                });
                const cls = `felt-row ${flashRow === r ? 'is-flash' : ''}`;
                return phase === 'chooseRow' ? (
                  <button key={r} type="button" className={`${cls} is-pickable`} onClick={() => chooseRow(r)}
                    aria-label={`A(z) ${r + 1}. sort viszem el: ${rowSkulls(row)} koponya`}>
                    {cells}
                  </button>
                ) : (
                  <div key={r} className={cls}>{cells}</div>
                );
              })}
            </div>

            <div className="me-row">
              {/* your played card: while the others are still choosing, click it to take it back */}
              <div className="rim-slot rim-bottom">
                {myCard !== null ? (
                  <>
                    {phase === 'choose' && <span className="played-hint">Visszaveheted, amíg a többiek választanak</span>}
                    <SkullCard n={myCard} highlight={current === me}
                      onClick={phase === 'choose' ? takeBack : undefined}
                      title={phase === 'choose' ? 'Kattints, ha visszavennéd' : undefined} />
                  </>
                ) : (
                  <span className="played-empty" aria-hidden>{running ? 'A lapod helye' : ''}</span>
                )}
              </div>
              {seatOf(me)}
            </div>

            <div className={`game-toast ${urgent ? 'is-urgent' : ''} ${toastShown ? 'is-shown' : ''}`}
              role="status" aria-hidden={!toastShown}>
              <span className="game-toast-i" aria-hidden>i</span>
              <span className="game-toast-text">{toastText}</span>
            </div>

            <div className="hand" role="group" aria-label="A lapjaid" style={{ '--n': Math.max(1, hand.length) } as CSSProperties}>
              {hand.map(n => (
                <SkullCard key={n} n={n} selected={selected === n}
                  onClick={myTurnToPick ? () => onHandClick(n) : undefined}
                  title={myTurnToPick ? (selected === n ? 'Kattints a sárga helyre a lerakáshoz (vagy ide, ha mégsem)' : 'Kiválasztom') : undefined} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {leaveOpen && (
        <Dialog labelledBy="leave-title" describedBy="leave-desc" onClose={stay} className="leave-dialog">
          <h2 id="leave-title">Biztosan kilépsz?</h2>
          <p id="leave-desc" className="muted">
            Ha kilépsz, nem ülhetsz vissza ebbe a meccsbe. A helyedre robotkéz ül, és ő játszik tovább helyetted.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={stay} data-autofocus>Maradok</button>
            <button type="button" className="btn btn-danger" onClick={leave}>Kilépés</button>
          </div>
        </Dialog>
      )}

      {phase === 'over' && resultsOpen && (
        <Dialog labelledBy="go-title" describedBy="go-desc" onClose={() => setResultsOpen(false)} className="game-over">
          <p className="eyebrow">Vége a meccsnek</p>
          <h2 id="go-title">{resultTitle}</h2>
          <p id="go-desc" className="muted">Az nyer, akinek a legkevesebb koponyája van.</p>
          <ol className="go-list">
            {ranking.map(r => (
              <li key={r.p.name} className={`go-row ${r.rank === 1 ? 'is-winner' : ''} ${r.i === me ? 'is-me' : ''}`}>
                <span className="go-rank">{r.rank}.</span>
                {robots.includes(r.i)
                  ? <RobotHand size={36} title={`Robotkéz (${r.p.name} helyett)`} />
                  : <Avatar look={r.i === me ? settings.avatar : r.p.look ?? lookFromIndex(r.p.avatar)} size={36} title={r.p.name} />}
                <span className="go-name">
                  {displayName(r.i)}
                  {r.i === me && <span className="go-note"> (te)</span>}
                  {robots.includes(r.i) && <span className="go-note"> ({r.p.name} helyett)</span>}
                </span>
                <span className="go-taken">{game.taken[r.i].length} elvitt lap</span>
                <span className={`go-points ${r.s ? 'is-minus' : ''}`}>{points(r.s)}</span>
              </li>
            ))}
          </ol>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setResultsOpen(false)}>Asztal megtekintése</button>
            <button type="button" className="btn btn-primary" onClick={backToLobby} data-autofocus>Vissza a lobbiba</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

import { useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { MAX_PLAYERS, MIN_PLAYERS, QUEUE_SECONDS, leaderboardFor, type LeaderPeriod, type LeaderRow } from '../rooms';
import { useMatchQueue } from '../matchmaking';
import { lookFromIndex, type AvatarLook } from '../avatarLook';
import Avatar from '../components/Avatar';
import CardFan from '../components/CardFan';
import ChatPanel from '../components/ChatPanel';
import { PeriodTabs, RankBadge } from './LeaderboardPage';
import '../styles/lobby.css';

// The hub: chat on the left, joining a match in the middle, the daily / weekly / total
// results on the right (stacked below the game on medium screens; chat is a drawer on phones).

const TOP = 10;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const num = new Intl.NumberFormat('hu-HU');

function useWidth(ref: RefObject<HTMLElement>) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

/** Countdown ring: the arc is the time left until the room opens. */
function QueueRing({ secondsLeft }: { secondsLeft: number }) {
  const r = 29;
  const c = 2 * Math.PI * r;
  const left = Math.max(0, Math.min(1, secondsLeft / QUEUE_SECONDS));
  return (
    <svg className="queue-ring" viewBox="0 0 72 72" aria-hidden>
      <circle className="queue-ring-track" cx="36" cy="36" r={r} />
      <circle
        className={`queue-ring-fill${secondsLeft <= 10 ? ' is-soon' : ''}`}
        cx="36" cy="36" r={r}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - left)}
        transform="rotate(-90 36 36)"
      />
    </svg>
  );
}

function BoardRow({ row, rank, me, myLook }: { row: LeaderRow; rank: number; me: boolean; myLook: AvatarLook }) {
  return (
    <li className={`board-row${me ? ' is-me' : ''}`} aria-current={me ? 'true' : undefined}>
      <RankBadge n={rank} />
      <span className="board-avatar" aria-hidden><Avatar look={me ? myLook : lookFromIndex(row.avatar)} size={28} /></span>
      <span className="board-who">
        <span className="board-name">
          {row.name}
          {me && <span className="lb-you">te</span>}
        </span>
        <span className="board-sub">{row.wins} győzelem · {row.games} játék</span>
      </span>
      <span className="board-points">{num.format(row.points)}<small> pont</small></span>
    </li>
  );
}

export default function LobbyPage() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const name = user ?? '';

  // matchmaking: on open, go to the room with everyone who got in
  const me = useMemo(() => ({ name, avatar: 0, look: settings.avatar }), [name, settings.avatar]);
  const { joined, queue, secondsLeft, join, leave } = useMatchQueue(me, (matchId, players) =>
    navigate(`/room/${matchId}`, { state: { players } }),
  );

  // results board
  const [period, setPeriod] = useState<LeaderPeriod>('daily');
  const rows = useMemo(() => leaderboardFor(period, name), [period, name]);
  const myIndex = rows.findIndex(r => r.name === name);
  const ids = useId();
  const panelId = `${ids}board`;

  // card fan follows the width of the stage
  const stageRef = useRef<HTMLDivElement>(null);
  const stageW = useWidth(stageRef);
  const fanSize = Math.round(Math.max(44, Math.min(84, (stageW - 40) / 5.8)));

  return (
    <div className="lobby">
      <ChatPanel channel="lobby" className="lobby-chat" />

      <div className="lobby-main">
        <section className="card lobby-hero" aria-labelledby={`${ids}hero`}>
          <div className="hero-greet">
            <span className="hero-avatar"><Avatar look={settings.avatar} size={96} title={`${name} avatarja`} /></span>
            <div className="hero-hello">
              <p className="eyebrow">Játék</p>
              <h1 id={`${ids}hero`}>Szia, {name}!</h1>
              <div className="hero-settings">
                <Link to="/settings" className="btn btn-secondary btn-sm"><GearIcon /> Beállítások</Link>
                <span className="hero-hint">avatar, becenév, csetszín</span>
              </div>
            </div>
          </div>

          <div className="hero-stage" ref={stageRef}>
            {stageW > 0 && <CardFan front={55} count={7} size={fanSize} shuffle />}
          </div>

          <div className={`hero-queue${joined ? ' is-joined' : ''}`}>
            <div className="queue-timer" role="timer" aria-label={`A szoba ${fmt(secondsLeft)} múlva nyílik`}>
              <QueueRing secondsLeft={secondsLeft} />
              <span className="queue-time" aria-hidden>{fmt(secondsLeft)}</span>
            </div>
            <div className="queue-what">
              <span className="queue-label">Szoba nyílik</span>
              <span className="queue-sub">{joined ? 'Bent vagy a sorban' : 'Véletlenszerű asztal'}</span>
            </div>
            <div className="queue-count">
              <span className="queue-num" aria-hidden>
                {queue.length}<span className="queue-max"> / {MAX_PLAYERS}</span>
              </span>
              <span className="queue-label" aria-hidden>a sorban</span>
              <span className="sr-only">A sorban: {queue.length} / {MAX_PLAYERS} játékos</span>
            </div>
          </div>

          {joined ? (
            <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={leave}>Kilépés a sorból</button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={join}>Csatlakozás</button>
          )}
          <p className="hero-status" aria-live="polite">
            {joined
              ? 'Ha megnyílik a szoba, azonnal asztalhoz ülsz.'
              : `${MIN_PLAYERS}–${MAX_PLAYERS} játékos ül egy asztalhoz. Ha betelik, azonnal indul.`}
          </p>
        </section>

        <section className="card lobby-board" aria-labelledby={`${ids}board-title`}>
          <div className="board-head">
            <h2 id={`${ids}board-title`}>Eredmények</h2>
            <PeriodTabs value={period} onChange={setPeriod} idBase={`${ids}tab`} panelId={panelId} />
          </div>

          <div id={panelId} role="tabpanel" aria-labelledby={`${ids}tab-${period}`} className="board-panel">
            <ol className="board-list">
              {rows.slice(0, TOP).map((r, i) => (
                <BoardRow key={r.name} row={r} rank={i + 1} me={r.name === name} myLook={settings.avatar} />
              ))}
            </ol>
            {myIndex >= TOP && (
              <>
                <div className="board-gap" aria-hidden><span /><span /><span /></div>
                <ol className="board-list" start={myIndex + 1}>
                  <BoardRow row={rows[myIndex]} rank={myIndex + 1} me myLook={settings.avatar} />
                </ol>
              </>
            )}
          </div>

          <Link to={`/leaderboard?p=${period}`} className="board-more">
            Teljes ranglista
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
        </section>
      </div>
    </div>
  );
}

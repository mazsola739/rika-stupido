import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { leaderboardFor, type LeaderPeriod } from '../rooms';
import { lookFromIndex } from '../avatarLook';
import Avatar from '../components/Avatar';
import '../styles/leaderboard.css';

// Full leaderboard: Napi / Heti / Összes (?p=daily|weekly|all), your row highlighted and scrolled to.

const PERIODS: { key: LeaderPeriod; label: string; long: string }[] = [
  { key: 'daily', label: 'Napi', long: 'Napi' },
  { key: 'weekly', label: 'Heti', long: 'Heti' },
  { key: 'all', label: 'Összes', long: 'Összesített' },
];

const toPeriod = (p: string | null): LeaderPeriod => (p === 'weekly' || p === 'all' ? p : 'daily');
const num = new Intl.NumberFormat('hu-HU');

/** Napi / Heti / Összes as tabs (arrow keys move between them). */
export function PeriodTabs({ value, onChange, idBase, panelId }: {
  value: LeaderPeriod; onChange: (p: LeaderPeriod) => void; idBase: string; panelId: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = PERIODS.length;
    const j = e.key === 'ArrowRight' ? (i + 1) % n
      : e.key === 'ArrowLeft' ? (i + n - 1) % n
      : e.key === 'Home' ? 0
      : e.key === 'End' ? n - 1
      : -1;
    if (j < 0) return;
    e.preventDefault();
    onChange(PERIODS[j].key);
    refs.current[j]?.focus();
  };
  return (
    <div className="seg" role="tablist" aria-label="Időszak">
      {PERIODS.map((p, i) => (
        <button
          key={p.key}
          ref={el => { refs.current[i] = el; }}
          type="button"
          role="tab"
          id={`${idBase}-${p.key}`}
          aria-selected={value === p.key}
          aria-controls={panelId}
          tabIndex={value === p.key ? 0 : -1}
          onClick={() => onChange(p.key)}
          onKeyDown={e => onKey(e, i)}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** Place number; 1-3 get gold, silver and bronze medals. */
export function RankBadge({ n }: { n: number }) {
  return <span className={`rank${n <= 3 ? ` rank-${n}` : ''}`}>{n}</span>;
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [params, setParams] = useSearchParams();
  const period = toPeriod(params.get('p'));
  const setPeriod = (p: LeaderPeriod) => setParams({ p }, { replace: true });

  const rows = useMemo(() => leaderboardFor(period, user ?? ''), [period, user]);
  const myIndex = rows.findIndex(r => r.name === user);
  const mine = myIndex >= 0 ? rows[myIndex] : null;
  const meRef = useRef<HTMLTableRowElement>(null);
  const [flash, setFlash] = useState(0);
  const ids = useId();
  const panelId = `${ids}panel`;
  const label = PERIODS.find(p => p.key === period)!.long;

  // your row in view on open and when the period changes
  useEffect(() => { meRef.current?.scrollIntoView({ block: 'center' }); }, [period]);

  const jump = () => {
    const row = meRef.current;
    if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.focus({ preventScroll: true });
    setFlash(f => f + 1);
  };

  return (
    <div className="lbp">
      <Link to="/lobby" className="lbp-back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        Vissza a lobbiba
      </Link>

      <div className="lbp-head">
        <div>
          <p className="eyebrow">Eredmények</p>
          <h1>Ranglista</h1>
        </div>
        <PeriodTabs value={period} onChange={setPeriod} idBase={`${ids}tab`} panelId={panelId} />
      </div>

      {mine && (
        <button type="button" className="lbp-me" onClick={jump}>
          <span className="lbp-me-avatar" aria-hidden><Avatar look={settings.avatar} size={44} /></span>
          <span className="lbp-me-text">
            <span className="lbp-me-label">A helyezésed</span>
            <span className="lbp-me-rank"><strong>{myIndex + 1}.</strong> <span className="muted">/ {rows.length}</span></span>
          </span>
          <span className="lbp-me-points"><strong>{num.format(mine.points)}</strong> pont</span>
          <span className="lbp-me-go" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M19 12l-7 7-7-7" /></svg>
          </span>
        </button>
      )}

      <div className="card lbp-card" role="tabpanel" id={panelId} aria-labelledby={`${ids}tab-${period}`}>
        <table className="lbt">
          <caption className="sr-only">{label} ranglista</caption>
          <thead>
            <tr>
              <th scope="col" className="lbt-rank"><span className="sr-only">Helyezés</span>#</th>
              <th scope="col">Játékos</th>
              <th scope="col" className="lbt-num lbt-wide">Győzelem</th>
              <th scope="col" className="lbt-num lbt-wide">Játék</th>
              <th scope="col" className="lbt-num">Pont</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const me = r.name === user;
              return (
                <tr
                  key={r.name}
                  ref={me ? meRef : undefined}
                  className={me ? `is-me${flash ? ` flash-${flash % 2}` : ''}` : undefined}
                  tabIndex={me ? -1 : undefined}
                  aria-current={me ? 'true' : undefined}
                >
                  <td className="lbt-rank"><RankBadge n={i + 1} /></td>
                  <td>
                    <span className="lbt-player">
                      <span className="lbt-avatar" aria-hidden>
                        <Avatar look={me ? settings.avatar : lookFromIndex(r.avatar)} size={32} />
                      </span>
                      <span className="lbt-who">
                        <span className="lbt-name">
                          {r.name}
                          {me && <span className="lb-you">te</span>}
                        </span>
                        <span className="lbt-sub">{r.wins} győzelem · {r.games} játék</span>
                      </span>
                    </span>
                  </td>
                  <td className="lbt-num lbt-wide">{r.wins}</td>
                  <td className="lbt-num lbt-wide">{r.games}</td>
                  <td className="lbt-num lbt-points">{num.format(r.points)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import Avatar from './Avatar';
import skull from '../assets/skull.png';
import '../styles/shell.css';

// Espresso header bar: wordmark, main nav, and (logged in) your chip, Beállítások and Kijelentkezés (log out).
// On phones the nav and the buttons fold into a menu.

const NAV = [
  { to: '/lobby', label: 'Lobbi', auth: true },
  { to: '/rules', label: 'Szabályok', auth: false },
  { to: '/about', label: 'Rólunk', auth: false },
];

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

function GearIcon() {
  return (
    <svg {...svg}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
function LogoutIcon() {
  return (
    <svg {...svg}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}
function MenuIcon({ open }: { open: boolean }) {
  return open
    ? <svg {...svg}><path d="M6 6l12 12M18 6L6 18" /></svg>
    : <svg {...svg}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
}

/** Two stacked cards: the gold back behind, a parchment face with a skull in front. */
function Mark() {
  return (
    <span className="hdr-mark" aria-hidden>
      <span className="hdr-mark-back" />
      <span className="hdr-mark-front"><img src={skull} alt="" /></span>
    </span>
  );
}

export default function AppHeader() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const menuId = useId();
  const menuBtn = useRef<HTMLButtonElement>(null);
  const menuBox = useRef<HTMLDivElement>(null);

  // the menu closes on navigation, Esc and a click outside
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMenu(false); menuBtn.current?.focus(); }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuBox.current?.contains(t) && !menuBtn.current?.contains(t)) setMenu(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [menu]);

  const doLogout = () => {
    setMenu(false);
    logout();
    navigate('/login');
  };

  const items = NAV.filter(n => user || !n.auth);
  const onSettings = pathname === '/settings';

  return (
    <header className="hdr">
      <a href="#main" className="skip-link">Ugrás a tartalomra</a>
      <div className="uc-band" role="note">
        <span className="uc-label">Under construction</span>
        <span className="uc-text">Az oldal még épül: az ellenfelek, a csevegés és a ranglista egyelőre gépi.</span>
      </div>
      <div className="hdr-inner">
        <Link to="/lobby" className="hdr-brand" aria-label="Rika Stupido, lobbi">
          <Mark />
          <span className="hdr-brand-text" aria-hidden>
            <span className="hdr-brand-top">Rika</span>
            <span className="hdr-brand-main">Stupido</span>
          </span>
        </Link>

        <nav className="hdr-nav" aria-label="Fő navigáció">
          {items.map(n => (
            <NavLink key={n.to} to={n.to} className="hdr-link">{n.label}</NavLink>
          ))}
        </nav>

        <div className="hdr-actions">
          {user ? (
            <>
              <Link
                to="/settings"
                className={`hdr-chip ${onSettings ? 'is-active' : ''}`}
                title="Avatar, becenév, csetszín"
                aria-current={onSettings ? 'page' : undefined}
              >
                <span className="hdr-chip-avatar" aria-hidden><Avatar look={settings.avatar} size={30} /></span>
                <span className="hdr-chip-name">{user}</span>
              </Link>
              <NavLink to="/settings" className="hdr-btn hdr-wide" title="Beállítások">
                <GearIcon /><span className="hdr-btn-label">Beállítások</span>
              </NavLink>
              <button type="button" className="hdr-btn hdr-wide" onClick={doLogout} title="Kijelentkezés">
                <LogoutIcon /><span className="hdr-btn-label">Kijelentkezés</span>
              </button>
            </>
          ) : (
            pathname !== '/login' && <Link to="/login" className="btn btn-primary btn-sm hdr-login">Belépés</Link>
          )}
          <button
            ref={menuBtn}
            type="button"
            className="hdr-btn hdr-menu-btn"
            aria-expanded={menu}
            aria-controls={menuId}
            aria-label={menu ? 'Menü bezárása' : 'Menü'}
            onClick={() => setMenu(m => !m)}
          >
            <MenuIcon open={menu} />
          </button>
        </div>
      </div>

      <div id={menuId} ref={menuBox} className="hdr-menu" hidden={!menu}>
        <nav aria-label="Menü">
          {items.map(n => (
            <NavLink key={n.to} to={n.to} className="hdr-menu-link">{n.label}</NavLink>
          ))}
          {user && (
            <>
              <NavLink to="/settings" className="hdr-menu-link">
                <GearIcon /> Beállítások
              </NavLink>
              <button type="button" className="hdr-menu-link" onClick={doLogout}>
                <LogoutIcon /> Kijelentkezés
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

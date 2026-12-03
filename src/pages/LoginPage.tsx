import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { defaultSettings, useSettings } from '../settings';
import Avatar from '../components/Avatar';
import { AVATAR_COLORS, randomLook, type AvatarLook } from '../avatarLook';
import { checkNickname, nickProblem, type NickProblem } from '../nickname';
import { DiceIcon, NickField, useNickCheck, type NickStatus } from '../components/NickField';
import '../styles/login.css';

// Placeholder login: a nickname only (real auth comes with the backend).
// A random avatar waits on the felt; "Másik" rolls a new one, and it is kept on login.
export default function LoginPage() {
  const { user, login } = useAuth();
  const { settings, save } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/lobby';

  // returning players keep their saved look; newcomers get a random one
  const [look, setLook] = useState<AvatarLook>(() => (settings === defaultSettings ? randomLook() : settings.avatar));
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<{ name: string; problem: NickProblem } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const live = useNickCheck(name, null);
  const trimmed = name.trim();
  const status: NickStatus = refused && refused.name === trimmed ? { state: 'invalid', problem: refused.problem } : live;

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setTouched(true);
    if (nickProblem(trimmed)) { inputRef.current?.focus(); return; }
    setBusy(true);
    const problem = await checkNickname(trimmed); // the "server" has the last word
    if (!alive.current) return;
    setBusy(false);
    if (problem) {
      setRefused({ name: trimmed, problem });
      inputRef.current?.focus();
      return;
    }
    save({ ...settings, avatar: look });
    login(trimmed);
    navigate(from, { replace: true });
  };

  const glow = { '--glow': AVATAR_COLORS[look.color].hi } as CSSProperties;

  return (
    <div className="login-page">
      <div className="card login-card">
        <div className="login-hero" style={glow}>
          <div className="login-figure">
            <Avatar look={look} size={128} title="A te avatarod" />
          </div>
          <button type="button" className="login-dice" onClick={() => setLook(randomLook())} title="Másik avatar">
            <DiceIcon />Másik
          </button>
        </div>

        <div className="login-body">
          <h1>Ülj le az asztalhoz</h1>
          <p className="login-sub muted">Válassz becenevet, és már keverjük is a lapokat.</p>

          <form className="login-form" onSubmit={submit} noValidate aria-busy={busy}>
            <NickField
              id="login-nick"
              value={name}
              onChange={v => { setName(v); setTouched(true); }}
              status={status}
              showErrors={touched}
              help="3–16 karakter: betűk, számok és . _ -"
              inputRef={inputRef}
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-lg btn-block login-submit" disabled={busy}>
              {busy ? <><span className="login-spin" aria-hidden />Ellenőrzés…</> : 'Belépés'}
            </button>
          </form>

          <p className="login-note">Az avatart és a csetszínt később a Beállításokban is módosíthatod.</p>
        </div>
      </div>

      <nav className="login-links" aria-label="Tudnivalók">
        <Link to="/rules">Szabályok</Link>
        <span aria-hidden>·</span>
        <Link to="/about">Rólunk</Link>
      </nav>
    </div>
  );
}

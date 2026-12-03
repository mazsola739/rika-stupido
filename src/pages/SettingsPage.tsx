import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import Avatar from '../components/Avatar';
import { AVATAR_COLORS, CHAT_COLORS, PART_NAMES, randomLook, stepPart, type AvatarLook } from '../avatarLook';
import { DiceIcon, NickField, useNickCheck } from '../components/NickField';
import '../styles/settings.css';

// Beállítások: exactly three things — avatar, nickname, chat colour.
// Left: a live preview on a soft spotlight. Right: the editor with a sticky save bar.
// The nickname field and its check live in components/NickField (shared with the login page).

// `ring` is a dropped part (always 0), so it gets no tab
type PartKey = Exclude<keyof AvatarLook, 'ring'>;

const PART_TABS: { key: PartKey; label: string }[] = [
  { key: 'color', label: 'Szín' },
  { key: 'eyes', label: 'Szem' },
  { key: 'mouth', label: 'Száj' },
  { key: 'hat', label: 'Fejfedő' },
];
const partLabel = (p: PartKey) => PART_TABS.find(t => t.key === p)!.label;

const sameLook = (a: AvatarLook, b: AvatarLook) =>
  a.color === b.color && a.eyes === b.eyes && a.mouth === b.mouth && a.hat === b.hat;

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden>
      <path d={dir === 'left' ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} fill="none"
        stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden>
      <path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** Arrow keys for a radiogroup laid out as a grid (left/right wrap, up/down by row). */
function gridKey(e: KeyboardEvent<HTMLElement>, current: number, count: number, grid: boolean): number | null {
  const cols = grid ? getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length || 1 : 1;
  switch (e.key) {
    case 'ArrowRight': return (current + 1) % count;
    case 'ArrowLeft': return (current - 1 + count) % count;
    case 'ArrowDown': return grid ? (current + cols < count ? current + cols : current) : (current + 1) % count;
    case 'ArrowUp': return grid ? (current - cols >= 0 ? current - cols : current) : (current - 1 + count) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return null;
  }
}

/* ---------------------------------------------------------------- avatar editor */

function OptionGrid({ part, look, size, onPick }: { part: PartKey; look: AvatarLook; size: number; onPick: (i: number) => void }) {
  const names = PART_NAMES[part];
  const sel = look[part];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = gridKey(e, sel, names.length, true);
    if (next === null) return;
    e.preventDefault();
    onPick(next);
    refs.current[next]?.focus();
  };

  return (
    <div
      className={`set-tiles is-${part}`}
      role="radiogroup"
      aria-label={partLabel(part)}
      onKeyDown={onKeyDown}
      style={{ '--ts': `${size}px` } as CSSProperties}
    >
      {names.map((n, i) => (
        <button
          key={n}
          ref={el => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={i === sel}
          tabIndex={i === sel ? 0 : -1}
          className="set-tile"
          title={n}
          aria-label={n}
          onClick={() => onPick(i)}
        >
          {/* faces without headwear, except on the headwear tab */}
          <Avatar look={{ ...look, [part]: i, hat: part === 'hat' ? i : 0 }} size={size} title={n} />
          {i === sel && <span className="set-tile-check"><Check /></span>}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- page */

export default function SettingsPage() {
  const { user, login } = useAuth();
  const { settings, save } = useSettings();
  const phone = useMedia('(max-width: 759px)');

  const [look, setLook] = useState<AvatarLook>(settings.avatar);
  const [chatColor, setChatColor] = useState(settings.chatColor);
  const [name, setName] = useState(user ?? '');
  const [part, setPart] = useState<PartKey>('color');
  const [saved, setSaved] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const swatchRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const nick = useNickCheck(name, user);
  const trimmed = name.trim();
  const nameChanged = trimmed !== (user ?? '');
  const dirty = nameChanged || !sameLook(look, settings.avatar) || chatColor !== settings.chatColor;
  const nameOk = nick.state === 'same' || nick.state === 'free';
  const canSave = dirty && nameOk;

  const pickLook = (l: AvatarLook) => { setLook(l); setSaved(false); };
  const pickColor = (c: string) => { setChatColor(c); setSaved(false); };

  const onSave = () => {
    if (!canSave) return;
    save({ ...settings, avatar: look, chatColor });
    if (nameChanged) login(trimmed);
    setName(trimmed);
    setSaved(true);
  };
  const onCancel = () => {
    setLook(settings.avatar);
    setChatColor(settings.chatColor);
    setName(user ?? '');
    setSaved(false);
  };

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = PART_TABS.findIndex(t => t.key === part);
    const next = gridKey(e, cur, PART_TABS.length, false);
    if (next === null || e.key === 'ArrowUp' || e.key === 'ArrowDown') return;
    e.preventDefault();
    setPart(PART_TABS[next].key);
    tabRefs.current[next]?.focus();
  };

  const onSwatchKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = Math.max(0, CHAT_COLORS.findIndex(c => c.hex === chatColor));
    const next = gridKey(e, cur, CHAT_COLORS.length, false);
    if (next === null) return;
    e.preventDefault();
    pickColor(CHAT_COLORS[next].hex);
    swatchRefs.current[next]?.focus();
  };

  const shownName = trimmed || user || 'Névtelen';
  const optionName = PART_NAMES[part][look[part]];
  const colorName = CHAT_COLORS.find(c => c.hex === chatColor)?.name ?? 'Alap';
  const stageSize = phone ? 112 : 176;
  const glow = { '--glow': AVATAR_COLORS[look.color].hi, '--av': `${stageSize}px` } as CSSProperties;

  let status = { text: 'Nincs változás', cls: '' };
  if (dirty) {
    if (nick.state === 'invalid') status = { text: 'Javítsd a becenevet a mentéshez.', cls: 'is-error' };
    else if (nick.state === 'checking') status = { text: 'Becenév ellenőrzése…', cls: '' };
    else status = { text: 'Nem mentett változások', cls: 'is-dirty' };
  } else if (saved) status = { text: 'Elmentve ✓', cls: 'is-saved' };

  return (
    <div className="set-page">
      <header className="set-head">
        <Link to="/lobby" className="set-back"><Chevron dir="left" />Vissza a lobbiba</Link>
        <h1>Beállítások</h1>
        <p className="muted">Így látnak a többiek az asztalnál és a csevegésben.</p>
      </header>

      <div className="set-grid">
        {/* ---------- live preview ---------- */}
        <aside className="card set-preview" aria-label="Előnézet">
          <div className="set-stage" style={glow}>
            <button type="button" className="icon-btn set-arrow is-prev" onClick={() => pickLook(stepPart(look, part, -1))}
              aria-label={`Előző: ${partLabel(part).toLowerCase()}`} title="Előző">
              <Chevron dir="left" />
            </button>
            <div className="set-figure">
              <Avatar look={look} size={stageSize} title={`${shownName} avatarja`} />
            </div>
            <button type="button" className="icon-btn set-arrow is-next" onClick={() => pickLook(stepPart(look, part, 1))}
              aria-label={`Következő: ${partLabel(part).toLowerCase()}`} title="Következő">
              <Chevron dir="right" />
            </button>
          </div>
          <p className="set-name" title={shownName}>{shownName}</p>
          <p className="set-caption">{partLabel(part)}: <strong>{optionName}</strong></p>
          <button type="button" className="btn btn-secondary set-dice" onClick={() => pickLook(randomLook())}>
            <DiceIcon />Véletlen
          </button>
        </aside>

        {/* ---------- editor ---------- */}
        <div className="set-editor">
          <section className="card set-sec" aria-labelledby="set-avatar-h">
            <div className="set-sec-head">
              <h2 id="set-avatar-h">Avatar</h2>
              <p className="muted">Válassz részenként, vagy dobj egyet a kockával.</p>
            </div>

            <div className="seg set-tabs" role="tablist" aria-label="Avatar részei" onKeyDown={onTabKey}>
              {PART_TABS.map((t, i) => (
                <button
                  key={t.key}
                  ref={el => { tabRefs.current[i] = el; }}
                  type="button"
                  role="tab"
                  id={`set-tab-${t.key}`}
                  aria-selected={part === t.key}
                  aria-controls="set-part-panel"
                  tabIndex={part === t.key ? 0 : -1}
                  onClick={() => setPart(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div id="set-part-panel" role="tabpanel" aria-labelledby={`set-tab-${part}`} className="set-panel">
              <p className="set-picked">{partLabel(part)}: <strong>{optionName}</strong></p>
              <OptionGrid part={part} look={look} size={phone ? 46 : 56} onPick={i => pickLook({ ...look, [part]: i })} />
            </div>
          </section>

          <section className="card set-sec" aria-labelledby="set-nick-h">
            <div className="set-sec-head">
              <h2 id="set-nick-h">Becenév</h2>
            </div>
            <NickField
              id="set-nick"
              value={name}
              onChange={v => { setName(v); setSaved(false); }}
              status={nick}
              help="Ezen a néven látnak a többiek."
              hideLabel
            />
          </section>

          <section className="card set-sec" aria-labelledby="set-chat-h">
            <div className="set-sec-head">
              <h2 id="set-chat-h">Csetszín</h2>
              <p className="muted">Ilyen színnel jelennek meg az üzeneteid.</p>
            </div>
            <div className="set-chat">
              <div className="set-chat-msgs" aria-label="Csevegés előnézet">
                <div className="set-msg">
                  <span className="set-msg-from">Kata</span>
                  <span className="set-msg-text">Jó lapjárást mindenkinek! 🍀</span>
                </div>
                <div className="set-msg">
                  <span className="set-msg-from">{shownName}</span>
                  <span className="set-msg-text" style={chatColor ? { color: chatColor } : undefined}>Köszi, neked is! Ma én nyerek.</span>
                </div>
              </div>
              <div className="set-swatch-row">
                <span className="set-swatch-label" id="set-swatch-l">Szín: <strong>{colorName}</strong></span>
                <div className="set-swatches" role="radiogroup" aria-labelledby="set-swatch-l" onKeyDown={onSwatchKey}>
                  {CHAT_COLORS.map((c, i) => (
                    <button
                      key={c.name}
                      ref={el => { swatchRefs.current[i] = el; }}
                      type="button"
                      role="radio"
                      aria-checked={chatColor === c.hex}
                      tabIndex={chatColor === c.hex ? 0 : -1}
                      className="set-swatch"
                      style={{ '--sw': c.hex || 'var(--chat-ink)' } as CSSProperties}
                      title={c.name}
                      aria-label={c.name}
                      onClick={() => pickColor(c.hex)}
                    >
                      {chatColor === c.hex && <Check />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div className="set-savebar">
            <p className={`set-status ${status.cls}`} aria-live="polite">{status.text}</p>
            <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={!dirty}>Mégse</button>
            <button type="button" className="btn btn-primary" onClick={onSave} disabled={!canSave}>Mentés</button>
          </div>
        </div>
      </div>
    </div>
  );
}

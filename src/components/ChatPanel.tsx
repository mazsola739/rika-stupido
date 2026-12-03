import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type FormEvent, type KeyboardEvent,
} from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { postChat, startMockChat, useChat, type ChatMessage } from '../chat';
import { takenNames, type Player } from '../rooms';
import '../styles/chat.css';

// Chat column. Desktop: an espresso column (~320px) that can fold into a slim rail with an
// unread count. Phones (< 760px): a floating chat button that opens a bottom drawer.
// It sizes itself horizontally and fills the parent's height.

const OPEN_KEY = 'stupido.chatOpen';
const MAX_LEN = 200;
const PHONE_Q = '(max-width: 759.98px)';
const GROUP_MS = 3 * 60_000; // same sender within 3 minutes: no repeated name line

function useMedia(q: string) {
  const subscribe = useCallback((cb: () => void) => {
    const m = window.matchMedia(q);
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
  }, [q]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(q).matches);
}

function readOpen(): boolean {
  try { return localStorage.getItem(OPEN_KEY) !== '0'; } catch { return true; }
}

const timeFmt = new Intl.DateTimeFormat('hu-HU', { hour: '2-digit', minute: '2-digit' });
const lastId = (list: ChatMessage[]) => list[list.length - 1]?.id ?? 0;

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const ChatIcon = () => (
  <svg {...svg}><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" /></svg>
);
const SendIcon = () => <svg {...svg} width={18} height={18}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>;
const CollapseIcon = () => <svg {...svg}><path d="M15 18l-6-6 6-6" /></svg>;
const CloseIcon = () => <svg {...svg}><path d="M6 6l12 12M18 6L6 18" /></svg>;
const DownIcon = () => <svg {...svg} width={16} height={16}><path d="M12 5v14M19 12l-7 7-7-7" /></svg>;

function Message({ m, prev, myColor }: { m: ChatMessage; prev?: ChatMessage; myColor: string }) {
  const time = timeFmt.format(m.at);
  if (m.system) {
    return (
      <li className="chat-msg is-system">
        <span className="chat-msg-text">{m.text}</span>{' '}
        <time className="chat-msg-time" dateTime={new Date(m.at).toISOString()}>{time}</time>
      </li>
    );
  }
  const cont = !!prev && !prev.system && prev.from === m.from && !!prev.me === !!m.me && m.at - prev.at < GROUP_MS;
  const color = m.me ? myColor : m.color;
  return (
    <li className={`chat-msg${m.me ? ' is-me' : ''}${cont ? ' is-cont' : ''}`}>
      {!cont && (
        <div className="chat-msg-head">
          <span className="chat-msg-from">{m.from}</span>
          {m.me && <span className="chat-msg-you">te</span>}
          <time className="chat-msg-time" dateTime={new Date(m.at).toISOString()}>{time}</time>
        </div>
      )}
      <p className="chat-msg-text" style={color ? { color } : undefined}>
        {cont && <span className="sr-only">{m.from}{m.me ? ' (te)' : ''}: </span>}
        {m.text}
      </p>
    </li>
  );
}

export default function ChatPanel({ channel, collapsible = true, className }: { channel: string; collapsible?: boolean; className?: string }) {
  const { user } = useAuth();
  const { settings } = useSettings();
  const messages = useChat(channel);
  const phone = useMedia(PHONE_Q);
  const location = useLocation();

  const [openPref, setOpenPref] = useState(readOpen);
  const [drawer, setDrawer] = useState(false);
  const open = !collapsible || openPref;
  const visible = phone ? drawer : open;

  const [draft, setDraft] = useState('');
  const [seenId, setSeenId] = useState(() => lastId(messages));
  const [newBelow, setNewBelow] = useState(false);

  const ids = useId();
  const panelId = `${ids}panel`;
  const titleId = `${ids}title`;
  const inputId = `${ids}input`;
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const atBottom = useRef(true);
  const focusNext = useRef<'input' | 'rail' | 'panel' | 'fab' | null>(null);

  const where = channel === 'lobby' ? 'Lobbi' : channel.startsWith('room:') ? 'Asztal' : '';

  // mock players: everyone in the lobby; in a room the other players (from the router state)
  const roomPlayers = (location.state as { players?: Player[] } | null)?.players;
  const fallback = useMemo(
    () => (channel === 'lobby' ? takenNames().slice(0, 24) : (roomPlayers ?? []).filter(p => !p.me).map(p => p.name)),
    [channel, roomPlayers],
  );
  useEffect(() => startMockChat(channel, user, fallback), [channel, user, fallback]);

  // remember open / closed (desktop)
  useEffect(() => {
    if (!collapsible) return;
    try { localStorage.setItem(OPEN_KEY, openPref ? '1' : '0'); } catch { /* ignore */ }
  }, [openPref, collapsible]);

  // unread: what arrived while the messages were out of sight
  const newest = lastId(messages);
  useEffect(() => { if (visible) setSeenId(newest); }, [visible, newest]);
  const mountedAt = useRef(Date.now());
  const unread = visible ? 0 : messages.filter(m => m.id > seenId && !m.me && m.at >= mountedAt.current).length;
  const badge = unread > 99 ? '99+' : String(unread);

  // follow the newest message unless the reader scrolled up
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !visible) return;
    const last = messages[messages.length - 1];
    if (atBottom.current || last?.me) {
      el.scrollTop = el.scrollHeight;
      atBottom.current = true;
      setNewBelow(false);
    } else {
      setNewBelow(true);
    }
  }, [newest, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // when the panel (re)appears, start at the bottom
  useLayoutEffect(() => {
    if (!visible) return;
    atBottom.current = true;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [visible, phone]);

  // move focus after opening / closing
  useEffect(() => {
    const f = focusNext.current;
    focusNext.current = null;
    if (f === 'input') inputRef.current?.focus();
    else if (f === 'rail') railRef.current?.focus();
    else if (f === 'panel') panelRef.current?.focus();
    else if (f === 'fab') fabRef.current?.focus();
  }, [visible]);

  // phone drawer: lock the page behind it
  useEffect(() => {
    if (!(phone && drawer)) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [phone, drawer]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    atBottom.current = near;
    if (near) setNewBelow(false);
  };

  const jumpDown = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    atBottom.current = true;
    setNewBelow(false);
  };

  const expand = () => { focusNext.current = 'input'; setOpenPref(true); };
  const collapse = () => { focusNext.current = 'rail'; setOpenPref(false); };
  const openDrawer = () => { focusNext.current = 'panel'; setDrawer(true); };
  const closeDrawer = () => { focusNext.current = 'fab'; setDrawer(false); };

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim().slice(0, MAX_LEN);
    if (!text || !user) return;
    postChat(channel, { from: user, text, color: settings.chatColor || undefined, me: true });
    setDraft('');
    atBottom.current = true;
  };

  // drawer is a modal dialog: Esc closes it, Tab stays inside
  const onPanelKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!phone || !drawer) return;
    if (e.key === 'Escape') { e.stopPropagation(); closeDrawer(); return; }
    if (e.key !== 'Tab') return;
    const items = panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
    if (!items?.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const unreadLabel = unread ? `, ${unread} új üzenet` : '';
  const near = MAX_LEN - draft.length;

  const panel = (
    <div
      ref={panelRef}
      id={panelId}
      className={`chat-panel${phone ? ' is-drawer' : ''}${phone && drawer ? ' is-open' : ''}`}
      role={phone ? 'dialog' : undefined}
      aria-modal={phone ? true : undefined}
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onPanelKey}
    >
      <div className="chat-head">
        <span className="chat-head-icon"><ChatIcon /></span>
        <div className="chat-head-text">
          <h2 id={titleId} className="chat-title">Csevegés</h2>
          {where && <span className="chat-where">{where}</span>}
        </div>
        {phone ? (
          <button type="button" className="chat-head-btn" onClick={closeDrawer} aria-label="Csevegés bezárása" title="Bezárás">
            <CloseIcon />
          </button>
        ) : collapsible && (
          <button type="button" className="chat-head-btn" onClick={collapse} aria-expanded aria-controls={panelId}
            aria-label="Csevegés becsukása" title="Becsukás">
            <CollapseIcon />
          </button>
        )}
      </div>

      <div className="chat-body">
        <ol ref={listRef} className="chat-list" role="log" aria-label="Üzenetek" onScroll={onScroll}>
          {messages.length === 0 && <li className="chat-empty">Még csend van. Köszönj be!</li>}
          {messages.map((m, i) => (
            <Message key={m.id} m={m} prev={messages[i - 1]} myColor={settings.chatColor} />
          ))}
        </ol>
        {newBelow && (
          <button type="button" className="chat-jump" onClick={jumpDown}>
            <DownIcon /> Új üzenet
          </button>
        )}
      </div>

      <form className="chat-form" onSubmit={send}>
        <label htmlFor={inputId} className="sr-only">Üzenet</label>
        <input
          ref={inputRef}
          id={inputId}
          className="chat-input"
          value={draft}
          onChange={e => setDraft(e.target.value.slice(0, MAX_LEN))}
          maxLength={MAX_LEN}
          placeholder={user ? 'Írj valamit…' : 'Lépj be a csevegéshez'}
          disabled={!user}
          autoComplete="off"
          enterKeyHint="send"
          aria-describedby={near <= 40 ? `${ids}count` : undefined}
        />
        <button type="submit" className="icon-btn chat-send" aria-label="Küldés" title="Küldés (Enter)" disabled={!user}>
          <SendIcon />
        </button>
        {near <= 40 && (
          <span id={`${ids}count`} className={`chat-count${near === 0 ? ' is-full' : ''}`} aria-live="polite">
            {draft.length} / {MAX_LEN}
          </span>
        )}
      </form>
    </div>
  );

  const cls = ['chat', phone ? 'is-phone' : open ? 'is-open' : 'is-rail', className].filter(Boolean).join(' ');

  if (phone) {
    return (
      <aside className={cls} aria-label="Csevegés">
        <button
          ref={fabRef}
          type="button"
          className="chat-fab"
          onClick={openDrawer}
          aria-expanded={drawer}
          aria-controls={panelId}
          aria-label={`Csevegés megnyitása${unreadLabel}`}
          title="Csevegés"
        >
          <ChatIcon />
          {unread > 0 && <span className="chat-badge" aria-hidden>{badge}</span>}
        </button>
        {drawer && <div className="chat-backdrop" onClick={closeDrawer} aria-hidden />}
        {panel}
      </aside>
    );
  }

  return (
    <aside className={cls} aria-label="Csevegés">
      {open ? panel : (
        <button
          ref={railRef}
          type="button"
          className="chat-rail"
          onClick={expand}
          aria-expanded={false}
          aria-label={`Csevegés kinyitása${unreadLabel}`}
          title="Csevegés kinyitása"
        >
          <span className="chat-rail-icon">
            <ChatIcon />
            {unread > 0 && <span className="chat-badge" aria-hidden>{badge}</span>}
          </span>
          <span className="chat-rail-label" aria-hidden>Csevegés</span>
        </button>
      )}
    </aside>
  );
}

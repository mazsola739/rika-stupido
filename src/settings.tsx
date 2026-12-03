import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { normalizeLook, type AvatarLook } from './avatarLook';

// What you can set in Beállítások: your avatar and your chat text colour.
// (The nickname lives in auth.tsx.)
export type Settings = {
  avatar: AvatarLook;    // colour, eyes, mouth, headwear
  chatColor: string;     // your text colour in the chat ('' = default)
};

export const defaultSettings: Settings = {
  avatar: { color: 0, eyes: 0, mouth: 0, hat: 0 }, // a classic yellow smiley (login rolls a random one)
  chatColor: '',
};

const KEY = 'stupido.settings';

function read(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return {
        avatar: normalizeLook(saved.avatar),
        chatColor: typeof saved.chatColor === 'string' ? saved.chatColor : '',
      };
    }
  } catch { /* ignore */ }
  return defaultSettings;
}

type Ctx = { settings: Settings; save: (s: Settings) => void };
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(read);
  const save = useCallback((s: Settings) => {
    setSettings(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  }, []);
  const value = useMemo(() => ({ settings, save }), [settings, save]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

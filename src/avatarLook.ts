// A smiley avatar is put together from parts (the user's flat reference sheet):
// a single-colour head (15 colours, dark outline), eyes (31, incl. glasses), mouth (30) and
// headwear / hair / accessory (49, or none). Pictures: src/assets/avatar/*.webp.

export type AvatarLook = { color: number; eyes: number; mouth: number; hat: number };

// a lighter tint of a hex colour (for soft glows behind the avatar)
function tint(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * f));
  return `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}
const color = (name: string, hex: string) => ({ name, hex, hi: tint(hex, 0.55), mid: hex, low: hex });

/** Head colours (from the sheet). `hex` is the fill; `hi` a light tint for glows. */
export const AVATAR_COLORS = [
  color('Sárga', '#fdda0b'),
  color('Narancs', '#fd9202'),
  color('Piros', '#fc3220'),
  color('Rózsaszín', '#fd87ad'),
  color('Lila', '#b66fd2'),
  color('Világoskék', '#66c7fa'),
  color('Kék', '#1c83d2'),
  color('Türkiz', '#28b2b6'),
  color('Zöld', '#62be3d'),
  color('Világoszöld', '#bedd5a'),
  color('Barna', '#996239'),
  color('Bézs', '#fcd8ab'),
  color('Fehér', '#fefefe'),
  color('Szürke', '#a3a3a3'),
  color('Fekete', '#2b2b2b'),
] as const;

export const EYES = [
  'Kerek', 'Ovális', 'Mosolygó', 'Pillás', 'Hunyorgó', 'Alvó', 'Csukott', 'Unott',
  'Mérges', 'Szomorú', 'Oldalra néző', 'Pillás pötty', 'Csillogó', 'Szerelmes', 'Szédült', 'Kiütve',
  'Kerek szemüveg', 'Szögletes szemüveg', 'Napszemüveg', 'Pixel napszemüveg', 'Monokli', 'Védőszemüveg', 'Csillagos', 'Szívecskés',
  'Pénzes', 'Hipnotikus', 'Elégedett', 'Vidám', 'Kacsintós', 'Boldog', 'Huncut',
] as const;

export const MOUTHS = [
  'Mosoly', 'Nagy mosoly', 'Nyelves', 'Kis nyelv', 'Nagy nyelv', 'Nevetés',
  'Kacagás', 'Vigyor', 'Széles mosoly', 'Örömteli', 'Nyelvöltés', 'Vámpír',
  'Hullámos', 'Kis hullám', 'Egyenes', 'Hosszú egyenes', 'Ó', 'Ámuló',
  'Csók', 'Puszi', 'Fintor', 'Ijedt', 'Szomorú', 'Cikcakk',
  'Nyúlfog', 'Cicaszáj', 'Nyelvecske', 'Szendergő', 'Varrott', 'Huncut',
] as const;

/** Headwear, hair and accessories: 0 = none. */
export const HATS = [
  'Nincs',
  'Kócos barna', 'Tüskés szőke', 'Barna afro', 'Fekete afro', 'Bohócparóka', 'Kopasz', 'Taraj',
  'Vörös bubi', 'Hullámos szőke', 'Copfok', 'Lófarok', 'Fekete kócos', 'Konty', 'Fonott copf',
  'Baseballsapka', 'Bojtos sapka', 'Kötött sapka', 'Mikulássapka', 'Szalmakalap', 'Kalap', 'Cilinder',
  'Korona', 'Tiara', 'Babérkoszorú', 'Glória', 'Ördögszarv', 'Nyuszifül', 'Cicafül',
  'Egyszarvú', 'Méhecske csápok', 'Rénszarvas', 'Tehénfül', 'Macifül', 'Békaszem', 'Lila csápok',
  'Bolondsapka', 'Kalózkalap', 'Viking sisak', 'Lovagsisak', 'Űrhajós sisak', 'Búvármaszk', 'Fazék',
  'Ballagósapka', 'Rendőrsapka', 'Tűzoltósisak', 'Ápolósapka', 'Szakácssapka', 'Sombrero', 'Varázslósüveg',
] as const;

export const PARTS = {
  color: AVATAR_COLORS.length,
  eyes: EYES.length,
  mouth: MOUTHS.length,
  hat: HATS.length,
} as const;

/** Names of the options of each part, for pickers. */
export const PART_NAMES: Record<keyof AvatarLook, readonly string[]> = {
  color: AVATAR_COLORS.map(c => c.name),
  eyes: EYES,
  mouth: MOUTHS,
  hat: HATS,
};

const wrap = (n: number, len: number) => ((n % len) + len) % len;

/** Deterministic look for other (mock) players, from their avatar index. */
export function lookFromIndex(i: number): AvatarLook {
  return {
    color: wrap(i * 7 + 1, PARTS.color),
    eyes: wrap(i * 11 + 1, PARTS.eyes),
    mouth: wrap(i * 7 + 2, PARTS.mouth),
    hat: i % 4 === 1 ? 0 : wrap(i * 13 + 5, PARTS.hat),
  };
}

/** A random look (the dice button). */
export function randomLook(): AvatarLook {
  const r = (n: number) => Math.floor(Math.random() * n);
  return { color: r(PARTS.color), eyes: r(PARTS.eyes), mouth: r(PARTS.mouth), hat: r(PARTS.hat) };
}

/** Step one part forward/back. */
export function stepPart(look: AvatarLook, part: keyof AvatarLook, dir: 1 | -1): AvatarLook {
  return { ...look, [part]: wrap(look[part] + dir, PARTS[part]) };
}

// old saved hair (none, spiky, fringe, bun, cap) -> nearest new headwear
const OLD_HAIR = [0, 2, 8, 13, 15];

/** Accepts old saved values (a colour index, or the old 4-part look) and fills in missing parts. */
export function normalizeLook(v: unknown): AvatarLook {
  if (typeof v === 'number') return lookFromIndex(v);
  if (v && typeof v === 'object') {
    const o = v as Partial<AvatarLook> & { hair?: number };
    const base = lookFromIndex(0);
    const hat = o.hat ?? (typeof o.hair === 'number' ? OLD_HAIR[o.hair] ?? 0 : base.hat);
    return {
      color: wrap(o.color ?? base.color, PARTS.color),
      eyes: wrap(o.eyes ?? base.eyes, PARTS.eyes),
      mouth: wrap(o.mouth ?? base.mouth, PARTS.mouth),
      hat: wrap(hat, PARTS.hat),
    };
  }
  return lookFromIndex(0);
}

// Chat text colours: all readable (WCAG AA) on the dark chat column (--chat-bg / --chat-msg).
export const CHAT_COLORS = [
  { name: 'Alap', hex: '' },
  { name: 'Borostyán', hex: '#f2c26b' },
  { name: 'Barack', hex: '#f5a77e' },
  { name: 'Rózsa', hex: '#f29ab8' },
  { name: 'Levendula', hex: '#c3a8f5' },
  { name: 'Ég', hex: '#8fc8f5' },
  { name: 'Menta', hex: '#86d9b0' },
  { name: 'Lime', hex: '#c9e37a' },
] as const;

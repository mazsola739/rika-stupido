import '../styles/card.css';
import { skullsFor } from '../game/rules';

type Props = {
  n?: number;               // card number; omit with `back`
  back?: boolean;           // face-down card
  highlight?: boolean;      // orange card: the one currently being resolved
  selected?: boolean;       // lifted card in your hand
  onClick?: () => void;
  title?: string;
};

// Skulls sit on a fixed 3 + 2 grid; each count just shows some of the slots:
//   slots: top [L, M, R], bottom [L, R]
//   5: all · 4: top L+R, both bottom · 3: top row · 2: top L+R · 1: top M
const SLOTS: Record<number, [boolean[], boolean[]]> = {
  0: [[false, false, false], [false, false]],
  1: [[false, true, false], [false, false]],
  2: [[true, false, true], [false, false]],
  3: [[true, true, true], [false, false]],
  4: [[true, false, true], [true, true]],
  5: [[true, true, true], [true, true]],
};
const SLOT_CLASS = [['s-tl', 's-tm', 's-tr'], ['s-bl', 's-br']];

// Hungarian "-s" suffix by how the number is read: 3-as, 5-ös, 6-os, 20-as, 47-es, 120-as.
const UNIT_SUFFIX = ['', 'es', 'es', 'as', 'es', 'ös', 'os', 'es', 'as', 'es'];
const TENS_SUFFIX = ['as', 'es', 'as', 'as', 'es', 'es', 'as', 'es', 'as', 'es']; // 0 = "száz"
const suffix = (n: number) => UNIT_SUFFIX[n % 10] || TENS_SUFFIX[Math.floor(n / 10) % 10];

export default function SkullCard({ n, back, highlight, selected, onClick, title }: Props) {
  const isBack = back || n === undefined;
  const skulls = isBack ? 0 : skullsFor(n);
  const cls = [
    'scard',
    isBack ? 'scard-back' : `sk-${skulls}`,
    !isBack && n >= 100 && 'is-wide',
    highlight && 'is-highlight',
    selected && 'is-selected',
    onClick && 'is-clickable',
  ].filter(Boolean).join(' ');

  if (isBack) {
    return (
      <div className={cls} title={title} role="img" aria-label="Lefordított lap">
        <span className="back-art" aria-hidden>
          <span className="back-rika">Rika</span>
          <span className="back-emblem"><span className="skull" /></span>
          <span className="back-stupido">Stupido</span>
        </span>
      </div>
    );
  }

  const content = (
    <>
      <span className="scard-num" aria-hidden>{n}</span>
      {skulls > 0 && (
        <span className="scard-skulls" aria-hidden>
          {SLOTS[skulls].flatMap((row, r) =>
            row.map((on, i) => on && <span key={SLOT_CLASS[r][i]} className={`skull ${SLOT_CLASS[r][i]}`} />),
          )}
        </span>
      )}
    </>
  );
  const label = `${n}-${suffix(n)} lap, ${skulls ? `${skulls} koponya` : 'koponya nélkül'}`;

  return onClick ? (
    <button type="button" className={cls} onClick={onClick} title={title ?? label} aria-label={label} aria-pressed={selected}>
      {content}
    </button>
  ) : (
    <div className={cls} title={title ?? label} role="img" aria-label={label}>{content}</div>
  );
}

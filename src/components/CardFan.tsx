import { useEffect, useState } from 'react';
import SkullCard from './SkullCard';
import { DECK_SIZE } from '../game/rules';
import '../styles/card.css';

type Props = {
  front?: number;      // face card in the middle (static fan)
  size?: number;       // card width in px (shrinks to fit a narrow parent)
  count?: number;      // cards in the fan (odd looks best)
  shuffle?: boolean;   // play the slow shuffle routine (see STEPS)
};

// The shuffle routine, slow and varied:
// fan open with faces up -> cards turn face down -> close into a pile -> cut into two halves
// -> put back together -> open the fan -> show new cards -> ...
type Pose = 'open' | 'pile' | 'cut';
const STEPS: { pose: Pose; faceUp: boolean; ms: number }[] = [
  { pose: 'open', faceUp: true, ms: 4200 },
  { pose: 'open', faceUp: false, ms: 1400 },
  { pose: 'pile', faceUp: false, ms: 1300 },
  { pose: 'cut', faceUp: false, ms: 1500 },
  { pose: 'pile', faceUp: false, ms: 1100 },
  { pose: 'open', faceUp: false, ms: 1300 },
];

// `count` different random cards from the whole deck
const deal = (count: number) => {
  const picked = new Set<number>();
  while (picked.size < Math.min(count, DECK_SIZE)) picked.add(1 + Math.floor(Math.random() * DECK_SIZE));
  return [...picked];
};
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Pivot sits 3 card heights (4.5 widths) below the card tops. The outermost card sets the
// fan's footprint, in card widths (+ a little room for the shadow).
const PIVOT = 4.5;
function footprint(maxDeg: number) {
  const a = (maxDeg * Math.PI) / 180;
  const w = 2 * (0.5 * Math.cos(a) + PIVOT * Math.sin(a));
  const h = Math.max(1.5, PIVOT - 3 * Math.cos(a) + 0.5 * Math.sin(a));
  return { w: Math.max(1, w) + 0.12, h: h + 0.16 };
}

// Our own cards fanned out. Decorative.
export default function CardFan({ front = 55, size = 70, count = 3, shuffle = false }: Props) {
  const mid = (count - 1) / 2;
  const spread = count > 3 ? 9 : 13; // degrees between neighbouring cards
  const fan = footprint(mid * spread);

  const [step, setStep] = useState(0);
  const [faces, setFaces] = useState(() => deal(count));

  useEffect(() => {
    if (!shuffle || reducedMotion()) return;
    const t = window.setTimeout(() => {
      const next = (step + 1) % STEPS.length;
      if (next === 0) setFaces(deal(count)); // new cards show when the fan turns face up again
      setStep(next);
    }, STEPS[step].ms);
    return () => clearTimeout(t);
  }, [shuffle, step, count]);

  const { pose, faceUp } = shuffle ? STEPS[step] : { pose: 'open' as Pose, faceUp: true };

  return (
    <div
      className={['card-fan', shuffle && 'is-shuffling', count > 3 && 'is-dense'].filter(Boolean).join(' ')}
      style={{
        ['--fan-size' as string]: `${size}px`,
        ['--fan-w' as string]: fan.w.toFixed(3),
        ['--fan-h' as string]: fan.h.toFixed(3),
      }}
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => {
        const off = i - mid;
        const isMid = i === Math.round(mid);
        const leftHalf = i <= mid;
        const rotate =
          pose === 'open' ? off * spread
          : pose === 'cut' ? (leftHalf ? -7 : 7)
          : 0; // a neat pile: the pivot is far below the card, so even 1° would show as a gap
        const shift = pose === 'cut' ? (leftHalf ? -0.75 : 0.75) : 0; // in card widths
        const lift = pose === 'pile' ? -i * 0.6 : 0;                     // px: a thin stack edge
        return (
          <span
            key={i}
            style={{
              rotate: `${rotate}deg`,
              translate: `calc(var(--cw) * ${shift}) ${lift}px`,
              zIndex: i,
              transitionDelay: pose === 'open' ? `${Math.abs(off) * 40}ms` : '0ms',
            }}
          >
            {shuffle ? (
              <span className={`flip ${faceUp ? '' : 'is-down'}`} style={{ transitionDelay: `${i * 90}ms` }}>
                <SkullCard n={faces[i]} />
                <span className="flip-back"><SkullCard back /></span>
              </span>
            ) : isMid ? <SkullCard n={front} /> : <SkullCard back />}
          </span>
        );
      })}
    </div>
  );
}

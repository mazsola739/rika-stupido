import { AVATAR_COLORS, lookFromIndex, type AvatarLook } from '../avatarLook';
import { EYES_DX, EYES_Y, HAT_BOTTOM, HAT_DX, MOUTH_Y, SCALE, SIZES, partUrl } from './avatarParts';

// Flat single-colour smiley head (dark outline, like the user's reference sheet) with the part
// pictures on top: eyes, mouth, headwear. The face is a 100 x 100 box; headwear may stick out
// above it (overflow stays visible), so leave room above avatars.

type Props = { look?: AvatarLook; index?: number; size?: number; className?: string; title?: string };

const OUTLINE = '#1c1a19';
const DARK = new Set(['Fekete']); // features get a light halo on these heads

function Part({ kind, i, cx, cy, bottom }: { kind: 'eyes' | 'mouth' | 'hat'; i: number; cx: number; cy?: number; bottom?: number }) {
  const size = SIZES[kind][i - 1];
  if (!size) return null;
  const w = size[0] * SCALE[kind];
  const h = size[1] * SCALE[kind];
  const y = bottom !== undefined ? bottom - h : (cy ?? 50) - h / 2;
  return <image href={partUrl(kind, i)} x={cx - w / 2} y={y} width={w} height={h} preserveAspectRatio="none" />;
}

export default function Avatar({ look, index = 0, size = 48, className = '', title }: Props) {
  const l = look ?? lookFromIndex(index);
  const c = AVATAR_COLORS[l.color] ?? AVATAR_COLORS[0];
  const label = title ?? `${c.name} smiley`;

  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" width="100%" height="100%" overflow="visible" aria-hidden>
        <circle cx="50" cy="50" r="47.5" fill={c.hex} stroke={OUTLINE} strokeWidth="4" />
        <g className={DARK.has(c.name) ? 'avatar-parts is-dark' : 'avatar-parts'}>
          <Part kind="eyes" i={l.eyes + 1} cx={50 + (EYES_DX[l.eyes] ?? 0)} cy={EYES_Y} />
          <Part kind="mouth" i={l.mouth + 1} cx={50} cy={MOUTH_Y} />
        </g>
        {l.hat > 0 && <Part kind="hat" i={l.hat} cx={50 + (HAT_DX[l.hat - 1] ?? 0)} bottom={HAT_BOTTOM[l.hat - 1]} />}
      </svg>
    </span>
  );
}

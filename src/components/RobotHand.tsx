import { useId } from 'react';
import '../styles/game.css';

// A friendly robot hand rising from the bottom, holding three face-down cards.
// It takes over the seat of a player who left a match. Same footprint as <Avatar> (size x size).

type Props = { size?: number; className?: string; title?: string };

const EDGE = '#56606b'; // steel outline

export default function RobotHand({ size = 48, className = '', title = 'Robotkéz' }: Props) {
  const id = useId().replace(/:/g, '');
  const g = (name: string) => `url(#${id}${name})`;

  const card = (rot: number) => (
    <g key={rot} transform={`rotate(${rot} 50 78)`}>
      <rect x="38" y="13" width="24" height="37" rx="3" fill={g('frame')} stroke="#2a170c" strokeWidth=".8" />
      <rect x="40.2" y="15.2" width="19.6" height="32.6" rx="1.8" fill={g('panel')} stroke="#f4dcaa" strokeOpacity=".75" strokeWidth=".7" />
      <circle cx="50" cy="31.5" r="4.4" fill="#3a2113" stroke="#ddb06b" strokeWidth=".8" />
      <circle cx="50" cy="31.5" r="1.7" fill="#fbe9c8" />
    </g>
  );

  return (
    <span className={`robot-hand ${className}`} style={{ width: size, height: size }} role="img" aria-label={title}>
      <svg viewBox="0 0 100 100" width="100%" height="100%" overflow="visible" aria-hidden>
        <defs>
          <linearGradient id={`${id}frame`} x1="0" y1="0" x2=".4" y2="1">
            <stop offset="0" stopColor="#5b341b" />
            <stop offset="1" stopColor="#3a2113" />
          </linearGradient>
          <linearGradient id={`${id}panel`} x1="0" y1="0" x2=".35" y2="1">
            <stop offset="0" stopColor="#b8702f" />
            <stop offset=".5" stopColor="#9e5822" />
            <stop offset="1" stopColor="#6c3a19" />
          </linearGradient>
          <linearGradient id={`${id}body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3f5f8" />
            <stop offset=".55" stopColor="#c9d0d8" />
            <stop offset="1" stopColor="#8e98a3" />
          </linearGradient>
          <linearGradient id={`${id}knuckle`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbfcfd" />
            <stop offset=".6" stopColor="#d3d9df" />
            <stop offset="1" stopColor="#9aa4ae" />
          </linearGradient>
          <linearGradient id={`${id}tube`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7f8994" />
            <stop offset=".4" stopColor="#e3e8ed" />
            <stop offset=".6" stopColor="#f1f4f7" />
            <stop offset="1" stopColor="#7a848f" />
          </linearGradient>
          <radialGradient id={`${id}led`}>
            <stop offset="0" stopColor="#c9fff0" />
            <stop offset=".5" stopColor="#52e3b8" />
            <stop offset="1" stopColor="#1c9c79" />
          </radialGradient>
        </defs>

        {/* the fan of face-down cards, behind the fist */}
        {card(-24)}
        {card(24)}
        {card(0)}

        {/* forearm and wrist joint, rising from the bottom */}
        <rect x="39.5" y="86" width="21" height="14" fill={g('tube')} />
        <path d="M39.5 100 V86 M60.5 86 V100" stroke={EDGE} strokeWidth="1.2" />
        <rect x="35.5" y="80" width="29" height="7.5" rx="3.75" fill={g('tube')} stroke={EDGE} strokeWidth="1.2" />

        {/* fist */}
        <rect x="29" y="53" width="42" height="29" rx="9.5" fill={g('body')} stroke={EDGE} strokeWidth="1.3" />
        <path d="M36 67.5 H64" stroke={EDGE} strokeOpacity=".3" strokeWidth=".9" />

        {/* four curled fingers gripping the cards */}
        {[28.6, 39.1, 49.6, 60.1].map((x, i) => (
          <g key={x}>
            <rect x={x} y={i === 1 || i === 2 ? 44.5 : 46} width="11.3" height="17" rx="5.4" fill={g('knuckle')} stroke={EDGE} strokeWidth="1.2" />
            <path d={`M${x + 2.6} ${i === 1 || i === 2 ? 53 : 54.5} h6`} stroke={EDGE} strokeOpacity=".45" strokeWidth="1.1" strokeLinecap="round" />
            <ellipse cx={x + 5.65} cy={i === 1 || i === 2 ? 48 : 49.5} rx="3" ry="1.2" fill="#fff" opacity=".7" />
          </g>
        ))}

        {/* thumb along the left card */}
        <path d="M33 71 L22 54.5" stroke={EDGE} strokeWidth="10.8" strokeLinecap="round" />
        <path d="M33 71 L22 54.5" stroke="#d6dce2" strokeWidth="8.4" strokeLinecap="round" />
        <path d="M30.6 69.5 L21 55" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
        <circle cx="27.4" cy="62.6" r="2.9" fill="#9aa4ae" stroke={EDGE} strokeWidth=".9" />

        {/* bolts and a blinking LED */}
        {[35, 65].map(x => (
          <g key={x}>
            <circle cx={x} cy="76.5" r="1.8" fill="#8a949f" stroke={EDGE} strokeWidth=".7" />
            <circle cx={x - .5} cy="76" r=".6" fill="#fff" opacity=".8" />
          </g>
        ))}
        <circle cx="50" cy="74.5" r="3.6" fill="#26323a" stroke={EDGE} strokeWidth=".8" />
        <circle className="robot-led" cx="50" cy="74.5" r="2.3" fill={g('led')} />
      </svg>
    </span>
  );
}

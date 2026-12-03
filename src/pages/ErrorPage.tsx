import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import '../styles/pages.css';

// spiral eye: shrinking half circles around (cx, cy)
const spiral = (cx: number, cy: number) =>
  `M${cx + 8} ${cy} A8 8 0 0 0 ${cx - 8} ${cy} A6 6 0 0 0 ${cx + 4} ${cy} A4 4 0 0 0 ${cx - 4} ${cy} A2 2 0 0 0 ${cx} ${cy}`;

// A dizzy smiley, drawn inline: this page must not depend on other components (they may be what broke).
function DizzySmiley() {
  return (
    <svg className="cp-dizzy" viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id="cp-dz-face" cx="50%" cy="40%" r="62%" fx="42%" fy="28%">
          <stop offset="0" stopColor="#fff7b8" />
          <stop offset=".5" stopColor="#fdee1a" />
          <stop offset="1" stopColor="#f2d400" />
        </radialGradient>
        <linearGradient id="cp-dz-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="url(#cp-dz-face)" stroke="#857000" strokeWidth="2.2" />
      <ellipse cx="50" cy="27" rx="28" ry="13" fill="url(#cp-dz-shine)" />
      <g className="cp-dizzy-ink" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d={spiral(35, 45)} />
        <path d={spiral(65, 45)} />
        <path d="M33 70 q4.25 -5 8.5 0 t8.5 0 t8.5 0 t8.5 0" />
      </g>
    </svg>
  );
}

// Router-level error boundary. Rendered without the app shell,
// because the shell itself may be what broke.
export default function ErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error ? error.message : String(error);

  const reload = () => window.location.reload();

  return (
    <main className="cp-standalone" aria-labelledby="cp-error-h">
      <div className="card cp-error">
        <DizzySmiley />
        <p className="eyebrow">Hoppá</p>
        <h1 id="cp-error-h">{notFound ? 'Ez a lap nincs a pakliban' : 'Valami félrecsúszott'}</h1>
        <p>
          {notFound
            ? 'A keresett oldal nem létezik.'
            : 'Váratlan hiba történt. Töltsd újra az oldalt, vagy menj vissza a lobbiba.'}
        </p>
        <div className="cp-actions">
          {notFound ? (
            <Link to="/lobby" className="btn btn-primary btn-lg">Vissza a lobbiba</Link>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-lg" onClick={reload}>Újratöltés</button>
              <Link to="/lobby" className="btn btn-secondary btn-lg">Vissza a lobbiba</Link>
            </>
          )}
        </div>
        {!notFound && detail && (
          <details className="cp-detail">
            <summary>Részletek</summary>
            <code>{detail}</code>
          </details>
        )}
      </div>
    </main>
  );
}

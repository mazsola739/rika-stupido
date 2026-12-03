import { Link } from 'react-router-dom';
import '../styles/pages.css';
import SkullCard from '../components/SkullCard';

export default function NotFoundPage({ what }: { what?: string }) {
  return (
    <div className="cp-page">
      <div className="cp-center">
        {/* "4 0 4" with a face-down card as the zero */}
        <div className="cp-code">
          <span className="sr-only">404-es hiba</span>
          <span aria-hidden>4</span>
          <span className="cp-code-card" aria-hidden><SkullCard back /></span>
          <span aria-hidden>4</span>
        </div>
        <h1>Ez a lap nincs a pakliban</h1>
        <p>{what ?? 'A keresett oldal nem létezik, vagy közben elköltözött.'}</p>
        <div className="cp-actions">
          <Link to="/lobby" className="btn btn-primary btn-lg">Vissza a lobbiba</Link>
        </div>
      </div>
    </div>
  );
}

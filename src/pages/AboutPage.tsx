import { Link } from 'react-router-dom';
import '../styles/pages.css';
import Avatar from '../components/Avatar';
import CardFan from '../components/CardFan';
import SkullCard from '../components/SkullCard';
import type { AvatarLook } from '../avatarLook';

// a cheerful sample smiley: yellow, smiling eyes, big smile, party hat
const SAMPLE_LOOK: AvatarLook = { color: 0, eyes: 2, mouth: 1, hat: 7 };

export default function AboutPage() {
  return (
    <div className="cp-page">
      <article className="cp-prose">
        <header className="cp-about-hero">
          <div className="cp-hero">
            <p className="eyebrow">Rika Stupido</p>
            <h1>Rólunk</h1>
            <p className="cp-lead">
              A Rika Stupido egy régi, sokak által szeretett kártyajáték böngészős változata. Azért készült,
              hogy a barátok akkor is együtt játszhassanak, ha épp nem ülnek egy asztalnál.
            </p>
          </div>
          <div className="cp-about-fan" aria-hidden>
            <CardFan front={55} size={60} count={3} />
          </div>
        </header>

        <section className="cp-section" aria-labelledby="rolunk-h">
          <h2 id="rolunk-h">Új külső, ismerős játék</h2>
          <p>
            A megjelenés új: az asztal, a lapok és az egész felület. Három dolog viszont szándékosan
            az eredeti játékot idézi.
          </p>
          <ul className="cp-features">
            <li className="cp-feature">
              <span className="cp-feature-fig" aria-hidden><Avatar look={SAMPLE_LOOK} size={56} /></span>
              <div>
                <h3>Mosolygós avatár</h3>
                <p>Rakd össze a saját fejecskédet: szín, szem, száj és fejfedő.</p>
              </div>
            </li>
            <li className="cp-feature">
              <span className="cp-feature-fig" aria-hidden>
                <span className="cp-chat-mock">
                  <span><b>Bogi:</b> Még egy kör?</span>
                  <span><b>Tomi:</b> Naná!</span>
                </span>
              </span>
              <div>
                <h3>Csevegés</h3>
                <p>Beszélgess a lobbiban, és játék közben is az asztalnál.</p>
              </div>
            </li>
            <li className="cp-feature">
              <span className="cp-feature-fig" aria-hidden>
                <span className="cp-feature-cards">
                  <span><SkullCard n={38} /></span>
                  <span><SkullCard n={115} /></span>
                </span>
              </span>
              <div>
                <h3>Maga a játék</h3>
                <p>Ugyanazok a szabályok, sorok és koponyák, ugyanaz az izgalom.</p>
              </div>
            </li>
          </ul>
        </section>

        <section className="cp-section" aria-label="Tovább">
          <p className="cp-signoff">Gyors, egyszerű és kegyetlen: aki a legkevesebb koponyát gyűjti, az nyer.</p>
          <div className="cp-actions">
            <Link to="/lobby" className="btn btn-primary btn-lg">Irány a lobbi</Link>
            <Link to="/rules" className="btn btn-secondary btn-lg">Szabályok</Link>
          </div>
          <p className="cp-support">
            Tetszik a játék?{' '}
            <a href="https://mazsola739.github.io/mazsola739/support/" target="_blank" rel="noreferrer">Támogass</a>
          </p>
        </section>
      </article>
    </div>
  );
}

import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '../styles/pages.css';
import { useAuth } from '../auth';
import SkullCard from '../components/SkullCard';
import { DECK_SIZE, HAND_SIZE, MAX_PLAYERS, MIN_PLAYERS, ROWS, ROW_LENGTH, skullsOf } from '../game/rules';

const SECTIONS = [
  { id: 'sz-cel', title: 'A cél' },
  { id: 'sz-elokeszites', title: 'Előkészítés' },
  { id: 'sz-kor', title: 'Egy kör' },
  { id: 'sz-sor', title: 'Sor elvitele' },
  { id: 'sz-koponyak', title: 'Koponyák' },
  { id: 'sz-vege', title: 'A játék vége' },
  { id: 'sz-gyik', title: 'Gyakori kérdések' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

const FAQ = [
  {
    q: 'Mi történik, ha a húzópakliban nincs mindenkinek lap?',
    a: 'Akkor nincs több húzás. A kézben maradt lapokat tovább játsszuk, amíg mindenkinek el nem fogy.',
  },
  {
    q: 'Hány körből áll egy játszma?',
    a: 'A játékosok számától függ: minél többen vagytok, annál hamarabb fogy el a húzópakli. 4 játékosnál 28 kör, 9 játékosnál 12 kör.',
  },
  {
    q: 'Kiléphetek egy meccs közben?',
    a: 'Igen, a Kilépés gombbal. Abba a meccsbe viszont már nem térhetsz vissza: a helyedre beugrik egy robotkéz, és tovább játszik a lapjaiddal.',
  },
  {
    q: 'Mikor vihetek el sort?',
    a: 'Csak két esetben: ha a lapod lenne a 6. a sorban (ekkor azt a sort viszed), vagy ha a lapod minden sor végénél kisebb (ekkor te választod ki, melyik sort viszed). Máskor nem lehet sort elvinni.',
  },
  {
    q: 'Visszavehetem a lerakott lapomat?',
    a: 'Igen, amíg a többiek még választanak: kattints a lerakott lapodra. A felfordítás után már nem.',
  },
  {
    q: 'Miért nem oda került a lapom, ahová sárgán mutatta?',
    a: 'A sárga hely az asztal pillanatnyi állapotát mutatja. Ha valaki kisebb lapot tett, az előbb kerül le, és megváltoztathatja a sorok végét.',
  },
  {
    q: 'Mi van, ha egyszerre sokan jelentkeznek?',
    a: `Ha egyszerre több mint ${MAX_PLAYERS}-en várnak, rögtön több szoba nyílik, és a játékosok egyenlően oszlanak el: 14 jelentkezőből két 7 fős, 19-ből egy 7 és két 6 fős szoba lesz.`,
  },
  {
    q: 'Lehet két egyforma lap?',
    a: `Nem: mind a ${DECK_SIZE} szám csak egyszer szerepel, ezért a lerakás sorrendje mindig egyértelmű.`,
  },
];

// one card of each skull count (0..5), same order as the table
const SKULL_EXAMPLES = [120, 21, 47, 83, 99, 115];
const SKULL_TABLE: [string, number][] = [
  ['0', 0], ['1 vagy 6', 1], ['2 vagy 7', 2], ['3 vagy 8', 3], ['4 vagy 9', 4], ['5', 5],
];

// "the 6th card takes the row" example
const FULL_ROW = [23, 31, 38, 44, 52];
const SIXTH = 57;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The section whose top has passed the upper third of the screen (works with any scroll container). */
function useActiveSection() {
  const [active, setActive] = useState<SectionId>(SECTIONS[0].id);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.33;
      let current: SectionId = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) current = s.id;
      }
      setActive(current);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return [active, setActive] as const;
}

function Section({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <section id={id} className="cp-section" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} tabIndex={-1}>{title}</h2>
      {children}
    </section>
  );
}

const title = (id: SectionId) => SECTIONS.find(s => s.id === id)!.title;

function Icon({ d, size = 15 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const ICON_PEOPLE = 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7';
const ICON_CLOCK = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2';
const ICON_CARDS = 'M8 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M3 7.5V17a3 3 0 0 0 1.5 2.6';
const ICON_EXIT = 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9';
const ICON_CHEVRON = 'M6 9l6 6 6-6';
const ICON_ARROW = 'M4 12h15M14 6l6 6-6 6';

export default function RulesPage() {
  const { user } = useAuth();
  const [active, setActive] = useActiveSection();
  const jump = (e: MouseEvent<HTMLAnchorElement>, id: SectionId) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    setActive(id);
  };

  return (
    <div className="cp-page">
      <div className="cp-rules-layout">
        <nav className="cp-toc" aria-label="Tartalom">
          <p className="eyebrow">Tartalom</p>
          <ol>
            {SECTIONS.map(s => (
              <li key={s.id}>
                <a href={`#${s.id}`} onClick={e => jump(e, s.id)} aria-current={active === s.id ? 'true' : undefined}>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="cp-prose">
          <header className="cp-hero">
            <p className="eyebrow">Rika Stupido</p>
            <h1>Szabályok</h1>
            <p className="cp-lead">
              Mindenki egyszerre tesz le egy lapot, a lapok sorba rendeződnek, és aki rosszkor
              rossz helyre tesz, koponyákat visz haza.
            </p>
            <ul className="cp-facts" aria-label="Röviden">
              <li><Icon d={ICON_PEOPLE} />{MIN_PLAYERS}–{MAX_PLAYERS} játékos</li>
              <li><Icon d={ICON_CLOCK} />kb. 20 perc</li>
              <li><Icon d={ICON_CARDS} />{DECK_SIZE} lap (1–{DECK_SIZE})</li>
            </ul>
          </header>

          <Section id="sz-cel" title={title('sz-cel')}>
            <div className="cp-goal">
              <p className="cp-goal-big">Minél kevesebb koponyát (büntetőpontot) gyűjteni.</p>
              <p><strong>Az nyer, akinek a végén a legkevesebb koponyája van.</strong></p>
            </div>
          </Section>

          <Section id="sz-elokeszites" title={title('sz-elokeszites')}>
            <ul className="cp-tiles">
              <li className="cp-tile">
                <span className="cp-tile-fig" aria-hidden>{HAND_SIZE}</span>
                <p>Mindenki {HAND_SIZE} lapot kap.</p>
              </li>
              <li className="cp-tile">
                <span className="cp-tile-fig" aria-hidden>{ROWS}</span>
                <p>Az asztalra {ROWS} lap kerül képpel felfelé: ezek az öt sor kezdetei.</p>
              </li>
              <li className="cp-tile">
                <span className="cp-tile-fig" aria-hidden>
                  <span className="cp-stack">
                    <span><SkullCard back /></span>
                    <span><SkullCard back /></span>
                    <span><SkullCard back /></span>
                  </span>
                </span>
                <p>A maradék a húzópakli.</p>
              </li>
            </ul>
          </Section>

          <Section id="sz-kor" title={title('sz-kor')}>
            <ol className="cp-steps">
              <li><span>Mindenki titokban kiválaszt egy lapot.</span></li>
              <li><span>Ha mindenki választott, a lapok egyszerre fordulnak fel.</span></li>
              <li><span>A lapok növekvő sorrendben kerülnek le, a legkisebbtől kezdve.</span></li>
              <li><span>Minden lap ahhoz a sorhoz kerül, amelynek utolsó lapja kisebb nála, és számban a legközelebb van hozzá.</span></li>
              <li><span>Ha minden lap a helyére került, mindenki húz egy lapot a húzópakliból, a lerakás sorrendjében.</span></li>
            </ol>
          </Section>

          <Section id="sz-sor" title={title('sz-sor')}>
            <p>Egy sorban legfeljebb {ROW_LENGTH} lap lehet. Sort csak két esetben visz el valaki:</p>
            <div className="cp-cases">
              <div className="cp-case">
                <p className="eyebrow">1. eset</p>
                <h3>A hatodik lap</h3>
                <p>
                  <strong>Aki a hatodik lapot tenné egy sorba, elviszi az előző {ROW_LENGTH} lapot.</strong>{' '}
                  A hatodik lap lesz az új sor első lapja.
                </p>
              </div>
              <div className="cp-case">
                <p className="eyebrow">2. eset</p>
                <h3>Túl kicsi lap</h3>
                <p>
                  Ha a lapod <strong>minden sor utolsó lapjánál kisebb</strong>, választasz egy sort, és azt viszed el.
                  Bármelyik sort választhatod, a lapod kezdi az új sort.
                </p>
              </div>
            </div>
            <figure className="cp-example">
              <div className="cp-example-row" aria-hidden>
                <span className="cp-example-cards">
                  {FULL_ROW.map(n => <SkullCard key={n} n={n} />)}
                </span>
                <span className="cp-example-arrow"><Icon d={ICON_ARROW} size={20} /></span>
                <span className="cp-example-new"><SkullCard n={SIXTH} highlight /></span>
              </div>
              <figcaption>
                Példa: a sor már tele van, az {SIXTH}-es lenne benne a hatodik. Aki letette, elviszi az öt lapot
                ({skullsOf(FULL_ROW)} koponya), és az {SIXTH}-es kezdi az új sort.
              </figcaption>
            </figure>
            <p className="cp-note">Máskor nem lehet sort elvinni.</p>
          </Section>

          <Section id="sz-koponyak" title={title('sz-koponyak')}>
            <p>A lapokon lévő koponyák a büntetőpontok. Hogy egy lapon hány van, azt a szám utolsó számjegye dönti el.</p>
            <div className="cp-skulls">
              <div className="cp-skull-cards">
                {SKULL_EXAMPLES.map(n => <SkullCard key={n} n={n} />)}
              </div>
              <table className="cp-table">
                <thead><tr><th scope="col">Végződés</th><th scope="col">Koponya</th></tr></thead>
                <tbody>
                  {SKULL_TABLE.map(([end, skulls]) => (
                    <tr key={end}><td>{end}</td><td>{skulls}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="sz-vege" title={title('sz-vege')}>
            <p>
              <strong>A játék akkor ér véget, amikor mindenkinek elfogyott a lap a kezéből.</strong>{' '}
              Ekkor mindenki összeszámolja az elvitt lapjain lévő koponyákat. Az nyer, akinek a legkevesebb van.
            </p>
            <div className="cp-callout">
              <span className="cp-callout-icon"><Icon d={ICON_EXIT} size={18} /></span>
              <div>
                <h3>Kilépés meccs közben</h3>
                <p>
                  Egy futó meccsből csak a <strong>Kilépés</strong> gombbal lehet távozni. Aki kilép, abba a meccsbe
                  már nem térhet vissza: a helyére beugrik egy robotkéz, és tovább játszik helyette.
                </p>
              </div>
            </div>
          </Section>

          <Section id="sz-gyik" title={title('sz-gyik')}>
            <div className="cp-faq">
              {FAQ.map(f => (
                <details key={f.q}>
                  <summary>{f.q}<span className="cp-chev"><Icon d={ICON_CHEVRON} size={18} /></span></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </Section>

          <aside className="cp-cta" aria-label="Játék">
            <div>
              <h2>Készen állsz?</h2>
              <p>
                {user
                  ? 'A lobbiban csatlakozhatsz egy meccshez, és hamarosan már az asztalnál ülsz.'
                  : 'Válassz becenevet, és már ülhetsz is az asztalhoz.'}
              </p>
            </div>
            {user
              ? <Link to="/lobby" className="btn btn-primary btn-lg">Irány a lobbi</Link>
              : <Link to="/login" className="btn btn-primary btn-lg">Belépés</Link>}
          </aside>
        </article>
      </div>
    </div>
  );
}

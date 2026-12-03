import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import AppHeader from './AppHeader';
import '../styles/shell.css';

// App shell: espresso header on top, the page below it filling the rest of the screen.
// A match room (/room/*) is full screen with no navigation at all.
export default function AppLayout() {
  const inGame = useLocation().pathname.startsWith('/room/');
  return (
    <div className={`app ${inGame ? 'is-game' : ''}`}>
      {!inGame && <AppHeader />}
      <main id="main" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}

import { createBrowserRouter, createHashRouter, createMemoryRouter, Navigate, type RouteObject } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import RequireAuth from './components/RequireAuth';
import LoginPage from './pages/LoginPage';
import LobbyPage from './pages/LobbyPage';
import RoomPage from './pages/RoomPage';
import SettingsPage from './pages/SettingsPage';
import LeaderboardPage from './pages/LeaderboardPage';
import AboutPage from './pages/AboutPage';
import RulesPage from './pages/RulesPage';
import NotFoundPage from './pages/NotFoundPage';
import ErrorPage from './pages/ErrorPage';

// The lobby is the hub: chat, joining a match, the daily / weekly / total board, and the way to
// Beállítások (settings). A match room has no navigation at all, only "Kilépés" (leave for good).
const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Navigate to="/lobby" replace /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'rules', element: <RulesPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: 'lobby', element: <LobbyPage /> },
          { path: 'room/:roomId', element: <RoomPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'leaderboard', element: <LeaderboardPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

// Published as a claude.ai artifact (vite.artifact.config.ts) the page cannot own the address bar,
// so the routes live in memory there. On GitHub Pages (npm run build:pages) a reload of /room/x would
// be a 404, so the routes go after a # there. The dev server uses real URLs.
export const router = import.meta.env.VITE_MEMORY_ROUTER
  ? createMemoryRouter(routes, { initialEntries: ['/lobby'] })
  : import.meta.env.VITE_HASH_ROUTER
    ? createHashRouter(routes)
    : createBrowserRouter(routes);

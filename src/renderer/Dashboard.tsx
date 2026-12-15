import { AlarmClock, Clock3, Globe2, Home, Info, LayoutGrid, MonitorPlay, Moon, Palette, Play, SlidersHorizontal, Sparkles, Timer, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PageId } from '../shared/ipc';
import { useSettings, useStatus } from './hooks/useSettings';
import { AudioHost } from './Background';
import { api, inDesktopApp } from './lib/api';
import { AlarmControls, AlarmPage } from './pages/AlarmPage';
import { NightPage } from './pages/NightPage';
import { WidgetsPage } from './pages/WidgetsPage';
import { AboutPage } from './pages/AboutPage';
import { CustomizePage } from './pages/CustomizePage';
import { HomePage } from './pages/HomePage';
import { ScreensaverPage } from './pages/ScreensaverPage';
import { StylesPage } from './pages/StylesPage';
import { ThemesPage } from './pages/ThemesPage';
import { TimerPage } from './pages/TimerPage';
import { WorldPage } from './pages/WorldPage';

const NAV: { id: PageId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'styles', label: 'Clock Styles', icon: Clock3 },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'world', label: 'World Clock', icon: Globe2 },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'alarm', label: 'Alarm', icon: AlarmClock },
  { id: 'night', label: 'Night & Sound', icon: Moon },
  { id: 'widgets', label: 'Widgets', icon: LayoutGrid },
  { id: 'customize', label: 'Customization', icon: SlidersHorizontal },
  { id: 'screensaver', label: 'Screensaver', icon: MonitorPlay },
  { id: 'about', label: 'About', icon: Info },
];

const PAGE_IDS = NAV.map((n) => n.id);

function initialPage(): PageId {
  const p = new URLSearchParams(location.search).get('page') as PageId | null;
  return p && PAGE_IDS.includes(p) ? p : 'home';
}

function useColorScheme(pref: 'system' | 'light' | 'dark') {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [pref]);
}

export function Dashboard() {
  const { settings } = useSettings();
  const [page, setPage] = useState<PageId>(initialPage);
  const status = useStatus();
  useColorScheme(settings.ui.colorScheme);
  useEffect(() => api.onNavigate((p) => PAGE_IDS.includes(p) && setPage(p)), []);

  const statusText = !status
    ? ''
    : status.active
      ? 'Running now'
      : !status.enabled
        ? 'Idle activation off'
        : status.paused
          ? 'Paused'
          : `After ${status.idleMinutes} min idle`;
  const statusTone = !status ? '' : status.active ? 'live' : !status.enabled || status.paused ? 'off' : 'on';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden>
            <Sparkles size={15} />
          </div>
          <span>Clock Screen Saver</span>
        </div>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <button
              key={n.id}
              className={`nav-item ${page === n.id ? 'active' : ''}`}
              aria-current={page === n.id ? 'page' : undefined}
              onClick={() => setPage(n.id)}
            >
              <n.icon size={17} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          {status && (
            <button className={`status-pill ${statusTone}`} onClick={() => setPage('screensaver')} title="Screensaver settings">
              <i />
              {statusText}
            </button>
          )}
          <button className="btn btn-primary wide" onClick={() => void api.previewScreensaver()}>
            <Play size={15} />
            <span>Preview</span>
          </button>
        </div>
      </aside>
      <main className="content" key={page}>
        {page !== 'alarm' && <AlarmControls />}
        {page === 'home' && <HomePage go={setPage} status={status} />}
        {page === 'styles' && <StylesPage />}
        {page === 'themes' && <ThemesPage />}
        {page === 'world' && <WorldPage go={setPage} />}
        {page === 'timer' && <TimerPage />}
        {page === 'alarm' && <AlarmPage />}
        {page === 'night' && <NightPage />}
        {page === 'widgets' && <WidgetsPage />}
        {page === 'customize' && <CustomizePage />}
        {page === 'screensaver' && <ScreensaverPage status={status} />}
        {page === 'about' && <AboutPage />}
      </main>
      {/* In the desktop app a hidden window plays sounds; in a plain browser the dashboard does. */}
      {!inDesktopApp && <AudioHost />}
    </div>
  );
}

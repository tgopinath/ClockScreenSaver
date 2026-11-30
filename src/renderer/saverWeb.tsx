/**
 * Entry point for the clock page embedded in the macOS .saver bundle.
 * There is no Electron here: settings come from settings.js (written by the app) and
 * the system screen saver host handles exiting on input.
 */
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/outfit/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource-variable/playfair-display/wght.css';
import '@fontsource-variable/orbitron/wght.css';
import './styles/clocks.css';
import './styles/saver-web.css';

import { createRoot } from 'react-dom/client';
import { normalizeSettings } from '../shared/settings';
import { ClockStage } from './components/ClockStage';

declare global {
  interface Window {
    __CHRONO_SETTINGS__?: unknown;
  }
}

const settings = normalizeSettings(window.__CHRONO_SETTINGS__);
createRoot(document.getElementById('root')!).render(
  <div className="saver-web">
    <ClockStage settings={settings} />
  </div>,
);

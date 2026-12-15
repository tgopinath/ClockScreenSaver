import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/outfit/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource-variable/playfair-display/wght.css';
import '@fontsource-variable/orbitron/wght.css';
import './styles/clocks.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from './Dashboard';
import { SettingsProvider } from './hooks/useSettings';
import { AudioHost, MiniClock } from './Background';
import { Identify, Saver } from './Saver';

const mode = new URLSearchParams(location.search).get('mode') ?? 'dashboard';
document.documentElement.dataset.mode = mode;

const root = createRoot(document.getElementById('root')!);
if (mode === 'identify') {
  root.render(<Identify />);
} else {
  root.render(
    <StrictMode>
      <SettingsProvider>{mode === 'saver' ? <Saver /> : mode === 'mini' ? <MiniClock /> : mode === 'audio' ? <AudioHost /> : <Dashboard />}</SettingsProvider>
    </StrictMode>,
  );
}

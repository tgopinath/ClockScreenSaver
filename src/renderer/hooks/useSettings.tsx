import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { DisplayInfo, ScreensaverStatus } from '../../shared/ipc';
import type { DeepPartial, Settings } from '../../shared/settings';
import { api } from '../lib/api';

interface Ctx {
  settings: Settings;
  update: (patch: DeepPartial<Settings>) => void;
  reset: () => Promise<void>;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    let alive = true;
    void api.getSettings().then((s) => alive && setSettings(s));
    const off = api.onSettingsChanged((s) => setSettings(s));
    return () => {
      alive = false;
      off();
    };
  }, []);

  const update = useCallback((patch: DeepPartial<Settings>) => {
    void api.updateSettings(patch).then(setSettings);
  }, []);
  const reset = useCallback(async () => {
    setSettings(await api.resetSettings());
  }, []);

  if (!settings) return <>{fallback ?? null}</>;
  return <SettingsContext.Provider value={{ settings, update, reset }}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings outside SettingsProvider');
  return ctx;
}

export function useStatus(): ScreensaverStatus | null {
  const [status, setStatus] = useState<ScreensaverStatus | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => void api.getStatus().then((s) => alive && setStatus(s));
    refresh();
    const off = api.onStatusChanged(setStatus);
    // The idle counter only changes on the main side; refresh it every few seconds while visible.
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 2000);
    return () => {
      alive = false;
      off();
      clearInterval(t);
    };
  }, []);
  return status;
}

export function useDisplays(): DisplayInfo[] {
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  useEffect(() => {
    void api.getDisplays().then(setDisplays);
    return api.onDisplaysChanged(setDisplays);
  }, []);
  return displays;
}

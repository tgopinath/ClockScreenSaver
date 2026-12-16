import { useEffect, useState } from 'react';
import { normalizeNowPlaying, type NowPlaying } from '../../shared/extras';

declare global {
  interface Window {
    /** Set by the iPhone app (and any other native host) before firing `chrono-nowplaying`. */
    __CHRONO_NOW_PLAYING__?: unknown;
  }
}

/**
 * The song playing right now, while the music widget is on. In the desktop app it comes from the
 * main process over IPC; on iPhone the native app injects it into the page and fires an event.
 */
export function useNowPlaying(enabled: boolean): NowPlaying | null {
  const [np, setNp] = useState<NowPlaying | null>(() => normalizeNowPlaying(window.__CHRONO_NOW_PLAYING__));
  useEffect(() => {
    if (!enabled) return;
    const chrono = window.chrono;
    if (chrono) {
      let live = true;
      void chrono.getNowPlaying().then((v) => live && setNp(v));
      const off = chrono.onNowPlaying(setNp);
      return () => {
        live = false;
        off();
      };
    }
    const read = () => setNp(normalizeNowPlaying(window.__CHRONO_NOW_PLAYING__));
    read();
    window.addEventListener('chrono-nowplaying', read);
    return () => window.removeEventListener('chrono-nowplaying', read);
  }, [enabled]);
  return enabled ? np : null;
}

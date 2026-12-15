import { X } from 'lucide-react';
import { useEffect } from 'react';
import { alarmPhase, ambientNow } from '../shared/extras';
import type { ClockStyleId } from '../shared/settings';
import { ClockStage } from './components/ClockStage';
import { useNow } from './hooks/useNow';
import { useSettings } from './hooks/useSettings';
import { engine } from './lib/sound';

/**
 * Plays the ambient sound and the ringing alarm. On the desktop it runs in a hidden window the
 * main process opens only while something should be heard; in a plain browser it runs in the
 * dashboard itself.
 */
export function AudioHost() {
  const { settings } = useSettings();
  const now = useNow().getTime();
  const amb = ambientNow(settings.ambient, now);
  const vol = settings.ambient.volume;
  const a = settings.alarm;
  const ringing = alarmPhase(a, now) === 'ringing';

  useEffect(() => {
    engine?.setAmbient(amb, vol);
  }, [amb, vol]);
  useEffect(() => {
    engine?.setAlarm(ringing ? { sound: a.sound, volume: a.volume, since: a.ringingSince ?? Date.now() } : null);
  }, [ringing, a.sound, a.volume, a.ringingSince]);
  useEffect(() => () => engine?.stopAll(), []);
  return null;
}

/** Styles that need room; the floating clock shows Minimal Digital instead. */
const ROOMY: ClockStyleId[] = ['world', 'word', 'calendar', 'matrix'];

/** The floating clock: a small always-on-top window you can drag anywhere. */
export function MiniClock() {
  const { settings, update } = useSettings();
  useNow();
  const style = ROOMY.includes(settings.clockStyle) ? 'minimal' : settings.clockStyle;
  return (
    <div className="mini">
      <ClockStage settings={settings} styleId={style} compact />
      <button className="mini-close" aria-label="Close floating clock" title="Close" onClick={() => update({ floating: { enabled: false } })}>
        <X size={13} />
      </button>
    </div>
  );
}

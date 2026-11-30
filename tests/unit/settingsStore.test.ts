import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SettingsStore } from '../../src/main/settingsStore';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chrono-')), 'settings.json');

describe('SettingsStore persistence', () => {
  it('survives a restart', () => {
    const file = tmp();
    const a = new SettingsStore(file);
    a.update({ clockStyle: 'analog', appearance: { styleThemes: { analog: 'cyberpunk' } }, screensaver: { idleMinutes: 15 }, clock: { hour12: true } });
    a.flush();
    const b = new SettingsStore(file);
    expect(b.get().clockStyle).toBe('analog');
    expect(b.get().appearance.styleThemes.analog).toBe('cyberpunk');
    expect(b.get().appearance.styleThemes.flip).toBe('midnight-black');
    expect(b.get().screensaver.idleMinutes).toBe(15);
    expect(b.get().clock.hour12).toBe(true);
  });
  it('keeps a backup of a corrupt file and starts from defaults', () => {
    const file = tmp();
    fs.writeFileSync(file, '{not json');
    const s = new SettingsStore(file);
    expect(s.get().clockStyle).toBe('flip');
    expect(fs.readdirSync(path.dirname(file)).some((f) => f.includes('.corrupt-'))).toBe(true);
  });
  it('emits change events', () => {
    const s = new SettingsStore(tmp());
    let seen = '';
    s.on('change', (v) => (seen = v.clockStyle));
    s.update({ clockStyle: 'zen' });
    expect(seen).toBe('zen');
  });
});

import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { defaultSettings, mergeSettings, normalizeSettings, type DeepPartial, type Settings } from '../shared/settings';

/**
 * Settings persisted as JSON in the per-user app data folder
 * (macOS: ~/Library/Application Support/Clock Screen Saver, Windows: %APPDATA%\Clock Screen Saver).
 * Writes are atomic (temp file + rename) and debounced.
 */
export class SettingsStore extends EventEmitter {
  private settings: Settings;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(readonly filePath: string) {
    super();
    this.settings = this.load();
  }

  private load(): Settings {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      return normalizeSettings(JSON.parse(raw));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        // Keep a copy of an unreadable file instead of silently discarding the user's settings.
        try {
          fs.copyFileSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}`);
        } catch {
          /* ignore */
        }
      }
      return defaultSettings();
    }
  }

  get(): Settings {
    return this.settings;
  }

  update(patch: DeepPartial<Settings>): Settings {
    this.settings = mergeSettings(this.settings, patch);
    this.scheduleSave();
    this.emit('change', this.settings);
    return this.settings;
  }

  reset(): Settings {
    this.settings = defaultSettings();
    this.scheduleSave();
    this.emit('change', this.settings);
    return this.settings;
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 250);
  }

  /** Write immediately (called on quit so nothing is lost). */
  flush() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.settings, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }
}

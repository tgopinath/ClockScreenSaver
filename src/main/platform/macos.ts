import { app, shell } from 'electron';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import type { NativeIntegrationStatus } from '../../shared/ipc';
import type { Settings } from '../../shared/settings';
import type { NativeIntegration } from './index';
import { parsePmsetBlocker } from '../../shared/pmset';

const run = promisify(execFile);
const BUNDLE = 'Clock Screen Saver.saver';
const LEGACY_BUNDLE = 'Clock Screen Saver.saver';

/**
 * macOS integration.
 *
 * A real macOS screen saver must be a ScreenSaver.framework plug-in (.saver bundle) that
 * the system loads into its own host process. Clock Screen Saver ships one (native/macos) that
 * renders the same clock engine in a WKWebView. Installing copies it to
 * ~/Library/Screen Savers and writes the current settings into the bundle, after which
 * it appears in System Settings › Screen Saver. Settings changes are re-synced into the
 * installed bundle automatically.
 */
export class MacIntegration implements NativeIntegration {
  private syncTimer: NodeJS.Timeout | null = null;

  private bundledPath(): string {
    return app.isPackaged
      ? path.join(process.resourcesPath, BUNDLE)
      : path.join(__dirname, '..', '..', 'native', 'macos', 'build', BUNDLE);
  }

  private installedPath(): string {
    return path.join(os.homedir(), 'Library', 'Screen Savers', BUNDLE);
  }

  async status(): Promise<NativeIntegrationStatus> {
    const available = fs.existsSync(this.bundledPath());
    const installed = fs.existsSync(this.installedPath());
    return {
      platform: 'darwin',
      kind: 'macos-saver',
      available,
      installed,
      installedPath: installed ? this.installedPath() : null,
      detail: available
        ? installed
          ? 'Installed. Choose “Clock Screen Saver” in System Settings › Screen Saver.'
          : 'Not installed. Installing adds Clock Screen Saver to System Settings › Screen Saver.'
        : 'The native .saver bundle is missing from this build (run “npm run build:mac-saver”).',
    };
  }

  async install(settings: Settings): Promise<NativeIntegrationStatus> {
    const src = this.bundledPath();
    if (!fs.existsSync(src)) return this.status();
    const dest = this.installedPath();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(src, dest, { recursive: true, verbatimSymlinks: true });
    // The app was called ChronoScreen before 1.1; drop the old plug-in so both aren't listed.
    fs.rmSync(path.join(path.dirname(dest), LEGACY_BUNDLE), { recursive: true, force: true });
    await this.writeSettings(settings);
    return this.status();
  }

  async uninstall(): Promise<NativeIntegrationStatus> {
    fs.rmSync(this.installedPath(), { recursive: true, force: true });
    fs.rmSync(path.join(path.dirname(this.installedPath()), LEGACY_BUNDLE), { recursive: true, force: true });
    return this.status();
  }

  syncSettings(settings: Settings) {
    if (!fs.existsSync(this.installedPath())) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => void this.writeSettings(settings).catch(() => {}), 1500);
  }

  private async writeSettings(settings: Settings) {
    const web = path.join(this.installedPath(), 'Contents', 'Resources', 'web');
    if (!fs.existsSync(web)) return;
    fs.writeFileSync(
      path.join(web, 'settings.js'),
      `window.__CHRONO_SETTINGS__ = ${JSON.stringify(settings)};\n`,
      'utf8',
    );
    // Editing resources invalidates the bundle's signature seal; re-sign ad hoc so the
    // ScreenSaver host keeps loading it. (A distributed build signed with a Developer ID
    // is re-signed ad hoc here too; that is fine for a per-user install.)
    try {
      await run('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', this.installedPath()]);
    } catch {
      /* codesign missing or failed: the saver still loads on most setups */
    }
  }

  async openSystemSettings() {
    try {
      await run('/usr/bin/open', ['x-apple.systempreferences:com.apple.ScreenSaver-Settings.extension']);
    } catch {
      await shell.openExternal('x-apple.systempreferences:com.apple.preference.desktopscreeneffect');
    }
  }

  /** Another app holding PreventUserIdleDisplaySleep (e.g. a playing video) blocks activation. */
  async displaySleepBlocker(): Promise<string | null> {
    try {
      const { stdout } = await run('/usr/bin/pmset', ['-g', 'assertions'], { timeout: 3000 });
      return parsePmsetBlocker(stdout, process.pid);
    } catch {
      return null;
    }
  }
}

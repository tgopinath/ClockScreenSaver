import { app } from 'electron';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';
import type { NativeIntegrationStatus } from '../../shared/ipc';
import type { Settings } from '../../shared/settings';
import type { NativeIntegration } from './index';

const run = promisify(execFile);
const DESKTOP_KEY = 'HKCU\\Control Panel\\Desktop';

/**
 * Windows integration.
 *
 * A Windows screen saver is an executable renamed to .scr that Windows starts with
 * /s (run), /c (configure) or /p <hwnd> (preview). Clock Screen Saver's executable understands
 * those arguments (see src/shared/scrArgs.ts and src/main/index.ts), so installing:
 *   - installer build: copies Clock Screen Saver.exe → ClockScreenSaver.scr next to it (the per-user
 *     install folder is writable and the .scr finds its resources there);
 *   - portable build: copies the single portable .exe → %LOCALAPPDATA%\Clock Screen Saver\ClockScreenSaver.scr;
 * then registers it as the current user's screen saver (HKCU\Control Panel\Desktop).
 */
export class WindowsIntegration implements NativeIntegration {
  private sourceExe(): string | null {
    if (!app.isPackaged) return null; // dev builds run electron.exe, which is not a usable .scr
    const portable = process.env.PORTABLE_EXECUTABLE_FILE;
    return portable && fs.existsSync(portable) ? portable : process.execPath;
  }

  private targetScr(): string | null {
    const src = this.sourceExe();
    if (!src) return null;
    if (process.env.PORTABLE_EXECUTABLE_FILE) {
      const base = process.env.LOCALAPPDATA ?? app.getPath('userData');
      return path.join(base, 'Clock Screen Saver', 'ClockScreenSaver.scr');
    }
    return path.join(path.dirname(src), 'ClockScreenSaver.scr');
  }

  private async registeredScr(): Promise<string | null> {
    try {
      const { stdout } = await run('reg', ['query', DESKTOP_KEY, '/v', 'SCRNSAVE.EXE']);
      const m = /SCRNSAVE\.EXE\s+REG_SZ\s+(.+)/i.exec(stdout);
      return m ? m[1].trim() : null;
    } catch {
      return null;
    }
  }

  async status(): Promise<NativeIntegrationStatus> {
    const target = this.targetScr();
    if (!target) {
      return {
        platform: 'win32',
        kind: 'windows-scr',
        available: false,
        installed: false,
        installedPath: null,
        detail: 'Screen saver registration is available in packaged builds (installer or portable).',
      };
    }
    const registered = await this.registeredScr();
    const installed = fs.existsSync(target) && !!registered && registered.toLowerCase() === target.toLowerCase();
    return {
      platform: 'win32',
      kind: 'windows-scr',
      available: true,
      installed,
      installedPath: installed ? target : null,
      detail: installed
        ? 'Clock Screen Saver is your Windows screen saver.'
        : 'Not registered. Registering makes Clock Screen Saver the Windows screen saver for your account.',
    };
  }

  async install(settings: Settings): Promise<NativeIntegrationStatus> {
    const src = this.sourceExe();
    const target = this.targetScr();
    if (!src || !target) return this.status();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(src, target);
    const timeout = String(settings.screensaver.idleMinutes * 60);
    await run('reg', ['add', DESKTOP_KEY, '/v', 'SCRNSAVE.EXE', '/t', 'REG_SZ', '/d', target, '/f']);
    await run('reg', ['add', DESKTOP_KEY, '/v', 'ScreenSaveActive', '/t', 'REG_SZ', '/d', '1', '/f']);
    await run('reg', ['add', DESKTOP_KEY, '/v', 'ScreenSaveTimeOut', '/t', 'REG_SZ', '/d', timeout, '/f']);
    return this.status();
  }

  async uninstall(): Promise<NativeIntegrationStatus> {
    const target = this.targetScr();
    const registered = await this.registeredScr();
    if (target && registered && registered.toLowerCase() === target.toLowerCase()) {
      await run('reg', ['delete', DESKTOP_KEY, '/v', 'SCRNSAVE.EXE', '/f']).catch(() => {});
    }
    if (target) fs.rmSync(target, { force: true });
    return this.status();
  }

  /** The .scr reads the same settings file as the app, so nothing to copy. */
  syncSettings() {}

  async openSystemSettings() {
    await run('control', ['desk.cpl,,@screensaver']).catch(() => {});
  }

  /** Windows exposes other apps' power requests only to administrators (powercfg /requests). */
  async displaySleepBlocker(): Promise<string | null> {
    return null;
  }
}

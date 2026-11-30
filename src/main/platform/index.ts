import type { NativeIntegrationStatus } from '../../shared/ipc';
import type { Settings } from '../../shared/settings';

/**
 * Everything that differs between macOS and Windows lives behind this interface.
 * macOS: ./macos.ts (ScreenSaver.framework .saver bundle, pmset assertions)
 * Windows: ./windows.ts (.scr registration in the registry, /s /c /p arguments)
 */
export interface NativeIntegration {
  status(): Promise<NativeIntegrationStatus>;
  install(settings: Settings): Promise<NativeIntegrationStatus>;
  uninstall(): Promise<NativeIntegrationStatus>;
  /** Push the latest settings to the installed native screen saver, if any. */
  syncSettings(settings: Settings): void;
  openSystemSettings(): Promise<void>;
  /** A description of what is keeping the display awake, or null. */
  displaySleepBlocker(): Promise<string | null>;
}

export async function createNativeIntegration(): Promise<NativeIntegration> {
  if (process.platform === 'darwin') {
    const { MacIntegration } = await import('./macos');
    return new MacIntegration();
  }
  if (process.platform === 'win32') {
    const { WindowsIntegration } = await import('./windows');
    return new WindowsIntegration();
  }
  return new NoNativeIntegration();
}

class NoNativeIntegration implements NativeIntegration {
  async status(): Promise<NativeIntegrationStatus> {
    return {
      platform: process.platform,
      kind: 'none',
      available: false,
      installed: false,
      installedPath: null,
      detail: 'Native screen saver integration is only available on macOS and Windows.',
    };
  }
  install() {
    return this.status();
  }
  uninstall() {
    return this.status();
  }
  syncSettings() {}
  async openSystemSettings() {}
  async displaySleepBlocker() {
    return null;
  }
}

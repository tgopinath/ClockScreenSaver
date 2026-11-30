/**
 * Parse the command line Windows passes to a screen saver (.scr):
 *   /s            run full-screen
 *   /c or /c:HWND show the configuration dialog
 *   /p HWND       render a preview inside the Control Panel's little monitor
 *   (no args)     configuration, when the file name ends in .scr
 * Windows is inconsistent about case and separators, so accept /S, -s, /p:123 etc.
 */
export type ScrMode = 'screensaver' | 'configure' | 'preview' | 'none';

export interface ScrArgs {
  mode: ScrMode;
  hwnd: string | null;
}

export function parseScrArgs(argv: string[], exePath: string): ScrArgs {
  // Skip the executable itself and any Chromium/Electron switches (--foo).
  const args = argv.slice(1).filter((a) => !a.startsWith('--'));
  for (let i = 0; i < args.length; i++) {
    const m = /^[/-]([scp])(?::(\d+))?$/i.exec(args[i].trim());
    if (!m) continue;
    const flag = m[1].toLowerCase();
    const inlineHwnd = m[2] ?? null;
    if (flag === 's') return { mode: 'screensaver', hwnd: null };
    if (flag === 'c') return { mode: 'configure', hwnd: inlineHwnd };
    if (flag === 'p') {
      const next = args[i + 1];
      return { mode: 'preview', hwnd: inlineHwnd ?? (next && /^\d+$/.test(next) ? next : null) };
    }
  }
  if (/\.scr$/i.test(exePath)) return { mode: 'configure', hwnd: null };
  return { mode: 'none', hwnd: null };
}

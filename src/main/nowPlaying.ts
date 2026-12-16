/**
 * Now playing, for the music widget. Runs only while the widget is on.
 *
 * - macOS: every 5 s, AppleScript asks Music and Spotify (only if they're already running, so
 *   nothing is launched) for the current track. macOS asks once for permission to control each app.
 * - Windows: one long-running PowerShell reads the system media controls (GlobalSystemMediaTransport-
 *   ControlsSessionManager), which covers Spotify, Media Player, browsers and most other players,
 *   and prints a JSON line whenever the song or state changes.
 *
 * Nothing is stored: the song only goes to the clock windows over IPC.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { parseNowPlayingLine, type NowPlaying } from '../shared/extras';

const MAC_APPS: { process: string; name: string }[] = [
  { process: 'Music', name: 'Music' },
  { process: 'Spotify', name: 'Spotify' },
];

const macScript = (app: string) => `
tell application "${app}"
  if player state is playing then
    set s to "playing"
  else
    set s to "paused"
  end if
  try
    return "${app}" & tab & s & tab & (name of current track) & tab & (artist of current track)
  on error
    return ""
  end try
end tell`;

const WINDOWS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$last = ''
while ($true) {
  $line = '{}'
  $s = $mgr.GetCurrentSession()
  if ($s) {
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $line = (@{ app = $s.SourceAppUserModelId; title = $p.Title; artist = $p.Artist; status = [string]$s.GetPlaybackInfo().PlaybackStatus } | ConvertTo-Json -Compress)
  }
  if ($line -ne $last) { [Console]::Out.WriteLine($line); [Console]::Out.Flush(); $last = $line }
  Start-Sleep -Seconds 3
}`;

const run = (cmd: string, args: string[]) =>
  new Promise<string>((resolve) => {
    execFile(cmd, args, { timeout: 4000, windowsHide: true }, (err, stdout) => resolve(err ? '' : String(stdout)));
  });

export class NowPlayingReader extends EventEmitter {
  private current: NowPlaying | null = null;
  private timer: NodeJS.Timeout | null = null;
  private child: ChildProcess | null = null;
  private running = false;

  get value() {
    return this.current;
  }

  setEnabled(on: boolean) {
    if (on === this.running) return;
    this.running = on;
    if (on) this.start();
    else this.stop();
  }

  private set(np: NowPlaying | null) {
    if (JSON.stringify(np) === JSON.stringify(this.current)) return;
    this.current = np;
    this.emit('change', np);
  }

  private start() {
    if (process.platform === 'darwin') {
      const tick = async () => {
        this.set(await readMac());
        if (this.running) this.timer = setTimeout(tick, 5000);
      };
      void tick();
    } else if (process.platform === 'win32') {
      this.spawnWindows();
    }
  }

  private spawnWindows() {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_SCRIPT], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    this.child = child;
    let buf = '';
    child.stdout?.on('data', (d: Buffer) => {
      buf += d.toString('utf8');
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        this.set(parseNowPlayingLine(line));
      }
    });
    child.on('exit', () => {
      if (this.child === child) this.child = null;
      // Restart after a crash, but not in a tight loop.
      if (this.running) this.timer = setTimeout(() => this.running && this.spawnWindows(), 30_000);
    });
  }

  private stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.child?.kill();
    this.child = null;
    this.set(null);
  }
}

/** The first running player that's playing; otherwise a paused one (shown as nothing). */
async function readMac(): Promise<NowPlaying | null> {
  let paused: NowPlaying | null = null;
  for (const app of MAC_APPS) {
    const pid = (await run('/usr/bin/pgrep', ['-x', app.process])).trim();
    if (!pid) continue; // never launch a player just to ask it
    const np = parseNowPlayingLine(await run('/usr/bin/osascript', ['-e', macScript(app.name)]));
    if (np?.playing) return np;
    paused ??= np;
  }
  return paused;
}

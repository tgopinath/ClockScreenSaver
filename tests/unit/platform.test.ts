import { describe, expect, it } from 'vitest';
import { parsePmsetBlocker } from '../../src/shared/pmset';
import { parseScrArgs } from '../../src/shared/scrArgs';

describe('Windows .scr arguments', () => {
  const exe = 'C:\\Users\\a\\ChronoScreen.scr';
  it.each([
    [['x', '/s'], 'screensaver', null],
    [['x', '/S'], 'screensaver', null],
    [['x', '-s'], 'screensaver', null],
    [['x', '/c'], 'configure', null],
    [['x', '/c:1234'], 'configure', '1234'],
    [['x', '/p', '5678'], 'preview', '5678'],
    [['x', '/P:5678'], 'preview', '5678'],
    [['x', '--inspect', '/s'], 'screensaver', null],
  ])('%j → %s', (argv, mode, hwnd) => expect(parseScrArgs(argv as string[], exe)).toEqual({ mode, hwnd }));
  it('no args on a .scr means configure; on the .exe means normal app', () => {
    expect(parseScrArgs(['x'], exe).mode).toBe('configure');
    expect(parseScrArgs(['x'], 'C:\\ChronoScreen.exe').mode).toBe('none');
  });
});

describe('macOS display-sleep assertions', () => {
  const sample = `Assertion status system-wide:
   PreventUserIdleDisplaySleep    1
   PreventUserIdleSystemSleep     1
Listed by owning process:
   pid 412(coreaudiod): [0x000] 00:10:02 PreventUserIdleSystemSleep named: "com.apple.audio"
   pid 931(QuickTime Player): [0x001] 00:02:11 PreventUserIdleDisplaySleep named: "Playing video"`;
  it('names the process keeping the display awake', () => {
    expect(parsePmsetBlocker(sample, 1)).toBe('QuickTime Player is keeping the display awake');
  });
  it('ignores ourselves and idle systems', () => {
    expect(parsePmsetBlocker(sample, 931)).toBeNull();
    expect(parsePmsetBlocker(sample.replace('PreventUserIdleDisplaySleep    1', 'PreventUserIdleDisplaySleep    0'), 1)).toBeNull();
  });
});

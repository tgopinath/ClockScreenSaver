/** Parse `pmset -g assertions`: name of another process preventing display sleep, or null. */
export function parsePmsetBlocker(output: string, ownPid: number): string | null {
  const summary = /^\s*PreventUserIdleDisplaySleep\s+(\d+)/m.exec(output);
  if (!summary || summary[1] === '0') return null;
  const re = /pid (\d+)\(([^)]+)\):.*PreventUserIdleDisplaySleep/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(output))) {
    if (Number(m[1]) !== ownPid) return `${m[2]} is keeping the display awake`;
  }
  return null;
}

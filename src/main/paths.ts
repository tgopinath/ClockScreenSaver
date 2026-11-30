import { app } from 'electron';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

export const isDev = !app.isPackaged && !!process.env.VITE_DEV_SERVER_URL;

export function preloadPath(): string {
  return path.join(__dirname, '..', 'preload', 'index.js');
}

/** URL of the renderer with the given query (dashboard or saver mode). */
export function rendererUrl(query: Record<string, string>): string {
  const qs = new URLSearchParams(query).toString();
  if (isDev) return `${process.env.VITE_DEV_SERVER_URL}?${qs}`;
  const file = path.join(__dirname, '..', 'renderer', 'index.html');
  return `${pathToFileURL(file).href}?${qs}`;
}

/** Folder holding build-time assets (icons). Inside the app bundle when packaged. */
export function assetPath(...parts: string[]): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'assets', ...parts)
    : path.join(__dirname, '..', '..', 'build', ...parts);
}

/**
 * Automated tests set CHRONOSCREEN_HEADLESS_TEST=1: no window is ever shown, there is no
 * tray or Dock icon, and the global input watcher is off (so nothing appears on, or reacts
 * to, the screens of the machine running the tests).
 */
export const headlessTest = process.env.CHRONOSCREEN_HEADLESS_TEST === '1';

// storage.js: localStorage that is allowed to be missing.
const PREFIX = 'wizardic-quest:';
let enabled = true;
export function disableSaves() { enabled = false; }
export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  if (!enabled) return;
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode: play on without saves */ }
}

// Remembers small things on this device only. The game works without it.
const KEY = "econ-sim:";
export function load<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(KEY + key); return s === null ? fallback : JSON.parse(s); } catch { return fallback; }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(KEY + key, JSON.stringify(value)); } catch { /* private browsing, or storage is off */ }
}

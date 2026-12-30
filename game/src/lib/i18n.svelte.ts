import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import { load, save } from "./store.ts";

export type Lang = "en" | "fr";
const words: Record<Lang, Record<string, string>> = { en, fr };
const first: Lang = typeof navigator !== "undefined" && navigator.language?.startsWith("fr") ? "fr" : "en";
let lang = $state<Lang>(load<Lang>("lang", first));

export const i18n = {
  get lang() { return lang; },
  set lang(l: Lang) { lang = l; save("lang", l); if (typeof document !== "undefined") document.documentElement.lang = l; },
};
/** Interface words. {name} in the text is filled from vars. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const s = words[lang][key];
  if (s === undefined) return key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
export const has = (key: string) => key in words[lang];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function num(v: number, digits = 1, sign = false): string {
  const r = Number(v.toFixed(digits)) || 0;
  return new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: sign ? "exceptZero" : "auto" }).format(r).replace("-", "\u2212");
}
export const pct = (v: number, digits = 1, sign = false) => num(v, digits, sign) + (lang === "fr" ? "\u00a0%" : "%");

import data from "../../../lexicon/concepts.json";
import en from "../../../lexicon/en.json";
import fr from "../../../lexicon/fr.json";
import type { LevelText } from "./types.ts";
import { cap, has, i18n, t } from "./i18n.svelte.ts";

export interface Entry { name: string; label?: string; short: string; more: string; note?: string; jargon?: { term: string; means: string }[]; wikipedia?: string }
type Words = { concepts: Record<string, Entry>; links: Record<string, string> };
const words = { en, fr } as unknown as Record<string, Words>;
export const concepts = data.concepts as { id: string; level: number }[];
export const conceptLinks = data.links as { from: string; to: string; push: "up" | "down" | "steady"; level?: number }[];
export const conceptLevel = (id: string) => concepts.find((c) => c.id === id)?.level ?? 1;
export const entry = (id: string): Entry | undefined => words[i18n.lang].concepts[id];
export const wiki = (e: Entry) => e.wikipedia && `https://${i18n.lang}.wikipedia.org/wiki/${encodeURIComponent(e.wikipedia)}`;
/** The one fixed sentence that says why a link exists. */
export const linkText = (from: string, to: string) => words[i18n.lang].links[`${from}>${to}`] ?? (has(`link.${from}>${to}`) ? t(`link.${from}>${to}`) : "");
/** A part's name on the board and everywhere else. Level texts say "unemployment", so the board does too. */
export const label = (id: string) => { const e = entry(id); return cap(e ? (id === "unemployment" ? e.name : e.label ?? e.name) : t(`part.${id}`)); };

export type Piece = string | { id: string; words: string };
/** Splits "Banks raise [[loan-cost|prices]]." into text and concept mentions. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push({ id: m[1], words: m[2] ?? entry(m[1])?.name ?? m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
/** Why one part pushes on another in this level. */
export const linkWhy = (text: LevelText, from: string, to: string) => { const s = text.shocks[from]; return s ? (to === "spending" && s.linkSpending) || s.link : linkText(from, to); };
/** The text without its concept links. */
export const plain = (text: string) => pieces(text).map((p) => (typeof p === "string" ? p : p.words)).join("");

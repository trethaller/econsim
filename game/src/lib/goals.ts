import { i18n, num, pct, t } from "./i18n.svelte.ts";
import type { Goal, Round } from "./types.ts";

const show = (g: Goal, v: number) => (g.metric === "bondPrice" ? num(v, 0) : pct(v, v % 1 ? 1 : 0));
/** 2025, or "August 1866" when the date is not the start of a year. */
const when = (y: number) => (y % 1 ? new Intl.DateTimeFormat(i18n.lang, { month: "long", year: "numeric" }).format(new Date(Math.floor(y), Math.floor((y % 1) * 12 + 1e-6), 15)) : String(y));
/** "never above 6%, from 2025" */
export function goalWords(g: Goal, round: Round): string {
  const real = round.level.startYear > 100, limits = [g.below, g.above].filter((v) => v !== undefined);
  return limits.map((v) => t(`goal.${g.stat}.${v === g.below ? "below" : "above"}`, { v: show(g, v) })).join(t("comma"))
    + (g.stat !== "end" && g.from - (round.playFrom ?? 0) > 0.5 ? t("goal.from", { y: real ? when(g.from) : t("year", { n: g.from + 1 }) }) : "");
}

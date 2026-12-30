import { num, pct, t } from "./i18n.svelte.ts";
import type { Goal, Round } from "./types.ts";

const show = (g: Goal, v: number) => (g.metric === "bondPrice" ? num(v, 0) : pct(v, v % 1 ? 1 : 0));
/** "never above 6%, from 2025" */
export function goalWords(g: Goal, round: Round): string {
  const real = round.level.startYear > 100, limits = [g.below, g.above].filter((v) => v !== undefined);
  return limits.map((v) => t(`goal.${g.stat}.${v === g.below ? "below" : "above"}`, { v: show(g, v) })).join(t("comma"))
    + (g.stat !== "end" && g.from - (round.playFrom ?? 0) > 0.5 ? t("goal.from", { y: real ? g.from : t("year", { n: g.from + 1 }) }) : "");
}

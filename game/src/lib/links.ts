// What pushes on what, and how hard right now. Every rule here restates one from ../../engine/MODEL.md.
import type { Config } from "../../../engine/src/index.ts";
import type { Snap } from "./parts.ts";
import type { Shock } from "./types.ts";

export interface Link {
  from: string;
  to: string;
  /** rod: at once. pipe: builds up slowly. coins: money that really moves, one coin per 1% of a year's income. */
  kind: "rod" | "pipe" | "coins";
  /** Which way it pushes the far end: above 0 is up. 1 is a full-strength push. */
  push: (s: Snap) => number;
  coins?: (s: Snap) => number;
  /** Only the change in the source counts, not its size. */
  change?: "borrowing" | "recent";
  /** Keeps the far end in place instead of pushing it. */
  steady?: boolean;
}

export function boardLinks(shown: Set<string>, shocks: Shock[], c: Config, levelNumber: number): Link[] {
  const e = c.settings, k = c.shared, all: (Link & { when?: boolean })[] = [], on = (id: string) => shown.has(id);
  const add = (from: string, to: string, kind: Link["kind"], push: Link["push"], o: Partial<Link> & { when?: boolean } = {}) => all.push({ from, to, kind, push, ...o });
  const normalRate = e.neutralRate + e.inflationTarget, loan = on("loan-cost"), real = on("real-interest-rate");

  add("interest-rate", "loan-cost", "rod", (s) => (s.rate - normalRate) / 6);
  add("interest-rate", "real-interest-rate", "rod", (s) => (s.rate - normalRate) / 6);
  add("expectations", "real-interest-rate", "rod", (s) => -(s.expectedInflation - e.inflationTarget) / 6);
  add("interest-rate", "spending", "pipe", (s) => -(s.rate - normalRate) / 5, { when: !loan && !real });
  add("real-interest-rate", "spending", "pipe", (s) => -(s.realRate - e.neutralRate) / 5, { when: !loan });
  add("loan-cost", "spending", "pipe", (s) => (-(s.rate - normalRate) + s.spendingFrom.bankStrain + s.spendingFrom.panic) / 6);
  add("inflation", "spending", "pipe", (s) => (s.expectedInflation - e.inflationTarget) / 6, { when: !real && levelNumber >= 3 });
  add("spending", "unemployment", "pipe", (s) => -s.output / 5);
  add("spending", "gdp-growth", "rod", (s) => (s.gdpGrowth - k.growth) / 5);
  add("spending", "gdp", "rod", (s) => s.output / 5);
  add("unemployment", "inflation", "rod", (s) => s.inflationFrom.overheating / 2.5, { when: c.parts.inflation });
  add("inflation", "expectations", "pipe", (s) => ((1 - s.trust) * (s.inflation - s.expectedInflation)) / 3);
  add("expectations", "inflation", "rod", (s) => (s.expectedInflation - e.inflationTarget) / 6);
  add("inflation", "credibility", "pipe", (s) => { const miss = Math.abs(s.inflation - e.inflationTarget); return -miss / 5; }, { when: c.parts.trust });
  add("credibility", "expectations", "pipe", (s) => s.trust, { steady: true });
  // The budget
  add("stimulus", "spending", "coins", (s) => s.x.spending / 5, { coins: (s) => s.x.spending });
  add("taxes", "spending", "coins", (s) => (-s.x.taxes * k.taxesFelt) / 5, { coins: (s) => -s.x.taxes * k.taxesFelt });
  add("stimulus", "budget-deficit", "rod", (s) => s.x.spending / 5);
  add("taxes", "budget-deficit", "rod", (s) => -s.x.taxes / 5);
  add("spending", "budget-deficit", "rod", (s) => (-k.automaticBudget * s.output) / 3);
  add("bank-rescue", "budget-deficit", "rod", (s) => s.x.rescue / 5);
  add("budget-deficit", "public-debt", "pipe", (s) => s.deficit / 6);
  add("interest-rate", "yield", "rod", (s) => (0.3 * (s.rate - normalRate)) / 2);
  add("expectations", "yield", "rod", (s) => ((1 - s.trust) * (s.expectedInflation - e.inflationTarget)) / 4);
  add("yield", "bond", "rod", (s) => (s.bondPrice - 100) / 15);
  // Houses, debt and banks
  const costs = (s: Snap) => s.realRate + s.strainCost + s.panicCost - e.neutralRate;
  add("loan-cost", "house-prices", "pipe", (s) => -costs(s) / 5);
  add("interest-rate", "house-prices", "pipe", (s) => -costs(s) / 5, { when: !loan });
  add("house-prices", "house-prices", "pipe", (s) => (k.trendChasing * s.houseTrend) / 0.15, { change: "recent" });
  add("house-prices", "private-debt", "pipe", (s) => (e.normalDebt * s.housePrice - s.debt) / 15);
  add("private-debt", "spending", "coins", (s) => s.spendingFrom.borrowing / 5, { coins: (s) => s.spendingFrom.borrowing, change: "borrowing" });
  add("private-debt", "bank-capital", "pipe", (s) => -(e.honesty * s.hiddenLosses + k.foresight * e.honesty * s.uncovered) / 3, { when: c.parts.banks });
  add("bank-capital", "loan-cost", "rod", (s) => s.strainCost / 5);
  add("bank-capital", "spending", "pipe", (s) => s.spendingFrom.bankStrain / 5, { when: !loan });
  add("bank-capital", "savers", "pipe", (s) => -s.weakness * (1 - s.backstop) * 2);
  add("savers", "savers", "pipe", (s) => -s.fear * s.danger * 3);
  add("savers", "bank-capital", "pipe", (s) => -s.cashShort * 2.5, { when: !on("cash-shortage") });
  add("savers", "loan-cost", "rod", (s) => s.panicCost / 4);
  add("bank-rescue", "bank-capital", "coins", (s) => s.x.rescue / 4, { coins: (s) => s.x.rescue });
  add("lender-of-last-resort", "savers", "pipe", (s) => s.x.emergencyCash, { when: !on("cash-shortage") });
  add("deposit-guarantee", "savers", "pipe", (s) => s.x.guarantee);

  // Savers wanting their money are only a problem once banks run out of cash.
  add("savers", "cash-shortage", "rod", (s) => s.fear * 1.5);
  add("lender-of-last-resort", "cash-shortage", "rod", (s) => -s.x.emergencyCash);
  add("cash-shortage", "savers", "pipe", (s) => -s.cashShort * (1 - s.backstop) * 2);
  add("cash-shortage", "bank-capital", "pipe", (s) => -s.cashShort * 2.5);
  add("cash-shortage", "spending", "pipe", (s) => s.spendingFrom.panic / 3);

  // An event may share its name with a component, like "savers", but not its links.
  const events = new Set(shocks.map((h) => h.id));
  for (const l of all.splice(0)) if (!events.has(l.from) && !events.has(l.to)) all.push(l);
  for (const h of shocks) {
    if (h.input === "demand") add(h.id, "spending", "coins", (s) => s.x.demand / 5, { coins: (s) => s.x.demand });
    if (h.input === "supply") {
      add(h.id, "inflation", "rod", (s) => s.x.supply / 5);
      add(h.id, "spending", "pipe", (s) => (-k.supplyTax * s.x.supply) / 4);
    }
    if (h.input === "optimism") add(h.id, "house-prices", "pipe", (s) => s.x.optimism / 0.25);
    if (h.input === "scare") add(h.id, "savers", "pipe", (s) => -s.x.scare / 4);
  }
  return all.filter((l) => on(l.from) && on(l.to) && l.when !== false);
}

export interface Loop { id: string; parts: string[]; heat: (s: Snap) => number }
/** Feedback loops worth naming. Each is drawn only when all its parts are on the board. */
export const LOOPS: Loop[] = [
  { id: "price-spiral", parts: ["inflation", "expectations"], heat: (s) => ((1 - s.trust) * Math.abs(s.expectedInflation - 2)) / 4 },
  { id: "credit-squeeze", parts: ["bank-capital", "loan-cost", "house-prices", "private-debt"], heat: (s) => s.strainCost / 4 },
  { id: "panic", parts: ["bank-capital", "savers"], heat: (s) => s.fear * 2.5 },
];

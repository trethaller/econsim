// Where each component sits, as the middle of its card in percent of the board. Levels add components, so most keep their place from one level to the next.
// The player's controls are not here: they always stack in the column on the left.
import type { LeverKey, Shock } from "../lib/types.ts";

type Places = Record<string, [number, number]>;
interface Map { at: Places; shocks: Partial<Record<Shock["input"], [number, number]>>; /** Card size against the design's 172 x 112. */ scale: number }

const SMALL: Map = { scale: 1.36, shocks: { demand: [15, 21], supply: [15, 21] }, at: { spending: [48, 55], unemployment: [84, 55], "gdp-growth": [84, 19] } };
const PRICES: Map = { scale: 1.14, shocks: { demand: [14, 15], supply: [45.5, 50] }, at: {
  spending: [49, 15], unemployment: [84.5, 15], inflation: [84.5, 50], "real-interest-rate": [14, 50], expectations: [47.5, 85], credibility: [89, 85], // Only on boards where the player just watches.
  "interest-rate": [14, 15],
} };
const FALLING: Map = { scale: 1.14, shocks: { demand: [47, 85], supply: [86, 85] }, at: { "gdp-growth": [47, 15], spending: [47, 50], unemployment: [86, 15], inflation: [86, 50] } };
const BUDGET: Map = { scale: 1.14, shocks: { demand: [47, 15], supply: [47, 15] }, at: { spending: [47, 50], unemployment: [86, 15], inflation: [86, 50], "budget-deficit": [47, 85], "public-debt": [86, 85] } };
const BONDS: Map = { scale: 1.14, shocks: { supply: [86, 85], demand: [86, 85] }, at: { yield: [42, 15], bond: [86, 15], expectations: [42, 50], inflation: [86, 50], credibility: [42, 85] } };
const CREDIT: Map = { scale: 1, shocks: { optimism: [90.5, 13], scare: [12, 65] }, at: {
  savers: [11.5, 36], "bank-capital": [35, 13], "loan-cost": [35, 49], "private-debt": [58.5, 13], "house-prices": [58.5, 49], inflation: [90.5, 49], spending: [58.5, 86], unemployment: [90.5, 86], gdp: [58.5, 13], "gdp-growth": [58.5, 13], "interest-rate": [11.5, 49],
} };
const RUN: Map = { scale: 1.14, shocks: { scare: [86, 15] }, at: { savers: [86, 50], "cash-shortage": [49, 50], "bank-capital": [49, 15], spending: [49, 85], unemployment: [86, 85], "loan-cost": [14, 50] } };

export function pick(ids: string[]): Map {
  const has = (id: string) => ids.includes(id);
  return has("cash-shortage") ? RUN : has("house-prices") || has("bank-capital") || has("private-debt") ? CREDIT : has("bond") || has("yield") ? BONDS : has("budget-deficit") || has("public-debt") ? BUDGET : has("inflation") ? (has("gdp-growth") ? FALLING : PRICES) : SMALL;
}
export function place(map: Map, ids: string[], shocks: Shock[]): Places {
  const out: Places = {};
  for (const h of shocks) if (map.shocks[h.input]) out[h.id] = map.shocks[h.input]!;
  for (const id of ids) if (map.at[id]) out[id] = map.at[id];
  // Anything a map doesn't foresee goes in the emptiest spot.
  for (const id of ids) if (!out[id]) {
    let best: [number, number] = [50, 50], far = -1;
    for (let x = 12; x <= 88; x += 4) for (let y = 13; y <= 87; y += 4) { const d = Math.min(99, ...Object.values(out).map(([a, b]) => Math.hypot((a - x) * 0.8, b - y))); if (d > far) { far = d; best = [x, y]; } }
    out[id] = best;
  }
  return out;
}
/** Top to bottom in the control column. This order keeps the links on the 2008 board from crossing. */
export const ORDER: LeverKey[] = ["rescue", "emergencyCash", "guarantee", "rate", "spending", "taxes"];

type Side = "l" | "r" | "t" | "b";
/** Links that should leave or arrive on a given side, where the nearest side would run into something. */
export const SIDES: Record<string, [Side, Side]> = {
  "spending>unemployment": ["r", "l"], "spending>gdp-growth": ["t", "l"], "spending>gdp": ["r", "r"], "loan-cost>spending": ["b", "l"], "interest-rate>spending": ["b", "l"], "bank-capital>spending": ["l", "l"], "bank-capital>house-prices": ["b", "l"],
  "private-debt>spending": ["r", "r"], "inflation>spending": ["l", "r"], "savers>bank-capital": ["r", "l"], "bank-capital>savers": ["l", "t"],
};
export type { Side };

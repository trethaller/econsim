// The board's components: which engine number each one shows, and with which instrument.
import { INPUTS, normalState, readings } from "../../../engine/src/index.ts";
import type { Config, Inputs, Readings, State } from "../../../engine/src/index.ts";
import type { Controls, LeverKey, Limit, Metric } from "./types.ts";

/** One moment of a run. `x` is everything pushing from outside, and `controls` is what the player has set. */
export type Snap = State & Readings & { year: number; bondPrice: number; x: Inputs; controls: Controls; used: LeverKey[] };
export type Kind = "knob" | "switch" | "needle" | "tank" | "pie";

export interface Part {
  id: string;
  kind: Kind;
  icon: string;
  value: (s: Snap) => number;
  /** Where it settles when nothing disturbs it. */
  normal: number;
  /** Fixed ends of the scale. They never change between levels. */
  range: [number, number];
  /** Distance from normal that fills a small chart. */
  swing: number;
  digits: number;
  sign?: boolean;
  unit?: string;
  /** Where the value is heading if every push stays as it is. */
  aim?: (s: Snap) => number;
  reacts?: 1 | 2 | 3 | 4;
  lever?: LeverKey;
  metric?: Metric;
  /** What an outside event pushes on. */
  shock?: "demand" | "supply" | "optimism" | "scare";
  step?: number;
  /** How far the player may turn it. */
  limits?: [number, number];
}

export const CONCEPT: Record<Metric, string> = {
  rate: "interest-rate", output: "spending", unemployment: "unemployment", inflation: "inflation", expectedInflation: "expectations", realRate: "real-interest-rate",
  borrowingRate: "loan-cost", housePrice: "house-prices", debt: "private-debt", cushion: "bank-capital", cashShort: "cash-shortage", fear: "savers", trust: "credibility",
  bondYield: "yield", bondPrice: "bond", deficit: "budget-deficit", publicDebt: "public-debt", gdp: "gdp", gdpGrowth: "gdp-growth",
};
export const LEVER_PART: Record<LeverKey, string> = { rate: "interest-rate", spending: "stimulus", taxes: "taxes", rescue: "bank-rescue", guarantee: "deposit-guarantee", emergencyCash: "lender-of-last-resort" };

export function normalSnap(c: Config): Snap {
  const s = normalState(c);
  return { ...s, ...readings(s, { ...INPUTS }, c), year: 0, bondPrice: 100, x: { ...INPUTS }, controls: { rate: null, spending: 0, taxes: 0, rescue: 0, guarantee: 0, emergencyCash: 0 }, used: [] };
}

export function metricPart(m: Metric, c: Config, start: Snap): Part {
  const n = normalSnap(c), e = c.settings, k = c.shared;
  const base = { id: CONCEPT[m], icon: CONCEPT[m], metric: m, digits: 1 };
  const raw = (s: Snap) => s[m as keyof Snap] as number;
  const jobless = (output: number) => (output > 0 ? e.normalUnemployment * Math.exp((-k.jobsPerOutput * output) / e.normalUnemployment) : e.normalUnemployment - k.jobsPerOutput * output);
  switch (m) {
    case "rate": return { ...base, kind: "knob", value: raw, normal: n.rate, range: [0, 20], swing: 5, lever: "rate", step: 0.25 };
    case "output": return { ...base, kind: "needle", value: raw, normal: 0, range: [-10, 10], swing: 6, sign: true, unit: "vs-normal", aim: (s) => s.outputTarget, reacts: 2 };
    case "unemployment": return { ...base, kind: "pie", value: raw, normal: e.normalUnemployment, range: [0, 100], swing: 3, unit: "of-workers", aim: (s) => jobless(s.output), reacts: 3 };
    case "inflation": return { ...base, kind: "needle", value: raw, normal: e.inflationTarget, range: [-2, 14], swing: 5, reacts: 4 };
    case "expectedInflation": return { ...base, kind: "needle", value: raw, normal: e.inflationTarget, range: [-2, 14], swing: 5, aim: (s) => s.trust * e.inflationTarget + (1 - s.trust) * s.inflation, reacts: 2 };
    case "realRate": return { ...base, kind: "needle", value: raw, normal: e.neutralRate, range: [-8, 12], swing: 5, reacts: 4 };
    case "borrowingRate": return { ...base, kind: "needle", value: raw, normal: n.rate, range: [0, 20], swing: 5, reacts: 4 };
    case "housePrice": return { ...base, kind: "tank", value: (s) => 100 * s.housePrice, normal: 100, range: [50, 150], swing: 35, digits: 0, unit: "of-normal", reacts: 1,
      aim: (s) => 100 * Math.exp(-k.houseRateEffect * (s.realRate + s.strainCost + s.panicCost - e.neutralRate) + k.trendChasing * (s.houseTrend + s.x.optimism)) };
    case "debt": return { ...base, kind: "tank", value: raw, normal: e.normalDebt, range: [0.4 * e.normalDebt, 1.6 * e.normalDebt], swing: 25, digits: 0, unit: "of-gdp", aim: (s) => e.normalDebt * s.housePrice, reacts: 1 };
    // Lenders count the losses they can see coming, so the board does too.
    case "cushion": return { ...base, kind: "tank", value: (s) => 100 * (1 - s.weakness), normal: 100, range: [0, 125], swing: 60, digits: 0, unit: "of-healthy", reacts: 1 };
    case "cashShort": return { ...base, kind: "tank", icon: "cash-or-broke", value: (s) => 100 * s.cashShort, normal: 0, range: [-6, 100], swing: 50, digits: 0, unit: "of-savings", reacts: 4 };
    case "fear": return { ...base, kind: "tank", value: (s) => 100 * (1 - s.fear), normal: 100, range: [0, 118], swing: 50, digits: 0, unit: "staying", reacts: 3 };
    case "trust": return { ...base, kind: "tank", value: (s) => 100 * s.trust, normal: 100, range: [0, 118], swing: 60, digits: 0, unit: "of-people", reacts: 1,
      aim: c.parts.trust ? (s) => 100 / (1 + ((s.inflation - e.inflationTarget) / k.trustTolerance) ** 2) : undefined };
    case "bondYield": return { ...base, kind: "needle", value: raw, normal: start.bondYield, range: [0, 14], swing: 3, reacts: 4 };
    case "bondPrice": return { ...base, kind: "needle", value: raw, normal: 100, range: [60, 140], swing: 20, digits: 0, unit: "price", reacts: 4 };
    case "deficit": return { ...base, kind: "needle", value: raw, normal: start.deficit, range: [-8, 12], swing: 4, unit: "of-gdp", reacts: 4 };
    case "publicDebt": return { ...base, kind: "tank", value: raw, normal: start.publicDebt, range: [0, 100], swing: 25, digits: 0, unit: "of-gdp", reacts: 1 };
    case "gdpGrowth": return { ...base, kind: "needle", value: raw, normal: k.growth, range: [-8, 12], swing: 5, reacts: 4 };
    case "gdp": return { ...base, kind: "tank", value: raw, normal: 100, range: [40, 200], swing: 40, digits: 0, unit: "of-start", reacts: 1 };
  }
}
/** Spending and taxes turn within the limits a level sets. The other levers are on or off. */
export function leverPart(l: Exclude<LeverKey, "rate">, limit?: Limit): Part {
  const id = LEVER_PART[l], base = { id, icon: id, normal: 0, digits: 1, lever: l, value: (s: Snap) => s.controls[l] };
  if (l === "spending" || l === "taxes") return { ...base, kind: "knob", range: [-5, 5], swing: 5, sign: true, step: 0.5, limits: [limit?.min ?? 0, limit?.value ?? 5] };
  return { ...base, kind: "switch", range: [0, 1], swing: l === "rescue" ? 4 : 1 };
}
export function shockPart(id: string, input: "demand" | "supply" | "optimism" | "scare", icon: string): Part {
  icon = { spending: "slump", house: "boom", shipping: "shortage", machine: "goods" }[icon] ?? icon;
  const f = input === "optimism" ? 100 : 1, r = { demand: 8, supply: 8, optimism: 40, scare: 5 }[input];
  return { id, icon, kind: "needle", value: (s) => f * s.x[input], normal: 0, range: [-r, r], swing: r, digits: input === "demand" || input === "supply" ? 1 : 0, sign: true, shock: input, unit: { demand: "on-spending", supply: "on-prices", optimism: undefined, scare: undefined }[input] };
}

/** Position on a scale from -1 (low end) to 1 (high end), with normal in the middle. Stretched near normal so small moves stay visible. */
export function toDial(p: Pick<Part, "range" | "normal">, v: number): number {
  const [lo, hi] = p.range, m = p.normal, even = Math.abs(hi - m - (m - lo)) < 1e-6 ? 1 : 0.6;
  const q = v < m ? -((m - v) / (m - lo)) : Math.pow((v - m) / (hi - m), even);
  return Math.max(-1, Math.min(1, q));
}
export function fromDial(p: Pick<Part, "range" | "normal">, q: number): number {
  const [lo, hi] = p.range, m = p.normal, even = Math.abs(hi - m - (m - lo)) < 1e-6 ? 1 : 0.6;
  return q < 0 ? m + q * (m - lo) : m + Math.pow(q, 1 / even) * (hi - m);
}
/** How full a tank is drawn, 0 to 1. */
export const fill = (p: Pick<Part, "range">, v: number) => Math.max(0.04, Math.min(0.97, (v - p.range[0]) / (p.range[1] - p.range[0])));

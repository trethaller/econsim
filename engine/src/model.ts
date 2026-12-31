// The economy model. Pure functions, no dependencies. Read MODEL.md for the rules in plain words.
// Units: percent, percent of GDP, and years, unless a comment says otherwise.

/** Numbers shared by every level. Never change one of these to make a single case fit. */
export const SHARED = {
  // Spending and jobs
  rateEffect: 1.0, // 1 point on real borrowing costs lowers spending by 1%, in the long run
  spendingSpeed: 1.0, // spending adjusts over about a year
  overtime: 10.0, // however hard it is pushed, the economy can't produce much more than 10% above normal
  jobsPerOutput: 0.5, // 1% less output costs half a point of unemployment. Above normal, the last jobless are the hardest to hire
  jobsSpeed: 2.0, // jobs follow output about 6 months later
  // Inflation and trust
  overheating: 0.4, // half a point less unemployment (1% more output) adds 0.4 points to inflation
  wageStickiness: 0.2, // in a slump that effect fades to a fifth as expected inflation nears zero
  supplyTax: 0.5, // each point of supply shock also takes 0.5% off spending
  expectationSpeed: 1.0, // expectations adjust over about a year
  trustSpeed: 0.25, // trust is won or lost over about 4 years
  trustTolerance: 1.0, // missing the target by 1 point pulls trust toward one half
  // Central bank
  rateSpeed: 2.0, // a central bank following a rule moves over about 6 months
  rateFloor: 0.0,
  // Houses and debt (part: debt)
  houseRateEffect: 0.07, // 1 point on borrowing costs lowers the price buyers will pay by about 7%
  trendChasing: 1.5, // how strongly buyers extrapolate recent price rises
  houseSpeed: 0.5, // prices adjust over about 2 years
  houseMemory: 1.0, // buyers judge the trend over about a year
  borrowSpeed: 0.5, // households move to the debt their homes support over about 2 years
  spentShare: 0.5, // half of new borrowing is spent
  // Banks (part: banks)
  lossRate: 0.12, // share of debt not covered by homes that goes bad each year
  cushionShare: 0.07, // a healthy bank cushion is 7% of normal debt
  rebuildSpeed: 0.5, // banks rebuild a lost cushion over about 2 years. Money above a healthy cushion stays there
  strainCost: 8.0, // extra borrowing cost, in points, when the cushion is gone
  creditReliance: 1.2, // how much bank trouble hurts spending, per 100% of GDP of normal debt
  foresight: 0.06, // years of honest accounting lenders look ahead: they count this much of uncovered debt, times honesty, as already lost
  // Panic (part: panic). Spreads like an infection: fear takes off when it spreads faster than it fades.
  panicSpread: 12.0, // how fast fear passes on when banks look doomed, per year
  panicFade: 3.0, // fear fades over about 4 months when banks look sound
  panicSeed: 0.01, // a few people always check first
  hoarding: 0.1, // a bank that can't pay stops lending and turns repaid loans into cash, closing about 10% of the gap a year
  relending: 0.5, // once people calm down, banks lend that cash out again over about 2 years
  panicCost: 6.0, // extra borrowing cost, in points, when banks have no cash at all
  fireSale: 0.02, // share of loan value lost each year through forced sales when banks have no cash at all
  // Readouts: nothing in the economy above reacts to these
  growth: 2.0, // how fast the economy's capacity normally grows
  zombieDrag: 0.1, // points of growth lost for each 1% of GDP in bad loans that banks keep hidden (part: banks)
  bondHorizon: 3.0, // savers expect rates to drift back to normal over about 3 years
  taxesFelt: 0.5, // people cut spending by half of a tax rise and save less for the rest
  automaticBudget: 0.35, // 1% less output adds this much to the yearly deficit
};
export type Shared = typeof SHARED;

/** What makes one economy different from another. */
export const SETTINGS = {
  neutralRate: 2.0, // real interest rate that neither speeds up nor slows down the economy
  inflationTarget: 2.0,
  normalUnemployment: 5.0,
  normalDebt: 70.0, // private debt in normal times, % of GDP (part: debt)
  honesty: 2.0, // how fast banks admit bad loans, per year: 2 is about six months, 0.2 is about five years (part: banks)
  backstop: 0.0, // share of deposits and short-term funding that is guaranteed, 0 to 1 (part: panic)
  cashShare: 0.1, // share of deposits banks can pay out on demand, 0 to 1 (part: panic)
};
export type Settings = typeof SETTINGS;

/** Spending and jobs always run. Each part adds rules, and banks need debt, panic needs banks. */
export const PARTS = { inflation: true, trust: false, debt: false, banks: false, panic: false };
export type Parts = typeof PARTS;

export interface Config { shared: Shared; settings: Settings; parts: Parts }

export function configure(o: { settings?: Partial<Settings>; parts?: Partial<Parts>; shared?: Partial<Shared> } = {}): Config {
  const c = { shared: merge(SHARED, o.shared, "shared"), settings: merge(SETTINGS, o.settings, "settings"), parts: merge(PARTS, o.parts, "parts") };
  if (c.parts.banks && !c.parts.debt) throw new Error("The banks part needs the debt part");
  if (c.parts.panic && !c.parts.banks) throw new Error("The panic part needs the banks part");
  if (c.parts.debt && !(c.settings.normalDebt > 0)) throw new Error("The debt part needs normalDebt above 0");
  if (c.parts.trust && !c.parts.inflation) throw new Error("The trust part needs the inflation part");
  for (const k of ["backstop", "cashShare"] as const) if (c.settings[k] < 0 || c.settings[k] >= 1) throw new Error(`${k} must be at least 0 and below 1`);
  return c;
}

export function merge<T extends object>(base: T, over: Partial<T> | undefined, what: string): T {
  for (const [k, v] of Object.entries(over ?? {})) {
    if (!(k in base)) throw new Error(`Unknown ${what}: ${k}`);
    if (typeof v !== typeof base[k as keyof T] || Number.isNaN(v)) throw new Error(`Bad value for ${what}: ${k}`);
  }
  return { ...base, ...over };
}

export interface State {
  output: number; // spending above or below what the economy can produce, %
  unemployment: number;
  expectedInflation: number;
  trust: number; // 0 to 1: how much people believe the inflation target
  rate: number; // central bank interest rate
  housePrice: number; // 1 = normal
  houseTrend: number; // price growth buyers have got used to, per year (0.1 = 10%)
  debt: number; // private debt, % of GDP
  cushion: number; // bank capital, % of GDP
  hiddenLosses: number; // bad loans banks have not admitted yet, % of GDP
  fear: number; // 0 to 1: share of depositors and lenders who have fled
  hoard: number; // extra cash banks have built up, as a share of deposits (part: panic)
  publicDebt: number; // % of GDP, a readout
  capacity: number; // what the economy can produce at normal effort, 100 at the start, a readout
}

export function normalState(c: Config): State {
  const s = c.settings;
  return {
    output: 0, unemployment: s.normalUnemployment, expectedInflation: s.inflationTarget, trust: 1,
    rate: s.neutralRate + s.inflationTarget, housePrice: 1, houseTrend: 0,
    debt: c.parts.debt ? s.normalDebt : 0, cushion: c.parts.banks ? healthyCushion(c) : 0, hiddenLosses: 0, fear: 0, hoard: 0, publicDebt: 40, capacity: 100,
  };
}
const healthyCushion = (c: Config) => c.shared.cushionShare * c.settings.normalDebt;

/** How a central bank reacts when nobody is steering it. */
export interface RateRule {
  onInflation: number; // points of rate per point of inflation above target. Below 1 is too timid to win.
  onOutput: number;
  bias: number; // constant added to the rate
}
export const STANDARD_RULE: RateRule = { onInflation: 1.5, onOutput: 0.5, bias: 0 };

/** Everything that reaches the economy from outside during a step. */
export const INPUTS = {
  // Levers
  spending: 0, // extra government spending, % of GDP
  taxes: 0, // tax rise above normal, % of GDP. Negative is a tax cut
  rescue: 0, // public money put into banks, % of GDP per year
  guarantee: 0, // promises depositors their money: raises the backstop to at least this level
  emergencyCash: 0, // lends banks cash to pay this extra share of deposits. A loan, so it refills no cushion
  // Shocks
  demand: 0, // extra private spending, % of GDP
  supply: 0, // a cost shock such as oil, points of inflation
  optimism: 0, // extra house price growth buyers expect, per year (0.1 = 10%)
  scare: 0, // share of depositors frightened per year by news from outside
};
export type Inputs = typeof INPUTS;
/** A number sets the rate directly. A rule lets the central bank steer itself. */
export type Policy = number | RateRule;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Everything that follows from the state right now, including why spending and inflation are where they are. */
export function readings(s: State, x: Inputs, c: Config) {
  const { shared: k, settings: e, parts } = c;
  // Inflation = what people expect + pressure from the job market + cost shocks. Prices follow jobs, so they move last.
  const jobsGap = (e.normalUnemployment - s.unemployment) / k.jobsPerOutput; // as % of output
  const slope = jobsGap > 0 ? 1 : k.wageStickiness + (1 - k.wageStickiness) * clamp(s.expectedInflation / 2, 0, 1);
  const live = parts.inflation ? 1 : 0;
  const inflationFrom = { expectations: s.expectedInflation, overheating: live * k.overheating * slope * jobsGap, supply: live * x.supply };
  const inflation = inflationFrom.expectations + inflationFrom.overheating + inflationFrom.supply;
  // Banks: weak banks make borrowing dearer. Weakness counts the losses people can already see coming, so hiding them works, for a while.
  const borrowing = parts.debt ? k.borrowSpeed * (e.normalDebt * s.housePrice - s.debt) : 0;
  const uncovered = parts.debt ? Math.max(0, s.debt - e.normalDebt * s.housePrice) : 0;
  const healthy = healthyCushion(c);
  const cushionLeft = parts.banks ? Math.max(0, s.cushion - k.foresight * e.honesty * uncovered) / healthy : 1; // 1 = healthy, more = extra money
  const weakness = Math.max(0, 1 - cushionLeft);
  const backstop = Math.max(e.backstop, x.guarantee);
  // Withdrawals beyond the cash at hand leave banks unable to pay, even banks that have lost nothing.
  // cashShort is the share of all deposits that people want back and can't get.
  const cash = Math.min(1, e.cashShare + s.hoard + x.emergencyCash);
  const cashShort = parts.panic ? Math.max(0, s.fear - cash) : 0;
  // The danger depositors see: banks look doomed for either reason, and their own money isn't guaranteed.
  const danger = (1 - (1 - weakness) * (1 - cashShort)) * (1 - backstop);
  const strainCost = k.strainCost * weakness;
  const panicCost = parts.panic ? k.panicCost * cashShort : 0;
  const reliance = parts.debt ? (k.creditReliance * e.normalDebt) / 100 : 0;
  const realRate = s.rate - s.expectedInflation;
  const spendingFrom = {
    interestRate: -k.rateEffect * (realRate - e.neutralRate),
    bankStrain: -k.rateEffect * reliance * strainCost,
    panic: -k.rateEffect * reliance * panicCost,
    borrowing: k.spentShare * borrowing,
    government: x.spending,
    taxes: -k.taxesFelt * x.taxes,
    demand: x.demand,
    supply: -k.supplyTax * x.supply,
  };
  const spendingTarget = Object.values(spendingFrom).reduce((a, b) => a + b, 0);
  const outputTarget = spendingTarget > 0 ? k.overtime * Math.tanh(spendingTarget / k.overtime) : spendingTarget;
  // Readouts
  const deficit = x.spending - x.taxes + x.rescue - k.automaticBudget * s.output + (s.publicDebt * s.rate) / 100;
  const capacityGrowth = k.growth - (parts.banks ? k.zombieDrag * s.hiddenLosses : 0);
  const gdp = s.capacity * (1 + s.output / 100);
  const gdpGrowth = capacityGrowth + k.spendingSpeed * (outputTarget - s.output);
  // A 10-year yield is the average short rate savers expect: today's, drifting back to normal.
  const normalRate = e.neutralRate + s.trust * e.inflationTarget + (1 - s.trust) * s.expectedInflation;
  const bondYield = normalRate + (s.rate - normalRate) * (k.bondHorizon / 10) * (1 - Math.exp(-10 / k.bondHorizon));
  return { deficit, gdp, gdpGrowth, capacityGrowth, bondYield, outputTarget, cashShort, danger, inflation, inflationFrom, realRate, borrowing, uncovered, cushionLeft, weakness, backstop, strainCost, panicCost, borrowingRate: s.rate + strainCost + panicCost, spendingTarget, spendingFrom };
}
export type Readings = ReturnType<typeof readings>;

export function ruleRate(rule: RateRule, s: State, inflation: number, c: Config): number {
  const e = c.settings;
  return e.neutralRate + e.inflationTarget + rule.onInflation * (inflation - e.inflationTarget) + rule.onOutput * s.output + rule.bias;
}

/** Moves the economy forward by dt years. Keep dt at 1/48 or smaller. */
export function step(state: State, x: Inputs, policy: Policy, c: Config, dt: number): State {
  const { shared: k, settings: e, parts } = c;
  const s = typeof policy === "number" ? { ...state, rate: Math.max(k.rateFloor, policy) } : state;
  const r = readings(s, x, c);
  const n = { ...s };
  n.output += dt * k.spendingSpeed * (r.outputTarget - s.output);
  const normal = e.normalUnemployment;
  const jobless = s.output > 0 ? normal * Math.exp((-k.jobsPerOutput * s.output) / normal) : normal - k.jobsPerOutput * s.output;
  n.unemployment += dt * k.jobsSpeed * (jobless - s.unemployment);
  if (parts.inflation) n.expectedInflation += dt * k.expectationSpeed * (s.trust * e.inflationTarget + (1 - s.trust) * r.inflation - s.expectedInflation);
  if (parts.trust) {
    const deserved = 1 / (1 + ((r.inflation - e.inflationTarget) / k.trustTolerance) ** 2);
    n.trust += dt * k.trustSpeed * (deserved - s.trust);
  }
  if (typeof policy !== "number") {
    n.rate += dt * k.rateSpeed * (Math.max(k.rateFloor, ruleRate(policy, s, r.inflation, c)) - s.rate);
  }
  if (parts.debt) {
    const costs = r.realRate + r.strainCost + r.panicCost - e.neutralRate;
    const wanted = Math.exp(-k.houseRateEffect * costs + k.trendChasing * (s.houseTrend + x.optimism));
    const rise = k.houseSpeed * (wanted - s.housePrice);
    n.housePrice += dt * rise;
    n.houseTrend += dt * k.houseMemory * (rise / s.housePrice - s.houseTrend);
    const defaults = parts.banks ? k.lossRate * r.uncovered : 0;
    n.debt += dt * (r.borrowing - defaults - (s.debt * (r.inflation - e.inflationTarget)) / 100);
    if (parts.banks) {
      const admitted = e.honesty * s.hiddenLosses;
      const fireSale = k.fireSale * r.cashShort * s.debt;
      n.hiddenLosses += dt * (defaults - admitted);
      n.cushion = Math.max(0, s.cushion + dt * (k.rebuildSpeed * Math.max(0, healthyCushion(c) - s.cushion) - admitted - fireSale + x.rescue));
    }
    if (parts.panic) {
      const catching = k.panicSpread * r.danger * (k.panicSeed + s.fear) + x.scare;
      n.hoard += dt * (k.hoarding * r.cashShort - k.relending * (1 - s.fear) * s.hoard);
      n.fear = clamp(s.fear + dt * (catching * (1 - s.fear) - k.panicFade * (1 - r.danger) * s.fear), 0, 1);
    }
  }
  n.publicDebt += dt * (r.deficit - (s.publicDebt * (r.inflation + r.capacityGrowth)) / 100);
  n.capacity += (dt * s.capacity * r.capacityGrowth) / 100;
  return n;
}

/** Price of a 10-year bond with face value 100 that pays `coupon` a year. When yields rise, it falls. */
export function bondPrice(coupon: number, bondYield: number): number {
  const v = (1 + bondYield / 100) ** -10;
  return bondYield === 0 ? 100 + 10 * coupon : (coupon * (1 - v)) / (bondYield / 100) + 100 * v;
}

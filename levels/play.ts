// What the app needs to play and score each level. The words are in text/en.json and text/fr.json, under the same ids.
// Levels are data only: no level changes a rule or a shared number of the engine. Test with: node check.ts
import { cases, without, STANDARD_RULE } from "../engine/src/index.ts";
import type { Level, Point } from "../engine/src/index.ts";

export type Lever = "rate" | "spending" | "taxes" | "rescue" | "guarantee" | "emergencyCash";
/** Numeric fields of an engine Point. "price level" and the like are not included: only what the engine reports. */
export type Metric = { [K in keyof Point]: Point[K] extends number ? K : never }[keyof Point];
/** Limits are in the units the board shows, so cashShort is in % of savings. */
export interface Goal { metric: Metric; stat: "max" | "min" | "end"; from: number; to: number; above?: number; below?: number }
export interface Round {
  id: string;
  level: Level;
  playFrom: number;
  /** hold: the rate stays where the player leaves it, starting at startRate. A level with its own policy follows that until playFrom. auto: the level's own central bank steers until the player touches the knob. */
  rate: "hold" | "auto";
  startRate?: number;
  /** No levers and no goals: a round to watch, after the prediction. */
  levers: Lever[];
  /** A lever is a switch at `value`. With `years` it turns itself off after that long. With `min` it is a slider from min to value. */
  leverLimits?: Partial<Record<Lever, { value: number; years?: number; min?: number }>>;
  gauges: Metric[];
  shocks: { id: string; input: "demand" | "supply" | "optimism" | "scare"; icon: string }[];
  news: { id: string; at: number }[];
  goals: Goal[];
  /** Runs to draw behind the player's in the replay. */
  compare: { id: string; level: Level }[];
}
export interface PlayLevel { id: string; act: number; rounds: Round[] }

const town = (name: string, o: Partial<Level>): Level => ({ name, startYear: 0, years: 8, ...o });
type Event = NonNullable<Level["events"]>[number];
type Rates = [from: number, rate: number | "auto"][];
/** The same level played in a given way: rates from given years, plus other levers as events. */
export const played = (level: Level, rates: Rates | null, ...events: Event[]): Level => ({
  ...level,
  ...(rates ? { policy: rates.map(([from, r]) => ({ from, rate: r === "auto" ? STANDARD_RULE : r })) } : {}),
  events: [...(level.events ?? []), ...events],
});
const goal = (metric: Metric, stat: Goal["stat"], from: number, to: number, limit: { above?: number; below?: number }): Goal => ({ metric, stat, from, to, ...limit });

// Act 1: the basics
const slowTap = town("The slow tap", { parts: { inflation: false }, events: [{ from: 0.25, to: 3, demand: -4, note: "main employer cuts back" }] });
const tooHot = town("Too hot", { years: 8, parts: { trust: true }, events: [{ from: 0.25, to: 99, demand: 3, note: "building boom" }] });
const expecting = (e: number) => town(`Town expecting ${e}%`, { years: 4, start: { trust: 0, expectedInflation: e } });

// Act 2: prices and trust
const harvest = { from: 0.5, to: 1.5, supply: 4, note: "bad harvest" };
// Letting the shock pass is the right answer, so someone else has already made the mistake. Otherwise doing nothing would win.
const badHarvest = town("The bad harvest", { parts: { trust: true }, events: [harvest], policy: [{ from: 0, rate: 4 }, { from: 0.6, rate: 8 }] });
const promise = town("The promise", { parts: { trust: true }, start: { trust: 0.1 }, events: [harvest] });
const timid1970s: Level = { ...cases.inflation1979, policy: cases.inflation1979.policy!.slice(0, 1) };
const surge = (demand: number, supply: number) => town("The 2021 surge", {
  startYear: 2020, years: 7, parts: { trust: true }, settings: { normalUnemployment: 4, neutralRate: 0.5 }, start: { rate: 0 },
  events: [{ from: 2021, to: 2022.2, demand, note: "reopening and stimulus" }, { from: 2021.4, to: 2022.7, supply, note: "shortages and energy" }],
});

// Act 3: the limits of the interest rate
const floor = town("The floor", { parts: { trust: true }, settings: { neutralRate: 1 }, events: [{ from: 0.25, to: 4.5, demand: -6, note: "deep slump" }] });
const calmBonds = town("The bond desk", { years: 4, parts: { trust: true } });
const doubtedBonds = { ...promise, name: "The bond desk, when trust goes" };
const falling = (name: string, e: Partial<Event>) => town(name, { settings: { inflationTarget: 0 }, events: [{ from: 0.5, to: 99, ...e }] });
const cheaperGoods = falling("Cheaper goods", { supply: -1 }), weakSpending = falling("Weak spending", { demand: -8 });

// Act 4: banks and debt
const ALL = { trust: true, debt: true, banks: true, panic: true };
const houses = (normalDebt: number, years = 12) => town("Borrowed houses", { years, parts: { trust: true, debt: true, banks: true }, settings: { normalDebt }, events: [{ from: 1, to: 5, optimism: 0.3, note: "house price boom" }] });
const queue = (name: string, cushion: number) => town(name, { parts: ALL, start: { cushion }, events: [{ from: 0.1, to: 0.3, scare: 4, note: "rumour" }] });
const soundBanks = queue("The queue, sound banks", 4.9), brokeBanks = queue("The queue, broke banks", 0.5);
// The Bank stays ready to lend to the end. If that stops after 2 years, a 10% rate leaves the banks weak enough for the panic to return, which did not happen.
const london = town("London 1866", { startYear: 1865, years: 6, parts: ALL, settings: { normalDebt: 50, inflationTarget: 0, neutralRate: 3 }, events: [{ from: 1866.35, to: 1866.55, scare: 4, note: "Overend Gurney fails" }] });
const crisis = without(cases.crisis2008, "rescue", "spending", "guarantee");
const depression = without(cases.depression1929, "guarantee");
const japanHides = cases.japan1990;
const japanAdmits: Level = { ...without(cases.japan1990, "rescue", "spending"), settings: { ...cases.japan1990.settings, honesty: 2 } };

export const levels: PlayLevel[] = [
  { id: "slow-tap", act: 1, rounds: [{ id: "main", level: slowTap, playFrom: 0, rate: "hold", startRate: 4, levers: ["rate"], gauges: ["unemployment"],
    shocks: [{ id: "employer", input: "demand", icon: "employer" }], news: [{ id: "cutback", at: 0.75 }, { id: "recovery", at: 3 }],
    // The factory starts paying less at 0.25 and the news comes at 0.75: cutting at the very start would cancel the shock and hide the delay.
    // Prices are switched off here, so an endless 0% also wins. The next level shows what it costs. A goal against it could not be explained on this board.
    goals: [goal("unemployment", "max", 0, 8, { below: 6.2 })],
    compare: [{ id: "nothing", level: played(slowTap, [[0, 4]]) }, { id: "early", level: played(slowTap, [[0, 4], [0.75, 0], [3, 4]]) }] }] },
  { id: "too-hot", act: 1, rounds: [{ id: "main", level: tooHot, playFrom: 0, rate: "hold", startRate: 4, levers: ["rate"], gauges: ["unemployment", "inflation"],
    shocks: [{ id: "boom", input: "demand", icon: "building" }], news: [{ id: "boom", at: 0.25 }, { id: "mayor", at: 3 }],
    goals: [goal("inflation", "end", 8, 8, { below: 2.5 }), goal("unemployment", "max", 0, 8, { below: 6 })],
    compare: [{ id: "jobs", level: played(tooHot, [[0, 4], [1, 1]]) }, { id: "cool", level: played(tooHot, [[0, 4], [1, 7]]) }] }] },
  { id: "is-5-high", act: 1, rounds: [
    { id: "calm", level: expecting(2), playFrom: 0, rate: "hold", startRate: 5, levers: [], gauges: ["unemployment", "inflation", "expectedInflation", "realRate"], shocks: [], news: [], goals: [], compare: [] },
    { id: "restless", level: expecting(8), playFrom: 0, rate: "hold", startRate: 5, levers: ["rate"], gauges: ["unemployment", "inflation", "expectedInflation", "realRate"], shocks: [], news: [],
      goals: [goal("inflation", "end", 4, 4, { below: 7 }), goal("unemployment", "max", 0, 4, { below: 7.5 })],
      compare: [{ id: "five", level: played(expecting(8), [[0, 5]]) }, { id: "twelve", level: played(expecting(8), [[0, 12]]) }] }] },

  { id: "bad-harvest", act: 2, rounds: [{ id: "main", level: badHarvest, playFrom: 0.75, rate: "hold", startRate: 8, levers: ["rate"], gauges: ["unemployment", "inflation", "expectedInflation"],
    shocks: [{ id: "harvest", input: "supply", icon: "harvest" }], news: [{ id: "harvest", at: 0.5 }, { id: "better", at: 1.5 }],
    goals: [goal("unemployment", "max", 0, 8, { below: 6 }), goal("inflation", "end", 8, 8, { below: 3 })],
    compare: [{ id: "keep", level: badHarvest }, { id: "back", level: played(badHarvest, [[0, 4], [0.6, 8], [0.75, 4]]) }, { id: "late", level: played(badHarvest, [[0, 4], [0.6, 8], [1.5, 4]]) }] }] },
  { id: "promise", act: 2, rounds: [{ id: "main", level: promise, playFrom: 0, rate: "hold", startRate: 4, levers: ["rate"], gauges: ["unemployment", "inflation", "expectedInflation", "trust"],
    shocks: [{ id: "harvest", input: "supply", icon: "harvest" }], news: [{ id: "harvest", at: 0.5 }, { id: "better", at: 1.5 }],
    goals: [goal("inflation", "end", 8, 8, { below: 3 }), goal("unemployment", "max", 0, 8, { below: 6.5 })],
    compare: [{ id: "wait", level: played(promise, [[0, 4]]) }, { id: "act", level: played(promise, [[0, 4], [0.6, 8], [2.6, 5], [4, 4]]) }] }] },
  { id: "seventies", act: 2, rounds: [{ id: "main", level: timid1970s, playFrom: 1979.75, rate: "auto", levers: ["rate"], gauges: ["unemployment", "inflation", "expectedInflation", "trust"],
    shocks: [{ id: "overheating", input: "demand", icon: "spending" }, { id: "oil", input: "supply", icon: "oil" }],
    news: [{ id: "oil-1", at: 1973.75 }, { id: "oil-2", at: 1979 }, { id: "oil-calm", at: 1980.5 }],
    goals: [goal("inflation", "end", 1990, 1990, { below: 4 }), goal("unemployment", "max", 1979.75, 1990, { below: 8 })],
    compare: [{ id: "timid", level: timid1970s }, { id: "history", level: cases.inflation1979 }] }] },
  // The same moves have opposite results: 5% for one year wins only in the first story, for two years only in the second.
  // Both runs start on the same day, so only the length differs. The start date matters less in this model, so the text must not say that acting late fails.
  { id: "surge", act: 2, rounds: (["shortages", "shoppers"] as const).map((id): Round => {
    const l = id === "shortages" ? surge(1.5, 5) : surge(7, 4);
    return { id, level: l, playFrom: 2021, rate: "hold", startRate: 0, levers: ["rate"], gauges: ["unemployment", "inflation", "expectedInflation"],
      shocks: [{ id: "reopening", input: "demand", icon: "spending" }, { id: "shortages", input: "supply", icon: "shipping" }], news: [{ id: "reopening", at: 2021 }, { id: "shortages", at: 2021.4 }, { id: "war", at: 2022.2 }, { id: "easing", at: 2022.7 }],
      goals: [goal("inflation", "max", 2024, 2027, { below: 2.5 }), goal("unemployment", "max", 2021, 2027, { below: 4.8 })],
      compare: [{ id: "short", level: played(l, [[2020, 0], [2021.2, 5], [2022.2, 3]]) }, { id: "long", level: played(l, [[2020, 0], [2021.2, 5], [2023.2, 3]]) }] };
  }) },

  { id: "floor", act: 3, rounds: [{ id: "main", level: floor, playFrom: 0, rate: "hold", startRate: 3, levers: ["rate", "spending", "taxes"], leverLimits: { spending: { value: 3 }, taxes: { value: 3, min: -3 } },
    gauges: ["unemployment", "inflation", "deficit", "publicDebt"], shocks: [{ id: "slump", input: "demand", icon: "spending" }], news: [{ id: "slump", at: 0.25 }, { id: "advice", at: 1.5 }, { id: "recovery", at: 4.5 }],
    goals: [goal("unemployment", "max", 0, 8, { below: 6 }), goal("inflation", "end", 8, 8, { below: 3 })],
    compare: [{ id: "rates", level: played(floor, [[0, 3], [0.5, 0], [4.5, 3]]) }, { id: "spending", level: played(floor, [[0, 3], [0.5, 0], [4.5, 3]], { from: 0.75, to: 4.5, spending: 3 }) }, { id: "tax-rise", level: played(floor, [[0, 3], [0.5, 0], [4.5, 3]], { from: 0.75, to: 4.5, taxes: 2 }) }] }] },
  { id: "bond-desk", act: 3, rounds: [
    { id: "calm", level: calmBonds, playFrom: 0, rate: "hold", startRate: 4, levers: ["rate"], gauges: ["bondPrice", "bondYield", "inflation"], shocks: [], news: [],
      goals: [goal("bondPrice", "max", 0, 4, { above: 104 })], compare: [{ id: "up", level: played(calmBonds, [[0, 4], [1, 8]]) }, { id: "down", level: played(calmBonds, [[0, 4], [1, 1]]) }] },
    { id: "doubt", level: doubtedBonds, playFrom: 0, rate: "hold", startRate: 4, levers: ["rate"], gauges: ["bondPrice", "bondYield", "inflation", "expectedInflation", "trust"],
      shocks: [{ id: "harvest", input: "supply", icon: "harvest" }], news: [{ id: "harvest", at: 0.5 }, { id: "better", at: 1.5 }],
      goals: [goal("bondPrice", "end", 8, 8, { above: 95 })], compare: [{ id: "wait", level: played(doubtedBonds, [[0, 4]]) }, { id: "cut", level: played(doubtedBonds, [[0, 4], [1, 1]]) }, { id: "act", level: played(doubtedBonds, [[0, 4], [0.6, 8], [2.6, 5], [4, 4]]) }] }] },
  { id: "falling-prices", act: 3, rounds: [
    // Only to watch. This town is fine at 2%, and 0% would be a fair choice too: prices stand still and more people work. So no move here is a mistake to score.
    { id: "goods", level: cheaperGoods, playFrom: 0, rate: "hold", startRate: 2, levers: [], gauges: ["unemployment", "inflation", "gdpGrowth"], shocks: [{ id: "machines", input: "supply", icon: "machine" }], news: [{ id: "machines", at: 0.5 }],
      goals: [], compare: [{ id: "cut", level: played(cheaperGoods, [[0, 2], [0.75, 0]]) }] },
    { id: "spending", level: weakSpending, playFrom: 0, rate: "hold", startRate: 2, levers: ["rate", "spending"], leverLimits: { spending: { value: 5 } }, gauges: ["unemployment", "inflation", "gdpGrowth"], shocks: [{ id: "savers", input: "demand", icon: "spending" }], news: [{ id: "savers", at: 0.5 }],
      goals: [goal("unemployment", "max", 0, 8, { below: 6.5 })],
      compare: [{ id: "leave", level: played(weakSpending, [[0, 2]]) }, { id: "help", level: played(weakSpending, [[0, 2], [1, 0]], { from: 1, to: 99, spending: 5 }) }] }] },

  // Spending from the first day to the last wins too, with a lower peak and more public debt. The results show both plans side by side.
  { id: "borrowed-houses", act: 4, rounds: [{ id: "main", level: houses(90), playFrom: 1, rate: "auto", levers: ["rate", "spending"], leverLimits: { spending: { value: 3 } }, gauges: ["unemployment", "inflation", "housePrice", "debt"],
    shocks: [{ id: "optimism", input: "optimism", icon: "house" }], news: [{ id: "boom", at: 1 }, { id: "end", at: 5 }],
    goals: [goal("unemployment", "max", 0, 12, { below: 8 }), goal("inflation", "max", 0, 12, { below: 4 })],
    compare: [{ id: "leave", level: houses(90) }, { id: "low-debt", level: houses(25) }, { id: "spending", level: played(houses(90), null, { from: 6, to: 11, spending: 3 }) }, { id: "always", level: played(houses(90), null, { from: 1, to: 13, spending: 3 }) }] }] },
  // One refill for one year: any time before the cushion runs out wins, and too late the banks have stopped lending. The player has no rate here, because a deep cut
  // just before the slump would also win, so the text must not say that rates never help.
  { id: "cushion", act: 4, rounds: [{ id: "main", level: houses(90, 14), playFrom: 4.5, rate: "auto", levers: ["rescue"], leverLimits: { rescue: { value: 2, years: 1 } }, gauges: ["unemployment", "rate", "borrowingRate", "cushion", "housePrice"],
    shocks: [{ id: "optimism", input: "optimism", icon: "house" }], news: [{ id: "turn", at: 5.5 }, { id: "losses", at: 6.3 }],
    goals: [goal("unemployment", "max", 4.5, 14, { below: 8 })],
    compare: [{ id: "rates", level: houses(90, 14) }, { id: "refill", level: played(houses(90, 14), null, { from: 6.3, to: 7.3, rescue: 2 }) }] }] },
  { id: "queue", act: 4, rounds: ([["sound", soundBanks, 6], ["broke", brokeBanks, 6.5]] as const).map(([id, l, limit]): Round => (
    // Loans have no time limit. With endless loans even broke banks recover in the end, but only after about three years with many jobs lost.
    { id, level: l, playFrom: 0, rate: "auto", levers: ["rate", "emergencyCash", "rescue"], leverLimits: { emergencyCash: { value: 0.8 }, rescue: { value: 4, years: 1 } }, gauges: ["unemployment", "fear", "cashShort", "cushion"],
      shocks: [{ id: "rumour", input: "scare", icon: "rumour" }], news: [{ id: "rumour", at: 0.1 }],
      goals: [goal("unemployment", "max", 0, 8, { below: limit })],
      compare: [{ id: "nothing", level: l }, { id: "cash", level: played(l, null, { from: 0.25, to: 8, emergencyCash: 0.8 }) }, { id: "both", level: played(l, null, { from: 0.25, to: 8, emergencyCash: 0.8 }, { from: 0.25, to: 1.25, rescue: 4 }) }] })) },
  // The Bank must stay ready to lend to the end: with a time limit the panic returns, even in the history run.
  { id: "london-1866", act: 4, rounds: [{ id: "main", level: london, playFrom: 1866.25, rate: "auto", levers: ["rate", "emergencyCash"], leverLimits: { emergencyCash: { value: 0.8 } }, gauges: ["unemployment", "rate", "fear", "cashShort"],
    shocks: [{ id: "overend", input: "scare", icon: "bank" }], news: [{ id: "overend", at: 1866.35 }],
    goals: [goal("unemployment", "max", 1866.25, 1871, { below: 6.6 }), goal("cashShort", "max", 1866.6, 1871, { below: 5 })],
    compare: [{ id: "nothing", level: london }, { id: "history", level: played(london, [[1865, "auto"], [1866.35, 10], [1866.6, "auto"]], { from: 1866.35, to: 1871, emergencyCash: 0.8 }) }, { id: "rate-only", level: played(london, [[1865, "auto"], [1866.35, 10], [1866.6, "auto"]]) }] }] },
  // Target: the model's own peak when it does roughly what was really done. The inflation goal is provisional.
  // Build no lesson on the exact date of a rate cut: the outcome flips at a tipping point that depends on the size of the Lehman scare.
  { id: "crisis-2008", act: 4, rounds: [{ id: "main", level: crisis, playFrom: 2005, rate: "auto", levers: ["rate", "rescue", "guarantee", "spending"], leverLimits: { rescue: { value: 2, years: 1 }, guarantee: { value: 0.9 }, spending: { value: 2, years: 2 } },
    gauges: ["unemployment", "inflation", "borrowingRate", "housePrice", "debt", "cushion", "fear"],
    shocks: [{ id: "optimism", input: "optimism", icon: "house" }, { id: "lehman", input: "scare", icon: "bank" }], news: [{ id: "peak", at: 2006.5 }, { id: "funds", at: 2007.6 }, { id: "lehman", at: 2008.7 }],
    goals: [goal("unemployment", "max", 2005, 2020, { below: 6.7 }), goal("inflation", "max", 2005, 2020, { below: 4 })],
    compare: [{ id: "nothing", level: crisis }, { id: "history", level: cases.crisis2008 }] }] },
  // Capital lasts one year, as in 2008. Helping in the first month wins too: most economists think that help came far too late.
  { id: "depression", act: 4, rounds: [{ id: "main", level: depression, playFrom: 1929.75, rate: "auto", levers: ["rate", "spending", "emergencyCash", "rescue", "guarantee"], leverLimits: { spending: { value: 3, years: 4 }, emergencyCash: { value: 0.8 }, rescue: { value: 2, years: 1 }, guarantee: { value: 0.9 } },
    gauges: ["unemployment", "inflation", "borrowingRate", "cushion", "fear", "gdp"],
    shocks: [{ id: "optimism", input: "optimism", icon: "house" }], news: [{ id: "failures", at: 1930.8 }],
    goals: [goal("unemployment", "max", 1929.75, 1940, { below: 8 })],
    compare: [{ id: "nothing", level: depression }, { id: "history", level: cases.depression1929 }, { id: "help-1930", level: played(depression, null, { from: 1930.75, to: 1940, guarantee: 0.9 }, { from: 1930.75, to: 1931.75, rescue: 2 }, { from: 1930.75, to: 1934.75, spending: 3 }) }] }] },
  { id: "japan", act: 4, rounds: [
    { id: "hide", level: japanHides, playFrom: 1990.5, rate: "auto", levers: [], gauges: ["unemployment", "inflation", "gdp", "cushion", "housePrice"], shocks: [{ id: "optimism", input: "optimism", icon: "house" }], news: [{ id: "burst", at: 1990.5 }, { id: "crisis", at: 1997.9 }], goals: [], compare: [] },
    { id: "admit", level: japanAdmits, playFrom: 1990.5, rate: "auto", levers: ["rate", "rescue", "spending"], leverLimits: { rescue: { value: 3, years: 2 }, spending: { value: 2, years: 4 } }, gauges: ["unemployment", "inflation", "gdp", "cushion", "housePrice"], shocks: [{ id: "optimism", input: "optimism", icon: "house" }], news: [{ id: "admit", at: 1990.5 }],
      goals: [goal("unemployment", "max", 1990.5, 2008, { below: 7.5 })],
      compare: [{ id: "history", level: japanHides }, { id: "refill", level: played(japanAdmits, null, { from: 1992, to: 1994, rescue: 3 }) }] }] },
];

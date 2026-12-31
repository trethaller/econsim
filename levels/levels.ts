// Draft levels for the engine in ../engine. Levels are data only; no level changes a rule or a shared number.
// Each has strategies (what a player might do) and checks (what the level claims to teach, including that the tempting mistake fails).
//   node levels.ts          results        node levels.ts -v   details        node levels.ts --shake   shift shared numbers by up to 20%
import { Simulation, SHARED, cases, without } from "../engine/src/index.ts";
import type { Level, Point, Shared } from "../engine/src/index.ts";

type Act = { rate?: number | null; spending?: number; rescue?: number; guarantee?: number; taxes?: number; emergencyCash?: number };
type Strategy = (year: number, p: Point) => Act;
type Runs = Record<string, Point[]>;
type Entry = { level: Record<string, [Level, Strategy]>; checks: (r: Runs) => Record<string, boolean> };
type Make = () => Entry;

const ALL = { trust: true, debt: true, banks: true, panic: true };
const mk = (name: string, o: Partial<Level>): Level => ({ name, startYear: 0, years: 8, ...o });
/** rates([0,4],[1,7]): 4% from year 0, 7% from year 1 */
const rates = (...seg: [number, number][]): Strategy => (t) => ({ rate: seg.filter(([a]) => a <= t).at(-1)![1] });
const auto: Strategy = () => ({}); // the level's own policy, or the standard central bank
const between = (t: number, a: number, b: number) => t >= a && t < b;

function play(level: Level, s: Strategy, shared?: Partial<Shared>): Point[] {
  const sim = new Simulation(level, shared), out: Point[] = [];
  const set = () => { const a = s(sim.year - level.startYear, sim.point()); sim.playerRate = a.rate ?? null; sim.playerLevers = { spending: a.spending ?? 0, rescue: a.rescue ?? 0, guarantee: a.guarantee ?? 0, emergencyCash: a.emergencyCash ?? 0, taxes: a.taxes ?? 0 }; };
  set(); out.push(sim.point());
  while (!sim.done) { set(); sim.advance(1 / 12); out.push(sim.point()); }
  return out;
}
const t0 = (r: Point[]) => r[0].year;
const at = (r: Point[], t: number) => r[Math.min(r.length - 1, Math.round(t * 12))];
const span = (r: Point[], a = 0, b = 99) => r.filter((p) => p.year - t0(r) >= a - 1e-9 && p.year - t0(r) <= b + 1e-9);
type Num = { [K in keyof Point]: Point[K] extends number ? K : never }[keyof Point];
const hi = (r: Point[], k: Num, a?: number, b?: number) => Math.max(...span(r, a, b).map((p) => p[k]));
const lo = (r: Point[], k: Num, a?: number, b?: number) => Math.min(...span(r, a, b).map((p) => p[k]));
const peak = (r: Point[], k: Num) => r.find((p) => p[k] === hi(r, k))!.year - t0(r);
/** total unemployment above normal, in point-years */
const sum = (r: Point[]) => r.reduce((a, p) => a + (p.unemployment - 5) / 12, 0);
const end = (r: Point[]) => r.at(-1)!;

export const levels: Record<string, Make> = {
  "01 slow tap": () => {
    const l = mk("The slow tap", { parts: { inflation: false }, events: [{ from: 0.25, to: 3, demand: -4, note: "main employer cuts back" }] });
    let on = false;
    const late: Strategy = (t, p) => { if (t === 0) on = false; if (p.unemployment > 6.3 && t < 4) on = true; if (on && t > 3 && p.unemployment < 5) on = false; return { rate: on ? 0 : 4 }; };
    return { level: { nothing: [l, rates([0, 4])], late: [l, late], early: [l, rates([0, 4], [0.5, 0], [2.5, 4])] },
      checks: (r) => ({ nothing_hurts: hi(r.nothing, "unemployment") > 6, still_high_half_a_year_after_the_cut: at(r.late, r.late.findIndex((p) => p.rate < 1) / 12 + 0.5).unemployment > 6,
        late_misses_goal: hi(r.late, "unemployment") - 5 > 0.5 * (hi(r.nothing, "unemployment") - 5),
        early_halves_the_damage: hi(r.early, "unemployment") - 5 < 0.5 * (hi(r.nothing, "unemployment") - 5) && lo(r.early, "unemployment", 4) > 4.4 }) };
  },
  "02 too hot": () => {
    const l = mk("Too hot", { years: 12, parts: { trust: true }, events: [{ from: 0.25, to: 99, demand: 3, note: "building boom" }] });
    return { level: { nothing: [l, rates([0, 4])], chase_jobs: [l, rates([0, 4], [1, 1])], cool: [l, rates([0, 4], [1, 7])] },
      checks: (r) => ({ extra_jobs_cost_inflation: at(r.chase_jobs, 4).inflation > at(r.cool, 4).inflation + 1.5 && lo(r.chase_jobs, "unemployment") < lo(r.cool, "unemployment") - 1,
        the_bargain_does_not_last: end(r.chase_jobs).inflation > at(r.chase_jobs, 4).inflation + 3, cooling_works: Math.abs(end(r.cool).inflation - 2) < 0.5 && hi(r.cool, "unemployment") < 5.6 }) };
  },
  "03 is 5% high": () => {
    const a = mk("Town expecting 2%", { years: 4, start: { trust: 0, expectedInflation: 2 } }), b = mk("Town expecting 8%", { years: 4, start: { trust: 0, expectedInflation: 8 } });
    return { level: { five_at_2: [a, rates([0, 5])], five_at_8: [b, rates([0, 5])], twelve_at_8: [b, rates([0, 12])] },
      checks: (r) => ({ same_rate_opposite_effects: end(r.five_at_2).unemployment > 5.2 && end(r.five_at_8).unemployment < 4.5, five_fails: end(r.five_at_8).inflation > 10, twelve_works: end(r.twelve_at_8).inflation < 6 }) };
  },
  "04 bad harvest": () => {
    const l = mk("The bad harvest", { parts: { trust: true }, events: [{ from: 0.5, to: 1.5, supply: 4, note: "bad harvest" }] });
    return { level: { wait: [l, rates([0, 4])], fight: [l, rates([0, 4], [0.6, 8], [2.6, 4])] },
      checks: (r) => ({ both_get_worse: hi(r.wait, "inflation") > 5 && hi(r.wait, "unemployment") > 5.25, wait_meets_goal: hi(r.wait, "unemployment") < 6 && Math.abs(at(r.wait, 4).inflation - 2) < 0.5, fight_costs_jobs: hi(r.fight, "unemployment") > 6 }) };
  },
  "05 promise": () => {
    const l = mk("The promise", { parts: { trust: true }, start: { trust: 0.1 }, events: [{ from: 0.5, to: 1.5, supply: 4, note: "bad harvest" }] });
    return { level: { wait: [l, rates([0, 4])], act: [l, rates([0, 4], [0.6, 8], [2.6, 5], [4, 4])] },
      checks: (r) => ({ waiting_fails: end(r.wait).inflation > 5, acting_meets_goal: end(r.act).inflation < 3.5, acting_costs_jobs: hi(r.act, "unemployment") > 5.7, trust_returns_slowly: end(r.act).trust > 0.4 && at(r.act, 3).trust < 0.5 }) };
  },
  "06 1970s": () => {
    const l = cases.inflation1979, timid = { ...l, policy: l.policy!.slice(0, 1) }, trusted = { ...timid, parts: {} };
    return { level: { real_history: [l, auto], stay_timid: [timid, auto], trust_never_lost: [trusted, auto] },
      checks: (r) => ({ stagflation_in_1975: span(r.real_history, 10, 11).some((p) => p.unemployment > 5.4 && p.inflation > 4), timid_fails: end(r.stay_timid).inflation > 5, turn_works: hi(r.real_history, "inflation", 21) < 4, turn_costs_jobs: hi(r.real_history, "unemployment", 15) > 6.5, trust_is_the_difference: end(r.trust_never_lost).inflation < 5 }) };
  },
  "07 2021": () => {
    const l = (demand: number, supply: number) => mk("The 2021 surge", { startYear: 2020, years: 7, parts: { trust: true }, settings: { normalUnemployment: 4, neutralRate: 0.5 }, start: { rate: 0 },
      events: [{ from: 2021, to: 2022.2, demand, note: "reopening and stimulus" }, { from: 2021.4, to: 2022.7, supply, note: "shortages and energy" }] });
    const hike = (from: number): Strategy => (t) => (t < from ? { rate: 0 } : {});
    // Both stories contain shortages. In the demand story, part of them comes from people wanting more goods than could be made.
    const S = l(1.5, 5), D = l(7, 4);
    return { level: { supply_late: [S, hike(2.2)], supply_early: [S, hike(1.2)], demand_late: [D, hike(2.2)], demand_early: [D, hike(1.2)] },
      checks: (r) => { const p = (k: string) => hi(r[k], "inflation"), u = (k: string) => lo(r[k], "unemployment", 1, 3); return { similar_inflation: Math.abs(p("supply_late") - p("demand_late")) < 1.5, jobs_tell_them_apart: u("supply_late") > u("demand_late") + 0.7, early_hike_never_stops_the_surge: p("supply_early") > 5 && p("demand_early") > 5, early_hike_costs_more_jobs_if_supply: hi(r.supply_early, "unemployment") - hi(r.supply_late, "unemployment") > hi(r.demand_early, "unemployment") - hi(r.demand_late, "unemployment") + 0.2, no_big_slump: hi(r.supply_late, "unemployment") < 5.5 && hi(r.demand_late, "unemployment") < 5.5 }; } };
  },
  "08 floor": () => {
    const l = mk("The floor", { parts: { trust: true }, settings: { neutralRate: 1 }, events: [{ from: 0.25, to: 4.5, demand: -6, note: "deep slump" }] });
    return { level: { nothing: [l, rates([0, 3])], rates_only: [l, rates([0, 3], [0.5, 0], [4.5, 3])], rates_and_spending: [l, (t) => ({ rate: between(t, 0.5, 4.5) ? 0 : 3, spending: between(t, 0.75, 4.5) ? 3 : 0 })],
        rates_and_tax_cut: [l, (t) => ({ rate: between(t, 0.5, 4.5) ? 0 : 3, taxes: between(t, 0.75, 4.5) ? -3 : 0 })],
        rates_and_tax_rise: [l, (t, p) => ({ rate: between(t, 0.5, 4.5) ? 0 : 3, taxes: between(t, 0.75, 4.5) ? 0.35 * Math.max(0, -p.output) : 0 })] },
      checks: (r) => ({ rates_alone_fail: hi(r.rates_only, "unemployment") > 6, closing_the_gap_backfires: hi(r.rates_and_tax_rise, "unemployment") > hi(r.rates_only, "unemployment") + 0.15,
        tax_cut_helps_less: hi(r.rates_and_tax_cut, "unemployment") < hi(r.rates_only, "unemployment") - 0.2 && hi(r.rates_and_tax_cut, "unemployment") > hi(r.rates_and_spending, "unemployment") + 0.1, spending_meets_goal: hi(r.rates_and_spending, "unemployment") < 6, part_pays_back: end(r.rates_and_spending).publicDebt - end(r.rates_only).publicDebt < 0.85 * 3 * 3.75 }) };
  },
  "09 bond desk": () => {
    const l = mk("The bond desk", { years: 6, parts: { trust: true } });
    const D = mk("Distrusted", { years: 6, parts: { trust: true }, start: { trust: 0.1 }, events: [{ from: 0.5, to: 1.5, supply: 4 }] });
    const price = (p: Point) => p.bondPrice;
    return { level: { steady: [l, rates([0, 4])], rates_up: [l, rates([0, 4], [1, 8])], trust_lost: [D, rates([0, 4])] },
      checks: (r) => ({ steady_at_100: Math.abs(price(end(r.steady)) - 100) < 1, price_falls_when_rates_rise: price(at(r.rates_up, 1.2)) < 95, price_falls_when_trust_goes: price(end(r.trust_lost)) < price(end(r.steady)) - 5 }) };
  },
  "10 two deflations": () => {
    const l = (n: string, e: object) => mk(n, { settings: { inflationTarget: 0 }, events: [{ from: 0.5, to: 99, ...e }] });
    return { level: { cheaper_goods: [l("Cheaper goods", { supply: -1 }), rates([0, 2])], weak_spending: [l("Weak spending", { demand: -8 }), rates([0, 2])] },
      checks: (r) => ({ both_fall: at(r.cheaper_goods, 4).inflation < -0.4 && at(r.weak_spending, 4).inflation < -0.4, jobs_tell_them_apart: at(r.cheaper_goods, 4).unemployment < 5 && at(r.weak_spending, 4).unemployment > 6 }) };
  },
  "11 borrowed houses": () => {
    const l = (normalDebt: number) => mk("Borrowed houses", { years: 12, parts: { trust: true, debt: true, banks: true }, settings: { normalDebt }, events: [{ from: 1, to: 5, optimism: 0.3, note: "house price boom" }] });
    // the standard central bank plus extra tightening for a while
    const lean = (extra: number, a: number, b: number): Strategy => (t, p) => (between(t, a, b) ? { rate: Math.max(0, 4 + 1.5 * (p.inflation - 2) + 0.5 * p.output + extra) } : {});
    return { level: { leave_it: [l(90), auto], leave_it_low_debt: [l(25), auto], lean_early: [l(90), lean(3, 1.5, 4)], raise_too_late: [l(90), lean(3, 4, 6)] },
      checks: (r) => ({ inflation_warns_little: hi(r.leave_it, "inflation") < 4, debt_builds: hi(r.leave_it, "debt") > 105, debt_makes_it_worse: hi(r.leave_it, "unemployment") - 5 > 2 * (hi(r.leave_it_low_debt, "unemployment") - 5),
        /* Raising rates against a boom is debated by economists and not robust here, so the level must not depend on it. */ }) };
  },
  "12 cushion": () => {
    const l = mk("The cushion", { years: 14, parts: { trust: true, debt: true, banks: true }, settings: { normalDebt: 90 }, events: [{ from: 1, to: 5, optimism: 0.3, note: "house price boom" }] });
    return { level: { rates_only: [l, auto], refill_banks: [l, (t) => ({ rescue: between(t, 6.5, 7.5) ? 4 : 0 })] },
      checks: (r) => ({ borrowing_stays_dear: span(r.rates_only, 7, 12).some((p) => p.rate < 1.5 && p.borrowingRate > p.rate + 3), refilling_cuts_the_damage: hi(r.refill_banks, "unemployment") - 5 < 0.75 * (hi(r.rates_only, "unemployment") - 5) }) };
  },
  "13 queue": () => {
    const l = (cushion: number) => mk("The queue", { years: 8, parts: ALL, start: { cushion }, events: [{ from: 0.1, to: 0.3, scare: 4, note: "false rumour" }] });
    const S = l(4.9), B = l(0.5); // 4.9 is a full cushion: these banks have lost nothing
    // Emergency loans last 2 years. With endless loans even broke banks recover, which would hide the lesson.
    const cash = (from: number, capital = 0): Strategy => (t) => ({ emergencyCash: between(t, from, from + 2) ? 0.8 : 0, rescue: between(t, from, from + 1) ? capital : 0 });
    return { level: { sound_left_alone: [S, auto], sound_cash_fast: [S, cash(0.25)], sound_cash_late: [S, cash(2)], sound_cash_and_capital_late: [S, cash(2, 4)], broke_cash_only: [B, cash(0.25)],
        broke_cash_and_capital: [B, cash(0.25, 4)] },
      checks: (r) => ({ run_breaks_a_sound_bank: hi(r.sound_left_alone, "fear") > 0.4 && hi(r.sound_left_alone, "unemployment") > 6, cash_saves_it: hi(r.sound_cash_fast, "unemployment") < 5.6, late_help_still_helps: end(r.sound_cash_and_capital_late).unemployment < end(r.sound_left_alone).unemployment - 0.5, waiting_costs: hi(r.sound_cash_late, "unemployment") > hi(r.sound_cash_fast, "unemployment") + 0.5,
        cash_is_not_enough_if_broke: end(r.broke_cash_only).unemployment > 6 && end(r.broke_cash_and_capital).unemployment < 5.6 }) };
  },
  // The level must tell players that the model may overstate the job losses from the brief 10% rate.
  // The Bank stays ready to lend for the rest of the level. If that ends after 2 years, the panic returns when it also charged 10%,
  // because the model makes that rate spike weaken the banks. Known weak spot: history had no such return.
  "14 london 1866": () => {
    const l = mk("London 1866", { startYear: 1865, years: 6, parts: ALL, settings: { normalDebt: 50, inflationTarget: 0, neutralRate: 3 },
      events: [{ from: 1866.35, to: 1866.55, scare: 4, note: "Overend Gurney fails" }] });
    const lend = (rate: number | null): Strategy => (t) => ({ rate: rate !== null && between(t, 1.35, 1.6) ? rate : null, emergencyCash: t >= 1.35 ? 0.8 : 0 });
    return { level: { no_lender: [l, auto], lend_at_usual_rate: [l, lend(null)], lend_freely_at_10: [l, lend(10)], raise_rate_only: [l, (t) => (between(t, 1.35, 1.6) ? { rate: 10 } : {})] },
      checks: (r) => ({ panic_without_lender: hi(r.no_lender, "cashShort") > 0.4, lending_stops_it: hi(r.lend_freely_at_10, "cashShort", 1.6) < 0.05, less_joblessness_in_total: sum(r.lend_freely_at_10) < 0.6 * sum(r.no_lender), lending_alone_limits_damage: hi(r.lend_at_usual_rate, "unemployment") < 5.6, rate_alone_does_not: hi(r.raise_rate_only, "cashShort") > 0.4 }) };
  },
  // Keep this running to at least 2016 and show inflation and house prices: an early rate cut mostly postpones the slump.
  // Build no lesson on the exact date of a cut. The outcome flips at a tipping point that depends on the size of the Lehman scare.
  // Goal, agreed by the owner: do better than history. The target is the model's own peak when it does roughly what was really done.
  // The player takes over in 2005. Before that the standard central bank runs, and nobody else helps unless the player does.
  "15 2008": () => {
    const l = cases.crisis2008, none = without(l, "rescue", "spending", "guarantee"), y = (year: number) => year - 1998;
    const zero = (from: number, to: number): Strategy => (t) => (between(t, y(from), y(to)) ? { rate: 0 } : {});
    return { level: { real_history: [l, auto], no_help: [none, auto], no_debt: [{ ...l, parts: { trust: true } }, auto],
        banks_first: [none, (t) => ({ rescue: between(t, y(2007), y(2008)) ? 2 : 0, guarantee: t >= y(2008.7) ? 0.9 : 0 })],
        guarantee_only: [none, (t) => ({ guarantee: t >= y(2008.7) ? 0.9 : 0 })],
        zero_when_lehman_fails: [none, zero(2008.7, 2020)], zero_from_2007_to_2009: [none, zero(2007, 2009)], zero_from_2007_for_good: [none, zero(2007, 2020)] },
      checks: (r) => { const target = hi(r.real_history, "unemployment"), u = (k: string) => hi(r[k], "unemployment"); return {
        order_houses_banks_jobs: peak(r.no_help, "housePrice") < y(span(r.no_help).find((p) => p.strainCost > 1)!?.year) && peak(r.no_help, "strainCost") <= peak(r.no_help, "unemployment") + 1,
        debt_is_the_cause: u("no_debt") < 5.3, help_matters: target < u("no_help") - 0.3,
        goal_can_be_met: u("banks_first") < target, rate_cuts_at_lehman_miss_it: u("zero_when_lehman_fails") > target, guarantee_alone_misses_it: u("guarantee_only") > target,
        early_cut_only_postpones: u("zero_from_2007_to_2009") > target && hi(r.zero_from_2007_to_2009, "unemployment", 0, y(2010)) < target,
        zero_for_good_costs_inflation: hi(r.zero_from_2007_for_good, "inflation", y(2012)) > hi(r.real_history, "inflation") + 0.5 }; } };
  },
  // The level must tell players that the model leaves out most of the fall in prices.
  "16 1929": () => {
    const l = cases.depression1929, early = { ...l, events: [...l.events!, { from: 1930.75, to: 1940, guarantee: 0.9 }, { from: 1930.75, to: 1932.75, rescue: 2 }] };
    return { level: { real_history: [l, auto], help_in_1930: [early, auto] },
      checks: (r) => ({ much_worse_than_2008: hi(r.real_history, "unemployment") > 11, panic_happens: hi(r.real_history, "fear") > 0.3, early_help_matters: hi(r.help_in_1930, "unemployment") < hi(r.real_history, "unemployment") - 2, prices_fall_a_lot: lo(r.real_history, "inflation") < -4 }) };
  },
  // The level must tell players that the model leaves out the lasting fall in prices.
  "17 japan": () => {
    const l = cases.japan1990; // the engine's growth cost of hiding losses is a guess, so the size must not be shown as fact
    return { level: { real_history: [l, auto], admit_losses_early: [{ ...l, settings: { ...l.settings, honesty: 2 }, events: [...l.events!, { from: 1992, to: 1994, rescue: 3 }] }, auto] },
      checks: (r) => ({ long_slump: span(r.real_history, 6).filter((p) => p.output < -1).length / 12 > 7, lasting_deflation: span(r.real_history, 12, 22).filter((p) => p.inflation < 0).length > 60, admitting_and_refilling_ends_richer: end(r.admit_losses_early).gdp > end(r.real_history).gdp + 1, hiding_costs_fewer_jobs_at_first: hi(r.admit_losses_early, "unemployment") > hi(r.real_history, "unemployment") }) };
  },
  "spare 1937": () => {
    const l = (cut: boolean) => mk("1937", { startYear: 1933, years: 9, parts: { trust: true }, settings: { neutralRate: 1, inflationTarget: 1 }, start: { output: -20, unemployment: 15, rate: 0, expectedInflation: 0, trust: 0.6 },
      events: [...Array.from({ length: 9 }, (_, i) => ({ from: 1933 + i, to: 1934 + i, demand: -16 * (1 - (i + 0.5) / 12) })), ...(cut ? [{ from: 1933, to: 1937, spending: 4 }, { from: 1938.25, to: 1942, spending: 4 }] : [{ from: 1933, to: 1942, spending: 4 }])] });
    return { level: { pull_support: [l(true), rates([0, 0])], keep_support: [l(false), rates([0, 0])] },
      checks: (r) => ({ second_slump: hi(r.pull_support, "unemployment", 4.2, 6) > at(r.pull_support, 4).unemployment + 0.5, avoidable: hi(r.keep_support, "unemployment", 4.2, 6) < at(r.keep_support, 4).unemployment + 0.3 }) };
  },
};

const assess = (make: Make, shared?: Partial<Shared>) => { const e = make(); const r = Object.fromEntries(Object.entries(e.level).map(([k, [l, s]]) => [k, play(l, s, shared)])); return { r, c: e.checks(r) }; };
if (import.meta.main ?? true) {
  const verbose = process.argv.includes("-v"), shake = process.argv.includes("--shake");
  let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const draws = Array.from({ length: 200 }, () => Object.fromEntries(Object.entries(SHARED).filter(([k]) => k !== "rateFloor").map(([k, v]) => [k, v * (0.8 + 0.4 * rnd())])) as Partial<Shared>);
  for (const [name, make] of Object.entries(levels)) {
    const { r, c } = assess(make), bad = Object.keys(c).filter((k) => !c[k]);
    let line = `${bad.length ? "FAIL" : "PASS"} ${name.padEnd(20)} ${bad.join(", ")}`;
    if (shake) {
      const all = draws.map((d) => assess(make, d).c), share = (k: string) => Math.round((100 * all.filter((x) => x[k]).length) / all.length);
      line += ` | all checks hold in ${Math.round((100 * all.filter((x) => Object.values(x).every(Boolean)).length) / all.length)}%; weakest: ` + Object.keys(c).map((k) => [k, share(k)] as const).filter(([, v]) => v < 95).map(([k, v]) => `${k} ${v}%`).join(", ");
    }
    console.log(line);
    if (verbose) for (const [k, p] of Object.entries(r)) console.log(`     ${k.padEnd(26)} jobless ${lo(p, "unemployment").toFixed(1)}..${hi(p, "unemployment").toFixed(1)} (peak yr ${peak(p, "unemployment").toFixed(1)}) end ${end(p).unemployment.toFixed(1)} | inflation ${lo(p, "inflation").toFixed(1)}..${hi(p, "inflation").toFixed(1)} end ${end(p).inflation.toFixed(1)} | rate ${lo(p, "rate").toFixed(1)}..${hi(p, "rate").toFixed(1)} | gdp ${end(p).gdp.toFixed(1)} bond ${end(p).bondPrice.toFixed(0)} | fear ${hi(p, "fear").toFixed(2)} weak ${hi(p, "weakness").toFixed(2)} debt ${hi(p, "debt").toFixed(0)}`);
  }
}

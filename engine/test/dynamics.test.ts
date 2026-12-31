// One basic dynamic at a time, on made-up economies.
import assert from "node:assert/strict";
import { test } from "node:test";
import { run, Simulation } from "../src/index.ts";
import type { Level, Point } from "../src/index.ts";
import { after, at, top, when } from "./checks.ts";

const small = (o: Partial<Level>): Level => ({ name: "test", startYear: 0, years: 10, ...o });
const all = { trust: true, debt: true, banks: true, panic: true };
const close = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test("an undisturbed economy stays still, whichever parts are on", () => {
  for (const parts of [{}, { trust: true }, { debt: true }, { debt: true, banks: true }, all]) {
    const ps = run(small({ parts, years: 30, settings: { backstop: 0 } }));
    // The few people who always check first do not matter while banks are healthy.
    for (const p of ps) { close(p.output, 0, 1e-9); close(p.unemployment, 5, 1e-9); close(p.inflation, 2, 1e-9); close(p.housePrice, 1, 1e-9); }
  }
});
test("raising rates lowers output first, jobs later, inflation only a little while trusted", () => {
  const ps = run(small({ policy: [{ from: 0, rate: 4 }, { from: 1, rate: 7 }] }));
  const y = when(ps, (p) => p.output < -1.5), u = when(ps, (p) => p.unemployment > 5.75);
  assert.ok(1 < y && y < u && u < 5);
  assert.ok(ps.at(-1)!.inflation < 2 && ps.at(-1)!.inflation > 0.5);
});
test("prices below target make debts heavier, which slows the recovery", () => {
  // The same slump with and without falling prices: when prices can't move, debt never gets heavier by itself.
  const debt = (inflation: boolean) => run(small({ parts: { inflation, debt: true }, settings: { inflationTarget: 0 }, start: { housePrice: 1 }, events: [{ from: 1, to: 10, demand: -8 }], policy: [{ from: 0, rate: 2 }] })).at(-1)!;
  const falling = debt(true), frozen = debt(false);
  assert.ok(falling.inflation < -0.3 && falling.debt - 70 * falling.housePrice > frozen.debt - 70 * frozen.housePrice + 0.5);
  assert.ok(falling.unemployment > frozen.unemployment);
});
test("banks keep money above a healthy cushion, and rebuild a lost one", () => {
  const end = (cushion: number) => run(small({ parts: { debt: true, banks: true }, start: { cushion } })).at(-1)!.cushion;
  close(end(8), 8, 1e-9); close(end(2), 4.9, 0.1);
});
test("a rate that lags inflation lets it run away, a rate that leads it does not", () => {
  const events = [{ from: 1, to: 3, demand: 3 }];
  const end = (onInflation: number) => run(small({ years: 25, events, start: { trust: 0 }, policy: [{ from: 0, rate: { onInflation, onOutput: 0 } }] })).at(-1)!.inflation;
  assert.ok(end(0.5) > 8);
  close(end(1.5), 2, 0.5);
});
test("a supply shock raises prices and costs jobs at the same time", () => {
  const p = at(run(small({ events: [{ from: 1, to: 3, supply: 4 }], policy: [{ from: 0, rate: 4 }] })), 2.9);
  assert.ok(p.inflation > 4 && p.unemployment > 5.5);
});
test("the same oil shock passes when people trust the target and lingers when they don't", () => {
  const later = (trust: number) => at(run(small({ start: { trust }, events: [{ from: 1, to: 2.5, supply: 5 }], policy: [{ from: 0, rate: { onInflation: 1, onOutput: 0 } }] })), 5).inflation;
  assert.ok(later(1) < 2.5);
  assert.ok(later(0) > later(1) + 1.5);
});
test("trust erodes when the target is missed and returns slowly", () => {
  const ps = run(small({ years: 25, parts: { trust: true }, events: [{ from: 1, to: 6, demand: 4 }], policy: [{ from: 0, rate: 4 }, { from: 6, rate: {} }] }));
  assert.ok(at(ps, 6).trust < 0.6);
  assert.ok(ps.at(-1)!.trust > 0.8);
});
test("government spending lifts output and public debt", () => {
  const p = at(run(small({ events: [{ from: 1, to: 4, spending: 2 }], policy: [{ from: 0, rate: 4 }] })), 4), q = at(run(small({ policy: [{ from: 0, rate: 4 }] })), 4);
  assert.ok(p.output > 1.5 && p.publicDebt > q.publicDebt);
});
test("rates cannot go below zero, so a big slump outlasts them", () => {
  const level = small({ years: 6, events: [{ from: 1, to: 6, demand: -8 }], policy: [{ from: 0, rate: { onOutput: 1 } }] });
  const stuck = run(level).at(-1)!, free = run(level, { shared: { rateFloor: -20 } }).at(-1)!;
  assert.ok(stuck.rate >= 0 && stuck.rate < 0.01);
  assert.ok(stuck.output < free.output - 0.5);
});
test("a housing boom feeds spending, and paying it back drags on it", () => {
  const ps = run(small({ years: 15, parts: { debt: true }, events: [{ from: 1, to: 4, optimism: 0.25 }] }));
  assert.ok(at(ps, 2.5).spendingFrom.borrowing > 1);
  assert.ok(Math.min(...after(ps, 4).map((p) => p.spendingFrom.borrowing)) < -1);
});
test("weak banks turn the same bust into a deeper slump", () => {
  const worst = (parts: Level["parts"]) => Math.min(...run(small({ years: 15, parts, events: [{ from: 1, to: 5, optimism: 0.3 }] })).map((p) => p.output));
  assert.ok(worst({ debt: true, banks: true }) < worst({ debt: true }) - 1);
});
const scared = (cushion: number, backstop = 0): Point[] =>
  run(small({ years: 5, parts: { debt: true, banks: true, panic: true }, settings: { backstop }, start: { cushion }, events: [{ from: 0.1, to: 0.2, scare: 1 }] }));
test("the same rumour fizzles at healthy banks and becomes a run at weak ones", () => {
  assert.ok(top(scared(4.9), (p) => p.fear).fear < 0.12);
  assert.ok(top(scared(1), (p) => p.fear).fear > 0.5);
});
test("a guarantee stops the run without being spent", () => {
  assert.ok(top(scared(1, 0.9), (p) => p.fear).fear < 0.15);
});
test("bank trouble hurts less in an economy with less debt, down to nothing", () => {
  const worst = (normalDebt: number) => Math.min(...run(small({ parts: all, settings: { normalDebt }, events: [{ from: 1, to: 5, optimism: 0.25 }] })).map((p) => p.output));
  assert.ok(worst(70) < worst(35) && worst(35) < worst(5));
  close(worst(0.01), 0, 0.01);
});
test("a player can take the rate and hand it back", () => {
  const sim = new Simulation(small({}));
  sim.playerRate = 9; sim.advance(1);
  assert.equal(sim.state.rate, 9);
  assert.ok(sim.state.output < -1);
  sim.playerRate = null; sim.advance(8);
  close(sim.state.output, 0, 0.5);
});
const run_ = (cushion: number, help: object, scare = 6) =>
  run(small({ years: 6, parts: all, start: { cushion }, events: [{ from: 0.5, to: 0.6, scare }, { from: 0.75, to: 1.75, ...help }] }));
const calm = (ps: Point[]) => at(ps, 5).fear < 0.05;
test("a big enough scare breaks a bank that has lost nothing, a small one passes", () => {
  assert.ok(calm(run_(4.9, {}, 2)));
  const ps = run_(4.9, {});
  assert.ok(at(ps, 0.6).weakness < 0.01 && at(ps, 0.6).cashShort > 0.25);
  assert.ok(!calm(ps) && top(ps, (p) => p.unemployment).unemployment > 8);
});
test("a bank short of cash needs cash: lending stops the run, refilling the cushion does not", () => {
  const lent = run_(4.9, { emergencyCash: 0.9 });
  assert.ok(calm(lent) && top(lent, (p) => p.unemployment).unemployment < 5.5);
  assert.ok(!calm(run_(4.9, { rescue: 4 })));
});
test("a bank that has lost its money needs more than cash: the run returns when the lending ends", () => {
  assert.ok(!calm(run_(1, { emergencyCash: 0.9 })));
  assert.ok(calm(run_(1, { emergencyCash: 0.9, rescue: 4 })));
});
test("with inflation switched off, prices never move and jobs still respond", () => {
  const ps = run(small({ parts: { inflation: false }, events: [{ from: 1, to: 5, demand: 4, supply: 3 }] }));
  assert.ok(ps.every((p) => p.inflation === 2));
  assert.ok(Math.min(...ps.map((p) => p.unemployment)) < 4.7);
});
test("an economy run far too hot hits its limits instead of impossible numbers", () => {
  const ps = run(small({ start: { trust: 0, expectedInflation: 8 }, policy: [{ from: 0, rate: 5 }] }));
  for (const p of ps) assert.ok(p.unemployment > 1 && p.output <= 10);
  assert.ok(ps.at(-1)!.inflation > 20);
});
test("bond prices fall when rates rise, by less than if the rise were permanent", () => {
  const ps = run(small({ policy: [{ from: 0, rate: 4 }, { from: 1, rate: 8 }] }));
  close(ps[0]!.bondPrice, 100, 1e-9); close(ps[0]!.bondYield, 4, 1e-9);
  const p = at(ps, 2);
  assert.ok(p.bondPrice < 95 && p.bondYield > 4.5 && p.bondYield < 8);
});
test("GDP growth matches the change in GDP", () => {
  const ps = run(small({ events: [{ from: 1, to: 4, demand: 3 }] }));
  close(ps[0]!.gdpGrowth, 2, 1e-9);
  close((at(ps, 3).gdp / at(ps, 2).gdp - 1) * 100, (at(ps, 2).gdpGrowth + 4 * at(ps, 2.5).gdpGrowth + at(ps, 3).gdpGrowth) / 6, 0.2);
});
test("jobs react to a rate rise before prices do", () => {
  const half = (trust: boolean, gap: (p: Point) => number) => {
    const ps = run(small({ years: 11, parts: { trust }, policy: [{ from: 0, rate: 4 }, { from: 1, rate: 5 }] }), { perYear: 48 });
    const most = gap(top(ps, gap));
    return when(ps, (p) => gap(p) >= most / 2);
  };
  for (const trust of [true, false]) assert.ok(half(trust, (p) => p.unemployment - 5) <= half(trust, (p) => 2 - p.inflation));
});
test("lending late still helps, but less than lending at once", () => {
  const lend = (from: number) => run(small({ parts: all, events: [{ from: 0.5, to: 0.6, scare: 6 }, { from, to: from + 3, emergencyCash: 0.9 }] }));
  const jobs = (ps: Point[]) => top(ps, (p) => p.unemployment).unemployment;
  const early = lend(0.75), late = lend(2.5), never = lend(9);
  assert.ok(jobs(early) < jobs(late) - 0.5 && jobs(late) < jobs(never));
});
test("an untreated panic burns itself out, but takes years", () => {
  const ps = run(small({ years: 25, parts: all, events: [{ from: 0.5, to: 0.6, scare: 6 }] }));
  assert.ok(at(ps, 4).fear > 0.5 && ps.at(-1)!.fear < 0.05 && ps.at(-1)!.unemployment < 5.5);
});
test("raising taxes in a slump to close the deficit makes the slump worse, and spending does more than a tax cut", () => {
  const go = (help: object) => run(small({ years: 5, events: [{ from: 1, to: 5, demand: -5 }, { from: 2, to: 5, ...help }], policy: [{ from: 0, rate: 4 }] })).at(-2)!;
  const nothing = go({}), rise = go({ taxes: 2 }), cut = go({ taxes: -2 }), spend = go({ spending: 2 });
  assert.ok(nothing.deficit > 2.5); // 1.6 in normal times
  assert.ok(rise.unemployment > nothing.unemployment + 0.3 && rise.deficit < nothing.deficit);
  assert.ok(spend.unemployment < cut.unemployment && cut.unemployment < nothing.unemployment);
});

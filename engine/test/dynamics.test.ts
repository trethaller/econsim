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

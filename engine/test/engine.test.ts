import assert from "node:assert/strict";
import { test } from "node:test";
import { cases, configure, INPUTS, normalState, readings, run, step, STANDARD_RULE } from "../src/index.ts";

test("runs are repeatable and never produce a broken number", () => {
  for (const level of Object.values(cases)) {
    const a = run(level);
    assert.deepEqual(a, run(level));
    for (const p of a) for (const v of Object.values(p)) if (typeof v === "number") assert.ok(Number.isFinite(v));
    assert.equal(a.length, level.years * 12 + 1);
  }
});
test("a time step ten times finer barely changes a crisis", () => {
  const c = configure({ parts: { trust: true, debt: true, banks: true, panic: true }, settings: { backstop: 0 } });
  const go = (perYear: number) => {
    let s = { ...normalState(c), cushion: 1.5 }, worst = 0;
    for (let i = 0; i < 6 * perYear; i++) { s = step(s, INPUTS, STANDARD_RULE, c, 1 / perYear); worst = Math.min(worst, s.output); }
    return worst;
  };
  assert.ok(Math.abs(go(96) - go(960)) < 0.1);
});
test("the reasons for spending and inflation add up", () => {
  for (const p of run(cases.crisis2008)) {
    assert.ok(Math.abs(Object.values(p.spendingFrom).reduce((a, b) => a + b, 0) - p.spendingTarget) < 1e-9);
    assert.ok(Math.abs(Object.values(p.inflationFrom).reduce((a, b) => a + b, 0) - p.inflation) < 1e-9);
  }
});
test("typos and impossible levels are refused", () => {
  const base = { name: "x", startYear: 0, years: 1 };
  assert.throws(() => run({ ...base, settings: { neutralrate: 1 } as any }), /Unknown settings/);
  assert.throws(() => run({ ...base, events: [{ from: 0, to: 1, optimsm: 1 } as any] }), /Unknown event effect/);
  assert.throws(() => run({ ...base, start: { trsut: 1 } as any }), /Unknown start/);
  assert.throws(() => run({ ...base, parts: { panic: true } }), /needs/);
  assert.throws(() => configure({ settings: { backstop: 2 } }), /backstop/);
});
test("reading the economy does not change it", () => {
  const c = configure(), s = normalState(c), before = structuredClone(s);
  readings(s, INPUTS, c); step(s, INPUTS, 9, c, 0.01);
  assert.deepEqual(s, before);
});

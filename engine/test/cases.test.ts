import assert from "node:assert/strict";
import { test } from "node:test";
import { cases, run } from "../src/index.ts";
import { after, lostOutput, stories, top, without } from "./checks.ts";

for (const s of stories) {
  const ps = run(s.level);
  for (const [name, ok] of s.checks) test(`${s.key}: ${name}`, () => assert.ok(ok(ps)));
  // Known gaps are listed so nobody forgets them. They are not to be closed with rules for one case.
  for (const [name, ok] of s.knownGaps) test(`${s.key}, known gap: ${name}`, { todo: true }, () => assert.ok(ok(ps)));
}

const { inflation1979, crisis2008, depression1929 } = cases;
const slump = (l: typeof crisis2008, y: number) => lostOutput(after(run(l), y));

test("1979: without losing trust, inflation never builds up", () => {
  const ps = run({ ...inflation1979, parts: {} });
  assert.ok(ps.filter((p) => p.year < 1978.9 && p.inflationFrom.supply === 0).every((p) => p.inflation < 3.5));
});
test("1979: the debt parts barely change the story", () => {
  const peak = (l: typeof inflation1979) => top(after(run(l), 1979.75), (p) => p.unemployment);
  const a = peak(inflation1979), b = peak({ ...inflation1979, settings: { normalDebt: 40 }, parts: { trust: true, debt: true, banks: true, panic: true } });
  assert.ok(Math.abs(a.unemployment - b.unemployment) < 1 && Math.abs(a.year - b.year) < 1);
});
test("2008: without debt and banks there is no crisis", () => {
  assert.ok(run({ ...crisis2008, parts: { trust: true }, events: crisis2008.events!.filter((e) => e.optimism) }).every((p) => p.output > -0.1));
});
test("2008: no rescue means a panic and a far longer slump", () => {
  const none = without(crisis2008, "rescue", "spending", "guarantee");
  assert.ok(Math.max(...run(none).map((p) => p.fear)) > 0.3);
  assert.ok(slump(none, 2006) > 2 * slump(crisis2008, 2006));
});
test("1929: insured deposits from the start prevent the panic and soften the slump", () => {
  const insured = { ...depression1929, settings: { ...depression1929.settings, backstop: 0.9 } };
  assert.ok(Math.max(...run(insured).map((p) => p.fear)) < 0.05);
  assert.ok(slump(insured, 1929.75) < 0.85 * slump(depression1929, 1929.75));
});
test("2008: with no rescue, the zero limit on rates makes the slump much worse", () => {
  const none = without(crisis2008, "rescue", "spending", "guarantee");
  assert.ok(slump(none, 2006) > 1.4 * lostOutput(after(run(none, { shared: { rateFloor: -20 } }), 2006)));
});
test("Japan: hiding losses saves jobs now and costs growth later; admitting them needs a rescue alongside", () => {
  const { japan1990 } = cases;
  const honest = { ...japan1990, settings: { ...japan1990.settings, honesty: 2 } };
  const hide = run(japan1990), alone = run(honest), rescued = run({ ...honest, events: [...honest.events!, { from: 1992, to: 1994, rescue: 3 }] });
  const jobs = (ps: typeof hide) => top(after(ps, 1991), (p) => p.unemployment).unemployment;
  assert.ok(jobs(hide) < jobs(rescued) && jobs(rescued) < jobs(alone) - 2);
  assert.ok(rescued.at(-1)!.gdp > 1.02 * hide.at(-1)!.gdp);
});

// See "Why 2008 has a sharp divide" in MODEL.md.
const zeroFrom = (year: number, parts = {}, until?: number) => {
  const none = without(crisis2008, "rescue", "spending", "guarantee");
  const policy = [{ from: 1998, rate: {} }, { from: year, rate: 0 }, ...(until ? [{ from: until, rate: {} }] : [])];
  return top(after(run({ ...none, years: 22, parts: { ...none.parts, ...parts }, policy }), 2006.5), (p) => p.unemployment).unemployment;
};
test("2008: the sharp divide between early and late rate cuts comes from the panic", () => {
  assert.ok(zeroFrom(2007.5) - zeroFrom(2007) > 3);
  assert.ok(zeroFrom(2007.5, { panic: false }) - zeroFrom(2007, { panic: false }) < 1);
});
test("2008: an early rate cut that is later reversed only postpones the slump", () => {
  assert.ok(zeroFrom(2007, {}, 2009) > 9);
});

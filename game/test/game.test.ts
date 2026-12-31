import { describe, expect, test } from "vitest";
import { levels } from "../../levels/play.ts";
import en from "../src/i18n/en.json";
import fr from "../src/i18n/fr.json";
import { boxes, wires } from "../src/board/geometry.ts";
import { i18n } from "../src/lib/i18n.svelte.ts";
import { linkText } from "../src/lib/lexicon.ts";
import { levelText } from "../src/lib/content.ts";
import { produced, Runner, Session } from "../src/lib/session.svelte.ts";
import type { Action } from "../src/lib/session.svelte.ts";
import type { Controls, Round } from "../src/lib/types.ts";

const rounds = levels.flatMap((l, i) => l.rounds.map((r) => ({ name: `${i + 1} ${l.id}/${r.id}`, l, r, n: i + 1 })));
/** Plays a round with levers changed at given years, and says whether every goal is met. */
function wins(r: Round, n: number, plan: [number, Partial<Controls>][]) {
  const actions: Action[] = plan.map(([y, set]) => ({ month: Math.round((y - r.level.startYear) * 12), set }));
  return new Session(r, n, { actions, month: r.level.years * 12 }).won;
}

/** One way to win each round that has goals. If a change to the engine or a level breaks one, look at the level again. */
const PLANS: Record<string, [number, Partial<Controls>][]> = {
  "slow-tap/main": [[0.75, { rate: 1 }], [2.5, { rate: 4 }]],
  "too-hot/main": [[0.5, { rate: 7 }]],
  "is-5-high/restless": [[0.5, { rate: 12 }]],
  "bad-harvest/main": [[0.75, { rate: 4 }]],
  "promise/main": [[0.75, { rate: 6 }]],
  "seventies/main": [[1980, { rate: 13 }], [1984, { rate: 7 }]],
  "surge/shortages": [[2021.25, { rate: 5 }], [2022.25, { rate: 3 }]],
  "surge/shoppers": [[2021.25, { rate: 5 }], [2023.25, { rate: 3 }]],
  "floor/main": [[0.5, { rate: 0 }], [0.75, { spending: 3 }], [4.5, { spending: 0, rate: 3 }]],
  "bond-desk/calm": [[0.5, { rate: 0 }]],
  "bond-desk/doubt": [[0.5, { rate: 7 }]],
  "falling-prices/spending": [[0.5, { spending: 5 }]],
  "borrowed-houses/main": [[5.25, { spending: 3 }]],
  "cushion/main": [[6.3, { rescue: 2 }]],
  "queue/sound": [[0.33, { emergencyCash: 0.8 }]],
  "queue/broke": [[0.33, { rescue: 4, emergencyCash: 0.8 }]],
  "london-1866/main": [[1866.5, { emergencyCash: 0.8 }]],
  "crisis-2008/main": [[2006, { guarantee: 0.9 }], [2006.25, { rescue: 2 }]],
  "depression/main": [[1930.5, { rescue: 2, guarantee: 0.9, spending: 3 }]],
  "japan/admit": [[1992, { rescue: 3 }]],
};

/** Rounds where giving all the help at once, in the first month, wins. A new one means: look again and write down why it is fair. Don't add a limit only to make it lose. */
const ALL_IN = [
  "falling-prices/spending", // a lasting lack of spending needs lasting help
  "queue/sound", "queue/broke", "london-1866/main", // a panic is stopped by acting at once
  "borrowed-houses/main", // lower unemployment for more public debt: the results show the bill, and which is better is a choice
  "cushion/main", "crisis-2008/main", // capital does most when it is there before the losses
  "depression/main", "japan/admit", // most economists think that help came too late and too small
];
const HELP: Partial<Controls> = { spending: 5, taxes: -5, rescue: 5, guarantee: 0.9, emergencyCash: 0.8 };
function allIn(r: Round, n: number, rate?: number) {
  const set = Object.fromEntries(r.levers.filter((l) => l !== "rate").map((l) => [l, l === "taxes" ? r.leverLimits?.[l]?.min : r.leverLimits?.[l]?.value ?? HELP[l]]));
  return wins(r, n, [[r.playFrom, rate === undefined ? set : { ...set, rate }]]);
}

describe("levels", () => {
  test.each(rounds.filter(({ r }) => r.levers.some((l) => l !== "rate")))("$name: all the help in the first month only wins where that is a fair answer", ({ l, r, n }) =>
    expect(allIn(r, n) || (r.levers.includes("rate") && allIn(r, n, 0))).toBe(ALL_IN.includes(`${l.id}/${r.id}`)));
  test.each(rounds.filter(({ r }) => r.goals.length))("$name can be won", ({ l, r, n }) => expect(wins(r, n, PLANS[`${l.id}/${r.id}`])).toBe(true));
  test.each(rounds.filter(({ r }) => r.goals.length))("$name: pressing play and touching nothing never wins", ({ r, n }) => expect(wins(r, n, [])).toBe(false));
});

describe("production", () => {
  const { r } = rounds.find(({ l, r }) => l.id === "is-5-high" && r.id === "restless")!;
  const total = (rate: number) => { const snaps = new Runner(r.level, { rate }).runTo(48).snaps; return produced(snaps, 0, 48, 2); };
  test("a rate that only just matches the inflation people expect costs nothing", () => expect(total(10)).toBeCloseTo(0, 1));
  test("the higher the rate, the more is lost", () => { expect(total(12)).toBeCloseTo(-8, 0); expect(total(14)).toBeLessThan(total(12) - 5); expect(total(5)).toBeGreaterThan(5); });
});

describe("words", () => {
  test("both languages have the same interface texts", () => expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort()));
  test.each(["en", "fr"] as const)("every link has a sentence in %s", (lang) => {
    i18n.lang = lang;
    const missing = rounds.flatMap(({ l, r, n }) => new Session(r, n).links.filter((k) => !(levelText(l.id).shocks[k.from]?.link ?? linkText(k.from, k.to))).map((k) => `${l.id}: ${k.from}>${k.to}`));
    expect([...new Set(missing)]).toEqual([]);
  });
});

describe("board", () => {
  test.each([[1174, 554, 204], [936, 560, 188], [780, 466, 188]])("nothing hides anything at %i x %i", (W, H, column) => {
    const bad: string[] = [];
    for (const { name, r, n } of rounds) {
      const s = new Session(r, n), all = boxes(s.parts, r.shocks, W, H, s.parts.some((p) => p.lever) ? column : 0).boxes;
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad.push(`${name}: ${a.id} overlaps ${b.id}`); }));
      for (const w of wires(s.links, all)) for (const b of all) {
        if (b.id === w.link.from || b.id === w.link.to) continue;
        let under = 0;
        for (let q = 0; q <= 1; q += 0.02) { const [x, y] = w.at(q); if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) under += 0.02 * w.len; }
        if (under > 16) bad.push(`${name}: ${w.link.from}>${w.link.to} passes behind ${b.id} (${Math.round(under)} px)`);
      }
    }
    expect(bad).toEqual([]);
  });
});

// Checks play.ts against the engine: every goal can be met, the tempting mistakes miss it, and the text files are complete.
//   node check.ts      add -v for the figures
import { existsSync, readFileSync } from "node:fs";
import { run } from "../engine/src/index.ts";
import type { Level, Point } from "../engine/src/index.ts";
import { levels, played } from "./play.ts";
import type { Goal, Metric, Round } from "./play.ts";

const verbose = process.argv.includes("-v"), problems: string[] = [];
const expect = (ok: boolean, problem: string) => { if (!ok) problems.push(problem); };
const value = (r: Point[], g: Pick<Goal, "metric" | "stat" | "from" | "to">) => {
  const v = r.filter((p) => p.year >= g.from - 1e-6 && p.year <= g.to + 1e-6).map((p) => p[g.metric] * (g.metric === "cashShort" ? 100 : 1)); // shown in %
  return g.stat === "end" ? v.at(-1)! : g.stat === "max" ? Math.max(...v) : Math.min(...v);
};
const met = (r: Point[], g: Goal) => { const v = value(r, g); return v > (g.above ?? -Infinity) && v < (g.below ?? Infinity); };
const round = (key: string): Round => { const [l, r] = key.split("/"); return levels.find((x) => x.id === l)!.rounds.find((x) => x.id === (r ?? "main"))!; };
const compared = (key: string, id: string): Level => round(key).compare.find((c) => c.id === id)!.level;
const crisis = round("crisis-2008").level, slow = round("slow-tap").level, seventies = round("seventies").level, japan = round("japan/admit").level, dep = round("depression").level, houses = round("borrowed-houses").level;
const late = (l: Level, t: number, cash: number, rescue: number) => played(l, null, { from: t, to: 8, emergencyCash: cash }, { from: t, to: t + 1, rescue });

/** Ways to play that must win, and tempting ways that must not. A name refers to one of the round's comparison runs. */
const plays: Record<string, { win: (string | Level)[]; miss: (string | Level)[] }> = {
  "slow-tap": { win: ["early", played(slow, [[0, 4], [0.75, 2.5], [3, 4]]), played(slow, [[0, 4], [0.75, 1], [3, 4]]), played(slow, [[0, 4], [1, 0], [3, 4]]), played(slow, [[0, 4], [0.75, 0]])], miss: ["nothing", played(slow, [[0, 4], [1.75, 0], [3, 4]])] },
  "too-hot": { win: ["cool"], miss: ["jobs", played(round("too-hot").level, [[0, 4]]), played(round("too-hot").level, [[0, 4], [1, 12]]), played(round("too-hot").level, [[0, 4], [1, 7], [3, 4]])] },
  "is-5-high/restless": { win: ["twelve"], miss: ["five", played(round("is-5-high/restless").level, [[0, 8]]), played(round("is-5-high/restless").level, [[0, 15]])] },
  "bad-harvest": { win: ["back", played(round("bad-harvest").level, [[0, 4], [0.6, 8], [1, 4]]), played(round("bad-harvest").level, [[0, 4], [0.6, 8], [0.75, 5]])], miss: ["keep", "late", played(round("bad-harvest").level, [[0, 4], [0.6, 8], [0.75, 0]]), played(round("bad-harvest").level, [[0, 4], [0.6, 8], [0.75, 6]])] },
  promise: { win: ["act"], miss: ["wait", played(round("promise").level, [[0, 4], [1, 1]])] },
  seventies: { win: ["history", played(seventies, [[1965, seventies.policy![0].rate as never], [1979.75, 15], [1982.5, 8], [1985, 5]])], miss: ["timid", played(seventies, [[1965, seventies.policy![0].rate as never], [1979.75, 15], [1981, 8]])] },
  "surge/shortages": { win: ["short", played(round("surge/shortages").level, [[2020, 0], [2022.2, 5], [2023.2, 3]])], miss: ["long", played(round("surge/shortages").level, [[2020, 0]])] },
  "surge/shoppers": { win: ["long", played(round("surge/shoppers").level, [[2020, 0], [2022.2, 5], [2024.2, 3]])], miss: ["short", played(round("surge/shoppers").level, [[2020, 0], [2022.2, 5], [2023.2, 3]]), played(round("surge/shoppers").level, [[2020, 0]])] },
  floor: { win: ["spending"], miss: ["rates", "tax-rise", played(round("floor").level, [[0, 3], [0.5, 0]], { from: 0.75, to: 8, spending: 3 })] },
  "bond-desk/calm": { win: ["down"], miss: ["up"] },
  "bond-desk/doubt": { win: ["act"], miss: ["wait", "cut"] },
  "falling-prices/spending": { win: ["help"], miss: ["leave", played(round("falling-prices/spending").level, [[0, 2], [1, 0]])] },
  "borrowed-houses": { win: ["spending", "always", ...[5, 5.5, 7].map((t) => played(houses, null, { from: t, to: t + 5, spending: 3 }))], miss: ["leave", ...[1, 2, 3, 4].map((t) => played(houses, null, { from: t, to: t + 5, spending: 3 }))] },
  cushion: { win: ["refill", ...[4.5, 5.5].map((t) => played(round("cushion").level, null, { from: t, to: t + 1, rescue: 2 }))], miss: ["rates", played(round("cushion").level, null, { from: 7.5, to: 8.5, rescue: 2 })] },
  "queue/sound": { win: ["cash", "both"], miss: ["nothing", late(round("queue/sound").level, 2, 0.8, 0), late(round("queue/sound").level, 0.25, 0, 4)] },
  "queue/broke": { win: ["both"], miss: ["nothing", "cash", late(round("queue/broke").level, 0.25, 0, 4)] },
  "london-1866": { win: ["history", played(round("london-1866").level, null, { from: 1866.35, to: 1871, emergencyCash: 0.8 }), played(round("london-1866").level, null, { from: 1866.25, to: 1871, emergencyCash: 0.8 })],
    miss: ["nothing", "rate-only", played(round("london-1866").level, null, { from: 1866.8, to: 1871, emergencyCash: 0.8 }), played(round("london-1866").level, [[1865, "auto"], [1866.35, 10], [1867.35, "auto"]], { from: 1866.35, to: 1871, emergencyCash: 0.8 })] },
  "crisis-2008": { win: [played(crisis, null, { from: 2007, to: 2008, rescue: 2 }, { from: 2008.7, to: 2020, guarantee: 0.9 })],
    miss: ["nothing", "history", played(crisis, null, { from: 2008.7, to: 2020, guarantee: 0.9 }), played(crisis, [[1998, "auto"], [2008.7, 0]]), played(crisis, [[1998, "auto"], [2007, 0]]), played(crisis, [[1998, "auto"], [2007, 0], [2009, "auto"]])] },
  depression: { win: ["help-1930", played(dep, null, { from: 1929.75, to: 1940, guarantee: 0.9 }, { from: 1929.75, to: 1930.75, rescue: 2 }, { from: 1929.75, to: 1933.75, spending: 3 }, { from: 1929.75, to: 1940, emergencyCash: 0.8 })], miss: ["nothing", "history", played(dep, null, { from: 1930, to: 1934, spending: 3 }), played(dep, null, { from: 1930, to: 1932, emergencyCash: 0.8 }),
    played(dep, null, { from: 1930.75, to: 1940, guarantee: 0.9 }, { from: 1930.75, to: 1931.75, rescue: 2 })] },
  "japan/admit": { win: ["refill"], miss: [japan] },
};

for (const l of levels) for (const r of l.rounds) {
  const key = r.id === "main" ? l.id : `${l.id}/${r.id}`, p = plays[key];
  if (!r.goals.length) { expect(!r.levers.length, `${key}: levers but no goal`); if (verbose) console.log(key, "watch only"); continue; }
  if (!p) { expect(false, `${key}: no plays to test`); continue; }
  for (const kind of ["win", "miss"] as const) p[kind].forEach((s, i) => {
    const points = run(typeof s === "string" ? compared(key, s) : s, { perYear: 24 }), won = r.goals.every((g) => met(points, g)), name = typeof s === "string" ? s : `other ${i}`;
    expect(won === (kind === "win"), `${key}: "${name}" should ${kind}`);
    if (verbose) console.log(key.padEnd(24), kind.padEnd(5), name.padEnd(10), r.goals.map((g) => `${g.metric} ${g.stat} ${value(points, g).toFixed(2)} (${g.above ? "above " + g.above : "below " + g.below})`).join(", "));
  });
}

/** The engine must agree with what the predictions and explanations say. */
const top = (l: Level, metric: Metric, from = -1e9) => value(run(l, { perYear: 24 }), { metric, stat: "max", from, to: 1e9 }), low = (l: Level, metric: Metric, from = -1e9) => value(run(l, { perYear: 24 }), { metric, stat: "min", from, to: 1e9 }), last = (l: Level, metric: Metric) => run(l).at(-1)![metric];
const at = (l: Level, year: number, metric: Metric) => run(l, { perYear: 24 }).find((p) => p.year >= year - 1e-6)![metric], near = (a: number, b: number) => Math.abs(a - b) < 0.06;
const facts: Record<string, boolean> = {
  "slow-tap: jobless keeps rising for months after a cut when the news comes": at(compared("slow-tap", "early"), 1.25, "unemployment") > at(compared("slow-tap", "early"), 0.75, "unemployment") + 0.1,
  "too-hot: extra jobs come with inflation that keeps climbing": last(compared("too-hot", "jobs"), "inflation") > 5.5 && last(compared("too-hot", "jobs"), "inflation") > at(compared("too-hot", "jobs"), 4, "inflation") + 1.5,
  "is-5-high: 5% cools the first town and heats the second": last(played(round("is-5-high/calm").level, [[0, 5]]), "unemployment") > 5.3 && last(compared("is-5-high/restless", "five"), "unemployment") < 4.5,
  "is-5-high: 12% costs about 8% of a year's production, and 5% produces more but ends above 14% and climbing": (() => { const lost = (id: string) => run(compared("is-5-high/restless", id)).slice(1).reduce((a, p) => a + p.output / 12, 0), five = compared("is-5-high/restless", "five"); return Math.abs(lost("twelve") + 8) < 0.5 && lost("five") > 5 && last(five, "inflation") > 14 && last(five, "inflation") > at(five, 3.5, "inflation") + 0.5; })(),
  "bad-harvest: inflation is at 6% when the player takes over, and falls by itself while some jobs are lost": near(at(compared("bad-harvest", "back"), 0.75, "inflation"), 6) && at(compared("bad-harvest", "back"), 2.75, "inflation") < 2.6 && top(compared("bad-harvest", "back"), "unemployment") > 5.4,
  "promise: waiting leaves inflation high and climbing": last(compared("promise", "wait"), "inflation") > at(compared("promise", "wait"), 3, "inflation") + 1,
  "seventies: going on as before leaves inflation above 10% in 1990": last(compared("seventies", "timid"), "inflation") > 10,
  "seventies: jobless peaks at 7.4% with what was really done": near(top(compared("seventies", "history"), "unemployment"), 7.4),
  "surge: a rise in spring 2021 makes the surge only a little smaller": top(compared("surge/shortages", "long"), "inflation") > 0.8 * top(played(round("surge/shortages").level, [[2020, 0]]), "inflation"),
  "surge: both peak near 8%, and jobless is lower in the second": (["surge/shortages", "surge/shoppers"].every((k) => Math.abs(top(played(round(k).level, [[2020, 0]]), "inflation") - 8) < 0.6)) && at(compared("surge/shoppers", "short"), 2022.5, "unemployment") < at(compared("surge/shortages", "short"), 2022.5, "unemployment") - 0.5,
  "floor: 0% helps, but not enough": top(played(round("floor").level, [[0, 3]]), "unemployment") > top(compared("floor", "rates"), "unemployment") + 0.3,
  "floor: spending beats a tax cut, and adds less debt than it costs": top(played(round("floor").level, [[0, 3], [0.5, 0], [4.5, 3]], { from: 0.75, to: 4.5, taxes: -3 }), "unemployment") > top(compared("floor", "spending"), "unemployment") + 0.1 && last(compared("floor", "spending"), "publicDebt") - last(compared("floor", "rates"), "publicDebt") < 0.7 * 3 * 3.75,
  "bond-desk: a cut without trust lifts the price for a moment, then lowers it": at(compared("bond-desk/doubt", "cut"), 1.1, "bondPrice") > at(compared("bond-desk/doubt", "wait"), 1.1, "bondPrice") + 2 && last(compared("bond-desk/doubt", "cut"), "bondPrice") < last(compared("bond-desk/doubt", "wait"), "bondPrice") - 5,
  "falling-prices: prices fall in both, a little more slowly in the second": at(played(round("falling-prices/goods").level, [[0, 2]]), 4, "inflation") < at(compared("falling-prices/spending", "leave"), 4, "inflation") && at(compared("falling-prices/spending", "leave"), 4, "inflation") < -0.4,
  "falling-prices: in the first town jobs hardly move, and at 0% prices stand still and unemployment is about 4%": Math.abs(last(played(round("falling-prices/goods").level, [[0, 2]]), "unemployment") - 5) < 0.4 && Math.abs(last(compared("falling-prices/goods", "cut"), "inflation")) < 0.2 && Math.abs(last(compared("falling-prices/goods", "cut"), "unemployment") - 4) < 0.2,
  "falling-prices: left alone, the worried town grows normally again while unemployment stays near 9%": Math.abs(last(compared("falling-prices/spending", "leave"), "gdpGrowth") - 2) < 0.1 && Math.abs(last(compared("falling-prices/spending", "leave"), "unemployment") - 9) < 0.15,
  "falling-prices: even all the help at once can't push the worried town below 4%": low(played(round("falling-prices/spending").level, [[0, 0]], { from: 0, to: 99, spending: 5 }), "unemployment") > 4,
  "borrowed-houses: house prices rise by about half while inflation stays near 3%": Math.abs(top(compared("borrowed-houses", "leave"), "housePrice") - 1.5) < 0.1 && Math.abs(top(compared("borrowed-houses", "leave"), "inflation") - 3) < 0.4,
  "borrowed-houses: with little debt, house prices fall as much and jobs suffer far less": low(compared("borrowed-houses", "low-debt"), "housePrice", 6) < 0.75 && top(compared("borrowed-houses", "low-debt"), "unemployment") < 6.5,
  "borrowed-houses: spending all along gives the lowest peak, and adds 32% of public debt instead of 19%": top(compared("borrowed-houses", "always"), "unemployment") < top(compared("borrowed-houses", "spending"), "unemployment") - 0.3 && Math.abs(last(compared("borrowed-houses", "always"), "publicDebt") - 40 - 32) < 0.5 && Math.abs(last(compared("borrowed-houses", "spending"), "publicDebt") - 40 - 19) < 0.5 && top(compared("borrowed-houses", "always"), "debt") < top(compared("borrowed-houses", "spending"), "debt") - 3,
  "cushion: the earlier the refill, the fewer jobs lost": (() => { const u = (t: number) => top(played(round("cushion").level, null, { from: t, to: t + 1, rescue: 2 }), "unemployment"); return u(4.5) < u(6.3) && u(6.3) < u(7.5); })(),
  "queue: endless cash saves broke banks in the end, but jobs suffer for years": last(compared("queue/broke", "cash"), "unemployment") < 5.5 && run(compared("queue/broke", "cash"), { perYear: 12 }).filter((p) => p.unemployment > 6).length > 30,
  "japan: refilled at once, few jobs are lost, and after two years of waiting many are": (() => { const u = (t: number) => top(played(round("japan/admit").level, null, { from: t, to: t + 2, rescue: 3 }), "unemployment", 1990.5); return u(1990.5) < 4.5 && u(1992) > 6 && u(1993) > 7.5; })(),
  "cushion: after a cut to 0%, the cost of a loan dips and climbs back": (() => { const l = played(round("cushion").level, [[0, "auto"], [6.5, 0]]); return at(l, 7, "borrowingRate") < at(l, 6.5, "borrowingRate") - 1 && at(l, 9, "borrowingRate") > at(l, 6.5, "borrowingRate"); })(),
  "london-1866: 10% without lending does no better than nothing, and lending at a normal rate beats 10%": top(compared("london-1866", "rate-only"), "unemployment") >= top(compared("london-1866", "nothing"), "unemployment") && top(played(round("london-1866").level, null, { from: 1866.35, to: 1871, emergencyCash: 0.8 }), "unemployment") < top(compared("london-1866", "history"), "unemployment"),
  "crisis-2008: 6.7% with what was really done, and 0% at Lehman peaks almost as high as no help": near(top(compared("crisis-2008", "history"), "unemployment", 2005), 6.7) && top(played(crisis, [[1998, "auto"], [2008.7, 0]]), "unemployment") > top(crisis, "unemployment") - 0.3 && top(played(crisis, [[1998, "auto"], [2008.7, 0]]), "unemployment") < top(crisis, "unemployment"),
  "depression: past 12% with what was really done, about 7% with help in 1930": top(compared("depression", "history"), "unemployment") > 12 && Math.abs(top(compared("depression", "help-1930"), "unemployment") - 7) < 0.4,
  "japan: hiding loses fewer jobs at first and ends poorer": top(compared("japan/admit", "history"), "unemployment", 1991) < top(compared("japan/admit", "refill"), "unemployment", 1991) - 1 && last(compared("japan/admit", "refill"), "gdp") > last(compared("japan/admit", "history"), "gdp") + 2,
};
for (const [f, ok] of Object.entries(facts)) expect(ok, `not true in the engine: ${f}`);
export { facts, top, low, last, compared, round };

/** Text: same shape in both languages, and one entry for every id used in play.ts. */
const files = ["en", "fr"].map((x) => new URL(`./text/${x}.json`, import.meta.url)).filter((f) => existsSync(f));
const texts = files.map((f) => JSON.parse(readFileSync(f, "utf8")));
const shape = (x: unknown): unknown => (Array.isArray(x) ? x.map(shape) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x === "number" ? x : typeof x);
if (texts.length === 2) for (const id of new Set([...Object.keys(texts[0]), ...Object.keys(texts[1])])) expect(JSON.stringify(shape(texts[0][id])) === JSON.stringify(shape(texts[1][id])), `text: ${id} differs in shape between the languages`);
for (const [i, t] of texts.entries()) for (const l of levels) {
  const x = t[l.id], where = `${["en", "fr"][i]}: ${l.id}`;
  if (!x) { if (process.argv.includes("--all")) problems.push(`${where}: no text`); continue; }
  for (const k of ["title", "situation", "why", "leftOut"]) expect(!!x[k]?.trim(), `${where}: no ${k}`);
  const same = (what: string, have: object | undefined, want: string[]) => expect([...Object.keys(have ?? {})].sort().join() === [...new Set(want)].sort().join(), `${where}: ${what} has ${Object.keys(have ?? {})}, needs ${[...new Set(want)]}`);
  same("rounds", x.rounds, l.rounds.map((r) => r.id)); same("shocks", x.shocks, l.rounds.flatMap((r) => r.shocks.map((s) => s.id))); same("news", x.news, l.rounds.flatMap((r) => r.news.map((n) => n.id)));
  same("compare", x.compare, l.rounds.flatMap((r) => r.compare.map((c) => c.id))); same("who", x.who, l.rounds.flatMap((r) => r.levers));
  expect(x.situation.split(/[.?!](?:\s|$)/).filter(Boolean).length <= 3, `${where}: situation is longer than 3 sentences`);
  for (const r of l.rounds) {
    const y = x.rounds?.[r.id] ?? {};
    expect(!!y.goal?.trim(), `${where}/${r.id}: no goal`);
    expect(!!y.won === !!r.goals.length && !!y.lost === !!r.goals.length, `${where}/${r.id}: won and lost go with goals`);
    for (const g of r.goals) { const n = String(g.above ?? g.below); expect(y.goal.includes(i ? n.replace(".", ",") : n), `${where}/${r.id}: the goal does not say ${n}`); }
    for (const q of y.predict ?? []) expect(q.options?.length >= 2 && q.options.length <= 4 && q.answer >= 0 && q.answer < q.options.length && !!q.why, `${where}/${r.id}: bad prediction`);
  }
  const all = JSON.stringify(x);
  expect(!/—|'/.test(all), `${where}: long dash or straight apostrophe`);
  if (i === 1) expect(!/[^\u00a0\u202f"][:;?!%»](?=[\s"])|«[^\u00a0\u202f]/.test(all.replace(/":/g, "")), `${where}: needs a non-breaking space`);
}
for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problems` : `OK: ${levels.length} levels, text for ${texts.map((t) => Object.keys(t).length).join(" and ")}`);
process.exitCode = problems.length ? 1 : 0;

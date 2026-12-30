// The story each real case has to tell. Shapes and order of events, never exact historical figures.
import { cases, without } from "../src/index.ts";
import type { Level, Point } from "../src/index.ts";

export const after = (ps: Point[], year: number) => ps.filter((p) => p.year >= year);
export const top = (ps: Point[], f: (p: Point) => number) => ps.reduce((m, p) => (f(p) > f(m) ? p : m));
export const at = (ps: Point[], year: number) => ps.reduce((m, p) => (Math.abs(p.year - year) < Math.abs(m.year - year) ? p : m));
/** Year something first becomes true, or Infinity. */
export const when = (ps: Point[], f: (p: Point) => boolean) => ps.find(f)?.year ?? Infinity;
export const lostOutput = (ps: Point[]) => -ps.reduce((a, p) => a + p.output, 0) / 12;

type Check = [string, (ps: Point[]) => boolean];
const turn = (ps: Point[]) => after(ps, 1979.75);
const bust = (ps: Point[]) => after(ps, 2006);
export const stories: { key: string; level: Level; checks: Check[]; knownGaps: Check[] }[] = [
  {
    key: "inflation1979", level: cases.inflation1979,
    checks: [
      ["inflation climbs and trust is lost before the turn", (ps) => at(ps, 1978.9).inflation > 4 && at(ps, 1978.9).trust < 0.5],
      ["the first oil shock brings high inflation and lost jobs together", (ps) => ps.some((p) => p.year > 1974.5 && p.year < 1976.5 && p.inflation > 4.5 && p.unemployment > 5.5)],
      ["real rates rise, then output falls, then jobs", (ps) => {
        const t = turn(ps), r = when(t, (p) => p.realRate > 4), y = when(t, (p) => p.output < -1), u = when(t, (p) => p.unemployment > 6);
        return r < y && y < u && u < Infinity;
      }],
      ["unemployment peaks before inflation is beaten", (ps) => top(turn(ps), (p) => p.unemployment).year < when(after(ps, 1980.5), (p) => p.inflation < 4)],
      ["inflation ends low and jobs come back", (ps) => at(ps, 1986).inflation < 4 && at(ps, 1987).unemployment < 6],
      ["trust comes back last", (ps) => at(ps, 1984).trust < 0.4 && ps.at(-1)!.trust > 0.5],
    ],
    knownGaps: [["unemployment gets near 10%", (ps) => top(turn(ps), (p) => p.unemployment).unemployment > 9]],
  },
  {
    key: "crisis2008", level: cases.crisis2008,
    checks: [
      ["houses fall, then banks weaken, then jobs go", (ps) => {
        const h = top(ps, (p) => p.housePrice).year, b = when(bust(ps), (p) => p.weakness > 0.2), u = when(bust(ps), (p) => p.unemployment > 5.75);
        return h < b && b < u && u < Infinity;
      }],
      ["households pay debt back", (ps) => Math.min(...bust(ps).map((p) => p.borrowing)) < -2],
      ["the central bank cuts most of the way to zero", (ps) => Math.min(...bust(ps).map((p) => p.rate)) < 1.5],
      ["prices never spiral down", (ps) => Math.min(...ps.map((p) => p.inflation)) > -2],
      ["Lehman's failure sets off a panic, and the rescue ends it", (ps) => top(bust(ps), (p) => p.fear).fear > 0.2 && at(ps, 2010).fear < 0.05],
      ["the economy recovers", (ps) => ps.at(-1)!.unemployment < 5.5],
    ],
    knownGaps: [
      ["unemployment gets near 10%", (ps) => top(bust(ps), (p) => p.unemployment).unemployment > 8],
    ],
  },
  {
    key: "japan1990", level: cases.japan1990,
    checks: [
      ["bank trouble keeps growing for years after the bubble", (ps) => top(after(ps, 1990), (p) => p.weakness).year - top(ps, (p) => p.housePrice).year > 5],
      ["output stays low for most of a decade", (ps) => after(ps, 1990).filter((p) => p.output < -1).length / 12 > 6],
      ["rates get stuck near zero", (ps) => Math.min(...after(ps, 1990).map((p) => p.rate)) < 0.5],
      ["inflation stays close to zero without spiralling", (ps) => after(ps, 1993).every((p) => Math.abs(p.inflation) < 1.5)],
      ["no depositor panic, because deposits are backed", (ps) => Math.max(...ps.map((p) => p.fear)) < 0.05],
    ],
    knownGaps: [
      ["prices fall for years around 2000", (ps) => after(ps, 1998).filter((p) => p.inflation < 0).length > 36],
      ["unemployment is still rising in the late 1990s", (ps) => top(after(ps, 1991), (p) => p.unemployment).year > 1998],
    ],
  },
  {
    key: "depression1929", level: cases.depression1929,
    checks: [
      ["a bank panic breaks out by itself, years after the peak", (ps) => { const y = when(ps, (p) => p.fear > 0.3); return y > 1930.5 && y < 1934; }],
      ["the slump is the deepest of the four cases", (ps) => Math.min(...ps.map((p) => p.output)) < -10],
      ["backing the banks ends the panic", (ps) => at(ps, 1935).fear < 0.1],
      ["prices fall", (ps) => Math.min(...ps.map((p) => p.inflation)) < -0.5],
    ],
    knownGaps: [
      ["unemployment gets near 25%", (ps) => top(ps, (p) => p.unemployment).unemployment > 20],
      ["prices fall by several percent a year", (ps) => Math.min(...ps.map((p) => p.inflation)) < -5],
    ],
  },
];
export { without };

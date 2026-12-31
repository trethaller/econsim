// One attempt at one round: runs the engine a month at a time, and lets the player look back or start again from any month.
import { bondPrice, readings, Simulation } from "../../../engine/src/index.ts";
import type { Level } from "../../../engine/src/index.ts";
import { CONCEPT, leverPart, metricPart, shockPart } from "./parts.ts";
import type { Part, Snap } from "./parts.ts";
import { boardLinks, LOOPS } from "./links.ts";
import type { Controls, Goal, Limit, LeverKey, Metric, Round } from "./types.ts";

export interface Action { month: number; set: Partial<Controls> }
const IDLE: Controls = { rate: null, spending: 0, taxes: 0, rescue: 0, guarantee: 0, emergencyCash: 0 };
type Limits = Partial<Record<LeverKey, Limit>>;

/** Plays a level month by month with a list of player actions. The same actions always give the same run. */
export class Runner {
  sim: Simulation;
  month = 0;
  snaps: Snap[] = [];
  controls: Controls;
  since: Partial<Record<LeverKey, number>> = {};
  /** Levers that ran for their time, or were switched off again. They work once. */
  used: LeverKey[] = [];
  /** Total production in the last months, to measure growth over a quarter as statistics offices do. Otherwise growth would jump the moment a lever moves. */
  readonly made: number[];
  /** What the bond on the board pays, fixed when the level starts. */
  readonly coupon: number;
  private limits: Limits;

  constructor(level: Level, start: Partial<Controls> = {}, limits: Limits = {}, public actions: Action[] = [], before?: Runner) {
    this.sim = new Simulation(level);
    const r = readings(this.sim.state, this.sim.inputs(), this.sim.config);
    this.coupon = before?.coupon ?? r.bondYield;
    this.made = before ? before.made.slice(-4, -1).map((v) => (v / before.made.at(-1)!) * r.gdp) : [3, 2, 1].map((n) => r.gdp / (1 + this.sim.config.shared.growth / 100) ** (n / 12));
    this.made.push(r.gdp);
    this.controls = { ...IDLE, ...start };
    this.limits = limits;
    this.apply();
    this.snaps.push(this.snap());
  }
  private apply() {
    for (const a of this.actions) if (a.month === this.month) {
      for (const [k, v] of Object.entries(a.set) as [LeverKey, number | null][]) {
        if (this.used.includes(k)) continue;
        if (v && !this.controls[k]) this.since[k] = this.month;
        if (!v && this.controls[k] && this.limits[k]?.years && this.month > (this.since[k] ?? 0)) this.used = [...this.used, k];
        this.controls = { ...this.controls, [k]: v };
      }
    }
    for (const [k, l] of Object.entries(this.limits) as [LeverKey, Limit][])
      if (l.years && this.controls[k] && this.month - (this.since[k] ?? 0) >= l.years * 12) { this.controls = { ...this.controls, [k]: 0 }; this.used = [...this.used, k]; }
    const { rate, ...levers } = this.controls;
    this.sim.playerRate = rate;
    this.sim.playerLevers = levers;
  }
  snap(): Snap {
    const p = this.sim.policy(), s = { ...this.sim.state, rate: typeof p === "number" ? Math.max(this.sim.config.shared.rateFloor, p) : this.sim.state.rate };
    const x = this.sim.inputs(), r = readings(s, x, this.sim.config);
    return { ...s, ...r, gdpGrowth: ((r.gdp / this.made.at(-4)!) ** 4 - 1) * 100, x, year: this.sim.year, bondPrice: bondPrice(this.coupon, r.bondYield), controls: this.controls, used: this.used };
  }
  step() {
    this.sim.advance(1 / 12);
    this.month++;
    this.made.push(readings(this.sim.state, this.sim.inputs(), this.sim.config).gdp);
    this.apply();
    this.snaps.push(this.snap());
  }
  /** Changes a lever now. The current month shows it at once. */
  act(a: Action) {
    this.actions = [...this.actions, a];
    this.apply();
    this.snaps[this.month] = this.snap();
  }
  runTo(month: number) { while (this.month < month && !this.sim.done) this.step(); return this; }
}

/** What happens over the next years if nothing changes. Knows only what is going on today, so it can't give away an event to come. */
export function forecast(r: Runner, months: number, limits: Limits): Snap[] {
  const l = r.sim.level, now = r.sim.year, years = months / 12;
  if (months < 1) return [];
  const events = (l.events ?? []).filter((e) => e.from <= now + 1e-9 && now < e.to).map((e) => ({ ...e, from: now - 1, to: now + years + 1 }));
  const policy = (l.policy ?? []).filter((p) => p.from <= now + 1e-9).slice(-1);
  const f = new Runner({ ...l, startYear: now, years, start: { ...r.sim.state }, events, policy }, r.controls, limits, [], r);
  for (const [k, m] of Object.entries(r.since) as [LeverKey, number][]) f.since[k] = m - r.month;
  f.used = r.used;
  return f.runTo(months).snaps;
}

/** Everything produced above or below a normal pace from one month to another, in % of one normal year. Growth is a speed and heals, this total doesn't. */
export function produced(snaps: Snap[], from: number, to: number, growth: number): number {
  const start = snaps[from];
  return snaps.slice(from + 1, to + 1).reduce((a, x) => a + (100 * (x.gdp / (start.capacity * Math.exp((growth / 100) * (x.year - start.year))) - 1)) / 12, 0);
}

export type GoalState = "met" | "failed" | "open";
export function judge(g: Goal, snaps: Snap[], partOf: (m: string) => Part, done: boolean): { state: GoalState; value: number } {
  const v = partOf(g.metric).value, from = g.from ?? -Infinity, to = g.to ?? Infinity;
  const xs = snaps.filter((s) => s.year >= from - 1e-6 && s.year <= to + 1e-6).map(v);
  if (!xs.length) return { state: "open", value: NaN };
  const value = g.stat === "max" ? Math.max(...xs) : g.stat === "min" ? Math.min(...xs) : xs.at(-1)!;
  const ok = (g.below === undefined || value < g.below) && (g.above === undefined || value > g.above);
  // The highest and lowest values so far can only get worse against a limit on their own side.
  const final = !ok && ((g.stat === "max" && g.above === undefined) || (g.stat === "min" && g.below === undefined));
  return { state: done ? (ok ? "met" : "failed") : final ? "failed" : "open", value };
}

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Session {
  readonly parts: Part[];
  readonly byId: Record<string, Part>;
  readonly links;
  readonly loops;
  readonly total: number;
  readonly playMonth: number;
  /** Slow enough to see a change coming before the news of it. The Faster key is for the quiet years. */
  readonly secondsPerYear: number;
  readonly others: { id: string; snaps: Snap[] }[];
  readonly goalLimits: Limits;

  private runner: Runner;
  snaps = $state.raw<Snap[]>([]);
  /** The next three years if nothing changes, for the chart. */
  future = $state.raw<Snap[]>([]);
  /** The forecast before the levers moved in this month, to see what the change does. */
  before = $state.raw<Snap[] | null>(null);
  /** The same, up to the end of the level, to judge the goals. */
  private outlook: Snap[] = [];
  actions = $state.raw<Action[]>([]);
  previous = $state.raw<Snap[] | null>(null);
  /** The month the board shows. */
  view = $state(0);
  playing = $state(false);
  fast = $state(false);
  /** Which run the board shows: the player's own, or one to compare with. */
  shown = $state("you");
  selected = $state("");
  news = $state<string | null>(null);
  done = $state(false);
  /** A goal that was just lost for good. Time stops once, so the player can go back. */
  missed = $state.raw<Goal | null>(null);
  private warned = false;
  private seen = new Set<string>();
  private clock = 0;
  private frame = 0;
  onfinish: () => void = () => {};

  constructor(readonly round: Round, readonly levelNumber: number, saved?: { actions: Action[]; month: number }) {
    const { level } = round;
    this.total = Math.round(level.years * 12);
    this.playMonth = Math.round(((round.playFrom ?? level.startYear) - level.startYear) * 12);
    this.secondsPerYear = Math.max(5, Math.min(10, 80 / ((this.total - this.playMonth) / 12)));
    this.goalLimits = round.leverLimits ?? {};
    this.runner = this.fresh([]);
    const c = this.runner.sim.config, first = this.runner.snaps[0];
    // Spending joins jobless on every board, because it is what the levers act on.
    const gauges = [...new Set<Metric>(["rate", ...(round.gauges.includes("unemployment") ? (["output"] as Metric[]) : []), ...(round.gauges as Metric[])])];
    this.parts = [
      ...gauges.map((m) => metricPart(m, c, first)),
      ...round.levers.filter((l) => l !== "rate").map((l) => leverPart(l as Exclude<LeverKey, "rate">, round.leverLimits?.[l])),
      // An event that acts on nothing this board shows would only be a loose card.
      ...round.shocks.filter((h) => boardLinks(new Set([...gauges.map((m) => CONCEPT[m]), h.id]), round.shocks, c, levelNumber).some((l) => l.from === h.id)).map((s) => shockPart(s.id, s.input, s.icon)),
    ].map((p) => (p.metric === "rate" && !round.levers.includes("rate") ? { ...p, lever: undefined } : p));
    this.byId = Object.fromEntries(this.parts.map((p) => [p.id, p]));
    const ids = new Set(Object.keys(this.byId));
    this.links = boardLinks(ids, round.shocks ?? [], c, levelNumber);
    this.loops = LOOPS.filter((l) => l.parts.every((p) => ids.has(p)));
    this.others = round.compare.map(({ id, level }) => ({ id, snaps: new Runner(level).runTo(Math.round(level.years * 12)).snaps }));
    this.selected = ids.has("unemployment") ? "unemployment" : this.parts[0].id;
    this.actions = saved?.actions ?? [];
    this.runner = this.fresh(this.actions).runTo(Math.max(this.playMonth, saved?.month ?? 0));
    for (const n of round.news ?? []) if (this.monthOf(n.at) < this.runner.month) this.seen.add(n.id);
    this.done = this.runner.month >= this.total;
    this.view = this.runner.month;
    this.publish();
  }
  private fresh(actions: Action[]) {
    const { level, rate, startRate = 4 } = this.round;
    if (rate === "auto") return new Runner(level, {}, this.goalLimits, actions);
    // A level with its own policy shows what others did with the rate before the player took over.
    if (level.policy) return new Runner(level, {}, this.goalLimits, [{ month: this.playMonth, set: { rate: startRate } }, ...actions]);
    return new Runner(level, { rate: startRate }, this.goalLimits, actions);
  }
  private publish() {
    this.outlook = this.done ? [] : forecast(this.runner, this.total - this.runner.month, this.goalLimits);
    this.snaps = [...this.runner.snaps];
    this.future = this.outlook.slice(0, 37);
  }
  monthOf(year: number) { return Math.round((year - this.round.level.startYear) * 12); }
  get now() { return this.snaps.length - 1; }
  get live() { return this.view >= this.now && !this.done; }
  get shownSnaps() { return this.shown === "you" ? this.snaps : this.others.find((o) => o.id === this.shown)?.snaps ?? this.snaps; }
  get snap(): Snap { const s = this.shownSnaps; return s[Math.min(this.view, s.length - 1)]; }
  /** How far prices have come since the player took over, from 100. Inflation is the speed, prices are the distance. */
  get prices() { return this.shownSnaps.slice(0, this.view + 1).reduce((a, x, i) => (i > this.playMonth ? a * (1 + x.inflation / 1200) : a), 100); }
  /** The first two levels stay simple. After that, any board with spending can count what a slump costs. */
  get counts() { return this.levelNumber > 2 && !!this.byId.spending; }
  private growth() { return this.runner.sim.config.shared.growth; }
  /** What each run came to, side by side: the player's own first. A cost means little until you see what the other choices cost. */
  get bill() {
    const paid = this.round.levers.some((l) => l === "spending" || l === "taxes" || l === "rescue");
    return [{ id: "you", snaps: this.snaps }, ...this.others].map(({ id, snaps }) => {
      const mine = snaps.slice(this.playMonth), end = mine.at(-1)!;
      return { id, jobless: Math.max(...mine.map((x) => x.unemployment)), inflation: end.inflation, production: produced(snaps, this.playMonth, snaps.length - 1, this.growth()), debt: paid ? end.publicDebt - mine[0].publicDebt : undefined };
    });
  }
  /** Production gained or lost up to the shown month, on the shown run. */
  get production() { return produced(this.shownSnaps, this.playMonth, this.view, this.growth()); }
  /** The same for the player's own run, up to now. */
  get ownProduction() { return produced(this.snaps, this.playMonth, this.now, this.growth()); }
  /** Twelve months after the shown month: what really came, or else the forecast that the dotted line shows. */
  get ahead(): Snap | undefined { const m = this.view + 12, past = this.shownSnaps; return m < past.length && (this.shown !== "you" || this.done || m <= this.now) ? past[m] : this.shown === "you" && !this.done ? this.future[m - this.now] : undefined; }
  partOf = (m: string): Part => this.parts.find((p) => p.metric === m) ?? metricPart(m as Metric, this.runner.sim.config, this.runner.snaps[0]);
  get goals() {
    const past = this.snaps.slice(this.playMonth), all = this.outlook.length ? [...past, ...this.outlook] : past, near = this.now + this.future.length - 1 >= this.total;
    return this.round.goals.map((g) => {
      const now = judge(g, past, this.partOf, this.done);
      // Would it be missed if nothing changed?
      const later = judge(g, all, this.partOf, true).state;
      // On its way, but not there yet.
      const here = this.partOf(g.metric).value(this.snap), out = !(g.below === undefined || here < g.below) || !(g.above === undefined || here > g.above);
      return { goal: g, ...now, near, risk: now.state === "open" && later === "failed", away: now.state === "open" && out };
    });
  }
  /** Rounds without goals are only there to watch. */
  get watching() { return !this.round.goals.length; }
  get won() { return this.done && this.goals.every((g) => g.state === "met"); }

  /** Changes a lever. In the past, this starts a new attempt from that month and keeps the old line to compare with. */
  set(key: LeverKey, value: number | null) {
    if (this.shown !== "you") return;
    const month = Math.max(this.view, this.playMonth);
    if (this.runner.controls[key] === value && month === this.now) return;
    if (month < this.now || this.done) {
      if (month >= this.total) return;
      this.previous = this.snaps;
      this.actions = this.actions.filter((a) => a.month < month || (a.month === month && !(key in a.set)));
      this.runner = this.fresh(this.actions).runTo(month);
      this.before = null;
      this.publish();
      for (const n of this.round.news ?? []) if (this.monthOf(n.at) > month) this.seen.delete(n.id);
      this.done = false;
      this.warned = false;
      this.missed = null;
      this.view = month;
      this.playing = false;
    }
    this.before ??= this.future;
    const same = this.actions.at(-1);
    this.actions = same?.month === month && key in same.set ? [...this.actions.slice(0, -1), { month, set: { ...same.set, [key]: value } }] : [...this.actions, { month, set: { [key]: value } }];
    this.runner.act({ month, set: { [key]: value } });
    this.runner.actions = this.actions;
    this.publish();
  }
  /** Whether changing a lever now would start a new attempt from the past. */
  get rewinds() { return this.shown === "you" && this.view < this.now && this.view >= this.playMonth; }

  toggle() { this.playing ? this.pause() : this.play(); }
  play() {
    if (this.done && this.view >= this.total) this.view = this.playMonth;
    this.news = this.missed = null;
    this.playing = true;
    cancelAnimationFrame(this.frame);
    let last = performance.now();
    const tick = (now: number) => {
      if (!this.playing) return;
      this.clock += Math.min(0.25, (now - last) / 1000) * (this.fast ? 3 : 1);
      last = now;
      const month = this.secondsPerYear / 12;
      while (this.clock >= month && this.playing) { this.clock -= month; this.month(); }
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  pause() { this.playing = false; cancelAnimationFrame(this.frame); }
  private month() {
    if (this.view < this.now) { // looking back
      this.view++;
      if (this.view >= this.now) this.pause();
      return;
    }
    if (this.done) return this.pause();
    this.before = null;
    this.runner.step();
    this.done = this.runner.month >= this.total;
    this.publish();
    this.view = this.runner.month;
    const n = (this.round.news ?? []).find((n) => !this.seen.has(n.id) && this.monthOf(n.at) <= this.runner.month);
    if (n) { this.seen.add(n.id); this.news = n.id; this.pause(); }
    if (!this.done && !this.warned) {
      const lost = this.goals.find((g) => g.state === "failed");
      if (lost) { this.warned = true; this.missed = lost.goal; this.pause(); }
    }
    if (this.done) { this.pause(); this.onfinish(); }
  }
  /** Far enough back for another choice to make a difference, and at a piece of news if there is one, to skip the calm before it. */
  goBack() {
    const least = Math.max(this.playMonth, this.now - Math.max(24, this.total * 0.2)), news = this.round.news.map((n) => this.monthOf(n.at)).filter((m) => m >= least && m <= this.now - 9);
    this.look(news.length ? Math.min(...news) : least);
  }
  look(month: number) {
    this.pause();
    this.news = this.missed = null;
    this.view = Math.max(0, Math.min(this.now, Math.round(month)));
  }
  destroy() { this.pause(); }
  /** Months between moving pictures. Nothing should glide for people who asked for less motion. */
  get glide() { return reduced() ? 0 : (this.secondsPerYear / 12 / (this.fast ? 3 : 1)) * 1000; }
}


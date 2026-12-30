// A level is data: an economy, a starting point, and things that happen to it.
import { configure, INPUTS, merge, normalState, readings, STANDARD_RULE, step } from "./model.ts";
import type { Inputs, Parts, Policy, RateRule, Readings, Settings, Shared, State } from "./model.ts";

export interface Level {
  name: string;
  startYear: number;
  years: number;
  parts?: Partial<Parts>;
  settings?: Partial<Settings>;
  start?: Partial<State>;
  /** Shocks and levers, active from `from` up to `to` (calendar years). Overlapping events add up, except guarantee, where the highest wins. */
  events?: ({ from: number; to: number; note?: string } & Partial<Inputs>)[];
  /** Who sets the interest rate. The last entry that has started applies. A number holds the rate there. */
  policy?: { from: number; rate: number | Partial<RateRule> }[];
}

export type Point = { year: number } & State & Readings;
/** Steps per year. Fine enough that halving the step barely changes a run. */
export const STEPS = 96;

export class Simulation {
  readonly level: Level;
  readonly config;
  state: State;
  /** Set by a player. Overrides the level's own policy while it is not null. */
  playerRate: number | null = null;
  /** Set by a player. Added to the level's events. */
  playerLevers: Partial<Pick<Inputs, "spending" | "rescue" | "guarantee">> = {};
  private ticks = 0;

  constructor(level: Level, shared?: Partial<Shared>) {
    this.level = level;
    this.config = configure({ parts: level.parts, settings: level.settings, shared });
    this.state = merge(normalState(this.config), level.start, "start");
    for (const { from, to, note, ...effects } of level.events ?? []) {
      merge(INPUTS, effects, "event effect");
      if (!(from < to)) throw new Error(`Event must end after it starts: ${note ?? from}`);
    }
    for (const p of level.policy ?? []) if (typeof p.rate !== "number") merge(STANDARD_RULE, p.rate, "rate rule");
  }

  get year() { return this.level.startYear + this.ticks / STEPS; }
  get done() { return this.ticks >= this.level.years * STEPS; }

  inputs(): Inputs {
    const total = { ...INPUTS };
    const active = (this.level.events ?? []).filter((e) => e.from <= this.year && this.year < e.to);
    const sources: Partial<Inputs>[] = [...active, this.playerLevers];
    for (const source of sources) {
      for (const k of Object.keys(INPUTS) as (keyof Inputs)[]) {
        const v = source[k] ?? 0;
        total[k] = k === "guarantee" ? Math.max(total[k], v) : total[k] + v;
      }
    }
    return total;
  }

  policy(): Policy {
    if (this.playerRate !== null) return this.playerRate;
    const p = (this.level.policy ?? []).filter((p) => p.from <= this.year).at(-1);
    return typeof p?.rate === "number" ? p.rate : { ...STANDARD_RULE, ...p?.rate };
  }

  /** The current state plus everything derived from it, ready to show. */
  point(): Point { return { year: this.year, ...this.state, ...readings(this.state, this.inputs(), this.config) }; }

  advance(years: number) {
    const end = Math.min(this.ticks + Math.round(years * STEPS), this.level.years * STEPS);
    for (; this.ticks < end; this.ticks++) this.state = step(this.state, this.inputs(), this.policy(), this.config, 1 / STEPS);
  }
}

/** Runs a whole level with nobody playing. Returns `perYear` points a year. */
export function run(level: Level, options: { shared?: Partial<Shared>; perYear?: number } = {}): Point[] {
  const sim = new Simulation(level, options.shared);
  const out = [sim.point()];
  while (!sim.done) { sim.advance(1 / (options.perYear ?? 12)); out.push(sim.point()); }
  return out;
}

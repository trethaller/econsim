// The shape of the level texts in ../../../levels/text, and names for what ../../../levels/play.ts exports.
import type { Goal, Lever, Metric as Any, PlayLevel, Round } from "../../../levels/play.ts";

export type { Goal, PlayLevel, Round };
export type LeverKey = Lever;
/** An event's card shows a state of its own (label, then rest or on). Its links say why they push. */
export interface ShockText { name: string; about: string; label: string; rest: string; on: string; link: string; linkSpending?: string }
export type Shock = Round["shocks"][number];
export type Limit = { value: number; years?: number; min?: number };
/** Engine numbers the board knows how to show. */
export type Metric = Extract<Any,
  | "rate" | "output" | "unemployment" | "inflation" | "expectedInflation" | "realRate" | "borrowingRate" | "housePrice" | "debt" | "cushion" | "cashShort"
  | "fear" | "trust" | "bondYield" | "bondPrice" | "deficit" | "publicDebt" | "gdp" | "gdpGrowth">;
export interface Question { question: string; options: string[]; answer: number; why: string }
export interface RoundText { name?: string; situation?: string; goal: string; predict: Question[]; won?: string; lost?: string; /** How to win, in plain numbers. Shown from the second miss on. */ hint?: string }
/** The words of one level, in one language. */
export interface LevelText {
  title: string; situation: string; why: string; leftOut?: string; real?: string;
  rounds: Record<string, RoundText>;
  shocks: Record<string, ShockText>;
  news: Record<string, string>;
  compare: Record<string, string>;
  who: Partial<Record<LeverKey, string>>;
}
export type Controls = { rate: number | null; spending: number; taxes: number; rescue: number; guarantee: number; emergencyCash: number };


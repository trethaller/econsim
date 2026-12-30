// Real cases. Only starting conditions, settings, shocks and policy. No case has a rule of its own.
import type { Level } from "./level.ts";

const allBanking = { trust: true, debt: true, banks: true, panic: true };
/** Too timid: the rate rises by less than inflation does, so real borrowing costs fall. */
const TIMID = { onInflation: 0.8, onOutput: 0, bias: -0.9 };

export const inflation1979: Level = {
  name: "The 1970s inflation and the 1979 turn", startYear: 1965, years: 25, parts: { trust: true },
  events: [
    { from: 1966, to: 1973.75, demand: 3, note: "years of overheating" },
    { from: 1973.75, to: 1975, supply: 6, note: "first oil shock" },
    { from: 1975.5, to: 1979.75, demand: 3, note: "overheating again" },
    { from: 1979, to: 1980.5, supply: 4, note: "second oil shock" },
  ],
  policy: [{ from: 1965, rate: TIMID }, { from: 1979.75, rate: { onInflation: 2 } }],
};
export const crisis2008: Level = {
  name: "The 2008 crisis", startYear: 1998, years: 22, parts: allBanking,
  settings: { normalDebt: 70, backstop: 0.5 }, // deposits were insured, short-term funding for shadow banks was not
  events: [
    { from: 2002, to: 2006.5, optimism: 0.22, note: "housing boom" },
    { from: 2008.7, to: 2008.9, scare: 4, note: "Lehman Brothers fails" },
    { from: 2008.75, to: 2020, guarantee: 0.9, note: "government stands behind banks" },
    { from: 2008.75, to: 2009.75, rescue: 2, note: "bank rescue" },
    { from: 2009, to: 2011, spending: 2, note: "stimulus" },
  ],
};
export const japan1990: Level = {
  name: "Japan's lost decade", startYear: 1984, years: 24, parts: allBanking,
  settings: { normalDebt: 100, honesty: 0.2, normalUnemployment: 2.5, inflationTarget: 1, neutralRate: 1, backstop: 0.9 },
  events: [
    { from: 1986, to: 1990.5, optimism: 0.35, note: "land and stock boom" },
    { from: 1992.5, to: 1997, spending: 1, note: "stimulus packages" },
    { from: 1998.5, to: 2001, spending: 1, note: "stimulus packages" },
    { from: 1998.25, to: 2000.25, rescue: 1, note: "bank rescues" },
  ],
};
export const depression1929: Level = {
  name: "The Great Depression", startYear: 1922, years: 18, parts: allBanking,
  settings: { normalDebt: 100, normalUnemployment: 4, inflationTarget: 0, backstop: 0 },
  events: [
    { from: 1925, to: 1929.75, optimism: 0.3, note: "boom" },
    { from: 1933.25, to: 1940, guarantee: 0.9, note: "bank holiday, then deposit insurance" },
  ],
};
export const cases = { inflation1979, crisis2008, japan1990, depression1929 };
/** The same level with some events left out, for what-if runs. */
export const without = (level: Level, ...effects: string[]): Level => ({ ...level, events: level.events?.filter((e) => !effects.some((k) => k in e)) });

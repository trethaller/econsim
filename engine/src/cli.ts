// node src/cli.ts <case name or path to a level .json>   prints a table, one row per half year
import { readFileSync } from "node:fs";
import { cases } from "./cases.ts";
import { run } from "./level.ts";
import type { Level, Point } from "./level.ts";

const arg = process.argv[2] ?? "";
const level: Level | undefined = arg.endsWith(".json") ? JSON.parse(readFileSync(arg, "utf8")) : cases[arg as keyof typeof cases];
if (!level) { console.error(`Usage: node src/cli.ts <${Object.keys(cases).join(" | ")} | level.json>`); process.exit(1); }
const columns: [string, (p: Point) => number][] = [
  ["output", (p) => p.output], ["jobless", (p) => p.unemployment], ["inflat", (p) => p.inflation], ["trust", (p) => p.trust], ["rate", (p) => p.rate],
  ["houses", (p) => p.housePrice * 100], ["debt", (p) => p.debt], ["cushion", (p) => p.cushion], ["weak", (p) => p.weakness], ["fear", (p) => p.fear], ["nocash", (p) => p.cashShort], ["borrow%", (p) => p.borrowingRate], ["growth", (p) => p.gdpGrowth], ["bond%", (p) => p.bondYield], ["pubdebt", (p) => p.publicDebt],
];
console.log(level.name + "\n" + "year".padEnd(8) + columns.map(([n]) => n.padStart(8)).join(""));
for (const p of run(level, { perYear: 2 })) console.log(p.year.toFixed(1).padEnd(8) + columns.map(([, f]) => f(p).toFixed(2).padStart(8)).join(""));

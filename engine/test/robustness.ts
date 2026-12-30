// node test/robustness.ts   Do the stories survive when every shared number is off by up to 20%?
import { run, SHARED } from "../src/index.ts";
import { stories } from "./checks.ts";
let seed = 1;
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const tries = 200;
for (const s of stories) {
  const passed = s.checks.map(() => 0); let every = 0;
  for (let i = 0; i < tries; i++) {
    const shared = Object.fromEntries(Object.entries(SHARED).map(([k, v]) => [k, v * (0.8 + 0.4 * random())]));
    const ps = run(s.level, { shared }), ok = s.checks.map(([, f]) => f(ps));
    ok.forEach((v, j) => (passed[j] += +v)); every += +ok.every(Boolean);
  }
  console.log(`${s.key}: whole story ${Math.round((100 * every) / tries)}%`);
  s.checks.forEach(([n], j) => console.log(`  ${Math.round((100 * passed[j]) / tries)}%  ${n}`));
}

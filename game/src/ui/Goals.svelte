<script lang="ts">
  // Each goal as a meter: the green zone is where the value must be, and the dot is where it is now.
  import type { Session } from "../lib/session.svelte.ts";
  import { t } from "../lib/i18n.svelte.ts";
  import { goalWords } from "../lib/goals.ts";
  import { CONCEPT } from "../lib/parts.ts";
  import type { Metric } from "../lib/types.ts";
  let { session: s, names, meters = true }: { session: Session; names: (id: string) => string; meters?: boolean } = $props();
  const groups = $derived((meters ? [...new Set(s.goals.map((g) => g.goal.metric))].map((m) => s.goals.filter((g) => g.goal.metric === m)) : s.goals.map((g) => [g])).map((goals) => {
    const m = goals[0].goal.metric, part = s.partOf(m), limits = goals.map((g) => g.goal.below ?? g.goal.above!);
    const seen = s.snaps.slice(s.playMonth).map(part.value), span = Math.max(part.swing * 0.5, ...limits.map((v) => Math.abs(v - part.normal))), lo = Math.min(Math.min(part.normal, ...limits) - span * 0.7, ...seen), hi = Math.max(Math.max(part.normal, ...limits) + span * 0.7, ...seen), X = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
    const state = goals.some((g) => g.state === "failed") ? "failed" : goals.every((g) => g.state === "met") ? "met" : goals.some((g) => g.risk) ? "risk" : goals.some((g) => g.away) ? "away" : goals.every((g) => g.near) ? "open" : "fine";
    return { m, id: CONCEPT[m as Metric], goals, X, now: part.value(s.snap), a: Math.max(lo, ...goals.map((g) => g.goal.above ?? -Infinity)), b: Math.min(hi, ...goals.map((g) => g.goal.below ?? Infinity)), limits, worst: goals.filter((g) => g.state === "failed" && g.goal.stat !== "end").map((g) => g.value), state };
  }));
</script>

{#each groups as g}
  <button class={g.state} title={t(`goal-state.${g.state}`)} style="--n:{groups.length}" onclick={() => (s.selected = g.id)}>
    <span class="t"><svg viewBox="0 0 20 20" aria-hidden="true">{#if g.state === "met"}<path d="M3 10.5l5 5L17 5" />{:else if g.state === "failed"}<path d="M4 4l12 12M16 4L4 16" />{:else}<path d="M4 1V19" /><path d="M5 2H18L14 7L18 12H5Z" fill="currentColor" stroke="none" />{/if}</svg><span class="w"><b>{names(g.id)}</b> {g.goals.map((x) => goalWords(x.goal, s.round)).join(t("comma")).replace(/-/g, "-\u2060")}</span></span>
    {#if meters}<span class="m"><i class="track"><i class="zone" style="left:{g.X(g.a)}%;right:{100 - g.X(g.b)}%"></i>{#each g.limits as v}<i class="limit" style="left:{g.X(v)}%"></i>{/each}{#each g.worst as v}<i class="worst" style="left:{Math.max(2, Math.min(98, g.X(v)))}%"></i>{/each}<i class="dot" class:out={!g.worst.length} style="left:{Math.max(3, Math.min(97, g.X(g.now)))}%"></i></i>{#if g.state === "risk"}<small>{t("goal-state.risk")}</small>{/if}</span>{/if}
  </button>
{/each}

<style>
  button { display: flex; flex-direction: column; justify-content: center; gap: 5px; text-align: left; font-family: var(--title); min-height: 44px; }
  .t { display: flex; align-items: center; gap: 0.32em; font: 600 16px/1.1 var(--title); white-space: nowrap; } .t svg { width: 17px; flex: none; margin-right: 2px; color: var(--good); fill: none; stroke: currentColor; stroke-width: 3; } .failed .t svg { color: var(--bad); }
  @media (max-width: 1100px) { button { min-width: 0; gap: 4px; } .t { font-size: 15px; line-height: 1.05; white-space: normal; } .w { min-width: 0; text-wrap: balance; } }
  .m { display: flex; align-items: center; gap: 10px; } small { font: 500 14px/1 var(--title); color: var(--dim); white-space: nowrap; } .risk small, .failed small { color: var(--bad); }
  i { display: block; } .track { position: relative; width: clamp(110px, calc((100vw - 580px) / var(--n) - 170px), 320px); height: 9px; border-radius: 3px; background: var(--line); } .zone { position: absolute; inset-block: 0; background: var(--zone); border-radius: 3px; } .limit { position: absolute; top: -3px; bottom: -3px; width: 3px; margin-left: -1.5px; background: var(--good); }
  .dot { position: absolute; top: 50%; width: 15px; height: 15px; margin: -7.5px; border-radius: 50%; background: var(--ink); border: 2px solid var(--panel); transition: left 0.2s linear; } .worst { position: absolute; top: 50%; width: 5px; height: 21px; margin: -10.5px -2.5px; border-radius: 2px; background: var(--bad); } .failed .dot.out { background: var(--bad); }
</style>

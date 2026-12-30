<script lang="ts">
  // Each goal as a meter: the green zone is where the value must be, and the dot is where it is now.
  import type { Session } from "../lib/session.svelte.ts";
  import { num, pct, t } from "../lib/i18n.svelte.ts";
  import { CONCEPT } from "../lib/parts.ts";
  import type { Goal, Metric } from "../lib/types.ts";
  let { session: s, names, meters = true }: { session: Session; names: (id: string) => string; meters?: boolean } = $props();
  const real = $derived(s.round.level.startYear > 100);
  const show = (g: Goal, v: number) => (g.metric === "bondPrice" ? num(v, 0) : pct(v, v % 1 ? 1 : 0));
  const words = (g: Goal) => t(`goal.${g.stat}.${g.below !== undefined ? "below" : "above"}`, { v: show(g, g.below ?? g.above!) }) + (g.stat !== "end" && g.from - (s.round.playFrom ?? 0) > 0.5 ? t("goal.from", { y: real ? g.from : t("year", { n: g.from + 1 }) }) : "");
  const groups = $derived((meters ? [...new Set(s.goals.map((g) => g.goal.metric))].map((m) => s.goals.filter((g) => g.goal.metric === m)) : s.goals.map((g) => [g])).map((goals) => {
    const m = goals[0].goal.metric, part = s.partOf(m), limits = goals.map((g) => g.goal.below ?? g.goal.above!);
    const span = Math.max(part.swing * 0.5, ...limits.map((v) => Math.abs(v - part.normal))), lo = Math.min(part.normal, ...limits) - span * 0.7, hi = Math.max(part.normal, ...limits) + span * 0.7, X = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
    const state = goals.some((g) => g.state === "failed") ? "failed" : goals.every((g) => g.state === "met") ? "met" : goals.some((g) => g.risk) ? "risk" : "open";
    return { m, id: CONCEPT[m as Metric], goals, X, now: part.value(s.snap), a: Math.max(lo, ...goals.map((g) => g.goal.above ?? -Infinity)), b: Math.min(hi, ...goals.map((g) => g.goal.below ?? Infinity)), limits, state };
  }));
</script>

{#each groups as g}
  <button class={g.state} onclick={() => (s.selected = g.id)}>
    <span class="t"><svg viewBox="0 0 20 20" aria-hidden="true">{#if g.state === "met"}<path d="M3 10.5l5 5L17 5" />{:else if g.state === "failed"}<path d="M4 4l12 12M16 4L4 16" />{:else}<path d="M4 1V19" /><path d="M5 2H18L14 7L18 12H5Z" fill="currentColor" stroke="none" />{/if}</svg><b>{names(g.id)}</b> {g.goals.map((x) => words(x.goal)).join(t("comma"))}</span>
    {#if meters}<span class="m"><i class="track"><i class="zone" style="left:{g.X(g.a)}%;right:{100 - g.X(g.b)}%"></i>{#each g.limits as v}<i class="limit" style="left:{g.X(v)}%"></i>{/each}<i class="dot" style="left:{g.X(g.now)}%"></i></i><small>{t(`goal-state.${g.state}`)}</small></span>{/if}
  </button>
{/each}

<style>
  button { display: flex; flex-direction: column; justify-content: center; gap: 5px; text-align: left; font-family: var(--title); min-height: 44px; }
  .t { display: flex; align-items: center; gap: 0.32em; font: 600 16px/1.1 var(--title); white-space: nowrap; } .t svg { width: 17px; flex: none; margin-right: 2px; color: var(--good); fill: none; stroke: currentColor; stroke-width: 3; } .failed .t svg { color: var(--bad); }
  .m { display: flex; align-items: center; gap: 10px; } small { font: 500 14px/1 var(--title); color: var(--dim); white-space: nowrap; } .risk small, .failed small { color: var(--bad); }
  i { display: block; } .track { position: relative; width: clamp(120px, 15vw, 220px); height: 9px; border-radius: 3px; background: var(--line); } .zone { position: absolute; inset-block: 0; background: var(--zone); border-radius: 3px; } .limit { position: absolute; top: -3px; bottom: -3px; width: 3px; margin-left: -1.5px; background: var(--good); }
  .dot { position: absolute; top: 50%; width: 15px; height: 15px; margin: -7.5px; border-radius: 50%; background: var(--ink); border: 2px solid var(--panel); transition: left 0.2s linear; } .failed .dot { background: var(--bad); }
</style>

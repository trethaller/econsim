<script lang="ts">
  // Something the player can only read: a dark, flat card with its instrument, value and recent past.
  import type { Session } from "../lib/session.svelte.ts";
  import { num, pct, t } from "../lib/i18n.svelte.ts";
  import Icon from "../ui/Icon.svelte";
  import Instrument from "./Instrument.svelte";
  import Spark from "./Spark.svelte";
  import { valueText } from "./geometry.ts";
  import type { Box } from "./geometry.ts";
  let { box: b, session: s, name, outside, quiet }: { box: Box; session: Session; name: string; outside: boolean; /** Before the guess is made, nothing may give the future away. */ quiet: boolean } = $props();
  const p = $derived(b.part), at = (px: number, least: number) => Math.max(least, px * b.k), text = $derived(valueText(p, s.snap));
  // How far prices have come since the player took over. Inflation is the speed, prices are the distance.
  const prices = $derived(b.id === "inflation" ? s.shownSnaps.slice(0, s.view + 1).reduce((a, x, i) => (i > s.playMonth ? a * (1 + x.inflation / 1200) : a), 100) : 0);
  /** On small cards a long second line would push the number up, so it goes. */
  const under = $derived.by(() => { const x = b.id === "inflation" ? `${t("prices")} ${num(prices, 0)}` : p.metric === "realRate" ? `${t("normal").toLowerCase()} ${pct(p.normal, p.normal % 1 ? 1 : 0)}` : p.unit ? t(`unit.${p.unit}`) : ""; return b.w < 130 && x.length > 10 && p.metric !== "output" && p.metric !== "gdpGrowth" ? "" : x; });
  /** Long names, more common in French, get smaller letters instead of being cut. */
  const title = $derived.by(() => { const most = Math.min(20, at(16.5, 13.5)); return Math.max(name.length > 22 ? at(11.5, 11) : at(12.5, 11.5), Math.min(most, (b.w - at(18, 15) - most * 1.7) / (name.length * 0.485))); });
  const face = $derived(Math.min(b.h - at(29, 24) - 8, b.w * (p.shock ? 0.35 : 0.43)));
</script>

<button class="card" class:sel={s.selected === b.id} class:outside aria-pressed={s.selected === b.id} style="left:{b.x}px;top:{b.y}px;width:{b.w}px;height:{b.h}px" onclick={(e) => { e.stopPropagation(); s.selected = b.id; }}>
  <span class="head" style="height:{at(29, 24)}px;font-size:{title}px"><Icon name={p.icon} size={at(18, 15)} /><span class="name">{name}</span></span>
  <span class="body">
    <span class="face" style="width:{face}px;height:{face}px"><Instrument part={p} snap={s.snap} ahead={p.shock || p.metric === "rate" || quiet ? undefined : s.ahead} glide={s.playing ? s.glide : 0} /></span>
    <span class="read">{#if p.shock}<small style="font-size:{Math.min(16, at(14, 12))}px">{t(`effect.${p.shock}`)}</small>{/if}<b style="font-size:{text.length > 7 ? at(18, 14.5) : at(text.length > 6 ? 21 : 24, 17)}px">{text}</b><small style="font-size:{Math.min(17, at(14.5, 12.5))}px">{under}</small>{#if !p.shock || b.h > 125}<Spark part={p} snaps={s.shownSnaps} view={s.view} />{/if}</span>
  </span>
</button>

<style>
  .card { position: absolute; display: flex; flex-direction: column; overflow: hidden; text-align: left; background: var(--card); border: 1.5px solid var(--line); border-radius: 10px; font-family: var(--title); } .card:hover { border-color: var(--dim); }
  .outside { border: 1.5px dashed var(--tick); } .sel { border-color: var(--ink); border-style: solid; box-shadow: 0 0 0 2px var(--ink); }
  .head { flex: none; display: flex; align-items: center; gap: 0.4em; padding: 0 0.5em; background: var(--card-head); font-weight: 600; line-height: 0.98; overflow: hidden; } .sel .head { background: var(--ink); color: var(--key-ink); }
  .name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; line-height: 1.12; padding-bottom: 1px; }
  .body { flex: 1; display: flex; align-items: center; gap: 3%; padding: 0 4% 0 2%; min-height: 0; } .face { flex: none; }
  .read { flex: 1; display: flex; flex-direction: column; gap: 1px; } b { line-height: 1.05; font-variant-numeric: tabular-nums; white-space: nowrap; } small { font-weight: 500; line-height: 1.12; color: var(--dim); }
</style>

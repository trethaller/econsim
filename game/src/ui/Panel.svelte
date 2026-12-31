<script lang="ts">
  // The selected part: its numbers, its control if the player has one, what affects it and what it affects.
  import { ICONS } from "../lib/icons.ts";
  import { entry, linkWhy } from "../lib/lexicon.ts";
  import { cap, num, pct, t } from "../lib/i18n.svelte.ts";
  import type { Link } from "../lib/links.ts";
  import type { Session } from "../lib/session.svelte.ts";
  import type { LevelText } from "../lib/types.ts";
  import { openTip } from "../lib/ui.svelte.ts";
  import { stateText, valueText } from "../board/geometry.ts";
  import Key from "../board/Key.svelte";
  import Chip from "./Chip.svelte";
  import Rich from "./Rich.svelte";

  let { session: s, text, names, quiet }: { session: Session; quiet: boolean; text: LevelText; names: (id: string) => string } = $props();
  const p = $derived(s.byId[s.selected] ?? s.parts[0]), snap = $derived(s.snap), e = $derived(s.round.shocks.some((x) => x.id === s.selected) ? undefined : entry(p.id)), v = $derived(p.value(snap)), off = $derived((v - p.normal) / p.swing);
  const strength = (l: Link) => Math.abs(l.push(snap));
  const by = $derived(s.links.filter((l) => l.to === p.id).sort((a, b) => strength(b) - strength(a))), to = $derived(s.links.filter((l) => l.from === p.id && l.to !== p.id));
  const why = (l: Link) => linkWhy(text, l.from, l.to);
  const show = (x: number) => (p.metric === "bondPrice" ? num(x, 0) : pct(x, p.digits, p.sign));
</script>

{#snippet arrows(l: Link)}
  {@const f = l.push(snap)}{@const n = Math.abs(f) >= 0.02}
  {#if l.steady}<span class="arr" title={t("steady")}>{t("steady")}</span>
  {:else}<span class="arr" class:u={n && f > 0} class:d={n && f < 0}>{t(n ? (f > 0 ? "pushes-up" : "pushes-down") : "no-push")}</span>{/if}
{/snippet}

<aside>
  <header>
    <svg viewBox="0 0 512 512"><path d={ICONS[p.icon]} fill="currentColor" /></svg><h2 class:long={names(p.id).length > 11}>{names(p.id)}</h2>
    {#if e || p.id === "gdp" || p.id === "cash-shortage"}<button class="q" data-tip aria-label={t("explain", { name: names(p.id) })} onclick={(ev) => openTip(ev.currentTarget, e ? p.id : p.id === "gdp" ? "gdp-growth" : "cash-or-broke", e ? "" : t(`about.${p.id}`))}>?</button>
    {:else if p.shock}<button class="q" data-tip aria-label={t("explain", { name: names(p.id) })} onclick={(ev) => openTip(ev.currentTarget, "", t("about.shock"))}>?</button>{/if}
  </header>
  {#if p.shock}<p class="about">{text.shocks[p.id].about}</p>{:else if p.metric === "gdpGrowth"}<p class="about">{t("about.gdp-growth")}</p>{/if}
  <dl>
    <div><dt>{p.shock ? cap(text.shocks[p.id].label) : t("now")}</dt><dd class:u={off > 0.02} class:d={off < -0.02}>{p.shock ? stateText(p, text.shocks[p.id], s) : valueText(p, snap)}</dd></div>
    {#if p.kind !== "switch" && !p.shock}<div><dt>{t("normal")} <button class="q small" data-tip aria-label={t("explain", { name: t("normal") })} onclick={(ev) => openTip(ev.currentTarget, "", t("about.normal") + (p.kind === "pie" ? ` ${t("about.pie")}` : ""))}>?</button></dt><dd>{show(p.normal)}</dd></div>{/if}
    {#if s.ahead && !quiet && !p.shock && !p.lever && p.metric !== "rate"}<div><dt>{t("heading")}</dt><dd>{show(p.value(s.ahead))}</dd></div>{/if}
    {#if p.id === "inflation"}<div><dt>{t("prices")} <button class="q small" data-tip aria-label={t("explain", { name: t("prices") })} onclick={(ev) => openTip(ev.currentTarget, "", t("about.prices"))}>?</button></dt><dd>{num(s.prices, 0)}</dd></div>{/if}
    {#if p.metric === "output" && s.counts}<div><dt>{t("production")} <button class="q small" data-tip aria-label={t("explain", { name: t("production") })} onclick={(ev) => openTip(ev.currentTarget, "", t("about.production"))}>?</button></dt><dd>{pct(s.production, 1, true)}</dd></div>{/if}
    {#if p.reacts}<div><dt>{t("reacts")}</dt><dd>{t(`reacts.${p.reacts}`)}</dd></div>
    {:else if p.lever || p.metric === "rate"}<div><dt>{t("decided-by")}</dt><dd>{text.who[p.lever ?? "rate"] ?? names("central-bank")}</dd></div>{/if}
  </dl>
  {#if p.lever}
    {@const lim = s.goalLimits[p.lever]}
    {#if lim?.years || p.lever === "rescue" || (p.lever === "rate" && s.round.rate === "auto" && s.shown === "you")}<div class="notes">
      {#if lim?.years}<p>{t(lim.years === 1 ? "then-1" : "then", { n: lim.years })}</p>{/if}
      {#if p.lever === "rescue"}<p>{t("rescue-size", { v: pct(lim?.value ?? 0, 0) })}</p>{/if}
      {#if p.lever === "rate" && s.round.rate === "auto" && s.shown === "you"}{#if snap.controls.rate === null}<p>{t("auto-on")}</p>{:else}<button class="btn" onclick={() => s.set("rate", null)}>{t("auto-back")}</button>{/if}{/if}
    </div>{/if}
  {/if}
  {#if by.length}
    <h3>{t("affected-by")}</h3>
    {#each by as l (l.from)}<div class="row"><Chip name={names(l.from)} icon={s.byId[l.from].icon} onclick={() => (s.selected = l.from)} />{#if l.change}<small>{t("its-change")}</small>{/if}{@render arrows(l)}</div><p class="why"><Rich text={why(l)} /></p>{/each}
  {/if}
  {#if to.length}
    <h3>{t("affects")}</h3>
    {#each to as l (l.to)}<div class="row"><Chip name={names(l.to)} icon={s.byId[l.to].icon} onclick={() => (s.selected = l.to)} />{@render arrows(l)}</div>{#if !by.length}<p class="why"><Rich text={why(l)} /></p>{/if}{/each}
  {/if}
  {#if e?.jargon?.length}<h3 class="jt">{t("jargon")}</h3>{#each e.jargon as j}<p class="why"><b>{cap(j.term.replace(/\[\[(?:[^|\]]*\|)?|\]\]/g, "").replace(/-/g, j.term.includes("[[") ? " " : "-"))}</b>{t("colon")} <Rich text={j.means} /></p>{/each}{/if}
  {#if s.parts.length > 5}<h3>{t("key")}</h3><Key session={s} />{/if}
</aside>

<style>
  aside { height: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 12px 14px 30px; mask-image: linear-gradient(#000 calc(100% - 30px), #0000); background: var(--panel); border-left: 1.5px solid var(--line); scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  header { display: flex; align-items: center; gap: 9px; margin-bottom: 5px; } header svg { width: 29px; flex: none; } h2 { font-size: 22px; } .long { font-size: clamp(17px, 1.48vw, 22px); }
  .q { position: relative; flex: none; width: 28px; height: 28px; border: 1.5px solid var(--dim); border-radius: 50%; font: 700 14px/1 var(--title); }
  .q::after { content: ""; position: absolute; inset: -13px; }
  .q.small { width: 23px; height: 23px; font-size: 14px; }
  dl { margin: 0; font: 500 16px/1.55 var(--title); } dl div { display: flex; justify-content: space-between; gap: 10px; } dt { color: var(--dim); } dd { margin: 0; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .u { color: var(--up); } .d { color: var(--down); }
  .notes { margin: 8px 0 2px; padding: 9px 11px; background: var(--bg); border-radius: var(--radius); font-size: 14.5px; line-height: 1.35; color: var(--dim); } .notes p + p { margin-top: 5px; } .notes .btn { width: 100%; margin-top: 7px; font-size: 15px; }
  h3 { font-size: 16px; margin: 11px 0 6px; padding-top: 9px; border-top: 1.5px solid var(--line); }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; margin-bottom: 5px; } .row small { color: var(--dim); font: 600 13px/1 var(--title); }
  .arr { display: flex; gap: 3px; margin-left: auto; flex: none; color: var(--dim); font: 600 14px/1 var(--title); } .arr.u { color: var(--up); } .arr.d { color: var(--down); }
  .about { font-size: 16px; line-height: 1.38; margin: 0 0 8px; }
  .why { font-size: 15px; line-height: 1.32; color: var(--dim); margin: -1px 0 9px; } .why b { color: var(--ink); }
</style>

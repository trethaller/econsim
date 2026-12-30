<script lang="ts">
  // The selected part: its numbers, its control if the player has one, what affects it and what it affects.
  import { ICONS } from "../lib/icons.ts";
  import { entry, linkText } from "../lib/lexicon.ts";
  import { cap, num, pct, t } from "../lib/i18n.svelte.ts";
  import type { Link } from "../lib/links.ts";
  import type { Session } from "../lib/session.svelte.ts";
  import type { LevelText } from "../lib/types.ts";
  import { openTip } from "../lib/ui.svelte.ts";
  import { valueText } from "../board/geometry.ts";
  import Key from "../board/Key.svelte";
  import Chip from "./Chip.svelte";
  import Rich from "./Rich.svelte";

  let { session: s, text, names }: { session: Session; text: LevelText; names: (id: string) => string } = $props();
  const p = $derived(s.byId[s.selected] ?? s.parts[0]), snap = $derived(s.snap), e = $derived(entry(p.id)), v = $derived(p.value(snap)), off = $derived((v - p.normal) / p.swing);
  const strength = (l: Link) => Math.abs(l.push(snap));
  const by = $derived(s.links.filter((l) => l.to === p.id).sort((a, b) => strength(b) - strength(a))), to = $derived(s.links.filter((l) => l.from === p.id && l.to !== p.id));
  const why = (l: Link) => text.shocks[l.from]?.link ?? linkText(l.from, l.to);
  const show = (x: number) => (p.metric === "bondPrice" ? num(x, 0) : pct(x, p.digits, p.sign));
</script>

{#snippet arrows(l: Link)}
  {@const f = l.push(snap)}{@const n = Math.abs(f) < 0.02 ? 0 : Math.abs(f) < 0.2 ? 1 : Math.abs(f) < 0.5 ? 2 : 3}
  {#if l.steady}<span class="arr" title={t("steady")}>{t("steady")}</span>
  {:else}<span class="arr" class:u={f > 0} class:d={f < 0} role="img" aria-label={n ? t(f > 0 ? "pushes-up" : "pushes-down", { n }) : t("no-push")}>{#if n}{#each Array(n) as _}<svg viewBox="0 0 12 10"><path d={f > 0 ? "M6 0L12 10H0Z" : "M6 10L0 0H12Z"} fill="currentColor" /></svg>{/each}{:else}<b class="none">=</b>{/if}</span>{/if}
{/snippet}

<aside>
  <header>
    <svg viewBox="0 0 512 512"><path d={ICONS[p.icon]} fill="currentColor" /></svg><h2>{names(p.id)}</h2>
    {#if e || p.id === "gdp" || p.id === "cash-shortage"}<button class="q" data-tip aria-label={t("explain", { name: names(p.id) })} onclick={(ev) => openTip(ev.currentTarget, e ? p.id : p.id === "gdp" ? "gdp-growth" : "cash-or-broke", e ? "" : t(`about.${p.id}`))}>?</button>{/if}
  </header>
  <dl>
    <div><dt>{t("now")}</dt><dd class:u={off > 0.02} class:d={off < -0.02}>{valueText(p, snap)}</dd></div>
    {#if p.kind !== "switch"}<div><dt>{t("normal")} <button class="q small" data-tip aria-label={t("explain", { name: t("normal") })} onclick={(ev) => openTip(ev.currentTarget, "", t("about.normal"))}>?</button></dt><dd>{show(p.normal)}</dd></div>{/if}
    {#if p.aim}<div><dt>{t("heading")}</dt><dd>{show(p.aim(snap))}</dd></div>{/if}
    {#if p.reacts}<div><dt>{t("reacts")}</dt><dd>{t(`reacts.${p.reacts}`)} <span class="bars">{#each Array(4) as _, i}<i class:on={i < p.reacts!}></i>{/each}</span></dd></div>
    {:else if p.lever || p.metric === "rate"}<div><dt>{t("decided-by")}</dt><dd>{text.who[p.lever ?? "rate"] ?? names("central-bank")}</dd></div>
    {:else}<div><dt>{t("cause")}</dt><dd>{t("outside")}</dd></div>{/if}
  </dl>
  {#if p.lever}
    {@const lim = s.goalLimits[p.lever]}
    <div class="notes"><p>{t("you-decide")}</p>
      {#if lim?.years}<p>{t(lim.years === 1 ? "then-1" : "then", { n: lim.years })}</p>{/if}
      {#if p.lever === "rescue"}<p>{t("rescue-size", { v: pct(lim?.value ?? 0, 0) })}</p>{/if}
      {#if p.lever === "rate" && s.round.rate === "auto" && s.shown === "you"}{#if snap.controls.rate === null}<p>{t("auto-on")}</p>{:else}<button class="btn" onclick={() => s.set("rate", null)}>{t("auto-back")}</button>{/if}{/if}
    </div>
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
  aside { height: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 12px 14px 16px; background: var(--panel); border-left: 1.5px solid var(--line); scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  header { display: flex; align-items: center; gap: 9px; margin-bottom: 5px; } header svg { width: 29px; flex: none; } h2 { font-size: 22px; }
  .q { position: relative; flex: none; width: 24px; height: 24px; border: 1.5px solid var(--dim); border-radius: 50%; font: 700 14px/1 var(--title); }
  .q::after { content: ""; position: absolute; inset: -13px; }
  .q.small { width: 18px; height: 18px; font-size: 13px; }
  dl { margin: 0; font: 500 16px/1.55 var(--title); } dl div { display: flex; justify-content: space-between; gap: 10px; } dt { color: var(--dim); } dd { margin: 0; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .u { color: var(--up); } .d { color: var(--down); }
  .bars { display: inline-flex; gap: 3px; margin-left: 4px; } .bars i { width: 10px; height: 10px; border-radius: 2px; background: var(--line); } .bars .on { background: var(--ink); }
  .notes { margin: 8px 0 2px; padding: 9px 11px; background: var(--bg); border-radius: var(--radius); font-size: 14.5px; line-height: 1.35; color: var(--dim); } .notes p + p { margin-top: 5px; } .notes .btn { width: 100%; margin-top: 7px; font-size: 15px; }
  h3 { font-size: 16px; margin: 11px 0 6px; padding-top: 9px; border-top: 1.5px solid var(--line); }
  .row { display: flex; align-items: center; gap: 7px; margin-bottom: 5px; } .row small { color: var(--dim); font: 600 13px/1 var(--title); }
  .arr { display: flex; gap: 3px; margin-left: auto; flex: none; color: var(--dim); font: 600 13px/1 var(--title); } .arr.u { color: var(--up); } .arr.d { color: var(--down); } .arr svg { width: 12px; } .none { font-size: 17px; color: var(--dim); }
  .why { font-size: 15px; line-height: 1.32; color: var(--dim); margin: -1px 0 9px; } .why b { color: var(--ink); }
</style>

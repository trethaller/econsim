<script lang="ts">
  import { conceptLevel, entry } from "../lib/lexicon.ts";
  import { cap, t } from "../lib/i18n.svelte.ts";
  import { closeTip, tip, ui } from "../lib/ui.svelte.ts";
  import Entry from "./Entry.svelte";
  const W = 330;
  const e = $derived(entry(tip.id));
  const away = (ev: Event) => { if (tip.id && !(ev.target as Element).closest?.(".tip, [data-tip]")) closeTip(); };
</script>

<svelte:window onpointerdown={away} onkeydown={(ev) => ev.key === "Escape" && closeTip()} onresize={closeTip} />
{#if tip.id}
  <div class="tip" role="tooltip" style="width:{W}px;left:{Math.max(8, Math.min(innerWidth - W - 8, tip.x - W / 2))}px;{tip.below ? `top:${tip.y}px;max-height:${innerHeight - tip.y - 10}px` : `bottom:${innerHeight - tip.y}px;max-height:${tip.y - 10}px`}" onpointerleave={(ev) => ev.pointerType === "mouse" && closeTip()}>
    {#if e}<h3>{cap(e.name)}</h3>{/if}
    {#if tip.title}<h3>{tip.title}</h3>{/if}
    {#if tip.note}<p>{tip.note}</p>{/if}
    {#if tip.now}<p class="now"><b>{t("right-now")}</b> {tip.now}</p>{/if}
    {#if e}<Entry id={tip.id} full={conceptLevel(tip.id) <= ui.level} />{/if}
  </div>
{/if}

<style>
  .tip { position: fixed; z-index: 50; overflow: auto; padding: 13px 16px; background: var(--ink); color: var(--key-ink); border-radius: 9px; font-size: 16px; line-height: 1.42; box-shadow: 0 10px 34px #0008; }
  .now { margin-top: 8px; }
  h3 { font-size: 19px; margin-bottom: 4px; }
</style>

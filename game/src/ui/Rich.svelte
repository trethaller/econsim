<script lang="ts">
  // Running text with [[concept]] mentions, each of which explains itself when tapped, pointed at or focused.
  import { conceptLevel, pieces } from "../lib/lexicon.ts";
  import { closeTip, openTip, ui } from "../lib/ui.svelte.ts";
  let { text }: { text: string } = $props();
  // A mouse has to rest on the word, so a tooltip never jumps in the way of a click.
  let timer = 0;
  const hover = (e: PointerEvent, id: string) => { if (e.pointerType !== "mouse") return; const el = e.currentTarget as Element; clearTimeout(timer); timer = window.setTimeout(() => el.isConnected && openTip(el, id), 350); };
  const leave = (e: PointerEvent) => { clearTimeout(timer); if (e.pointerType === "mouse") setTimeout(() => !document.querySelector(".tip:hover") && closeTip(), 180); };
</script>

{#each pieces(text) as p}{#if typeof p === "string"}{p}{:else}<button class="term" class:new={conceptLevel(p.id) === ui.level} data-tip onclick={(e) => { e.stopPropagation(); openTip(e.currentTarget, p.id); }} onpointerenter={(e) => hover(e, p.id)} onpointerleave={leave}>{p.words}</button>{/if}{/each}

<style>
  .term { display: inline; font: inherit; text-align: inherit; text-decoration: underline dotted 1.5px; text-underline-offset: 3px; cursor: help; }
  .term.new { font-weight: 600; text-decoration-style: solid; }
</style>

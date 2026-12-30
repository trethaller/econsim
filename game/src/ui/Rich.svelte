<script lang="ts">
  // Running text with [[concept]] mentions, each of which explains itself when tapped, pointed at or focused.
  import { conceptLevel, pieces } from "../lib/lexicon.ts";
  import { closeTip, openTip, ui } from "../lib/ui.svelte.ts";
  let { text }: { text: string } = $props();
  // A mouse has to rest on the word, so a tooltip never jumps in the way of a click.
  let timer = 0;
  const hover = (e: PointerEvent, id: string) => { if (e.pointerType !== "mouse") return; const el = e.currentTarget as Element; clearTimeout(timer); timer = window.setTimeout(() => el.isConnected && openTip(el, id), 350); };
  const leave = (e: PointerEvent) => { clearTimeout(timer); if (e.pointerType === "mouse") setTimeout(() => !document.querySelector(".tip:hover") && closeTip(), 180); };
  /** The letters touching a mention ("l’", a comma) stay on its line: a button would otherwise allow a break there. */
  const parts = $derived.by(() => {
    const all = pieces(text), out: (string | { id: string; words: string; before: string; after: string })[] = [];
    let rest = "";
    all.forEach((p, i) => {
      if (typeof p === "string") { const cut = i ? p.slice(rest.length) : p; out.push(cut); rest = ""; return; }
      const prev = out.at(-1), before = typeof prev === "string" ? /[^ ]*$/.exec(prev)![0] : "", next = all[i + 1];
      if (typeof prev === "string") out[out.length - 1] = prev.slice(0, prev.length - before.length);
      rest = typeof next === "string" ? /^[^ ]*/.exec(next)![0] : "";
      out.push({ ...p, before, after: rest });
    });
    return out;
  });
</script>

{#each parts as p}{#if typeof p === "string"}{p}{:else}<span class="glue">{p.before}<button class="term" class:new={conceptLevel(p.id) === ui.level} data-tip onclick={(e) => { e.stopPropagation(); openTip(e.currentTarget, p.id); }} onpointerenter={(e) => hover(e, p.id)} onpointerleave={leave}>{p.words}</button>{p.after}</span>{/if}{/each}

<style>
  .glue { white-space: nowrap; }
  .term { display: inline; font: inherit; text-align: inherit; text-decoration: underline dotted 1.5px; text-underline-offset: 3px; cursor: help; }
  .term.new { font-weight: 600; text-decoration-style: solid; }
</style>

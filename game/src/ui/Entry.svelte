<script lang="ts">
  // Everything the lexicon says about one concept.
  import { entry, wiki } from "../lib/lexicon.ts";
  import { t } from "../lib/i18n.svelte.ts";
  import Rich from "./Rich.svelte";
  let { id, full }: { id: string; full: boolean } = $props();
  const e = $derived(entry(id));
</script>

{#if e}
  <p><Rich text={e.short} /></p>
  {#if full}
    <p><Rich text={e.more} /></p>
    {#if e.note}<p class="note"><b>{t("in-game")}</b> <Rich text={e.note} /></p>{/if}
    {#each e.jargon ?? [] as j}<p class="jargon"><span>{t("jargon")}</span> <b><Rich text={j.term} /></b>{t("colon")} <Rich text={j.means} /></p>{/each}
    {#if wiki(e)}<p><a href={wiki(e)} target="_blank" rel="noopener">{t("wikipedia")}</a></p>{/if}
  {/if}
{/if}

<style>
  p + p { margin-top: 8px; }
  .jargon span { font: 700 13px/1 var(--title); padding: 2px 6px; border-radius: 4px; border: 1px solid; opacity: 0.8; }
  a { color: inherit; font-weight: 600; }
</style>

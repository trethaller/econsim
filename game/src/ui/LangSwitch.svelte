<script lang="ts">
  import { i18n } from "../lib/i18n.svelte.ts";
  const names = { en: "English", fr: "Français" } as const;
</script>
<div>{#each ["en", "fr"] as const as l}<button lang={l} aria-label={names[l]} aria-pressed={i18n.lang === l} onclick={() => (i18n.lang = l)}>{l.toUpperCase()}</button>{/each}</div>
<style>
  div { display: flex; } button { min-width: 44px; height: 44px; font: 700 15px/1 var(--title); color: var(--dim); } button[aria-pressed="true"] { color: var(--ink); text-decoration: underline 2px; text-underline-offset: 5px; }
</style>

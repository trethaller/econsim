<script lang="ts">
  import Home from "./ui/Home.svelte";
  import Level from "./ui/Level.svelte";
  import Lexicon from "./ui/Lexicon.svelte";
  import Tip from "./ui/Tip.svelte";
  import { levels } from "./lib/content.ts";
  import { i18n, t } from "./lib/i18n.svelte.ts";
  import { load, save } from "./lib/store.ts";
  import { closeTip, ui } from "./lib/ui.svelte.ts";

  let done = $state<string[]>(load("done", [])), current = $state<string>("");
  document.documentElement.lang = i18n.lang;
  const level = $derived(levels.find((l) => l.id === current));
  const next = $derived(level && levels[levels.indexOf(level) + 1]);
  function open(id: string) { closeTip(); current = id; ui.level = levels.find((l) => l.id === id)?.number ?? 99; save("last", id); }
  function finish(id: string) { if (!done.includes(id)) { done = [...done, id]; save("done", done); } }

  // A new version of the page reloads it. Come back to the same level.
  type Hot = { snapshot?: (f: () => unknown) => void; ready?: (f: (d: { level?: string }) => void) => void };
  const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
  hot?.snapshot?.(() => ({ level: current }));
  hot?.ready?.((d) => { if (d?.level && !current && levels.some((l) => l.id === d.level)) open(d.level); });
</script>

{#if level}
  {#key level.id}<Level {level} onhome={() => open("")} onwin={() => finish(level.id)} onnext={next ? () => open(next.id) : undefined} />{/key}
{:else}<Home {done} onopen={open} />{/if}
{#if ui.lexicon}<Lexicon />{/if}
<Tip />
<div class="rotate"><p>{t("rotate")}</p></div>

<style>
  .rotate { display: none; position: fixed; inset: 0; z-index: 90; place-items: center; padding: 30px; background: var(--panel); text-align: center; font: 700 24px/1.3 var(--title); }
  @media (orientation: portrait) and (max-width: 760px) { .rotate { display: grid; } }
</style>

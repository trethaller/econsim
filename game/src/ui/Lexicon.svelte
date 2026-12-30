<script lang="ts">
  import { ICONS } from "../lib/icons.ts";
  import { conceptLinks, concepts, entry, linkText } from "../lib/lexicon.ts";
  import { cap, i18n, t } from "../lib/i18n.svelte.ts";
  import { load } from "../lib/store.ts";
  import { levels } from "../lib/content.ts";
  import { closeTip, ui } from "../lib/ui.svelte.ts";
  import Entry from "./Entry.svelte";
  const list = $derived(concepts.map((c) => ({ ...c, name: cap(entry(c.id)!.name) })).sort((a, b) => a.name.localeCompare(b.name, i18n.lang)));
  const id = $derived(ui.lexicon), known = Math.max(0, ...levels.filter((l) => load<string[]>("done", []).includes(l.id)).map((l) => l.number));
  // Links wait until the player has met both ideas, so they don't give away what a level asks.
  const open = (l: (typeof conceptLinks)[number]) => (l.level ?? Math.max(...[l.from, l.to].map((x) => concepts.find((c) => c.id === x)!.level))) <= known;
  const by = $derived(conceptLinks.filter((l) => l.to === id && l.from !== id && open(l))), to = $derived(conceptLinks.filter((l) => l.from === id && open(l)));
  const close = () => { closeTip(); ui.lexicon = ""; };
  const show = (x: string) => { closeTip(); ui.lexicon = x; };
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && close()} />
<div class="back" role="dialog" aria-modal="true" aria-label={t("lexicon")}>
  <div class="book">
    <header><div><h2>{t("lexicon")}</h2><p>{t("lexicon-intro")}</p></div><button class="btn" onclick={close}>{t("close")}</button></header>
    <nav>{#each list as c}<button aria-current={c.id === id} onclick={() => show(c.id)}>{c.name}</button>{/each}</nav>
    <article>
      <h1>{#if ICONS[id]}<svg viewBox="0 0 512 512"><path d={ICONS[id]} fill="currentColor" /></svg>{/if}{cap(entry(id)!.name)}</h1>
      <Entry {id} full />
      {#each [[by, "affected-by", "from"], [to, "affects", "to"]] as const as [links, title, end]}
        {#if links.length}<h3>{t(title)}</h3>{#each links as l}<p class="l"><button onclick={() => show(l[end])}>{cap(entry(l[end])!.name)}</button> {linkText(l.from, l.to)}</p>{/each}{/if}
      {/each}
    </article>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: 16px; background: #000a; }
  .book { display: grid; grid-template: auto minmax(0, 1fr) / 250px minmax(0, 1fr); width: min(1000px, 100%); height: min(720px, 100%); background: var(--panel); border-radius: 12px; overflow: hidden; }
  header { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; border-bottom: 1.5px solid var(--line); } header p { color: var(--dim); font-size: 15px; } h2 { font-size: 24px; }
  nav { overflow: auto; padding: 8px; border-right: 1.5px solid var(--line); } nav button { display: block; width: 100%; min-height: 40px; padding: 6px 12px; text-align: left; border-radius: 6px; font: 600 16px/1.2 var(--title); } nav button:hover { background: var(--bg); } nav [aria-current="true"] { background: var(--ink); color: var(--key-ink); }
  article { overflow: auto; padding: 20px 26px 30px; font-size: 17px; } article > :global(p) { max-width: 62ch; } h1 { display: flex; align-items: center; gap: 12px; font-size: 32px; margin-bottom: 10px; } h1 svg { width: 40px; } h3 { margin: 20px 0 6px; font-size: 18px; } .l { margin-top: 6px; } .l button { font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
</style>

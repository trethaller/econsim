<script lang="ts">
  import { levels, levelText } from "../lib/content.ts";
  import { ICONS } from "../lib/icons.ts";
  import { t } from "../lib/i18n.svelte.ts";
  import { ui } from "../lib/ui.svelte.ts";
  import LangSwitch from "./LangSwitch.svelte";
  let { done, onopen }: { done: string[]; onopen: (id: string) => void } = $props();
  const next = $derived(levels.find((l) => !done.includes(l.id)) ?? levels[0]), acts = [...new Set(levels.map((l) => l.act))];
</script>

<main>
  <div class="top">
    <div><h1>{t("title")}</h1><p>{t("tagline")}</p></div>
    <nav><button class="btn" onclick={() => (ui.lexicon = "interest-rate")}>{t("lexicon")}</button><LangSwitch /></nav>
  </div>
  <button class="btn main go" onclick={() => onopen(next.id)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2l13 8-13 8z" fill="currentColor" /></svg>{done.length ? t("continue", { n: next.number }) : t("start-game")}</button>
  <div class="acts">
    {#each acts as a}
      <section><h2>{t(`act.${a}`)}</h2>
        {#each levels.filter((l) => l.act === a) as l}
          <button class="level" class:next={l === next} onclick={() => onopen(l.id)}><b>{l.number}</b><span>{levelText(l.id).title}</span>{#if done.includes(l.id)}<svg viewBox="0 0 20 20" role="img" aria-label={t("done")}><path d="M3 11l5 5L17 5" fill="none" stroke="var(--good)" stroke-width="3" /></svg>{/if}</button>
        {/each}
      </section>
    {/each}
  </div>
  <footer><p>{t("model-note")}</p><p>{t("credit")} <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a>, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>.</p></footer>
  <svg class="art" viewBox="0 0 512 512" aria-hidden="true"><path d={ICONS["interest-rate"]} fill="currentColor" /></svg>
</main>

<style>
  main { position: relative; height: 100%; overflow: auto; padding: clamp(18px, 4vh, 44px) max(4vw, 20px) 18px; background: var(--bg); isolation: isolate; }
  .top { display: flex; justify-content: space-between; gap: 24px; } h1 { font-size: clamp(40px, 6vw, 68px); } .top p { max-width: 46ch; margin-top: 8px; font-size: 18px; } nav { display: flex; align-items: start; gap: 12px; flex: none; }
  .go { display: flex; align-items: center; gap: 12px; min-height: 58px; margin: clamp(16px, 3vh, 30px) 0; padding: 0 28px; font-size: 22px; } .go svg { width: 20px; }
  .acts { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 18px 22px; max-width: 1240px; } h2 { font-size: 18px; margin-bottom: 8px; }
  .level { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; margin-bottom: 6px; padding: 6px 12px; background: var(--panel); border: 1.5px solid transparent; border-radius: var(--radius); font: 600 17px/1.15 var(--title); text-align: left; } .level:hover { background: var(--card); } .level.next { border-color: var(--ink); } .level b { width: 1.3em; color: var(--dim); font-variant-numeric: tabular-nums; } .level svg { width: 20px; margin-left: auto; flex: none; }
  footer { margin-top: 22px; font-size: 14px; color: var(--dim); } footer a { color: inherit; }
  .art { position: absolute; z-index: -1; right: 3vw; top: 90px; width: min(34vw, 400px); color: var(--card); opacity: .6; }
</style>

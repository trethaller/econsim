<script lang="ts">
  // What the shapes and colours mean. Shows only what this level uses.
  import { t } from "../lib/i18n.svelte.ts";
  import type { Session } from "../lib/session.svelte.ts";
  let { session: s }: { session: Session } = $props();
  const has = (k: string) => s.links.some((l) => l.kind === k), money = $derived(s.links.some((l) => l.coins && s.snaps.some((x) => Math.abs(l.coins!(x)) > 0.05)));
</script>

<ul>
  <li><svg viewBox="0 0 48 18"><rect x="24" y="2" width="18" height="14" rx="3" fill="var(--up)" /></svg>{t("key.up")}</li>
  <li><svg viewBox="0 0 48 18"><rect x="24" y="2" width="18" height="14" rx="3" fill="var(--down)" /></svg>{t("key.down")}</li>
  <li><svg viewBox="0 0 48 18"><path d="M25 9L40 1V17Z" fill="var(--ink)" /></svg>{t("key.aim")}</li>
  {#if has("rod")}<li><svg viewBox="0 0 48 18"><path d="M7 9H41" stroke="var(--dim)" stroke-width="5" /><circle cx="7" cy="9" r="5" fill="var(--bg)" stroke="var(--dim)" stroke-width="2.5" /><circle cx="41" cy="9" r="6" fill="var(--dim)" /></svg>{t("key.rod")}</li>{/if}
  {#if has("pipe")}<li><svg viewBox="0 0 48 18"><path d="M37 3H1V15H37M9 5l4 4-4 4M20 5l4 4-4 4" fill="none" stroke="var(--dim)" stroke-width="2" /><path d="M37 0L47 9L37 18Z" fill="var(--dim)" /></svg>{t("key.pipe")}</li>{/if}
  {#if s.links.some((l) => l.steady)}<li><svg viewBox="0 0 48 18"><path d="M37 3H1V15H37M9 5l4 4-4 4M20 5l4 4-4 4" fill="none" stroke="var(--key)" stroke-width="2" /><path d="M37 0L47 9L37 18Z" fill="var(--key)" /></svg>{t("steady")}</li>{/if}
  {#if money}<li><svg viewBox="0 0 48 18"><circle cx="24" cy="9" r="7.5" fill="var(--dim)" /><circle cx="24" cy="9" r="3.6" fill="none" stroke="var(--bg)" stroke-width="1.6" /></svg>{t("key.coin")}</li>
  <li><svg viewBox="0 0 48 18"><circle cx="24" cy="9" r="7" fill="none" stroke="var(--dim)" stroke-width="2" stroke-dasharray="3.4 2.4" /></svg>{t("key.gone")}</li>{/if}
</ul>

<style>
  ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; font: 500 15px/1.2 var(--title); color: var(--dim); } li { display: flex; align-items: center; gap: 9px; } svg { flex: none; width: 48px; height: 18px; }
</style>

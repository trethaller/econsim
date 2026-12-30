<script lang="ts">
  // One part's name, always with the same icon and words. Tapping it selects the part.
  import { ICONS } from "../lib/icons.ts";
  let { name, icon, onclick }: { name: string; icon: string; onclick: () => void } = $props();
</script>

<button {onclick}><i><svg viewBox="0 0 512 512"><path d={ICONS[icon]} fill="currentColor" /></svg></i>{name}</button>

<style>
  button { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-height: 28px; padding: 0 9px 0 6px; background: var(--card); border: 1.5px solid var(--line); border-radius: 7px; font: 600 16px/1.1 var(--title); text-align: left; }
  button:hover { border-color: var(--dim); }
  i { flex: none; width: 19px; }
  svg { display: block; width: 100%; }
</style>

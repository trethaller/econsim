<script lang="ts">
  import { ICONS } from "../lib/icons.ts";
  let { name, size = 20 }: { name: string; size?: number } = $props();
</script>
<svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true"><path d={ICONS[name] ?? ""} fill="currentColor" /></svg>
<style>svg { display: block; flex: none; }</style>

<script lang="ts">
  // A component's recent past, above and below normal, scaled to its own largest swing.
  import type { Part, Snap } from "../lib/parts.ts";
  let { part, snaps, view }: { part: Part; snaps: Snap[]; view: number } = $props();
  const uid = $props.id(), MONTHS = 36;
  const shape = $derived.by(() => {
    const a = snaps.slice(Math.max(0, view - MONTHS), view + 1).map((s) => (part.value(s) - part.normal) / part.swing), hi = Math.max(0, ...a), lo = Math.min(0, ...a), k = 18 / Math.max(0.25, hi - lo), mid = 1 + hi * k + (18 - (hi - lo) * k) / 2, x0 = 100 - ((a.length - 1) / MONTHS) * 100;
    return { mid, d: `M${x0} ${mid}` + a.map((v, i) => `L${(x0 + (i / MONTHS) * 100).toFixed(1)} ${(mid - v * k).toFixed(2)}`).join("") + `V${mid}Z` };
  });
</script>

<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
  <clipPath id="{uid}u"><rect width="100" height={shape.mid} /></clipPath><clipPath id="{uid}d"><rect y={shape.mid} width="100" height="20" /></clipPath>
  <path d={shape.d} fill="var(--up)" clip-path="url(#{uid}u)" /><path d={shape.d} fill="var(--down)" clip-path="url(#{uid}d)" /><path d="M0 {shape.mid}H100" stroke="var(--tick)" stroke-width="1" vector-effect="non-scaling-stroke" />
</svg>

<style>svg { width: 100%; height: 18%; min-height: 14px; max-height: 26px; margin-top: 2px; }</style>

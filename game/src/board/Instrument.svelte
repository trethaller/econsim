<script lang="ts">
  // One dial, tank or pie, drawn in a box from -50 to 50. Round ones have a radius of 40.
  import { fill, toDial } from "../lib/parts.ts";
  import type { Part, Snap } from "../lib/parts.ts";
  let { part, snap, ahead, glide = 0 }: { part: Part; snap: Snap; /** The same a year later, for the white pointer. */ ahead?: Snap; glide?: number } = $props();

  const R = 40, TURN = 120, TW = 33, TH = 40; // TURN: degrees each side of the top. TW, TH: half the width and height of a tank
  const v = $derived(part.value(snap)), q = $derived(toDial(part, v)), off = $derived((v - part.normal) / part.swing);
  const aim = $derived(ahead && part.value(ahead)), away = $derived(aim !== undefined && Math.abs(aim - v) > part.swing * 0.015);
  const colour = $derived(Math.abs(off) < 0.02 ? "var(--dim)" : off > 0 ? "var(--up)" : "var(--down)");
  const pt = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
  const arc = (a: number, b: number, r: number) => { const [s, e] = a < b ? [a, b] : [b, a]; return `M${pt(s, r)}A${r} ${r} 0 ${e - s > 180 ? 1 : 0} 1 ${pt(e, r)}`; };
  const slice = (a: number, b: number, r: number) => `M0 0L${pt(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(b, r)}Z`;
  const pie = (x: number) => (Math.max(0, Math.min(99, x)) / 100) * 360;
  const level = (x: number) => TH - 2 * TH * fill(part, x);
  const move = $derived(`transition: transform ${glide}ms linear`);
  const uid = $props.id();
</script>

<svg viewBox="-50 -50 100 100" aria-hidden="true">
  {#if part.kind === "knob"}
    <circle r={R + 4} fill="var(--well)" />
    {#each Array(9) as _, i}<path d="M{pt((i / 4 - 1) * TURN, 34)}L{pt((i / 4 - 1) * TURN, 39)}" stroke={i === 4 ? "var(--ink)" : "var(--tick)"} stroke-width={i === 4 ? 3 : 1.7} stroke-linecap="round" />{/each}
    {#if Math.abs(q) > 0.01}<path d={arc(0, q * TURN, 37)} fill="none" stroke={colour} stroke-width="6.4" />{/if}
    <circle r="28" fill="var(--key-edge)" /><circle r="25.5" fill="var(--key-top)" />
    <path transform="rotate({q * TURN})" d="M0 -10V-20" stroke="var(--key-ink)" stroke-width="6.4" stroke-linecap="round" />
  {:else if part.kind === "needle"}
    <circle r={R} fill="var(--well)" />
    <path d={arc(-TURN, -8, 34.5)} fill="none" stroke="var(--down)" stroke-width="6.8" /><path d={arc(8, TURN, 34.5)} fill="none" stroke="var(--up)" stroke-width="6.8" /><path d="M0 -28V-38" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" />
    <g style="transform: rotate({q * TURN}deg); {move}"><path d="M0 6V-27" stroke="var(--ink)" stroke-width="4.2" stroke-linecap="round" /></g><circle r="5.4" fill="var(--ink)" />
  {:else if part.kind === "tank"}
    <clipPath id="{uid}c"><rect x={-TW} y={-TH} width={2 * TW} height={2 * TH} rx="9" /></clipPath>
    <g clip-path="url(#{uid}c)"><rect x={-TW} y={-TH} width={2 * TW} height={2 * TH} fill="var(--well)" />
      <g style="transform: translateY({level(v)}px); {move}"><path class="wave" d="M-60 0q5 -2 10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0V90H-60Z" fill={colour} /></g>
    </g>
    <path d="M{-TW} {level(part.normal)}H{TW}" stroke="var(--ink)" stroke-width="2.4" stroke-dasharray="5 4" /><rect x={-TW} y={-TH} width={2 * TW} height={2 * TH} rx="9" fill="none" stroke="#6d7b83" stroke-width="2" />
  {:else if part.kind === "pie"}
    {@const now = pie(v)}{@const usual = pie(part.normal)}
    <!-- Grey is the normal part. Colour is only the distance from normal, as on the timeline: extra on top, or missing. -->
    <circle r={R} fill="var(--paper)" /><path d={slice(0, Math.min(now, usual), R)} fill="#6d7b83" />
    {#if Math.abs(off) >= 0.02}<path d={slice(Math.min(now, usual), Math.max(now, usual), R)} fill={colour} />{/if}
  {/if}
  {#if away}
    {#if part.kind === "tank"}<path transform="translate({TW + 1} {level(aim!)})" d="M0 0l11 -7v14Z" fill="var(--ink)" stroke="var(--card)" />
    {:else}<path transform="rotate({part.kind === 'pie' ? pie(aim!) : toDial(part, aim!) * TURN})" d="M0 -37.5L-6.6 -50H6.6Z" fill="var(--ink)" stroke="var(--card)" stroke-width="1.4" />{/if}
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .wave { animation: drift 5s linear infinite; }
  @keyframes drift { to { transform: translateX(20px); } }
</style>

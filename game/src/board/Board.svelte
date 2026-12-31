<script lang="ts">
  import { untrack } from "svelte";
  import { t } from "../lib/i18n.svelte.ts";
  import type { Session } from "../lib/session.svelte.ts";
  import Card from "./Card.svelte";
  import Control from "./Control.svelte";
  import Key from "./Key.svelte";
  import { openTip } from "../lib/ui.svelte.ts";
  import { boxes, labels, wires as route } from "./geometry.ts";
  import { flows, inks, links } from "./paint.ts";
  import type { Ink } from "./paint.ts";

  let { session: s, names, column: wide, pulse }: { session: Session; names: (id: string) => string; column: number; pulse: boolean } = $props();
  const column = $derived(s.parts.some((p) => p.lever) ? wide : 0);
  let W = $state(0), H = $state(0), el: HTMLDivElement, still: HTMLCanvasElement, moving: HTMLCanvasElement;
  const shocks = $derived(s.round.shocks), outside = $derived(new Set(shocks.map((x) => x.id)));
  const map = $derived(W && H ? boxes(s.parts, shocks, W, H, column) : { boxes: [], zoom: 1 }), nodes = $derived(map.boxes), first = $derived(nodes.find((n) => n.control));
  const wires = $derived(nodes.length ? route(s.links, nodes) : []), k = $derived(Math.max(0.72, nodes.find((n) => !n.control)?.k ?? 1)), busy = $derived(s.parts.length > 8);
  let lit = $state(false);
  $effect(() => { void s.selected; lit = false; });
  const focus = $derived(busy && !lit ? s.selected : "");
  const loops = $derived(s.loops.map((l) => {
    const at = l.parts.map((p) => nodes.find((n) => n.id === p)).filter((n) => !!n);
    return { id: l.id, text: t(`loop.${l.id}`), x: at.reduce((a, n) => a + n.x + n.w / 2, 0) / at.length, y: at.reduce((a, n) => a + n.y + n.h / 2, 0) / at.length };
  }));
  const heat = $derived(Object.fromEntries(s.loops.map((l) => [l.id, l.heat(s.snap)])));
  const spots = $derived(labels(nodes, wires.filter((w) => w.link.change).map((w) => ({ id: w.link.from + ">" + w.link.to, text: t(`change.${w.link.change}`), at: w.at })), loops, W, H, wires));

  const size = (cv: HTMLCanvasElement) => { const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; const g = cv.getContext("2d")!; g.setTransform(d, 0, 0, d, 0, 0); return g; };
  let ink: Ink | undefined;
  $effect(() => { if (wires.length) links(size(still), (ink ??= inks(el)), wires, s.snap, k, focus); });
  $effect(() => {
    if (!wires.length) return;
    const g = size(moving), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, mine = wires, scale = k;
    let id = 0;
    const draw = (ms: number) => { g.clearRect(0, 0, W, H); flows(g, (ink ??= inks(el)), mine, untrack(() => s.snap), scale, calm ? 0 : ms / 1000, untrack(() => focus)); id = requestAnimationFrame(draw); };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  });
</script>

<!-- Tapping the empty board lights every link again. -->
<div class="board" bind:this={el} bind:clientWidth={W} bind:clientHeight={H} onclick={() => (lit = true)} role="presentation">
  <canvas bind:this={still}></canvas><canvas bind:this={moving}></canvas>
  {#if first}<h2 style="left:{first.x}px;top:{first.y - 26 * map.zoom}px">{t("you-control")}</h2>{/if}
  {#each loops as l (l.id)}<button class="loop" data-tip aria-label={t("explain", { name: l.text })} onclick={(e) => { e.stopPropagation(); openTip(e.currentTarget, "", t(`loop-about.${l.id}`)); }} class:hot={heat[l.id] > 0.25} style="left:{spots[l.id][0]}px;top:{spots[l.id][1]}px"><i style="animation-duration:{heat[l.id] > 0.6 ? 1.6 : heat[l.id] > 0.25 ? 3 : 6}s"></i>{l.text}</button>{/each}
  {#each wires.filter((w) => w.link.change) as w (w.link.from + w.link.to)}
    {@const [x, y] = spots[w.link.from + ">" + w.link.to]}
    <div class="tag" class:faint={focus && focus !== w.link.from && focus !== w.link.to} style="left:{x}px;top:{y}px"><svg viewBox="0 0 18 12"><path d="M2 11A7 7 0 0 1 16 11M9 11L13 5" fill="none" stroke="currentColor" stroke-width="2" /></svg>{t(`change.${w.link.change}`)}</div>
  {/each}
  {#each nodes as n (n.id)}
    {#if n.control}<Control box={n} session={s} name={names(n.id)} pulse={pulse && n.part.lever === "rate"} />{:else}<Card box={n} session={s} name={names(n.id)} outside={outside.has(n.id)} />{/if}
  {/each}
  {#if s.parts.length <= 5}<div class="signs" style="left:{column + 18}px"><Key session={s} /></div>{/if}
</div>

<style>
  .board { position: relative; overflow: hidden; background: var(--bg); height: 100%; user-select: none; -webkit-user-select: none; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  h2 { position: absolute; font-size: 17px; }
  .tag, .loop { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 6px; font: 600 14px/1 var(--title); white-space: nowrap; pointer-events: none; }
  .tag { padding: 5px 8px; background: var(--panel); border: 1.5px solid var(--line); border-radius: 6px; } .tag svg { width: 16px; } .faint { color: var(--tick); }
  .loop { pointer-events: auto; } .loop::after { content: ""; position: absolute; inset: -8px; } .loop:hover { color: var(--ink); } .loop.hot:hover { color: var(--key-ink); }
  .loop { padding: 7px 12px 7px 9px; border-radius: 99px; background: var(--panel); color: var(--dim); font-weight: 700; z-index: 1; } .loop.hot { background: var(--ink); color: var(--key-ink); }
  .loop i { width: 14px; height: 14px; border: 2.5px solid; border-right-color: transparent; border-radius: 50%; animation: turn linear infinite; }
  @keyframes turn { to { transform: rotate(1turn); } }
  .signs { position: absolute; bottom: 14px; pointer-events: none; } .signs :global(ul) { grid-template-rows: repeat(4, auto); grid-auto-flow: column; column-gap: 26px; white-space: nowrap; }
</style>

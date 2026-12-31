<script lang="ts">
  // The history of the selected part, with its main causes below on the same time axis. Drag anywhere to move the time marker.
  import { i18n, pct, num, t } from "../lib/i18n.svelte.ts";
  import type { Part, Snap } from "../lib/parts.ts";
  import type { Session } from "../lib/session.svelte.ts";
  import type { LevelText } from "../lib/types.ts";
  import { ICONS } from "../lib/icons.ts";
  import { stateText, valueText } from "../board/geometry.ts";
  import Chip from "./Chip.svelte";
  let { covered, blocked, session: s, text, names, column, nudge, onplay, onresults, onrestart }: { /** A message lies over the lower part. */ covered: boolean; blocked: boolean; session: Session; text: LevelText; names: (id: string) => string; column: number; nudge: boolean; onplay: () => void; onresults: () => void; onrestart: () => void } = $props();

  const SIDE = 176, RIGHT = 98, AXIS = 22, TOP = 24;
  let W = $state(0), H = $state(0);
  const p = $derived(s.byId[s.selected] ?? s.parts[0]), w = $derived(Math.max(10, W - RIGHT)), X = (m: number) => (m / s.total) * w;
  const causes = $derived(s.links.filter((l) => l.to === p.id && l.from !== p.id).map((l) => ({ l, m: Math.max(...s.snaps.map((x) => Math.abs(l.push(x)))) })).sort((a, b) => b.m - a.m).map(({ l }) => l.from));
  const compare = $derived(s.done && s.others.length > 0);
  // A lever or an event has no causes on the board, so its lanes show what it affects instead, as the side panel does.
  const after = $derived(s.links.filter((l) => l.from === p.id && l.to !== p.id).map((l) => l.to));
  const lanes = $derived((causes.length ? causes : after).slice(0, covered ? 0 : compare ? 1 : H > 206 ? 3 : 2).map((id) => s.byId[id]));
  /** After the end, the runs to compare need a row of buttons, so there is room for one cause only. */
  const row = 32, bigH = $derived(Math.max(40, H - AXIS - TOP - lanes.length * row - (covered ? 100 : compare ? 44 : 6)));
  const main = $derived(s.shownSnaps), others = $derived(s.done ? s.others.filter((o) => o.id !== s.shown) : []), mineToo = $derived(s.done && s.shown !== "you" ? s.snaps : null);
  const goals = $derived(s.round.goals.filter((g) => g.metric === p.metric));

  const future = $derived(s.shown === "you" && !s.done && !blocked ? s.future : []);
  /** An event going on right now. The forecast can only assume that it lasts, so the chart says so. */
  const lasting = $derived(future.length ? s.round.shocks.find((h) => s.byId[h.id] && Math.abs(s.byId[h.id].value(s.snaps[s.now])) > 0.01)?.id : undefined);
  /** What was coming before the player moved a lever this month. It also keeps the scale from jumping. */
  const earlier = $derived(future.length && s.live && s.before ? s.before : []);
  function lane(q: Part, top: number, h: number, extra: number[], cut: number, share = 0.16) {
    const all = [...main.slice(0, cut + 1), ...future].map(q.value).concat(extra).map((v) => v - q.normal);
    let hi = Math.max(0, ...all), lo = Math.min(0, ...all); const least = q.swing * share; if (hi - lo < least) { hi += (least - hi + lo) / 2; lo = hi - least; }
    const k = (h - 4) / (hi - lo), mid = top + 2 + hi * k, y = (v: number) => mid - (v - q.normal) * k;
    const line = (a: Snap[], from: number) => a.map((x, i) => `${i ? "L" : "M"}${X(from + i).toFixed(1)} ${y(q.value(x)).toFixed(1)}`).join("");
    const area = (a: Snap[], from: number) => (a.length < 2 ? "" : `M${X(from).toFixed(1)} ${mid}` + line(a, from).replace("M", "L") + `L${X(from + a.length - 1).toFixed(1)} ${mid}Z`);
    return { mid, y, line, area };
  }
  const cut = $derived(s.done ? s.total : s.now);
  const big = $derived(lane(p, TOP, bigH, [...goals.flatMap((g) => [g.below, g.above]).filter((v) => v !== undefined), ...others.flatMap((o) => o.snaps.map(p.value)), ...(s.previous ?? []).map(p.value), ...earlier.map(p.value)], cut, 0.35));
  /** Next to the end of the dotted line, but not on a goal line or the normal line. */
  const noteY = $derived.by(() => { const end = future.length ? big.y(p.value(future.at(-1)!)) : TOP, lines = [big.mid, ...goals.flatMap((g) => [g.below, g.above]).filter((v) => v !== undefined).map(big.y)]; return [0, -14, 14, -22, 22, -32, 32].map((d) => Math.max(TOP + 8, end + d)).find((y) => lines.every((v) => Math.abs(v - y) > 11)) ?? end; });
  const y0 = $derived(s.round.level.startYear), real = $derived(y0 > 100);
  const years = $derived.by(() => { const n = s.round.level.years, every = [1, 2, 5, 10].find((e) => (w / n) * e > (real ? 50 : 68)) ?? 10; return Array.from({ length: Math.floor(n / every) + 1 }, (_, i) => i * every); });
  const flags = $derived.by(() => {
    const news = s.round.news.filter((n) => s.monthOf(n.at) <= s.now).map((n) => ({ m: s.monthOf(n.at), id: n.id }));
    return news;
  });
  const LEVER = { rate: "interest-rate", spending: "stimulus", taxes: "taxes", rescue: "bank-rescue", guarantee: "deposit-guarantee", emergencyCash: "lender-of-last-resort" } as const;
  const acts = $derived(s.shown === "you" ? s.actions.flatMap((a) => Object.entries(a.set).map(([k, v]) => ({ m: a.month, id: LEVER[k as keyof typeof LEVER], v, k })))
    // Several presses in a row count as one change.
    .filter((a, i, all) => !all.some((b, j) => j > i && b.k === a.k && b.m - a.m < 4)) : []);
  const said = (a: (typeof acts)[number]) => (a.k === "rate" ? (a.v === null ? t("auto") : pct(a.v, (a.v * 10) % 1 ? 2 : a.v % 1 ? 1 : 0)) : a.k === "spending" || a.k === "taxes" ? pct(a.v ?? 0, 1, true) : t(a.v ? "on" : "off"));
  /** Labels only where there is room for them. */
  const labelled = $derived.by(() => { let end = -99; return acts.map((a) => { const x = X(a.m), show = x > end + 4 && Math.abs(X(s.view) - x - 22) > 44; if (show) end = x + 46; return { ...a, x, show, shift: flags.some((f) => Math.abs(X(f.m) - x) < 14) ? 11 : 3 }; }); });

  const date = $derived.by(() => {
    const y = s.snap.year + (s.view === s.total && !real ? -0.01 : 1e-6), m = Math.floor((y % 1) * 12);
    return real ? new Intl.DateTimeFormat(i18n.lang, { month: "long", year: "numeric" }).format(new Date(Math.floor(y), m, 15)) : t("date", { y: Math.floor(y) + 1, m: m + 1 });
  });

  let dragging = $state(false);
  const seek = (e: PointerEvent) => { const r = (e.currentTarget as Element).getBoundingClientRect(); s.look(((e.clientX - r.left) / w) * s.total); };
  function key(e: KeyboardEvent) { const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -12, PageDown: 12 }[e.key]; if (d) { e.preventDefault(); s.look(s.view + d); } else if (e.key === "Home") s.look(s.playMonth); else if (e.key === "End") s.look(s.now); }
  const uid = $props.id();
  const DASH = ["2 4", "9 4", "9 3 2 3", "14 3"];
</script>

<section inert={blocked} class:blocked={blocked && !s.done}>
  <div class="time" style="width:{column}px">
    <time>{date}</time>
    <div class="keys">
      <button class="key" class:nudge aria-label={t(s.playing ? "pause" : "play")} onclick={onplay}><svg viewBox="0 0 24 24"><path d={s.playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 3l15 9-15 9z"} fill="currentColor" /></svg></button>
      <button class="key" class:fast={s.fast} aria-pressed={s.fast} aria-label={t("fast")} title={t("fast")} onclick={() => (s.fast = !s.fast)}><svg viewBox="0 0 24 24"><path d="M2 4l10 8-10 8zM12 4l10 8-10 8z" fill="currentColor" /></svg></button>
      <button class="key" aria-label={t("restart")} title={t("restart")} onclick={onrestart}><svg viewBox="0 0 24 24"><path d="M5 12a7.5 7.5 0 1 0 2.6-5.7M8 2v5h5" fill="none" stroke="currentColor" stroke-width="2.8" /></svg></button>
    </div>
    {#if s.done}<button class="btn" onclick={onresults}>{t("results")}</button>{:else if s.view < s.now}<button class="btn" onclick={() => s.look(s.now)}>{t("to-now")}</button>{/if}
  </div>
  <div class="side" style="width:{SIDE}px">
    <div class="me"><svg viewBox="0 0 512 512"><path d={ICONS[p.icon]} fill="currentColor" /></svg><div><b class:long={names(p.id).length > 15}>{names(p.id)}</b><span>{p.shock ? stateText(p, text.shocks[p.id], s) : valueText(p, s.snap)} {p.unit ? t(`unit.${p.unit}`) : ""}</span></div></div>
    {#if lanes.length}<div class="head" style="top:{Math.max(TOP + bigH - 14, 54)}px">{t(causes.length ? "affected-by" : "affects")}</div>{/if}
    {#each lanes as c, i (c.id)}<div class="cause" style="top:{Math.max(TOP + bigH + 4, 70) + i * row}px"><Chip name={names(c.id)} icon={c.icon} onclick={() => (s.selected = c.id)} /></div>{/each}
  </div>
  <div class="chart" bind:clientWidth={W} bind:clientHeight={H} role="slider" tabindex="0" aria-label={t("time")} aria-valuemin={0} aria-valuemax={s.now} aria-valuenow={s.view}
    onpointerdown={(e) => { dragging = true; e.currentTarget.setPointerCapture(e.pointerId); seek(e); }} onpointermove={(e) => dragging && seek(e)} onpointerup={() => (dragging = false)} onpointercancel={() => (dragging = false)} onkeydown={key}>
    {#if W && H}
      <svg width={W} height={H} aria-hidden="true">
        {#snippet both(l: ReturnType<typeof lane>, id: string, op: number)}
          <clipPath id="{uid}{id}u"><rect width={W} height={l.mid} /></clipPath><clipPath id="{uid}{id}d"><rect y={l.mid} width={W} height={H} /></clipPath>
        {/snippet}
        {@render both(big, "m", 1)}
        {#each ["u", "d"] as z}
          <path d={big.area(main.slice(0, cut + 1), 0)} fill={z === "u" ? "var(--up)" : "var(--down)"} opacity=".9" clip-path="url(#{uid}m{z})" />
          <path d={big.area(future, s.now)} fill={z === "u" ? "var(--up)" : "var(--down)"} opacity=".26" clip-path="url(#{uid}m{z})" />
        {/each}
        <path d="M0 {big.mid}H{w}" stroke="var(--dim)" />
        {#if s.previous && s.shown === "you"}<path d={big.line(s.previous, 0)} fill="none" stroke="var(--dim)" stroke-width="1.8" opacity=".8" />{/if}
        {#each others as o, i}<path d={big.line(o.snaps, 0)} fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray={DASH[s.others.indexOf(o) % DASH.length]} />{/each}
        {#if mineToo}<path d={big.line(mineToo, 0)} fill="none" stroke="var(--dim)" stroke-width="2.4" />{/if}
        <path d={big.line(main.slice(0, cut + 1), 0)} fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" />
        <path d={big.line(earlier, s.now)} fill="none" stroke="var(--dim)" stroke-width="1.8" stroke-dasharray="2 5" stroke-linecap="round" />
        <path d={big.line(future, s.now)} fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" />
        <text x={w + 8} y={big.mid + 5} fill="var(--dim)">{#if p.shock}{text.shocks[p.id].rest}{:else}{t("normal").toLowerCase()} {p.metric === "bondPrice" ? num(p.normal, 0) : pct(p.normal, p.normal % 1 ? 1 : 0)}{/if}</text>
        {#each goals as g}{#each [g.below, g.above] as v}{#if v !== undefined}
          {@const a = g.stat === "end" ? w - 26 : X((g.from - y0) * 12)}
          <path d="M{a} {big.y(v)}H{w}" stroke="var(--good)" stroke-width="2" stroke-dasharray="8 5" /><text x={w + (s.view > s.total * 0.97 && big.y(v) < 46 ? 26 : 8)} y={big.y(v) + (Math.abs(big.y(v) - big.mid) < 14 ? (big.y(v) < big.mid ? -9 : 18) : 5)} fill="var(--good)">{t(v === g.below ? "limit.max" : "limit.min", { v: p.metric === "bondPrice" ? num(v, 0) : pct(v, v % 1 ? 1 : 0) })}</text>
        {/if}{/each}{/each}
        {#each lanes as c, i (c.id)}
          {@const l = lane(c, TOP + bigH + 6 + i * row, row - 5, [], cut)}
          {@render both(l, "c" + i, 0.6)}
          {#each ["u", "d"] as z}<path d={l.area(main.slice(0, cut + 1), 0)} fill={z === "u" ? "var(--up)" : "var(--down)"} opacity=".6" clip-path="url(#{uid}c{i}{z})" /><path d={l.area(future, s.now)} fill={z === "u" ? "var(--up)" : "var(--down)"} opacity=".18" clip-path="url(#{uid}c{i}{z})" />{/each}
          <path d="M0 {l.mid}H{w}" stroke="var(--line)" />
        {/each}
        {#if s.playMonth}<rect width={X(s.playMonth)} height={H - AXIS} fill="var(--panel)" opacity=".45" /><path d="M{X(s.playMonth)} 4V{H - AXIS}" stroke="var(--dim)" stroke-dasharray="3 3" />{/if}
        {#each flags as f}<path d="M{X(f.m)} 19V{H - AXIS}" stroke="var(--dim)" stroke-width="1.4" opacity=".7" /><path transform="translate({X(f.m) - 8} 2) scale(.031)" d={ICONS.event} fill="var(--dim)" />{/each}
        {#if lasting && !covered && w - X(s.now + future.length) > 90}<text x={X(s.now + future.length) + 8} y={noteY + 5} class="note">{t("if-lasting")}</text>{/if}
        {#each labelled as a}<path d="M{a.x} 16V{H - AXIS}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="1 3" />{#if a.show}<path transform="translate({a.x + a.shift} {TOP - 15}) scale(.027)" d={ICONS[a.id]} fill="var(--ink)" /><text x={a.x + a.shift + 16} y={TOP - 4} class="act">{said(a)}</text>{/if}{/each}
        {#each years as y}<path d="M{X(y * 12)} {H - AXIS}V{H - 3}" stroke="var(--line)" stroke-width="1.5" />{#if y < s.round.level.years}<text x={X(y * 12) + 5} y={H - 5} fill="var(--dim)">{real ? y0 + y : t("year", { n: y + 1 })}</text>{/if}{/each}
        <path d="M{X(s.view)} 6V{H - AXIS}" stroke="var(--ink)" stroke-width="3" /><g transform="translate({X(s.view)} 11)"><rect x="-22" y="-11" width="44" height="24" rx="12" fill="var(--key)" stroke="var(--panel)" stroke-width="2" /><path d="M-9 -5l-7 6 7 6zM9 -5l7 6-7 6zM-3 -5v12M3 -5v12" fill="var(--key-ink)" stroke="var(--key-ink)" stroke-width="1.6" /></g>
      </svg>
      {#if s.done && s.others.length}<div class="legend" role="group" aria-label={t("show-on-board")} onpointerdown={(e) => e.stopPropagation()}>
        {#each [{ id: "you" }, ...s.others] as o, i}<button aria-pressed={s.shown === o.id} onclick={() => (s.shown = o.id)}><svg width="26" height="6" aria-hidden="true"><path d="M0 3H26" stroke="currentColor" stroke-width={i ? 2 : 3} stroke-dasharray={i ? DASH[(i - 1) % DASH.length] : ""} /></svg>{i ? text.compare[o.id] ?? o.id : t("you")}</button>{/each}
        {#if s.previous && s.shown === "you"}<span><i class="prev"></i>{t("before")}</span>{/if}</div>
      {:else if s.previous && s.shown === "you"}<div class="last"><i class="prev"></i>{t("before")}</div>{/if}
    {/if}
  </div>
</section>

<style>
  section { display: flex; height: 100%; padding: 6px 0 4px; background: var(--panel); border-top: 1.5px solid var(--line); user-select: none; -webkit-user-select: none; }
  .time { flex: none; display: flex; flex-direction: column; gap: 9px; padding: 8px 0 0 10px; margin-right: 14px; } time { font: 700 21px/1.1 var(--title); font-variant-numeric: tabular-nums; } .keys { display: flex; gap: 6px; } .keys .key { flex: 1; height: 54px; display: grid; place-items: center; } .keys svg { width: 25px; } .fast { background: var(--key-ink); color: var(--key); border-bottom-color: var(--key-edge); box-shadow: inset 0 0 0 2px var(--key); } .time .btn { padding: 4px; min-height: 42px; }
  .blocked .time, .blocked .side, .blocked .chart { opacity: 0.4; }
  .nudge { animation: nudge 1.6s ease-in-out infinite; } @keyframes nudge { 50% { box-shadow: 0 0 0 8px #ece6d833; } }
  .side { position: relative; flex: none; } .me { display: flex; gap: 8px; padding-top: 14px; line-height: 1.15; } .me svg { width: 25px; height: 25px; flex: none; } .me b { display: block; font: 700 18px/1.15 var(--title); } .me span { font: 500 16px/1.25 var(--title); color: var(--dim); font-variant-numeric: tabular-nums; }
  .me .long { font-size: 15.5px; }
  .head { position: absolute; font: 600 14px/1 var(--title); color: var(--dim); } .cause { position: absolute; left: 0; max-width: 170px; } .cause :global(button) { min-height: 30px; font-size: 15px; white-space: nowrap; overflow: hidden; }
  .chart { position: relative; flex: 1; cursor: ew-resize; touch-action: none; } .chart > svg { display: block; overflow: visible; } text { font: 500 14px var(--title); } .note { fill: var(--dim); paint-order: stroke; stroke: var(--panel); stroke-width: 4px; } .act { fill: var(--ink); paint-order: stroke; stroke: var(--panel); stroke-width: 4px; }
  .legend { position: absolute; left: 6px; bottom: 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font: 600 14px/1.1 var(--title); } .legend button, .legend span { display: flex; align-items: center; gap: 7px; min-height: 34px; padding: 2px 10px; border: 1.5px solid var(--line); border-radius: 7px; background: var(--panel); } .legend span { border-color: transparent; pointer-events: none; } .legend [aria-pressed="true"] { background: var(--ink); color: var(--key-ink); }
  .last { position: absolute; right: 0; bottom: 26px; width: 92px; display: flex; flex-direction: column; gap: 5px; font: 600 14px/1.1 var(--title); color: var(--dim); pointer-events: none; }
  .prev { width: 22px; height: 3px; background: var(--dim); }
</style>

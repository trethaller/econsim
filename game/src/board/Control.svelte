<script lang="ts">
  // Something the player decides: a pale, raised plate with a knob or a switch.
  import type { Session } from "../lib/session.svelte.ts";
  import { num, pct, t } from "../lib/i18n.svelte.ts";
  import { fromDial, toDial } from "../lib/parts.ts";
  import Icon from "../ui/Icon.svelte";
  import Instrument from "./Instrument.svelte";
  import { valueText } from "./geometry.ts";
  import type { Box } from "./geometry.ts";
  let { box, session: s, name, pulse }: { box: Box; session: Session; name: string; pulse: boolean } = $props();
  const p = $derived(box.part), v = $derived(p.value(s.snap)), spent = $derived(s.snap.used.includes(box.part.lever!)), locked = $derived(s.shown !== "you" || (spent && !s.rewinds)), limits = $derived(p.limits ?? p.range), step = $derived(p.step ?? 1), lim = $derived(s.goalLimits[p.lever!]);
  const auto = $derived(p.lever === "rate" && s.round.rate === "auto" && s.snap.controls.rate === null);
  const text = $derived(spent ? t("used") : p.kind === "switch" ? t(v ? "on" : "off") + (v && p.lever === "rescue" ? ` ${pct(lim?.value ?? 0, 0, true)}` : "") : valueText(p, s.snap));
  const put = (x: number) => s.set(p.lever!, Math.max(limits[0], Math.min(limits[1], x)));
  /** Goes to the next whole step, so one press always lands on a round number. */
  const nudge = (d: 1 | -1, size = p.lever === "rate" ? 0.5 : step) => { put((d > 0 ? Math.floor(v / size + 1e-6) + 1 : Math.ceil(v / size - 1e-6) - 1) * size); };
  const flip = () => { s.set(p.lever!, v ? 0 : lim?.value ?? 1); };
  let turning = $state(false);
  function turn(e: PointerEvent) {
    const r = (e.currentTarget as Element).getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, y = e.clientY - r.y - r.height / 2;
    if (Math.hypot(x, y) < r.width * 0.12) return;
    // The knob stops at both ends: past the bottom it stays at the end it came from.
    const to = (Math.atan2(x, -y) * 180) / Math.PI, from = toDial(p, v) * 120;
    if (Math.abs(to) > 150 || Math.abs(to - from) > 200) { if (Math.abs(from) > 60) put(from > 0 ? limits[1] : limits[0]); return; }
    put(Math.round(fromDial(p, Math.max(-1, Math.min(1, to / 120))) / step) * step);
  }
  function key(e: KeyboardEvent) { const d = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as const)[e.key as "ArrowUp"]; if (d) { e.preventDefault(); nudge(d, step); } }
  const dial = $derived(box.big ? Math.min(150, box.h / box.k - 124) : 66);
</script>

<div class="control" class:sel={s.selected === box.id} class:locked class:pulse style="left:{box.x / box.k}px;top:{box.y / box.k}px;width:{box.w / box.k}px;height:{box.h / box.k}px;zoom:{box.k}">
  <button class="head" onclick={() => (s.selected = box.id)}><Icon name={p.icon} />{name}</button>
  {#if p.kind === "switch"}
    <button class="switch" role="switch" aria-checked={!!v} aria-label={name} disabled={locked} onclick={flip}><b>{text}</b><i class:on={v}><u></u></i></button>
  {:else}
    {#snippet knob()}
      <div class="knob" class:turning style="width:{dial}px;height:{dial}px" role="slider" tabindex={locked ? -1 : 0} aria-label={name} aria-valuemin={limits[0]} aria-valuemax={limits[1]} aria-valuenow={v} aria-valuetext={text}
        onpointerdown={(e) => { if (locked) return; turning = true; e.currentTarget.setPointerCapture(e.pointerId); }} onpointermove={(e) => turning && turn(e)} onpointerup={(e) => { if (turning) turn(e); turning = false; }} onpointercancel={() => (turning = false)} onkeydown={key}><Instrument part={p} snap={s.snap} /></div>
    {/snippet}
    {#snippet button(d: 1 | -1)}<button class="step" disabled={locked || (d < 0 ? v <= limits[0] : v >= limits[1])} aria-label="{name}: {t(d < 0 ? 'lower' : 'higher')}" onclick={() => nudge(d)}>{d < 0 ? "\u2212" : "+"}</button>{/snippet}
    {#if box.big}
      <div class="face">{@render knob()}<span>{num(p.range[0], 0)}</span><span>{num(p.range[1], 0)}</span></div>
      <div class="row">{@render button(-1)}<b class="v" class:snug={text.length === 5} class:tight={text.length > 5}>{text}{#if auto}<small>{t("auto")}</small>{/if}</b>{@render button(1)}</div>
    {:else}
      <div class="row">{@render button(-1)}{@render knob()}{@render button(1)}</div><b class="v low">{text}{#if auto || p.lever === "spending"}<small>{t(auto ? "auto" : "extra")}</small>{/if}</b>
    {/if}
  {/if}
</div>

<style>
  .control { position: absolute; display: flex; flex-direction: column; padding: 4px 7px 5px; background: var(--key); color: var(--key-ink); border-radius: 10px; border-bottom: 4px solid var(--key-edge); font-family: var(--title); }
  .sel { box-shadow: 0 0 0 3px var(--bg), 0 0 0 6px var(--ink); } .locked { opacity: 0.55; }
  .head { display: flex; align-items: center; gap: 7px; min-height: 28px; font: 600 16.5px/1.05 var(--title); text-align: left; }
  .row { display: flex; align-items: center; justify-content: space-between; margin-top: auto; }
  .step { flex: none; width: 50px; height: 50px; border-radius: 9px; background: var(--key-top); border-bottom: 3px solid var(--key-edge); font: 600 30px/1 var(--title); } .step:active { border-bottom-width: 0; transform: translateY(2px); } .step:disabled { opacity: 0.4; }
  .v { font-size: 23px; white-space: nowrap; line-height: 1; text-align: center; font-variant-numeric: tabular-nums; } .v small { display: block; font-size: 14px; color: var(--key-dim); } .low { font-size: 20px; margin-top: 3px; } .low small { display: inline; margin-left: 6px; }
  .snug { font-size: 21px; } .tight { font-size: 17px; letter-spacing: -0.02em; }
  .face { position: relative; display: grid; place-items: center; flex: 1; min-height: 0; } .face span { position: absolute; bottom: 0; left: 2px; font: 600 14px/1 var(--title); color: var(--key-dim); } .face span + span { left: auto; right: 2px; }
  .knob { flex: none; cursor: grab; touch-action: none; border-radius: 50%; } .turning { cursor: grabbing; } .knob:hover, .turning { filter: brightness(1.12); }
  .switch { display: flex; align-items: center; justify-content: space-between; flex: 1; width: 100%; } .switch b { font-size: 19px; } .switch i { display: block; width: 66px; height: 34px; padding: 4px; border-radius: 17px; background: var(--key-edge); transition: background 160ms; } .switch u { display: block; width: 26px; height: 26px; border-radius: 50%; background: var(--key-top); transition: transform 160ms; } .switch .on { background: var(--key-ink); } .switch .on u { transform: translateX(32px); }
  .pulse { animation: pulse 1.7s ease-in-out infinite; } @keyframes pulse { 50% { box-shadow: 0 0 0 9px #ece6d833; } }
</style>

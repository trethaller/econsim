<script lang="ts">
  // One level from the brief to the results: guess, play, look back.
  import { onDestroy, untrack } from "svelte";
  import Board from "../board/Board.svelte";
  import { levelText } from "../lib/content.ts";
  import type { GameLevel } from "../lib/content.ts";
  import { pct, t } from "../lib/i18n.svelte.ts";
  import { goalWords } from "../lib/goals.ts";
  import { entry, label } from "../lib/lexicon.ts";
  import { CONCEPT } from "../lib/parts.ts";
  import { Session } from "../lib/session.svelte.ts";
  import { load, save } from "../lib/store.ts";
  import type { Metric } from "../lib/types.ts";
  import { closeTip, ui } from "../lib/ui.svelte.ts";
  import Goals from "./Goals.svelte";
  import Icon from "./Icon.svelte";
  import Dock from "./Dock.svelte";
  import LangSwitch from "./LangSwitch.svelte";
  import Panel from "./Panel.svelte";
  import Rich from "./Rich.svelte";

  let { level, onhome, onwin, onnext }: { level: GameLevel; onhome: () => void; onwin: () => void; onnext?: () => void } = $props();
  let index = $state(0), step = $state<"brief" | "guess" | "play" | "results">("brief"), q = $state(0), guesses = $state<number[]>([]);
  let coach = $state(untrack(() => level.number) === 1 && !load("coached", false) ? 1 : 0);
  /** The tip about pointers waits until something has moved: it comes after the first news. */
  let later = untrack(() => coach) > 0;
  const text = $derived(levelText(level.id)), round = $derived(level.rounds[index]), words = $derived(text.rounds[round.id]);
  const make = () => { const s = new Session(level.rounds[index], level.number); s.onfinish = finish; const g = s.round.goals[0]; if (g) s.selected = CONCEPT[g.metric as Metric] ?? s.selected; return s; };
  let s = $state.raw(untrack(make));
  let width = $state(innerWidth);
  const column = $derived(Math.round(Math.max(188, Math.min(204, width * 0.142))));
  onDestroy(() => s.destroy());
  const quiet = $derived(step === "brief" || step === "guess");
  const names = (id: string) => text.shocks[id]?.name ?? label(id);
  const questions = $derived(words.predict ?? []), last = $derived(index === level.rounds.length - 1);

  let misses = $state(0);
  function finish() { step = "results"; if (!s.watching && !s.won) misses++; const g = s.goals.find((g) => g.state === "failed") ?? s.goals[0]; if (g) s.selected = CONCEPT[g.goal.metric as Metric]; if (last && s.won) onwin(); }
  function restart() { closeTip(); const picked = s.selected; s.destroy(); s = make(); s.selected = picked; step = "play"; }
  function nextRound() { s.destroy(); index++; misses = 0; q = 0; guesses = []; s = make(); step = "brief"; }
  function guess(i: number) { guesses = [...guesses.slice(0, q), i]; }
  function onward() { closeTip(); if (step === "brief") { step = questions.length ? "guess" : "play"; } else if (q < questions.length - 1) q++; else step = "play"; if (step === "play" && s.watching) s.play(); }
  /** Tips shown once ever, at the first level that needs them. */
  const due = () => (["auto", "busy"] as const).find((k) => !load(`tip-${k}`, false) && (k === "auto" ? s.round.rate === "auto" && s.round.levers.includes("rate") : s.parts.length > 8)) ?? (misleading() ? "forecast" : undefined);
  let tip = $state<"auto" | "busy" | "forecast" | undefined>();
  function tipped() { const was = tip; save(`tip-${tip}`, true); tip = undefined; if (was === "forecast" && !fresh) s.play(); else tip = due(); }
  /** Time has not started yet, so closing a tip must not start it. */
  const fresh = $derived(s.now === s.playMonth);
  /** The first time food or goods run short, the forecast looks worse than what will happen, because it can't know when the event ends. */
  const misleading = () => !load("tip-forecast", false) && s.round.shocks.some((h) => h.input === "supply" && s.byId[h.id] && Math.abs(s.byId[h.id].value(s.snap)) > 0.01);
  $effect(() => { if (step === "play") untrack(() => { if (s.now === s.playMonth) tip = due(); }); });
  function coached() { if (coach === 1) { coach = 2; return; } if (coach === 3) { save("coached", true); s.play(); } coach = 0; }
  function read() { if (s.missed) s.news = null; else if (later) { later = false; s.news = null; coach = 3; } else if (misleading()) { s.news = null; tip = "forecast"; } else s.play(); }
  function press() { coach = 0; if (tip) { save(`tip-${tip}`, true); tip = undefined; } s.toggle(); }

  const key = (e: KeyboardEvent) => { if (e.key === " " && step === "play" && !(e.target as Element).closest("button, input, [role=switch]")) { e.preventDefault(); press(); } };
</script>

{#snippet bill()}
  {#if s.counts && s.others.length}{@const runs = s.bill}{@const debt = runs[0].debt !== undefined}{@const prices = !!s.byId.inflation}<h3>{t("bill")}</h3>
  <table><thead><tr><td></td><th>{t("bill.jobless")}</th>{#if prices}<th>{t("bill.inflation")}</th>{/if}<th>{t("bill.production")}</th>{#if debt}<th>{t("bill.debt")}</th>{/if}</tr></thead>
    <tbody>{#each runs as r}<tr class:mine={r.id === "you"}><th>{r.id === "you" ? t(s.watching ? "bill.this" : "you") : text.compare[r.id]}</th><td>{pct(r.jobless)}</td>{#if prices}<td>{pct(r.inflation)}</td>{/if}<td>{pct(r.production, 0, true)}</td>{#if debt}<td>{pct(r.debt!, 0, true)}</td>{/if}</tr>{/each}</tbody></table>
  <p class="note">{t("bill.about")}{#if debt}{" " + t("bill.about-debt")}{/if}</p>{/if}
{/snippet}
{#snippet run()}<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z" fill="currentColor" /></svg>{t("go-on")}{/snippet}

<svelte:window bind:innerWidth={width} onkeydown={key} />

<div class="game" style="--column:{column}px">
  <header>
    <button class="icon" aria-label={t("home")} title={t("home")} onclick={onhome}><svg viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18" stroke="currentColor" stroke-width="2.6" /></svg></button>
    <h1 class:long={text.title.length > 18}>{text.title}{#if words.name}<small>{words.name}</small>{/if}</h1>
    <div class="goals">{#if s.watching}<b>{t("watch")}</b>{:else}<Goals session={s} {names} />{/if}</div>
    <button class="icon" aria-label={t("lexicon")} title={t("lexicon")} onclick={() => { s.pause(); ui.lexicon = entry(s.selected) ? s.selected : "interest-rate"; }}><Icon name="lexicon" size={24} /></button>
    <LangSwitch />
  </header>
  <div class="mid">
    <div class="stage">
      {#key s}<Board session={s} {text} {names} {column} {quiet} pulse={step === "play" && coach === 1} />{/key}
      {#if step === "play"}
        {#if s.rewinds && !s.done && !s.playing}<div class="bar quiet"><p>{t("looking-back")}</p></div>{/if}
      {:else}
        <div class="over">
          <div class="card" class:wide={step === "results"}>
            {#if step === "brief"}
              <p class="kick">{t("level-n", { n: level.number })}</p><h2>{index && words.name ? words.name : text.title}</h2>
              {#if !index}<p><Rich text={text.situation} /></p>{/if}
              {#if words.situation}<p><Rich text={words.situation} /></p>{/if}
              <div class="aim"><h3>{t("goal")}</h3><p><Rich text={words.goal} /></p></div>
              <div class="acts"><button class="btn main" onclick={onward}>{t(questions.length ? "next" : "begin")}</button></div>
            {:else if step === "guess"}
              <h2 class="ask"><Rich text={questions[q].question} /></h2>
              <div class="options">{#each questions[q].options as o, i}<button aria-pressed={guesses[q] === i} onclick={() => guess(i)}>{o}</button>{/each}</div>
              <div class="acts"><button class="btn" onclick={() => (q ? q-- : (step = "brief"))}>{t("back")}</button><button class="btn main" disabled={guesses[q] === undefined} onclick={onward}>{t(q < questions.length - 1 ? "next" : s.watching ? "begin-watch" : "begin")}</button></div>
            {:else}
              <h2>{t(s.watching ? "watched" : s.won ? "won" : "lost")}</h2>
              <div class="cols"><div>
                {#if !s.watching && !s.won}<div class="goals"><Goals session={s} {names} meters={false} /></div>{/if}
                {#if !s.watching}<p><Rich text={(s.won ? words.won : words.lost) ?? ""} /></p>{#if !s.won && misses > 1 && words.hint}<p><b>{t("hint")}</b> <Rich text={words.hint} /></p>{/if}{/if}
                {#if !last}{@render bill()}{/if}
                {#each questions as x, i}{#if guesses[i] !== undefined}<h3>{t("your-guess")}</h3><p>{guesses[i] === x.answer ? t("guess-right") : t("guess-wrong", { a: x.options[guesses[i]], b: x.options[x.answer] })} <Rich text={x.why} /></p>{/if}{/each}
              </div>
              {#if last}<div>{@render bill()}<details open={s.won || s.watching}><summary>{t("why")}</summary><p><Rich text={text.why} /></p></details>{#if text.real}<details><summary>{t("real")}</summary><p><Rich text={text.real} /></p></details>{/if}{#if text.leftOut}<details><summary>{t("left-out")}</summary><p><Rich text={text.leftOut} /></p></details>{/if}</div>{/if}</div>
              <div class="acts"><button class="btn" onclick={() => { step = "play"; }}>{t("look-back")}</button>{#if !s.watching}<button class="btn" class:main={!s.won} onclick={restart}>{t("try-again")}</button>{/if}
                {#if !last}<button class="btn" class:main={s.won || s.watching} onclick={nextRound}>{t("next-round", { name: text.rounds[level.rounds[index + 1].id].name ?? "" })}</button>{:else if onnext}<button class="btn" class:main={s.won || s.watching} onclick={onnext}>{t("next-level")}</button>{:else}<button class="btn" class:main={s.won} onclick={onhome}>{t("all-done")}</button>{/if}</div>
            {/if}
          </div>
        </div>
      {/if}
    </div>
    <Panel session={s} {text} {names} {quiet} />
  </div>
  <Dock covered={step === "play" && !!(s.news || s.missed || coach || tip)} blocked={step !== "play"} session={s} {text} {names} {column} nudge={step === "play" && !s.playing && !s.done && !s.news && (coach === 2 || (!coach && s.now === s.playMonth))} onplay={press} onresults={() => (step = "results")} onrestart={restart} />
  {#if step === "play"}
    {#if s.news}<div class="bar" role="status"><Icon name="event" size={30} /><p>{text.news[s.news]}</p><button class="btn main" onclick={read}>{#if later || misleading() || s.missed}{t("go-on")}{:else}{@render run()}{/if}</button></div>
    {:else if s.missed}<div class="bar" role="status"><p>{t("goal-missed", { goal: `${names(CONCEPT[s.missed.metric as Metric]!)} ${goalWords(s.missed, round)}` })}</p><button class="btn main" onclick={() => s.goBack()}>{t("go-back")}</button><button class="btn" onclick={() => s.play()}>{t("play-on")}</button></div>
    {:else if tip}<div class="bar"><p>{t(`coach.${tip}`)}</p><button class="btn main" onclick={tipped}>{#if tip === "forecast" && !fresh}{@render run()}{:else}{t("got-it")}{/if}</button></div>
    {:else if coach}<div class="bar"><p>{t(`coach.${coach}`)}</p><button class="btn main" onclick={coached}>{#if coach === 3}{@render run()}{:else}{t("got-it")}{/if}</button></div>
    {/if}
  {/if}
</div>

<style>
  .game { position: relative; display: grid; grid-template: 58px minmax(0, 1fr) clamp(176px, 24.5vh, 214px) / minmax(0, 1fr); height: 100%; }
  header { display: flex; align-items: center; gap: 8px; padding: 0 10px 0 6px; border-bottom: 1.5px solid var(--line); background: var(--panel); }
  h1 { font-size: 23px; margin-right: 14px; max-width: 190px; } h1 small { display: block; font-size: 15px; color: var(--dim); }
  .long { font-size: 19px; max-width: 240px; }
  .goals { display: flex; gap: 6px 26px; flex: 1; } header .goals { overflow: hidden; } .goals b { font: 600 18px/1 var(--title); }
  .icon { flex: none; width: 46px; height: 46px; display: grid; place-items: center; border-radius: var(--radius); } .icon svg { width: 22px; } .icon:hover { background: var(--card); }
  .mid { display: grid; grid-template-columns: minmax(0, 1fr) clamp(236px, 18.5vw, 280px); min-height: 0; } .stage { position: relative; min-height: 0; } .mid > :global(aside) { min-height: 0; }
  /* Messages lie over the bottom of the timeline, next to the play button, so they never hide the board. */
  .bar { position: absolute; z-index: 5; left: calc(var(--column) + 12px); right: 12px; bottom: 8px; display: flex; align-items: center; gap: 16px; min-height: 84px; padding: 12px 16px 12px 20px; background: var(--ink); color: var(--key-ink); border-radius: 12px; font-size: 19px; line-height: 1.3; box-shadow: 0 -6px 24px #0009; } .bar p { flex: 1; }  .bar .btn { flex: none; background: var(--panel); color: var(--ink); border-bottom-color: var(--line); } .bar .btn + .btn { margin-left: -6px; background: transparent; color: var(--key-ink); border-color: var(--key-dim); }
  .go { width: 17px; margin: 0 8px -2px 0; }
  .quiet { left: calc(var(--column) + (100% - var(--column)) / 2); right: auto; bottom: 12px; min-height: 0; width: max-content; max-width: calc(100% - var(--column) - 40px); transform: translateX(-50%); background: var(--panel); color: var(--ink); font-size: 16px; padding: 9px 16px; pointer-events: none; animation: gone 0.4s 8s forwards; } @keyframes gone { to { opacity: 0; visibility: hidden; } }
  .over { position: absolute; inset: 0; z-index: 6; display: grid; place-items: center; padding: 14px; background: color-mix(in srgb, var(--panel) 66%, transparent); overflow: auto; }
  .card { width: min(620px, 100%); max-height: 100%; overflow: auto; padding: 22px 28px; background: var(--panel); border: 1.5px solid var(--line); border-radius: 14px; font-size: 18px; line-height: 1.45; } .wide { width: min(980px, 100%); }
  .card h2 { font-size: 32px; margin-bottom: 8px; } .card .ask { font-size: 24px; line-height: 1.25; } .card h3 { font-size: 18px; margin-bottom: 2px; } .card p + p, .card h3:not(:first-child) { margin-top: 10px; } .kick { color: var(--dim); font-size: 16px; }
  .aim { margin-top: 14px; padding: 12px 16px; background: var(--bg); border-left: 5px solid var(--zone); border-radius: 6px; }
  .options { display: grid; gap: 8px; margin: 14px 0 10px; } .options button { min-height: 50px; padding: 9px 16px; text-align: left; border: 1.5px solid var(--line); border-radius: var(--radius); font-weight: 600; background: var(--card); } .options button:hover { border-color: var(--dim); } .options [aria-pressed="true"] { background: var(--ink); color: var(--key-ink); border-color: var(--ink); }
  .acts { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; position: sticky; bottom: -22px; margin: 24px 0 -22px; padding: 10px 0 20px; background: var(--panel); } .acts::before { content: ""; position: absolute; inset: -24px 0 auto; height: 24px; background: linear-gradient(transparent, var(--panel)); pointer-events: none; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 6px 32px; font-size: 16.5px; } .cols .goals { flex-direction: column; margin-bottom: 8px; gap: 0; } .cols .goals :global(button) { min-height: 34px; } details { margin-top: 10px; } summary { min-height: 34px; font: 700 17px/2 var(--title); cursor: pointer; }
  table { width: 100%; margin-top: 6px; border-collapse: collapse; font-size: 15px; line-height: 1.2; } thead th { font: 600 14px/1.15 var(--title); color: var(--dim); text-align: right; vertical-align: bottom; } th, td { padding: 5px 0 5px 10px; } td { text-align: right; white-space: nowrap; } tbody th { padding-left: 0; font-weight: 400; text-align: left; } tbody tr { border-top: 1px solid var(--line); } .mine th, .mine td { font-weight: 700; } .note { font-size: 14.5px; color: var(--dim); }
  @media (max-height: 760px) { .card { padding: 14px 24px; font-size: 16.5px; line-height: 1.4; } .card h2 { font-size: 27px; margin-bottom: 4px; } .card .ask { font-size: 21px; } .aim { margin-top: 10px; padding: 9px 14px; } .options { margin: 10px 0 6px; } .cols { font-size: 15.5px; } .acts { margin: 18px 0 -14px; bottom: -14px; padding: 6px 0 14px; } .acts::before { inset: -18px 0 auto; height: 18px; } }
</style>

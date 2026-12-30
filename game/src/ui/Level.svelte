<script lang="ts">
  // One level from the brief to the results: guess, play, look back.
  import { onDestroy, untrack } from "svelte";
  import Board from "../board/Board.svelte";
  import { levelText } from "../lib/content.ts";
  import type { GameLevel } from "../lib/content.ts";
  import { t } from "../lib/i18n.svelte.ts";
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
  const text = $derived(levelText(level.id)), round = $derived(level.rounds[index]), words = $derived(text.rounds[round.id]);
  const make = () => { const s = new Session(level.rounds[index], level.number); s.onfinish = finish; const g = s.round.goals[0]; if (g) s.selected = CONCEPT[g.metric as Metric] ?? s.selected; return s; };
  let s = $state.raw(untrack(make));
  let width = $state(innerWidth);
  const column = $derived(Math.round(Math.max(188, Math.min(204, width * 0.142))));
  onDestroy(() => s.destroy());
  const names = (id: string) => text.shocks[id]?.name ?? label(id);
  const questions = $derived(words.predict ?? []), last = $derived(index === level.rounds.length - 1);

  function finish() { step = "results"; const g = s.goals.find((g) => g.state === "failed") ?? s.goals[0]; if (g) s.selected = CONCEPT[g.goal.metric as Metric]; if (last && s.won) onwin(); }
  function restart() { closeTip(); const picked = s.selected; s.destroy(); s = make(); s.selected = picked; step = "play"; }
  function nextRound() { s.destroy(); index++; q = 0; guesses = []; s = make(); step = "brief"; }
  function guess(i: number) { guesses = [...guesses.slice(0, q), i]; }
  function onward() { closeTip(); if (step === "brief") { step = questions.length ? "guess" : "play"; } else if (q < questions.length - 1) q++; else step = "play"; if (step === "play" && s.watching) s.play(); }
  function coached() { coach = coach < 3 ? coach + 1 : 0; if (!coach) save("coached", true); }
  function press() { if (coach === 1 || coach === 2) coach = 3; s.toggle(); }

  const key = (e: KeyboardEvent) => { if (e.key === " " && step === "play" && !(e.target as Element).closest("button, input, [role=switch]")) { e.preventDefault(); press(); } };
</script>

<svelte:window bind:innerWidth={width} onkeydown={key} />

<div class="game" style="--column:{column}px">
  <header>
    <button class="icon" aria-label={t("home")} title={t("home")} onclick={onhome}><svg viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18" stroke="currentColor" stroke-width="2.6" /></svg></button>
    <h1>{text.title}{#if words.name}<small>{words.name}</small>{/if}</h1>
    <div class="goals">{#if s.watching}<b>{t("watch")}</b>{:else}<Goals session={s} {names} />{/if}</div>
    <button class="icon" aria-label={t("lexicon")} title={t("lexicon")} onclick={() => { s.pause(); ui.lexicon = entry(s.selected) ? s.selected : "interest-rate"; }}><Icon name="lexicon" size={24} /></button>
    <LangSwitch />
  </header>
  <div class="mid">
    <div class="stage">
      {#key s}<Board session={s} {names} {column} pulse={step === "play" && coach === 1} />{/key}
      {#if step === "play"}
        {#if s.news}<div class="bar" role="status"><Icon name="event" size={30} /><p>{text.news[s.news]}</p><button class="btn main" onclick={() => { if (coach) coach = 0; s.play(); }}>{t("go-on")}</button></div>
        {:else if coach}<div class="bar"><p>{t(`coach.${coach}`)}</p><button class="btn main" onclick={coached}>{t("got-it")}</button></div>
        {:else if s.rewinds && !s.done && !s.playing}<div class="bar quiet"><p>{t("looking-back")}</p></div>{/if}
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
              <p class="kick">{t("first-guess")}</p><h2 class="ask"><Rich text={questions[q].question} /></h2>
              <div class="options">{#each questions[q].options as o, i}<button aria-pressed={guesses[q] === i} onclick={() => guess(i)}>{o}</button>{/each}</div>
              <p class="dim">{t("guess-note")}</p>
              <div class="acts"><button class="btn" onclick={() => (q ? q-- : (step = "brief"))}>{t("back")}</button><button class="btn main" disabled={guesses[q] === undefined} onclick={onward}>{t(q < questions.length - 1 ? "next" : s.watching ? "begin-watch" : "begin")}</button></div>
            {:else}
              <h2>{t(s.watching ? "watched" : s.won ? "won" : "lost")}</h2>
              <div class="cols"><div>
                {#if !s.watching}<div class="goals"><Goals session={s} {names} meters={false} /></div>{/if}
                {#if !s.watching}<p><Rich text={(s.won ? words.won : words.lost) ?? ""} /></p>{/if}
                {#each questions as x, i}{#if guesses[i] !== undefined}<h3>{t("your-guess")}</h3><p>{guesses[i] === x.answer ? t("guess-right") : t("guess-wrong", { a: x.options[guesses[i]], b: x.options[x.answer] })} <Rich text={x.why} /></p>{/if}{/each}
              </div>
              {#if last}<div><h3>{t("why")}</h3><p><Rich text={text.why} /></p>{#if text.real}<details><summary>{t("real")}</summary><p><Rich text={text.real} /></p></details>{/if}{#if text.leftOut}<details><summary>{t("left-out")}</summary><p><Rich text={text.leftOut} /></p></details>{/if}</div>{/if}</div>
              <div class="acts"><button class="btn" onclick={() => { step = "play"; }}>{t("look-back")}</button>{#if !s.watching}<button class="btn" class:main={!s.won} onclick={restart}>{t("try-again")}</button>{/if}
                {#if !last}<button class="btn" class:main={s.won || s.watching} onclick={nextRound}>{t("next-round", { name: text.rounds[level.rounds[index + 1].id].name ?? "" })}</button>{:else if onnext}<button class="btn" class:main={s.won || s.watching} onclick={onnext}>{t("next-level")}</button>{:else}<button class="btn" class:main={s.won} onclick={onhome}>{t("all-done")}</button>{/if}</div>
            {/if}
          </div>
        </div>
      {/if}
    </div>
    <Panel session={s} {text} {names} />
  </div>
  <Dock session={s} {text} {names} {column} nudge={step === "play" && !s.playing && !s.done && !s.news && (coach === 2 || (!coach && s.now === s.playMonth))} onplay={press} onresults={() => (step = "results")} onrestart={restart} />
</div>

<style>
  .game { display: grid; grid-template: 58px minmax(0, 1fr) clamp(176px, 24.5vh, 214px) / minmax(0, 1fr); height: 100%; }
  header { display: flex; align-items: center; gap: 8px; padding: 0 10px 0 6px; border-bottom: 1.5px solid var(--line); background: var(--panel); }
  h1 { font-size: 23px; margin-right: 14px; max-width: 190px; } h1 small { display: block; font-size: 15px; color: var(--dim); }
  .goals { display: flex; gap: 6px 26px; flex: 1; } header .goals { overflow: hidden; } .goals b { font: 600 18px/1 var(--title); }
  .icon { flex: none; width: 46px; height: 46px; display: grid; place-items: center; border-radius: var(--radius); } .icon svg { width: 22px; } .icon:hover { background: var(--card); }
  .mid { display: grid; grid-template-columns: minmax(0, 1fr) clamp(236px, 18.5vw, 280px); min-height: 0; } .stage { position: relative; min-height: 0; } .mid > :global(aside) { min-height: 0; }
  .bar { position: absolute; z-index: 5; left: calc(var(--column) + (100% - var(--column)) / 2); bottom: 12px; transform: translateX(-50%); display: flex; align-items: center; gap: 16px; width: max-content; max-width: calc(100% - var(--column) - 40px); padding: 13px 14px 13px 18px; background: var(--ink); color: var(--key-ink); border-radius: 12px; font-size: 18px; line-height: 1.3; box-shadow: 0 8px 30px #000a; } .bar .btn { flex: none; background: var(--panel); color: var(--ink); border-bottom-color: var(--line); } .quiet { background: var(--panel); color: var(--ink); font-size: 16px; padding: 9px 16px; pointer-events: none; }
  .over { position: absolute; inset: 0; z-index: 6; display: grid; place-items: center; padding: 14px; background: color-mix(in srgb, var(--panel) 66%, transparent); overflow: auto; }
  .card { width: min(620px, 100%); max-height: 100%; overflow: auto; padding: 22px 28px; background: var(--panel); border: 1.5px solid var(--line); border-radius: 14px; font-size: 18px; line-height: 1.45; } .wide { width: min(980px, 100%); }
  .card h2 { font-size: 32px; margin-bottom: 8px; } .card .ask { font-size: 24px; line-height: 1.25; } .card h3 { font-size: 18px; margin-bottom: 2px; } .card p + p, .card h3:not(:first-child) { margin-top: 10px; } .kick, .dim { color: var(--dim); font-size: 16px; }
  .aim { margin-top: 14px; padding: 12px 16px; background: var(--bg); border-left: 5px solid var(--zone); border-radius: 6px; }
  .options { display: grid; gap: 8px; margin: 14px 0 10px; } .options button { min-height: 50px; padding: 9px 16px; text-align: left; border: 1.5px solid var(--line); border-radius: var(--radius); font-weight: 600; background: var(--card); } .options button:hover { border-color: var(--dim); } .options [aria-pressed="true"] { background: var(--ink); color: var(--key-ink); border-color: var(--ink); }
  .acts { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; position: sticky; bottom: -22px; margin: 8px 0 -22px; padding: 10px 0 20px; background: var(--panel); }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 6px 32px; font-size: 16.5px; } .cols .goals { flex-direction: column; margin-bottom: 8px; gap: 0; } .cols .goals :global(button) { min-height: 34px; } details { margin-top: 10px; } summary { min-height: 34px; font: 700 17px/2 var(--title); cursor: pointer; }
</style>

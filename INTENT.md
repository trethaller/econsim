# What this project is for

For anyone taking over. It says what the game is trying to do, what the owner has decided, what Claude chose along the way, and what is still weak. Written on 31 December 2026.

## The idea

You can read about inflation, interest rates and bonds many times without it sinking in. The owner compares it to learning about gravity when you have always lived in space: definitions don't help much, but playing with falling things does. An economy behaves more like a physics system than a list of facts, with quantities that push each other, **with delays and feedback**. The game lets you play with that system until it feels natural.

- **For:** curious people who are comfortable with science but have no background in economics. The owner also wants to play it with children.
- **Length:** somewhere between 20 minutes and 3 hours. The 17 levels were estimated at 2 to 2.5 hours.
- **Good enough means:** good enough to teach from. It isn't a forecasting tool or an industry-grade simulator.

## What the owner has decided

**Learning**
- Accuracy matters more than fun, but make it fun where you can.
- Start with two or three quantities, then add one at a time. A later level may return to a case with a richer view.
- Give the player a situation, a problem and some levers. Sliders without a challenge stay abstract.
- Pressing play and touching nothing never wins a level. A game test checks this.
- Mix small invented exercises with real cases from history.
- Teach what most economists agree on. Where they are split, show both explanations. Avoid fringe theories.
- Hide nothing. A player who wants to know more can always dig deeper.

**The model**
- Keep it simple and capture something real. No special thresholds or tweaks to hit a historical number. The process has to be understandable, but the figures don't have to match.
- Prefer one model with parts that can be switched off over a model per level.

**The board**
- It should feel like a strategy game: systems interacting on a board, with a HUD. Not a slideshow, and not a school manual.
- Each quantity gets the control or gauge that suits it, with a fixed range, as on a synthesizer.
- Timelines and replay are essential. Clicking a quantity shows its history.
- Moving dots only stand for things you could count, such as money.
- A quantity always has the same name and icon, everywhere.
- Each link has one fixed sentence saying why it exists.
- Landscape, for a computer or a tablet. Phones aren't a target.

**Words**
- Simple English and French: not dumbed down, not convoluted. More languages may follow.
- Concepts are marked in the text, with a tooltip and a Wikipedia link, and are introduced gradually.
- Financial jargon is welcome if it is labelled as jargon.
- Cut words that add nothing. If the picture already says it, remove the label.
- Every card needs an explanation the player can open.
- A goal must make sense on the screen where it appears. Level 1 once asked players to keep unemployment *above* 4.5%, a limit whose reason they couldn't see. It was removed.

`design/HANDOVER.md` has the detailed design decisions, and the ideas that were tried and rejected.

## What Claude chose

The owner can change any of these. Some they have seen without objecting, but none is a requirement.

- Which concepts and cases to include, and their order. The owner asked Claude to propose these.
- The equations and their numbers. See `engine/MODEL.md`.
- The tools: Svelte, Vite and TypeScript, built into one HTML file with no server.
- The plain dark look. The owner found the four looks they saw "ok" and hasn't picked one.
- Asking the player to predict before showing where things are heading.
- The second goal in 2008, inflation below 4%. Without it, holding rates at 0% forever would win.
- Where leaving things alone is right, there are two ways to respect the owner's rule above. If someone could really have made the mistake, start with it (the bad harvest: the rate was raised in a panic). If no choice is clearly a mistake, make it a round to watch (the first town in Falling prices, where 2% and 0% can both be defended). Never add a limit only to have something to lose.
- From level 3, the results put every run side by side: highest unemployment, final inflation, production in total and public debt. They are shown, not scored. Scoring production alone would reward runaway inflation, and economists don't agree on a level where public debt becomes dangerous.
- A game test lists the rounds where all the help in the first month wins, with the reason for each. A new one is a prompt to look again, not a reason to add a limit. In Borrowed houses, spending all along wins with less unemployment and more public debt than waiting for the slump, and the results show both.
- The 2021 surge compares the same rise held for one year and for two. An earlier version compared an early long rise with a late short one, and wrongly credited the date.
- Leaving the rate at 0% wins level 1. Level 2 shows what that costs.

## How the parts fit

    engine    the rules of the economy: numbers in, numbers out, no interface
      ↑
    levels    starting points, shocks, levers, goals and texts, as data
      ↑
    game      the board, the timeline, tooltips and progress
      ↑
    lexicon   names, explanations and link sentences, shared by the game and the levels

- **A level never changes a rule.** It sets starting points, settings and events, and switches parts of the model on or off.
- `levels/play.ts` is what the game loads. `levels/levels.ts` came first and stays as a separate test of what the levels teach.
- **All text exists in English and French.** The checks fail if one is missing.
- Progress is saved in the player's browser. Nothing is sent anywhere.

**To change something**

| You want to | Start with |
| --- | --- |
| Change a goal, lever or event | `levels/play.ts`, then `node check.ts --all` in `levels/` |
| Reword a level | `levels/text/en.json` and `fr.json` |
| Explain a concept better | `lexicon/README.md` |
| Change how the economy works | "Rules for changing the model" in `engine/MODEL.md` |
| Change the screen | `game/src/board/` and `game/src/ui/` |
| Add a language | Texts in `lexicon/`, `levels/text/` and `game/src/i18n/`. The game and its checks currently expect exactly two |

A push to `main` runs every check, then puts the game online if they pass.

## What is known to be weak

**The economics**
- Slumps are milder than in history. Unemployment peaks near 12% in the 1929 case, against 25% in reality.
- Prices don't fall enough in the 1929 and Japan levels. `node levels.ts` prints FAIL for these known gaps.
- Rescues and spending add to public debt, which the results show, but heavy debt has no consequence and guarantees never tempt banks into new risks.
- An untreated bank panic lasts about 12 years, which is far too long.
- The rules were reviewed twice by Claude acting as an economist, using published sources. No human economist has checked them.

**The game**
- Playtesting was mostly simulated. The owner has started playing and is sending feedback, but few real people have tried it.
- It was tested with touch at tablet sizes, never on a real tablet.
- Levels 6, 11, 15 and 16 are the hardest, with busy boards or tricky timing.
- In level 2, raising the rate straight away stops the boom before you see it.
- In level 16, every tool in the first month plus a 0% rate wins. That is left on purpose: most economists think help came far too late in the 1930s.

## Ideas not built

- **A chapter on taxes:** negative income tax, and how Georgism differs from an ordinary land tax. The owner is interested. It needs a second, smaller model with households, work and land.
- **Preventing 2008:** a level starting around 2002, with a limit on lending. `engine/MODEL.md` has a first test of that lever.
- **One institution at a time:** a harder mode where you are only the central bank, for example, and the others act by themselves.
- **Fresh-eyes reviews:** the owner suggested having someone without any context check, from time to time, that the information is understandable.
- **Older history and other schools of thought**, such as Marxism. Events before the 1800s would need a different model.

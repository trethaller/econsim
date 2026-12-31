# Board design: handover to the build

> Written before the game was built, and kept for the reasons behind the design. Where it differs from `../game`, the game is right. For the current state, read `../INTENT.md`.

The project's owner wants a browser game that builds intuition for economics: how quantities move and push each other, and above all **delays and feedback**. Landscape, for PC and tablet. In their words: "a more gamey UI, like a 4X/strategy game… with a HUD, and the board could actually be the systems interacting".

The pictures are in `pictures/`. Open its `index.html` through any local web server.

Marks below: **[Owner]** the owner asked for it or approved it. **[Mine]** the designer's proposal, which the owner saw and didn't object to. **[Not seen]** the owner hadn't seen it when this was written.

## Screen, 1440 x 810 design size

| Area | Holds |
| --- | --- |
| Top bar, 58 high | Level name, goal, date, pause / play / fast, EN and FR |
| Board | Components and links, a small key |
| Right panel, 264 wide | The selected component |
| Bottom, 188 high | History of the selected component, time marker |

## Colour: one rule [Owner questioned the old rule; this replaced it]

**Orange is up, blue is down. Neither is good or bad.**
- On a link: which way it pushes the thing at its far end.
- On a component or chart: above or below normal.
- So the colour flips along a chain when the relationship is inverted: low spending (blue) pushes the jobless up (orange).
- Good or bad belongs only to the goal.

## Components: each quantity gets the affordance that suits it [Owner]

| Kind | Used for | Notes |
| --- | --- | --- |
| Knob | Interest rate, public spending | The player turns it. Fixed range that never changes between levels, normal at the top |
| Switch | New capital, guarantee | On or off |
| Needle | Spending, loan cost, inflation, main employer | Read only, fixed range |
| Tank | House prices, household debt, bank capital, savers | A dashed line marks normal |
| Pie | Jobless | Whole pie is everyone who wants work. Grey is the normal slice, colour is what is above or missing |

- Ranges: interest rate and loan cost 0 to 20 with 4 at the top, inflation -2 to 14 with 2 at the top, spending -10 to 10, public spending and main employer -5 to 5. The rate and inflation scales are stretched near normal: `at()` in `pictures/draw.js`.
- A small pointer on the rim shows **where the value is heading**. The gap is the effect still on its way. It is the main way to show a delay. [Mine]
- Beside each: icon, name, value, and a small chart of its recent past. [Owner liked having the present and the past together]
- Inflation has a price counter under it: inflation is the speed, prices are the distance.

## Links: not all the same [Owner asked]

| Link | Meaning | Where |
| --- | --- | --- |
| Rod | Acts at once | Anything to loan cost, jobless to inflation |
| Pipe with chevrons | A push that builds up slowly. Bigger, closer chevrons push harder | Most links |
| Pipe with coins | Real money. **One coin is 1% of a year's income, a full pipe holds a year** | Employer, public spending, new capital, new borrowing |
| Small speedometer on a pipe | Only the *change* counts (a derivative) | Debt to spending, house prices to themselves |

- Dots only ever mean something countable that moves. [Owner: "dots might only make sense for movement… unless they represent actual units"]
- Dashed coins are money that would normally be spent but isn't.
- Pills such as "Panic" and "Credit squeeze" name feedback loops and light up when the loop runs hard.

## Right panel [Owner approved: "Yes these look good"]

1. Icon, name, question mark (tooltip).
2. Now, Normal (with tooltip), Heading for, Reacts: Slow, Medium, Fast or Instant.
   - Things the player controls show "Decided by" with the real institution, set per level and country, then "In this game: you decide".
3. **Affected by**: one label per cause, with one to three triangles for direction and strength now. Under each, **one fixed sentence saying why the link exists. It never changes.**
4. **Affects**: labels and triangles only.
5. **Jargon**, tagged as such: "hike", "cut", "stimulus", "bailout".

A component is always named with **the same icon and label**, on the board, in the panel, in the history and in running text, and clicking it anywhere selects it. Text comes from `../lexicon` in English and French: use `label` when an entry has one, otherwise `name`. Text specific to a level lives with the level.

## History and time [Owner: "timelines I think this is crucial, also to be able to replay"]

- Click any component: its history fills the bottom, with up to three of its main causes below it **on the same time axis**. Seeing the cause step and the effect creep is how delays read.
- Solid is the past, faded and dotted is "if you change nothing". Events and the player's own actions are marked with vertical lines.
- The goal is a dashed line on the metric it concerns.
- The faded future must not reveal events the player doesn't know about yet. [Not seen]
- Replay: drag the time marker back, and the **whole board** shows that moment. Play runs it again. [Mine, described to the owner, never drawn]
- Changing a lever in the past should start a new attempt from there, keeping the old line as a ghost to compare. [Not seen]

## Level 1, "The slow tap": how I expect it to go [Not seen, never drawn]

Four components: main employer, interest rate, spending, jobless. Data: `"01 slow tap"` in `../levels/levels.ts`. Goal: jobless peak under 5.9%.

1. **Calm.** Everything at normal, pipes empty. Only the rate knob invites a touch. One line of brief.
2. **Shock, month 3.** The employer's needle drops, four dashed coins enter the pipe. Spending's pointer jumps to its new target at once, while the needle only starts to fall. Jobless hasn't moved.
3. **The player turns the knob.** Chevrons start, spending's pointer jumps back, spending itself creeps. This is the lesson: the pointer moves now, the value later.
4. **The wait.** Jobless keeps rising for a while after the cut. Let the player feel it and be tempted to overdo it.
5. **The employer returns, year 3.** The rate is now too low, and has to come back up ahead of time.
6. **End and replay.** Three jobless lines: did nothing, you, and the previous attempt. The marker can be dragged with cause and effect lined up. Then one sentence: act on where it's heading, not on where it is.

Peaks I measured in the engine: rate left at 4%, 6.8%. To 0% at month 6, 5.3%. At month 9, 5.5%. At month 12, 5.7%. At month 23, 6.4%. A cut at month 3 keeps it from rising at all, and just 2% from month 3 peaks at 5.88%.
**Going to 0% and never raising it again also meets this goal** (jobless ends at 3.4%, with inflation switched off in this level). The level needs a reason to come back to normal. (Settled since: leaving it at 0% may win here, and level 2 shows what that costs.)

## Rejected, please don't bring back

- The first three designs: A "off-putting, PPT look", B "very abstract", C "a school manual, not very fun".
- Territories and hex maps: "pushing the game board metaphor too much".
- Dots filling a circle to show an amount.
- A turning wheel for spending, which looked like a flower. It is a needle now.
- Orange or blue meaning good or bad, or "heats or cools the economy".
- "Pushed by" and "Moved by: you". Use "Affected by", "Affects", "Decided by".
- Repeating durations such as "over about 2 years" on each link.
- A long name for loan cost.

## Open

- **Background:** plain for now. The owner wants to focus on the usable interface.
- **Look:** Atlas, Synth, Tabletop or Brass. The owner finds them "ok", and is "not too sure yet". Keep colours, fonts, plate, rim and ground swappable: `LOOKS`, `plate()`, `rim()` and `ground()` in `pictures/draw.js`. Build with Atlas until then.
- **2008 goal:** jobless peak under 6.7%, and inflation below 4%. The second condition is provisional: the owner was asked and hasn't answered.
- **Guarantee:** draw emergency cash and the savings guarantee as two switches. The pictures show one.
- **2008 length:** run to at least 2016, so an early rate cut shows its cost.

## Files

- `pictures/`: source of the pictures. Open `index.html` through any local web server. `draw.js` draws on a canvas, with sizes and positions worked out by eye. Treat it as a reference for shapes and rules, not as the game's code. It has leftovers from dropped concepts, and it can't be read by a screen reader.
- `pictures/data.js`: values recorded from the engine at one moment.
- `from-engine/levels.js`, `snap.mjs`: how each component and link was read from the engine, with French drafts. They store "warms or cools the economy", the old rule. `plain()` in `draw.js` turns that into up or down. `snap.mjs` needs a plain JavaScript copy of the engine beside it as `engine.js`.
- `pictures/icons.js`: 13 icons from https://game-icons.net by Lorc, Delapouite and contributors, licence CC BY 3.0. **The game must show this credit.** Names there: lever, house, crossed-chains, greek-temple, piggy-bank, receive-money, shopping-bag, gear-hammer, air-balloon, capitol, syringe, umbrella, factory. More are in the npm package `@iconify-json/game-icons`.

## Minimums to keep

Text at least 13 px at design size, touch targets at least 40 px on a tablet (the picture's question marks are smaller), no meaning by colour alone (triangles and arrowheads carry direction), and a still version when the device asks for reduced motion.

# Draft levels

`levels.ts` holds the draft levels as data for the engine in `../engine`, with sample strategies and checks of what each level claims to teach.
Levels change starting points, settings, events and which parts are on. They never change a rule or shared number.

    node levels.ts            # results
    node levels.ts -v         # what each strategy led to
    node levels.ts --shake    # do the lessons hold when shared numbers move by up to 20%?

FAIL lines are known gaps, not broken code.
The design is in https://claude.ai/artifact/2nFxnu3J4Yo1ducxxYBXi8

## What the game loads

- `play.ts` the data: rounds, levers, goals, news and comparison runs.
- `text/en.json`, `text/fr.json` the words, by the ids in `play.ts`. They use the lexicon's `[[concept]]` links.
- `check.ts` run `node check.ts --all` after any change. It tests that each goal can be met, that tempting mistakes miss it, that the claims in the text are true in the engine, and that both languages are complete.

`levels.ts` came first and stays as the test of the lessons themselves, with `--shake`. The game doesn't load it.
Keep a level's `situation` to 3 short sentences. Everything else belongs in `why`, `real` and `leftOut`, which are shown at the end.
A round may have a `hint` with the number that works. It is meant for the second miss, because the first should make the player think.

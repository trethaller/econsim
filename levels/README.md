# Draft levels

`levels.ts` holds the draft levels as data for the engine in `../engine`, with sample strategies and checks of what each level claims to teach.
Levels change starting points, settings, events and which parts are on. They never change a rule or shared number.

    node levels.ts            # results
    node levels.ts -v         # what each strategy led to
    node levels.ts --shake    # do the lessons hold when shared numbers move by up to 20%?

FAIL lines are known gaps, not broken code.
The design is in https://claude.ai/artifact/2nFxnu3J4Yo1ducxxYBXi8

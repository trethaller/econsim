# The economy model

One small model for every level. A level changes the starting point, the settings and what happens, never the rules.
It aims for the right shape and order of events, not exact historical figures.

## Run it

Needs Node 22.18 or newer. Nothing to install.

    npm test                              # every dynamic and every real case
    node src/cli.ts crisis2008            # print a case as a table (or pass a level .json file)
    node test/robustness.ts               # do the stories survive numbers that are off by up to 20%?

## The rules

**Core, always on**

1. **Spending.** When borrowing costs more than expected inflation, people spend less, about a year later.
2. **Jobs.** Spending below what the economy can produce costs jobs, about six months later.
3. **Inflation.** Inflation is what people expect, plus pressure from too much spending, plus cost shocks. In a slump the pressure is weaker near zero, because wages are rarely cut.
4. **Expectations.** People expect the target as far as they trust it, and recent inflation for the rest.

**Parts a level can switch on**

| Part | Rule | Needs |
| --- | --- | --- |
| `trust` | Trust in the target fades while it is missed and returns when it is met, over about four years. Off: trust stays where the level starts it. | |
| `debt` | House prices follow borrowing costs, and buyers chase recent rises. Households move toward the debt their homes support, and spend half of what they borrow. | |
| `banks` | Debt no longer covered by homes goes bad and eats the banks' cushion. The thinner the cushion, the dearer all borrowing. Losses people can see coming already count. | `debt` |
| `panic` | Depositors flee weak banks, and each one who leaves scares others. | `banks` |

**How the panic works.** It is the maths of an epidemic. Fear spreads faster when banks look weaker and fades by itself in about four months.
A run starts when it spreads faster than it fades. That tipping point is not written anywhere in the code: with no guarantee it comes out at a cushion a quarter below healthy.
A guarantee works like a vaccine, by cutting how many people the fear can reach. A run makes borrowing dearer and forces banks to sell assets cheaply, which weakens them further.

## The equations

`x' = ...` means "changes per year". Numbers live in `SHARED` in `src/model.ts`, each with a comment.

    spending target = - (real rate - neutral rate) - reliance * (strain cost + panic cost)
                      + half of new borrowing + government + demand shock - half of supply shock
    output'         = target - output
    unemployment'   = 2 * (normal - output / 2 - unemployment)
    inflation       = expected + 0.4 * output (weaker in a slump near zero) + supply shock
    expected'       = trust * target + (1 - trust) * inflation - expected
    trust'          = (1 / (1 + miss^2) - trust) / 4
    house price'    = (what buyers will pay - house price) / 2
    borrowing       = (normal debt * house price - debt) / 2
    weakness        = 1 - (cushion - losses in sight) / healthy cushion, kept between 0 and 1
    fear'           = 12 * weakness * (1 - backstop) * (0.01 + fear) * (1 - fear) - 3 * fear

## Writing a level

A level is plain data (`Level` in `src/level.ts`), so it can be a `.json` file.

    {
      "name": "Too much of a good thing", "startYear": 0, "years": 8,
      "parts": { "trust": true },
      "settings": { "inflationTarget": 2 },
      "start": { "trust": 0.5 },
      "events": [{ "from": 1, "to": 4, "demand": 3, "note": "spending boom" }],
      "policy": [{ "from": 0, "rate": 4 }]
    }

- **Settings** describe the economy: `neutralRate`, `inflationTarget`, `normalUnemployment`, `normalDebt`, `honesty` (how fast banks admit losses), `backstop` (share of deposits guaranteed).
- **Shocks:** `demand`, `supply`, `optimism` (house buyers), `scare` (depositors).
- **Levers:** `spending`, `rescue`, `guarantee`, and the interest rate.
- **Policy:** a number holds the rate there. A rule such as `{ "onInflation": 0.8 }` lets the central bank steer itself. Below 1, it is too timid to stop inflation when trust is gone.
- **Playing:** `new Simulation(level)`, set `playerRate` and `playerLevers`, call `advance(years)`, read `point()`. `spendingFrom` and `inflationFrom` say why those numbers are where they are.
- Misspelled names are refused with an error.

## Rules for changing the model

- No rule or number for a single case. If a case only works with one, the case is a known gap.
- Every rule must be explainable in a sentence or two.
- A level that needs something new gets a part that is off by default.

## Known gaps

The tests list these as `todo`, so they stay visible.

- **Slumps are too mild.** Unemployment peaks near 7% for 1979 and 6.4% for 2008 (really just under 11% and 10%), and at 12% for 1929 (really 25%).
- **2008 has no visible panic.** The rescue arrives before fear takes off. Without any rescue, a panic comes years later than it would have.
- **Prices don't fall enough.** Japan has low inflation but no lasting fall in prices, and 1929 sees prices fall by about 2% a year at worst. Rule 3 is why, and removing the weak-pressure part made prices collapse without end in earlier tests.
- **Japan recovers too early,** around 2000, with unemployment peaking in 1993 instead of 2002.
- **Hiding bank losses looks too good.** The model lacks the usual cost, that propping up failing firms holds back healthy ones.
- **Numbers were chosen by hand** while looking at 1979, 2008 and Japan. The panic numbers were set once, before running any case. 1929 has not been used to choose any number. An economist should review them all.

## Not in the model

Trade and exchange rates, gold or silver money, long-run growth, population, how income splits between workers and owners, bond prices. Public debt is counted, but nothing reacts to it.
Pre-1900 cases that turn on any of these need a new part or a different model.

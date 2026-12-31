# The economy model

One small model for every level. A level changes the starting point, the settings and what happens, never the rules.
It aims for the right shape and order of events, not exact historical figures.

## Run it

Needs Node 22.18 or newer. Nothing to install.

    npm test                              # every dynamic and every real case
    node src/cli.ts crisis2008            # print a case as a table (or pass a level .json file)
    node test/robustness.ts               # do the stories survive numbers that are off by up to 20%?

## The rules

**Core.** Rules 3 and 4 can be switched off with `"inflation": false`, which freezes inflation at the target.

1. **Spending.** When borrowing costs more than expected inflation, people spend less, about a year later.
2. **Jobs.** Spending below what the economy can produce costs jobs, about six months later. Above it there are limits: output can't run much more than 10% over normal, and the last jobless are the hardest to hire.
3. **Inflation.** Inflation is what people expect, plus pressure from the job market, plus cost shocks. Few people out of work pushes prices up, so prices react after jobs do. In a slump the pressure is weaker near zero, because wages are rarely cut.
4. **Expectations.** People expect the target as far as they trust it, and recent inflation for the rest.

**Parts a level can switch on**

| Part | Rule | Needs |
| --- | --- | --- |
| `trust` | Trust in the target fades while it is missed and returns when it is met, over about four years. Off: trust stays where the level starts it. | |
| `debt` | House prices follow borrowing costs, and buyers chase recent rises. Households move toward the debt their homes support, and spend half of what they borrow. When inflation is below target, debts get heavier compared with incomes. | |
| `banks` | Debt no longer covered by homes goes bad and eats the banks' cushion. The thinner the cushion, the dearer all borrowing. Losses people can see coming already count. Bad loans that banks keep hidden tie up money healthy firms could use, so the economy grows more slowly. | `debt` |
| `panic` | People pull their money out when banks look doomed, and each one who leaves scares others. | `banks` |

**How the panic works.** It is the maths of an epidemic. Fear spreads faster the more danger people see, and fades in about four months when they see none.
A bank can look doomed for two separate reasons:

- **It has lost money.** Its cushion is thin. Only refilling it (`rescue`) fixes this.
- **It is out of cash.** More people want their money than it can pay out today, even if every loan is good. Lending it cash (`emergencyCash`) fixes this, and still helps when it comes late.

So a big enough scare can break a healthy bank, and a rumour can break a weak one. Lending to a bank that has lost its money only buys time. Emergency cash is a loan, and the engine never forces its repayment. Cash that never ends stops any run in the end, but broke banks stay weak meanwhile, and jobs suffer for years.
A `guarantee` works on people instead of banks: they stop caring whether the bank is sound.
No threshold is written in the code. With no guarantee, tipping points come out at about a fifth of the cushion gone, or about 30% of people already leaving a healthy bank that keeps 10% in cash.
A bank with no cash stops lending and sells assets cheaply, which eats its cushion. It also keeps repaid loans as cash, so an untreated panic burns itself out, but only after a decade or so. By then a bank that was only short of cash has often lost its money too, so late help needs both.

## The equations

`x' = ...` means "changes per year". Numbers live in `SHARED` in `src/model.ts`, each with a comment.

    spending target = - (real rate - neutral rate) - reliance * (strain cost + cash shortage cost)
                      + half of new borrowing + government - half of taxes + demand shock - half of supply shock
    output'         = target - output (target flattens off toward +10)
    unemployment'   = 2 * (normal - output / 2 - unemployment) (flattens off toward 0 when output is high)
    jobs gap        = 2 * (normal unemployment - unemployment)
    inflation       = expected + 0.4 * jobs gap (weaker in a slump near zero) + supply shock
    expected'       = trust * target + (1 - trust) * inflation - expected
    trust'          = (1 / (1 + miss^2) - trust) / 4
    house price'    = (what buyers will pay - house price) / 2
    borrowing       = (normal debt * house price - debt) / 2
    uncovered       = debt above normal debt * house price
    debt'           = borrowing - bad loans - debt * (inflation - target)
    bad loans       = 0.12 * uncovered (part: banks)
    hidden losses'  = bad loans - honesty * hidden losses
    cushion'        = 0.5 * (healthy cushion - cushion), only while it is too thin
                      - honesty * hidden losses - 0.02 * cash shortage * debt + rescue
    weakness        = 1 - (cushion - losses in sight) / healthy cushion, kept between 0 and 1
    cash shortage   = share of all deposits people want back and can't get = fear - cash share - hoard - emergency cash
    hoard'          = 0.1 * cash shortage - 0.5 * (1 - fear) * hoard
    danger          = (1 - (1 - weakness) * (1 - cash shortage)) * (1 - backstop)
    fear'           = 12 * danger * (0.01 + fear) * (1 - fear) - 3 * (1 - danger) * fear
    capacity growth = 2 - 0.1 * hidden bad loans

    deficit         = spending - taxes + rescue - 0.35 * output + interest on public debt

**Readouts** that nothing reacts to: `gdp`, `gdpGrowth`, `capacityGrowth`, `deficit`, `publicDebt`, `bondYield` and `bondPrice`.
The 10-year yield is the average short rate savers expect, drifting from today's back to normal over about three years. The price is for a bond issued at 100 when the level starts.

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

- **Settings** describe the economy: `neutralRate`, `inflationTarget`, `normalUnemployment`, `normalDebt`, `honesty` (how fast banks admit losses), `backstop` (share of deposits guaranteed), `cashShare` (share of deposits banks can pay on demand).
- **Shocks:** `demand`, `supply`, `optimism` (house buyers), `scare` (depositors).
- **Levers:** `spending`, `taxes` (a rise, or a cut if negative), `rescue`, `emergencyCash`, `guarantee`, and the interest rate.
- **Policy:** a number holds the rate there, and several entries make a schedule. A rule such as `{ "onInflation": 0.8 }` lets the central bank steer itself. Below 1, it is too timid to stop inflation when trust is gone.
- **Playing:** `new Simulation(level)`, set `playerRate` and `playerLevers`, call `advance(years)`, read `point()`. `spendingFrom` and `inflationFrom` say why those numbers are where they are.
- Misspelled names are refused with an error.

**Falling prices and debt.** Loans don't shrink when prices and wages do. That is the `debt * (inflation - target)` term: inflation 2 points below target adds 2% to the weight of debts each year. Households then spend less to pay them back, and more loans go bad. Economists call this debt deflation. Here it mostly slows recoveries: without it, unemployment in the Borrowed houses level ends at 7.1% instead of 8.8%, and the 1929 peak barely moves, because prices hardly fall there. Economists disagree on its size, since lenders gain what borrowers lose. It counts from the target and not from zero, because loans are made expecting the target.

**Banks keep extra money.** A cushion refilled above its healthy level stays there. Real banks pay some of it out, as in 2007. An earlier version paid out about 40% of it a year, which made early help look like a mistake, against what most economists advise.

**Slumps and the budget.** In a slump tax income falls by itself, which cushions the slump and widens the `deficit`. That cushioning is already inside the engine's normal strength of slumps and recoveries, so there is no separate rule for it. `taxes` is only for changes a government chooses. That people cut spending by half of a tax change is a middle value for an average household over the short run. Real estimates of what tax changes do to GDP differ widely.

## Rules for changing the model

- No rule or number for a single case. If a case only works with one, the case is a known gap.
- Every rule must be explainable in a sentence or two.
- A level that needs something new gets a part that is off by default.

## Why 2008 has a sharp divide

With no rescue, stimulus or guarantee, holding the rate at 0% from January 2007 keeps unemployment under 5% through 2013. The same cut three months later ends at 9.4%. This is how the panic rule works, not a flaw:

- **A panic has a tipping point.** Fear either fades or feeds itself, so two banks in nearly the same state can end far apart. With the panic part off, the cliff disappears: cutting later costs a little more each time, from 4.9% to 6.9%.
- **The date is not a lesson.** It depends on how hard Lehman's failure frightens people, which the level sets by hand. A bigger scare catches January too, and a scare a quarter as large spares July. Never teach "January 2007 was the deadline".
- **Any help for banks removes most of the cliff.** With a guarantee from autumn 2008, a cut in July 2007 peaks at 5.4% instead of 9.5%.
- **The early cut mostly buys time.** The debt is still there. Hand the rate back to the standard rule in 2009 and unemployment still reaches 9.8%, in 2014 instead of 2013. In 2010, it reaches 9.0% in 2016. Keep zero for good and there is no slump, but a new housing bubble and inflation near 8% by 2020. Raising the rate very slowly from 2010, by half a point a year, does escape (5.7%), because inflation and time shrink the debt. That needs hindsight nobody had in 2007.
- **The rate isn't too powerful.** One point more for two years lowers house prices by 9% and output by 2% here. [Seventeen countries since 1870](https://www.frbsf.org/research-and-insights/publications/economic-letter/2015/08/measuring-monetary-policy-effect-on-house-prices-speech/) show over 6% and nearly 2%, with a stronger house effect since 1945.

A level that stops before about 2016, or doesn't show inflation and house prices, will make the early cut look like a free win.

## Known gaps

The tests list these as `todo`, so they stay visible.

- **Slumps are too mild.** Unemployment peaks at 7.4% for 1979 and 6.7% for 2008 (really just under 11% and 10%), and near 12% for 1929 (really 25%). The slump of 1975 reaches about 6% (really 9%).
- **2008 needs a push.** The autumn 2008 panic starts because the level says Lehman Brothers failed, as 1866 does with Overend Gurney. Without that event, the rescue arrives before fear takes off. The scare is equally strong however healthy the banks are, so its size decides exactly when a rate cut comes too late.
- **Heavy public debt and guarantees have no consequence.** Spending and rescues do add to public debt, and in a deep slump the debt often ends lower with help than without, because jobs and taxes come back. That result depends on the strength of spending here, which is debated. Really, heavy debt can raise borrowing costs, though how much is debated, and guarantees can encourage banks to take risks. Levels that use them should say so.
- **High rates leave no lasting mark.** They cost production while they last, but never slow the growth of capacity. [A study of 17 countries](https://www.frbsf.org/research-and-insights/publications/economic-letter/2023/09/does-monetary-policy-have-long-run-effects/) finds that they do, through less investment. The usual view is that the effect fades, so level 3 says it is debated.
- **How fast a panic burns out is a guess.** The model takes about 12 years, far too long. A faster setting would let a bank out of cash recover from a refilled cushion alone, which would blur the difference between the two problems. The wider economy recovered from the panic of 1907 in little over a year.
- **Prices don't fall enough.** Japan has low inflation but no lasting fall in prices, and 1929 sees prices fall by about 2% a year at worst. Rule 3 is why, and removing the weak-pressure part made prices collapse without end in earlier tests.
- **Japan recovers too early,** around 2000, with unemployment peaking in 1993 instead of 2002.
- **The cost of hiding bad loans is a guess.** That it slows growth is well documented for Japan, but I found no simple figure for how much. The lesson held when I halved and doubled it. Admitting losses without refilling the banks still gives a very deep slump.
- **Numbers were chosen by hand** while looking at 1979, 2008 and Japan. The panic numbers were set once, before running any case. The rule around them was then reshaped so that a lack of cash and a loss of money are separate. 1929 has not been used to choose any number. An economist should review them all.

## Tried and not kept

- **Let wages fall in very deep slumps**, to get the price falls of 1929. Prices then collapsed without end, reaching -58% a year. Japan didn't change.
- **Let spending follow the rate people expect to last**, so a rate spike of a few months hurts less. As a six-month delay on rates, it broke two engine tests and two level lessons, and the 1979 story survived shaken numbers only 49% of the time, down from 87%. Short spikes, as in 1866, may therefore cost too many jobs.

## Not in the model

Trade and exchange rates, gold or silver money (which mattered in 1866 and the 1930s), what drives long-run growth, population, how income splits between workers and owners.
A limit on lending is not in the model either, but it would be one general lever: cut the loan a home can support by a share. Tried on a copy, a lasting 10% cut from 2002 lowered the unhelped 2008 peak from 9.9% to 6.3%. House prices would not cool, because in this model they don't depend on how much people can borrow.

Pre-1900 cases that turn on any of these need a new part or a different model.

// What each board shows: its circles, arrows, levers and timeline rows. All numbers come from the engine.
// Every amount is a deviation from normal: positive warms the economy up, negative cools it down.
import { cases, without } from "./engine.js";
export const T = (en, fr) => ({ en, fr });
const pos = (x) => Math.max(0, x), pct = (x, d = 1) => x.toFixed(d) + "%", sgn = (x) => (x > 0.05 ? "+" : x < -0.05 ? "\u2212" : "") + Math.abs(x).toFixed(1) + "%";
const split = (x) => (x > 0 ? [x, 0] : [0, -x]);

// Circles shared by several boards. dev: amount now. aim: where it is heading. max: a full ring.
const rate = { name: T("Interest rate", "Taux d’intérêt"), lex: "interest-rate", max: 5, val: (p) => pct(p.rate), dev: (p, c) => split(c.normalRate - p.rate) };
const spend = { name: T("Spending", "Dépenses"), max: 6, follow: 1, val: (p) => sgn(p.output), sub: T("vs normal", "vs normale"), dev: (p) => [p.hs, p.cs], aim: (p) => p.outputTarget,
  text: T("Everything people, companies and the government buy, compared with a normal year. Spending creates jobs.", "Tout ce que les gens, les entreprises et l’État achètent, par rapport à une année normale. Les dépenses créent des emplois.") };
const jobs = { name: T("Jobs", "Emplois"), lex: "unemployment", max: 6, follow: 2, val: (p) => pct(p.unemployment), sub: T("jobless", "de chômage"), dev: (p) => [p.hj, p.cj], aim: (p) => p.output };
const infl = { name: T("Inflation", "Inflation"), lex: "inflation", max: 4, follow: 2, val: (p) => pct(p.inflation), dev: (p) => split(p.inflation - 2) };
const expect = { name: T("Expectations", "Anticipations"), lex: "expectations", max: 4, follow: 1, val: (p) => pct(p.expectedInflation), dev: (p) => split(p.expectedInflation - 2), aim: (p) => (1 - p.trust) * (p.inflation - 2) };

const jobsRow = (goal) => ({ name: T("Jobless", "Chômage"), of: (p) => p.unemployment, normal: 5, up: -1, span: 5, val: (p) => pct(p.unemployment), goal });
const spendRow = { name: T("Spending", "Dépenses"), of: (p) => p.output, normal: 0, up: 1, span: 6, val: (p) => sgn(p.output) };
const inflRow = { name: T("Inflation", "Inflation"), of: (p) => p.inflation, normal: 2, up: 1, span: 7, val: (p) => pct(p.inflation) };
const spendJobs = { from: "spend", to: "jobs", bend: 0.12, flow: (p) => [p.hs, p.cs], text: T("Companies sell less, then cut jobs. Or they sell more, then hire. It takes them about six months to be sure.", "Les entreprises vendent moins, puis suppriment des emplois. Ou elles vendent plus, puis embauchent. Il leur faut environ six mois pour en être sûres.") };
const rateSpend = { from: "rate", to: "spend", lex: "interest-rate>gdp-growth", bend: -0.12, flow: (p, c) => split(c.normalRate - p.rate) };

export const LEVELS = [
  { id: "tap", title: T("The slow tap", "Le robinet lent"), start: 0, end: 8, normalRate: 4,
    level: { name: "The slow tap", startYear: 0, years: 8, parts: { inflation: false }, events: [{ from: 0.25, to: 3, demand: -4 }] }, base: 4,
    brief: T("The town’s main employer is about to cut back for three years. You set the interest rate. Keep unemployment under 5.9%.", "Le principal employeur de la ville va réduire son activité pendant trois ans. Vous fixez le taux d’intérêt. Gardez le chômage sous 5,9 %."),
    goal: T("Unemployment under 5.9%", "Chômage sous 5,9 %"),
    result: (h) => { const m = Math.max(...h.map((p) => p.unemployment)); return { ok: m < 5.9, m }; },
    toasts: [[0.25, T("The main employer cuts back", "Le principal employeur réduit son activité")], [3, T("The main employer hires again", "Le principal employeur réembauche")]],
    nodes: { shock: { at: [15, 26], small: 1, name: T("Main employer", "Principal employeur"), max: 5, val: (p) => sgn(p.spendingFrom.demand), dev: (p) => split(p.spendingFrom.demand), text: T("One big company. When it cuts back, a slice of the town’s spending disappears.", "Une grande entreprise. Quand elle réduit son activité, une partie des dépenses de la ville disparaît.") },
      rate: { ...rate, at: [15, 74] }, spend: { ...spend, at: [46, 50] }, jobs: { ...jobs, at: [80, 50], goal: -1.8 } },
    edges: [{ from: "shock", to: "spend", bend: 0.12, flow: (p) => split(p.spendingFrom.demand), text: T("Orders and wages from the main employer stop, so less money goes around.", "Les commandes et les salaires du principal employeur s’arrêtent, donc moins d’argent circule.") }, rateSpend, spendJobs],
    loops: [], levers: ["rate"], rows: [spendRow, jobsRow(5.9)] },

  { id: "hot", title: T("Too hot", "Surchauffe"), start: 0, end: 12, normalRate: 4, base: 4,
    level: { name: "Too hot", startYear: 0, years: 12, parts: { trust: true }, events: [{ from: 0.25, to: 99, demand: 3 }] },
    brief: T("A building boom arrives and stays. Everyone has work, but prices start to climb. Bring inflation back to 2% without pushing unemployment over 6%.", "Un boom de la construction arrive et dure. Tout le monde a du travail, mais les prix commencent à grimper. Ramenez l’inflation à 2 % sans que le chômage dépasse 6 %."),
    goal: T("End with inflation near 2%, unemployment never over 6%", "Finir avec une inflation proche de 2 %, sans dépasser 6 % de chômage"),
    result: (h) => { const m = Math.max(...h.map((p) => p.unemployment)), e = h.at(-1).inflation; return { ok: m < 6 && Math.abs(e - 2) < 0.5, m, e }; },
    toasts: [[0.25, T("A building boom begins", "Un boom de la construction commence")]],
    nodes: { shock: { at: [11, 20], small: 1, name: T("Building boom", "Boom immobilier"), max: 5, val: (p) => sgn(p.spendingFrom.demand), dev: (p) => split(p.spendingFrom.demand), text: T("Builders hire and buy everything they can. It adds 3% to the town’s spending, year after year.", "Les constructeurs embauchent et achètent tout ce qu’ils peuvent. Cela ajoute 3 % aux dépenses de la ville, année après année.") },
      rate: { ...rate, at: [11, 74] }, spend: { ...spend, at: [35, 47] }, jobs: { ...jobs, at: [60, 21] }, infl: { ...infl, at: [87, 47], goal: 0 }, expect: { ...expect, at: [60, 77] } },
    edges: [{ from: "shock", to: "spend", bend: 0.12, flow: (p) => split(p.spendingFrom.demand), text: T("Every new building site means wages and orders.", "Chaque nouveau chantier, ce sont des salaires et des commandes.") }, rateSpend, { ...spendJobs, bend: -0.14 },
      { from: "jobs", to: "infl", lex: "unemployment>inflation", bend: -0.14, flow: (p) => split(p.inflationFrom.overheating) },
      { from: "infl", to: "expect", lex: "inflation>expectations", bend: -0.22, flow: (p) => split((1 - p.trust) * (p.inflation - 2)) },
      { from: "expect", to: "infl", lex: "expectations>inflation", bend: -0.22, flow: (p) => split(p.expectedInflation - 2) },
      { from: "expect", to: "spend", lex: "expectations>real-interest-rate", bend: -0.14, flow: (p) => split(p.expectedInflation - 2) }],
    loops: [{ at: [75, 63], name: T("Price spiral", "Spirale des prix"), heat: (p) => Math.abs(p.expectedInflation - 2) / 2, text: T("A loop that feeds itself. Prices rise, so people expect them to rise, so they ask for more, so prices rise. The central bank’s good name slows it down, until it is lost.", "Une boucle qui se nourrit d’elle-même. Les prix montent, donc les gens s’attendent à ce qu’ils montent, donc ils demandent plus, donc les prix montent. La confiance dans la banque centrale la freine, tant qu’elle dure.") },
      { at: [47, 48], name: T("Cheaper every year", "Moins cher chaque année"), heat: (p) => pos(p.expectedInflation - 2) / 2, text: T("The slow, wide loop. When people expect inflation, the same interest rate hurts less, so they borrow and spend more. Holding the rate still means stepping on the gas.", "La grande boucle, lente. Quand les gens s’attendent à de l’inflation, le même taux pèse moins, donc ils empruntent et dépensent plus. Ne pas toucher au taux revient à accélérer.") }],
    levers: ["rate"], rows: [spendRow, jobsRow(6), inflRow] },

  { id: "crisis", title: T("2008", "2008"), start: 2005, end: 2014, normalRate: 4, base: null,
    level: (() => { const l = without(cases.crisis2008, "rescue", "spending", "guarantee"); return l; })(),
    brief: T("Homes cost far more than usual and families borrowed to buy them. Prices are about to turn. The central bank runs itself unless you take over. Keep unemployment under 7%.", "Les logements coûtent bien plus que d’habitude et les familles se sont endettées pour les acheter. Les prix vont se retourner. La banque centrale agit seule, sauf si vous prenez la main. Gardez le chômage sous 7 %."),
    goal: T("Unemployment under 7%", "Chômage sous 7 %"),
    result: (h) => { const m = Math.max(...h.map((p) => p.unemployment)); return { ok: m < 7, m }; },
    toasts: [[2006.5, T("The housing boom is over", "Le boom immobilier est terminé")], [2008.7, T("Lehman Brothers fails", "Lehman Brothers fait faillite")]],
    nodes: {
      rate: { ...rate, at: [10, 50] },
      house: { at: [27, 19], name: T("House prices", "Prix des logements"), lex: "collateral", max: 40, follow: 0.5, val: (p) => Math.round(p.housePrice * 100) + "%", sub: T("of normal", "de la normale"), dev: (p) => split((p.housePrice - 1) * 100), aim: (p) => p.houseAim },
      debt: { at: [49, 17], name: T("Household debt", "Dette des ménages"), lex: "private-debt", max: 20, follow: 0.7, val: (p) => Math.round(p.debt) + "%", sub: T("of GDP", "du PIB"), dev: (p) => [pos(p.borrowing), p.uncovered] },
      bank: { at: [71, 19], name: T("Bank capital", "Fonds propres"), lex: "bank-capital", max: 100, follow: 0.7, val: (p) => Math.round(p.cushion / 0.049) + "%", sub: T("of healthy", "du niveau sain"), dev: (p) => split(p.cushion / 0.049 - 100) },
      savers: { at: [89, 45], name: T("Savers", "Épargnants"), lex: "bank-run", max: 80, follow: 2, val: (p) => Math.round(p.fear * 100) + "%", sub: T("leaving", "s’en vont"), dev: (p) => [0, p.fear * 100] },
      loan: { at: [50, 52], name: T("Cost of a loan", "Coût d’un prêt"), lex: "real-interest-rate", max: 7, follow: 2, val: (p) => pct(p.borrowingRate), dev: (p, c) => { const a = c.normalRate - p.rate, b = p.expectedInflation - 2; return [pos(a) + pos(b), pos(-a) + pos(-b) + p.strainCost + p.panicCost]; } },
      spend: { ...spend, max: 10, at: [33, 82] }, jobs: { ...jobs, max: 10, at: [57, 84], goal: -4 }, infl: { ...infl, at: [77, 76] },
      stim: { at: [13, 86], small: 1, lever: "spending", name: T("Public spending", "Dépenses publiques"), lex: "stimulus", max: 5, val: (p) => sgn(p.spendingFrom.government), dev: (p) => split(p.spendingFrom.government) },
      refill: { at: [87, 10], small: 1, lever: "rescue", name: T("New capital", "Nouveau capital"), lex: "bank-capital", max: 5, val: (p) => (p.levers.rescue ? "+" + p.levers.rescue + "%" : "0"), dev: (p) => [p.levers.rescue || 0, 0] },
      calm: { at: [94, 80], small: 1, lever: "guarantee", name: T("Guarantee, cash", "Garantie, liquidités"), lex: "lender-of-last-resort", max: 5, val: (p, c, l) => (p.levers.guarantee || p.levers.emergencyCash ? { en: "on", fr: "oui" }[l] : { en: "off", fr: "non" }[l]), dev: (p) => [(p.levers.guarantee ? 2.5 : 0) + (p.levers.emergencyCash ? 2.5 : 0), 0] },
    },
    edges: [
      { from: "rate", to: "loan", lex: "interest-rate>real-interest-rate", bend: 0, flow: (p, c) => split(c.normalRate - p.rate) },
      { from: "loan", to: "house", lex: "real-interest-rate>collateral", bend: 0.12, flow: (p) => split(-7 * p.loanCosts) },
      { from: "house", to: "house", self: -1, flow: (p) => split(150 * p.houseTrend), text: T("Buyers chase prices. When homes got dearer last year, people expect more of the same and pay up. It works in both directions.", "Les acheteurs courent après les prix. Si les logements ont augmenté l’an dernier, les gens s’attendent à ce que ça continue et paient plus. Cela marche dans les deux sens.") },
      { from: "house", to: "debt", lex: "collateral>private-debt", bend: -0.1, flow: (p) => [pos(p.borrowing), p.uncovered] },
      { from: "debt", to: "bank", lex: "private-debt>bank-capital", bend: -0.1, flow: (p) => [0, p.uncovered * 0.12 / 0.049] },
      { from: "debt", to: "spend", lex: "private-debt>gdp-growth", bend: 0.3, flow: (p) => split(p.spendingFrom.borrowing) },
      { from: "bank", to: "loan", lex: "bank-capital>gdp-growth", bend: 0.1, flow: (p) => [0, p.strainCost] },
      { from: "bank", to: "savers", lex: "bank-capital>bank-run", bend: -0.2, flow: (p) => [0, p.danger * 60] },
      { from: "savers", to: "bank", lex: "bank-run>bank-capital", bend: -0.2, flow: (p) => [0, p.cashShort * 0.02 * p.debt / 0.049] },
      { from: "savers", to: "savers", self: 1, flow: (p) => [0, 1200 * p.danger * p.fear * (1 - p.fear) / 6], text: T("Fear spreads. Each person who leaves makes the next one nervous.", "La peur se propage. Chaque personne qui part rend la suivante nerveuse.") },
      { from: "savers", to: "loan", lex: "bank-run>recession", bend: 0.08, flow: (p) => [0, p.panicCost] },
      { from: "loan", to: "spend", lex: "real-interest-rate>gdp-growth", bend: -0.06, flow: (p) => split(p.spendingFrom.interestRate + p.spendingFrom.bankStrain + p.spendingFrom.panic) },
      { ...spendJobs, bend: 0.1 }, { from: "jobs", to: "infl", lex: "unemployment>inflation", bend: 0.1, flow: (p) => split(p.inflationFrom.overheating) },
      { from: "infl", to: "loan", lex: "expectations>real-interest-rate", bend: 0.1, flow: (p) => split(p.expectedInflation - 2) },
      { from: "stim", to: "spend", lex: "stimulus>gdp-growth", bend: 0, flow: (p) => split(p.spendingFrom.government) },
      { from: "refill", to: "bank", bend: 0, flow: (p) => [(p.levers.rescue || 0) / 0.049, 0], text: T("Public money rebuilds what the banks lost. In reality this is unpopular and can encourage risk. The game leaves that out.", "L’argent public reconstitue ce que les banques ont perdu. En réalité, c’est impopulaire et cela peut encourager les risques. Le jeu l’ignore.") },
      { from: "calm", to: "savers", lex: "lender-of-last-resort>bank-run", bend: 0.1, flow: (p) => [((p.levers.guarantee ? 1 : 0) + (p.levers.emergencyCash ? 1 : 0)) * (4 + 60 * p.fear), 0] }],
    loops: [{ at: [82, 27], name: T("Panic", "Panique"), heat: (p) => p.fear * 3, text: T("Weak banks scare savers, and fleeing savers weaken banks. Once this loop spins, waiting makes it worse.", "Des banques fragiles font peur aux épargnants, et leur fuite fragilise les banques. Une fois la boucle lancée, attendre aggrave les choses.") },
      { at: [59, 34], name: T("Credit squeeze", "Crédit bloqué"), heat: (p) => p.strainCost / 4, text: T("Weak banks charge more for loans. That pushes house prices down, more loans go bad, and banks get weaker.", "Des banques fragiles prêtent plus cher. Cela fait baisser les prix des logements, plus de prêts sont perdus, et les banques s’affaiblissent encore.") }],
    levers: ["rate", "spending", "rescue", "guarantee", "emergencyCash"],
    rows: [{ name: T("House prices", "Logements"), of: (p) => p.housePrice * 100, normal: 100, up: 1, span: 45, val: (p) => Math.round(p.housePrice * 100) + "%" }, { name: T("Bank capital", "Fonds propres"), of: (p) => p.cushion / 0.049, normal: 100, up: 1, span: 100, val: (p) => Math.round(p.cushion / 0.049) + "%" }, { name: T("Cost of a loan", "Coût d’un prêt"), of: (p) => p.borrowingRate, normal: 4, up: -1, span: 8, val: (p) => pct(p.borrowingRate) }, jobsRow(7)] },
];
export const LEVERS = {
  spending: { name: T("Public spending", "Dépenses publiques"), on: 3 }, rescue: { name: T("Refill banks", "Renflouer les banques"), on: 2 },
  guarantee: { name: T("Guarantee savings", "Garantir l’épargne"), on: 0.9 }, emergencyCash: { name: T("Lend banks cash", "Prêter aux banques"), on: 0.5 },
};

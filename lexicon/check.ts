// Checks the lexicon, and any game text that refers to it.
//   node check.ts                        the lexicon itself
//   node check.ts ../some/text.fr.json   also check the [[concept]] references in other files
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Entry = { name: string; label?: string; short: string; more: string; note?: string; jargon?: { term: string; means: string }[]; wikipedia?: string };
type Language = { concepts: Record<string, Entry>; links: Record<string, string> };

const here = dirname(fileURLToPath(import.meta.url));
const read = (file: string) => JSON.parse(readFileSync(join(here, file), "utf8"));
const { concepts, links } = read("concepts.json") as { concepts: { id: string; level: number }[]; links: { from: string; to: string; push: string; level?: number }[] };
const ids = concepts.map((c) => c.id), linkIds = links.map((l) => `${l.from}>${l.to}`);
const problems: string[] = [];
const expect = (ok: boolean, problem: string) => { if (!ok) problems.push(problem); };

function checkText(where: string, text: string) {
  for (const [, id] of text.matchAll(/\[\[([^\]|]*)(?:\|[^\]]+)?\]\]/g)) expect(ids.includes(id), `${where}: no concept called "${id}"`);
  expect(!/\[\[|\]\]/.test(text.replace(/\[\[[^\[\]]+\]\]/g, "")), `${where}: broken [[ ]]`);
}
const sameKeys = (where: string, found: string[], wanted: string[]) => {
  for (const k of wanted) expect(found.includes(k), `${where}: missing ${k}`);
  for (const k of found) expect(wanted.includes(k), `${where}: unknown ${k}`);
};

expect(new Set(ids).size === ids.length, "concepts.json: a concept is listed twice");
expect(new Set(linkIds).size === linkIds.length, "concepts.json: a link is listed twice");
for (const c of concepts) expect(Number.isInteger(c.level) && c.level > 0, `concepts.json: bad level for ${c.id}`);
for (const l of links) {
  expect(ids.includes(l.from) && ids.includes(l.to), `concepts.json: link between unknown concepts ${l.from}>${l.to}`);
  expect(["up", "down", "steady"].includes(l.push), `concepts.json: bad push for ${l.from}>${l.to}`);
}

const languages = readdirSync(here).filter((f) => /^[a-z]{2}\.json$/.test(f));
for (const file of languages) {
  const language = read(file) as Language;
  sameKeys(file, Object.keys(language.concepts), ids);
  sameKeys(file, Object.keys(language.links), linkIds);
  for (const [id, e] of Object.entries(language.concepts)) {
    for (const k of ["name", "short", "more"] as const) expect(!!e[k]?.trim(), `${file}: ${id} has no ${k}`);
    expect(!!e.note === !!read("en.json").concepts[id]?.note, `${file}: ${id} has a note in only one of this language and English`);
    expect((e.short ?? "").replace(/\[\[[^\]|]*\|?|\]\]/g, "").length <= 180, `${file}: ${id} short text is too long for a tooltip`);
    for (const j of e.jargon ?? []) {
      expect(!!j.term?.trim() && !!j.means?.trim(), `${file}: ${id} has jargon without a term or a meaning`);
      checkText(`${file}: ${id}`, `${j.term} ${j.means}`);
    }
    for (const k of ["short", "more", "note"] as const) {
      checkText(`${file}: ${id}`, e[k] ?? "");
      expect(!(e[k] ?? "").includes(`[[${id}`), `${file}: ${id} links to itself`);
    }
  }
  for (const [id, text] of Object.entries(language.links)) {
    checkText(`${file}: ${id}`, text);
    expect(text.length <= 90, `${file}: ${id} is ${text.length} characters, too long for the side panel`);
  }
  // French puts a non-breaking space before these signs, so that they never start a line.
  const texts = [...Object.values(language.concepts).flatMap((e) => [e.short, e.more, e.note ?? "", ...(e.jargon ?? []).map((j) => j.means)]), ...Object.values(language.links)];
  if (file === "fr.json") for (const t of texts) expect(!/[^\u00a0\u202f][:;?!%»]|«[^\u00a0\u202f]/.test(t), `fr.json: needs a non-breaking space in "${t.slice(0, 50)}..."`);
}
for (const file of process.argv.slice(2)) checkText(file, readFileSync(file, "utf8"));

for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problems` : `OK: ${ids.length} concepts and ${links.length} links, in ${languages.length} languages`);
process.exitCode = problems.length ? 1 : 0;

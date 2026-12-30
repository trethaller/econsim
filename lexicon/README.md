# Lexicon

The game's economic concepts in plain language, for tooltips and links. Data only, no interface.

- `concepts.json` what is the same in every language: the level that introduces each concept, and what pushes on what.
- `en.json`, `fr.json` the words.
- `check.ts` run `node check.ts` after any change. It finds missing translations, broken references and texts too long for a tooltip.

## An entry

| Field | What it is |
| --- | --- |
| `name` | As written in the middle of a sentence. Capitalise it for a title. |
| `label` | Only where the board needs a plainer or shorter name, such as "jobless" for unemployment. Otherwise use `name`. |
| `short` | The tooltip's first line. Enough on its own. |
| `more` | A few more sentences, for players who want them. |
| `note` | Only where the game leaves something out or differs from reality. |
| `jargon` | What finance people say, each with its meaning. Languages need not match, because terms rarely map one to one. |
| `wikipedia` | Article title, left out where no article fits. The address is `https://<language>.wikipedia.org/wiki/<title>`. |

`links` in `concepts.json` says which way one concept pushes another: `up`, `down`, or `steady` (keeps it in place). For `bond`, up and down mean its price. For `savers`, up means more people leaving their money in the bank.
A link from a concept to itself means it feeds on itself.
Each link has one sentence per language, at most 90 characters, stored under `from>to`. It stays on screen whatever is happening, so where a link works both ways, name both. The same sentence serves both tooltips: what this concept pushes on, and what pushes on it.
Every link follows a rule in `../engine/MODEL.md`. If the real world has a link the engine leaves out, it goes in the text or the `note`, not in `links`.

## Mentioning a concept in game text

    Banks are failing and [[unemployment]] is rising.
    La banque relève son [[interest-rate|taux]].

`[[id]]` shows the concept's name. `[[id|words]]` shows other words, for plurals or a shorter form. Ids stay in English in every language. The lexicon's own texts use this too.
Check a text file with `node check.ts path/to/file`.

## When to show what

- **Before its level:** a mention shows `short`.
- **From its level on:** the mention gets the special style, and the tooltip adds `more`, `note`, `jargon` and Wikipedia.
- **On the board:** the side panel always shows the links between parts that are on the board, under "Affects" and "Affected by".
- **Links in tooltips:** show one once the player has finished the levels that introduce both of its concepts. Earlier, it would give away the prediction the level asks for. A link with its own `level` waits for that one instead.

`level` follows the acts in the level plan. The plan only gives the act, so the exact level is a proposal.

## Adding a language

Copy `en.json` to, for example, `es.json`, and translate the values but not the keys. Point `wikipedia` at that language's articles. Then run the check.

// All levels with their words. A level appears in the game once it has text in both languages.
import { levels as data } from "../../../levels/play.ts";
import en from "../../../levels/text/en.json";
import fr from "../../../levels/text/fr.json";
import { i18n } from "./i18n.svelte.ts";
import type { LevelText } from "./types.ts";

const words = { en, fr } as unknown as Record<string, Record<string, LevelText>>;
/** `number` is the level's place in the full plan, which the lexicon uses to decide what to explain when. */
export const levels = data.map((l, i) => ({ ...l, number: i + 1 })).filter((l) => l.id in words.en && l.id in words.fr);
export type GameLevel = (typeof levels)[number];
export const levelText = (id: string) => words[i18n.lang][id];

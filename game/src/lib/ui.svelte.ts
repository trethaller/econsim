// What is open on top of the board: a tooltip, or the lexicon.
export const tip = $state<{ id: string; title: string; note: string; now: string; x: number; y: number; below: boolean } | { id: "" }>({ id: "" }) as { id: string; title: string; note: string; now: string; x: number; y: number; below: boolean };
export const ui = $state({ level: 99, lexicon: "" as string });
export function openTip(el: Element, id: string, note = "", title = "", now = "") {
  const r = el.getBoundingClientRect(), below = r.bottom < innerHeight * 0.55;
  Object.assign(tip, { id: id || "note", note, title, now, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
}
export const closeTip = () => { tip.id = ""; };

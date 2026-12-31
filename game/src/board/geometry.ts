import { pct, t } from "../lib/i18n.svelte.ts";
import type { Part, Snap } from "../lib/parts.ts";
import type { Link } from "../lib/links.ts";
import type { LeverKey, Shock, ShockText } from "../lib/types.ts";
import type { Session } from "../lib/session.svelte.ts";
import { ORDER, pick, place, SIDES } from "./layout.ts";
import type { Side } from "./layout.ts";

export interface Box { id: string; part: Part; control: boolean; x: number; y: number; w: number; h: number; k: number; big?: boolean }
type P = [number, number];
export interface Wire { link: Link; curve: [P, P, P, P]; len: number; at: (t: number) => P }

/** An event's state in words. A failed bank stays failed after the panic it caused. */
/** A bank fails when its news appears, a few days before the first effects, and stays failed. */
export const failed = (p: Part, s: Session) => p.icon === "bank" && (s.round.news.some((n) => n.id === p.id && s.monthOf(n.at) <= s.view) || s.shownSnaps.slice(0, s.view + 1).some((x) => Math.abs(p.value(x)) > 0.05));
export const stateText = (p: Part, w: ShockText, s: Session) => (failed(p, s) || Math.abs(p.value(s.snap)) > 0.05 ? w.on : w.rest);
export const valueText = (p: Part, s: Snap) => (p.kind === "switch" ? t(p.value(s) ? "on" : "off") : p.metric === "bondPrice" ? p.value(s).toFixed(0) : pct(p.value(s), p.lever === "rate" && s.controls.rate !== null && Math.abs(p.value(s) * 10 - Math.round(p.value(s) * 10)) > 0.01 ? 2 : p.digits, p.sign));

/** Heights of a control in the left column: a switch, a compact knob, and a large knob. */
const SWITCH = 80, KNOB = 142, BIG = 216, HUGE = 274, TITLE = 8, GAP = 7;

export function boxes(parts: Part[], shocks: Shock[], W: number, H: number, column: number): { boxes: Box[]; zoom: number } {
  const keys = ORDER.filter((k) => parts.some((p) => p.lever === k)), few = keys.length === 1;
  const height = (k: LeverKey, big: boolean) => (k === "rate" ? (big ? (few ? HUGE : BIG) : KNOB) : k === "spending" || k === "taxes" ? KNOB : SWITCH);
  const total = (big: boolean) => TITLE + keys.reduce((a, k) => a + height(k, big) + GAP, 0);
  const big = total(true) <= Math.max(H, 520), zoom = Math.min(1, H / total(big)), out: Box[] = [];
  let y = few ? Math.max(0, H * 0.55 - (HUGE * zoom) / 2 - TITLE * zoom) : 0;
  y += TITLE * zoom;
  for (const k of keys) { const h = height(k, big) * zoom; out.push({ id: "", part: parts.find((p) => p.lever === k)!, control: true, x: 10, y, w: column - 10, h, k: zoom, big: k === "rate" && big }); y += h + GAP * zoom; }
  for (const b of out) b.id = b.part.id;

  const cards = parts.filter((p) => !p.lever), ids = cards.map((p) => p.id), map = pick(ids), at = place(map, ids, shocks), bw = W - column, x0 = column;
  const w = Math.min(172 * map.scale * Math.min(1.25, bw / 944), 300), h = Math.min(112 * map.scale * Math.min(1.25, H / 556), w * 0.82), k = Math.min(w / 172, h / 112);
  for (const part of cards) {
    const [px, py] = at[part.id];
    out.push({ id: part.id, part, control: false, w, h, k, x: x0 + Math.max(14, Math.min(bw - w - 8, (px / 100) * bw - w / 2)), y: Math.max(8, Math.min(H - h - 8, (py / 100) * H - h / 2)) });
  }
  return { boxes: out, zoom };
}

const OUT: Record<Side, P> = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };
function sides(l: Link, a: Box, b: Box): [Side, Side] {
  const fixed = SIDES[`${l.from}>${l.to}`];
  if (a.control) { const inRow = a.y + a.h > b.y && a.y < b.y + b.h; return ["r", inRow || b.x - a.x - a.w > 40 ? "l" : a.y < b.y ? "t" : "b"]; }
  // The panic links swap sides when the savers sit to the right of the banks.
  const column = Math.abs(a.x - b.x) < a.w / 2;
  if (fixed && !(l.to === "gdp-growth" && column) && !(l.from === "savers" && l.to === "bank-capital" && a.x > b.x) && !(l.from === "bank-capital" && l.to === "savers" && b.x > a.x)) return fixed;
  const right = b.x - (a.x + a.w), left = a.x - (b.x + b.w), down = b.y - (a.y + a.h), up = a.y - (b.y + b.h), sx: Side = right > left ? "r" : "l", sy: Side = down > up ? "b" : "t", dx = Math.max(right, left), dy = Math.max(down, up);
  const flip = { l: "r", r: "l", t: "b", b: "t" } as const;
  if (dx > 0 && dy > 0) return [sx, flip[sy]]; // round the corner
  return dx > dy ? [sx, flip[sx]] : [sy, flip[sy]];
}

/** Draws every link from side to side, and shares each side between the links that use it. */
export function wires(links: Link[], all: Box[]): Wire[] {
  const by = Object.fromEntries(all.map((b) => [b.id, b])), ends: { i: number; end: 0 | 1; box: Box; side: Side; toward: number }[] = [];
  const picked = links.map((l, i): [Side, Side] => {
    const a = by[l.from], b = by[l.to];
    if (l.from === l.to) return ["t", "t"];
    const s = sides(l, a, b), mid = (n: Box, side: Side) => (side === "l" || side === "r" ? n.y + n.h / 2 : n.x + n.w / 2);
    ends.push({ i, end: 0, box: a, side: s[0], toward: mid(b, s[0]) }, { i, end: 1, box: b, side: s[1], toward: mid(a, s[1]) });
    return s;
  });
  const port: P[][] = links.map(() => []);
  for (const b of all) for (const side of ["l", "r", "t", "b"] as Side[]) {
    const here = ends.filter((e) => e.box === b && e.side === side).sort((p, q) => p.toward - q.toward || p.end - q.end), flat = side === "l" || side === "r";
    here.forEach((e, n) => {
      const span = flat ? b.h : b.w, one = here.length === 1;
      // A single link heads straight for its other end when the two sides overlap.
      const share = one ? Math.max(0.2, Math.min(0.8, (e.toward - (flat ? b.y : b.x)) / span)) : 0.14 + (0.72 * (n + 0.5)) / here.length;
      const q = one && !b.control ? (Math.abs(share - 0.5) < 0.31 ? share : 0.5) : one ? 0.5 : share;
      port[e.i][e.end] = flat ? [side === "l" ? b.x : b.x + b.w, b.y + q * b.h] : [b.x + q * b.w, side === "t" ? b.y : b.y + b.h];
    });
  }
  return links.map((link, i) => {
    let curve: Wire["curve"];
    if (link.from === link.to) {
      const b = by[link.from], up = b.y > 46 * b.k && b.id !== "house-prices" && !all.some((n) => b.id === "savers" && Math.abs(n.x - b.x) < b.w / 2 && n.y < b.y), y = up ? b.y : b.y + b.h, s = up ? -1 : 1, x = b.x + b.w * (up ? 0.14 : 0.2), x1 = b.x + b.w * (up ? 0.44 : 0.5);
      curve = [[x, y], [x - 4, y + s * 52 * b.k], [x1 + 4, y + s * 52 * b.k], [x1, y]];
    } else {
      const [s, e] = port[i], [a, b] = picked[i], u = OUT[a], v = OUT[b], same = a === b, flat = (u[0] !== 0) === (v[0] !== 0);
      const gap = flat ? (u[0] ? Math.abs(e[0] - s[0]) : Math.abs(e[1] - s[1])) : 0;
      const d0 = same ? 34 + 0.16 * Math.abs(e[1] - s[1]) : flat ? gap * 0.5 : (u[0] ? Math.abs(e[0] - s[0]) : Math.abs(e[1] - s[1])) * 0.72, d1 = same ? d0 : flat ? gap * 0.5 : (v[0] ? Math.abs(e[0] - s[0]) : Math.abs(e[1] - s[1])) * 0.62;
      curve = [s, [s[0] + u[0] * d0, s[1] + u[1] * d0], [e[0] + v[0] * d1, e[1] + v[1] * d1], e];
    }
    const at = (q: number): P => { const r = 1 - q, k = [r * r * r, 3 * r * r * q, 3 * r * q * q, q * q * q]; return [0, 1].map((j) => curve.reduce((sum, p, n) => sum + p[j] * k[n], 0)) as P; };
    let len = 0, o = at(0);
    for (let n = 1; n <= 24; n++) { const p = at(n / 24); len += Math.hypot(p[0] - o[0], p[1] - o[1]); o = p; }
    return { link, curve, len, at };
  });
}

/** Finds a free place for each label: a tag may slide along its link, and a loop's name may move away from the middle of its loop. */
export function labels(cards: Box[], tags: { id: string; text: string; at: (t: number) => P }[], loops: { id: string; text: string; x: number; y: number }[], W: number, H: number, wires: Wire[] = []): Record<string, P> {
  const dots = wires.flatMap((w) => Array.from({ length: 21 }, (_, i) => w.at(i / 20)));
  const taken = cards.map((b) => [b.x, b.y, b.x + b.w, b.y + b.h]), out: Record<string, P> = {};
  // Hiding a card is far worse than hiding a piece of a link.
  const put = (id: string, text: string, tries: P[], clear = false) => {
    const w = text ? (text.length * 7.2 + 42) / 2 : 12, h = text ? 16 : 12;
    let best = tries[0], least = Infinity;
    for (const [x0, y0] of tries) {
      const x = Math.max(w + 4, Math.min(W - w - 4, x0)), y = Math.max(h + 4, Math.min(H - h - 4, y0));
      const over = 20 * taken.reduce((a, r) => a + Math.max(0, Math.min(x + w, r[2]) - Math.max(x - w, r[0])) * Math.max(0, Math.min(y + h, r[3]) - Math.max(y - h, r[1])), 0) + (clear ? 60 * dots.filter(([a, b]) => Math.abs(a - x) < w + 8 && Math.abs(b - y) < h + 8).length : 0);
      if (over < least - 1) { least = over; best = [x, y]; }
      if (!over) break;
    }
    out[id] = best;
    taken.push([best[0] - w, best[1] - h, best[0] + w, best[1] + h]);
  };
  // Links without words only get a small question mark, so the words choose first.
  for (const t of [...tags].sort((a, b) => +!a.text - +!b.text)) put(t.id, t.text, [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82].map(t.at));
  for (const l of loops) put(l.id, l.text, [0, 24, 48, 72, 96, 120].flatMap((d) => (d ? [0, 1, 2, 3, 4, 5, 6, 7].map((i): P => [l.x + Math.cos((i * Math.PI) / 4) * d, l.y + Math.sin((i * Math.PI) / 4) * d]) : [[l.x, l.y] as P])), true);
  return out;
}

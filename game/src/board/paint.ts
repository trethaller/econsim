// The canvas behind the components: the links, with what moves through them.
import type { Snap } from "../lib/parts.ts";
import type { Wire } from "./geometry.ts";

const NAMES = { bg: "--bg", dim: "--dim", tick: "--tick", up: "--up", down: "--down", upIn: "--up-in", downIn: "--down-in", paper: "--paper" } as const;
export type Ink = Record<keyof typeof NAMES, string>;
export const inks = (el: Element) => { const s = getComputedStyle(el); return Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, s.getPropertyValue(v).trim()])) as Ink; };
type G = CanvasRenderingContext2D;

/** Strength from 0 to 1, colour and width of a link right now. */
function look(w: Wire, s: Snap, c: Ink, k: number) {
  const p = w.link.push(s), f = Math.min(1, Math.abs(p)), quiet = f < 0.02, up = p > 0;
  const width = (w.link.kind === "rod" ? 5 : w.link.kind === "coins" ? 20 : 12 + f * 9) * k;
  return { f, quiet, width, colour: quiet ? c.tick : w.link.steady ? c.paper : up ? c.up : c.down, inside: quiet || w.link.steady ? c.bg : up ? c.upIn : c.downIn };
}
/** Links that touch the selected part stay bright. On a busy board the others fade, so one story can be read at a time. */
const shade = (w: Wire, focus: string) => (!focus || w.link.from === focus || w.link.to === focus ? 1 : 0.4);
const head = (w: Wire, width: number, k: number) => Math.min(0.5, (width * 0.62 + 4 * k) / w.len);

export function links(g: G, c: Ink, wires: Wire[], s: Snap, k: number, focus: string) {
  for (const w of [...wires].sort((a, b) => shade(a, focus) - shade(b, focus))) {
    const { quiet, width, colour, inside } = look(w, s, c, k), rod = w.link.kind === "rod", stop = rod ? 1 : 1 - head(w, width, k);
    const path = () => { g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...w.at((i / 40) * stop)); };
    g.globalAlpha = shade(w, focus) * (quiet ? 0.6 : 1); g.lineCap = "butt"; g.lineJoin = "round";
    if (rod) {
      const [x0, y0] = w.at(0.02), [x1, y1] = w.at(0.98);
      path(); g.strokeStyle = colour; g.lineWidth = width; g.stroke();
      g.lineWidth = 3 * k; g.fillStyle = c.bg; g.beginPath(); g.arc(x0, y0, 6.5 * k, 0, 7); g.fill(); g.stroke();
      g.fillStyle = colour; g.beginPath(); g.arc(x1, y1, 7.5 * k, 0, 7); g.fill();
    } else {
      path(); g.strokeStyle = colour; g.lineWidth = width; g.stroke();
      g.globalAlpha = 1; path(); g.strokeStyle = c.bg; g.lineWidth = width - 4 * k; g.stroke(); g.globalAlpha = shade(w, focus); g.strokeStyle = inside; g.stroke();
      const [x, y] = w.at(stop), [tx, ty] = w.at(1), a = Math.atan2(ty - y, tx - x), h = width * 0.5 + 5 * k;
      g.globalAlpha = shade(w, focus) * (quiet ? 0.6 : 1); g.fillStyle = colour; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x - Math.sin(a) * h, y + Math.cos(a) * h); g.lineTo(x + Math.sin(a) * h, y - Math.cos(a) * h); g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** One coin is 1% of a year's income and a full pipe holds one year. Dashed coins are money held back. Chevrons only show a push. */
export function flows(g: G, c: Ink, wires: Wire[], s: Snap, k: number, time: number, focus: string) {
  for (const w of wires) {
    if (w.link.kind === "rod") continue;
    const { f, quiet, width, colour, inside } = look(w, s, c, k), stop = 1 - head(w, width, k), alpha = shade(w, focus), n = w.link.coins?.(s) ?? 0, count = Math.round(Math.abs(n));
    if (count) {
      const R = 7 * k;
      for (let i = 0; i < count; i++) {
        const q = ((i + 0.5) / count + time * 0.07) % 1, [x, y] = w.at(0.03 + q * (stop - 0.05));
        g.globalAlpha = alpha * Math.max(0, Math.min(1, q * 12, (1 - q) * 12)); g.beginPath(); g.arc(x, y, R, 0, 7);
        if (n > 0) { g.fillStyle = c.up; g.fill(); g.strokeStyle = inside; g.lineWidth = 1.6 * k; g.beginPath(); g.arc(x, y, R * 0.5, 0, 7); g.stroke(); }
        else { g.strokeStyle = c.down; g.lineWidth = 2 * k; g.setLineDash([3.4 * k, 2.4 * k]); g.stroke(); g.setLineDash([]); }
      }
      continue;
    }
    if (quiet) continue;
    const gap = (20 - 7 * f) * k, m = Math.max(1, Math.floor((w.len * stop) / gap)), z = (2.6 + 3 * f) * k;
    g.strokeStyle = colour; g.lineWidth = 2.3 * k; g.lineJoin = g.lineCap = "round";
    for (let i = 0; i < m; i++) {
      const q = (i / m + (time * 24) / w.len) % 1, [x, y] = w.at(q * stop), [x1, y1] = w.at(Math.min(1, q * stop + 0.02)), a = Math.atan2(y1 - y, x1 - x);
      g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = alpha * Math.max(0, Math.min(1, q * 8, (1 - q) * 8)); g.beginPath(); g.moveTo(-z * 0.55, -z); g.lineTo(z * 0.55, 0); g.lineTo(-z * 0.55, z); g.stroke(); g.restore();
    }
  }
  g.globalAlpha = 1;
}

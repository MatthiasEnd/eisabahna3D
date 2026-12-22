/**
 * Landschaft entlang der Runde: Höhen, Bauplätze, Gleise und Bewuchs der einzelnen Abschnitte.
 * Alle Angaben in Metern, `p` ist die Stelle in der Runde (0 = Abfahrt in Schtuegert), x < 0 liegt links vom Gleis.
 */
import { smoothstep, lerp } from "./noise.js";
import { STATIONS, STOP_AHEAD, TUNNELS, TURN, LAP_LENGTH, LANE_WIDTH, lapPosition } from "../config.js";

/** Das Gelände wiederholt seine Bodenwellen alle PERIOD Meter. */
export const PERIOD = 120;
/** Rand des Bahndamms: Von hier aus zählen die Abstände der Bahnsteige und Bauten. */
export const EDGE = 4.2;
/** Haltepunkte der fünf Bahnhöfe. */
export const STOPS = STATIONS.map((s) => s.at + STOP_AHEAD);
const [, ULM, BIBERACH, DURLESBACH, MECKENBEUREN] = STOPS;

export const SPA_AT = 2136;
/** Das Kloster Reute steht 190 m hinter dem Bahnhof Durlesbach auf seinem Hügel. */
export const REUTE_AT = DURLESBACH + 190;

/** Windräder: [Stelle, seitlicher Abstand, Größe]. */
export const TURBINES = [
  [408, -36, 1], [434, 56, 1.05], [456, -70, 0.95], [482, 40, 1], [508, -52, 1.05], [536, 78, 1],
  [2424, 40, 1], [2458, 66, 0.95], [2494, 48, 1.05],
  [3336, 40, 1.05], [3364, -68, 1], [3392, 64, 1], [3420, -48, 1.05]
];

/** Dörfer und Höfe abseits der Strecke: [Stelle, seitlicher Abstand, Kirche?]. */
export const HAMLETS = [
  [205, 92, true], [640, -88, false], [1300, 96, true], [1420, -84, false], [2020, 74, true], [2060, -96, true],
  [2330, -92, true], [2700, 88, false], [3215, 84, true], [3560, -86, true], [3700, 92, false], [4690, 86, true]
];

/** Schafherden: [Stelle, seitlicher Abstand, Anzahl]. */
export const FLOCKS = [
  [585, -15, 9], [640, 19, 8], [700, -22, 7], [742, 14, 6], [1340, -17, 8], [1400, 16, 9], [1462, -13, 6],
  [2370, -17, 8], [2560, 18, 7], [2760, -16, 8], [4000, 17, 7]
];

// Ebene Bauplätze: Seite, von, bis, Abstand bis zum äußeren Rand, Höhe (ohne Angabe die der Wiese an dieser Stelle).
// `bare`: Hier wächst nichts, `ground` färbt den Boden.
const plot = (side, from, to, reach, more) => ({ side, from, to, near: 0, reach, level: 0, bare: true, ...more });
export const PLOTS = [
  plot(-1, 58, 140, 74, { near: 23, ground: "paved" }), plot(-1, -40, 152, 74, { ground: "clay" }), plot(1, -40, 152, 62, { ground: "clay" }),
  plot(-1, ULM - 112, ULM + 44, 76, { ground: "gravel" }), plot(1, ULM - 96, ULM + 70, 34, { ground: "gravel" }), plot(1, ULM + 40, ULM + 182, 108, { ground: "paved" }),
  plot(1, BIBERACH - 22, BIBERACH + 54, 40), plot(-1, BIBERACH + 34, BIBERACH + 112, 62),
  plot(-1, SPA_AT - 6, SPA_AT + 96, 36), plot(1, SPA_AT - 6, SPA_AT + 96, 36),
  plot(-1, DURLESBACH - 14, DURLESBACH + 28, 24),
  plot(-1, MECKENBEUREN - 18, MECKENBEUREN + 32, 34), plot(1, MECKENBEUREN - 14, MECKENBEUREN + 24, 24),
  ...HAMLETS.map(([at, x]) => plot(Math.sign(x), at - 26, at + 26, Math.abs(x) + 24, { near: Math.abs(x) - 26, level: undefined })),
  ...TURBINES.map(([at, x]) => plot(Math.sign(x), at - 4, at + 4, Math.abs(x) + 4, { near: Math.abs(x) - 4, level: undefined, bare: false }))
];
for (const p of PLOTS) if (p.level === undefined) p.level = 0.6 + (p.near + p.reach) * 0.012;

/**
 * Nebengleise: Sie zweigen bei `from` von `base` ab, liegen bei `x` und kehren bei `to` zurück.
 * In Stuttgart und Ulm werden erst die beiden äußeren Laufspuren zu Gleisen, davon zweigen die übrigen ab.
 */
const lanes = (from, to) => [-1, 1].map((side) => ({ x: side * LANE_WIDTH, base: 0, from, to }));
const siding = (x, from, to) => ({ x, base: Math.sign(x) * LANE_WIDTH, from, to });
export const TRACKS = [
  ...lanes(-120, 194), siding(-EDGE - 5.2, -86, 158), siding(-EDGE - 8.9, -78, 154),
  ...lanes(ULM - 150, ULM + 146), ...[[6.7, -66, 68], [11.2, -80, 78], [18.6, -112, 108]].map(([x, a, b]) => siding(EDGE + 0.3 + x, ULM + a, ULM + b))
];
const SWITCH = 34;

/** Seitlicher Ort eines Nebengleises an der Stelle p. */
export function trackAt({ x, base, from, to }, p) {
  const lead = Math.max(SWITCH, Math.abs(x - base) * 4.4);
  return lerp(base, x, smoothstep(from, from + lead, p) * (1 - smoothstep(to - lead, to, p)));
}

/** Stelle p so verschieben, dass sie möglichst nah bei `at` liegt (Rundenwechsel). */
const near = (p, at) => p + Math.round((at - p) / LAP_LENGTH) * LAP_LENGTH;

/**
 * Charakter der Landschaft. trees: Eiche, Apfel, Birke, Kiefer (Anteil 0..1), far: weiter draußen zusätzlich,
 * hills: Höhe der Hügel [links, rechts], edge: Felskante der Alb [links, rechts].
 */
const REGIONS = [
  { at: 0, trees: [0.4, 0.8, 0.4, 0.05], hills: [1, 1] }, // Weinberge und Obstwiesen im Neckartal
  { at: 190, trees: [0.7, 0.4, 0.5, 0.7], forest: 0.7, hills: [1.2, 1.2] }, // Albaufstieg durch den Hangwald
  { at: 360, trees: [0.16, 0, 0.06, 0.16], heath: 0.5, hills: [0.4, 0.55], edge: [1, 0] }, // weite Hochfläche mit Wacholderheide
  { at: 560, trees: [0.12, 0, 0.05, 0.14], heath: 1, hills: [0.4, 0.4], edge: [1, 1] },
  { at: 740, trees: [0.25, 0.1, 0.3, 0.1], hay: 0.4, hills: [0.4, 0.4] },
  { at: 1130, trees: [0.2, 0.1, 0.45, 0], hay: 0.8, hills: [0.3, 0.3] }, // flache Felder an der Donau
  { at: 1310, trees: [0.15, 0, 0.06, 0.25], heath: 1, hills: [0.6, 0.6], edge: [0, 1] },
  { at: 1480, trees: [0.7, 0, 0.6, 0.9], forest: 0.6, hills: [1, 1] },
  { at: 1700, trees: [0.4, 0.3, 0.4, 0.4], hay: 0.3, hills: [0.6, 0.6] },
  { at: 2040, trees: [0.3, 0.15, 0.3, 0.1], hay: 0.8, hills: [0.4, 0.4] }, // Oberschwaben: weite Felder
  { at: 2560, trees: [0.4, 0, 0.5, 1], forest: 0.6, hills: [0.25, 1], open: -1 }, // Tannen, links bleibt der Blick zum Kloster Reute frei
  { at: 3130, trees: [0.4, 0.5, 0.3, 0.2], hay: 0.5, hills: [0.5, 0.6] },
  { at: 3450, trees: [0.25, 1, 0.1, 0.1], hills: [0.6, 0.7] }, // Obst bis zum Horizont
  { at: 3770, trees: [0.12, 0.2, 0.15, 0], hay: 0.6, hills: [0.04, 0.12], open: -1 }, // offen bis zum Bodensee
  { at: 4400, trees: [0.2, 0.9, 0.2, 0.1], hills: [0.1, 0.8], open: -1 },
  { at: 4600, trees: [0.4, 0.8, 0.4, 0.05], hills: [0.9, 1] }
];

export function regionAt(p) {
  let best = REGIONS[0];
  for (const r of REGIONS) if (p >= r.at) best = r;
  return best;
}

/** Eigenschaft `key` [links, rechts] an der Stelle p, über 70 m weich übergehend. */
function blend(key, i, p) {
  const get = (q) => (regionAt(lapPosition(q))[key] || [0, 0])[i];
  const ahead = get(p + 35), here = get(p - 35);
  if (ahead === here) return here;
  for (const { at } of REGIONS) {
    const d = near(p, at) - at;
    if (d > -35 && d < 35) return lerp(here, ahead, smoothstep(-35, 35, d));
  }
  return here;
}

const TAU = Math.PI * 2;

/** Ufer des Bodensees: 0 festes Land .. 1 Seegrund. Der See liegt in der großen Kurve links. */
export function lakeAt(x, p) {
  return smoothstep(TURN.from - 60, TURN.from + 60, p) * (1 - smoothstep(TURN.to - 70, TURN.to + 10, p)) * smoothstep(26 + Math.sin(p * 0.05) * 4, 44 + Math.sin(p * 0.05) * 4, -x);
}

function meadow(x, s, p) {
  const a = (s / PERIOD) * TAU, r = Math.abs(x), i = x < 0 ? 0 : 1;
  const close = smoothstep(5, 24, r), far = smoothstep(34, 150, r);
  let h = close * (Math.sin(a * 2 + x * 0.11) * 0.5 + Math.sin(a * 3 - x * 0.07 + 1) * 0.4) - close * 0.35;
  h += far * blend("hills", i, p) * (17 + 8 * Math.sin(a + x * 0.025) + 5 * Math.sin(a * 2 + x * 0.05 + 2));
  // Albtrauf: ein steiler Hang, oben die Felskante
  const edge = blend("edge", i, p);
  if (edge > 0) h += edge * 15 * smoothstep(-7, 7, r - edgeLine(s, i));
  return h - lakeAt(x, p) * 7;
}

/** Wie ausgeprägt die Felskante links (0) oder rechts (1) ist. */
export const edgeAt = (s, i) => blend("edge", i, lapPosition(s));

/** Abstand der Felskante vom Gleis. */
export function edgeLine(s, i) {
  const a = (s / PERIOD) * TAU;
  return 74 + 9 * Math.sin(a + i * 2) + 5 * Math.sin(a * 2 + i);
}

/** Wie weit eine Stelle in einem Bauplatz liegt: 1 mittendrin, zum Rand hin weich auf 0. */
function inPlot(q, x, p, soft) {
  const r = x * q.side;
  if (r < q.near - soft || r > q.reach + soft) return 0;
  const d = near(p, (q.from + q.to) / 2);
  if (d < q.from - soft || d > q.to + soft) return 0;
  const across = (q.near ? smoothstep(q.near - soft, q.near, r) : 1) * (1 - smoothstep(q.reach, q.reach + soft, r));
  return across * smoothstep(q.from - soft, q.from, d) * (1 - smoothstep(q.to, q.to + soft, d));
}

export function moundHeight(x) {
  return 11.4 * (1 - smoothstep(12, 60, Math.abs(x)));
}

/** Kuppe, auf der das Kloster Reute steht. */
function reuteHill(x, p) {
  if (x > -40) return 0;
  return 5.6 * smoothstep(-40, -56, x) * smoothstep(-240, -205, x) * smoothstep(REUTE_AT + 2, REUTE_AT + 10, p) * (1 - smoothstep(REUTE_AT + 45, REUTE_AT + 120, p));
}

/** Höhe der Wiese ohne Tunnelhügel. */
export function landHeight(x, s) {
  const p = lapPosition(s);
  let h = meadow(x, s, p);
  if (p > REUTE_AT - 140 && p < REUTE_AT + 150) h = lerp(h, 0.4, smoothstep(-20, -44, x) * smoothstep(REUTE_AT - 140, REUTE_AT - 80, p) * (1 - smoothstep(REUTE_AT + 80, REUTE_AT + 150, p))) + reuteHill(x, p);
  for (const q of PLOTS) {
    const f = inPlot(q, x, p, 14);
    if (f > 0) h = lerp(h, q.level, f);
  }
  return h;
}

export function groundHeight(x, s) {
  const h = landHeight(x, s), p = lapPosition(s);
  return TUNNELS.some((t) => p > t.from && p < t.to) ? Math.max(h, moundHeight(x) + 0.05) : h;
}

/** Bodenart eines Bauplatzes mit ihrem Anteil 0..1, sonst null. */
export function groundKind(x, s) {
  const p = lapPosition(s);
  let best = null;
  for (const q of PLOTS) {
    if (!q.ground) continue;
    const f = inPlot(q, x, p, 5);
    if (f > 0 && (!best || f > best.f)) best = { kind: q.ground, f };
  }
  return best;
}

/** Steht hier etwas, das Bewuchs, Garben und Masten verdrängt? margin vergrößert die Plätze. */
export function blocked(x, s, margin = 0) {
  const p = lapPosition(s), r = Math.abs(x);
  if (PLOTS.some((q) => q.bare && inPlot(q, x, p, 0.01 + margin) > 0)) return true;
  if (lakeAt(x, p) > 0.12) return true;
  for (const t of TRACKS) {
    const d = near(p, (t.from + t.to) / 2);
    if (d > t.from - 2 && d < t.to + 2 && Math.abs(trackAt(t, d) - x) < 2.4 + margin) return true;
  }
  if (margin >= 0 && x < -44 && x > -240 && p > REUTE_AT - 14 && p < REUTE_AT + 30) return true;
  return TUNNELS.some((t) => p > t.from - 17 && p < t.to + 17 && (r < 14 || p < t.from + 3 || p > t.to - 3));
}

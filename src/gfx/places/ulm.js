/** Hauptbahnhof Ulm: Empfangsgebäude, Bahnsteige, Glashalle über dem Gleis, Stellwerk, Gleisfeld und das Münster am Platz. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { Painted, box, sheet, ramp, panel, paintedMaterial } from "../painted.js";
import { lamp, board, bench, chimney, wagon } from "../kit.js";
import { EDGE } from "../land.js";

const DECK = 0.55, DEPTH = 5, BAY = 8;
const AT = EDGE + 0.3; // Bahnsteigkante
const ISLAND = 12.9;

/** Empfangsgebäude links, Maße wie in der gemalten Vorlage. */
function station() {
  const p = new Painted(-1, AT, -24), x = DEPTH, ridge = x + 4.45, eave = DECK + 8.75, top = DECK + 11.5, far = 28.1;
  const roof = (z, l) => sheet("ulmRoofWing", [x - 0.4, eave - 0.05], [ridge, DECK + 11.85], z, l);
  const back = (z, l) => sheet("ulmRoofWing", [x + 9.3, eave - 0.05], [ridge, DECK + 11.85], z, l);
  p.add(
    roof(0, 9), roof(9, 8.9), roof(far, 9), roof(far + 9, 9), back(0, 17.9), back(far, 18),
    sheet("ulmWingNear", [x, DECK], [x, eave], 0, 17.9), sheet("ulmWingFar", [x, DECK], [x, eave], far, 18),
    sheet("ulmWingFar", [x + 8.9, DECK], [x + 8.9, eave], 0, 17.9), sheet("ulmWingFar", [x + 8.9, DECK], [x + 8.9, eave], far, 18),
    sheet("ulmRoofMiddle", [x - 0.9, top - 0.05], [ridge, top + 2.9], 17.6, 10.8), sheet("ulmRoofMiddle", [x + 9.8, top - 0.05], [ridge, top + 2.9], 17.6, 10.8),
    box(x - 0.5, DECK, 17.9, 9.9, 11.5, 10.2, "ulmFlank", "ulmMiddle"),
    ramp("ulmRoofHip", x - 0.9, 10.7, [17.6, top - 0.05], [21.1, top + 1.9]),
    panel("ulmGable", ridge, DECK, -0.02, 9.65, 12.6), panel("ulmGable", ridge, DECK, far + 18, 9.65, 12.6)
  );
  return p;
}

function signalBox(p) {
  p.at(-1, EDGE + 1.8, -82).add(
    box(0, -0.4, 9.2, 2.6, 12, 3.6, "uhfStairsFront", "uhfStairsSide"),
    panel("uhfClock", -0.75, 8.1, 10.6, 1.3, 1.3),
    box(2.4, -0.4, 1.2, 10, 6.4, 7.6, "uhfFront", "uhfSide"),
    box(1.3, 6, 0, 12.6, 5.4, 9.4, "uhfCabFront", "uhfCabSide", null, "uhfUnder")
  );
}

/** Pflaster aus gleich großen Feldern, damit die Steine nicht verzerrt werden. */
const paving = (cols, rows, high) => Array.from({ length: cols * rows }, (_, i) => {
  const row = Math.floor(i / cols), col = i % cols;
  return box(col * 10, -0.3, row * 10, 10, high + 0.3, 10, row ? null : "platformSide", col ? null : "platformSide", "squareTop");
});

/** Halle aus Eisen und Glas: gemalter Bogen vorne, dahinter Rippen und Glasflächen. */
function hall(group) {
  const half = AT + 1.65, high = 10, spring = high * 0.49, from = -12, bays = 4;
  const point = (a, k = 0) => [-Math.cos(a) * (half - k), spring + Math.sin(a) * (high - spring - k)];
  const iron = new Builder(), color = "#5d6a5f", n = 14;
  for (let i = 0; i <= bays; i++) {
    const z = -(from + i * BAY);
    for (const s of [-1, 1]) {
      iron.box("iron", 0.26, spring - DECK + 0.1, 0.3, color, s * (half - 0.14), (spring + DECK) / 2, z);
      iron.box("stone", 0.6, 0.5, 0.6, "#c9b893", s * (half - 0.14), DECK + 0.2, z);
      iron.beam("iron", [s * (half - 0.2), spring - 1.3, z], [s * (half - 1.3), spring + 0.9, z], 0.1, color);
    }
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI, b = ((k + 1) / n) * Math.PI;
      for (const inset of [0, 0.7]) iron.beam("iron", [...point(a, inset), z], [...point(b, inset), z], inset ? 0.09 : 0.18, color);
      const [p0, p1] = k % 2 ? [point(a), point(b, 0.7)] : [point(a, 0.7), point(b)];
      iron.beam("iron", [...p0, z], [...p1, z], 0.06, color);
    }
  }
  for (let k = 0; k <= 8; k++) {
    const [x, y] = point((k / 8) * Math.PI, 0.05);
    for (let i = 0; i < bays * 2; i++) iron.box("iron", 0.12, 0.12, BAY / 2 + 0.04, color, x, y, -(from + (i + 0.5) * (BAY / 2)));
  }
  group.add(iron.build());

  const g = new Painted(1, 0, 0), m = 16, corners = [];
  for (let k = 0; k < m; k++) corners.push([point((k / m) * Math.PI, 0.1), point(((k + 1) / m) * Math.PI, 0.1)]);
  for (let i = 0; i < bays; i++) for (const [low, up] of corners) g.add(sheet("hallGlass", low, up, from + i * BAY, BAY));
  const glass = g.build();
  glass.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    Object.assign(o.material, { transparent: true, opacity: 0.42, alphaTest: 0.05, depthWrite: false });
    o.castShadow = o.receiveShadow = false;
  });
  group.add(glass);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, high), paintedMaterial("hallFront"));
  front.position.set(0, high / 2 + 0.02, -(from - 0.25));
  front.castShadow = true;
  group.add(front);
}

/** Ulmer Münster mit Hauptturm, Langhaus und Chortürmen; der Hauptturm steht im Ursprung, das Schiff zieht sich nach -z. */
export function minster(b) {
  const st = "#e2d3b2", dk = "#c4b18c", spire = (x, z, y, r, h, n = 8) => {
    b.add("stone", new THREE.ConeGeometry(r, h, n), dk, x, y + h / 2, z);
    for (let i = 1; i < 9; i++) {
      const w = r * (1 - i / 9) + 0.12, yy = y + (h * i) / 9;
      b.cyl("stone", w, w, 0.22, st, x, yy, z);
      for (let k = 0; k < 8; k++) b.box("stone", 0.22, 0.4, 0.22, st, x + Math.cos((k / 8) * 6.283) * (w + 0.12), yy + 0.25, z + Math.sin((k / 8) * 6.283) * (w + 0.12));
    }
    b.ball("stone", r * 0.12 + 0.1, st, x, y + h, z);
    b.box("stone", 0.14, 1.6, 0.14, st, x, y + h + 0.9, z);
    b.box("stone", 0.9, 0.14, 0.14, st, x, y + h + 1.1, z);
  };
  const story = (x, z, w, y, lh) => {
    b.box("stone", w, lh, w, st, x, y + lh / 2, z);
    b.box("stone", w + 0.6, 0.45, w + 0.6, dk, x, y + lh, z);
    for (const e of [-1, 1]) for (const f of [-1, 1]) {
      b.box("stone", 1, lh, 1, dk, x + (e * w) / 2, y + lh / 2, z + (f * w) / 2);
      b.add("stone", new THREE.ConeGeometry(0.55, 2.6, 6), dk, x + (e * w) / 2, y + lh + 1.3, z + (f * w) / 2);
    }
    for (const k of [-1, 0, 1]) for (const [ox, oz, ry] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, 0], [-1, 0, Math.PI / 2]]) {
      const px = x + ox * (w / 2 + 0.03) + (oz ? k * w * 0.28 : 0), pz = z + oz * (w / 2 + 0.03) + (ox ? k * w * 0.28 : 0);
      b.box("matte", w * 0.15, lh * 0.62, 0.12, "#4a4238", px, y + lh * 0.46, pz, 0, ry);
      b.add("matte", new THREE.ConeGeometry(w * 0.106, lh * 0.18, 4).rotateY(Math.PI / 4).scale(1, 1, 0.12), "#4a4238", px, y + lh * 0.86, pz, 0, ry);
    }
  };
  b.box("stone", 11, 2, 11, dk, 0, 0, 0);
  for (let l = 0; l < 4; l++) story(0, 0, 10 * (1 - l * 0.05), l * 8.6, 8.6);
  b.cyl("stone", 3.7, 4, 10, st, 0, 39.4, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.39;
    b.box("matte", 1.3, 7, 0.12, "#4a4238", Math.cos(a) * 3.62, 39.4, Math.sin(a) * 3.62, 0, Math.PI / 2 - a);
    b.box("stone", 0.6, 11, 0.6, dk, Math.cos(a + 0.39) * 3.95, 39.6, Math.sin(a + 0.39) * 3.95);
    b.add("stone", new THREE.ConeGeometry(0.5, 4, 6), dk, Math.cos(a + 0.39) * 3.95, 47, Math.sin(a + 0.39) * 3.95);
  }
  spire(0, 0, 44.4, 3.7, 27);
  b.box("stone", 11, 17, 36, st, 0, 7.5, -23);
  b.gable("roof", 36, 8, 12, "#a5583c", 0, 16, -23, Math.PI / 2);
  for (const s of [-1, 1]) {
    b.box("stone", 6, 9.6, 34, st, s * 8, 3.8, -22);
    b.box("roof", 6.8, 0.4, 34.6, "#a5583c", s * 8, 9.9, -22, 0, 0, -s * 0.42);
    for (let i = 0; i < 9; i++) {
      const z = -6.5 - i * 4;
      b.box("stone", 1, 11.4, 1, dk, s * 11.2, 4.9, z);
      b.add("stone", new THREE.ConeGeometry(0.6, 2.6, 6), dk, s * 11.2, 11.8, z);
      b.beam("stone", [s * 11, 10.4, z], [s * 5.5, 14.8, z], 0.42, dk);
      if (i > 7) continue;
      b.box("matte", 0.1, 5.4, 1.7, "#4a4238", s * 11.04, 4.6, z - 2);
      b.box("matte", 0.1, 3, 1.5, "#4a4238", s * 5.54, 13.4, z - 2);
    }
    for (let l = 0; l < 3; l++) story(s * 5.6, -42, 4.4 * (1 - l * 0.05), l * 8.4, 8.4);
    spire(s * 5.6, -42, 25.2, 2.1, 13);
  }
  b.cyl("stone", 5.2, 5.2, 15, st, 0, 6.5, -42);
  b.add("roof", new THREE.ConeGeometry(5.8, 7, 12), "#a5583c", 0, 17.5, -42);
}

export function createUlm() {
  const group = new THREE.Group(), p = station(), b = new Builder();
  signalBox(p);
  const deck = (x, z, w) => box(x, -0.2, z, w, DECK + 0.2, BAY, z === -24 ? "platformFront" : null, "platformSide", "platformTop");
  for (let z = -24; z <= 24; z += BAY) {
    p.at(-1, AT, 0).add(deck(0, z, DEPTH));
    p.at(1, AT, 0).add(deck(0, z, DEPTH), deck(ISLAND, z, 4));
  }
  p.at(-1, AT, 0).add(box(DEPTH, -0.4, -24, 8.9, DECK + 0.4, 46, "platformFront", null)); // Sockel des Gebäudes
  // Vordach auf dem rechten Bahnsteig
  p.at(1, AT, 0);
  for (let z = -8; z <= 16; z += BAY) p.add(box(1.7, DECK + 3.4, z, 3.3, 0.5, BAY, z === -8 ? "stationValance" : null, "stationValance", null, "stationCanopy"));
  b.box("roof", 3.5, 0.12, 8, "#8b9389", AT + 3.35, DECK + 3.96, 4).box("roof", 3.5, 0.12, 8, "#8b9389", AT + 3.35, DECK + 3.96, -4);
  b.box("roof", 3.5, 0.12, 8, "#8b9389", AT + 3.35, DECK + 3.96, -12).box("roof", 3.5, 0.12, 8, "#8b9389", AT + 3.35, DECK + 3.96, -20);
  for (let z = -8; z <= 24; z += BAY) {
    const zz = -Math.min(23.6, z + 0.4);
    b.cyl("iron", 0.1, 0.14, 3.5, "#5d6a5f", AT + 3.3, DECK + 1.7, zz);
    for (const s of [-1, 1]) b.beam("iron", [AT + 3.3, DECK + 2.6, zz], [AT + 3.3 + s * 1.2, DECK + 3.42, zz], 0.09, "#5d6a5f");
  }
  p.at(-1, EDGE + 3, -34).add(paving(2, 1, 0.05));
  p.at(1, EDGE + 11, 78).add(paving(6, 9, 0.1));
  // Häuser der Altstadt hinter dem Münsterplatz
  for (const [z, x, k] of [[156, 26, 1], [162, 62, 1.05]]) {
    const w = 38 * k, h = 14.7 * k;
    p.at(1, x - w / 2, 0).add(panel("ulmOldTown", w / 2, -0.3, z, w, h));
    b.box("plaster", w * 0.96, h * 0.5, 7, "#d9c8a4", x, h * 0.25 - 0.3, -(z + 3.7));
    b.gable("roof", w * 0.96, h * 0.34, 7.4, "#a5583c", x, h * 0.5 - 0.3, -(z + 3.7));
  }
  group.add(p.build());

  for (const [z, x] of [[-22, -8.7], [20, -7.1], [-20, 7.1], [28, 7.1], [-20, 19.4], [-4, 19.4], [12, 19.4], [28, 19.4]]) lamp(b, x, DECK, -z);
  for (const [x, z] of [[-8.6, -10], [-8.6, 6], [8.9, -2], [8.9, 12]]) bench(b, x, DECK, -z);
  for (const [z, h] of [[-19, 1.7], [-11.5, 1.7], [-5.1, 2.6], [3, 2.6], [9, 1.7], [17, 1.7]]) chimney(b, -(AT + 8.1), DECK + (h > 2 ? 13 : 11), -z, h, 0.85, "#d9c8a4");
  const TRACKS = [AT + 6.7, AT + 11.2, AT + 18.6];
  [[-19, 0, "#8c4a36", 0], [-10.8, 0, "#6d7a56", 0], [-2.6, 0, "#7d6a52", "#4b443d"], [10, 1, "#5f6f78", 0], [18.2, 1, "#8c4a36", "#b3a48a"], [-30, 2, "#7d6a52", 0], [-21.8, 2, "#5f6f78", 0]]
    .forEach(([z, t, color, load]) => wagon(b, TRACKS[t], -(z + 3.6), color, load));
  // Der Münsterplatz: Das Schiff zieht sich vom Gleis weg, wie man es aus dem Zug sieht
  b.at(33, 0, -118, -Math.PI / 2 + 0.25);
  minster(b);
  b.at();
  group.add(b.build());
  hall(group);
  group.add(board("Ulm", -6.4, DECK, 21), board("Ulm", 7, DECK, -25.5));

  const people = [];
  for (const [side, zs] of [[-1, [-16, -9, -3.5, 1, 9, 17]], [1, [-15, -6, 0, 5, 10, 16, 21]]]) zs.forEach((z, i) => people.push([side * (5.5 + ((i * 5) % 4) * 0.4), DECK, -z]));
  return {
    group, people, vents: [],
    seats: [[-8.6, DECK, 10, Math.PI / 2], [8.9, DECK, 2, -Math.PI / 2]],
    trees: [[0, 25, -98, 1], [0, 58, -104, 1.1], [2, 66, -112, 1.1], [0, 70, -128, 1], [0, 19, -146, 0.9], [2, -17, -58, 1], [0, -21, -64, 0.9]]
  };
}

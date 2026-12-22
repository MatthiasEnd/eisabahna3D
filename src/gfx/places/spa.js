/** Jordanbad kurz hinter Biberach: eine Saunalandschaft, durch die der Zug mitten hindurchfährt. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { board, lamp } from "../kit.js";
import { GUESTS } from "../bathers.js";
import { EDGE } from "../land.js";

const DECK = 0.16, SLATE = "#77736c", CONCRETE = "#e6dfcf", WOOD = "#b5814c";

/** Umriss eines Hauses mit Satteldach. */
const outline = (w, eave, ridge) => [[-w / 2, 0], [w / 2, 0], [w / 2, eave], [0, ridge], [-w / 2, eave]].map((p) => new THREE.Vector2(...p));

/** Modernes Saunahaus: verschalter Baukörper, Betonrahmen und Glasfront nach +z, dahinter leuchten die Bänke. */
function pavilion(b, w, eave, ridge, depth) {
  const y = 0.55, k = 0.32;
  b.box("stone", w - 0.7, y + 0.5, depth - 0.7, "#bdb29a", 0, y / 2 - 0.25, -depth / 2);
  b.add("wood", new THREE.ExtrudeGeometry(new THREE.Shape(outline(w, eave, ridge)), { depth: depth - 1.1, bevelEnabled: false }), SLATE, 0, y, -depth);
  // Bretter auf Wänden und Dach
  const slope = Math.hypot(w / 2, ridge - eave), a = Math.atan2(ridge - eave, w / 2);
  for (const s of [-1, 1]) {
    for (let i = 0; i < depth * 2.4; i++) {
      const z = -0.2 - (i / (depth * 2.4)) * (depth - 0.3);
      b.box("wood", 0.05, eave, 0.1, "#6b675f", s * (w / 2 + 0.02), y + eave / 2, z);
      b.box("wood", slope, 0.05, 0.1, "#6b675f", (s * w) / 4, y + (eave + ridge) / 2 + 0.05, z, 0, 0, -s * a);
    }
  }
  const ring = new THREE.Shape(outline(w, eave, ridge)), inner = outline(w - 2 * k, eave - k * 0.4, ridge - k * 1.55).map((p) => new THREE.Vector2(p.x, p.y + k));
  ring.holes.push(new THREE.Path(inner));
  b.add("plaster", new THREE.ExtrudeGeometry(ring, { depth: 1.15, bevelEnabled: false }), CONCRETE, 0, y, -1.1);
  // Innenraum: warmes Holz, Bänke in Stufen, Ofen
  b.add("glow", new THREE.ShapeGeometry(new THREE.Shape(inner)), (x, yy) => new THREE.Color("#c98a48").lerp(new THREE.Color("#7d5a3a"), Math.min(1, Math.max(0, yy / ridge))), 0, y, -0.98);
  for (let i = 0; i < 9; i++) b.box("wood", w - 2 * k, 0.03, 0.04, "#8a5a30", 0, y + k + 0.25 + i * 0.32, -0.95);
  for (const [i, h] of [[0, 0.45], [1, 0.85], [2, 1.25]]) b.box("wood", w * 0.46, 0.09, 0.3, "#e0ad6c", w * 0.14, y + k + h, -0.5 - i * 0.16);
  b.cyl("iron", 0.26, 0.26, 0.75, "#3f3d3b", -w * 0.27, y + k + 0.37, -0.65);
  const frame = "#9a5a2c", h1 = y + k + (eave - k) * 0.72, z = -0.3;
  for (const x of [-w * 0.2, w * 0.2]) b.box("wood", 0.1, h1 - y - k, 0.1, frame, x, (h1 + y + k) / 2, z);
  b.box("wood", w - 2 * k, 0.12, 0.12, frame, 0, h1, z);
  b.box("wood", 0.1, y + ridge - k * 0.6 - h1, 0.1, frame, 0, (y + ridge - k * 0.6 + h1) / 2, z);
  b.box("wood", w - 2 * k, 0.1, 0.12, frame, 0, y + k + 0.04, z);
}

/** Zwei Pavillons mit niedrigem Verbindungsbau; mirror setzt den kleinen auf die andere Seite. */
function sauna(b, x, z, ry, mirror) {
  const place = (dx, dz, turn) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    b.at(x + dx * c + dz * s, 0, z - dx * s + dz * c, ry + turn);
  };
  place(0, 0, 0);
  pavilion(b, 5.4, 3, 6, 8);
  place(mirror * 6.3, -3.2, -mirror * 0.16);
  pavilion(b, 4, 2.7, 5, 6);
  place(mirror * 3.6, -2.4, 0);
  b.box("plaster", 2.6, 2.9, 4, CONCRETE, 0, 1.6, -2);
  b.box("wood", 1.3, 2.2, 0.08, "#8a4f28", 0, 1.65, 0.02);
  b.box("glow", 1, 1.6, 0.1, "#d9a765", 0, 1.8, 0.03);
  for (const [i, w] of [[0, 2.4], [1, 2]]) b.box("stone", w, 0.2 + i * 0.2, 0.5, "#c9bfa9", 0, 0.1 + i * 0.1, 1 - i * 0.45);
  b.at();
  return [x, 6.7, z - 4];
}

function pool(b, side, x, z, w, l) {
  const cx = side * (x + w / 2), cz = -(z + l / 2);
  for (const s of [-1, 1]) {
    b.box("wood", 0.7, 0.5, l, WOOD, cx + s * (w / 2 - 0.35), 0, cz);
    b.box("wood", w - 1.4, 0.5, 0.7, WOOD, cx, 0, cz + s * (l / 2 - 0.35));
  }
  b.box("gloss", w - 1.4, 0.3, l - 1.4, (px, py, pz) => (Math.sin(px * 5 + pz * 3) > 0.3 ? "#a9d3d0" : "#86bbbb"), cx, 0.02, cz);
  for (let i = 0; i < 26; i++) b.box("gloss", 0.5 + ((i * 7) % 5) * 0.16, 0.012, 0.035, "#dcefe9", cx + (((i * 37) % 100) / 100 - 0.5) * (w - 2.4), 0.178, cz + (((i * 61) % 100) / 100 - 0.5) * (l - 2));
  b.cyl("metal", 0.03, 0.03, 0.9, "#c9c7c2", cx - 0.3, 0.6, cz + l / 2 - 0.5).cyl("metal", 0.03, 0.03, 0.9, "#c9c7c2", cx + 0.3, 0.6, cz + l / 2 - 0.5);
  return { cx, cz };
}

function lounger(b, x, z) {
  for (const s of [-1, 1]) for (const e of [-0.7, 0.6]) b.box("wood", 0.08, 0.34, 0.08, "#8b6239", x + s * 0.27, 0.12, z + e);
  for (let i = 0; i < 7; i++) b.box("wood", 0.66, 0.05, 0.14, WOOD, x, 0.32, z + 0.8 - i * 0.18);
  b.box("wood", 0.66, 0.05, 0.75, WOOD, x, 0.52, z - 0.72, 0.6);
  b.box("matte", 0.6, 0.05, 0.9, "#f1e8d2", x, 0.37, z + 0.3);
}

export function createSpa() {
  const group = new THREE.Group(), b = new Builder(), guests = [], vents = [], L = -1, R = 1;
  const guest = (kind, arg, side, off, at, turn, y = 0) => {
    const g = GUESTS[kind](arg);
    g.root.position.set(side * (EDGE + off), y, -at);
    g.root.scale.setScalar(1.08);
    g.root.rotation.y = g.turn = turn;
    group.add(g.root);
    guests.push({ g, phase: guests.length * 2.3 });
  };
  /** Zwei im Gespräch: Beide wenden sich halb einander und halb dem Zug zu. */
  const pair = (left, right, side, off, at, y = 0) => {
    guest(left, 1, side, off - 0.42, at, 0.42 + side * -0.12, y);
    guest(right, -1, side, off + 0.42, at + 0.1, -0.42 + side * -0.12, y);
  };
  const deck = (side, off, at, w, l) => {
    for (let i = 0; i < l / 0.24; i++) b.box("wood", w, 0.4, 0.22, i % 3 ? WOOD : "#a5733f", side * (EDGE + off + w / 2), DECK - 0.2, -(at + 0.12 + i * 0.24));
  };
  const logs = (side, off, at) => {
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) b.cyl("wood", 0.115, 0.115, 0.95, i % 2 ? "#c79a62" : "#a9794a", side * (EDGE + off + 0.15 + i * 0.23), 0.1 + j * 0.225, -(at + 0.5), Math.PI / 2);
    for (const k of [0, 1.6]) b.box("wood", 0.08, 1.3, 1, "#7b5232", side * (EDGE + off + k), 0.6, -(at + 0.5));
  };
  const bucket = (side, off, at) => {
    const x = side * (EDGE + off);
    b.cyl("wood", 0.17, 0.14, 0.27, "#a9743f", x, 0.13, -at).cyl("iron", 0.172, 0.166, 0.03, "#5a534c", x, 0.2, -at).beam("wood", [x, 0.2, -at], [x + 0.16, 0.5, -at], 0.03, "#c29a63");
  };
  const steam = (at, size) => vents.push({ parent: group, at, kind: "steam", size });

  // Plausch auf dem Holzdeck, gegenüber wedelt der Saunameister
  deck(L, 2.2, 11, 5.6, 5);
  pair("teller", "listener", L, 5.6, 14, DECK);
  pair("shawl", "carrier", L, 3.2, 12.6, DECK);
  guest("master", 0, R, 2.4, 15, -0.35);
  bucket(R, 1.5, 14.6);
  steam(sauna(b, 10.8, -24, -0.35, 1), 0.9);
  logs(R, 1.8, 28.5);
  guest("carrier", -0.4, L, 2.6, 25, 0.35);
  steam(sauna(b, -11, -33, 0.35, -1), 0.9);
  logs(L, 2.2, 38);
  // Becken mit Liegen
  for (const [side, off, at] of [[R, 5, 40], [L, 5.2, 47]]) {
    const { cx, cz } = pool(b, side, EDGE + off, at, 6.4, 9.5);
    for (const [dx, dz] of [[-1.4, 2.5], [1.2, 0.6], [-0.6, -1.4], [1.5, -2.9]]) steam([cx + dx, 0.4, cz + dz], 0.7);
    for (let i = 0; i < 3; i++) lounger(b, side * (EDGE + off - 1.7), -(at + 1.6 + i * 3));
  }
  // Zwei Köpfe im warmen Wasser
  pair("storyteller", "listener", R, 7.6, 44.5, -1.12);
  pair("storyteller", "listener", R, 3.2, 52);
  pair("shawl", "carrierGrey", L, 3, 59.5);
  guest("master", 0, R, 2.5, 61, -0.35);
  bucket(R, 1.6, 60.5);
  steam(sauna(b, 11, -68, -0.35, 1), 0.9);
  steam(sauna(b, -10.8, -68, 0.35, -1), 0.9);
  deck(R, 1.8, 78, 5.4, 5);
  pair("shawl", "carrier", R, 4, 80, DECK);
  logs(L, 2, 74);
  guest("carrierGrey", 0.4, L, 2.6, 81, 0.35);
  steam(sauna(b, 25, -50, -0.4, 1), 0.9);
  steam(sauna(b, -25, -58, 0.4, -1), 0.9);
  // Kieswege vor den Häusern
  for (const [x, z, w, l] of [[8, -20, 6, 3], [-8, -29, 6, 3], [8, -64, 6, 3], [-8, -64, 6, 3]]) b.box("stone", w, 0.3, l, "#d9cba8", x, -0.12, z);
  // Laternen stehen hinter den Gästen und näher am Gleis, so verdecken sie niemanden
  for (const [side, at] of [[R, 20], [L, 30.5], [L, 63.5], [R, 65], [R, 86], [L, 86]]) lamp(b, side * (EDGE + 0.9), 0, -at, 2.7);
  group.add(b.build(), board("Jordanbad", 6.6, 0, -1.5, 3));

  return {
    group, vents,
    trees: [
      [4, 10, -2, 1.2], [4, 12.5, -2.5, 1.3], [4, 15, -2, 1.2], [4, -10, -2.5, 1.2], [4, -12.5, -3, 1.3], [4, -15, -2, 1.2], [5, 7.6, -3, 1], [5, -7.4, -4, 1],
      [2, 17, -37, 0.9], [2, -23, -32, 1], [3, -18, -53, 0.9], [2, 22, -62, 0.9], [0, -19, -84, 0.9], [2, 14, -86, 0.95],
      [5, -7.4, -90, 1], [5, 7.8, -91, 1.1], [4, 11, -93, 1.2], [4, 14, -93, 1.3], [4, -11, -93, 1.2], [4, -14, -93, 1.3]
    ],
    update(t, near) {
      if (near) for (const { g, phase } of guests) g.animate(t + phase);
    }
  };
}

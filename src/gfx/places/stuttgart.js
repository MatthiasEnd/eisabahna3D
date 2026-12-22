/** Schtuegert: links der Hauptbahnhof von Paul Bonatz mit dem drehenden Stern, ringsum die Großbaustelle „Stuttgart 21“. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { Painted, box } from "../painted.js";
import { board, plank, stack, crate, barrel, trestle, heap, wagon, lantern } from "../kit.js";
import { crane, ram, tower, hut, shed, stores, gate, gallows, barrow } from "./works.js";
import { house, WALLS, ROOFS } from "../houses.js";
import { EDGE } from "../land.js";
import { rng } from "../noise.js";

const HALL_AT = 78; // Hallenbogen: So weit vorne passt der Turm mit Stern bei der Abfahrt ganz ins Bild
const OFF = EDGE + 22;
const WING = 10.4, TOWER = 25;

function hauptbahnhof(group) {
  const p = new Painted(-1, OFF, HALL_AT);
  const canopy = (x, y, z, w, l) => box(x, y, z, w, 0.42, l, "hbfCanopy", "hbfCanopy", null, "hbfCanopyUnder");
  p.add(
    box(11.8, 0, 0, 11, 14.5, 26, "hbfHall", "hbfHallSide"), canopy(13.1, 1.96, -2.4, 7.8, 2.4),
    box(8.4, 0, 1.5, 3.4, WING, 5, "hbfCorner", "hbfCornerSide"),
    box(0, 0, 6.5, 8.4, WING, 24, "hbfWing", "hbfWingSide"),
    box(-0.6, 0, 30.5, 6.5, TOWER, 6.5, "hbfTower", "hbfTowerSide"), canopy(-2.6, 1.86, 31.6, 2, 5.3),
    box(0, TOWER, 31.1, 5.3, 0.9, 5.3, "hbfParapet", "hbfParapet"),
    box(1.4, 0, 37, 8, 7, 9, null, "hbfLinkSide"),
    box(-0.4, 0, 46, 6, 7, 10, "hbfEnd", "hbfEndSide"),
    box(22.8, 0, 3.5, 18, 7, 8, "hbfNorth", null)
  );
  // Flache Dächer und Sockel schließen die Körper oben und im Boden
  const b = new Builder();
  for (const [x, z, w, l, h] of [[11.8, 0, 11, 26, 14.5], [8.4, 1.5, 3.4, 5, WING], [0, 6.5, 8.4, 24, WING], [-0.6, 30.5, 6.5, 6.5, TOWER], [1.4, 37, 8, 9, 7], [-0.4, 46, 6, 10, 7], [22.8, 3.5, 18, 8, 7]]) {
    for (let i = 0; i < Math.ceil(l / 6); i++) {
      const n = Math.ceil(l / 6), cz = -(HALL_AT + z + ((i + 0.5) / n) * l);
      b.box("stone", w + 0.24, 0.3, l / n, "#cdbf9f", -(OFF + x + w / 2), h + 0.06, cz);
      b.box("stone", w + 0.2, 1.2, l / n, "#bcae90", -(OFF + x + w / 2), -0.35, cz);
    }
  }
  group.add(p.build(), b.build());

  // Der Stern dreht sich auf dem Turm
  const star = new THREE.Group(), s = new Builder();
  s.add("metal", new THREE.TorusGeometry(1.42, 0.13, 10, 48), "#e4e3df", 0, 1.75, 0);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const ray = new THREE.ConeGeometry(0.3, 1.45, 4).scale(1, 1, 0.55).translate(0, 0.7, 0).rotateZ(a - Math.PI / 2);
    s.add("metal", ray, "#efeeea", 0, 1.75, 0);
  }
  s.cyl("iron", 0.1, 0.16, 0.5, "#8d8a84", 0, 0.15, 0);
  star.add(s.build());
  star.position.set(-(OFF + 2.65), TOWER + 0.9, -(HALL_AT + 33.7));
  group.add(star);
  return star;
}

export function createStuttgart() {
  const group = new THREE.Group(), b = new Builder(), moving = [], vents = [];
  const star = hauptbahnhof(group);
  const set = (make, at, x, ry = 0, scale = 1) => {
    const part = make();
    part.root.position.set(x, 0, -at);
    part.root.rotation.y = ry;
    part.root.scale.setScalar(scale);
    group.add(part.root);
    if (part.update) moving.push({ update: part.update, phase: at * 0.37 });
    vents.push(...(part.vents || []));
  };
  const L = -1, R = 1;
  const drums = (side, x, z) => {
    crate(b, side, x + 1.5, 0, z + 0.9, 1.1, 0.95);
    for (const [dx, dz] of [[1, 0.75], [0.35, 0.5], [0.72, 0.05]]) barrel(b, side * (x + dx), 0, -(z + dz));
  };
  const crates = (side, x, z) => {
    crate(b, side, x + 1.25, 0, z + 0.5, 1, 0.85);
    crate(b, side, x, 0, z + 0.1, 1.1, 0.95);
    crate(b, side, x + 0.55, 0.95, z + 0.35, 0.8, 0.65);
    lantern(b, side * (x + 0.28), 0.95, -(z + 0.4), 1.1);
  };
  const barriers = (side, x, z) => {
    trestle(b, side * (x + 1), -z);
    trestle(b, side * (x + 1.3), -(z + 2.6));
  };
  const girders = (side, x, z) => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const cx = side * (x + 0.25 + i * 0.42), cy = 0.2 + j * 0.3;
      b.box("iron", 0.05, 0.24, 5.2, "#86604e", cx, cy, -(z + 2.6));
      for (const e of [-1, 1]) b.box("iron", 0.26, 0.04, 5.2, "#94705d", cx, cy + e * 0.12, -(z + 2.6));
    }
    for (const k of [0.6, 4.6]) b.box("wood", 2.2, 0.12, 0.16, "#7b5d3f", side * (x + 1.1), 0.03, -(z + k));
  };

  // Rechts: Einfahrt, Bauleitung, Lager und schweres Gerät
  drums(R, 8.6, 1.5);
  set(gate, 9, 9.6);
  gallows(b, 5.7, -24, R);
  crates(R, 6.2, 27);
  girders(R, 9.5, 21);
  set(hut, 38, 15.6, -0.35);
  heap(b, 7.6, -44, 1.3, "#b7aa92", 11);
  set(stores, 47, 12.4, -0.3);
  gallows(b, 5.7, -50, R);
  barriers(R, 5.2, 53);
  set(crane, 63, 15.5, -0.55);
  stack(b, R, 5.6, 60, 2, 1.1, 4.6);
  set(shed, 73, 11.2, -0.35);
  barrow(b, 6.6, -76, 0.6);
  set(tower, 86, 15, -0.3);
  stack(b, R, 5.8, 86, 1.5, 1, 2.8, { color: "#8a6a4a", thick: 0.22 });
  set(ram, 100, 13.6, -0.25);
  crates(R, 5.9, 105);
  heap(b, 8.6, -114, 1.6, "#b7aa92", 12);
  set(tower, 58, 33, -0.2, 0.9);
  set(crane, 92, 36, -2.4);
  set(ram, 122, 33, 0.3);
  // Links: zwei Nebengleise, dahinter die Baugrube vor dem Hauptbahnhof. Hier bleibt es niedrig, damit der Bau frei zu sehen ist
  crates(L, 5.3, 12);
  barriers(L, 5, 30);
  stack(b, L, 5.3, 41, 1.4, 1, 2.7, { color: "#8a6a4a", thick: 0.22 });
  heap(b, -19.5, -33, 1.7, "#b7aa92", 13);
  stack(b, L, 17, 42, 2.4, 1.2, 4.4);
  gallows(b, -16.4, -39, L);
  drums(L, 17.5, 52);
  crates(L, 5.4, 58);
  heap(b, -20.5, -61, 1.4, "#b7aa92", 14);
  heap(b, -18, -64, 1, "#c2b291", 15);
  barriers(L, 5, 70);
  girders(L, 17.4, 66);
  heap(b, -20, -82, 1.6, "#b7aa92", 16);
  stack(b, L, 5.4, 92, 1.3, 1.1, 3.6);
  set(ram, 101, -20.5, 0.3);
  barrow(b, -17.5, -92, -0.5);
  set(crane, 128, -20, 0.5);
  gallows(b, -5.7, -124.5, L);
  // Abgestellte Wagen auf den Nebengleisen
  const [near, far] = [-EDGE - 5.2, -EDGE - 8.9];
  [["#8c4a36", 0], ["#6d7a56", "#4b443d"], ["#7d6a52", 0]].forEach(([c, load], i) => wagon(b, near, -(94 + i * 8.2), c, load));
  [["#5f6f78", "#b3a48a"], ["#8c4a36", 0]].forEach(([c, load], i) => wagon(b, far, -(62 + i * 8.2), c, load));
  // Die Stadt rückt von beiden Seiten an die Baustelle heran
  const r = rng(21);
  for (let i = 0; i < 9; i++) {
    b.at(-60 - (i % 3) * 1.5, -0.4, 16 - i * 10.4, Math.PI / 2);
    if (i < 8) house(b, 9.4, 7.5, 8.4 + (i % 2) * 2.4, 3, WALLS[(i * 3) % 4], ROOFS[i % 3], r);
    b.at(55 + (i % 2) * 2, -0.4, -4 - i * 16, -Math.PI / 2);
    house(b, 11, 7.5, 8 + ((i + 1) % 3) * 1.6, 3, WALLS[(i * 3 + 1) % 4], ROOFS[(i + 1) % 3], r);
  }
  b.at();
  group.add(b.build());

  group.add(board("Schtuegert", -6.6, 0, -8, 2.6));
  const exit = plank(["Stuttgart 21"], 6.2, 2.7, -121, 2.3, 1.15, { paper: "#e5bd55", stroke: "rgba(170,52,38,0.75)" });
  const warn = plank(["BAUSTELLE"], 6.3, 1.9, 26, 1.7, 0.5);
  const posts = new Builder().cyl("iron", 0.07, 0.07, 3.6, "#8d8a84", 6.2, 1.55, -121.1).box("wood", 0.14, 2.4, 0.14, "#8b6b4a", 6.3, 0.9, 25.9);
  heap(posts, 6.2, -121, 0.4, "#b7aa92", 17);
  trestle(posts, 6.6, 26.8);
  group.add(exit, warn, posts.build());

  return {
    group, vents,
    update(t) {
      star.rotation.y = t * 0.4;
      for (const m of moving) m.update(t + m.phase);
    }
  };
}

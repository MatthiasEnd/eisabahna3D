/** Durlesbach: der kleine Bahnhof links am Gleis, dahinter in der Ferne das Kloster Reute auf seinem Hügel. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { Painted, box, sheet, ramp, panel } from "../painted.js";
import { board, bench, chimney, lamp, crate, barrel } from "../kit.js";
import { EDGE, REUTE_AT, STOPS, groundHeight } from "../land.js";

const B = 0.14, EAVE = B + 3.6, OFF = EDGE + 1.4, AT = -6;

function station(b) {
  const p = new Painted(-1, OFF, AT);
  for (let i = 0; i < 4; i++) p.add(box(-1.1, -0.3, -5 + i * 6.5, 11, B + 0.3, 6.5, i ? null : "platformFront", "platformSide", "platformTop"));
  const wall = (img, x, z, l, y, h) => sheet(img, [x, y], [x, y + h], z, l);
  p.add(
    // Güterschuppen mit weitem Vordach
    box(0.7, B, 16, 6, 2.7, 4.6, null, "dbShed"), box(0.7, B, 20.55, 6, 2.7, 0.05, "dbPlain", null),
    sheet("dbRoofMain", [-0.9, B + 2.4], [4.4, B + 5.4], 15.7, 5.2), sheet("dbRoofMain", [8.6, B + 2.4], [4.4, B + 5.4], 15.7, 5.2),
    // Haupthaus: Giebel mit Schindeln, Obergeschoss zum Gleis
    box(1, B, 3.3, 7, 6.1, 13, "dbPlain", null), wall("dbUpper", 1, 3.3, 5.7, B + 4.4, 1.8), wall("dbCross", 8, 3.3, 13, B, 6.1),
    sheet("dbRoofMain", [0.5, B + 5.95], [4.4, B + 11.85], 3.2, 9.1), sheet("dbRoofMain", [8.4, B + 5.95], [4.5, B + 11.85], 3.2, 13),
    box(0.5, B + 5.8, 3.2, 1.2, 0.1, 5.8, null, null, null, "hbfCanopyUnder"),
    panel("dbGable", 4.45, B + 3.4, 3.3, 8.9, 8.7),
    // Querbau mit Giebel zum Gleis, davor der verglaste Windfang
    box(0, B + 3.4, 9, 1.05, 2.55, 0.05, "dbPlain", null), ramp("dbRoofCross", -0.4, 4.8, [8.6, B + 5.95], [13.3, B + 11.75]), ramp("dbRoofCross", -0.4, 4.8, [17.4, B + 5.95], [13.3, B + 11.75]),
    sheet("dbCross", [0, B], [0, B + 11.8], 8.9, 8),
    box(-0.75, B, 9.15, 0.75, 1.95, 1.6, "dbPorchFront", "dbPorchSide"),
    // Vorbau mit Schriftzug, Laubengang und Walmdach
    box(-0.4, EAVE - 0.05, -0.4, 8.6, 0.05, 9.5, null, null, null, "hbfCanopyUnder"),
    box(0, B, 0, 7.8, 3.6, 9, "dbFront", "dbArcade"),
    ramp("dbRoofFront", -0.4, 8.6, [-0.4, EAVE], [3.3, EAVE + 2.9]),
    sheet("dbRoofSide", [-0.4, EAVE], [3, EAVE + 2.9], -0.4, 9.5), sheet("dbRoofSide", [8.2, EAVE], [4.8, EAVE + 2.9], -0.4, 9.5)
  );
  for (const z of [17, 20]) b.beam("wood", [-(OFF + 0.7), B + 1.6, -(AT + z)], [-(OFF - 0.5), B + 2.5, -(AT + z)], 0.13, "#7b5232");
  chimney(b, -(OFF + 4.5), B + 11.4, -(AT + 7.9), 1.5, 0.75);
  chimney(b, -(OFF + 3.4), EAVE + 2.6, -(AT + 2.9), 1.1, 0.5);
  return p.build();
}

// Gebäude des Klosters: Bild, Breite, Höhe, Mitte vom gleisnahen Rand, Tiefe, Bautiefe und Höhe des Baukörpers dahinter
const REUTE = [
  ["reuteChurch", 81.8, 35.07, 79.83, 14, 12], ["reuteConvent", 37.2, 18.8, 18.37, 11, 10], ["reuteHospital", 70.7, 22.67, 98.6, 3, 8],
  ["reuteChapel", 37.2, 25, 39.03, 0, 7], ["reuteFarm", 35.7, 15.8, 149.47, -2, 7]
];

/** Das Kloster in eigener Gruppe, weil es viel weiter zu sehen ist als der Bahnhof. Ursprung bei REUTE_AT. */
export function createReute() {
  const p = new Painted(-1, 46, 0);
  for (const [img, w, h, x, z] of REUTE) p.add(panel(img, x, groundHeight(-(46 + x), REUTE_AT + z) - 0.35, z, w, h));
  const group = p.build(), oak = [3, 53, 128, 167, -6, 76, 112], other = [12, 22, 60, 68, 86, 104, 142, 173, -11];
  const tree = (kind, x, i) => {
    const z = -(6 + (i * 7) % 9);
    return [kind, -(46 + x), -z, 1.2 + ((i * 3) % 5) * 0.12];
  };
  const trees = [...oak.map((x, i) => tree(0, x, i)), ...other.map((x, i) => tree(i % 3 ? 1 : 3, x, i + 3))].map(([k, x, z, s]) => [k, x, z, s, groundHeight(x, REUTE_AT - z) - 0.2]);
  return { group, trees, vents: [] };
}

export function createDurlesbach() {
  const group = new THREE.Group(), b = new Builder();
  group.add(station(b));
  bench(b, -(OFF - 0.35), B, 2.6);
  lamp(b, -(OFF - 0.5), B, -14.2, 3);
  crate(b, -1, OFF - 0.6, B, 9.6, 0.9, 0.7);
  crate(b, -1, OFF - 0.4, B + 0.7, 9.8, 0.6, 0.45);
  barrel(b, -(OFF - 0.3), B, -11.6);
  // Rechts nur ein schmaler Bahnsteig mit dem Ortsschild
  for (let i = 0; i < 5; i++) b.box("stone", 2.4, 0.6, 5, "#c9b893", 6.1, -0.02, 8 - i * 5);
  b.box("stone", 0.3, 0.08, 25, "#e9dcba", 5.05, 0.3, -2);
  lamp(b, 6.6, 0.28, 7, 3);
  lamp(b, 6.6, 0.28, -11, 3);
  group.add(b.build(), board("Durlesbach", 7, 0.28, -7.5, 3), board("Durlesbach", -6.6, 0, 13.5, 3));
  const smoke = { parent: group, at: [-(OFF + 4.5), B + 13, -(AT + 7.9)], kind: "smoke", size: 0.5 };
  return {
    group, vents: [smoke],
    people: [[-5.2, B, 4.6], [-5.4, B, 7.8], [5.7, 0.28, 3], [6.2, 0.28, 0.2], [5.8, 0.28, -4.4]],
    seats: [[-(OFF - 0.35), B, 2.6, Math.PI / 2]],
    trees: [[0, -17, 12, 1], [1, -14, -24, 1], [3, -21, -20, 1.1], [3, 13, -8, 1], [0, 15, 6, 0.9]]
  };
}

export const REUTE_FROM_STOP = REUTE_AT - STOPS[3];

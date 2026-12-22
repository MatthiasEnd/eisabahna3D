/** Meckebeure: das Empfangsgebäude links am Gleis und gegenüber der Bahnsteig mit seinem Dach aus Stahl. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { Painted, box, sheet, ramp, panel } from "../painted.js";
import { board, bench, chimney, lamp } from "../kit.js";
import { EDGE } from "../land.js";

const B = 0.3, APRON = 3.3, AT = -9, OFF = EDGE + 0.8, MAIN = 8.65;
const HOUSE = OFF + APRON; // Hauswand

function house(b) {
  const p = new Painted(-1, HOUSE, AT), pair = (img, low, high, z, l, mid) => [sheet(img, low, high, z, l), sheet(img, [2 * mid - low[0], low[1]], [2 * mid - high[0], high[1]], z, l)];
  const soffit = (x, y, z, w, l) => box(x, y, z, w, 0.02, l, null, null, null, "hbfCanopyUnder");
  for (let i = 0; i < 5; i++) p.add(box(-APRON, -0.3, -5 + i * 8, 16.4, B + 0.3, 8, i ? null : "platformFront", "platformSide", "platformTop"));
  p.add(
    // Niedriger Flügel am fernen Ende
    pair("mbWingRoof", [-0.4, B + 3.3], [4.2, B + 7.6], 19.8, 7.8, 4.6), sheet("dbPlain", [0.02, B + 3.3], [0.02, B + 4.1], 0, 19.9), sheet("mbGround", [0, B], [0, B + 3.38], 0, 27.2), sheet("mbGround", [9.2, B], [9.2, B + 3.38], 0, 27.2),
    // Haupthaus
    sheet("mbMainSide", [0, B + 3.7], [0, B + 8.3], MAIN, 11.25), sheet("mbMainSide", [11.9, B + 3.4], [11.9, B + 8.3], MAIN, 11.25), soffit(-0.4, B + 8.06, MAIN - 0.2, 0.9, 11.8),
    pair("mbMainRoof", [-0.42, B + 8.02], [6, B + 14.5], MAIN - 0.2, 11.85, 5.97), ramp("mbMainHip", 2.55, 6.85, [MAIN - 0.2, B + 11.15], [MAIN + 2, B + 14.5]),
    // Querbau mit Giebel zum Gleis
    ramp("mbCrossRoof", -0.42, 4.42, [12.35, B + 7.85], [15.75, B + 12.45]), ramp("mbCrossRoof", -0.42, 4.42, [18.6, B + 7.85], [15.75, B + 12.45]), sheet("mbCrossHip", [-0.46, B + 10.9], [0.9, B + 12.45], 14.5, 2.6),
    sheet("mbCrossGable", [-0.44, B + 7.4], [-0.44, B + 11.3], 12.2, 6.5),
    panel("mbMainGable", 5.95, B + 4.2, MAIN, 12.9, 7.2), box(0, B + 3.3, MAIN + 0.04, 11.9, 1.1, 0.02, "dbPlain", null),
    sheet("mbCanopy", [-2.6, B + 3.1], [0, B + 4], 8.5, 11.8), box(-2.6, B + 3.08, 8.5, 2.6, 0.02, 11.8, null, null, null, "hbfCanopyUnder"),
    // Vorbau mit Walmdach, Anbau mit den vielen Fenstern
    soffit(-0.15, B + 3.95, 0, 0.9, 8.6), pair("mbAnnexRoof", [-0.17, B + 3.95], [4.4, B + 8.2], -0.1, 8.75, 4.5),
    soffit(-2.8, B + 2.5, 2.7, 0.7, 5), sheet("mbBayRoof", [-2.8, B + 2.45], [-0.1, B + 4.02], 2.7, 5.1), box(-2.4, B, 2.9, 2.4, 2.5, 4.3, null, "mbBaySide"),
    panel("mbBayFront", -1.2, B, 2.9, 2.4, 3.73), ramp("mbAnnexHip", 2.65, 3.45, [-0.1, B + 6.72], [1.5, B + 8.2]),
    panel("mbAnnexGable", 4.5, B, 0, 9.6, 6.95), panel("mbSign", -2.35, B + 2.35, 2.6, 2.45, 2)
  );
  const X = (x) => -(HOUSE + x), Z = (z) => -(AT + z);
  for (const z of [19.2, 16.2, 13.2, 10.2]) {
    b.beam("wood", [X(0), B + 2.3, Z(z)], [X(-1.7), B + 3.3, Z(z)], 0.13, "#7b5232");
    b.beam("wood", [X(-0.06), B + 2.1, Z(z)], [X(-0.06), B + 3.7, Z(z)], 0.16, "#7b5232");
  }
  b.beam("wood", [X(-2.6), B + 3.1, Z(8.5)], [X(0), B + 4, Z(8.5)], 0.17, "#7b5232");
  chimney(b, X(5.2), B + 13.8, Z(13.2), 2.3, 1);
  chimney(b, X(6), B + 14.1, Z(16.6), 1.1, 0.7);
  chimney(b, X(4.4), B + 7.8, Z(4.6), 1.1, 0.6);
  return p.build();
}

/** Bahnsteigdach: drei Stahlrahmen tragen ein hohes, schräges Dach und zwei niedrige daneben. */
function shelter(group, b) {
  const at = EDGE + 0.5, p = new Painted(1, at, -3), D = B, X = 0.9, steel = "#66706a", low = (x, y) => sheet("mbShelterLow", [x + 2.8, y - 0.12], [x, y], -0.8, 13.6);
  for (let i = 0; i < 3; i++) p.add(box(0, -0.3, -5 + i * 8, 8.8, D + 0.3, 8, i ? null : "platformFront", "platformSide", "platformTop"));
  p.add(low(X + 4.9, D + 3.35), low(X + 0.3, D + 3.55), sheet("mbShelterTop", [X + 6.2, D + 4.2], [X + 0.6, D + 5.05], -0.8, 13.6), sheet("mbShelterGutter", [X + 0.6, D + 5], [X + 0.6, D + 5.17], -0.8, 13.6), sheet("mbShelterGutter", [X + 0.28, D + 3.42], [X + 0.28, D + 3.64], -0.8, 13.6));
  for (const z of [0, 6, 12]) p.add(panel("mbShelterFrame", X + 3.15, D - 0.02, z, 6.3, 5.5));
  group.add(p.build());
  // Die Rahmen sind gemalt, ihre Stützen und Träger bekommen Tiefe
  for (const z of [0, 6, 12]) {
    b.beam("iron", [at + X + 0.6, D + 4.98, 3 - z], [at + X + 6.2, D + 4.14, 3 - z], 0.14, steel);
  }
  for (const [x, y] of [[X + 0.6, D + 5], [X + 6.2, D + 4.12], [X + 0.35, D + 3.5], [X + 7.6, D + 3.2]]) for (let i = 0; i < 3; i++) b.box("iron", 0.1, 0.14, 4.54, steel, at + x, y, 3.8 - 2.27 - i * 4.54);
}

export function createMeckenbeuren() {
  const group = new THREE.Group(), b = new Builder();
  group.add(house(b));
  shelter(group, b);
  lamp(b, EDGE + 6.1, B, 9.7);
  lamp(b, EDGE + 3.9, B, -14);
  lamp(b, -(OFF + 0.5), B, -22);
  bench(b, EDGE + 5.2, B, -2.6);
  bench(b, -(HOUSE - 0.5), B, -13);
  group.add(b.build(), board("Meckebeure", EDGE + 3.4, B, 9.6), board("Meckebeure", -(OFF + 2.7), B, -19.5));
  const people = [[-6, 9], [-5.8, 2.4], [-6.3, -3], [-5.7, -7.5], [-6, -15.5], [5.6, 4], [6.2, 0.5], [5.7, -5], [6.3, -10.5]].map(([x, z]) => [x, B, z]);
  return {
    group, people, seats: [[EDGE + 5.2, B, -2.6, -Math.PI / 2], [-(HOUSE - 0.5), B, -13, Math.PI / 2]],
    vents: [{ parent: group, at: [-(HOUSE + 5.2), B + 16.3, -(AT + 13.2)], kind: "smoke", size: 0.5 }],
    trees: [[1, -26, 14, 1.1], [0, -27, -26, 1], [1, 18, 12, 1.1], [1, 18, -14, 1.1], [1, 24, 0, 1.1]]
  };
}

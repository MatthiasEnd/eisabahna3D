/** Biberach: rechts das große Empfangsgebäude, links ragt die Stadtpfarrkirche St. Martin über die Dächer. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { Painted, box, sheet, ramp, panel } from "../painted.js";
import { lamp, board, bench, chimney } from "../kit.js";
import { house } from "../houses.js";
import { rng } from "../noise.js";
import { EDGE } from "../land.js";

const B = 0.3, APRON = 4.2, W = 12.1, L = 34.4, OUT = 0.65;
const EAVE = B + 11.35, RIDGE = EAVE + 6.75, X = APRON, MID = X + W / 2, ANNEX = 13.9, LOW = B + 3.5;
const AT = EDGE + 0.5, HOUSE = -8;

/** St. Martin: quadratischer Turm mit Uhr, darüber das achteckige Geschoss mit grüner Haube; das Schiff zieht sich nach -z. */
function church(b) {
  const wall = "#efe3c8", trim = "#b9a27c", dark = "#463d34", green = "#6f9382", tile = "#a5583c";
  b.box("plaster", 7, 26, 7, wall, 0, 12, 0);
  b.box("stone", 7.6, 1.6, 7.6, trim, 0, 0.3, 0);
  for (const y of [8, 16, 24.6]) b.box("stone", 7.5, 0.4, 7.5, trim, 0, y, 0);
  for (const e of [-1, 1]) for (const f of [-1, 1]) for (let i = 0; i < 25; i++) b.box("stone", i % 2 ? 1.1 : 0.7, 0.9, i % 2 ? 0.7 : 1.1, trim, e * 3.25, 0.6 + i, f * 3.25);
  for (const [x, z, ry] of [[0, 3.53, 0], [3.53, 0, 1.571], [-3.53, 0, 1.571]]) {
    for (const k of [-0.8, 0.8]) {
      b.box("matte", 1.1, 3, 0.1, dark, x + (x ? 0 : k), 21.6, z + (x ? k : 0), 0, ry);
      b.cyl("matte", 0.55, 0.55, 0.1, dark, x + (x ? 0 : k), 23.1, z + (x ? k : 0), x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0);
    }
    b.cyl("gloss", 1.35, 1.35, 0.12, "#2f3b44", x, 18.2, z, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0);
    b.cyl("gloss", 1.12, 1.12, 0.16, "#f3ecd8", x, 18.2, z, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0);
    b.box("matte", 0.1, 0.9, 0.2, "#1d1a17", x, 18.55, z, 0, ry);
    for (const y of [4, 11, 14]) b.box("matte", 0.5, 1.3, 0.1, dark, x, y, z, 0, ry);
  }
  for (const s of [-1, 1]) b.gable("roof", 7.4, 2.2, 7.4, green, 0, 24.8, 0, s > 0 ? 0 : Math.PI / 2);
  b.add("plaster", new THREE.CylinderGeometry(3, 3.1, 10, 8).rotateY(Math.PI / 8), wall, 0, 30.5, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    b.box("matte", 0.8, 2.4, 0.1, dark, Math.sin(a) * 2.82, 32.6, Math.cos(a) * 2.82, 0, a);
    b.box("matte", 0.6, 1.4, 0.1, dark, Math.sin(a) * 2.86, 28.4, Math.cos(a) * 2.86, 0, a);
  }
  b.add("stone", new THREE.CylinderGeometry(3.4, 3.2, 0.5, 8).rotateY(Math.PI / 8), trim, 0, 35.6, 0);
  b.add("roof", new THREE.LatheGeometry([[0, 9.5], [0.12, 7], [0.4, 5.4], [1.1, 4.2], [2.2, 3.4], [3.2, 2.2], [3.5, 0.9], [3.35, 0]].reverse().map((p) => new THREE.Vector2(...p)), 24), green, 0, 35.8, 0);
  b.ball("metal", 0.3, "#d3a548", 0, 45.4, 0);
  b.box("metal", 0.1, 1.8, 0.1, "#d3a548", 0, 46.6, 0).box("metal", 0.9, 0.1, 0.1, "#d3a548", 0, 46.8, 0);
  // Langhaus, Seitenschiffe und Chor
  b.box("plaster", 11, 13, 26, wall, 0, 5.5, -15);
  b.gable("roof", 27, 9, 12.4, tile, 0, 12, -15, Math.PI / 2);
  b.add("plaster", new THREE.CylinderGeometry(5, 5, 13, 8).rotateY(Math.PI / 8), wall, 0, 5.5, -28);
  b.add("roof", new THREE.ConeGeometry(6, 8.6, 8).rotateY(Math.PI / 8), tile, 0, 16.2, -28);
  for (const s of [-1, 1]) {
    b.box("plaster", 4.4, 8, 24, wall, s * 7.6, 3, -14.5);
    b.box("roof", 5.6, 0.4, 24.6, tile, s * 7.7, 8.2, -14.5, 0, 0, -s * 0.5);
    for (let i = 0; i < 6; i++) {
      const z = -4.5 - i * 4;
      b.box("stone", 0.7, 8, 0.8, trim, s * 9.9, 3, z + 2);
      b.box("matte", 0.1, 4, 1.3, dark, s * 9.84, 3.6, z);
      b.cyl("matte", 0.65, 0.65, 0.1, dark, s * 9.84, 5.6, z, 0, 0, Math.PI / 2);
      b.box("matte", 0.1, 2, 1.1, dark, s * 5.54, 10.4, z);
    }
  }
}

export function createBiberach() {
  const group = new THREE.Group(), p = new Painted(1, AT, HOUSE), b = new Builder();
  const roofAt = (z, t) => [AT + X - OUT + t * (W / 2 + OUT), EAVE + t * (RIDGE - EAVE), -(HOUSE + z)];
  const wall = (img, x, z, l, h) => sheet(img, [x, B], [x, B + h], z, l);
  for (let i = 0; i < 8; i++) p.add(box(0, -0.3, -8 + i * 8, X + W + 1, B + 0.3, 8, i ? null : "platformFront", "platformSide", "platformTop"));
  p.add(
    sheet("bbAnnexRoof", [X - 0.5, LOW], [X + 4.2, LOW + 4.2], L - 0.1, ANNEX + 0.8), sheet("bbAnnexRoof", [X + 8.9, LOW], [X + 4.2, LOW + 4.2], L - 0.1, ANNEX + 0.8),
    wall("bbAnnex", X, L, ANNEX, 3.5), wall("bbAnnex", X + 8.4, L, ANNEX, 3.5),
    wall("bbFront", X, 0, L, 11.35), wall("bbFront", X + W, 0, L, 11.35),
    sheet("bbRoof", [X - OUT, EAVE - 0.05], [MID, RIDGE], -OUT, L + 2 * OUT), sheet("bbRoof", [X + W + OUT, EAVE - 0.05], [MID, RIDGE], -OUT, L + 2 * OUT),
    box(X, B, 0, W, EAVE - B, L, "bbGable", null, null),
    box(X - OUT, EAVE - 0.14, -OUT, W + 2 * OUT, 0.1, L + 2 * OUT, null, null, null, "hbfCanopyUnder"),
    ramp("bbHip", X - OUT, W + 2 * OUT, [-OUT, EAVE - 0.05], [5.5, RIDGE])
  );
  // Vordach mit durchbrochenem Rand auf gusseisernen Säulen
  const cx = X - 2.9, low = B + 3.95, high = B + 4.75, bay = (L - 0.4) / 4;
  for (let i = 0; i < 4; i++) {
    const z = 0.2 + i * bay;
    p.add(sheet("bbCanopy", [cx, low + 0.05], [X, high], z, bay), sheet("bbFringe", [cx, low - 0.5], [cx, low + 0.12], z, bay), box(cx, low, z, 2.9, 0.03, bay, null, null, null, "hbfCanopyUnder"));
  }
  group.add(p.build());
  b.beam("iron", [AT + cx, low, -HOUSE - 0.2], [AT + X, high, -HOUSE - 0.2], 0.14, "#5d6a5f");
  for (const z of [32.6, 27, 21.4, 15.8, 10.2, 4.6, 0.5]) {
    const x = AT + cx + 0.15, zz = -(HOUSE + z);
    b.box("stone", 0.36, 0.24, 0.36, "#c9b893", x, B + 0.1, zz);
    b.cyl("iron", 0.07, 0.1, low - B, "#5d6a5f", x, (low + B) / 2, zz);
    b.beam("iron", [x, low - 0.7, zz], [x + 0.8, low + 0.1, zz], 0.07, "#5d6a5f");
  }
  for (const [z, h] of [[28.6, 2.6], [25.5, 2.9], [11.2, 2.6], [6.1, 2.6]]) { const [x, y, zz] = roofAt(z, 0.71); chimney(b, x, y, zz, h, 0.9); }
  // Türmchen mit Haube auf dem First
  { const [x, y, z] = roofAt(15.8, 1);
    b.box("wood", 1.5, 2.6, 1.5, "#8b7a5c", x, y + 0.6, z);
    for (const [dx, dz, ry] of [[0, 0.77, 0], [-0.77, 0, 1.571]]) b.cyl("gloss", 0.5, 0.5, 0.08, "#f3ecd8", x + dx, y + 1.1, z + dz, dx ? 0 : Math.PI / 2, 0, dx ? Math.PI / 2 : 0);
    b.add("roof", new THREE.LatheGeometry([[0, 3.6], [0.1, 2.4], [0.5, 1.5], [0.9, 0.8], [1.2, 0]].reverse().map((q) => new THREE.Vector2(...q)), 12), "#6f8a78", x, y + 1.9, z); }
  for (const z of [-13.4, -10.5, 34, 45]) lamp(b, AT + 1, B, -z, 3.2);
  for (const z of [-2, 12]) bench(b, AT + 3.5, B, -z);
  // Marktplatz mit Häusern rund um die Kirche
  b.at(-30, 0, -72, -0.25);
  church(b);
  const r = rng(62), WALLS = ["#efe2c4", "#e8d3a6", "#e6cfc0", "#dfe0cd"], ROOFS = ["#b0573a", "#a24d35", "#bb6a45"];
  [[-14, 40, 0.1], [-16.5, 51, 1.5], [-13.5, 92, 1.62], [-15.5, 104, 0.2], [-45, 48, 0.15], [-52, 66, 1.4], [-48, 90, 0.2], [-33, 44, 0], [-27, 108, 0.1], [-42, 104, -0.2]].forEach(([x, z, ry], i) => {
    b.at(x, -0.4, -z, ry);
    house(b, 8 + r() * 2.5, 6.4, i % 3 ? 5.8 : 7.6, i % 3 ? 2 : 3, WALLS[i % 4], ROOFS[i % 3], r);
  });
  b.at();
  group.add(b.build());
  group.add(board("Biberach", AT + 1.9, B, 15.2), board("Biberach", AT + 1.9, B, -29));
  const people = [-6, -2.5, 1.5, 6, 11, 16, 20, 24].map((z, i) => [AT + 0.9 + ((i * 3) % 4) * 0.55, B, -z]);
  return { group, people, vents: [], seats: [[AT + 3.5, B, 2, -Math.PI / 2], [AT + 3.5, B, -12, -Math.PI / 2]], trees: [[0, -13, -78, 0.8], [2, 25, 14, 1], [0, 26, -52, 1], [1, -22, -58, 0.9]] };
}

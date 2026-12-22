/** Fünf Bahnhöfe im Fachwerkstil und die Wahrzeichen dahinter. */
import * as THREE from "three";
import { Builder } from "./builder.js";
import { signTexture, clockTexture } from "./textures.js";
import { rng } from "./noise.js";
import { uTime } from "./bend.js";
import { createPassenger, STANDING } from "./passengers.js";
import { groundHeight } from "./terrain.js";
import { STATIONS, LAP_LENGTH } from "../config.js";

const BEAM = "#5a3a24", ROOFS = ["#b0573a", "#a24d35", "#bb6a45"], WALLS = ["#efe2c4", "#e8d3a6", "#e6cfc0", "#dfe0cd"];

/** Fachwerkhaus, First entlang x, Front bei +z. */
function house(b, w, d, h, floors, wall, roof, r = Math.random) {
  b.box("plaster", w, h, d, wall, 0, h / 2, 0);
  b.box("stone", w + 0.12, 0.7, d + 0.12, "#b5a78c", 0, 0.35, 0);
  const fh = h / floors, cols = Math.max(3, Math.round(w / 1.5));
  for (const side of [-1, 1]) {
    const z = side * (d / 2 + 0.02);
    for (let f = 0; f <= floors; f++) b.box("wood", w + 0.1, 0.17, 0.12, BEAM, 0, Math.max(0.78, f * fh - (f === floors ? 0.08 : 0)), z);
    for (let i = 0; i <= cols; i++) b.box("wood", 0.16, h - 0.7, 0.12, BEAM, -w / 2 + (i / cols) * w, h / 2 + 0.35, z);
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const x = -w / 2 + ((i + 0.5) / cols) * w, y0 = Math.max(0.78, f * fh), y1 = (f + 1) * fh, cw = w / cols;
      if (r() < 0.42) {
        const flip = i < cols / 2 ? 1 : -1;
        b.beam("wood", [x - (cw / 2) * flip, y0, z], [x + (cw / 2) * flip, y1, z], 0.12, BEAM);
      } else {
        const y = (y0 + y1) / 2 + 0.1;
        b.box("wood", 0.86, 1.12, 0.14, "#efe6d0", x, y, z);
        b.box("gloss", 0.7, 0.95, 0.16, "#3f4a50", x, y, z);
        b.box("wood", 0.06, 0.95, 0.18, "#efe6d0", x, y, z);
        for (const s of [-1, 1]) b.box("wood", 0.26, 1.05, 0.1, "#5b7a55", x + s * 0.57, y, z + side * 0.03);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.02);
    for (let i = 0; i <= 3; i++) b.box("wood", 0.12, h - 0.7, 0.16, BEAM, x, h / 2 + 0.35, -d / 2 + (i / 3) * d);
    for (let f = 1; f <= floors; f++) b.box("wood", 0.12, 0.17, d, BEAM, x, f * fh - 0.08, 0);
    for (let f = 0; f <= floors; f++) for (const k of f === floors ? [0] : [-1, 1]) {
      const y = f * fh + (f === floors ? 1.2 : fh / 2 + 0.25), z = k * d * 0.17;
      b.box("wood", 0.12, 1.1, 0.8, "#efe6d0", x, y, z);
      b.box("gloss", 0.14, 0.94, 0.64, "#3f4a50", x, y, z);
      b.box("wood", 0.16, 0.94, 0.05, "#efe6d0", x, y, z);
      for (const s of [-1, 1]) b.box("wood", 0.1, 1.0, 0.24, "#5b7a55", x + side * 0.03, y, z + s * 0.52);
    }
    b.beam("wood", [x, 0.8, -d / 2], [x, fh, -d / 6], 0.12, BEAM);
    b.beam("wood", [x, 0.8, d / 2], [x, fh, d / 6], 0.12, BEAM);
  }
  const rh = d * 0.62;
  b.gable("plaster", w, rh * 0.94, d, wall, 0, h, 0);
  for (const s of [-1, 1]) {
    const len = Math.hypot(d / 2 + 0.55, rh * (1 + 1.1 / d)), a = Math.atan2(rh, d / 2);
    b.box("roof", w + 0.9, 0.16, len, roof, 0, h + rh / 2 - 0.12, s * (d / 4 + 0.16), s * a);
    for (const e of [-1, 1]) {
      b.beam("wood", [e * (w / 2 + 0.03), h, s * d / 2], [e * (w / 2 + 0.03), h + rh, 0], 0.14, BEAM);
      b.box("wood", 0.1, rh * 0.8, 0.14, BEAM, e * (w / 2 + 0.03), h + rh * 0.4, 0);
    }
  }
  b.box("stone", 0.6, 1.7, 0.6, "#a5654a", w * 0.27, h + rh * 0.95, d * 0.1);
}

function village(b, seed, x0, x1, z0, z1, n) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + ((i + r() * 0.7) / n) * (z1 - z0);
    b.at(x, groundHeight(x, 40) - 0.6, z, (r() - 0.5) * 0.9 + (r() < 0.5 ? Math.PI / 2 : 0), 1);
    house(b, 7 + r() * 3, 5.5 + r() * 1.5, r() < 0.5 ? 3.2 : 5.6, r() < 0.5 ? 1 : 2, WALLS[Math.floor(r() * 4)], ROOFS[Math.floor(r() * 3)], r);
  }
  b.at();
}

const LANDMARKS = {
  /** Stuttgart: Fernsehturm auf dem Hohen Bopser. */
  0(b) {
    b.cyl("plaster", 0.9, 2.3, 44, "#d9d3c4", 0, 22, 0);
    b.cyl("iron", 4.6, 3.1, 2, "#8f8b80", 0, 43.5, 0);
    b.cyl("gloss", 4.9, 4.7, 1.6, "#4f5b60", 0, 45.3, 0);
    b.cyl("iron", 4.7, 4.9, 1.2, "#b5b0a2", 0, 46.7, 0);
    b.cyl("gloss", 4.2, 4.4, 1.4, "#4f5b60", 0, 48, 0);
    b.cyl("iron", 3.4, 4.5, 0.5, "#a39e91", 0, 49, 0);
    b.cyl("iron", 0.25, 0.8, 9, "#a8412f", 0, 53.5, 0);
    b.cyl("iron", 0.1, 0.22, 9, "#efe8d8", 0, 62, 0);
  },
  /** Ulmer Münster mit Hauptturm, Schiff und Chortürmen. */
  1(b) {
    const st = "#c2ad86", dk = "#a08c69", spire = (x, z, y, r, h, n = 8) => {
      b.add("stone", new THREE.ConeGeometry(r, h, n), dk, x, y + h / 2, z);
      for (let i = 1; i < 7; i++) b.cyl("stone", r * (1 - i / 7) + 0.12, r * (1 - i / 7) + 0.12, 0.22, st, x, y + (h * i) / 7, z);
      b.ball("stone", r * 0.12 + 0.1, st, x, y + h, z);
    };
    const tower = (x, z, w, levels, lh) => {
      for (let l = 0; l < levels; l++) {
        const s = w * (1 - l * 0.06), y = l * lh;
        b.box("stone", s, lh, s, st, x, y + lh / 2, z);
        b.box("stone", s + 0.6, 0.45, s + 0.6, dk, x, y + lh, z);
        for (const e of [-1, 1]) for (const f of [-1, 1]) {
          b.box("stone", 0.9, lh, 0.9, dk, x + (e * s) / 2, y + lh / 2, z + (f * s) / 2);
          b.add("stone", new THREE.ConeGeometry(0.55, 2.2, 6), dk, x + (e * s) / 2, y + lh + 1.2, z + (f * s) / 2);
        }
        for (const k of [-1, 1]) for (const [ox, oz, ry] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, 0], [-1, 0, Math.PI / 2]]) {
          const px = x + ox * (s / 2 + 0.03) + (oz ? k * s * 0.2 : 0), pz = z + oz * (s / 2 + 0.03) + (ox ? k * s * 0.2 : 0);
          b.box("matte", s * 0.2, lh * 0.62, 0.12, "#4a4238", px, y + lh * 0.46, pz, 0, ry);
          b.add("matte", new THREE.ConeGeometry(s * 0.142, lh * 0.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.12), "#4a4238", px, y + lh * 0.87, pz, 0, ry);
        }
      }
    };
    tower(0, 0, 9, 4, 8);
    b.cyl("stone", 3.2, 3.6, 7, st, 0, 35.5, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.add("stone", new THREE.ConeGeometry(0.5, 4, 6), dk, Math.cos(a) * 3.6, 40.5, Math.sin(a) * 3.6); }
    spire(0, 0, 39, 3.3, 23);
    b.box("stone", 10, 15, 30, st, 0, 7.5, -19);
    b.gable("roof", 30, 7, 11, "#a5583c", 0, 15, -19, Math.PI / 2);
    for (const s of [-1, 1]) {
      b.box("stone", 5, 8, 28, st, s * 7, 4, -18);
      b.box("roof", 5.6, 0.4, 28.5, "#a5583c", s * 7, 9.2, -18, 0, 0, -s * 0.42);
      for (let i = 0; i < 7; i++) {
        b.box("stone", 1, 10, 0.9, dk, s * 9.7, 5, -6 - i * 4);
        b.add("stone", new THREE.ConeGeometry(0.55, 2, 6), dk, s * 9.7, 11, -6 - i * 4);
        b.box("matte", 0.1, 4.6, 1.5, "#4a4238", s * 9.55, 4.4, -8 - i * 4);
      }
      tower(s * 5, -36, 4, 3, 7.5);
      spire(s * 5, -36, 22.5, 1.9, 12);
    }
  },
  /** Biberach: Stadtkirche St. Martin mit Welscher Haube. */
  2(b) {
    b.box("plaster", 6, 22, 6, "#efe3c8", 0, 11, 0);
    for (const y of [8, 15, 21.8]) b.box("stone", 6.5, 0.4, 6.5, "#b9a27c", 0, y, 0);
    for (const e of [-1, 1]) for (const f of [-1, 1]) b.box("stone", 0.8, 22, 0.8, "#b9a27c", e * 3, 11, f * 3);
    for (const [x, z, ry] of [[0, 3.05, 0], [3.05, 0, 1.571], [-3.05, 0, 1.571]]) {
      b.box("matte", 1.4, 3, 0.1, "#463d34", x, 18.3, z, 0, ry);
      b.cyl("gloss", 1.2, 1.2, 0.12, "#f3ecd8", x, 12.6, z, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0);
    }
    b.add("roof", new THREE.LatheGeometry([[0, 13], [0.15, 9.5], [0.5, 8.4], [1.4, 7.4], [1.5, 6.6], [0.95, 5.4], [1.1, 4.8], [2.8, 3.2], [3.3, 1.8], [3.0, 0.6], [4.3, 0]].reverse().map((p) => new THREE.Vector2(...p)), 24), "#6f8a78", 0, 22, 0);
    b.box("plaster", 9, 10, 20, "#efe3c8", 0, 5, -12);
    b.gable("roof", 21, 7, 10.5, "#a5583c", 0, 10, -12, Math.PI / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box("matte", 0.1, 4.5, 1.4, "#463d34", s * 4.55, 5.5, -5 - i * 3.6);
  },
  /** Meckenbeuren: Hopfengärten. */
  3(b) {
    const r = rng(4);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) {
      const x = i * 4.2 - 12, z = 14 - j * 5;
      b.beam("wood", [x, -2, z], [x, 7.5, z], 0.16, "#7b5d3f");
      if (j < 8) for (let k = 0; k < 4; k++) {
        const h = 5.6 + r() * 1.4, zz = z - 0.6 - k * 1.2;
        b.add("matte", new THREE.CylinderGeometry(0.42 + r() * 0.15, 0.2, h, 7, 6), (px, y) => (Math.sin(y * 5 + px * 9) > 0 ? "#7d9145" : "#a2ad5a"), x, h / 2 + 0.2, zz);
      }
    }
    for (let i = 0; i < 7; i++) b.box("matte", 0.04, 0.04, 40, "#4a4038", i * 4.2 - 12, 7.45, -6);
  },
  /** Durlesbach: Gasthaus samt Geißen-Denkmal. */
  4(b) {
    house(b, 14, 9, 6.4, 2, "#ecd9ae", "#a24d35", rng(3));
    b.at(9, 0, 13);
    b.box("stone", 3, 1.4, 3, "#c5b492", 0, 0.7, 0);
    b.cyl("iron", 0.35, 0.3, 1.1, "#6f7d6c", 0, 2.25, 0, 1.57);
    b.at();
  }
};

function platform(b, side, length, height) {
  const x = side * 6.9;
  b.box("stone", 3.6, height, length, "#c9b893", x, height / 2, 0);
  b.box("stone", 0.45, 0.1, length, "#e9dcba", x - side * 1.6, height + 0.03, 0);
}

/** Wartende in lockeren Abständen, halb zum Gleis und halb zum ankommenden Böckle gedreht. */
function addPassengers(group, index, height, r) {
  const people = [], put = (kind, x, y, z, ry) => {
    const p = createPassenger(kind, 0.96 + r() * 0.12);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    group.add(p);
    people.push({ p, ry, phase: r() * 6 });
  };
  for (let i = 0; i < 11; i++) {
    const side = i % 3 ? 1 : -1, toTrack = -side * Math.PI / 2;
    put((i * 3 + index * 5) % STANDING, side * (5.95 + r() * 1.2), height, -15 + i * 2.9 + r() * 1.2, toTrack * (0.35 + r() * 0.75));
  }
  // Auf den Bänken wird ebenfalls aufs Handy geschaut
  put(8 + (index % 2), 9.13, height + 0.02, -6.4, -Math.PI / 2);
  put(9 - (index % 2), -7.73, height + 0.02, 5.6, Math.PI / 2);
  return people;
}

function buildStation(index, station) {
  const b = new Builder(), r = rng(index * 17 + 3), length = 38, H = 0.55;
  platform(b, 1, length, H);
  platform(b, -1, length, H);
  // Empfangsgebäude rechts, Vordach zum Bahnsteig
  b.at(13.6, H - 0.2, 0, -Math.PI / 2);
  house(b, 13 + index % 2 * 2, 7.5, index === 4 ? 3.6 : 6, index === 4 ? 1 : 2, WALLS[index % 4], ROOFS[index % 3], r);
  b.at();
  for (let i = 0; i < 5; i++) {
    const z = -8 + i * 4;
    b.box("wood", 0.2, 3.1, 0.2, "#6b472d", 7.9, H + 1.5, z);
    b.beam("wood", [7.9, H + 2.3, z], [7.1, H + 3.05, z], 0.12, "#6b472d");
  }
  b.box("roof", 3.4, 0.14, 18.5, ROOFS[index % 3], 8.3, H + 3.3, 0, 0, 0, 0.16);
  for (const [x, z] of [[6.2, -15], [6.2, 15], [-7.4, -13], [-7.4, 1], [-7.4, 15]]) {
    b.cyl("iron", 0.06, 0.1, 3.6, "#3b3f3c", x, H + 1.8, z);
    b.cyl("iron", 0.05, 0.3, 0.22, "#3b3f3c", x, H + 3.8, z);
    b.ball("glow", 0.2, "#ffe2a0", x, H + 3.58, z);
  }
  for (const z of [-6, 6]) for (const x of [9.2, -7.8]) {
    b.box("wood", 0.55, 0.08, 2.2, "#8a6440", x, H + 0.5, z);
    b.box("wood", 0.08, 0.5, 2.2, "#8a6440", x + Math.sign(x) * 0.26, H + 0.8, z);
    for (const k of [-0.8, 0.8]) b.box("iron", 0.45, 0.5, 0.08, "#3b3f3c", x, H + 0.25, z + k);
  }
  // Blumenkästen
  for (let i = 0; i < 6; i++) {
    b.box("wood", 0.4, 0.35, 1.2, "#7b5232", -8.5, H + 0.17, -14 + i * 5.6);
    for (let k = 0; k < 9; k++) b.ball("matte", 0.13, ["#c8392e", "#f0e2d2", "#d8803a"][k % 3], -8.5 + (r() - 0.5) * 0.3, H + 0.43 + r() * 0.12, -14.5 + i * 5.6 + k * 0.12);
  }
  village(b, index + 60, 30, 58, 34, -46, index === 4 ? 3 : 7);
  const group = b.build();
  group.userData.people = addPassengers(group, index, H, r);

  // Namensschilder quer zur Fahrtrichtung, gut lesbar beim Heranfahren
  const sign = new THREE.MeshStandardMaterial({ map: signTexture(station.name.toUpperCase()), roughness: 0.4 });
  for (const [x, z] of [[-6.6, 17], [6.9, -17.5], [-6.6, -10]]) {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.75), sign);
    board.position.set(x, H + 2.75, z + 0.08);
    const frame = new Builder().box("wood", 3.6, 0.92, 0.1, BEAM, x, H + 2.75, z);
    for (const s of [-1, 1]) frame.box("wood", 0.13, 3.2, 0.13, BEAM, x + s * 1.6, H + 1.6, z - 0.06);
    group.add(board, frame.build());
  }
  const clock = new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.4 });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), clock);
  dial.position.set(6.4, H + 2.55, 9.62);
  group.add(dial, new Builder().cyl("iron", 0.72, 0.72, 0.2, "#34403c", 6.4, H + 2.55, 9.5, Math.PI / 2).box("iron", 0.1, 0.9, 0.1, "#34403c", 6.4, H + 3.4, 9.5).build());

  const mark = new Builder();
  LANDMARKS[index](mark);
  const landmark = mark.build();
  const place = [[-60, -42], [-46, -34], [-40, -26], [-34, -6], [-30, -8]][index];
  landmark.position.set(place[0], groundHeight(place[0], station.at) - 1, place[1]);
  landmark.rotation.y = [0, 0.5, 0.4, 0, 0.9][index];
  group.add(landmark);
  group.traverse((o) => { o.frustumCulled = false; });
  return group;
}

export class Stations {
  constructor(scroll) {
    this.groups = STATIONS.map((s, i) => {
      const g = buildStation(i, s);
      scroll.add(g);
      return g;
    });
  }

  update(distance) {
    this.groups.forEach((g, i) => {
      // Der Bahnsteig beginnt kurz vor der Stelle, an der die Station gemeldet wird.
      const at = STATIONS[i].at + 12;
      const s = at + Math.max(0, Math.ceil((distance - 90 - at) / LAP_LENGTH)) * LAP_LENGTH;
      g.position.z = -s;
      g.visible = s - distance < 300;
      // Kaum merklich das Gewicht verlagern
      if (g.visible && s - distance < 80) for (const { p, ry, phase } of g.userData.people) p.rotation.y = ry + Math.sin(uTime.value * 0.7 + phase) * 0.05;
    });
  }
}

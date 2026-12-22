/** Fachwerkhäuser und kleine Dörfer. */
import * as THREE from "three";
import { Builder } from "./builder.js";
import { rng } from "./noise.js";

const BEAM = "#5a3a24";
export const ROOFS = ["#b0573a", "#a24d35", "#bb6a45"], WALLS = ["#efe2c4", "#e8d3a6", "#e6cfc0", "#dfe0cd"];

/** Fachwerkhaus, First entlang x, Front bei +z. */
export function house(b, w, d, h, floors, wall, roof, r = Math.random) {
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

/** Dorf oder Hof auf ebenem Platz von gut 40 x 40 m; mit Kirche steht der Turm in der Mitte. */
export function hamlet(seed, withChurch) {
  const b = new Builder(), r = rng(seed), onion = seed % 2;
  if (withChurch) {
    b.box("plaster", 3.6, 15, 3.6, "#efe3c8", 0, 6.5, 0);
    for (const [x, z, ry] of [[0, 1.83, 0], [1.83, 0, 1.571], [-1.83, 0, 1.571]]) {
      b.box("matte", 0.8, 1.8, 0.1, "#463d34", x, 12, z, 0, ry);
      b.cyl("gloss", 0.75, 0.75, 0.1, "#f3ecd8", x, 9.4, z, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0);
    }
    b.box("stone", 4, 0.35, 4, "#b9a27c", 0, 14, 0);
    if (onion) b.add("roof", new THREE.LatheGeometry([[0, 6.6], [0.1, 4.8], [0.4, 3.9], [1.3, 3], [1.9, 2], [1.8, 0.9], [2.1, 0]].reverse().map((p) => new THREE.Vector2(...p)), 16), "#6f8a78", 0, 14.1, 0);
    else b.add("roof", new THREE.ConeGeometry(2.7, 9.5, 4).rotateY(Math.PI / 4), "#a24d35", 0, 18.8, 0);
    b.box("plaster", 6.6, 7, 12, "#efe3c8", 0, 2.7, -7.6);
    b.gable("roof", 12.6, 4.6, 7.6, "#a5583c", 0, 6.1, -7.6, Math.PI / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box("matte", 0.1, 2.8, 1, "#463d34", s * 3.34, 3.4, -4.4 - i * 3.2);
  }
  const n = withChurch ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.4, d = 12 + r() * 6;
    b.at(Math.cos(a) * d, -0.4, Math.sin(a) * d - (withChurch ? 4 : 0), a + Math.PI / 2 + (r() - 0.5) * 0.4);
    house(b, 7 + r() * 3, 5.8 + r(), r() < 0.5 ? 3.4 : 5.6, r() < 0.5 ? 1 : 2, WALLS[Math.floor(r() * 4)], ROOFS[Math.floor(r() * 3)], r);
  }
  b.at();
  return b.build();
}

/** Kleinteile für Bahnhöfe und Baustelle: Laternen, Schilder, Bahnsteige, Stapel, Wagen und gepflanzte Bäume. */
import * as THREE from "three";
import { Builder } from "./builder.js";
import { hash2 } from "./noise.js";
import { signTexture, plankTexture } from "./textures.js";

const BEAM = "#5a3a24", IRON = "#3b3f3c";

/** Bahnhofslaterne mit zwei Glaskugeln. */
export function lamp(b, x, y, z, h = 3.4) {
  b.cyl("iron", 0.13, 0.17, 0.35, IRON, x, y + 0.17, z);
  b.cyl("iron", 0.05, 0.08, h * 0.88, IRON, x, y + h * 0.44, z);
  b.box("iron", h * 0.29, 0.05, 0.05, IRON, x, y + h * 0.83, z);
  b.ball("iron", 0.07, IRON, x, y + h * 0.9, z);
  for (const s of [-1, 1]) {
    b.cyl("iron", 0.1, 0.05, 0.07, IRON, x + s * h * 0.145, y + h * 0.85, z);
    b.ball("glow", 0.19, "#ffe2a0", x + s * h * 0.145, y + h * 0.92, z);
  }
}

/** Emailleschild auf zwei Pfosten, quer zur Fahrtrichtung. */
export function board(text, x, y, z, w = 3.4) {
  const group = new THREE.Group(), h = w * 0.22;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(text.toUpperCase()), roughness: 0.4 }));
  face.position.set(x, y + 2.75, z + 0.08);
  const b = new Builder().box("wood", w + 0.2, h + 0.17, 0.1, BEAM, x, y + 2.75, z);
  for (const s of [-1, 1]) b.box("wood", 0.13, 3.5, 0.13, BEAM, x + s * (w / 2 - 0.1), y + 1.45, z - 0.06);
  group.add(face, b.build());
  return group;
}

/** Holztafel mit Aufschrift; Mitte bei (x, y, z), Blick nach +z. */
export function plank(lines, x, y, z, w, h, options) {
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: plankTexture(lines, w, h, options), roughness: 0.9, defines: { STANDARD: "", NO_HATCH: "" } }));
  face.position.set(x, y, z + 0.06);
  face.receiveShadow = true;
  group.add(face, new Builder().box("wood", w + 0.14, h + 0.14, 0.1, "#8b6b4a", x, y, z).build());
  return group;
}

export function bench(b, x, y, z) {
  b.box("wood", 0.55, 0.08, 2.2, "#8a6440", x, y + 0.5, z);
  b.box("wood", 0.08, 0.5, 2.2, "#8a6440", x + Math.sign(x) * 0.26, y + 0.8, z);
  for (const k of [-0.8, 0.8]) b.box("iron", 0.45, 0.5, 0.08, IRON, x, y + 0.25, z + k);
}

export function chimney(b, x, y, z, h, w = 0.8, color = "#a5654a") {
  b.box("stone", w, h + 1.6, w, color, x, y + h / 2 - 0.8, z);
  b.box("stone", w + 0.22, 0.16, w + 0.22, "#c9b893", x, y + h * 0.86, z);
  b.box("matte", w * 0.55, 0.08, w * 0.55, "#2b2622", x, y + h + 0.02, z);
}

/** Abgestellter Güterwagen, Mitte bei (x, z). */
export function wagon(b, x, z, color, load) {
  b.box("iron", 2.2, 0.24, 7.2, "#554d47", x, 1.05, z);
  for (const s of [-1, 1]) {
    for (const k of [-2.3, 2.3]) {
      b.cyl("iron", 0.46, 0.46, 0.12, "#6b4a3a", x + s * 0.76, 0.82, z + k, 0, 0, Math.PI / 2);
      b.cyl("metal", 0.12, 0.12, 0.2, "#a9a49b", x + s * 0.84, 0.82, z + k, 0, 0, Math.PI / 2);
      b.box("iron", 0.1, 0.16, 1.1, "#4a443e", x + s * 0.98, 0.98, z + k);
    }
    for (const e of [-1, 1]) {
      b.cyl("iron", 0.08, 0.08, 0.3, "#554d47", x + s * 0.8, 1.05, z + e * 3.72, Math.PI / 2);
      b.cyl("iron", 0.21, 0.21, 0.06, "#4a443e", x + s * 0.8, 1.05, z + e * 3.9, Math.PI / 2);
    }
  }
  if (load) {
    // Offener Wagen mit Ladung
    for (const s of [-1, 1]) {
      b.box("wood", 0.1, 1.05, 7, color, x + s * 1.22, 1.7, z);
      b.box("wood", 2.5, 1.05, 0.1, color, x, 1.7, z + s * 3.5);
      for (let i = -3; i <= 3; i++) b.box("iron", 0.06, 1.1, 0.12, "#4a443e", x + s * 1.29, 1.7, z + i * 1.1);
    }
    b.box("wood", 2.4, 0.1, 7, "#7b5d3f", x, 1.2, z);
    for (let i = 0; i < 46; i++) b.add("stone", new THREE.DodecahedronGeometry(0.34 + hash2(i, 3) * 0.2), load, x + (hash2(i, 1) - 0.5) * 1.7, 1.95 + (1 - Math.abs(hash2(i, 2) - 0.5) * 2) * 0.35, z + (hash2(i, 2) - 0.5) * 6.2, i, i * 2);
    return;
  }
  b.box("wood", 2.55, 2.1, 7, color, x, 2.2, z);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) b.box("wood", 0.06, 2.1, 0.12, "#5a4232", x + s * 1.29, 2.2, z - 3.45 + i * 0.985);
    b.box("wood", 0.08, 1.8, 1.7, "#7a5c42", x + s * 1.32, 2.1, z);
    b.beam("iron", [x + s * 1.38, 1.3, z - 0.8], [x + s * 1.38, 2.9, z + 0.8], 0.07, "#4a443e");
  }
  const roof = new THREE.CylinderGeometry(2.1, 2.1, 7.3, 18, 1, false, -0.7, 1.4).rotateX(-Math.PI / 2);
  b.add("matte", roof, "#7b8186", x, 1.6, z);
}

/** Bretterstapel aus versetzten Lagen, vordere gleisnahe Ecke bei (x, z), z zeigt in Fahrtrichtung. */
export function stack(b, side, x, z, w, h, l, { color = "#b08a5a", thick = 0.2, gap = 0.06 } = {}) {
  const rows = Math.max(1, Math.round(h / (thick + gap)));
  for (let j = 0; j < rows; j++) {
    const n = Math.max(2, Math.round(w / (thick * 1.35))), step = w / n;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color(color).multiplyScalar(0.82 + hash2(i * 7 + j, 3) * 0.32);
      b.box("wood", step - 0.03, thick, l * (0.95 + hash2(i, j) * 0.05), c, side * (x + (i + 0.5) * step), (thick + gap) * j + thick / 2 + 0.06, -(z + l / 2) + (hash2(j, i) - 0.5) * 0.12);
    }
    if (j < rows - 1) for (const k of [0.15, 0.85]) b.box("wood", w, gap, 0.12, "#7b5d3f", side * (x + w / 2), (thick + gap) * j + thick + gap / 2 + 0.06, -(z + l * k));
  }
  for (const k of [0.15, 0.85]) b.box("wood", w, 0.12, 0.14, "#7b5d3f", side * (x + w / 2), 0.03, -(z + l * k));
}

export function crate(b, side, x, y, z, w, h, l = w) {
  const cx = side * (x + w / 2), cz = -(z + l / 2);
  b.box("wood", w - 0.08, h - 0.08, l - 0.08, "#a8814f", cx, y + h / 2, cz);
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    b.box("wood", 0.1, h, 0.1, "#c29a63", cx + s * (w / 2 - 0.05), y + h / 2, cz + e * (l / 2 - 0.05));
    b.box("wood", w, 0.1, 0.06, "#c29a63", cx, y + (s > 0 ? h - 0.05 : 0.05), cz + e * (l / 2 - 0.02));
    b.box("wood", 0.06, 0.1, l, "#c29a63", cx + e * (w / 2 - 0.02), y + (s > 0 ? h - 0.05 : 0.05), cz);
  }
  b.beam("wood", [cx - w / 2 + 0.1, y + 0.1, cz + l / 2 - 0.01], [cx + w / 2 - 0.1, y + h - 0.1, cz + l / 2 - 0.01], 0.09, "#c29a63");
}

/** Stehendes Fass. */
export function barrel(b, x, y, z, h = 0.95) {
  const pts = Array.from({ length: 9 }, (_, i) => new THREE.Vector2(h * (0.29 + 0.09 * (1 - (i / 4 - 1) ** 2)), (i / 8) * h));
  b.add("wood", new THREE.LatheGeometry(pts, 18), "#a07446", x, y, z);
  b.cyl("wood", h * 0.28, h * 0.28, 0.03, "#8b6239", x, y + h - 0.03, z);
  for (const t of [0.14, 0.34, 0.66, 0.86]) b.cyl("iron", h * (0.3 + 0.09 * (1 - (t * 2 - 1) ** 2)), h * (0.3 + 0.09 * (1 - (t * 2 - 1) ** 2)), 0.05, "#5a534c", x, y + h * t, z);
}

/** Absperrung mit rot-weißem Balken, Mitte bei (x, z). */
export function trestle(b, x, z, w = 1.9, light = false) {
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.beam("wood", [x + s * (w / 2 - 0.2), 0.98, z + e * 0.04], [x + s * (w / 2 - 0.15), -0.05, z + e * 0.38], 0.1, "#8b6b4a");
  b.box("wood", w, 0.27, 0.06, "#f0e4cc", x, 0.88, z + 0.1);
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Shape([[-0.13, -0.135], [0.03, -0.135], [0.13, 0.135], [-0.03, 0.135]].map((p) => new THREE.Vector2(...p)));
    b.add("matte", new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }), "#b8372b", x - w / 2 + ((i + 0.5) / n) * w, 0.88, z + 0.13);
  }
  if (light) lantern(b, x + w * 0.3, 1.02, z + 0.05);
}

export function lantern(b, x, y, z, k = 1) {
  b.cyl("iron", 0.09 * k, 0.11 * k, 0.09 * k, "#8a5a34", x, y + 0.05 * k, z);
  b.ball("glow", 0.085 * k, "#ffd98a", x, y + 0.18 * k, z);
  b.cyl("iron", 0.05 * k, 0.1 * k, 0.09 * k, "#8a5a34", x, y + 0.3 * k, z);
  b.tube("iron", [[x - 0.11 * k, y + 0.1 * k, z], [x - 0.12 * k, y + 0.3 * k, z], [x, y + 0.46 * k, z], [x + 0.12 * k, y + 0.3 * k, z], [x + 0.11 * k, y + 0.1 * k, z]], 0.012 * k, "#8a5a34", 12);
}

/** Haufen aus Schotter oder Kies; der Fuß reicht unter den Boden. */
export function heap(b, x, z, size, color = "#b7aa92", seed = 1) {
  const n = 60;
  b.add("rock", new THREE.SphereGeometry(1, 18, 10).scale(size * 1.25, size * 0.72, size), color, x, -size * 0.05, z);
  for (let i = 0; i < n; i++) {
    const a = hash2(i, seed) * 6.283, r = Math.sqrt(hash2(i, seed + 1)) * 1.12, y = Math.sqrt(Math.max(0, 1 - r * r));
    const c = new THREE.Color(color).multiplyScalar(0.8 + hash2(i, seed + 2) * 0.4);
    b.add("rock", new THREE.DodecahedronGeometry(size * (0.09 + hash2(i, seed + 3) * 0.07)), c, x + Math.cos(a) * r * size * 1.25, y * size * 0.68, z + Math.sin(a) * r * size, i, i * 1.7);
  }
}

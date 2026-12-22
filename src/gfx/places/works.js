/** Schweres Gerät und Hütten der Großbaustelle „Stuttgart 21“. Jedes Teil steht mit y = 0 auf dem Boden, Front nach +z. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { plank, heap, barrel, crate, lantern } from "../kit.js";

const WOOD = "#a27a4c", DARK = "#7b5a38", STEEL = "#57524c", BLACK = "#3f3d3b", BRASS = "#c79a45";

/** Fachwerkträger aus vier Gurten zwischen zwei Punkten in der yz-Ebene. */
function lattice(b, a, c, w0, w1, n, color) {
  const dir = new THREE.Vector3(0, c[0] - a[0], c[1] - a[1]), up = new THREE.Vector3(0, -dir.z, dir.y).normalize();
  const point = (t, sx, su) => {
    const w = w0 + (w1 - w0) * t;
    return [sx * w, a[0] + dir.y * t + up.y * su * w, a[1] + dir.z * t + up.z * su * w];
  };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [x, u] of corners) b.beam("iron", point(0, x, u), point(1, x, u), 0.11, color);
  for (let i = 0; i < n; i++) corners.forEach(([x, u], k) => {
    const [x2, u2] = corners[(k + 1) % 4], flip = (i + k) % 2;
    b.beam("iron", point((i + flip) / n, x, u), point((i + 1 - flip) / n, x2, u2), 0.055, color);
  });
}

function boiler(b, x, y, z, h, r) {
  b.cyl("iron", r, r, h, BLACK, x, y + h / 2, z);
  b.add("iron", new THREE.SphereGeometry(r, 20, 8, 0, 6.3, 0, 1.571).scale(1, 0.45, 1), BLACK, x, y + h, z);
  for (const t of [0.12, 0.5, 0.9]) b.cyl("metal", r + 0.02, r + 0.02, 0.07, BRASS, x, y + h * t, z);
  b.cyl("iron", r * 0.24, r * 0.24, h * 0.9, BLACK, x, y + h * 1.55, z);
  b.cyl("iron", r * 0.4, r * 0.28, 0.22, BLACK, x, y + h * 2, z);
  b.box("gloss", r * 0.7, r * 0.5, 0.08, "#2a2724", x, y + h * 0.25, z + r);
  b.cyl("metal", 0.12, 0.12, 0.05, BRASS, x + r * 0.5, y + h * 0.7, z + r * 0.86, Math.PI / 2);
  return [x, y + h * 2.05, z];
}

function drum(b, x, y, z, r, w) {
  b.cyl("wood", r * 0.7, r * 0.7, w, "#8b6b4a", x, y, z, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    b.add("iron", new THREE.TorusGeometry(r, 0.06, 6, 24).rotateY(Math.PI / 2), STEEL, x + (s * w) / 2, y, z);
    for (let i = 0; i < 6; i++) b.box("iron", 0.05, r * 2, 0.06, STEEL, x + (s * w) / 2, y, z, (i / 6) * Math.PI);
  }
}

/** Dampfkran auf Schienen; Ausleger zeigt nach +z und schwenkt mit seiner Last langsam hin und her. */
export function crane() {
  const root = new THREE.Group(), base = new Builder();
  for (let i = 0; i < 12; i++) base.box("wood", 2.7, 0.16, 0.42, DARK, 0, 0.06, -6 + i * 1.1);
  for (const s of [-1, 1]) base.box("iron", 0.09, 0.14, 13.4, "#8a7668", s * 0.76, 0.21, 0);
  base.box("iron", 2.6, 0.34, 7, STEEL, 0, 1.25, 0);
  for (const s of [-1, 1]) for (const z of [-2.4, 0, 2.4]) {
    base.cyl("iron", 0.5, 0.5, 0.12, STEEL, s * 0.76, 0.78, z, 0, 0, Math.PI / 2);
    base.cyl("metal", 0.14, 0.14, 0.24, "#a9a49b", s * 0.84, 0.78, z, 0, 0, Math.PI / 2);
  }
  for (const e of [-1, 1]) for (const s of [-1, 1]) base.cyl("iron", 0.2, 0.2, 0.5, STEEL, s * 0.8, 1.2, e * 3.7, Math.PI / 2);
  base.cyl("iron", 1.15, 1.25, 0.3, BLACK, 0, 1.55, 0);
  root.add(base.build());

  const turn = new THREE.Group(), b = new Builder();
  turn.position.y = 1.7;
  b.box("iron", 2.3, 0.2, 5.2, STEEL, 0, 0.12, -1.1);
  const vent = boiler(b, 0, 0.2, -2.4, 2, 0.62);
  for (const s of [-1, 1]) for (const z of [-3.5, -0.9]) b.box("iron", 0.09, 2.7, 0.09, STEEL, s * 1.05, 1.5, z);
  b.add("matte", new THREE.CylinderGeometry(1.75, 1.75, 3.1, 14, 1, false, -0.72, 1.44).rotateX(-Math.PI / 2), "#6e716f", 0, 1.6, -2.2);
  b.box("iron", 2, 1.2, 0.8, BLACK, 0, 0.8, -3.6);
  drum(b, 0, 0.75, 0.1, 0.55, 1.2);
  for (const s of [-1, 1]) {
    b.beam("iron", [s * 0.8, 0.2, 1.3], [s * 0.45, 3.2, -0.3], 0.12, STEEL);
    b.beam("iron", [s * 0.8, 0.2, -0.9], [s * 0.45, 3.2, -0.3], 0.12, STEEL);
  }
  lattice(b, [0.35, 1.3], [8.6, 8.8], 0.5, 0.22, 13, STEEL);
  b.cyl("iron", 0.34, 0.34, 0.16, BLACK, 0, 8.75, 8.95, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    b.beam("iron", [s * 0.42, 3.2, -0.3], [s * 0.2, 8.6, 8.7], 0.035, "#4a4038");
    b.beam("iron", [s * 0.12, 0.9, 0.2], [s * 0.05, 8.95, 8.85], 0.025, "#4a4038");
  }
  turn.add(b.build());
  const load = new THREE.Group(), l = new Builder();
  l.beam("iron", [0, 0, 0], [0, -3.4, 0], 0.035, "#4a4038");
  l.box("iron", 0.26, 0.42, 0.2, BLACK, 0, -3.55, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) l.beam("iron", [0, -3.7, 0], [e * 0.4, -4.75, s * 1.35], 0.03, "#4a4038");
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) l.box("wood", 0.3, 0.26, 4.2, i % 2 ? WOOD : "#b98f5d", (i - 1) * 0.33, -4.9 - j * 0.28, 0);
  load.add(l.build());
  load.position.set(0, 8.75, 9.25);
  turn.add(load);
  root.add(turn);
  return {
    root, vents: [{ parent: turn, at: vent, kind: "soot", size: 0.7 }],
    update(t) {
      turn.rotation.y = Math.sin(t * 0.17) * 0.32;
      load.rotation.set(0.05 * Math.sin(t * 0.85), t * 0.1, 0.045 * Math.sin(t * 1.05 + 1));
    }
  };
}

/** Hub des Rammbärs: langsam hochziehen, fallen lassen, kurz ruhen. */
function ramLift(t) {
  const u = (((t / 2.3) % 1) + 1) % 1;
  if (u < 0.62) return 0.5 - 0.5 * Math.cos((u / 0.62) * Math.PI);
  return u < 0.72 ? 1 - ((u - 0.62) / 0.1) ** 2 : 0;
}

/** Dampframme, die einen Pfahl in den Boden schlägt. */
export function ram() {
  const root = new THREE.Group(), b = new Builder(), H = 12;
  for (let i = 0; i < 7; i++) b.box("wood", 0.32, 0.3, 4.4, DARK, -2.6 + i * 1.15, 0.12, 0);
  for (const z of [-1.9, 1.9]) b.box("wood", 8, 0.34, 0.34, WOOD, 0.9, 0.42, z);
  for (const s of [-1, 1]) {
    b.box("wood", 0.3, H, 0.3, WOOD, -1.8 + s * 0.62, H / 2 + 0.5, 1.2);
    b.beam("wood", [-1.8 + s * 1.9, 0.5, -1.7], [-1.8 + s * 0.5, H, 0.5], 0.26, WOOD);
  }
  for (let i = 1; i < 6; i++) {
    const y = i * 2, k = 1.9 - (i * 2 * 1.4) / H, z = -1.7 + (i * 2 * 2.2) / H;
    b.box("wood", k * 2, 0.18, 0.18, WOOD, -1.8, y + 0.5, z);
    for (const s of [-1, 1]) {
      b.beam("wood", [-1.8 + s * k, y + 0.5, z], [-1.8 + s * 0.62, y + 1.4, 1.2], 0.14, DARK);
      b.beam("wood", [-1.8 + s * k, y - 1.4, z - 0.35], [-1.8 - s * (k - 0.2), y + 0.5, z], 0.12, DARK);
    }
  }
  b.box("wood", 2, 0.4, 1.5, WOOD, -1.8, H + 0.6, 0.8);
  b.cyl("iron", 0.4, 0.4, 0.16, BLACK, -1.8, H + 1, 1, 0, 0, Math.PI / 2);
  b.cyl("wood", 0.27, 0.27, 4.4, "#b98f5d", -1.8, 1.9, 1.2);
  b.cyl("iron", 0.3, 0.3, 0.2, BLACK, -1.8, 4.05, 1.2);
  const vent = boiler(b, 4, 0.6, 0, 2.6, 0.72);
  drum(b, 2.1, 1.2, 0, 0.62, 1.3);
  b.beam("iron", [2.1, 1.7, 0], [-1.8, H + 1.35, 0.9], 0.03, "#5c4a36");
  root.add(b.build());
  const bear = new Builder().box("iron", 0.86, 1.5, 0.7, BLACK, 0, 0.75, 0).box("metal", 0.9, 0.12, 0.74, BRASS, 0, 1.2, 0).build();
  const rope = new Builder().box("iron", 0.04, 1, 0.04, "#5c4a36", 0, 0.5, 0).build();
  bear.position.set(-1.8, 4.2, 1.2);
  rope.position.set(-1.8, 5.7, 1.2);
  root.add(bear, rope);
  return {
    root, vents: [{ parent: root, at: vent, kind: "soot", size: 0.6 }],
    update(t) {
      bear.position.y = 4.15 + ramLift(t) * 4.6;
      rope.position.y = bear.position.y + 1.5;
      rope.scale.y = H + 1 - rope.position.y;
    }
  };
}

function stairs(b, a, c, w, n) {
  for (const s of [-1, 1]) {
    b.beam("wood", [a[0], a[1], a[2] + (s * w) / 2], [c[0], c[1], c[2] + (s * w) / 2], 0.13, WOOD);
    b.beam("wood", [a[0], a[1] + 0.95, a[2] + (s * w) / 2], [c[0], c[1] + 0.95, c[2] + (s * w) / 2], 0.08, WOOD);
  }
  for (let i = 0; i <= n; i++) b.box("wood", 0.26, 0.05, w, "#b98f5d", a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n, a[2]);
}

function railing(b, x0, z0, x1, z1, y) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5));
  for (let i = 0; i <= n; i++) b.box("wood", 0.11, 1.05, 0.11, WOOD, x0 + ((x1 - x0) * i) / n, y + 0.5, z0 + ((z1 - z0) * i) / n);
  for (const h of [0.5, 1]) b.beam("wood", [x0, y + h, z0], [x1, y + h, z1], 0.09, WOOD);
}

/** Dreistöckiges Gerüst mit kleinem Kran obenauf. */
export function tower() {
  const b = new Builder(), W = 7.6, D = 6.4, F = 3.4;
  const levels = [[W, D, 0], [W, D, 1], [W * 0.55, D * 0.75, 2]];
  for (const [w, d, k] of levels) {
    const x = k === 2 ? 1.4 : 0, y = k * F, dz = k === 2 ? -0.6 : 0;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) {
      if (k === 2 && !sx) continue;
      b.box("wood", 0.26, F + 0.4, 0.26, WOOD, x + (sx * w) / 2, y + F / 2 - 0.2, dz + (sz * d) / 2);
    }
    for (const sz of [-1, 1]) {
      const z = dz + (sz * d) / 2;
      b.beam("wood", [x - w / 2, y + 0.1, z], [x, y + F - 0.2, z], 0.14, DARK);
      b.beam("wood", [x + w / 2, y + 0.1, z], [x, y + F - 0.2, z], 0.14, DARK);
      b.beam("wood", [x - w / 2, y + F - 0.2, z], [x, y + 0.1, z], 0.14, DARK);
    }
    for (const sx of [-1, 1]) {
      b.beam("wood", [x + (sx * w) / 2, y + 0.1, dz - d / 2], [x + (sx * w) / 2, y + F - 0.2, dz + d / 2], 0.14, DARK);
      b.beam("wood", [x + (sx * w) / 2, y + 0.1, dz + d / 2], [x + (sx * w) / 2, y + F - 0.2, dz - d / 2], 0.14, DARK);
    }
    b.box("wood", w + 0.6, 0.18, d + 0.6, "#b98f5d", x, y + F, dz);
    b.box("wood", w + 0.6, 0.26, 0.2, WOOD, x, y + F - 0.2, dz + d / 2 + 0.2);
    if (k) for (const sz of [-1, 1]) railing(b, x - w / 2, dz + (sz * d) / 2, x + w / 2, dz + (sz * d) / 2, y + F);
    if (k) for (const sx of [-1, 1]) railing(b, x + (sx * w) / 2, dz - d / 2, x + (sx * w) / 2, dz + d / 2, y + F);
  }
  stairs(b, [-3.4, 0, 3.7], [0.4, F, 3.7], 0.9, 9);
  stairs(b, [2.6, F, 3.7], [-1.4, F * 2, 3.7], 0.9, 9);
  stairs(b, [-3.4, F * 2, 2.2], [-0.6, F * 3, 2.2], 0.9, 9);
  const vent = boiler(b, 2.2, F * 3 + 0.1, -0.8, 1.5, 0.5);
  b.beam("iron", [0.6, F * 3 + 0.2, -0.6], [-3.6, F * 3 + 4.6, -0.6], 0.16, STEEL);
  b.beam("iron", [1.4, F * 3 + 2.4, -0.6], [-3.6, F * 3 + 4.6, -0.6], 0.04, "#4a4038");
  b.beam("iron", [1.4, F * 3 + 0.2, -0.6], [1.4, F * 3 + 2.4, -0.6], 0.12, STEEL);
  b.beam("iron", [-3.6, F * 3 + 4.6, -0.6], [-3.6, F * 3 + 1.8, -0.6], 0.03, "#4a4038");
  b.add("iron", new THREE.TorusGeometry(0.16, 0.04, 6, 14, 4.4), BLACK, -3.6, F * 3 + 1.6, -0.6);
  crate(b, 1, -3.4, F + 0.1, 1.2, 1.1, 0.9);
  for (const [x, z, s] of [[-4.6, 3.4, 1.3], [4.4, 3.2, 1.5], [0.8, 4.6, 1]]) heap(b, x, z, s, "#b7aa92", x + 9);
  const root = b.build();
  return { root, vents: [{ parent: root, at: vent, kind: "soot", size: 0.5 }] };
}

/** Bauleitung: Bretterhaus auf Pfosten mit Umgang, Treppe und Lager darunter. */
export function hut() {
  const b = new Builder(), F = 2.7, W = 6.4, D = 5.2, H = 2.9, wall = "#b48a57";
  b.box("wood", W - 0.4, F, D - 1, "#6b4d31", 0, F / 2 - 0.1, -0.6);
  for (const x of [-4.6, -1.6, 1.6, 4.6]) for (const z of [-3.2, 3.6]) {
    b.box("wood", 0.24, F + 0.4, 0.24, WOOD, x, F / 2 - 0.2, z);
    b.beam("wood", [x, F - 0.8, z], [x + (x < 0 ? 0.7 : -0.7), F - 0.05, z], 0.12, WOOD);
  }
  b.box("wood", 9.8, 0.18, 7.4, "#b98f5d", 0, F, 0.2);
  b.box("wood", 9.8, 0.26, 0.16, WOOD, 0, F - 0.16, 3.85);
  railing(b, -4.8, 3.8, 0.7, 3.8, F);
  railing(b, 2.4, 3.8, 4.8, 3.8, F);
  railing(b, -4.8, -3.4, -4.8, 3.8, F);
  railing(b, 4.8, -3.4, 4.8, 3.8, F);
  b.box("wood", W, H, D, wall, 0, F + H / 2, -0.6);
  for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) b.box("wood", 0.05, H, 0.04, DARK, -W / 2 + (i / 16) * W, F + H / 2, -0.6 + (s * D) / 2);
  for (let i = 0; i <= 13; i++) for (const s of [-1, 1]) b.box("wood", 0.04, H, 0.05, DARK, (s * W) / 2, F + H / 2, -0.6 - D / 2 + (i / 13) * D);
  // First quer zur Front, damit der Giebel mit dem Schild nach vorne schaut
  b.gable("wood", D, 2.2, W, wall, 0, F + H, -0.6, Math.PI / 2);
  const len = Math.hypot(W / 2 + 0.55, 2.5), a = Math.atan2(2.2, W / 2);
  for (const s of [-1, 1]) b.box("roof", len, 0.14, D + 1.1, "#8f9490", s * (W / 4 + 0.12), F + H + 1.12, -0.6, 0, 0, -s * a);
  b.box("matte", 1.15, 2.1, 0.08, "#2f2319", -1.2, F + 1.1, -0.6 + D / 2 + 0.01);
  for (const s of [-1, 1]) b.box("wood", 0.12, 2.2, 0.12, WOOD, -1.2 + s * 0.62, F + 1.1, -0.6 + D / 2 + 0.03);
  for (const [x, z, ry] of [[1.6, -0.6 + D / 2 + 0.02, 0], [W / 2 + 0.02, -1.8, 1.571], [W / 2 + 0.02, 0.6, 1.571], [-W / 2 - 0.02, -1.8, 1.571], [-W / 2 - 0.02, 0.6, 1.571]]) {
    b.box("wood", 1.15, 1.1, 0.1, "#efe6d0", x, F + 1.65, z, 0, ry);
    b.box("glow", 0.95, 0.9, 0.12, "#e9c98a", x, F + 1.65, z, 0, ry);
    b.box("wood", 0.06, 0.9, 0.14, "#efe6d0", x, F + 1.65, z, 0, ry);
  }
  for (const s of [-1, 1]) b.beam("wood", [1.55 + s * 0.36, -0.1, 5.6], [1.55 + s * 0.36, F + 0.5, 3.9], 0.11, WOOD);
  for (let i = 1; i < 8; i++) b.box("wood", 0.72, 0.07, 0.09, "#b98f5d", 1.55, i * 0.36, 5.6 - (i * 0.36 * 1.7) / (F + 0.6));
  b.cyl("iron", 0.16, 0.16, 2, BLACK, 1.9, F + H + 1.9, -1.6);
  b.cyl("iron", 0.12, 0.3, 0.24, BLACK, 1.9, F + H + 3, -1.6);
  for (const [x, z] of [[2.7, 2.8], [3.4, 2.4], [3.1, 1.8]]) barrel(b, x, 0, z);
  crate(b, 1, 3.6, 0, -5.6, 1.1, 0.9);
  crate(b, 1, 4.6, 0, -5.2, 0.9, 0.75);
  crate(b, 1, -4.4, 0, -3.4, 1.2, 0.8);
  crate(b, 1, -4.2, 0.8, -3.2, 0.9, 0.6);
  const root = b.build();
  root.add(plank(["BAULEITUNG", "STUTTGART 21"], 0, F + H + 0.62, -0.6 + D / 2 + 0.1, 3.4, 0.95));
  return { root, vents: [{ parent: root, at: [1.9, F + H + 3.2, -1.6], kind: "smoke", size: 0.4 }] };
}

/** Offene Remise mit Pultdach, Werkbank und Kiesvorrat. */
export function shed() {
  const b = new Builder(), W = 7, D = 3;
  for (const x of [-W / 2, 0, W / 2]) {
    b.box("wood", 0.2, 3, 0.2, WOOD, x, 1.3, D / 2);
    b.box("wood", 0.2, 2.6, 0.2, WOOD, x, 1.1, -D / 2);
    if (x < W / 2) b.beam("wood", [x, 2.1, D / 2], [x + 0.75, 2.75, D / 2], 0.12, WOOD);
    if (x > -W / 2) b.beam("wood", [x, 2.1, D / 2], [x - 0.75, 2.75, D / 2], 0.12, WOOD);
  }
  b.box("wood", W, 2.4, 0.1, "#8b6b4a", 0, 1.15, -D / 2);
  for (const s of [-1, 1]) b.box("wood", 0.1, 2.4, D, "#8b6b4a", (s * W) / 2, 1.15, 0);
  b.box("roof", W + 0.9, 0.14, D + 1, "#8f9490", 0, 2.82, 0, 0.14);
  b.box("wood", 4.4, 0.12, 0.9, "#b98f5d", 0.6, 0.95, -0.7);
  for (const x of [-1.4, 0.6, 2.6]) b.box("wood", 0.12, 1, 0.8, DARK, x, 0.45, -0.7);
  for (let i = 0; i < 6; i++) b.box("iron", 0.07, 0.5 + (i % 3) * 0.12, 0.06, STEEL, -1 + i * 0.55, 1.75, -D / 2 + 0.1);
  crate(b, 1, 0, 1.01, 0.5, 0.6, 0.4);
  barrel(b, 2.7, 0, 0.7);
  barrel(b, 3.05, 0, 0.1);
  heap(b, -2.7, 0.9, 0.85, "#b7aa92", 4);
  return { root: b.build() };
}

/** Lagerdach mit Walm, Leiter und Bohlen. */
export function stores() {
  const b = new Builder(), W = 4.2, D = 3.6, H = 2.7;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.box("wood", 0.2, H + 0.4, 0.2, WOOD, (x * W) / 2, H / 2 - 0.15, (z * D) / 2);
    b.beam("wood", [(x * W) / 2, H - 0.7, (z * D) / 2], [x * (W / 2 - 0.7), H, (z * D) / 2], 0.12, WOOD);
  }
  b.add("roof", new THREE.ConeGeometry(3.6, 1.5, 4, 3).rotateY(Math.PI / 4).scale(1.05, 1, 0.92), "#8f9490", 0, H + 0.7, 0);
  b.box("wood", W, 0.14, D, "#b98f5d", 0, 1.15, 0);
  for (let i = 0; i < 6; i++) b.cyl("iron", 0.13, 0.13, 3, STEEL, -1.2 + i * 0.28, 1.36 + (i % 2) * 0.2, 0, Math.PI / 2, 0, 0);
  barrel(b, 1.2, 1.22, 0.4);
  barrel(b, 0.7, 0, 1);
  barrel(b, -0.2, 0, 0.9);
  heap(b, 1.7, 1.9, 0.75, "#b7aa92", 5);
  for (const s of [-1, 1]) b.beam("wood", [-1.2 + s * 0.28, -0.05, 2.9], [-1.2 + s * 0.28, H + 1, 1.7], 0.09, WOOD);
  for (let i = 1; i < 10; i++) b.box("wood", 0.55, 0.05, 0.07, "#b98f5d", -1.2, i * 0.36, 2.9 - (i * 0.36 * 1.2) / (H + 1));
  return { root: b.build() };
}

/** Eingangstor mit dem großen Schild, zwei Laternen und wehenden Fahnen. */
export function gate() {
  const root = new THREE.Group(), b = new Builder(), W = 5.6;
  for (const s of [-1, 1]) {
    b.box("wood", 0.3, 5.6, 0.3, WOOD, (s * W) / 2, 2.6, 0);
    for (const e of [-1, 1]) b.beam("wood", [(s * W) / 2, 1.8, 0], [(s * W) / 2, -0.05, e * 1.1], 0.16, WOOD);
    b.beam("wood", [(s * W) / 2, 3.1, 0], [(s * W) / 2 - s * 0.9, 3.8, 0], 0.15, WOOD);
    b.cyl("iron", 0.03, 0.03, 1.5, STEEL, (s * W) / 2, 6, 0);
    lantern(b, s * 2.45, 4.02, 0.28, 1.5);
  }
  root.add(b.build(), plank(["GROSSBAUSTELLE", "STUTTGART 21"], 0, 4.5, 0.1, W + 0.6, 1.35));
  const flags = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(1.1, 0.66, 10, 1).translate(0.55, 0, 0);
    const color = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) new THREE.Color(g.attributes.position.getY(i) > 0 ? (s < 0 ? "#2b2622" : "#b8372b") : "#e0b13f").toArray(color, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(color, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, defines: { STANDARD: "", NO_HATCH: "" } }));
    m.position.set((s * W) / 2, 6.4, 0);
    root.add(m);
    return m;
  });
  return {
    root,
    update(t) {
      for (const m of flags) {
        const p = m.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 5.2 - p.getX(i) * 4.6 + m.position.x) * p.getX(i) * 0.2);
        p.needsUpdate = true;
      }
    }
  };
}

/** Hängende Laterne an einem Galgen. */
export function gallows(b, x, z, side) {
  b.box("wood", 0.22, 3.9, 0.22, WOOD, x, 1.8, z);
  b.box("wood", 0.95, 0.14, 0.14, WOOD, x - side * 0.4, 3.55, z);
  b.beam("wood", [x, 3, z], [x - side * 0.5, 3.5, z], 0.1, WOOD);
  lantern(b, x - side * 0.75, 2.55, z, 2);
  heap(b, x, z, 0.4, "#b7aa92", 7);
}

export function barrow(b, x, z, ry) {
  b.at(x, 0, z, ry);
  b.add("iron", new THREE.CylinderGeometry(0.75, 0.42, 0.48, 4).rotateY(Math.PI / 4).scale(0.85, 1, 1.15), "#8b7a68", 0, 0.78, 0);
  heap(b, 0, 0, 0.5, "#b7aa92", 8);
  b.add("matte", new THREE.TorusGeometry(0.26, 0.06, 8, 20).rotateY(Math.PI / 2), "#2f2b28", 0, 0.32, 0.85);
  for (const s of [-1, 1]) {
    b.beam("wood", [s * 0.12, 0.34, 0.9], [s * 0.34, 0.85, -1.5], 0.07, "#8b5f3a");
    b.beam("iron", [s * 0.3, 0.55, -0.4], [s * 0.34, 0, -0.55], 0.05, STEEL);
  }
  b.beam("wood", [0.15, 0.95, 0], [0.35, 1.9, -0.5], 0.05, "#b98f5d");
  b.at();
}

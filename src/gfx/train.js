/** Der Zug: zwei Abteilwagen und die Dampflok; am hinteren Bühnle zeigen sich Bäurle und Oma. */
import * as THREE from "three";
import { Builder } from "./builder.js";
import { createFarmer, createGrandma } from "./people.js";
import { createCask, createBarrel } from "./entities.js";
import { smoothstep } from "./noise.js";
import { railHitch } from "./rope.js";
import { TOSS_WINDUP, TOSS_FOLLOW } from "../config.js";

const GREEN = "#86a578", DARKGREEN = "#5f7f58", GOLD = "#cda24a", IRON = "#554d47", WOOD = "#8a6440";
const FLOOR = 1.28, CAR_LENGTH = 9.4;

function wheelset(r, color, spokes = 9) {
  const b = new Builder();
  for (const s of [-1, 1]) {
    b.add("metal", new THREE.TorusGeometry(r - 0.04, 0.055, 8, 32).rotateY(Math.PI / 2), "#a9a49b", s * 0.76, 0, 0);
    b.cyl("matte", r * 0.2, r * 0.2, 0.14, color, s * 0.76, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < spokes; i++) b.box("matte", 0.06, (r - 0.05) * 2, 0.055, color, s * 0.76, 0, 0, (i / spokes) * Math.PI);
  }
  b.cyl("iron", 0.06, 0.06, 1.5, IRON, 0, 0, 0, 0, 0, Math.PI / 2);
  return b.build();
}

function arcRoof(w, h, d, thickness = 0.1) {
  const s = new THREE.Shape(), n = 14;
  for (let i = 0; i <= n; i++) { const x = -w / 2 + (i / n) * w; s.lineTo(x, h * (1 - Math.pow((2 * x) / w, 2))); if (i === 0) s.moveTo(x, 0); }
  for (let i = n; i >= 0; i--) { const x = -w / 2 + (i / n) * w; s.lineTo(x, h * (1 - Math.pow((2 * x) / w, 2)) - thickness); }
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d);
}

function carriage(rear) {
  const b = new Builder(), L = CAR_LENGTH, body = rear ? L - 1.5 : L, front = -L, z0 = rear ? -1.5 : 0, W = 2.75, H = 2.35;
  // Fahrgestell
  b.box("iron", 2.3, 0.26, L, IRON, 0, 1.05, -L / 2);
  b.box("wood", 2.8, 0.1, L, WOOD, 0, FLOOR - 0.06, -L / 2);
  b.box("matte", 2.7, 0.3, 0.16, "#8c2f24", 0, 1.05, 0.02);
  for (const s of [-1, 1]) {
    b.cyl("iron", 0.09, 0.09, 0.32, IRON, s * 0.85, 1.05, 0.2, Math.PI / 2);
    b.cyl("iron", 0.23, 0.23, 0.07, "#4a443e", s * 0.85, 1.05, 0.38, Math.PI / 2);
    b.box("iron", 0.12, 0.3, L * 0.62, "#4a443e", s * 1.0, 0.82, -L / 2);
  }
  b.tube("iron", [[0, 1.0, 0.1], [0, 0.98, 0.3], [0, 0.85, 0.34], [0, 0.82, 0.22]], 0.045, "#57504a", 12);
  // Kasten mit Bretterfugen und Zierleisten
  b.box("wood", W, H, body, GREEN, 0, FLOOR + H / 2, front + body / 2);
  for (const s of [-1, 1]) {
    b.box("gloss", 0.05, 0.07, body, GOLD, s * (W / 2 + 0.01), FLOOR + 0.95, front + body / 2);
    b.box("gloss", 0.05, 0.07, body, GOLD, s * (W / 2 + 0.01), FLOOR + 0.12, front + body / 2);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const z = front + (i + 0.5) * (body / n);
      b.box("wood", 0.05, 1.05, 1.02, DARKGREEN, s * (W / 2 + 0.02), FLOOR + 1.6, z);
      b.box("glow", 0.05, 0.85, 0.8, "#f1cf8c", s * (W / 2 + 0.035), FLOOR + 1.6, z);
      b.box("matte", 0.06, 0.05, 0.8, DARKGREEN, s * (W / 2 + 0.04), FLOOR + 1.68, z);
    }
    b.box("gloss", 0.12, H, 0.12, GOLD, s * (W / 2 - 0.02), FLOOR + H / 2, z0);
  }
  if (rear) {
    // Rückwand mit offener Tür, Bühne mit Geländer
    b.box("matte", 0.98, 1.95, 0.05, "#17110d", 0, FLOOR + 0.98, z0 + 0.012);
    for (const s of [-1, 1]) {
      b.box("wood", 0.12, 2.05, 0.1, "#a5794a", s * 0.55, FLOOR + 1.02, z0 + 0.04);
      b.box("wood", 0.5, 0.8, 0.06, DARKGREEN, s * 0.96, FLOOR + 1.55, z0 + 0.02);
      b.box("glow", 0.36, 0.64, 0.06, "#f1cf8c", s * 0.96, FLOOR + 1.55, z0 + 0.035);
      b.box("iron", 0.07, 2.35, 0.07, IRON, s * 1.28, FLOOR + 1.17, -0.08);
      b.box("wood", 0.72, 0.09, 0.1, "#7a5232", s * 0.98, FLOOR + 0.95, -0.06);
      for (let i = 0; i < 4; i++) b.cyl("iron", 0.022, 0.022, 0.92, IRON, s * (0.66 + i * 0.2), FLOOR + 0.46, -0.06);
      b.box("wood", 0.08, 0.09, 1.4, "#7a5232", s * 1.3, FLOOR + 0.95, -0.75);
      for (let i = 0; i < 5; i++) b.cyl("iron", 0.022, 0.022, 0.92, IRON, s * 1.3, FLOOR + 0.46, -0.2 - i * 0.28);
      b.box("wood", 0.5, 0.07, 0.35, WOOD, s * 1.05, 0.62, 0.05);
    }
    b.box("wood", 1.2, 0.12, 0.1, "#a5794a", 0, FLOOR + 2.08, z0 + 0.04);
    b.box("wood", 1.35, 0.09, 0.1, "#7a5232", 0, FLOOR + 0.95, -0.06);
    b.box("wood", 1.3, 0.62, 0.05, GREEN, 0, FLOOR + 0.52, -0.06);
    // Rote Schlusslaterne
    b.cyl("iron", 0.12, 0.13, 0.32, "#2b2623", 0.98, FLOOR + 1.16, 0);
    b.ball("glow", 0.1, "#ff4a2e", 0.98, FLOOR + 1.16, 0.08);
    b.cyl("iron", 0.03, 0.14, 0.1, "#2b2623", 0.98, FLOOR + 1.37, 0);
  }
  b.add("matte", arcRoof(3.15, 0.55, L + 0.35), "#7b8186", 0, FLOOR + H, 0.2);
  for (let i = 1; i < 6; i++) b.add("matte", arcRoof(3.19, 0.57, 0.07, 0.12), "#666c70", 0, FLOOR + H, 0.2 - i * 1.6);
  b.cyl("iron", 0.11, 0.11, 0.5, IRON, 0.7, FLOOR + H + 0.62, -5);
  // Gepäck auf dem Dach
  const y = FLOOR + H + 0.5;
  for (const [x, z, w, h, d, c] of [[-0.5, -0.8, 0.95, 0.55, 0.55, "#93502b"], [0.45, -0.9, 0.8, 0.5, 0.5, "#6d4a30"], [-0.05, -0.85, 0.75, 0.42, 0.45, "#b0813f"]]) {
    const top = x === -0.05 ? y + 0.55 : y;
    b.box("matte", w, h, d, c, x, top + h / 2 - 0.05, z, 0, x * 0.3);
    for (const s of [-1, 1]) b.box("matte", 0.07, h + 0.03, d + 0.03, "#3f281a", x + s * w * 0.28, top + h / 2 - 0.05, z, 0, x * 0.3);
  }
  for (const x of [-0.55, 0.5]) b.cyl("wood", 0.36, 0.36, 0.85, "#a07446", x, y + 0.34, -2.2);
  const group = b.build();
  const wheels = [-1.9, -L + 1.9].map((z) => {
    const w = wheelset(0.5, "#7d3a2b");
    w.position.set(0, 0.86, z);
    group.add(w);
    return w;
  });
  return { group, wheels: wheels.map((w) => [w, 0.5]) };
}

/** Blickrichtung -z, Tenderkupplung bei z = 0. */
function locomotive() {
  const b = new Builder(), black = "#474a48", green = "#5f8467", red = "#9b2f22", brass = "#d3a548";
  // Tender
  b.box("iron", 2.4, 0.25, 4.2, IRON, 0, 1.05, -2.1);
  b.box("gloss", 2.5, 1.45, 3.9, green, 0, 1.95, -2.05);
  for (const y of [1.35, 2.55]) b.box("gloss", 2.54, 0.06, 3.94, brass, 0, y, -2.05);
  for (let i = 0; i < 60; i++) b.add("matte", new THREE.DodecahedronGeometry(0.27 + ((i * 7) % 5) * 0.04), "#3a3531", ((i % 8) / 7 - 0.5) * 1.9, 2.8 + ((i * 13) % 7) * 0.06, -0.5 - Math.floor(i / 8) * 0.43, i, i * 2);
  // Führerhaus
  const c = -4.6;
  b.box("iron", 2.3, 0.28, 9.2, IRON, 0, 1.05, c - 4.4);
  b.box("wood", 2.7, 0.1, 2.3, WOOD, 0, 1.25, c - 1);
  for (const s of [-1, 1]) {
    b.box("gloss", 0.08, 1.15, 2.1, green, s * 1.3, 1.85, c - 1.05);
    for (const z of [0, -2.05]) b.box("gloss", 0.1, 1.2, 0.12, green, s * 1.3, 2.95, c - z - 2.05 + 0);
    b.box("gloss", 0.1, 0.06, 2.12, brass, s * 1.31, 2.4, c - 1.05);
  }
  b.box("gloss", 2.65, 2.2, 0.08, green, 0, 2.4, c - 2.1);
  b.add("matte", arcRoof(3.1, 0.45, 2.7), "#5a5f60", 0, 3.5, c + 0.3);
  // Kessel
  const lie = [Math.PI / 2, 0, 0];
  b.cyl("gloss", 0.82, 0.82, 5.2, green, 0, 2.35, c - 4.6, ...lie);
  b.cyl("iron", 0.86, 0.86, 1.1, black, 0, 2.35, c - 7.6, ...lie);
  b.cyl("iron", 0.7, 0.8, 0.12, "#474a49", 0, 2.35, c - 8.2, ...lie);
  for (const z of [2.3, 3.9, 5.5, 7.05]) b.cyl("metal", 0.845, 0.845, 0.09, brass, 0, 2.35, c - z, ...lie);
  b.cyl("iron", 0.24, 0.2, 1.25, black, 0, 3.7, c - 7.6);
  b.cyl("iron", 0.42, 0.25, 0.4, black, 0, 4.45, c - 7.6);
  b.cyl("metal", 0.44, 0.44, 0.07, brass, 0, 4.66, c - 7.6);
  b.cyl("metal", 0.32, 0.34, 0.5, brass, 0, 3.3, c - 4.9);
  b.ball("metal", 0.32, brass, 0, 3.55, c - 4.9);
  b.cyl("metal", 0.05, 0.05, 0.4, brass, 0.3, 3.3, c - 3);
  for (const s of [-1, 1]) {
    b.box("iron", 0.55, 0.06, 6.4, black, s * 1.05, 1.62, c - 5.2);
    b.cyl("iron", 0.27, 0.27, 0.95, black, s * 1.08, 1.02, c - 7.5, ...lie);
    b.cyl("metal", 0.17, 0.17, 0.16, brass, s * 0.75, 1.75, c - 8.75, ...lie);
    b.cyl("glow", 0.14, 0.14, 0.03, "#ffe6a8", s * 0.75, 1.75, c - 8.84, ...lie);
    b.cyl("iron", 0.23, 0.23, 0.07, "#4a443e", s * 0.85, 1.05, c - 9.4, ...lie);
  }
  b.box("matte", 2.6, 0.34, 0.2, red, 0, 1.05, c - 9.05);
  const group = b.build(), wheels = [];
  for (const [r, z] of [[0.46, -1], [0.46, -3.2], [0.78, c - 2.6], [0.78, c - 4.6], [0.46, c - 7.1]]) {
    const w = wheelset(r, red, r > 0.6 ? 12 : 9);
    w.position.set(0, r + 0.36, z);
    group.add(w);
    wheels.push([w, r]);
  }
  const rods = [-1, 1].map((s) => {
    const rod = new Builder().box("metal", 0.06, 0.12, 2.3, "#b9b4a8").build();
    group.add(rod);
    return { rod, s, z: c - 3.6 };
  });
  const chimney = new THREE.Object3D();
  chimney.position.set(0, 4.8, c - 7.6);
  group.add(chimney);
  return { group, wheels, rods, chimney };
}

export class Train {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const cars = [carriage(true), carriage(false)], loco = locomotive();
    cars[1].group.position.z = -CAR_LENGTH - 0.8;
    loco.group.position.z = -(CAR_LENGTH + 0.8) * 2;
    this.cars = [...cars.map((c) => c.group), loco.group];
    this.root.add(...this.cars);
    this.root.traverse((o) => { o.frustumCulled = false; });
    this.wheels = [...cars.flatMap((c) => c.wheels), ...loco.wheels];
    this.rods = loco.rods;
    this.chimney = loco.chimney;
    // Das Seil ist am Handlauf der Bühne festgebunden
    const hitch = railHitch();
    hitch.group.position.set(0.5, FLOOR + 0.95, -0.06);
    cars[0].group.add(hitch.group);
    this.hook = hitch.end;

    this.farmer = createFarmer();
    this.farmer.carry({ cask: [createCask(), 0.52, 1], barrel: [createBarrel(), 0.68, 0.72] });
    this.grandma = createGrandma();
    for (const p of [this.farmer, this.grandma]) {
      p.slot = new THREE.Group();
      p.slot.scale.setScalar(1.32);
      p.slot.add(p.root);
      cars[0].group.add(p.slot);
    }
    this.roll = 0;
  }

  update(dt, speed, sim, time) {
    this.root.position.z = -sim.wagonDistance;
    this.roll += speed * dt;
    for (const [w, r] of this.wheels) w.rotation.x = -this.roll / r;
    for (const { rod, s, z } of this.rods) {
      const a = -this.roll / 0.78 + (s > 0 ? Math.PI / 2 : 0);
      rod.position.set(s * 0.93, 1.14 + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3);
    }
    this.cars.forEach((c, i) => {
      c.position.y = Math.abs(Math.sin(this.roll * 0.55 + i)) * 0.022;
      c.rotation.z = Math.sin(this.roll * 0.21 + i * 1.7) * 0.007;
    });
    // Aus der dunklen Tür ans Geländer treten und wieder verschwinden
    const step = (p, t, left, x) => {
      const k = smoothstep(0, 0.3, t) * smoothstep(0, 0.35, left);
      p.slot.visible = k > 0.01;
      p.slot.position.set(x * k, FLOOR - (1 - k) * 0.25, -1.75 + k * 1.25);
      p.slot.scale.setScalar(1.32 * (0.6 + 0.4 * k));
    };
    const f = sim.farmer, g = sim.grandma, toss = sim.toss;
    if (toss.active) {
      step(this.farmer, toss.t, TOSS_WINDUP + TOSS_FOLLOW - toss.t, 0);
      this.farmer.hold(toss.kind);
      this.farmer.toss(toss.t / TOSS_WINDUP);
    } else {
      step(this.farmer, f.active ? f.t : 0, f.active ? f.dur - f.t : 0, -0.25);
      if (f.active) this.farmer.animate(f.t);
    }
    const left = !g.active ? 0 : g.thrown ? g.thrownAt + 1.4 - g.t : 4 - g.t;
    step(this.grandma, g.active ? g.t : 0, left, 0.05);
    if (g.active) this.grandma.animate(g);
  }
}

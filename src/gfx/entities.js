/** Hindernisse und Sammelobjekte: Vorrat fertiger Modelle, die der Spiellogik folgen. */
import * as THREE from "three";
import { Builder, paint } from "./builder.js";
import { createCyclist, createRaven, createRollingPin } from "./people.js";
import { rng, smoothstep, lerp } from "./noise.js";
import { LANE_WIDTH, TOSS_FLIGHT } from "../config.js";

function bufferStop() {
  const b = new Builder(), w = "#86603d", iron = "#4a443e";
  for (const s of [-1, 1]) {
    b.box("wood", 0.24, 1.75, 0.24, w, s * 0.62, 0.95, 0);
    b.beam("wood", [s * 0.62, 1.45, -0.05], [s * 0.62, 0.12, -0.95], 0.2, w);
    b.box("wood", 0.26, 0.2, 1.9, w, s * 0.62, 0.12, -0.35);
    b.cyl("iron", 0.11, 0.11, 0.22, iron, s * 0.62, 1.2, 0.24, Math.PI / 2);
    b.cyl("metal", 0.23, 0.23, 0.08, "#7a736a", s * 0.62, 1.2, 0.38, Math.PI / 2);
    b.box("iron", 0.3, 0.1, 0.3, iron, s * 0.62, 1.82, 0);
  }
  b.beam("wood", [-0.6, 0.25, 0.02], [0.6, 1.0, 0.02], 0.14, w);
  b.beam("wood", [0.6, 0.25, -0.02], [-0.6, 1.0, -0.02], 0.14, w);
  b.box("wood", 1.85, 0.42, 0.18, "#f0e4cc", 0, 1.2, 0.12);
  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Shape([[-0.12, -0.21], [0.06, -0.21], [0.2, 0.21], [0.02, 0.21]].map((p) => new THREE.Vector2(...p)));
    b.add("matte", new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), "#b8372b", i * 0.33 - 0.04, 1.2, 0.2);
  }
  b.cyl("iron", 0.12, 0.12, 0.26, "#2b2623", 0, 1.6, 0.05);
  b.ball("glow", 0.1, "#ff5a38", 0, 1.6, 0.13);
  return b.build();
}

/** Liegt quer auf dem Bauch; Achse entlang x. */
export function createCask() {
  const b = new Builder(), profile = [];
  const r = (t) => 0.4 + 0.12 * (1 - Math.pow(t * 2 - 1, 2));
  for (let i = 0; i <= 14; i++) profile.push(new THREE.Vector2(r(i / 14), i / 14 * 1.25 - 0.625));
  const staves = new THREE.LatheGeometry(profile, 36);
  b.add("matte", staves, (x, y, z) => {
    const k = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 18);
    return ["#a9743f", "#946234", "#b5824c"][(k * 7) % 3];
  }, 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    b.cyl("wood", 0.39, 0.39, 0.03, "#a97c4b", s * 0.58, 0, 0, 0, 0, Math.PI / 2);
    for (const x of [0.2, 0.42, 0.6]) b.add("iron", new THREE.TorusGeometry(r((x / 0.625 + 1) / 2) + 0.004, 0.026, 6, 36).scale(1, 1, 1.8).rotateY(Math.PI / 2), "#5a534c", s * x, 0, 0);
  }
  b.cyl("wood", 0.06, 0.06, 0.08, "#5d3d22", 0, 0.52, 0);
  const inner = b.build(), group = new THREE.Group();
  inner.position.y = 0.52;
  group.add(inner);
  group.userData.roll = inner;
  return group;
}

/** Das große Fass steht hochkant und überragt das Böckle. */
export function createBarrel() {
  const group = createCask(), inner = group.userData.roll;
  inner.rotation.z = Math.PI / 2;
  inner.scale.setScalar(1.46);
  inner.position.y = 0.92;
  return group;
}

function suitcase() {
  const b = new Builder(), leather = "#a85a2c", dark = "#5e3219", brass = "#d6ab4f";
  b.box("matte", 1.3, 0.8, 0.52, leather, 0, 0.42, 0);
  b.box("matte", 1.34, 0.045, 0.56, dark, 0, 0.6, 0);
  for (const s of [-1, 1]) {
    b.box("matte", 0.1, 0.84, 0.57, dark, s * 0.38, 0.42, 0);
    b.box("metal", 0.14, 0.1, 0.04, brass, s * 0.38, 0.5, 0.29);
    for (const y of [0.09, 0.75]) for (const z of [-1, 1]) b.ball("matte", 0.095, dark, s * 0.6, y, z * 0.21);
  }
  b.box("metal", 0.2, 0.16, 0.04, brass, 0, 0.58, 0.275);
  b.tube("matte", [[-0.17, 0.82, 0], [-0.13, 0.95, 0], [0.13, 0.95, 0], [0.17, 0.82, 0]], 0.032, dark, 14);
  b.box("matte", 0.17, 0.26, 0.015, "#efe3c4", 0.2, 0.68, 0.3, 0, 0, 0.25);
  b.box("matte", 0.24, 0.17, 0.012, "#4d6f7c", -0.1, 0.27, 0.268, 0, 0, 0.1);
  b.box("matte", 0.18, 0.18, 0.012, "#d3b04a", 0.17, 0.2, 0.268, 0, 0, -0.2);
  return b.build();
}

function hay() {
  const b = new Builder(), r = rng(21);
  const pts = [[0, 1.12], [0.42, 1.08], [0.47, 0.95], [0.3, 0.55], [0.5, 0.08], [0.42, 0], [0, 0]].reverse().map((p) => new THREE.Vector2(...p));
  b.add("matte", new THREE.LatheGeometry(pts, 24), (x, y, z) => (Math.sin(Math.atan2(z, x) * 23) > 0 ? "#d9b257" : "#bd9340"));
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.283, top = r() < 0.7, y = top ? 0.95 : 0.35;
    b.beam("matte", [Math.cos(a) * 0.33, y - 0.3, Math.sin(a) * 0.33], [Math.cos(a) * (0.42 + r() * 0.22), top ? y + 0.15 + r() * 0.3 : 0.02 + r() * 0.1, Math.sin(a) * (0.42 + r() * 0.22)], 0.02, i % 2 ? "#e8c873" : "#b88f3e");
  }
  b.add("gloss", new THREE.TorusGeometry(0.325, 0.05, 8, 28).rotateX(Math.PI / 2), "#a83a2a", 0, 0.55, 0);
  for (const s of [-1, 1]) b.add("gloss", new THREE.TorusGeometry(0.09, 0.03, 8, 16).scale(1.3, 0.8, 1), "#a83a2a", s * 0.11, 0.56, 0.36, 0, 0, s * 0.4);
  return b.build();
}

export function brezelGeometry() {
  // Vom linken Ärmle über den Knoten, rechten Bogen, Bauch und zurück
  const half = [[-0.25, -0.24, 0.07], [-0.12, -0.05, 0.07], [0.0, 0.07, 0.06], [0.07, 0.16, -0.03], [0.17, 0.31, 0], [0.35, 0.37, 0], [0.5, 0.24, 0], [0.5, 0.0, 0], [0.36, -0.24, 0], [0.18, -0.36, 0]];
  const other = half.slice().reverse().map(([x, y, z]) => [-x, y, z > 0 && y > 0 ? -z : z]);
  const pts = [...half, [0, -0.39, 0], ...other].map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts), seg = 90, rad = 10;
  const g = new THREE.TubeGeometry(curve, seg, 1, rad), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, m = 1 - Math.abs(t * 2 - 1);
    curve.getPointAt(t, c);
    const r = lerp(0.045, 0.108, smoothstep(0, 1, m)) * (i === 0 || i === seg ? 0.4 : 1);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const split = new THREE.Color("#f0d3a0"), crust = new THREE.Color("#b5642a"), deep = new THREE.Color("#8a4219");
  paint(g, (x, y, z) => {
    const cut = smoothstep(-0.31, -0.35, y) * smoothstep(-0.44, -0.4, y) * smoothstep(0.2, 0.14, Math.abs(x)) * smoothstep(0.03, 0.06, Math.abs(z));
    return deep.clone().lerp(crust, smoothstep(-0.06, 0.08, Math.abs(z) + y * 0.15)).lerp(split, cut);
  });
  const b = new Builder(), r = rng(3);
  b.add("gloss", g, null);
  for (let i = 0; i < 34; i++) {
    curve.getPointAt(0.12 + r() * 0.76, c);
    if (c.y < -0.3) continue;
    b.box("matte", 0.034, 0.034, 0.034, "#fffaf0", c.x + (r() - 0.5) * 0.1, c.y + (r() - 0.5) * 0.1, (r() < 0.5 ? -1 : 1) * 0.085, r() * 3, r() * 3);
  }
  return b;
}

const FACTORY = {
  buffer_stop: () => bufferStop(),
  cask: () => createCask(),
  barrel: () => createBarrel(),
  suitcase: () => suitcase(),
  hay: () => hay(),
  brezel: () => brezelGeometry().build(),
  rolling_pin: () => { const p = createRollingPin(); p.scale.setScalar(1.5); return p; },
  bicyclist: () => { const c = createCyclist(); c.root.userData.actor = c; return c.root; },
  raven: () => { const c = createRaven({ grimace: true }); c.root.userData.actor = c; c.root.scale.setScalar(1.35); return c.root; }
};

/** Höhe eines geworfenen Fasses: Bogen vom Bühnle, danach zwei kleine Hüpfer passend zum Rumpeln der Spiellogik. */
export const TOSS_HEIGHT = 2.2;
function tossHeight(t) {
  const hop = (from, length, h) => (t > from && t < from + length ? 4 * h * ((t - from) / length) * (1 - (t - from) / length) : 0);
  const u = t / TOSS_FLIGHT;
  return u < 1 ? TOSS_HEIGHT * (1 - u) + 2.4 * u * (1 - u) : hop(TOSS_FLIGHT, 0.3, 0.34) + hop(TOSS_FLIGHT + 0.3, 0.18, 0.12);
}

export class Entities {
  constructor(scene) {
    this.scene = scene;
    this.pool = {};
    this.active = new Map();
    this.models = {};
    for (const [kind, n] of Object.entries({ brezel: 40, buffer_stop: 4, cask: 8, barrel: 2, suitcase: 8, hay: 2, bicyclist: 2, raven: 2, rolling_pin: 2 })) {
      this.pool[kind] = [];
      for (let i = 0; i < n; i++) this.release(kind, this.create(kind));
    }
  }

  create(kind) {
    let model;
    if (kind === "bicyclist" || kind === "raven" || !this.models[kind]) model = FACTORY[kind]();
    else model = this.models[kind].clone();
    if (kind === "cask") model.userData = { roll: model.children[0] };
    this.models[kind] ||= model;
    model.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(model);
    return model;
  }

  release(kind, model) {
    model.visible = false;
    this.pool[kind].push(model);
  }

  /** Vor einem Neustart: Die Spiellogik zählt ihre Nummern wieder von vorne. */
  clear() {
    for (const { kind, model } of this.active.values()) this.release(kind, model);
    this.active.clear();
  }

  update(sim, time) {
    const seen = new Set();
    for (const e of sim.entities) {
      seen.add(e.id);
      let slot = this.active.get(e.id);
      if (slot && slot.kind !== e.kind) {
        this.release(slot.kind, slot.model);
        slot = null;
      }
      if (!slot) {
        slot = { kind: e.kind, model: this.pool[e.kind].pop() || this.create(e.kind) };
        this.active.set(e.id, slot);
      }
      this.place(e, slot.model, sim, time);
    }
    for (const [id, slot] of this.active) {
      if (seen.has(id)) continue;
      this.active.delete(id);
      this.release(slot.kind, slot.model);
    }
  }

  place(e, m, sim, time) {
    const rear = sim.wagonDistance, x = e.lane * LANE_WIDTH;
    m.visible = true;
    m.position.set(x, 0.12, -e.d);
    if (e.type === "collect") {
      // In der Gleismitte tauchen Brezeln erst hinter dem Zug auf
      const appear = e.lane === 0 ? smoothstep(rear + 0.2, rear - 1.6, e.d) : smoothstep(92, 82, e.d);
      m.visible = appear > 0.01;
      m.scale.setScalar(appear * (e.kind === "hay" ? 1.05 : 1.25));
      m.position.y = e.h + (e.kind === "hay" ? 0.18 + Math.abs(Math.sin(time * 3)) * 0.12 : 0.92 + Math.sin(time * 4 + e.id) * 0.07);
      m.rotation.y = e.kind === "hay" ? time * 1.2 : Math.sin(time * 2.6 + e.d * 0.12) * 0.75;
      return;
    }
    if (e.kind === "rolling_pin") {
      const t = 1 - e.d / rear;
      m.position.x = x * smoothstep(0, 0.7, t);
      m.position.y = lerp(3.4, 1.75, smoothstep(0, 0.6, t)) + Math.sin(Math.min(1, t) * Math.PI) * 0.5;
      m.rotation.set(time * 17, 0.35, 0.1);
      return;
    }
    if (e.kind === "raven") {
      // Hoch über der Strecke anfliegen, dann im Sturzflug auf Kopfhöhe. Neben dem Zug bleibt er weit genug
      // draußen und zieht erst hinter dem letzten Wagen in seine Spur.
      const side = e.lane || (e.id % 2 ? 1 : -1), dive = smoothstep(48, 9, e.d), up = smoothstep(-1, -9, e.d);
      const path = (d) => x + side * Math.pow(Math.pow((1 - smoothstep(48, 9, d)) * 7, 4) + Math.pow((e.lane ? 1.6 : 3.9) * smoothstep(3.5, rear + 1, d), 4), 0.25);
      const turn = Math.max(-0.5, Math.min(0.5, Math.atan(path(e.d - 0.5) - path(e.d + 0.5))));
      m.position.x = path(e.d);
      m.position.y = lerp(11, 1.75, dive) + up * 3;
      m.rotation.set((1 - dive) * 0.2 + dive * (1 - smoothstep(16, 9, e.d)) * 0.5 - up * 0.5, turn, -turn * 0.8);
      m.userData.actor.animate(time * 13, 1 - dive * 0.35);
      return;
    }
    if (e.kind === "bicyclist") {
      m.userData.actor.animate(e.age * 9);
      m.rotation.z = Math.sin(e.age * 9) * 0.04;
      m.position.y = 0.04;
      return;
    }
    m.rotation.set(0, 0, 0);
    if (e.kind === "barrel") {
      // Überschlägt sich im Flug und kommt hochkant auf; danach wackelt es kurz nach
      const t = e.flight || 0, u = Math.min(1, t / TOSS_FLIGHT), rest = Math.max(0, t - TOSS_FLIGHT);
      m.visible = e.toss === "thrown";
      m.position.y = 0.1 + tossHeight(t) * 0.9;
      m.scale.setScalar(lerp(0.72, 1, smoothstep(0, 0.8, u)));
      m.rotation.set((1 - u) * -1.5, 0, Math.sin(rest * 15) * 0.12 * Math.exp(-rest * 5));
      return;
    }
    if (e.kind === "cask") {
      // Liegt still, in der Mitte fliegt es erst vom Bühnle herunter
      const t = e.toss ? e.flight || 0 : Infinity;
      m.visible = !e.toss || e.toss === "thrown";
      m.position.y = 0.1 + (e.toss ? tossHeight(t) : 0);
      m.userData.roll.rotation.x = (e.id % 5) - Math.max(0, 1 - t / (TOSS_FLIGHT + 0.48)) ** 2 * 9;
      m.rotation.y = ((e.id % 7) - 3) * 0.05 * (e.toss ? smoothstep(0, TOSS_FLIGHT, t) : 1);
      return;
    }
    // Koffer in der Mitte purzeln vom Wagendach und bleiben auf den Schwellen liegen
    if (e.lane === 0) {
      const t = (rear + 0.6 - e.d) / 5.5;
      m.visible = t > 0;
      const bounce = t > 1 && t < 1.5 ? Math.sin((t - 1) * 2 * Math.PI) * 0.32 : 0;
      m.position.y = 0.2 + (t < 1 ? 4.3 * (1 - t * t) : bounce);
      if (t < 1) m.rotation.x = (1 - t) * 2.4;
      m.rotation.y = (e.id % 7) * 0.09 - 0.27;
      if (t > 1 && !e.landed) {
        e.landed = true;
        e.justLanded = true;
      }
    } else if (e.kind === "suitcase") {
      m.rotation.y = (e.id % 9) * 0.1 - 0.4;
    }
  }
}

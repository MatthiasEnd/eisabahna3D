/** Zeigt den Zustand der Spiellogik in 3D: Szene, Kamera, Effekte und das Finale. */
import * as THREE from "three";
import { uBend, uTime, bendPoint } from "./bend.js";
import { Sky } from "./sky.js";
import { Terrain } from "./terrain.js";
import { Props } from "./props.js";
import { Train } from "./train.js";
import { Places } from "./places.js";
import { Mist } from "./mist.js";
import { Entities } from "./entities.js";
import { Particles } from "./particles.js";
import { InkPass } from "./ink.js";
import { createGoat, HEAD } from "./goat.js";
import { createRaven } from "./people.js";
import { Rope } from "./rope.js";
import { detail } from "./sdf.js";
import { lerp, smoothstep, clamp } from "./noise.js";
import { REUTE_AT } from "./land.js";
import { LANE_WIDTH, LAP_LENGTH, TURN, lapPosition } from "../config.js";

const QUALITY = {
  high: { ratio: 2, samples: 4, shadow: 2048, density: 1, fur: 14, cell: 1 },
  medium: { ratio: 1.5, samples: 2, shadow: 1024, density: 0.65, fur: 8, cell: 1.18 },
  low: { ratio: 1, samples: 0, shadow: 0, density: 0.4, fur: 5, cell: 1.35 }
};
export const QUALITY_LEVELS = Object.keys(QUALITY);

/** Sparstufen, falls das Gerät nicht mitkommt: Auflösung, Anteil von Fell und Gräsern, Schatten. */
const LOADS = [
  { scale: 1, fur: 1, grass: 1, shadow: true },
  { scale: 0.85, fur: 0.75, grass: 0.75, shadow: true },
  { scale: 0.72, fur: 0.6, grass: 0.55, shadow: true },
  { scale: 0.72, fur: 0.5, grass: 0.45, shadow: false },
  { scale: 0.6, fur: 0.4, grass: 0.3, shadow: false },
  { scale: 0.5, fur: 0.3, grass: 0.2, shadow: false }
];
export const MAX_LOAD = LOADS.length - 1;

/** Mit ruhiger Kamera: so viel von Kurven und Seitenbewegung bleibt übrig. */
const CALM = { curve: 0.3, follow: 0.35, turn: 0.13 };
/** Anteil der großen Kurve, in dem die Krümmung zu- und wieder abnimmt. */
const EASE = 0.3;

/** Krümmung (0..1) und schon gedrehter Anteil der großen Kurve an der Stelle at. */
function turnAt(at) {
  const u = clamp((at - TURN.from) / (TURN.to - TURN.from)), k = 1 / (1 - EASE);
  if (u < EASE) return [u / EASE, (k * u * u) / (2 * EASE)];
  if (u <= 1 - EASE) return [1, k * (u - EASE / 2)];
  return [(1 - u) / EASE, 1 - (k * (1 - u) ** 2) / (2 * EASE)];
}

export class View {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.q = QUALITY[quality];
    this.renderer.shadowMap.enabled = this.q.shadow > 0;
    detail.cell = this.q.cell;

    const scene = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1400);
    this.cam = { x: 0, y: 4.4, z: 6.9, look: new THREE.Vector3(0, 1.5, -10) };
    this.scroll = new THREE.Group();
    scene.add(this.scroll);

    this.sky = new Sky(scene, Math.max(512, this.q.shadow));
    this.terrain = new Terrain(this.scroll, scene);
    this.props = new Props(this.scroll, this.q.density);
    this.places = new Places(this.scroll, (group) => this.warm(group));
    this.mist = new Mist(scene);
    this.calm = false;
    this.curve = this.follow = this.turnAmount = 1;
    this.lap = this.turns = 0;
    this.train = new Train(scene);
    this.entities = new Entities(scene);
    this.particles = new Particles(scene);
    this.goat = createGoat({ furLayers: this.q.fur });
    this.goat.root.rotation.order = "YXZ";
    this.goat.root.traverse((o) => { o.frustumCulled = false; });
    scene.add(this.goat.root);
    this.rope = new Rope(scene);
    this.ravens = Array.from({ length: 5 }, (_, i) => {
      const r = createRaven();
      scene.add(r.root);
      r.root.traverse((o) => { o.castShadow = false; }); // kreisen weit außerhalb des Schattenbereichs
      return { ...r, a: i * 1.4, radius: 16 + i * 7, height: 13 + i * 3.4, speed: 0.22 + (i % 3) * 0.05, cx: (i % 2 ? 1 : -1) * (12 + i * 5), cz: -48 - i * 16 };
    });
    this.ink = new InkPass(this.q.samples);

    this.time = 0;
    this.shake = 0;
    this.hit = 0;
    this.stepPhase = 0;
    this.finale = null;
    this.scale = 1;
    this.load = 0;
    this.v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.resize();
  }

  /** Bilder eines neuen Ortes gleich auf die Grafikkarte laden, damit es beim ersten Anblick nicht ruckelt. */
  warm(group) {
    group.traverse((o) => {
      const map = o.material && o.material.map;
      if (!map) return;
      if (map.image && map.image.complete !== false) this.renderer.initTexture(map);
      else setTimeout(() => this.warm(o), 250);
    });
  }

  /** Weniger Kurven und Seitenbewegung für alle, denen sonst schwindlig wird. */
  setCalm(calm, instant = false) {
    this.calm = calm;
    if (!instant) return;
    this.curve = calm ? CALM.curve : 1;
    this.follow = calm ? CALM.follow : 1;
    this.turnAmount = calm ? 0 : 1;
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, this.q.ratio) * this.scale;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.ink.setSize(Math.floor(w * ratio), Math.floor(h * ratio), ratio);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Hochkant so weit öffnen, dass alle drei Spuren ins Bild passen
    this.camera.fov = clamp(2 * Math.atan(Math.tan(0.44) / Math.min(1, aspect * 1.05)) * 57.3, 47, 74);
    this.portrait = aspect < 0.8;
    this.camera.updateProjectionMatrix();
  }

  /** Sparstufe 0 (alles) bis MAX_LOAD wählen. */
  setLoad(level) {
    const step = LOADS[level];
    this.load = level;
    this.scale = step.scale;
    this.sky.sun.castShadow = step.shadow && this.q.shadow > 0;
    this.goat.setFur(step.fur);
    this.props.setGrass(step.grass);
    this.resize();
  }

  reset() {
    this.finale = null;
    this.particles.clear();
    this.entities.clear();
    this.goat.body.add(this.goat.head);
    this.goat.head.position.set(0, 0.52, -0.8);
    this.goat.head.rotation.set(0, 0, 0);
    this.goat.head.scale.setScalar(HEAD);
    this.goat.root.visible = true;
  }

  goatPoint(height = 2) {
    const p = this.goat.root.position;
    return new THREE.Vector3(p.x, p.y + height, p.z);
  }

  /** Weltpunkt in Bildschirmpixel. */
  project(point) {
    const v = bendPoint(point.clone()).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height };
  }

  // --- Reaktionen auf Ereignisse ------------------------------------------

  onEvent(type, data, sim) {
    const x = sim.goat.x * LANE_WIDTH, y = sim.goat.y, P = this.particles;
    const dust = { color: "#d9c8a0", size: 0.42, grow: 1.1, life: 0.45, alpha: 0.75, spin: 1 };
    if (type === "shift") P.burst("dust", 5, x, 0.2, 0.2, 1.6, { ...dust, vx: -data.dir * 2.4 });
    else if (type === "land") P.burst("dust", 8, x, 0.2, 0, 2.6, dust);
    else if (type === "brezel" || type === "heal" || type === "hay") {
      const color = type === "brezel" ? "#ffd36a" : "#e9c665";
      P.burst("star", 6, x, y + 1.3, -0.5, 3.4, { color, size: 0.26, life: 0.45, drift: 0.2, gravity: 5 });
    } else if (type === "dodge") {
      if (data.entity.kind === "raven") P.burst("feather", 9, x, 1.9, 0, 3.2, { color: "#2d2d36", size: 0.36, life: 0.9, gravity: 2, drift: 0.4 });
      else P.burst("star", 5, x, y + 1.2, 0, 3, { color: "#fff1c4", size: 0.24, life: 0.4, drift: 0.3 });
    } else if (type === "thud") {
      P.burst("dust", Math.round(8 * data.strength), data.entity.lane * LANE_WIDTH, 0.3, -data.entity.d, 2.4, { ...dust, size: 0.7 * (0.5 + data.strength / 2), grow: 1.2, life: 0.5, alpha: 0.8 });
    } else if (type === "hit") {
      this.shake = 1;
      this.hit = 1;
      P.burst("dust", 9, x, 1, -0.6, 3.4, { ...dust, size: 0.7 });
      P.burst("star", 7, x, 1.7, -0.6, 4.6, { color: "#ffe08a", size: 0.4, life: 0.6, drift: 0.2, gravity: 6 });
      P.burst("crumb", 7, x, 0.9, -0.8, 5, { color: "#a0713f", size: 0.24, life: 0.7, gravity: 14, drift: 0.4 });
    } else if (type === "over") {
      this.startFinale();
    }
  }

  startFinale() {
    const head = this.goat.head;
    this.finale = { t: 0, from: head.getWorldPosition(new THREE.Vector3()), impact: false };
    this.scene.attach(head);
    this.goat.root.visible = false;
    const p = this.goat.root.position;
    this.particles.burst("dust", 22, p.x, 1, 0, 3.5, { color: "#efe4ca", size: 1.1, grow: 1.6, life: 1, drift: 0.05 });
    this.shake = 1.2;
  }

  updateFinale(dt) {
    const f = this.finale, head = this.goat.head;
    f.t += dt;
    const end = this.v[2].set(0, 2.45, this.train.root.position.z + 0.42);
    const u = clamp((f.t - 0.12) / 0.7);
    head.position.lerpVectors(f.from, end, u);
    head.position.y += Math.sin(u * Math.PI) * 3;
    head.scale.setScalar(HEAD + u * 0.55);
    head.visible = true;
    if (u < 1) head.rotation.set(f.t * -9, f.t * 4, 0);
    else {
      head.rotation.set(-0.3, Math.PI, 0.28 + Math.sin(f.t * 5) * 0.12);
      if (Math.random() < dt * 9) {
        const a = this.time * 5;
        this.particles.spawn("star", end.x + Math.cos(a) * 0.9, end.y + 0.85, end.z + Math.sin(a) * 0.4, { color: "#ffd97a", size: 0.34, life: 0.6, spin: 3, drift: 0 });
      }
    }
    if (u >= 1 && !f.impact) {
      f.impact = true;
      this.shake = 1.3;
      this.particles.burst("star", 14, end.x, end.y, end.z + 0.3, 5, { color: "#ffd97a", size: 0.5, life: 0.8, drift: 0 });
      this.particles.burst("crumb", 10, end.x, end.y, end.z + 0.3, 5, { color: "#6f8a5c", size: 0.3, life: 0.8, gravity: 12, drift: 0 });
      return "impact";
    }
    return null;
  }

  // --- Bild ----------------------------------------------------------------

  /** mode: "title" | "playing" | "paused" | "finale" | "ended". Liefert ggf. "impact". */
  update(dt, sim, mode, distance, speed) {
    this.time += dt;
    uTime.value = this.time;
    const t = this.time, event = this.finale ? this.updateFinale(dt) : null;

    this.scroll.position.z = distance;
    const at = lapPosition(distance), ease = Math.min(1, dt * 1.2);
    this.curve += ((this.calm ? CALM.curve : 1) - this.curve) * ease;
    this.follow += ((this.calm ? CALM.follow : 1) - this.follow) * ease;
    // Die große Kurve legt sich fest, bevor sie beginnt. Ein späterer Wechsel der Einstellung gilt erst in der nächsten Runde
    if (at < TURN.from - 20) this.turnAmount = this.calm ? 0 : 1;
    const lap = Math.floor(distance / LAP_LENGTH);
    if (lap !== this.lap) {
      this.turns = lap > this.lap ? this.turns + this.turnAmount : 0;
      this.lap = lap;
    }
    const [turning, turned] = turnAt(at);
    const wind = (Math.sin(distance * 0.0061) * 0.62 + Math.sin(distance * 0.0137 + 2) * 0.38) * 0.00105 * this.curve * (1 - turning);
    const bend = (TURN.angle / (TURN.to - TURN.from) / (1 - EASE) / 2) * turning * lerp(CALM.turn, 1, this.turnAmount);
    // Kurven und Kuppen; am See bleibt das Land flach
    const flat = smoothstep(TURN.from - 420, TURN.from - 200, at) * (1 - smoothstep(TURN.to, TURN.to + 120, at));
    uBend.value.set(wind + bend, lerp(-0.00018 + Math.sin(distance * 0.0083 + 1) * 0.00012 * this.curve, -0.00006, flat));

    const g = sim.goat, gx = g.x * LANE_WIDTH;
    if (!this.finale) {
      this.goat.root.position.set(gx, 0, 0);
      this.goat.animate(g, t);
      const y = this.goat.root.position.y;
      this.goat.root.position.y = y + 0.18;
      // Ein Treffer rüttelt nur das Böckle, das Bild bleibt ruhig
      const jolt = this.shake * this.shake * (this.calm ? 0.05 : 0.13);
      this.goat.root.position.x += Math.sin(t * 61) * jolt;
      this.goat.root.position.y += Math.abs(Math.sin(t * 47)) * jolt;
    }
    this.train.update(dt, speed, sim, t);
    this.entities.update(sim, t);
    for (const e of sim.entities) if (e.justLanded) {
      e.justLanded = false;
      this.particles.burst("dust", 7, e.lane * LANE_WIDTH, 0.3, -e.d, 2.4, { color: "#d9c8a0", size: 0.7, grow: 1.2, life: 0.5, alpha: 0.8 });
    }

    // Kamera folgt weich, sinkt beim Ducken etwas ab und bleibt im Tunnel unter dem Gewölbe
    const follow = 1 - Math.exp(-dt * 7), rush = (speed - 12) / 18;
    const goal = mode === "title" ? { x: 3.6, y: 2.7, z: 5.8, lx: 0.4, ly: 1.7, lz: -7 }
      : { x: gx * 0.5 * this.follow, y: (this.portrait ? 5.2 : 4.25) + g.y * 0.08, z: (this.portrait ? 8.1 : 6.9) - rush * 0.5, lx: gx * 0.34 * this.follow, ly: 1.55, lz: -9.5 };
    if (this.finale) Object.assign(goal, { x: 1.2, y: 3.3, z: lerp(6.9, this.train.root.position.z + 8.4, smoothstep(0, 1.1, this.finale.t)), lx: 0, ly: 2.5, lz: this.train.root.position.z });
    this.cam.x += (goal.x - this.cam.x) * follow;
    this.cam.y += (goal.y - this.cam.y) * follow;
    this.cam.z += (goal.z - this.cam.z) * follow;
    this.cam.look.x += (goal.lx - this.cam.look.x) * follow;
    this.cam.look.y += (goal.ly - this.cam.look.y) * follow;
    this.cam.look.z += (goal.lz - this.cam.look.z) * follow;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.hit = Math.max(0, this.hit - dt * 2.4);
    this.camera.position.set(this.cam.x, this.cam.y, this.cam.z);
    this.camera.lookAt(this.cam.look);

    const inside = this.terrain.update(distance, this.cam.z);
    this.props.update(distance);
    this.places.update(distance, t);
    this.mist.update(distance, t);
    const mist = this.mist.level;
    this.sky.update({ p: at / LAP_LENGTH, inside, heading: wind * 280, turn: turned, turns: this.turns, amount: this.turnAmount, mist, at, time: t });
    this.particles.light.copy(this.sky.mood.tint).multiplyScalar(1 - inside * 0.45);
    // Klare Luft am See und beim Blick hinüber zum Kloster Reute
    const clear = smoothstep(REUTE_AT - 260, REUTE_AT - 190, at) * (1 - smoothstep(REUTE_AT - 20, REUTE_AT + 60, at));
    this.scene.fog.density = lerp(lerp(0.0058 - flat * 0.0013 - clear * 0.0026, 0.017, mist), 0.011, inside);

    // Seil vom Knoten am Geländer zur Schlinge um den Hals
    const hook = this.train.hook.getWorldPosition(this.v[0]);
    const collar = this.finale ? this.v[1].copy(this.goat.head.position).add({ x: 0.1, y: -0.35, z: 0 }) : this.goat.ropeAnchor.getWorldPosition(this.v[1]);
    this.rope.update(hook, collar, this.finale ? 0.3 : 0.5 + Math.sin(t * 5) * 0.1 - g.y * 0.12, Math.sin(t * 3.1) * 0.12 - g.lean * 1.1);

    this.updateRavens(t);
    this.emitAmbient(dt, sim, speed, mode);
    this.particles.update(dt, speed);
    return event;
  }

  updateRavens(t) {
    for (const r of this.ravens) {
      const a = r.a + t * r.speed;
      r.root.position.set(r.cx + Math.cos(a) * r.radius, r.height + Math.sin(a * 2.3) * 1.6, r.cz + Math.sin(a) * r.radius);
      r.root.rotation.set(0, -a, -0.35);
      const glide = smoothstep(-0.2, 0.5, Math.sin(t * 0.9 + r.a * 3));
      r.animate(t * 8 + r.a * 5, 1 - glide * 0.9);
    }
  }

  emitAmbient(dt, sim, speed, mode) {
    const P = this.particles, chance = (rate) => Math.random() < dt * rate;
    if (chance(11)) {
      const c = this.train.chimney.getWorldPosition(this.v[2]);
      P.spawn(Math.random() < 0.8 ? "smoke" : "wisp", c.x, c.y, c.z, {
        vx: (Math.random() - 0.5) * 1.4, vy: 3.4 + Math.random() * 1.6, size: 1.2, grow: 2.3, life: 2.3, spin: (Math.random() - 0.5) * 0.9, alpha: 0.92,
        rot: (Math.random() - 0.5) * 0.8, drift: 0.55, gravity: 0.6
      });
    }
    const vent = this.v[1];
    for (const { point, kind, size } of this.places.activeVents()) {
      point.getWorldPosition(vent);
      if (vent.z > 6 || vent.z < -190 || !chance(kind === "steam" ? 1.5 : 2.4)) continue;
      const soot = kind === "soot", steam = kind === "steam";
      P.spawn(steam ? "dust" : "smoke", vent.x, vent.y, vent.z, {
        vx: 0.4 + Math.random() * 0.5, vy: steam ? 0.7 : 1.7, size: size * (steam ? 0.9 : 1.1), grow: size * (steam ? 0.7 : 1.1), life: steam ? 2.2 : 3,
        alpha: steam ? 0.28 : 0.75, spin: (Math.random() - 0.5) * 0.5, color: soot ? "#8f877b" : "#ffffff"
      });
    }
    const z = this.train.root.position.z;
    if (chance(5)) {
      const s = Math.random() < 0.5 ? -1 : 1;
      P.spawn("smoke", s * 1.2, 0.5, z - 1 - Math.random() * 4, { vx: s * (1 + Math.random()), vy: 0.5, size: 0.5, grow: 1.3, life: 0.9, alpha: 0.45, drift: 0.3 });
    }
    const f = sim.farmer;
    if (f.active && f.t > 0.4 && f.t < f.dur - 0.4 && chance(6)) {
      const p = this.train.farmer.pipe.getWorldPosition(this.v[2]);
      P.spawn("wisp", p.x, p.y + 0.1, p.z, { vx: 0.4 + Math.random() * 0.3, vy: 0.9, size: 0.28, grow: 0.65, life: 1.3, alpha: 0.85, rot: 0, drift: 0.05 });
    }
    if (mode !== "playing" && mode !== "title") return;
    const g = sim.goat, x = g.x * LANE_WIDTH, dust = { color: "#d3c19a", size: 0.26, grow: 0.9, life: 0.4, alpha: 0.6, spin: 1 };
    const phase = Math.floor(g.runPhase * 2);
    if (phase !== this.stepPhase) {
      this.stepPhase = phase;
      if (g.y < 0.05) P.spawn("dust", x + (phase % 2 ? 0.2 : -0.2), 0.16, 0.5, { ...dust, vy: 0.7 });
    }
    if (g.duck > 0 && chance(34)) P.spawn("dust", x + (Math.random() - 0.5) * 1.3, 0.2, 0.4, { ...dust, vx: (Math.random() - 0.5) * 3, vy: 1.2, size: 0.4 });
    for (const e of sim.entities) if (e.kind === "bicyclist" && e.d > -2 && e.d < 60 && chance(14)) {
      P.spawn("dust", e.lane * LANE_WIDTH, 0.15, -e.d - 0.7, { ...dust, vy: 0.8 });
    }
    // Funken aus dem Schornstein bei hohem Tempo
    if (speed > 17 && chance((speed - 17) * 1.1)) {
      const c = this.train.chimney.getWorldPosition(this.v[2]);
      P.spawn("star", c.x, c.y, c.z, { vx: (Math.random() - 0.5) * 3, vy: 4 + Math.random() * 3, size: 0.2, life: 1, gravity: 6, drift: 0.5, color: "#ffab4a", spin: 8 });
    }
  }

  render() {
    const u = this.ink.material.uniforms;
    u.time.value = this.time;
    u.hit.value = this.hit;
    this.ink.render(this.renderer, this.scene, this.camera);
  }
}

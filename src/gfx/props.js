/** Bäume, Büsche, Gräser, Zäune, Kühe und Telegrafenmasten entlang der Strecke. */
import * as THREE from "three";
import { Builder, TEX, MAT, paint } from "./builder.js";
import { Blob } from "./sdf.js";
import { groundHeight } from "./terrain.js";
import { rng, hash2, smoothstep } from "./noise.js";
import { STATIONS, TUNNELS, lapPosition, LAP_LENGTH } from "../config.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const VIEW = 235, BEHIND = 14;

const foliage = (map) => new THREE.MeshStandardMaterial({
  map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, defines: { STANDARD: "", SWAY: "0.012", INK: "0.8" }
});

/** Laubkrone aus vielen kleinen Karten; Normalen zeigen vom Kronenmittelpunkt weg, das wirkt rund und weich. */
function crown(seed, clusters, cards, size, colors) {
  const r = rng(seed), list = [], center = new THREE.Vector3();
  for (const [x, y, z, rad] of clusters) center.add(new THREE.Vector3(x, y, z).multiplyScalar(1 / clusters.length));
  const a = new THREE.Color(colors[0]), b = new THREE.Color(colors[1]), c = new THREE.Color();
  const n = new THREE.Vector3(), q = new THREE.Vector3();
  for (const [x, y, z, rad] of clusters) {
    for (let i = 0; i < cards; i++) {
      n.set(r() * 2 - 1, r() * 1.7 - 0.7, r() * 2 - 1).normalize();
      const s = size * (0.75 + r() * 0.5), g = new THREE.PlaneGeometry(s, s);
      g.rotateZ(r() * 6.3).rotateX((r() - 0.5) * 1.6).rotateY(r() * 6.3);
      const d = rad * (0.6 + r() * 0.4);
      g.translate(x + n.x * d, y + n.y * d * 0.85, z + n.z * d);
      const p = g.attributes.position, m = g.attributes.normal, col = new Float32Array(12);
      const tone = r();
      for (let k = 0; k < 4; k++) {
        q.fromBufferAttribute(p, k);
        const inner = smoothstep(0.25, 1.05, q.clone().sub(center).length() / (rad * 1.7));
        q.sub(center).normalize().multiplyScalar(0.55).add(n).normalize();
        m.setXYZ(k, q.x, q.y, q.z);
        c.copy(a).lerp(b, tone).multiplyScalar(0.6 + inner * 0.5).toArray(col, k * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      list.push(g);
    }
  }
  return mergeGeometries(list);
}

function trunk(points, r1, r2, branches, color) {
  const b = new Builder();
  const taper = (pts, ra, rb, seg = 10) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, seg, 1, 9), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const flare = i === 0 && ra > 0.15 ? 1.5 : 1;
      for (let j = 0; j <= 9; j++) {
        const k = i * 10 + j;
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar((ra + (rb - ra) * (i / seg)) * flare).add(c);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    b.add("bark", g, color);
  };
  taper(points, r1, r2);
  for (const br of branches) taper(br, r2 * 0.95, r2 * 0.3, 6);
  return b.geometry("bark");
}

function treeKinds() {
  const ring = (n, y, rad, size, seed) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + seed;
    return [Math.cos(a) * rad, y + hash2(i, seed * 10) * 0.7, Math.sin(a) * rad, size * (0.85 + hash2(i, seed * 7) * 0.3)];
  });
  const up = (n, y0, y1, rad, s) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + s;
    return [[0, y0, 0], [Math.cos(a) * rad * 0.5, (y0 + y1) / 2, Math.sin(a) * rad * 0.5], [Math.cos(a) * rad, y1, Math.sin(a) * rad]];
  });
  const apple = crown(5, [...ring(5, 3.0, 1.15, 1.05, 0.4), [0, 3.9, 0, 1.1]], 26, 1.05, ["#95a75c", "#bcc06e"]);
  const fruit = new Builder(), r = rng(8);
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.3, y = 2.4 + r() * 2.2, rad = 1.0 + r() * 0.95 * (1 - Math.abs(y - 3.2) / 2.6);
    fruit.add("gloss", new THREE.SphereGeometry(0.1, 8, 6), "#c03a26", Math.cos(a) * rad, y, Math.sin(a) * rad);
  }
  return [
    { leaf: TEX.leafRound, crown: crown(1, [...ring(6, 4.0, 1.9, 1.5, 0), ...ring(4, 5.6, 1.1, 1.5, 0.6), [0, 6.6, 0, 1.3]], 26, 1.5, ["#7d9354", "#a9b468"]), bark: trunk([[0, -0.3, 0], [0.12, 1.2, 0.05], [-0.05, 2.6, 0], [0.05, 5, 0]], 0.42, 0.2, up(6, 2.2, 4.4, 2, 0.2), "#8a6d4e") },
    { leaf: TEX.leafApple, crown: apple, extra: fruit.geometry("gloss"), bark: trunk([[0, -0.3, 0], [0.18, 0.9, 0], [-0.05, 1.9, 0.1], [0, 3.4, 0]], 0.24, 0.13, up(5, 1.6, 3.1, 1.3, 0), "#8d7154") },
    { leaf: TEX.leafBirch, crown: crown(3, [...ring(4, 3.4, 0.95, 0.95, 0.3), ...ring(4, 4.8, 0.75, 0.95, 1), [0, 6.1, 0, 0.8], [0, 7, 0, 0.5]], 22, 1.2, ["#aabb70", "#cfce84"]), bark: trunk([[0, -0.3, 0], [0.08, 2, 0], [-0.08, 4, 0.05], [0.05, 7, 0]], 0.17, 0.06, up(5, 3, 4.8, 1, 0.5), (x, y) => (Math.sin(y * 9 + x * 14) > 0.72 ? "#5b524a" : "#efe8d8")) },
    { leaf: TEX.leafNeedle, crown: crown(4, [[0, 8.3, 0, 0.6], ...ring(3, 7.2, 0.6, 0.75, 0), ...ring(4, 5.9, 1.0, 0.95, 0.7), ...ring(5, 4.4, 1.45, 1.0, 0.2)], 20, 1.35, ["#6c8560", "#8f9d68"]), bark: trunk([[0, -0.3, 0], [0.05, 3, 0], [0.1, 5.5, 0], [0, 8, 0]], 0.3, 0.09, up(5, 4, 4.7, 1.4, 0), "#96664a") }
  ];
}

function grassGeometry(seed, blades, height, spread, color, tip) {
  const r = rng(seed), pos = [], col = [], nor = [], idx = [], a = new THREE.Color(color), b = new THREE.Color(tip), c = new THREE.Color();
  for (let i = 0; i < blades; i++) {
    const an = r() * 6.3, d = Math.sqrt(r()) * spread, x = Math.cos(an) * d, z = Math.sin(an) * d;
    const h = height * (0.55 + r() * 0.6), lean = (r() - 0.3) * 0.55 * h, dir = an + (r() - 0.5), w = 0.018 + r() * 0.02, side = r() * 3.14;
    const k = pos.length / 3;
    for (const [t, ww] of [[0, 1], [0.55, 0.8], [1, 0]]) for (const s of ww ? [-1, 1] : [0]) {
      pos.push(x + Math.cos(dir) * lean * t * t + Math.cos(side) * w * s * ww, h * t, z + Math.sin(dir) * lean * t * t + Math.sin(side) * w * s * ww);
      c.copy(a).lerp(b, t).multiplyScalar(0.6 + t * 0.5).toArray(col, col.length);
      nor.push(Math.cos(dir) * 0.35, 0.9, Math.sin(dir) * 0.35);
    }
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function cowGeometry() {
  const brown = "#9a6a42", pale = "#d9c3a0";
  const c = new Blob(0.12).ell(0, 1.15, 0, 0.42, 0.45, 0.85, brown).ell(0, 1.2, -0.55, 0.38, 0.42, 0.4, brown).ell(0, 1.15, 0.6, 0.4, 0.44, 0.4, brown)
    .cap([0, 1.35, 0.85], [0, 1.0, 1.35], 0.24, 0.17, brown).cap([0, 0.85, 1.45], [0, 0.55, 1.65], 0.17, 0.12, pale).ell(0, 0.68, -0.45, 0.2, 0.14, 0.2, "#e0b09c");
  for (const s of [-1, 1]) for (const z of [-0.65, 0.6]) c.cap([s * 0.24, 0.8, z], [s * 0.24, 0.06, z], 0.12, 0.065, brown);
  for (const s of [-1, 1]) c.cap([s * 0.15, 0.95, 1.38], [s * 0.36, 0.95, 1.32], 0.05, 0.05, brown, 0.04).cap([s * 0.1, 1.02, 1.42], [s * 0.2, 1.18, 1.46], 0.03, 0.012, pale, 0.03);
  return c.mesh(0.07);
}

/**
 * Endloser Streifen gleichartiger Objekte. Objekt i steht deterministisch bei i * spacing;
 * sobald eins hinter der Kamera liegt, übernimmt sein Platz das nächste ganz vorne.
 */
class Strip {
  constructor(scroll, layers, spacing, place, { range = VIEW, cast = true } = {}) {
    this.spacing = spacing;
    this.place = place;
    this.count = Math.ceil((range + BEHIND) / spacing) + 1;
    this.slots = new Array(this.count).fill(null);
    this.meshes = layers.map(([geometry, material, castThis = cast]) => {
      const m = new THREE.InstancedMesh(geometry, material, this.count);
      m.frustumCulled = false;
      m.castShadow = castThis;
      m.receiveShadow = true;
      scroll.add(m);
      return m;
    });
  }

  update(distance) {
    const first = Math.ceil((distance - BEHIND) / this.spacing);
    let changed = false;
    for (let i = first; i < first + this.count; i++) {
      const slot = ((i % this.count) + this.count) % this.count;
      if (this.slots[slot] === i) continue;
      this.slots[slot] = i;
      changed = true;
      const p = this.place(i, i * this.spacing);
      if (p) {
        dummy.position.set(p.x, p.y ?? groundHeight(p.x, p.s) - 0.05, -p.s);
        dummy.rotation.set(0, p.ry || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        if (p.sy) dummy.scale.y *= p.sy;
      } else {
        dummy.position.set(0, -500, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      for (const m of this.meshes) m.setMatrixAt(slot, dummy.matrix);
    }
    if (changed) for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
}

const dummy = new THREE.Object3D();

/** Platz für Bahnhöfe, Wahrzeichen und Tunnelportale freihalten. */
function blocked(x, s, margin = 0) {
  const p = lapPosition(s), r = Math.abs(x);
  for (const st of STATIONS) {
    const d = Math.min(Math.abs(p - st.at - 12), Math.abs(p - st.at - 12 - LAP_LENGTH), Math.abs(p - st.at - 12 + LAP_LENGTH));
    if (d < 26 + margin && r < 24 + margin) return true;
    if (d < 34 && x < -24 && x > -80) return true;
  }
  return TUNNELS.some((t) => p > t.from - 17 && p < t.to + 17 && (r < 14 || p < t.from + 3 || p > t.to - 3));
}

export class Props {
  constructor(scroll, density = 1) {
    this.strips = [];
    const add = (...a) => this.strips.push(new Strip(scroll, ...a));
    const scatter = (seed, min, max, bias = 1) => (i, s) => {
      const side = hash2(i, seed) < 0.5 ? -1 : 1;
      const x = side * (min + Math.pow(hash2(i, seed + 1), bias) * (max - min)), at = s + (hash2(i, seed + 2) - 0.5) * 6;
      if (blocked(x, at)) return null;
      return { x, s: at, ry: hash2(i, seed + 3) * 6.3, scale: 0.8 + hash2(i, seed + 4) * 0.5 };
    };

    treeKinds().forEach((t, k) => {
      const layers = [[t.crown, foliage(t.leaf)], [t.bark, MAT.bark]];
      if (t.extra) layers.push([t.extra, MAT.gloss]);
      add(layers, [7, 6, 9, 7][k] / density, scatter(100 + k * 10, k === 1 ? 9 : 10.5, k === 3 ? 95 : 70, 1.5));
    });

    const bush = crown(9, [[0, 0.7, 0, 0.8], [0.7, 0.55, 0.2, 0.6], [-0.65, 0.5, -0.1, 0.6]], 24, 0.85, ["#889d5c", "#b1bb70"]);
    add([[bush, foliage(TEX.leafRound)]], 4.2 / density, scatter(200, 6.6, 42, 1.8));
    const bloom = crown(12, [[0, 0.75, 0, 0.9], [0.6, 0.6, 0.2, 0.7], [-0.6, 0.55, -0.1, 0.7]], 9, 0.55, ["#f3e4da", "#e3b7b4"]);
    add([[bush, foliage(TEX.leafRound)], [bloom, foliage(TEX.flower), false]], 11 / density, scatter(230, 6.4, 24, 1.4));

    const sway = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, defines: { STANDARD: "", SWAY: "0.10", INK: "0.3" } });
    const near = { range: 78, cast: false };
    // Dichter Saum am Schotterrand, dann lockerer in die Wiese hinaus
    const tuft = grassGeometry(1, 26, 0.55, 0.42, "#8b9d5c", "#cdc684"), reed = grassGeometry(2, 22, 1.15, 0.34, "#8fa062", "#dfcd94");
    for (const side of [-1, 1]) {
      add([[tuft, sway]], 0.42 / density, (i, s) => {
        const x = side * (4.35 + hash2(i, 300 + side) * 0.75);
        return blocked(x, s, -8) ? null : { x, s, y: -0.04, ry: hash2(i, 5) * 6, scale: 0.55 + hash2(i, 310 + side) * 0.55 };
      }, near);
    }
    add([[tuft, sway]], 0.09 / density, scatter(320, 5, 26, 1.7), near);
    add([[reed, sway]], 0.9 / density, scatter(340, 5.2, 18, 1.8), near);
    const petals = new Builder(), r = rng(77), kinds = ["#d8492f", "#f1e8d6", "#5f77b3", "#e4b23a"];
    for (let k = 0; k < 14; k++) {
      const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.6, h = 0.35 + r() * 0.3;
      petals.add("matte", new THREE.SphereGeometry(0.06, 6, 4).scale(1, 0.6, 1), kinds[k % 4], x, h, z);
      petals.beam("matte", [x, 0, z], [x, h, z], 0.012, "#6d7f40");
    }
    add([[petals.geometry("matte"), sway]], 1.1 / density, scatter(360, 5, 20, 1.5), near);

    // Weidezaun rechts, Kühe dahinter
    const fence = new Builder(), wood = "#93775a";
    for (const z of [0, 2]) fence.box("wood", 0.16, 1.35, 0.16, wood, 0, 0.6, -z);
    for (const y of [0.5, 1.0]) fence.box("wood", 0.07, 0.15, 4, wood, 0.1, y, -1, (y - 0.75) * 0.06);
    add([[fence.geometry("wood"), MAT.wood]], 4, (i, s) => (hash2(Math.floor(i / 14), 71) > 0.6 || blocked(13, s) ? null : { x: 13, s, y: groundHeight(13, s + 1) - 0.1 }));
    add([[cowGeometry(), MAT.matte]], 17, (i, s) => {
      const p = scatter(400, 16, 40)(i, s);
      return p && hash2(i, 9) < 0.6 ? { ...p, x: Math.abs(p.x), scale: 1.1 } : null;
    });
    const sheaf = new Builder();
    const lathe = new THREE.LatheGeometry([[0, 1.5], [0.45, 1.45], [0.2, 0.85], [0.6, 0], [0, 0]].reverse().map((p) => new THREE.Vector2(...p)), 14);
    sheaf.add("wood", lathe, (x, y) => (y > 0.75 && y < 0.95 ? "#9a4a34" : "#d9b45e"));
    add([[sheaf.geometry("wood"), MAT.wood]], 8, (i, s) => (hash2(Math.floor(i / 9), 31) > 0.45 ? null : scatter(420, 17, 48)(i, s)));

    // Telegrafenmasten mit durchhängenden Drähten (ein Feld je Mast, exakt im Takt)
    const G = 30, pole = new Builder();
    pole.cyl("wood", 0.12, 0.17, 7.4, "#8b6b4a", 0, 3.6, 0);
    const wires = [];
    for (const [y, w] of [[6.7, 1.0], [6.0, 0.8]]) {
      pole.box("wood", w * 2 + 0.2, 0.14, 0.14, "#7b5d3f", 0, y, 0.1);
      for (const s of [-1, 1]) {
        pole.cyl("wood", 0.05, 0.07, 0.2, "#eef0ea", s * w, y + 0.17, 0.1);
        const pts = Array.from({ length: 11 }, (_, i) => new THREE.Vector3(s * w, y + 0.24 - Math.sin((i / 10) * Math.PI) * 0.75, 0.1 - (i / 10) * G));
        wires.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.014, 4), "#2c2620"));
      }
    }
    const gone = (s) => TUNNELS.some((t) => { const p = lapPosition(s); return p > t.from - 2 && p < t.to + 2; });
    add([[pole.geometry("wood"), MAT.wood]], G, (i, s) => (gone(s) ? null : { x: -7, s, y: -0.1 }));
    add([[mergeGeometries(wires), MAT.matte, false]], G, (i, s) => (gone(s) || gone(s + G) ? null : { x: -7, s, y: -0.1 }));
  }

  update(distance) {
    for (const s of this.strips) s.update(distance);
  }
}

/** Wiesen, Felder, Gleis und Tunnel. Alles hängt im mitlaufenden „scroll“-Raum: z = -Streckenmeter. */
import * as THREE from "three";
import { Builder, TEX, paint } from "./builder.js";
import { fbm, hash2, smoothstep } from "./noise.js";
import { TUNNELS, lapPosition, LAP_LENGTH } from "../config.js";

const PERIOD = 120, CHUNKS = 4;
const TAU = Math.PI * 2;

/** Wiederholt sich alle PERIOD Meter nahtlos. */
function meadow(x, s) {
  const a = (s / PERIOD) * TAU, r = Math.abs(x);
  const near = smoothstep(5, 24, r), far = smoothstep(34, 150, r);
  return near * (Math.sin(a * 2 + x * 0.11) * 0.5 + Math.sin(a * 3 - x * 0.07 + 1) * 0.4) - near * 0.35 +
    far * (17 + 8 * Math.sin(a + x * 0.025) + 5 * Math.sin(a * 2 + x * 0.05 + 2));
}

export function moundHeight(x) {
  return 11.4 * (1 - smoothstep(12, 60, Math.abs(x)));
}

export function groundHeight(x, s) {
  const h = meadow(x, s), p = lapPosition(s);
  return TUNNELS.some((t) => p > t.from && p < t.to) ? Math.max(h, moundHeight(x) + 0.05) : h;
}

function meadowGeometry() {
  const xs = [];
  for (let i = 0; i <= 34; i++) xs.push(2.8 + Math.pow(i / 34, 2.1) * 236);
  const rows = 60, pos = [], col = [], uv = [], index = [];
  const FIELDS = ["#b3be7c", "#a3b574", "#c9c07e", "#e2cd88", "#b9c485", "#b09f74", "#d8ca88", "#9cb070"].map((c) => new THREE.Color(c));
  const c = new THREE.Color(), base = new THREE.Color();
  for (const side of [-1, 1]) {
    const start = pos.length / 3;
    for (let j = 0; j <= rows; j++) {
      const s = (j / rows) * PERIOD;
      xs.forEach((r) => {
        const x = side * r;
        pos.push(x, meadow(x, s) - 0.03, -s);
        uv.push(x / 7.5, s / 7.5);
        const n = fbm(((x + 240) / PERIOD) % 1, s / PERIOD, 6, 3);
        base.set("#aebb80").lerp(c.set("#c6c389"), smoothstep(0.35, 0.7, n)).lerp(c.set("#97ab6c"), smoothstep(0.55, 0.3, n) * 0.7);
        // Weiter draußen ein Flickenteppich aus Äckern
        const fx = Math.floor((r + Math.sin((s / PERIOD) * TAU) * 6) / 26), fs = Math.floor(s / 30) % 4;
        base.lerp(FIELDS[Math.floor(hash2(fx * side + 40, fs + 3) * 8)], smoothstep(28, 40, r) * 0.85);
        base.toArray(col, col.length);
      });
    }
    const w = xs.length;
    for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) {
      const a = start + j * w + i, b = a + 1, d = a + w, e = d + 1;
      side > 0 ? index.push(a, b, d, b, e, d) : index.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Schienen, Schwellen und Kleineisen für ein Stück von PERIOD Metern. */
function trackGroup() {
  const b = new Builder();
  for (let i = 0; i < PERIOD / 1.2; i++) {
    const z = -(i + 0.5) * 1.2, j = hash2(i, 5) - 0.5, tone = 0.85 + hash2(i, 9) * 0.3;
    const color = new THREE.Color("#7c5a3c").multiplyScalar(tone);
    b.box("wood", 2.75, 0.17, 0.42, color, j * 0.12, 0.1, z, 0, j * 0.05);
    for (const s of [-1, 1]) {
      b.box("iron", 0.34, 0.035, 0.24, "#5b4a3f", s * 0.76, 0.2, z);
      for (const k of [-1, 1]) b.cyl("iron", 0.028, 0.028, 0.06, "#443730", s * 0.76 + k * 0.12, 0.235, z);
    }
  }
  for (const s of [-1, 1]) {
    // In kurze Stücke geteilt, damit die Schienen der Krümmung folgen
    for (const [mat, w, h, color, y] of [["iron", 0.17, 0.03, "#7a665a", 0.225], ["iron", 0.03, 0.11, "#8a7668", 0.28], ["metal", 0.085, 0.05, "#d8d6d0", 0.35]]) {
      b.add(mat, new THREE.BoxGeometry(w, h, PERIOD, 1, 1, 50), color, s * 0.76, y, -PERIOD / 2);
    }
  }
  return b.build({ cast: false });
}

function gravelMesh() {
  const g = new THREE.PlaneGeometry(9.4, PERIOD, 24, 60).rotateX(-Math.PI / 2).translate(0, 0, -PERIOD / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const r = Math.abs(p.getX(i));
    p.setY(i, 0.05 - smoothstep(3.6, 4.7, r) * 0.06);
    uv.setY(i, (-p.getZ(i) / PERIOD) * 12);
  }
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ ...TEX.gravel, roughness: 1, alphaTest: 0.5, color: "#f3e9d3" }));
  mesh.receiveShadow = true;
  return mesh;
}

const HALF = 5.4, WALL = 3.2, SLOPE = 15;

function archPoints(half, wall, n = 24) {
  const pts = [new THREE.Vector2(-half, -0.3), new THREE.Vector2(-half, wall)];
  for (let i = 1; i < n; i++) {
    const a = Math.PI - (i / n) * Math.PI;
    pts.push(new THREE.Vector2(Math.cos(a) * half, wall + Math.sin(a) * half * 0.86));
  }
  pts.push(new THREE.Vector2(half, wall), new THREE.Vector2(half, -0.3));
  return pts;
}

export const LAMP_SPACING = 15;

function tunnelGroup(length) {
  const b = new Builder(), stone = "#cbb893", trim = "#e0cfa9";
  // Gewölbe von innen
  const arch = archPoints(HALF, WALL), pos = [], index = [], seg = Math.round(length / 4);
  for (let j = 0; j <= seg; j++) for (const p of arch) pos.push(p.x, p.y, -(j / seg) * length);
  const w = arch.length;
  for (let j = 0; j < seg; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, d = a + w;
    index.push(a, d, a + 1, a + 1, d, d + 1);
  }
  const vault = new THREE.BufferGeometry();
  vault.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  vault.setIndex(index);
  vault.computeVertexNormals();
  b.add("stone", vault, "#c2b395");
  // Stirnwände: Portal aus Quadern, daneben Fels, der dem Hügel folgt
  for (const [z, ry] of [[0, 0], [-length, Math.PI]]) {
    const portal = new THREE.Shape([[-9, -0.4], [9, -0.4], [9, 10], [-9, 10]].map((p) => new THREE.Vector2(...p)));
    portal.holes.push(new THREE.Path(archPoints(HALF, WALL)));
    b.at(0, 0, z, ry);
    b.add("stone", new THREE.ExtrudeGeometry(portal, { depth: 0.8, bevelEnabled: false }), stone, 0, 0, -0.1);
    b.box("stone", 19.2, 0.6, 1.5, trim, 0, 10.1, 0.35);
    for (const s of [-1, 1]) {
      b.box("stone", 1.9, 11.2, 1.7, trim, s * 8.6, 5.2, 0.4);
      b.box("stone", 2.4, 0.5, 2.1, stone, s * 8.6, 11, 0.4);
      b.ball("stone", 0.62, trim, s * 8.6, 11.7, 0.4);
    }
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI, key = i === 7;
      b.box("stone", key ? 1.15 : 0.92, key ? 1.7 : 1.15, 1.15, i % 2 ? trim : stone, Math.cos(a) * (HALF + 0.55), WALL + Math.sin(a) * (HALF * 0.86 + 0.55), 0.35, 0, 0, a - Math.PI / 2);
    }
    const cliff = [];
    for (let i = 0; i <= 40; i++) { const x = -66 + i * 3.3; cliff.push(new THREE.Vector2(x, moundHeight(x) + 0.4)); }
    const rock = new THREE.Shape([new THREE.Vector2(-66, -6), ...cliff, new THREE.Vector2(66, -6)]);
    rock.holes.push(new THREE.Path([[-8.8, -5], [8.8, -5], [8.8, 9.9], [-8.8, 9.9]].map((p) => new THREE.Vector2(...p))));
    b.add("stone", new THREE.ShapeGeometry(rock), "#9d9170", 0, 0, 0);
    b.at();
  }
  const group = b.build();
  // Grashügel über der Röhre
  const top = new THREE.PlaneGeometry(136, length, 48, 14).rotateX(-Math.PI / 2).translate(0, 0, -length / 2);
  const p = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), edge = Math.min(-z, length + z);
    p.setY(i, moundHeight(x) + (fbm((x + 70) / 140, -z / 140, 8, 3) - 0.4) * 3 * smoothstep(0, 8, edge));
    uv.setXY(i, x / 7.5, z / 7.5);
  }
  top.computeVertexNormals();
  paint(top, (x, y, z) => new THREE.Color("#a8b77a").lerp(new THREE.Color("#c4c084"), fbm((x + 70) / 140, -z / 140, 6, 2)));
  const cover = grassMaterial().clone();
  cover.shadowSide = THREE.DoubleSide;
  const hill = new THREE.Mesh(top, cover);
  hill.castShadow = hill.receiveShadow = true;
  group.add(hill);
  // Böschungen vor den Stirnwänden, zum Gleis hin auslaufend
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 28, 8), q = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < q.count; i++) {
      const x = side * (9.4 + (q.getX(i) + 0.5) * 58), out = q.getY(i) + 0.5;
      const y = (moundHeight(x) + 0.5) * Math.pow(1 - out, 1.5) * smoothstep(8.4, 19, Math.abs(x)) - 0.12;
      q.setXYZ(i, x, y + fbm((x + 70) / 140, out * 0.1, 16, 2) * 0.7 * (1 - out), out * SLOPE);
      t.setXY(i, x / 7.5, (out * SLOPE) / 7.5);
    }
    if (side > 0) g.index.array.reverse();
    g.computeVertexNormals();
    paint(g, (x, y) => new THREE.Color("#a8b77a").lerp(new THREE.Color("#c4c084"), fbm((x + 70) / 140, y / 40 + 0.5, 6, 2)));
    const bank = new THREE.Mesh(g, grassMaterial());
    bank.receiveShadow = true;
    const back = bank.clone();
    back.rotation.y = Math.PI;
    back.position.z = -length;
    group.add(bank, back);
  }
  // Laternen
  const lamps = new Builder();
  for (let d = LAMP_SPACING / 2; d < length; d += LAMP_SPACING) for (const s of [-1, 1]) {
    lamps.box("iron", 0.35, 0.05, 0.05, "#2c2723", s * 5.2, 3.6, -d);
    lamps.cyl("iron", 0.02, 0.2, 0.14, "#2c2723", s * 5.0, 3.55, -d);
    lamps.ball("glow", 0.15, "#ffd28a", s * 5.0, 3.36, -d);
  }
  group.add(lamps.build({ cast: false }));
  return group;
}

let grass;
function grassMaterial() {
  return (grass ||= new THREE.MeshStandardMaterial({ ...TEX.grass, vertexColors: true, roughness: 1, color: "#ffffff" }));
}

export class Terrain {
  constructor(scroll, scene) {
    const geometry = meadowGeometry();
    this.chunks = [];
    for (let i = 0; i < CHUNKS; i++) {
      const chunk = new THREE.Group();
      const land = new THREE.Mesh(geometry, grassMaterial());
      land.receiveShadow = true;
      const parts = i === 0 ? [trackGroup(), gravelMesh()] : this.chunks[0].children.slice(1).map((c) => c.clone());
      chunk.add(land, ...parts);
      chunk.traverse((o) => { o.frustumCulled = false; });
      scroll.add(chunk);
      this.chunks.push(chunk);
    }
    this.tunnel = tunnelGroup(TUNNELS[0].to - TUNNELS[0].from);
    this.tunnel.traverse((o) => { o.frustumCulled = false; });
    scroll.add(this.tunnel);
    this.lamps = [0, 1].map(() => {
      const l = new THREE.PointLight("#ffb765", 0, 24, 1.4);
      scene.add(l);
      return l;
    });
  }

  /** Liefert, wie weit die Kamera im Tunnel steckt (0..1). */
  update(distance, cameraZ) {
    const first = Math.floor((distance - 20) / PERIOD);
    this.chunks.forEach((c, i) => { c.position.z = -(first + i) * PERIOD; });

    // Nächstgelegenen Tunnel anzeigen, der noch nicht ganz hinter der Kamera liegt
    const lap = Math.floor(distance / LAP_LENGTH);
    let from = Infinity;
    for (const k of [lap - 1, lap, lap + 1]) for (const t of TUNNELS) {
      if (t.to + k * LAP_LENGTH > distance - 16) from = Math.min(from, t.from + k * LAP_LENGTH);
    }
    const length = TUNNELS[0].to - TUNNELS[0].from;
    this.tunnel.position.z = -from;
    this.tunnel.visible = from - distance < 330;
    const eye = distance - cameraZ, inside = smoothstep(from - 6, from + 9, eye) * (1 - smoothstep(from + length - 12, from + length + 2, eye));
    this.lamps.forEach((l, i) => {
      const k = Math.floor((distance - from) / LAMP_SPACING) + i;
      const at = from + LAMP_SPACING * (k + 0.5);
      l.position.set(i ? 3.2 : -3.2, 3.6, distance - at);
      l.intensity = this.tunnel.visible && at > from && at < from + length ? 75 : 0;
    });
    return inside;
  }
}


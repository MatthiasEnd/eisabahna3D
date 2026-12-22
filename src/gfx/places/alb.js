/** Was auf der Alb und in den Feldern steht: Windräder, Schafherden, Kalkfelsen. */
import * as THREE from "three";
import { Builder, MAT, paint } from "../builder.js";
import { Blob } from "../sdf.js";
import { TURBINES, FLOCKS, groundHeight } from "../land.js";
import { rng, smoothstep, lerp, hash2 } from "../noise.js";

const HUB = 33;

/** Windrad mit rot geringelten Flügeln; der Rotor dreht sich um +z. */
export function createTurbine(index) {
  const [at, x, size] = TURBINES[index], group = new THREE.Group(), b = new Builder(), metal = "#dcd6c6";
  b.cyl("matte", 0.85, 1.7, HUB + 1, metal, 0, HUB / 2 - 0.6, 0);
  for (let i = 1; i < 6; i++) b.cyl("matte", 1.72 - i * 0.142, 1.72 - i * 0.142, 0.12, "#b5ae9c", 0, (i * HUB) / 6, 0);
  b.cyl("stone", 2.4, 2.6, 1, "#c9c0aa", 0, 0, 0);
  b.box("matte", 0.8, 1.7, 0.1, "#7c776b", 0, 1.3, 1.66);
  b.box("matte", 2.1, 2.1, 5.2, metal, 0, HUB + 1, -1.1);
  b.box("iron", 1.6, 0.5, 0.05, "#6b665c", 0, HUB + 2.3, -3.4);
  b.cyl("iron", 0.04, 0.04, 1.3, "#6b665c", 0.5, HUB + 2.6, -3);
  group.add(b.build());
  const rotor = new THREE.Group(), r = new Builder();
  r.add("matte", new THREE.SphereGeometry(1, 20, 12, 0, 6.3, 0, 1.6).rotateX(Math.PI / 2).scale(0.95, 0.95, 1.6), "#e6e0d0", 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.BoxGeometry(1, 16, 0.22, 4, 24, 1), p = blade.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / 16 + 0.5, w = t < 0.18 ? lerp(0.5, 1.7, smoothstep(0, 0.18, t)) : lerp(1.7, 0.32, (t - 0.18) / 0.82);
      p.setXYZ(k, (p.getX(k) + 0.18) * w, t * 16 + 0.6, p.getZ(k) * (1.3 - t));
    }
    blade.computeVertexNormals();
    blade.rotateZ((i * Math.PI * 2) / 3);
    r.add("matte", blade, (px, py) => { const d = Math.hypot(px, py); return (d > 14.6 || (d > 11 && d < 12.7)) ? "#c0503f" : "#efe9da"; }, 0, 0, 0.5);
  }
  rotor.add(r.build());
  rotor.position.set(0, HUB + 1, 1.7);
  group.add(rotor);
  group.scale.setScalar(size * 0.95);
  group.position.set(x, groundHeight(x, at), 0);
  group.rotation.y = x < 0 ? 0.35 : -0.35;
  const root = new THREE.Group();
  root.add(group);
  return { group: root, vents: [], update: (t) => { rotor.rotation.z = -t * 0.85 - index * 2.1; } };
}

let sheepParts = null;
/** Merinoschaf in zwei Teilen: Körper mit Beinen und der bewegliche Kopf. Blick nach +x. */
function sheepGeometry() {
  if (sheepParts) return sheepParts;
  const wool = "#efe6d2", face = "#4b3d33", curl = (c, x, y, z) => c.multiplyScalar(0.84 + 0.2 * Math.abs(Math.sin(x * 26 + Math.sin(z * 19) * 2) * Math.sin(y * 24 + z * 17)));
  const body = new Blob(0.09).ell(0, 0.68, 0, 0.44, 0.27, 0.26, wool).ell(0.3, 0.72, 0, 0.24, 0.24, 0.22, wool).ell(-0.32, 0.7, 0, 0.23, 0.25, 0.24, wool).cap([0.4, 0.78, 0], [0.53, 0.88, 0], 0.16, 0.13, wool).ell(-0.55, 0.66, 0, 0.06, 0.12, 0.06, wool);
  const legs = new Blob(0.03);
  for (const [x, z] of [[0.3, 0.13], [0.24, -0.13], [-0.3, 0.14], [-0.24, -0.13]]) legs.cap([x, 0.5, z], [x + 0.01, 0.02, z], 0.05, 0.033, face);
  const head = new Blob(0.03).ell(0.03, 0.02, 0, 0.12, 0.11, 0.1, wool).cap([0.06, -0.01, 0], [0.25, -0.11, 0], 0.085, 0.052, face);
  for (const s of [-1, 1]) head.cap([0.04, 0.02, s * 0.08], [0, -0.04, s * 0.19], 0.032, 0.022, face);
  return (sheepParts = [body.mesh(0.05, curl), legs.mesh(0.04), head.mesh(0.032)]);
}

/** Herde: Die Schafe grasen, heben ab und zu den Kopf, schauen dem Zug nach und grasen weiter. */
export function createFlock(index) {
  const [at, x0, count] = FLOCKS[index], group = new THREE.Group(), r = rng(index * 31 + 7), sheep = [];
  const [body, legs, head] = sheepGeometry(), mesh = (g) => {
    const m = new THREE.Mesh(g, MAT.matte);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + r() * 0.7, d = 1.7 * Math.sqrt(i + 0.6), root = new THREE.Group();
    let x = x0 + Math.cos(a) * d;
    if (Math.abs(x) < 8.5) x = Math.sign(x0) * (8.5 + r());
    const z = Math.sin(a) * d * 1.3, neck = new THREE.Group();
    neck.position.set(0.56, 0.92, 0);
    neck.add(mesh(head));
    root.add(mesh(body), mesh(legs), neck);
    root.position.set(x, groundHeight(x, at - z) - 0.03, z);
    root.rotation.y = r() * 6.283;
    root.scale.setScalar(1.05 + r() * 0.25);
    group.add(root);
    sheep.push({ root, neck, own: r(), ry: root.rotation.y });
  }
  return {
    group, vents: [],
    update(t, near) {
      if (!near) return;
      for (const { root, neck, own, ry } of sheep) {
        const period = 8 + own * 6, clock = t / period + own * 7.3, round = Math.floor(clock), u = (clock - round) * period, mood = (own * 13.7 + round * 0.618) % 1;
        const up = (smoothstep(0, 1.1, u) - smoothstep(2.7 + mood * 2.2, 4.1 + mood * 2.2, u)) * (mood < 0.68 ? 1 : 0.6);
        const pull = Math.max(0, Math.sin(t * 4.2 + own * 6)) * 0.12 * smoothstep(-0.3, 0.3, Math.sin(t * 0.9 + own * 18));
        // Beim Grasen reicht das Maul bis ins Gras
        neck.position.set(lerp(0.66, 0.56, up), lerp(0.4, 0.92, up) + pull * 0.4, 0);
        neck.rotation.z = lerp(-0.75, 0.05, up) + pull;
        // Mit erhobenem Kopf schaut es zum Zug
        const look = Math.atan2(root.position.z + 2, -root.position.x);
        neck.rotation.y = up * Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(look * -1 - ry), Math.cos(look * -1 - ry))));
      }
    }
  };
}

/** Kalkfelsen der Alb: ineinander gewachsene Türme mit senkrechten Klüften und etwas Gras obenauf. */
export function cragGeometry(seed) {
  const r = rng(seed), b = new Builder(), HEIGHTS = [3.2, 5, 7.4, 5.8, 7, 4.2, 2.4];
  HEIGHTS.forEach((base, i) => {
    const h = base * (0.85 + r() * 0.3), w = 1.7 + r() * 0.9, x = (i - 3) * 1.75 + (r() - 0.5), z = (r() - 0.5) * 2.2, tilt = (r() - 0.5) * 1.1, turn = r() * 6;
    const g = new THREE.CylinderGeometry(w * 0.7, w * 1.2, h + 2, 11, 6).toNonIndexed(), p = g.attributes.position, top = h / 2 + 1;
    for (let k = 0; k < p.count; k++) {
      // Gleiche Ecken bekommen denselben Versatz, damit keine Risse entstehen
      const px = p.getX(k), py = p.getY(k), pz = p.getZ(k), rad = Math.hypot(px, pz), a = rad > 0.01 ? Math.round((Math.atan2(pz, px) / 6.283 + 1) * 11) % 11 : 40, row = Math.round(((py + top) / (top * 2)) * 6);
      const n = 1 + (hash2(a, i * 7 + seed) - 0.5) * 0.42 + (hash2(a + 20, row + i * 9 + seed) - 0.5) * 0.24;
      p.setXYZ(k, px * n, py + (row === 6 ? tilt * (px / w) + (hash2(a, i + seed + 3) - 0.5) * 0.7 : 0), pz * n);
    }
    g.computeVertexNormals();
    const normal = g.attributes.normal;
    // Gras wächst nur auf den flachen Stellen oben
    const color = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const face = Math.floor(k / 3);
      if (normal.getY(k) > 0.75) c.set("#93a566");
      else c.set("#efe6d0").multiplyScalar(0.86 + 0.2 * hash2(face, i + seed));
      c.toArray(color, k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(color, 3));
    b.add("rock", g, null, x, h / 2 - 1, z, 0, turn);
  });
  return b.geometry("rock");
}

/** Der Bodensee in der großen Kurve: Wasserfläche links der Strecke und darauf Segelboote und ein Dampfer. */
import * as THREE from "three";
import { Builder } from "../builder.js";
import { loadImage } from "../painted.js";
import { TURN } from "../../config.js";
import { uTime } from "../bend.js";

/** Rumpf mit spitzem Bug nach +x. */
function hull(b, length, width, height, color) {
  const g = new THREE.BoxGeometry(length, height, width, 12, 2, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / length + 0.5, low = 0.5 - p.getY(i) / height, k = Math.min(1, Math.sqrt(Math.max(0, (1 - t) * 2.4)) + 0.02) * (t < 0.15 ? 0.78 + t * 1.4 : 1);
    p.setXYZ(i, p.getX(i) * (1 - low * 0.12), p.getY(i) + (t > 0.7 ? (t - 0.7) * height * 0.9 : 0), p.getZ(i) * k * (1 - low * 0.35));
  }
  g.computeVertexNormals();
  b.add("wood", g, (x, y) => (y > height * 0.3 ? "#e9dfc8" : color), 0, height * 0.32, 0);
}

function sailboat(color) {
  const b = new Builder();
  hull(b, 7, 2.1, 1.1, color);
  b.cyl("wood", 0.06, 0.09, 9, "#8b6239", 0.6, 5, 0).beam("wood", [0.6, 1.5, 0], [-3, 1.7, 0.4], 0.09, "#8b6239");
  const sail = (points) => {
    const g = new THREE.BufferGeometry(), n = 8, pos = [], index = [], [top, front, back] = points.map((q) => new THREE.Vector3(...q)), v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      v.copy(front).lerp(back, j / n).lerp(top, i / n);
      pos.push(v.x, v.y, v.z + Math.sin((j / n) * Math.PI) * (1 - i / n) * 0.7);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, c = a + n + 1; index.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 1, a + 1, c, c + 1); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    b.add("matte", flat, "#f6eedb");
  };
  sail([[0.5, 9.3, 0], [0.45, 1.8, 0], [-3.1, 1.9, 0.35]]);
  sail([[0.7, 8.4, 0], [3.4, 1.4, 0], [0.8, 1.6, 0.1]]);
  return b.build();
}

/** Raddampfer mit rotem Schornstein. */
function steamer() {
  const b = new Builder();
  hull(b, 30, 5.2, 2.6, "#3a4a54");
  b.box("wood", 20, 1.9, 4, "#efe6d0", -1.5, 3, 0).box("wood", 22, 0.18, 5, "#c29a63", -1.5, 4.05, 0).box("wood", 9, 1.7, 3.2, "#efe6d0", 2, 5, 0).box("matte", 10, 0.16, 4, "#8f9490", 2, 5.95, 0);
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) b.box("gloss", 0.9, 0.8, 0.06, "#4f5b60", -10.5 + i * 1.8, 3.2, s * 2.02);
  for (const s of [-1, 1]) {
    b.cyl("wood", 2.2, 2.2, 1, "#efe6d0", 0, 1.9, s * 2.9, Math.PI / 2);
    b.cyl("matte", 1.7, 1.7, 1.06, "#b8372b", 0, 1.9, s * 2.9, Math.PI / 2);
    for (let i = 0; i < 16; i++) b.box("wood", 0.08, 0.9, 0.08, "#efe6d0", -12 + i * 1.5, 4.6, s * 2.4);
    b.box("wood", 23, 0.08, 0.08, "#efe6d0", -1.2, 5.05, s * 2.4);
  }
  b.cyl("matte", 0.62, 0.72, 4.6, "#b8372b", -1.2, 7.4, 0).cyl("matte", 0.66, 0.66, 0.9, "#2b2622", -1.2, 9.5, 0);
  for (const x of [9, -11]) b.cyl("wood", 0.08, 0.12, 9, "#8b6239", x, 7.4, 0);
  return b.build();
}

// [Boot, Meter hinter Beginn der Kurve, Abstand, Fahrt in m/s (positiv: mit dem Zug)]
const FLEET = [[0, 60, 84, 1.2], [1, 150, 128, -1], [2, 215, 175, 2], [0, 270, 74, -0.9], [1, 345, 112, 1.1], [0, 400, 150, -1.1], [1, 455, 90, 0.9]];
export const WATER_LEVEL = -1.7;

export function createLake() {
  const group = new THREE.Group(), length = TURN.to - TURN.from + 160;
  const map = loadImage("lakeWater");
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(5, 7);
  const g = new THREE.PlaneGeometry(270, length, 12, 90).rotateX(-Math.PI / 2).translate(-(22 + 135), WATER_LEVEL, -length / 2 + 80);
  const water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: "#ffffff", roughness: 0.55, defines: { STANDARD: "", NO_HATCH: "", INK: "0.0" } }));
  water.receiveShadow = true;
  group.add(water);
  const models = [sailboat("#8c4a36"), sailboat("#3f5f73"), steamer()], boats = FLEET.map(([kind, at, x, v], i) => {
    const m = models[kind].clone();
    m.scale.setScalar(kind === 2 ? 1.1 : 1.25);
    group.add(m);
    return { m, at, x, v, phase: i * 1.7 };
  });
  const funnel = new THREE.Object3D();
  funnel.position.set(-1.2, 10.4, 0);
  boats[2].m.add(funnel);
  return {
    group, vents: [{ parent: funnel, at: [0, 0, 0], kind: "smoke", size: 1.2 }],
    update(t, near, since) {
      map.offset.set(Math.sin(uTime.value * 0.12) * 0.01, uTime.value * 0.006);
      for (const { m, at, x, v, phase } of boats) {
        // Die Boote fahren mit dem Weg des Zuges mit, so stehen sie in jeder Runde wieder richtig
        m.position.set(-x, WATER_LEVEL + Math.sin(t * 0.9 + phase) * 0.12, -(at + v * since * 0.05));
        m.rotation.set(Math.sin(t * 0.8 + phase) * 0.05, (v > 0 ? 1 : -1) * 1.571 + 0.25, Math.sin(t * 0.7 + phase) * 0.02);
      }
    }
  };
}

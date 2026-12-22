/** Badegäste und Saunameister des Jordanbads: Körper aus weichen Formen, Kopf und Arme beweglich, dazu Badetücher. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Blob } from "./sdf.js";
import { Builder, paint } from "./builder.js";
import { FIGURE, headParts } from "./passengers.js";
import { smoothstep } from "./noise.js";

const SKIN = "#e2b08e", LINEN = "#f1e8d2";
const LINEN_SHEET = new THREE.MeshStandardMaterial({ color: LINEN, roughness: 1, side: THREE.DoubleSide, defines: { STANDARD: "", NO_HATCH: "" } });

const shapes = {};
/** Weiche Formen sind aufwendig zu berechnen, gleiche Körperteile teilen sich eine Geometrie. */
const shared = (key, make) => (shapes[key] ||= make());

function figure(geometry) {
  const m = new THREE.Mesh(geometry, FIGURE);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Umgewickeltes Tuch zwischen den Höhen y0 und y1 mit Falten; Radien unten und oben. */
function wrap(y0, y1, r0, r1) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 40, 8, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)), low = 0.5 - p.getY(i) / (y1 - y0);
    const k = 1 + (0.045 * Math.sin(a * 9 + 1) + 0.025 * Math.sin(a * 17)) * (0.35 + low * 0.65);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) + (y0 + y1) / 2 + Math.sin(a * 2) * 0.012 * low, p.getZ(i) * k * 0.76);
  }
  g.computeVertexNormals();
  paint(g, (x, y, z) => new THREE.Color(LINEN).multiplyScalar(0.86 + 0.14 * Math.sin(Math.atan2(x, z) * 9 + 1)));
  return g.toNonIndexed();
}

const plain = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute("uv");
  return n;
};

/** Arm mit Ellenbogen; hängt am Schultergelenk nach unten. */
function arm(side, slim) {
  const shoulder = new THREE.Group(), elbow = new THREE.Group(), k = slim ? 0.8 : 1;
  shoulder.position.set(side * (slim ? 0.165 : 0.205), 1.36, -0.005);
  shoulder.add(figure(shared(`upper${side}${slim}`, () => new Blob(0.03).ell(0, 0, 0, 0.066 * k, 0.07 * k, 0.066 * k, SKIN).cap([0, 0, 0], [side * 0.02, -0.28, 0], 0.054 * k, 0.043 * k, SKIN).mesh(0.024))));
  elbow.position.set(side * 0.02, -0.28, 0);
  elbow.add(figure(shared(`lower${side}${slim}`, () => new Blob(0.02).cap([0, 0, 0], [0, -0.24, 0.01], 0.042 * k, 0.029 * k, SKIN).ell(0, -0.29, 0.015, 0.034 * k, 0.052, 0.02, SKIN).cap([0, -0.31, 0.015], [0, -0.365, 0.03], 0.026 * k, 0.014, SKIN).cap([-side * 0.02, -0.27, 0.02], [-side * 0.04, -0.32, 0.04], 0.012, 0.009, SKIN).mesh(0.016))));
  shoulder.add(elbow);
  return { shoulder, elbow, side };
}

/** Rumpf und Beine samt Tuch; Füße bei y = 0, Blick nach +z. */
function trunk(woman, shawl) {
  const body = new Blob(0.05), legs = new Blob(0.03);
  for (const s of [-1, 1]) {
    const x = s * (woman ? 0.075 : 0.095);
    legs.cap([x, 0.88, 0], [x * 1.1, 0.5, 0.015], 0.085, 0.056, SKIN).cap([x * 1.1, 0.5, 0.01], [x * 1.25, 0.09, -0.02], 0.054, 0.034, SKIN).ell(x * 1.1, 0.36, -0.022, 0.046, 0.1, 0.048, SKIN);
    legs.cap([x * 1.25, 0.045, -0.035], [x * 1.45, 0.03, 0.13], 0.04, 0.03, SKIN);
  }
  if (woman) body.ell(0, 1.3, -0.01, 0.15, 0.13, 0.095, SKIN).ell(0, 1.1, 0, 0.125, 0.16, 0.09, SKIN).cap([-0.14, 1.375, -0.01], [0.14, 1.375, -0.01], 0.045, 0.045, SKIN).cap([0, 1.38, -0.01], [0, 1.47, -0.01], 0.05, 0.046, SKIN);
  else {
    body.ell(0, 1.29, -0.012, 0.19, 0.15, 0.108, SKIN).ell(0, 1.09, 0, 0.15, 0.17, 0.098, SKIN).cap([-0.17, 1.375, -0.01], [0.17, 1.375, -0.01], 0.056, 0.056, SKIN).cap([0, 1.38, -0.01], [0, 1.47, -0.01], 0.062, 0.055, SKIN);
    for (const s of [-1, 1]) body.ell(s * 0.08, 1.31, 0.068, 0.078, 0.055, 0.04, "#dfab88", 0, 0.03);
  }
  const parts = [plain(body.mesh(0.028)), plain(legs.mesh(0.026)), plain(woman ? wrap(0.6, 1.29, 0.2, 0.155) : wrap(0.52, 0.99, 0.215, 0.168))];
  if (shawl) parts.push(plain(new Blob(0.04).cap([-0.17, 1.37, -0.02], [0.17, 1.37, -0.02], 0.085, 0.085, LINEN).cap([-0.19, 1.34, 0.02], [-0.09, 1.02, 0.11], 0.075, 0.06, LINEN).cap([0.19, 1.34, 0.02], [0.07, 1.04, 0.11], 0.075, 0.06, LINEN).ell(0, 1.2, -0.1, 0.17, 0.2, 0.05, LINEN).mesh(0.03)));
  return mergeGeometries(parts);
}

function bather({ woman = false, hat = false, shawl = false, bucket = false, head: look }) {
  const root = new THREE.Group();
  root.add(figure(shared(`trunk${woman}${shawl}`, () => trunk(woman, shawl))));

  const head = new THREE.Group();
  head.position.set(0, 1.47, -0.01);
  head.add(figure(shared(`head${JSON.stringify(look)}`, () => mergeGeometries(headParts(look).parts))));
  if (hat) {
    // Saunahut aus Filz
    const cap = new Builder();
    cap.add("matte", new THREE.LatheGeometry([[0.165, -0.05], [0.15, -0.02], [0.105, 0.05], [0.09, 0.13], [0.05, 0.19], [0, 0.205]].map((p) => new THREE.Vector2(...p)), 24), "#a9a58c", 0, 0.2, -0.01);
    cap.add("matte", new THREE.TorusGeometry(0.022, 0.007, 6, 14), "#a9a58c", 0, 0.42, -0.01);
    head.add(cap.build());
  }
  root.add(head);
  const arms = [-1, 1].map((s) => arm(s, woman));
  for (const a of arms) root.add(a.shoulder);
  if (bucket) {
    const b = new Builder();
    b.cyl("wood", 0.13, 0.11, 0.2, "#a9743f", 0, -0.62, 0.02);
    for (const y of [-0.55, -0.68]) b.cyl("iron", 0.132, 0.128, 0.022, "#5a534c", 0, y, 0.02);
    b.cyl("gloss", 0.115, 0.115, 0.01, "#9fc3c4", 0, -0.53, 0.02);
    b.tube("wood", [[-0.12, -0.54, 0.02], [-0.09, -0.4, 0.02], [0, -0.345, 0.02], [0.09, -0.4, 0.02], [0.12, -0.54, 0.02]], 0.01, "#8b6239", 14);
    b.beam("wood", [0.02, -0.6, 0.04], [0.14, -0.36, 0.08], 0.022, "#c29a63");
    arms[1].elbow.add(b.build());
  }
  return { root, head, arms };
}

const wave = (t, a, b, c, d) => smoothstep(a, b, t) - smoothstep(c, d, t);
const LOOK = {
  dark: { hair: "#3a281c", brow: "#3a281c" },
  brown: { hair: "#6a4526", brow: "#5a3a20" },
  grey: { hair: "#9b948a", brow: "#7d766c", beard: "#a8a196" },
  bun: { hair: "#5a3420", style: "bun" },
  tail: { hair: "#8a5a30", style: "tail" },
  master: { hair: "#4a3020", beard: "#5a3a26", brow: "#4a3020" }
};

/** Mann, der mit der Hand erzählt; talker dreht den Kopf zum Nachbarn auf der Seite `to`. */
function teller(to, look = LOOK.dark) {
  const f = bather({ head: look });
  return { ...f, animate(t) {
    const u = t % 6.4, up = wave(u, 0.5, 1, 4.4, 4.9), [a, b] = to > 0 ? [f.arms[1], f.arms[0]] : [f.arms[0], f.arms[1]];
    a.shoulder.rotation.set(-0.25 - up * 0.45, 0, to * (0.1 + up * 0.12));
    a.elbow.rotation.set(-0.5 - up * 1.15 + Math.sin(t * 5) * 0.16 * up, 0, 0);
    b.shoulder.rotation.set(0.05, 0, -to * 0.12);
    b.elbow.rotation.x = -0.18;
    f.head.rotation.set(Math.sin(t * 2.6) * 0.05 * (0.4 + up), to * (0.55 + up * 0.1), 0.03 * Math.sin(t * 1.3));
  } };
}

/** Frau im Badetuch, die zuhört und lacht. */
function listener(to, shawl = false, look = LOOK.bun) {
  const f = bather({ woman: true, shawl, head: look });
  return { ...f, animate(t) {
    const u = t % 6.4, laugh = wave(u, 1.7, 2, 3.1, 3.5), snug = shawl ? wave(u, 0.6, 1.1, 2.8, 3.3) : 0;
    for (const a of f.arms) {
      const cross = shawl ? 1 : a.side === to ? 0.75 : 0;
      a.shoulder.rotation.set(-0.3 - cross * 0.35 - snug * 0.12, 0, -a.side * (0.06 + cross * 0.1));
      a.elbow.rotation.set(-0.2 - cross * 1.55 - snug * 0.15, a.side * -cross * 0.7, 0);
    }
    f.head.rotation.set(-laugh * 0.22 + Math.sin(t * 9) * 0.03 * laugh, to * (0.5 - 0.35 * snug), laugh * 0.08 * to);
    f.root.rotation.x = -laugh * 0.03;
  } };
}

/** Mann mit Holzeimer, der ab und zu nickt. */
function carrier(look = LOOK.brown, turn = 0.4) {
  const f = bather({ bucket: true, head: look });
  return { ...f, animate(t) {
    const u = t % 5.2, nod = wave(u, 1, 1.3, 1.5, 1.8) + wave(u, 2.1, 2.4, 2.8, 3.1);
    f.arms[1].shoulder.rotation.set(0.03 * Math.sin(t * 1.1), 0, 0.16);
    f.arms[1].elbow.rotation.x = -0.08;
    f.arms[0].shoulder.rotation.set(0.05, 0, -0.14);
    f.arms[0].elbow.rotation.x = -0.35;
    f.head.rotation.set(nod * 0.26, turn, 0);
  } };
}

/** Saunameister, der mit dem Handtuch wedelt. */
function master() {
  const f = bather({ hat: true, head: LOOK.master }), n = 12, rows = 3;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, n, rows), LINEN_SHEET);
  sheet.castShadow = true;
  sheet.frustumCulled = false;
  f.root.add(sheet);
  const hand = new THREE.Vector3(), other = new THREE.Vector3();
  return Object.assign(f, { animate(t) {
    const w = t * 4.2, swing = Math.sin(w), [l, r] = f.arms;
    // Beide Hände halten das Tuch und schlagen es von oben nach unten
    r.shoulder.rotation.set(-1.75 + swing * 0.75, 0, 0.12);
    l.shoulder.rotation.set(-1.6 + swing * 0.7, 0, -0.1);
    r.elbow.rotation.x = -0.35 - swing * 0.2;
    l.elbow.rotation.x = -0.4 - swing * 0.2;
    f.head.rotation.set(0.05 - swing * 0.08, 0.15 * Math.sin(t * 0.7), 0);
    f.root.rotation.y = f.turn + Math.sin(t * 0.8) * 0.18;
    f.root.updateMatrixWorld(true);
    const inv = f.root.matrixWorld.clone().invert();
    hand.set(0, -0.34, 0.02).applyMatrix4(r.elbow.matrixWorld).applyMatrix4(inv);
    other.set(0, -0.34, 0.02).applyMatrix4(l.elbow.matrixWorld).applyMatrix4(inv);
    const p = sheet.geometry.attributes.position, lag = Math.sin(w - 0.9), len = 0.72;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / rows, a = -0.35 + lag * 0.95 + Math.sin(w - 1 - u * 3.2) * 0.55 * u;
      const x = hand.x + (other.x - hand.x) * v, y = hand.y + (other.y - hand.y) * v, z = hand.z + (other.z - hand.z) * v;
      p.setXYZ(j * (n + 1) + i, x + Math.sin(u * 5 + v * 4 + w) * 0.03 * u, y + Math.sin(a) * len * u - 0.02, z + Math.cos(a) * len * u);
    }
    p.needsUpdate = true;
    sheet.geometry.computeVertexNormals();
  } });
}

export const GUESTS = {
  teller: (to) => teller(to), storyteller: (to) => teller(to, LOOK.grey), listener: (to) => listener(to), shawl: (to) => listener(to, true, LOOK.tail),
  carrier: (turn) => carrier(LOOK.brown, turn), carrierGrey: (turn) => carrier(LOOK.grey, turn), master: () => master()
};

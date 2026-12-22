/**
 * Räumliche Bauten aus gemalten Flächen. Jede Wand und jedes Dach ist eine eigene Fläche mit ihren Maßen in Metern:
 * x von der gleiszugewandten Kante nach außen, y nach oben, z in Fahrtrichtung.
 * Alles mit demselben Bild wird zu einem Netz verschmolzen.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { IMAGES } from "./images.js";

/** Quader mit den Bildern front, side und top; under ist die Untersicht. Jedes darf fehlen. */
export const box = (x, y, z, w, h, l, front, side, top, under) => ({ type: "box", x, y, z, w, h, l, front, side, top, under });
/** Fläche längs der Strecke zwischen den Kanten low und high, je [x, y]: Wand, Dachschräge oder Glasdach. */
export const sheet = (img, low, high, z, l) => ({ type: "sheet", img, low, high, z, l });
/** Dachschräge quer zur Strecke von low nach high, je [z, y]. */
export const ramp = (img, x, w, low, high) => ({ type: "ramp", img, x, w, low, high });
/** Senkrechtes Bild quer zur Strecke: Giebel, Schilder. Fuß bei (x, y, z), x ist die Mitte. */
export const panel = (img, x, y, z, w, h) => ({ type: "panel", img, x, y, z, w, h });

export function loadImage(name) {
  const t = new THREE.TextureLoader().load(IMAGES[name]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const materials = {};
/** Die Zeichnungen bringen ihre Schraffur schon mit. */
export function paintedMaterial(name) {
  return (materials[name] ||= new THREE.MeshStandardMaterial({
    map: loadImage(name), roughness: 1, alphaTest: 0.5, color: "#f6f1e6", side: THREE.DoubleSide, shadowSide: THREE.DoubleSide,
    defines: { STANDARD: "", NO_HATCH: "" }
  }));
}

const PIECE = 4; // längs der Strecke geteilt, damit die Flächen der Gleiskurve folgen

/** Viereck aus den Ecken des Bildes: oben links, oben rechts, unten links, unten rechts. `out` zeigt nach außen. */
function quad([a, b, c, d], out) {
  const across = Math.max(1, Math.ceil(Math.abs(b[2] - a[2]) / PIECE)), down = Math.max(1, Math.ceil(Math.abs(c[2] - a[2]) / PIECE));
  const g = new THREE.PlaneGeometry(1, 1, across, down), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);
    const at = (k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
    p.setXYZ(i, at(0), at(1), at(2));
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  if (n.getX(0) * out[0] + n.getY(0) * out[1] + n.getZ(0) * out[2] < 0) {
    g.index.array.reverse();
    g.computeVertexNormals();
  }
  return g;
}

export class Painted {
  /** side: -1 links, 1 rechts vom Gleis; x und z: Lage des Ursprungs neben der Gleismitte und hinter dem Bezugspunkt. */
  constructor(side, x, z = 0) {
    this.side = side;
    this.x = x;
    this.z = z;
    this.parts = {};
  }

  /** Weitere Teile an einer anderen Stelle desselben Bauwerks. */
  at(side, x, z) {
    Object.assign(this, { side, x, z });
    return this;
  }

  put(img, corners, out) {
    const world = corners.map(([x, y, z]) => [this.side * (this.x + x), y, -(this.z + z)]);
    (this.parts[img] ||= []).push(quad(world, [this.side * out[0], out[1], -out[2]]));
  }

  add(...parts) {
    const s = this.side;
    for (const p of parts.flat()) {
      if (p.type === "box") {
        const { x, y, z, w, h, l } = p, x1 = x + w, top = y + h, z1 = z + l;
        // Von vorn gesehen liegt der linke Bildrand links im Raum, also auf der linken Seite außen
        const [l0, r0] = s < 0 ? [x1, x] : [x, x1];
        if (p.front) {
          this.put(p.front, [[l0, top, z], [r0, top, z], [l0, y, z], [r0, y, z]], [0, 0, -1]);
          this.put(p.front, [[r0, top, z1], [l0, top, z1], [r0, y, z1], [l0, y, z1]], [0, 0, 1]);
        }
        if (p.side) {
          this.wall(p.side, [x, y], [x, top], z, l);
          this.wall(p.side, [x1, y], [x1, top], z, l);
        }
        if (p.top) this.put(p.top, [[x, top, z1], [x1, top, z1], [x, top, z], [x1, top, z]], [0, 1, 0]);
        if (p.under) this.put(p.under, [[x, y, z1], [x1, y, z1], [x, y, z], [x1, y, z]], [0, -1, 0]);
      } else if (p.type === "sheet") this.wall(p.img, p.low, p.high, p.z, p.l);
      else if (p.type === "ramp") {
        const { x, w, low, high } = p;
        this.put(p.img, [[x, high[1], high[0]], [x + w, high[1], high[0]], [x, low[1], low[0]], [x + w, low[1], low[0]]], [0, 1, -0.5]);
      } else {
        const { x, y, z, w, h } = p, [l0, r0] = s < 0 ? [x + w / 2, x - w / 2] : [x - w / 2, x + w / 2];
        this.put(p.img, [[l0, y + h, z], [r0, y + h, z], [l0, y, z], [r0, y, z]], [0, 0, -1]);
      }
    }
    return this;
  }

  /** Rechts vom Gleis liegt das ferne Ende links im Bild. */
  wall(img, low, high, z, l) {
    const [a, b] = this.side < 0 ? [z, z + l] : [z + l, z];
    this.put(img, [[high[0], high[1], a], [high[0], high[1], b], [low[0], low[1], a], [low[0], low[1], b]], [-1, 0.6, 0]);
  }

  build() {
    const group = new THREE.Group();
    for (const [img, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(mergeGeometries(list), paintedMaterial(img));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }
}

/**
 * Baut Modelle aus Grundkörpern und verschmilzt sie je Material zu einem einzigen Mesh.
 * Farben stecken in den Vertices, UVs werden aus der Lage im Modell berechnet (Würfelprojektion).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeTextures } from "./textures.js";

export const TEX = makeTextures();

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });

export const MAT = {
  matte: std({}),
  gloss: std({ roughness: 0.32 }),
  metal: std({ roughness: 0.34, metalness: 0.85 }),
  iron: std({ roughness: 0.55, metalness: 0.55 }),
  wood: std({ ...TEX.wood }),
  stone: std({ ...TEX.stone, roughness: 0.95 }),
  rock: std({ ...TEX.rock, roughness: 0.95 }),
  roof: std({ ...TEX.roof, roughness: 0.8 }),
  plaster: std({ ...TEX.plaster, roughness: 0.95 }),
  bark: std({ ...TEX.bark, roughness: 1 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true })
};
/** Kacheln je Meter. */
const UV_SCALE = { wood: 0.8, stone: 0.3, rock: 0.16, roof: 0.5, plaster: 0.4, bark: 0.8 };

const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

/** Vertices einfärben; `color` ist eine Farbe oder eine Funktion (x, y, z) -> Farbe. */
export function paint(geometry, color) {
  const pos = geometry.attributes.position, data = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    tmpColor.set(typeof color === "function" ? color(pos.getX(i), pos.getY(i), pos.getZ(i)) : color);
    tmpColor.toArray(data, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geometry;
}

function boxUV(geometry, scale) {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax > ay && ax > az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else if (ay > az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
    uv[i * 2] *= scale;
    uv[i * 2 + 1] *= scale;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

export class Builder {
  constructor() {
    this.parts = {};
    this.base = new THREE.Matrix4();
  }

  /** Alle folgenden Teile relativ hierzu platzieren. */
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
    return this;
  }

  add(material, geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(name)) g.deleteAttribute(name);
    tmpMatrix.compose(new THREE.Vector3(x, y, z), tmpQuat.setFromEuler(tmpEuler.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(tmpMatrix);
    if (color !== null) paint(g, color);
    boxUV(g, UV_SCALE[material] || 1);
    g.applyMatrix4(this.base);
    (this.parts[material] ||= []).push(g);
    return this;
  }

  box(material, w, h, d, color, ...t) {
    return this.add(material, new THREE.BoxGeometry(w, h, d), color, ...t);
  }

  cyl(material, r1, r2, h, color, ...t) {
    return this.add(material, new THREE.CylinderGeometry(r1, r2, h, Math.max(r1, r2) > 0.25 ? 28 : 12), color, ...t);
  }

  ball(material, r, color, ...t) {
    return this.add(material, new THREE.SphereGeometry(r, 18, 12), color, ...t);
  }

  tube(material, points, r, color, segments = 24) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(material, new THREE.TubeGeometry(curve, segments, r, 8), color);
  }

  /** Balken zwischen zwei Punkten. */
  beam(material, a, b, w, color) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va);
    const g = new THREE.BoxGeometry(w, dir.length(), w);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    return this.add(material, g, color, ...va.add(vb).multiplyScalar(0.5).toArray());
  }

  /** Satteldach: First entlang x, Unterkante bei y. */
  gable(material, w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return this.add(material, g, color, x, y, z, 0, ry, 0);
  }

  geometry(material) {
    return mergeGeometries(this.parts[material]);
  }

  build({ cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const key of Object.keys(this.parts)) {
      const mesh = new THREE.Mesh(this.geometry(key), MAT[key]);
      mesh.castShadow = cast && key !== "glow";
      mesh.receiveShadow = receive;
      group.add(mesh);
    }
    return group;
  }
}

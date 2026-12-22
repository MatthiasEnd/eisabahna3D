/** Gedrehtes Hanfseil: feste Schlingen, Knoten und das bewegliche Stück zwischen Wagen und Böckle. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lerp } from "./noise.js";

export const ROPE_RADIUS = 0.034;
const SIDES = 9, LIGHT = new THREE.Color("#c9a565"), DARK = new THREE.Color("#6b4f29");

/** Drei Litzen, die sich um die Achse winden: Radius und Farbe hängen vom Winkel und vom Weg ab. */
const lobe = (angle, way) => 0.5 + 0.5 * Math.cos(3 * angle - way * 40);

function ropeColors(rings, wayAt) {
  const colors = new Float32Array(rings * (SIDES + 1) * 3), c = new THREE.Color();
  for (let i = 0; i < rings; i++) for (let j = 0; j <= SIDES; j++) {
    c.copy(DARK).lerp(LIGHT, 0.15 + 0.85 * lobe((j / SIDES) * Math.PI * 2, wayAt(i))).toArray(colors, (i * (SIDES + 1) + j) * 3);
  }
  return new THREE.BufferAttribute(colors, 3);
}

/** Festes Seilstück entlang der Punkte. */
function ropeGeometry(points, { closed = false, radius = ROPE_RADIUS, fray = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), length = curve.getLength();
  const seg = Math.max(8, Math.round(length * 90)), g = new THREE.TubeGeometry(curve, seg, 1, SIDES, closed), p = g.attributes.position;
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(closed ? t % 1 : t, c);
    // Das lose Ende franst aus
    const wide = fray && t > 0.8 ? 1 + (t - 0.8) * 4 : 1;
    for (let j = 0; j <= SIDES; j++) {
      const k = i * (SIDES + 1) + j, r = radius * wide * (0.76 + 0.32 * lobe((j / SIDES) * Math.PI * 2, t * length));
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  g.setAttribute("color", ropeColors(seg + 1, (i) => (i / seg) * length));
  return g;
}

let material = null;
const ropeMaterial = () => (material ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));

function solid(geometries) {
  const m = new THREE.Mesh(mergeGeometries(geometries), ropeMaterial());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Überhandknoten um den Ursprung, ungefähr `s` breit. */
function knot(s, radius = ROPE_RADIUS) {
  const points = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    points.push([(Math.sin(a) + 2 * Math.sin(2 * a)) * s * 0.24, (Math.cos(a) - 2 * Math.cos(2 * a)) * s * 0.24, -Math.sin(3 * a) * s * 0.3]);
  }
  return ropeGeometry(points, { closed: true, radius });
}

/** Um einen Handlauf entlang x geschlungen: Wicklungen, Knoten und herabhängendes Ende. `end` ist der Seilansatz. */
export function railHitch() {
  const group = new THREE.Group(), wraps = [], turns = 4, n = turns * 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / 14) * Math.PI * 2;
    wraps.push([(i / n - 0.5) * 0.27, Math.cos(a) * 0.088, Math.sin(a) * 0.092]);
  }
  const tie = knot(0.15).translate(0.01, -0.045, 0.125);
  const strap = ropeGeometry([[-0.14, 0.07, 0.05], [-0.07, 0.03, 0.125], [0.05, -0.05, 0.13], [0.14, -0.07, 0.05]]);
  const loose = ropeGeometry([[0.03, -0.05, 0.14], [0.1, -0.12, 0.17], [0.12, -0.26, 0.14], [0.09, -0.42, 0.13], [0.11, -0.54, 0.15]], { fray: true });
  group.add(solid([ropeGeometry(wraps), tie, strap, loose]));
  const end = new THREE.Object3D();
  end.position.set(0, -0.05, 0.17);
  group.add(end);
  return { group, end };
}

/** Schlinge um den Hals (Achse z) mit Knoten seitlich im Nacken. */
export function neckLoop(radius) {
  const group = new THREE.Group(), ring = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ring.push([Math.sin(a) * radius, Math.cos(a) * radius, Math.sin(a * 2 + 0.6) * 0.014]);
  }
  const a = 0.85, x = Math.sin(a) * (radius + 0.035), y = Math.cos(a) * (radius + 0.035);
  const second = ring.map(([rx, ry, rz], i) => [rx * 1.01, ry * 1.01, rz + 0.062 + Math.sin(i * 0.45) * 0.008]);
  const loose = ropeGeometry([[x, y, 0.04], [x + 0.08, y + 0.02, 0.1], [x + 0.12, y - 0.08, 0.15], [x + 0.11, y - 0.2, 0.16]], { fray: true, radius: 0.028 });
  group.add(solid([ropeGeometry(ring, { closed: true }), ropeGeometry(second, { closed: true }), knot(0.15).rotateZ(-a).translate(x, y, 0.03), loose]));
  const end = new THREE.Object3D();
  end.position.set(x, y, 0);
  group.add(end);
  return { group, end };
}

const SEGMENTS = 240, LAY = 15;

/** Das durchhängende Stück; wird in jedem Bild neu gelegt. */
export class Rope {
  constructor(scene) {
    const g = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0, -1)), SEGMENTS, ROPE_RADIUS, SIDES);
    g.setAttribute("color", ropeColors(SEGMENTS + 1, (i) => (i / SEGMENTS) * LAY));
    this.mesh = new THREE.Mesh(g, ropeMaterial());
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.line = Array.from({ length: SEGMENTS + 1 }, () => new THREE.Vector3());
    this.axis = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.up = new THREE.Vector3();
    scene.add(this.mesh);
  }

  update(a, b, sag, sway) {
    const p = this.mesh.geometry.attributes.position, n = this.mesh.geometry.attributes.normal, { line, axis, side, up } = this;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, belly = 4 * t * (1 - t);
      line[i].set(lerp(a.x, b.x, t) + sway * belly, Math.max(0.42, lerp(a.y, b.y, t) - sag * belly), lerp(a.z, b.z, t));
    }
    for (let i = 0; i <= SEGMENTS; i++) {
      axis.subVectors(line[Math.min(SEGMENTS, i + 1)], line[Math.max(0, i - 1)]).normalize();
      side.set(-axis.z, 0, axis.x);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      up.crossVectors(axis, side);
      const c = line[i], way = (i / SEGMENTS) * LAY;
      for (let j = 0; j <= SIDES; j++) {
        const q = (j / SIDES) * Math.PI * 2, cs = -Math.cos(q), sn = Math.sin(q), r = ROPE_RADIUS * (0.76 + 0.32 * lobe(q, way)), k = i * (SIDES + 1) + j;
        const nx = side.x * cs + up.x * sn, ny = side.y * cs + up.y * sn, nz = side.z * cs + up.z * sn;
        p.setXYZ(k, c.x + nx * r, c.y + ny * r, c.z + nz * r);
        n.setXYZ(k, nx, ny, nz);
      }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}

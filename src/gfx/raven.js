/**
 * Kopf des angreifenden Raben mit der Fratze des Originals: ein Glotzauge, ein zugekniffenes Auge, weit offener
 * Schnabel. Modelliert und von vorne mit der Zeichnung überzogen.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import ravenUrl from "../../assets/paint/face_raven.webp";
import { portrait, part } from "./faces.js";
import { Blob } from "./sdf.js";
import { paint } from "./builder.js";

const BLACK = "#1c1b20", BEAK = "#a08d63";

function build() {
  const drawn = portrait(ravenUrl, { w: 510, h: 600, x: 255, y: 440, s: 0.0012 }, { roughness: 0.6 });
  const b = new Blob(0.07);
  b.ell(0, 0.31, 0, 0.19, 0.18, 0.175, BLACK).ell(0, 0.17, -0.02, 0.18, 0.15, 0.17, BLACK).ell(0, 0.24, -0.2, 0.14, 0.15, 0.2, BLACK);
  // Links das Glotzauge, rechts Braue und dicke Backe über dem zugekniffenen Lid
  b.ell(-0.11, 0.318, 0.13, 0.062, 0.062, 0.045, BLACK, 0, 0.03);
  b.cap([0.045, 0.335, 0.165], [0.15, 0.365, 0.11], 0.02, 0.018, BLACK, 0.03).ell(0.112, 0.275, 0.13, 0.05, 0.032, 0.04, BLACK, 0, 0.03);
  b.cap([0.07, 0.303, 0.185], [0.145, 0.312, 0.15], 0.005, 0.005, BLACK, 0.012).carve();
  b.ell(0, 0.17, 0.2, 0.1, 0.085, 0.09, "#1a0c0c", 0, 0.02).carve();
  const eye = paint(new THREE.SphereGeometry(0.047, 24, 16), "#f3e6bd").translate(-0.11, 0.318, 0.148);
  const beak = new Blob(0.03);
  beak.cap([0, 0.305, 0.16], [0, 0.215, 0.31], 0.05, 0.04, BEAK).cap([0, 0.215, 0.31], [0, 0.128, 0.37], 0.036, 0.008, BEAK);
  for (const s of [-1, 1]) {
    beak.cap([s * 0.13, 0.25, 0.125], [s * 0.03, 0.235, 0.27], 0.012, 0.024, BEAK, 0.02);
    beak.cap([s * 0.128, 0.24, 0.125], [0, 0.03, 0.3], 0.011, 0.013, BEAK, 0.012);
  }
  const tongue = new Blob(0.02).cap([0, 0.17, 0.12], [0, 0.085, 0.24], 0.034, 0.014, "#a5675a");

  // Zerzauste Federn an Kehle und Scheitel
  const tufts = [], spike = (x, y, z, dx, dy, dz, l, r) => {
    const g = new THREE.ConeGeometry(r, l, 5).translate(0, l / 2, 0).scale(1, 1, 0.5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()));
    tufts.push(paint(g.translate(x, y, z), BLACK));
  };
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * 2.9 + (row % 2) * 0.1;
    spike(Math.sin(a) * 0.19, 0.12 - row * 0.05, Math.cos(a) * 0.18 - 0.01, Math.sin(a) * 0.45, -1, Math.cos(a) * 0.55, 0.13, 0.028);
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.3;
    spike(Math.sin(a) * 0.17, 0.32 + Math.cos(a) * 0.15, -0.02, Math.sin(a) + Math.sin(i * 5) * 0.5, Math.cos(a), -0.3, 0.09, 0.02);
  }

  const group = new THREE.Group();
  group.add(part(b.mesh(0.016), drawn), part(eye, drawn), part(beak.mesh(0.009), drawn), part(tongue.mesh(0.011), drawn), part(mergeGeometries(tufts), drawn));
  return group;
}

let model = null;

/** Blickrichtung +z, Ursprung in der Kopfmitte; alle Raben teilen sich die Netze. */
export function ravenHead() {
  model ||= build();
  const pivot = new THREE.Group(), head = model.clone();
  head.position.set(0, -0.31, 0);
  pivot.add(head);
  return pivot;
}

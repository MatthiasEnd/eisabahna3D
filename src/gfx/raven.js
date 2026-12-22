/**
 * Der angreifende Rabe mit der Fratze des Originals: ein Glotzauge, ein zugekniffenes Auge, weit offener Schnabel.
 * Kopf und Brust sind modelliert und tragen die Zeichnung, Flügel und Schwanz sind biegsame gezeichnete Flächen.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import ravenUrl from "../../assets/paint/raven.webp";
import { portrait, part } from "./faces.js";
import { Blob } from "./sdf.js";
import { Builder, paint } from "./builder.js";
import { lerp } from "./noise.js";

/** Bildausschnitt in Punkten der vergrößerten Vorlage, Ursprung auf der Brust. */
const W = 1988, H = 1040, OX = 995, OY = 450, S = 0.0012;
const SHOULDER = 0.2, SPAN = 0.985, COLS = 14, ROWS = 5;
const BLACK = "#1c1b20", BEAK = "#a08d63";

let shared = null;

function build() {
  const drawn = portrait(ravenUrl, { w: W, h: H, x: OX, y: OY, s: S }, { roughness: 0.6 });
  const b = new Blob(0.07);
  b.ell(0, -0.05, -0.03, 0.2, 0.31, 0.19, BLACK).ell(0, 0.31, 0, 0.19, 0.18, 0.175, BLACK).ell(0, 0.13, 0.03, 0.2, 0.14, 0.17, BLACK);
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

  const claws = new Builder();
  for (const s of [-1, 1]) {
    claws.tube("matte", [[s * 0.1, -0.27, 0.02], [s * 0.11, -0.35, 0.07], [s * 0.125, -0.4, 0.1]], 0.017, "#9c8a62", 8);
    for (const t of [-1, 0, 1]) {
      const x = s * 0.125 + t * 0.05;
      claws.tube("matte", [[s * 0.125, -0.4, 0.1], [x, -0.43, 0.15], [x + t * 0.012, -0.5, 0.165]], 0.0135, "#9c8a62", 8);
      claws.tube("gloss", [[x + t * 0.012, -0.49, 0.165], [x + t * 0.014, -0.535, 0.16], [x + t * 0.01, -0.56, 0.125]], 0.007, "#17151a", 6);
    }
  }

  const feather = new THREE.MeshStandardMaterial({
    map: drawn.userData.map, emissiveMap: drawn.userData.map, emissive: "#ffffff", emissiveIntensity: 0.3,
    alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, defines: { STANDARD: "", NO_HATCH: "" }
  });
  // Schwanzfächer, hinten am Körper und leicht gewölbt
  const tail = new THREE.PlaneGeometry(1, 1, 8, 4), p = tail.attributes.position, uv = tail.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const px = lerp(595, 1395, uv.getX(i)), py = lerp(1036, 630, uv.getY(i));
    uv.setXY(i, px / W, 1 - py / H);
    const x = (px - OX) * S, y = (OY - py) * S;
    p.setXYZ(i, x, y, -0.1 - x * x * 0.5 + (y + 0.25) * 0.5);
  }
  tail.computeVertexNormals();
  shared = {
    drawn, feather, tail, claws: claws.build(), eye,
    body: b.mesh(0.016), beak: beak.mesh(0.009), tongue: tongue.mesh(0.011), tufts: mergeGeometries(tufts)
  };
}

/** Ein Flügel als Gitter; `flap` biegt ihn vom Schultergelenk bis zu den Handschwingen. */
function createWing(side) {
  const g = new THREE.PlaneGeometry(1, 1, COLS, ROWS), pos = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal;
  const height = [];
  for (let i = 0; i < pos.count; i++) {
    const u = i % (COLS + 1) / COLS, v = Math.floor(i / (COLS + 1)) / ROWS;
    const px = OX + side * (SHOULDER + u * SPAN) / S * 1, py = lerp(8, 620, v);
    uv.setXY(i, Math.min(1, Math.max(0, px / W)), 1 - py / H);
    height.push((285 - py) * S);
    nor.setXYZ(i, side * 0.25, 0.25, 0.93);
  }
  const mesh = new THREE.Mesh(g, shared.feather);
  mesh.position.set(side * SHOULDER, (OY - 285) * S, -0.03);
  mesh.castShadow = true;
  return {
    mesh,
    flap(root, tip) {
      let x = 0, y = 0;
      for (let c = 0; c <= COLS; c++) {
        const u = c / COLS, a = root + tip * u, cs = Math.cos(a), sn = Math.sin(a);
        if (c) {
          x += (cs * SPAN) / COLS;
          y += (sn * SPAN) / COLS;
        }
        for (let r = 0; r <= ROWS; r++) {
          const i = r * (COLS + 1) + c, h = height[i];
          pos.setXYZ(i, side * (x - sn * h), y + cs * h, -0.22 * u * u - h * 0.12);
        }
      }
      pos.needsUpdate = true;
    }
  };
}

/** Blickrichtung +z, Ursprung auf der Brust. */
export function createAttackRaven() {
  if (!shared) build();
  const root = new THREE.Group(), s = shared;
  root.add(part(s.body, s.drawn), part(s.eye, s.drawn), part(s.beak, s.drawn), part(s.tongue, s.drawn), part(s.tufts, s.drawn), s.claws.clone());
  const tail = new THREE.Mesh(s.tail, s.feather);
  tail.castShadow = true;
  const wings = [createWing(-1), createWing(1)];
  root.add(tail, ...wings.map((w) => w.mesh));
  return {
    root,
    animate(phase, power = 1) {
      for (const w of wings) w.flap(0.1 + Math.sin(phase) * 0.62 * power, Math.sin(phase - 1) * 0.6 * power);
      tail.rotation.x = Math.sin(phase - 0.5) * 0.08;
    }
  };
}

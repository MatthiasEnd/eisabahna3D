/**
 * Wartende Fahrgäste: natürliche Körpermaße, Kleidung in getrennten Schichten, meist mit gesenktem Kopf am Handy.
 * Jede Figur wird einmal modelliert; die Bahnhöfe teilen sich die Netze.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Blob } from "./sdf.js";
import { Builder, MAT } from "./builder.js";
import { fbm, smoothstep } from "./noise.js";

const SKIN = { light: "#e2b08e", tan: "#c98f69", dark: "#80553a" };
/** Ohne Schraffur: Ringe um Arme und Beine sähen nach Gliederpuppe aus. */
export const FIGURE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, defines: { STANDARD: "", NO_HATCH: "" } });
const rotated = (g, pivot, rx, ry = 0, rz = 0) => g.translate(-pivot[0], -pivot[1], -pivot[2]).rotateZ(rz).rotateX(rx).rotateY(ry).translate(...pivot);

/** Stofffalten und etwas Schatten in den Tiefen. */
const cloth = (amount = 1) => (c, x, y, z, n) => {
  const fold = fbm(x * 9 + z * 5, y * 15 + z * 7, 8, 2);
  c.multiplyScalar(1 - amount * 0.34 * smoothstep(0.5, 0.74, fold) - 0.16 * smoothstep(0.2, -0.8, n.y));
};

/** Kopf im eigenen Raum: Ursprung am Halsansatz, Blick nach +z. */
export function headParts(o) {
  const skin = SKIN[o.skin || "light"], h = new Blob(0.03);
  h.cap([0, -0.05, -0.012], [0, 0.07, 0], 0.052, 0.05, skin).ell(0, 0.165, -0.008, 0.074, 0.094, 0.092, skin).ell(0, 0.098, 0.032, 0.05, 0.05, 0.052, skin);
  h.cap([0, 0.165, 0.082], [0, 0.132, 0.106], 0.008, 0.0125, skin, 0.012).cap([-0.04, 0.186, 0.072], [0.04, 0.186, 0.072], 0.009, 0.009, skin, 0.014);
  for (const s of [-1, 1]) {
    h.ell(s * 0.031, 0.163, 0.09, 0.017, 0.012, 0.012, skin, 0, 0.01).carve().ell(s * 0.031, 0.163, 0.072, 0.0125, 0.009, 0.0115, "#3a2a22", 0, 0.003);
    h.ell(s * 0.077, 0.15, -0.008, 0.011, 0.03, 0.018, skin, 0.15, 0.008).cap([s * 0.018, 0.187, 0.084], [s * 0.047, 0.187, 0.072], 0.005, 0.004, o.brow || "#4a3526", 0.004);
  }
  h.cap([-0.021, 0.1, 0.081], [0.021, 0.1, 0.081], 0.0065, 0.0065, "#a8604f", 0.005);
  if (o.beard) h.ell(0, 0.078, 0.036, 0.055, 0.044, 0.054, o.beard, 0, 0.015).ell(0, 0.115, 0.085, 0.03, 0.008, 0.012, o.beard, 0, 0.008);
  const parts = [h.mesh(0.0118)], hair = new Blob(0.025), c = o.hair || "#4a3425";
  const strands = (col, x, y, z) => col.multiplyScalar(0.78 + 0.36 * Math.abs(Math.sin(Math.atan2(x, z) * 17 + y * 40)));
  if (o.style !== "bald") {
    hair.ell(0, 0.19, -0.022, 0.084, 0.086, 0.096, c);
    if (o.style === "long") hair.ell(0, 0.1, -0.06, 0.086, 0.15, 0.056, c).cap([-0.078, 0.17, 0.01], [-0.082, -0.03, 0.03], 0.02, 0.022, c).cap([0.078, 0.17, 0.01], [0.082, -0.03, 0.03], 0.02, 0.022, c);
    if (o.style === "bun") hair.ell(0, 0.235, -0.105, 0.042, 0.04, 0.042, c, 0, 0.015);
    if (o.style === "tail") hair.cap([0, 0.2, -0.11], [0, 0.05, -0.15], 0.026, 0.016, c);
    hair.ell(0, 0.115, 0.075, 0.067, 0.1, 0.075, c, 0, 0.012).carve();
  } else hair.ell(0, 0.14, -0.03, 0.081, 0.045, 0.08, c).ell(0, 0.13, 0.07, 0.08, 0.1, 0.07, c, 0, 0.01).carve();
  parts.push(hair.mesh(0.016, strands));
  if (o.hat === "beanie") parts.push(new Blob(0.02).ell(0, 0.225, -0.018, 0.09, 0.082, 0.1, o.hatColor).ell(0, 0.13, 0.03, 0.12, 0.066, 0.14, o.hatColor, 0, 0.01).carve().mesh(0.017, (col, x, y, z) => col.multiplyScalar(0.8 + 0.2 * Math.sin(Math.atan2(x, z) * 30))));
  if (o.hat === "cap") parts.push(new Blob(0.015).ell(0, 0.215, -0.014, 0.088, 0.072, 0.1, o.hatColor).ell(0, 0.13, 0, 0.13, 0.066, 0.15, o.hatColor, 0, 0.008).carve().ell(0, 0.2, 0.115, 0.066, 0.009, 0.062, o.hatColor, 0.12, 0.01).mesh(0.016));
  if (o.hat === "felt") parts.push(new Blob(0.015).ell(0, 0.21, -0.01, 0.135, 0.012, 0.15, o.hatColor).ell(0, 0.235, -0.01, 0.08, 0.075, 0.096, o.hatColor).cap([0, 0.32, 0.05], [0, 0.32, -0.07], 0.018, 0.018, o.hatColor, 0.02).carve().mesh(0.017));
  const g = new Builder();
  if (o.headphones) {
    g.tube("matte", [[-0.09, 0.16, -0.01], [-0.075, 0.25, -0.012], [0, 0.29, -0.015], [0.075, 0.25, -0.012], [0.09, 0.16, -0.01]], 0.009, o.headphones, 18);
    for (const s of [-1, 1]) g.cyl("matte", 0.034, 0.034, 0.03, o.headphones, s * 0.094, 0.155, -0.008, 0, 0, Math.PI / 2);
  }
  if (o.glasses) for (const s of [-1, 1]) {
    g.add("matte", new THREE.TorusGeometry(0.021, 0.0028, 6, 18), "#22201f", s * 0.032, 0.163, 0.098);
    g.beam("matte", [s * 0.053, 0.167, 0.094], [s * 0.078, 0.165, 0], 0.004, "#22201f");
  }
  return { parts, extra: g };
}

const joint = (b, s, hand, elbow, sleeve, skin, cuffs) => {
  const shoulder = [s * 0.17, 1.365, -0.008];
  b.sleeve.cap(shoulder, elbow, 0.057, 0.047, sleeve, 0.03).cap(elbow, hand.map((v, i) => v + (elbow[i] - v) * 0.16), 0.046, cuffs ? 0.041 : 0.035, sleeve, 0.02);
  // Handfläche, vier Finger als Block, Daumen
  const d = hand.map((v, i) => (v - elbow[i]) * 0.17);
  b.hand.cap(hand, hand.map((v, i) => v + d[i]), 0.026, 0.024, skin, 0.015).cap(hand.map((v, i) => v + d[i]), hand.map((v, i) => v + d[i] * 1.9), 0.021, 0.014, skin, 0.012);
  b.hand.cap([hand[0], hand[1] + 0.012, hand[2]], [hand[0] - s * 0.026, hand[1] + d[1] + 0.03, hand[2] + d[2]], 0.012, 0.009, skin, 0.008);
};

/** pose: "phone" | "thumbs" | "call" | "bag" | "sit"; Blick +z, Füße bei y = 0. */
function build(o) {
  const skin = SKIN[o.skin || "light"], parts = [], g = new Builder(), sit = o.pose === "sit", drop = sit ? 0.44 : 0;
  // Beine: ein Bein trägt, das andere steht locker
  const legs = new Blob(0.035), shoes = new Blob(0.018);
  for (const s of [-1, 1]) {
    const relaxed = s === (o.lean || 1), hip = [s * 0.085, 0.92 - drop, 0];
    const knee = sit ? [s * 0.1, 0.5, 0.4] : [s * (relaxed ? 0.13 : 0.095), 0.5, relaxed ? 0.055 : 0.015];
    const foot = sit ? [s * 0.1, 0.1, 0.42 + (s > 0 ? 0.06 : -0.03)] : [s * (relaxed ? 0.165 : 0.1), 0.1, relaxed ? 0.03 : -0.015];
    legs.cap(hip, knee, o.long ? 0.072 : 0.088, 0.058, o.legs).cap(knee, foot, 0.058, o.wide ? 0.058 : 0.043, o.legs, 0.02);
    const toe = relaxed ? s * 0.035 : s * 0.012;
    shoes.cap([foot[0], 0.05, foot[2] - 0.035], [foot[0] + toe, 0.042, foot[2] + 0.13], 0.046, 0.038, o.shoes || "#2c2826").ell(foot[0] + toe * 0.5, 0.012, foot[2] + 0.05, 0.05, 0.016, 0.125, o.sole || "#d8d2c4", 0, 0.004);
  }
  legs.ell(0, 0.95 - drop, 0, 0.15, 0.1, 0.105, o.legs);
  parts.push(legs.mesh(0.032, cloth()), shoes.mesh(0.023));

  // Oberkörper in aufrechter Haltung, danach leicht vorgebeugt
  const lean = o.stoop ?? 0.09, waist = [0, 0.95, 0], upper = [], coat = new Blob(0.05);
  coat.ell(0, 1.29, -0.012, 0.172, 0.16, 0.108, o.coat).ell(0, 1.1, 0.004, 0.148 + (o.belly || 0), 0.17, 0.108 + (o.belly || 0) * 1.2, o.coat).ell(0, 0.97, 0, 0.158, 0.1, 0.112, o.coat).cap([0, 1.435, -0.015], [-0.15, 1.37, -0.01], 0.05, 0.056, o.coat).cap([0, 1.435, -0.015], [0.15, 1.37, -0.01], 0.05, 0.056, o.coat);
  if (o.long && !sit) coat.cap([0, 0.95, 0], [0, 0.55, 0.005], 0.155, 0.205, o.coat, 0.04).push((x, y) => y - 0.6, o.coat, [0, 1, 0], [0, 1, 0], 0.012).carve();
  coat.cap([0, 1.4, 0.115], [0, 0.6, 0.15], 0.004, 0.004, o.coat, 0.012).carve();
  upper.push(coat.mesh(0.031, (c, x, y, z, n) => {
    cloth()(c, x, y, z, n);
    if (o.stripe && y > 1.2 && y < 1.32) c.set(o.stripe);
    if (z > 0.05 && Math.abs(x) < 0.011) c.multiplyScalar(0.45);
  }));
  if (o.scarf) upper.push(new Blob(0.02).cap([-0.05, 1.47, 0.03], [0.05, 1.475, 0.03], 0.045, 0.045, o.scarf).cap([-0.05, 1.475, -0.05], [0.05, 1.47, -0.05], 0.045, 0.045, o.scarf).cap([0.05, 1.45, 0.075], [0.07, 1.22, 0.125], 0.032, 0.03, o.scarf).mesh(0.022, cloth(1.4)));
  else upper.push(new Blob(0.02).cap([-0.055, 1.455, 0.02], [0.055, 1.455, 0.02], 0.04, 0.04, o.collar || o.coat).cap([-0.05, 1.47, -0.045], [0.05, 1.47, -0.045], 0.036, 0.036, o.collar || o.coat).mesh(0.022, cloth(0.6)));

  const arms = { sleeve: new Blob(0.03), hand: new Blob(0.012) }, sleeve = o.sleeve || o.coat;
  const pocket = (s) => joint(arms, s, [s * 0.185, 0.97, 0.07], [s * 0.262, 1.135, -0.055], sleeve, sleeve);
  const hang = (s) => joint(arms, s, [s * 0.235, 0.88, 0.05], [s * 0.232, 1.13, -0.03], sleeve, skin, true);
  let phone = null;
  if (o.pose === "phone" || o.pose === "sit") {
    joint(arms, 1, [0.1, 1.17, 0.235], [0.215, 1.125, 0.015], sleeve, skin, true);
    phone = [0.045, 1.225, 0.285, -0.75, 0.12];
    if (sit) joint(arms, -1, [-0.05, 1.135, 0.225], [-0.21, 1.12, 0.02], sleeve, skin, true);
    else if (o.other === "hang") hang(-1);
    else pocket(-1);
  } else if (o.pose === "thumbs") {
    for (const s of [-1, 1]) joint(arms, s, [s * 0.066, 1.165, 0.24], [s * 0.21, 1.115, 0.02], sleeve, skin, true);
    phone = [0, 1.215, 0.285, -0.75, 0];
  } else if (o.pose === "call") {
    joint(arms, 1, [0.135, 1.535, 0.055], [0.265, 1.24, 0.1], sleeve, skin, true);
    phone = [0.1, 1.6, 0.035, 0.15, Math.PI / 2 - 0.15];
    pocket(-1);
  } else {
    hang(1);
    pocket(-1);
  }
  upper.push(arms.sleeve.mesh(0.028, cloth(1.2)), arms.hand.mesh(0.0145));
  if (phone) {
    const [x, y, z, rx, ry] = phone;
    g.add("gloss", new THREE.BoxGeometry(0.076, 0.156, 0.011), "#1d1e22", x, y, z, rx, ry);
    // Leuchtendes Display auf der Seite zum Gesicht
    g.add("glow", new THREE.BoxGeometry(0.067, 0.14, 0.003).translate(0, 0, -0.0068), (px, py) => (py > 0.045 ? "#8fb7d8" : py < -0.04 ? "#f0ead8" : "#cfe0ea"), x, y, z, rx, ry);
  }
  if (o.backpack) upper.push(new Blob(0.03).ell(0, 1.23, -0.19, 0.135, 0.2, 0.085, o.backpack).ell(0, 1.13, -0.265, 0.1, 0.085, 0.035, o.backpack).mesh(0.03, cloth(0.8)));
  if (o.backpack) for (const s of [-1, 1]) g.tube("matte", [[s * 0.1, 1.4, -0.12], [s * 0.105, 1.455, -0.03], [s * 0.11, 1.38, 0.088], [s * 0.125, 1.24, 0.104], [s * 0.15, 1.12, 0.05], [s * 0.13, 1.08, -0.12]], 0.015, o.backpack, 24);
  if (o.shoulderBag) {
    g.tube("matte", [[-0.14, 1.45, -0.02], [0, 1.27, 0.118], [0.17, 1.0, 0.09], [0.2, 0.9, 0.02]], 0.011, o.shoulderBag, 16);
    upper.push(new Blob(0.02).ell(0.225, 0.86, 0, 0.055, 0.12, 0.15, o.shoulderBag).mesh(0.032, cloth(0.5)));
  }

  const face = headParts(o), neck = [0, 1.475, -0.01], bow = o.bow ?? (o.pose === "call" ? 0.05 : o.pose === "bag" ? 0.02 : 0.56), turn = o.turn || 0, tilt = o.pose === "call" ? -0.12 : 0;
  const bend = (geometry) => rotated(geometry, waist, lean).translate(0, -drop, 0);
  for (const h of face.parts) upper.push(rotated(h.translate(...neck), neck, bow, turn, tilt));
  parts.push(...upper.map(bend));

  const luggage = new Builder();
  if (o.trolley) {
    const x = 0.4, z = 0.03;
    luggage.box("matte", 0.36, 0.52, 0.22, o.trolley, x, 0.33, z);
    for (let i = -2; i <= 2; i++) luggage.box("matte", 0.02, 0.5, 0.235, o.trolley, x + i * 0.07, 0.33, z);
    for (const s of [-1, 1]) {
      luggage.cyl("iron", 0.008, 0.008, 0.4, "#8b8b88", x + s * 0.09, 0.78, z - 0.07);
      luggage.cyl("matte", 0.035, 0.035, 0.03, "#1f1e1e", x + s * 0.14, 0.035, z, 0, 0, Math.PI / 2);
    }
    luggage.box("matte", 0.22, 0.025, 0.03, "#1f1e1e", x, 0.98, z - 0.07);
  }
  if (o.stick) luggage.tube("matte", [[0.3, 0.02, 0.14], [0.27, 0.86, 0.09], [0.26, 0.92, 0.07], [0.245, 0.92, 0.03]], 0.012, "#6b472d", 16);

  // Nach Material zusammenfassen: Stoff und Haut in einem Netz, dazu Handy, Kopfhörer und Gepäck
  const out = [[mergeGeometries(parts), FIGURE]];
  const collect = (builder, move) => { for (const key of Object.keys(builder.parts)) out.push([move(builder.geometry(key)), MAT[key]]); };
  collect(face.extra, (x) => bend(rotated(x.translate(...neck), neck, bow, turn, tilt)));
  collect(g, bend);
  collect(luggage, (x) => x);
  return out;
}

const PEOPLE = [
  { pose: "thumbs", coat: "#3d4a5c", legs: "#2f3a4d", shoes: "#e4ded2", hair: "#3a281c", headphones: "#d8d2c6", backpack: "#7a3f33" },
  { pose: "phone", coat: "#a88457", long: true, legs: "#2b2a2e", shoes: "#4a2f22", hair: "#7b4f2c", style: "long", scarf: "#8c3b33", shoulderBag: "#4b3326", lean: -1 },
  { pose: "phone", coat: "#4d5a45", legs: "#5a4c3c", hair: "#2a211c", hat: "beanie", hatColor: "#a9652f", beard: "#3a2a20", other: "hang", backpack: "#3a4148" },
  { pose: "call", coat: "#39393f", long: true, legs: "#33343a", hair: "#6f6a64", glasses: true, trolley: "#41586a", collar: "#d9d6cc", turn: -0.2 },
  { pose: "thumbs", coat: "#b45a48", legs: "#46536b", shoes: "#efeae0", skin: "tan", hair: "#1f1815", style: "tail", stripe: "#e9ddc6", wide: true, lean: -1 },
  { pose: "bag", coat: "#6a5a48", long: true, legs: "#3a352f", hair: "#c9c5bd", style: "bald", hat: "felt", hatColor: "#4b4a3a", glasses: true, stick: true, stoop: 0.1, bow: 0.18, belly: 0.03, turn: 0.35 },
  { pose: "phone", coat: "#77808a", legs: "#23252b", skin: "dark", hair: "#17120f", headphones: "#22242a", shoes: "#c9483a", trolley: "#8d3f36" },
  { pose: "phone", coat: "#7b4a63", legs: "#3b3f52", hair: "#b9b2a6", style: "bun", glasses: true, scarf: "#c9a65a", shoulderBag: "#5e4a3a", belly: 0.02, other: "hang", stoop: 0.14 },
  { pose: "sit", coat: "#4a6a72", legs: "#3c4048", hair: "#54381f", hat: "cap", hatColor: "#2f3f52", stoop: 0.24 },
  { pose: "sit", coat: "#c2a878", legs: "#4a5a72", hair: "#8a5a30", style: "long", stoop: 0.2, shoes: "#efeae0" }
];
export const STANDING = 8;

export const PASSENGERS = PEOPLE.length;

const models = [];

/** Gruppe mit Figur `index`; 0 bis 7 stehen, danach kommen die Sitzenden. */
export function createPassenger(index, scale = 1) {
  models[index] ||= build(PEOPLE[index]);
  const group = new THREE.Group();
  for (const [geometry, material] of models[index]) {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = material !== MAT.glow;
    m.receiveShadow = true;
    group.add(m);
  }
  group.scale.setScalar(scale);
  return group;
}

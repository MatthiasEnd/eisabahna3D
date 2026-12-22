/** Bäurle, Oma, E-Bike-Opa und die Raben. */
import * as THREE from "three";
import { Blob } from "./sdf.js";
import { Builder, MAT, paint } from "./builder.js";
import { cellFlowers } from "./patterns.js";
import { smoothstep } from "./noise.js";

const SKIN = "#e2ab86";

function mesh(geometry, material = MAT.matte) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function hand(b, x, y, z, k = 1) {
  b.ell(x, y, z, 0.062 * k, 0.07 * k, 0.05 * k, SKIN);
  b.ell(x + 0.045 * k, y + 0.03 * k, z + 0.03, 0.022 * k, 0.045 * k, 0.025 * k, SKIN);
}

/** Gesicht Richtung +z; Kopfmitte im Ursprung. */
function headBlob(skin = SKIN) {
  const h = new Blob(0.045);
  h.ell(0, 0.03, 0, 0.17, 0.2, 0.175, skin).ell(0, -0.1, 0.03, 0.13, 0.11, 0.13, skin);
  h.ell(0, -0.005, 0.185, 0.036, 0.05, 0.05, "#dc9a78", 0, 0.03);
  h.cap([0, 0.06, 0.165], [0, 0.0, 0.195], 0.02, 0.03, skin, 0.03);
  for (const s of [-1, 1]) {
    h.ell(s * 0.175, 0.0, -0.01, 0.028, 0.05, 0.035, "#d99a7a", 0, 0.02);
    h.ell(s * 0.085, -0.045, 0.12, 0.05, 0.045, 0.045, "#e09a7e");
  }
  return h;
}

export function createFarmer() {
  const root = new THREE.Group();
  const torso = new Blob(0.07).ell(0, 0.72, 0, 0.27, 0.34, 0.17, "#2c2b2c").ell(0, 0.98, 0, 0.26, 0.12, 0.14, "#2c2b2c")
    .cap([0, 1.02, 0], [0, 1.16, 0.01], 0.085, 0.08, SKIN);
  root.add(mesh(torso.mesh(0.035)));
  const kit = new Builder();
  kit.cyl("matte", 0.2, 0.23, 0.75, "#4d5a45", 0, 0.24, 0);
  for (const s of [-1, 1]) {
    kit.tube("matte", [[s * 0.13, 0.5, 0.17], [s * 0.15, 0.8, 0.2], [s * 0.15, 1.06, 0.08], [s * 0.14, 1.04, -0.12]], 0.027, "#5b6370");
    kit.box("metal", 0.06, 0.035, 0.02, "#c9b26a", s * 0.15, 0.82, 0.222);
  }
  root.add(kit.build());

  const head = new THREE.Group();
  head.position.y = 1.36;
  root.add(head);
  head.add(mesh(headBlob().mesh(0.02, (c, x, y, z) => {
    // Dreitagebart
    if (y < -0.05 && z > -0.03) c.lerp(new THREE.Color("#7c5a45"), smoothstep(-0.05, -0.12, y) * 0.5);
  })));
  const g = new Builder();
  const hat = new THREE.LatheGeometry([[0.0, 0.33], [0.14, 0.325], [0.185, 0.29], [0.2, 0.13], [0.3, 0.06], [0.315, 0.045], [0.2, 0.1]].reverse().map((p) => new THREE.Vector2(...p)), 32);
  const hp = hat.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const r = Math.hypot(hp.getX(i), hp.getZ(i));
    if (r > 0.22) hp.setY(i, hp.getY(i) + Math.sin(Math.atan2(hp.getZ(i), hp.getX(i)) * 2 + 1.2) * 0.03);
  }
  hat.computeVertexNormals();
  g.add("matte", hat, (x, y) => (y > 0.115 && y < 0.17 ? "#3f452e" : "#6f7850"));
  for (const s of [-1, 1]) {
    g.add("gloss", new THREE.SphereGeometry(0.075, 18, 12).scale(1, 0.82, 0.35), "#15171b", s * 0.08, 0.05, 0.163, 0, s * 0.25);
    g.beam("gloss", [s * 0.14, 0.06, 0.15], [s * 0.18, 0.05, -0.02], 0.014, "#15171b");
  }
  g.box("gloss", 0.05, 0.016, 0.02, "#15171b", 0, 0.07, 0.19);
  g.tube("matte", [[-0.07, -0.1, 0.15], [0, -0.118, 0.17], [0.08, -0.095, 0.145]], 0.012, "#a3574a", 10);
  g.tube("gloss", [[0.04, -0.11, 0.16], [0.13, -0.14, 0.24], [0.17, -0.17, 0.29]], 0.013, "#2a1a12", 10);
  g.cyl("gloss", 0.042, 0.034, 0.1, "#7b4021", 0.18, -0.14, 0.31);
  g.cyl("glow", 0.032, 0.032, 0.01, "#ff8a3a", 0.18, -0.089, 0.31);
  head.add(g.build());
  const pipe = new THREE.Object3D();
  pipe.position.set(0.18, -0.06, 0.31);
  head.add(pipe);

  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.26, 1.0, 0);
    const b = new Blob(0.05).cap([0, 0, 0], [s * 0.1, -0.24, 0.03], 0.085, 0.065, "#2c2b2c").cap([s * 0.1, -0.26, 0.03], [s * 0.04, -0.4, 0.24], 0.05, 0.042, SKIN, 0.03);
    hand(b, s * 0.03, -0.42, 0.3);
    pivot.add(mesh(b.mesh(0.024)));
    root.add(pivot);
    return pivot;
  });
  return {
    root, pipe,
    animate(t) {
      const w = Math.sin(t * 5.5);
      head.rotation.set(Math.sin(t * 2.7) * 0.06, w * 0.12, w * 0.09);
      root.position.y = Math.abs(w) * 0.035;
      arms[0].rotation.set(-1.9, 0, -0.35 + Math.sin(t * 9) * 0.35);
      arms[1].rotation.set(0, 0, 0);
    }
  };
}

export function createGrandma() {
  const root = new THREE.Group();
  const cloth = "#2a2426";
  const torso = new Blob(0.08).ell(0, 0.62, 0, 0.32, 0.36, 0.22, cloth).ell(0, 0.93, 0, 0.28, 0.15, 0.16, cloth).ell(0, 0.78, 0.11, 0.26, 0.15, 0.14, cloth)
    .cap([0, 1.0, 0], [0, 1.1, 0.02], 0.09, 0.08, SKIN);
  root.add(mesh(torso.mesh(0.02, cellFlowers)));
  const skirt = new Builder();
  skirt.cyl("matte", 0.27, 0.42, 0.6, "#4a3441", 0, 0.18, 0);
  root.add(skirt.build());

  const head = new THREE.Group();
  head.position.set(0, 1.3, 0.03);
  root.add(head);
  const h = headBlob("#e5b294");
  h.ell(0, -0.115, 0.15, 0.055, 0.05, 0.04, "#c0705c", 0, 0.02);
  head.add(mesh(h.mesh(0.018)));
  const hair = new Blob(0.05);
  const white = "#d9d9dc";
  hair.ell(0, 0.13, -0.05, 0.19, 0.16, 0.19, white).ell(0, 0.02, -0.12, 0.185, 0.19, 0.13, white);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    hair.ell(Math.cos(a) * 0.165, 0.12 + Math.sin(a) * 0.1, 0.07 + Math.sin(a) * 0.025, 0.055, 0.055, 0.055, i % 2 ? white : "#c4c4ca");
  }
  head.add(mesh(hair.mesh(0.022)));
  const g = new Builder();
  g.ball("matte", 0.048, "#4a0f12", 0, -0.115, 0.165);
  g.box("gloss", 0.066, 0.014, 0.018, "#fbf7ec", 0, -0.083, 0.2);
  for (const s of [-1, 1]) {
    g.ball("gloss", 0.032, "#fbfaf5", s * 0.075, 0.045, 0.15);
    g.ball("gloss", 0.016, "#3b5a75", s * 0.072, 0.043, 0.174);
    g.add("gloss", new THREE.TorusGeometry(0.056, 0.0085, 8, 28), "#7a2030", s * 0.077, 0.045, 0.182);
    g.beam("matte", [s * 0.03, 0.095, 0.19], [s * 0.125, 0.135, 0.16], 0.02, "#b0aeb4");
    g.beam("gloss", [s * 0.13, 0.05, 0.17], [s * 0.18, 0.04, -0.01], 0.01, "#7a2030");
  }
  g.box("gloss", 0.04, 0.01, 0.01, "#7a2030", 0, 0.055, 0.195);
  head.add(g.build());

  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.29, 0.95, 0.02);
    const b = new Blob(0.05).cap([0, 0, 0], [s * 0.05, -0.26, 0.05], 0.105, 0.085, cloth).cap([s * 0.05, -0.28, 0.05], [s * 0.02, -0.36, 0.27], 0.055, 0.045, SKIN, 0.03);
    hand(b, s * 0.01, -0.36, 0.33, 1.1);
    pivot.add(mesh(b.mesh(0.022, (c, x, y, z, n) => y > -0.3 && z < 0.16 && cellFlowers(c, x, y, z, n))));
    root.add(pivot);
    return pivot;
  });
  const pin = createRollingPin();
  pin.position.set(0.02, -0.36, 0.34);
  pin.scale.setScalar(0.85);
  arms[1].add(pin);
  return {
    root,
    animate(gm) {
      const t = gm.t, after = gm.thrown ? gm.t - gm.thrownAt : -1;
      head.rotation.set(Math.sin(t * 17) * 0.06, Math.sin(t * 6) * 0.15, Math.sin(t * 11) * 0.06);
      const swing = after < 0 ? -2.5 + Math.sin(t * 14) * 0.22 : Math.min(-0.4, -2.5 + after * 14);
      arms[1].rotation.set(swing, 0, 0.12);
      arms[0].rotation.set(-1.2 + Math.sin(t * 15) * 0.3, 0, -0.2);
      pin.visible = after < 0;
      root.rotation.x = after < 0 ? -0.06 : Math.max(0, 0.22 - after * 0.3);
    }
  };
}

export function createRollingPin() {
  const b = new Builder();
  b.cyl("wood", 0.09, 0.09, 0.56, "#e0a868", 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    b.cyl("gloss", 0.03, 0.04, 0.16, "#b77a3f", s * 0.36, 0, 0, 0, 0, Math.PI / 2);
    b.ball("gloss", 0.045, "#b77a3f", s * 0.45, 0, 0);
  }
  return b.build();
}

/** Fährt in Richtung +z auf das Böckle zu. */
export function createCyclist() {
  const root = new THREE.Group();
  const bike = new Builder(), black = "#1d1f23", red = "#a8203a";
  const F = [0, 0.38, 0.56], R = [0, 0.38, -0.56], BB = [0, 0.36, -0.08], S = [0, 0.86, -0.24], H = [0, 0.88, 0.36];
  for (const [a, b, w, c] of [[S, BB, 0.05, black], [H, BB, 0.095, red], [H, S, 0.05, red], [BB, R, 0.034, black], [S, R, 0.028, black]]) bike.beam("gloss", a, b, w, c);
  for (const s of [-1, 1]) bike.beam("gloss", [s * 0.06, 0.84, 0.4], [s * 0.06, 0.38, 0.56], 0.035, black);
  bike.beam("gloss", H, [0, 1.06, 0.33], 0.045, black);
  bike.beam("gloss", [-0.34, 1.07, 0.33], [0.34, 1.07, 0.33], 0.032, black);
  bike.beam("gloss", S, [0, 0.96, -0.27], 0.035, black);
  bike.add("matte", new THREE.SphereGeometry(0.12, 14, 10).scale(0.8, 0.35, 1.2), black, 0, 0.97, -0.27);
  bike.box("gloss", 0.12, 0.13, 0.2, "#33363c", ...BB);
  bike.cyl("glow", 0.045, 0.045, 0.03, "#fff4c8", 0, 0.98, 0.43, Math.PI / 2);
  root.add(bike.build());

  const wheel = new Builder();
  wheel.add("matte", new THREE.TorusGeometry(0.345, 0.042, 10, 36).rotateY(Math.PI / 2), "#17171a");
  wheel.add("metal", new THREE.TorusGeometry(0.31, 0.016, 8, 36).rotateY(Math.PI / 2), "#9ba0a6");
  wheel.cyl("metal", 0.035, 0.035, 0.1, "#9ba0a6", 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) wheel.box("metal", 0.006, 0.62, 0.006, "#c5c9cd", 0, 0, 0, (i / 9) * Math.PI);
  const wheels = [F, R].map((p) => {
    const w = wheel.build();
    w.position.set(...p);
    root.add(w);
    return w;
  });

  const jacket = "#2b2a30";
  const torso = new Blob(0.08).ell(0, 1.12, -0.2, 0.2, 0.2, 0.17, "#1f1f24").ell(0, 1.36, -0.06, 0.24, 0.26, 0.19, jacket, 0.4).cap([0, 1.52, 0.02], [0, 1.62, 0.06], 0.085, 0.08, SKIN);
  for (const s of [-1, 1]) {
    torso.cap([s * 0.23, 1.46, 0], [s * 0.35, 1.24, 0.12], 0.088, 0.07, jacket).cap([s * 0.35, 1.24, 0.12], [s * 0.3, 1.1, 0.3], 0.066, 0.052, jacket);
    torso.ell(s * 0.3, 1.09, 0.34, 0.055, 0.05, 0.06, "#1a1a1d");
  }
  root.add(mesh(torso.mesh(0.03, (c, x, y, z) => { if (Math.abs(x) < 0.018 && z > 0.02 && y > 1.15 && y < 1.55) c.set(red); })));

  const head = new THREE.Group();
  head.position.set(0, 1.78, 0.1);
  root.add(head);
  head.add(mesh(headBlob().mesh(0.02)));
  const g = new Builder();
  g.add("gloss", new THREE.SphereGeometry(0.215, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.93, 0.9, 1.12), "#1c1d21", 0, 0.08, -0.02);
  for (const x of [-0.1, 0, 0.1]) g.add("matte", new THREE.TorusGeometry(0.2, 0.017, 6, 20, Math.PI * 0.8).rotateY(Math.PI / 2), "#a8203a", x, 0.075, -0.02, 0.3);
  g.add("gloss", new THREE.SphereGeometry(0.19, 24, 10, 0.45, Math.PI - 0.9, 1.25, 0.42), "#d6247e", 0, 0.03, 0.025);
  g.add("gloss", new THREE.TorusGeometry(0.075, 0.022, 8, 20, Math.PI).scale(1, 0.75, 0.6), "#fffaf0", 0, -0.075, 0.155, 0.15, 0, Math.PI);
  for (const s of [-1, 1]) g.beam("matte", [s * 0.175, 0.06, 0.0], [s * 0.05, -0.2, 0.06], 0.014, "#1c1d21");
  head.add(g.build());

  const thighG = new Blob(0.03).cap([0, 0, 0], [0, -0.2, 0], 0.095, 0.08, "#1f1f24").cap([0, -0.22, 0], [0, -0.4, 0], 0.066, 0.056, SKIN, 0.02).mesh(0.024);
  const shinG = new Blob(0.03).cap([0, 0, 0], [0, -0.16, -0.015], 0.058, 0.062, SKIN).cap([0, -0.16, -0.015], [0, -0.38, 0], 0.06, 0.036, SKIN)
    .cap([0, -0.42, 0], [0, -0.44, 0.11], 0.05, 0.04, "#26262a", 0.02).mesh(0.022);
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(), knee = new THREE.Group();
    hip.position.set(s * 0.12, 1.02, -0.2);
    knee.position.y = -0.4;
    hip.add(mesh(thighG), knee);
    knee.add(mesh(shinG));
    root.add(hip);
    return { hip, knee, s };
  });
  return {
    root,
    animate(phase) {
      wheels.forEach((w) => { w.rotation.x = phase * 2.4; });
      head.rotation.z = Math.sin(phase) * 0.05;
      for (const { hip, knee, s } of legs) {
        // Zwei-Gelenk-Kinematik vom Hüftpunkt zum Pedal
        const a = phase + (s > 0 ? Math.PI : 0);
        const z = -0.08 + Math.sin(a) * 0.15 + 0.2, y = 0.4 + Math.cos(a) * 0.15 - 1.02;
        const d = Math.min(0.82, Math.hypot(y, z)), l = 0.42;
        const inner = Math.acos(Math.min(1, d / (2 * l)));
        hip.rotation.x = -Math.atan2(z, -y) - inner;
        knee.rotation.x = inner * 2;
      }
    }
  };
}

const ravenBody = () => {
  const b = new Blob(0.07).ell(0, 0, 0, 0.13, 0.13, 0.3, "#1b1c22").ell(0, 0.06, 0.3, 0.1, 0.1, 0.12, "#1b1c22")
    .cap([0, 0.05, 0.38], [0, 0.03, 0.54], 0.042, 0.012, "#3a3b40", 0.025);
  return b.mesh(0.026);
};

function wing(side) {
  const inner = new THREE.Group(), outer = new THREE.Group();
  const feather = (l, w) => {
    const s = new THREE.Shape();
    s.moveTo(0, -w * 0.4);
    s.quadraticCurveTo(l * 0.6, -w, l, 0);
    s.quadraticCurveTo(l * 0.6, w * 0.8, 0, w * 0.4);
    return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2);
  };
  const fan = (n, from, to, length, width, spread) => {
    const b = new Builder();
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const g = feather(length(t), width).rotateY(from + (to - from) * t);
      b.add("gloss", g, i % 2 ? "#23252e" : "#15161b", spread * t, -0.006 * i, 0);
    }
    const group = b.build();
    group.children.forEach((m) => { m.material = ravenMaterial; });
    return group;
  };
  inner.add(fan(8, 1.5, 1.15, () => 0.36, 0.055, 0.44));
  outer.position.x = 0.44;
  outer.add(fan(9, 1.15, 0.05, (t) => 0.42 + t * 0.24, 0.05, 0.12));
  const arm = new Builder();
  arm.beam("gloss", [0, 0, 0], [0.46, 0, -0.02], 0.05, "#1b1c22");
  inner.add(arm.build(), outer);
  const mirror = new THREE.Group();
  mirror.scale.x = side;
  mirror.position.set(side * 0.09, 0.05, 0.08);
  // Schwungfedern zeigen nach hinten (-z)
  inner.scale.z = 1;
  mirror.add(inner);
  return { mirror, inner, outer };
}

let ravenMaterial;
let ravenGeometry;

/** Blickrichtung +z. */
export function createRaven() {
  ravenMaterial ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide });
  ravenGeometry ||= ravenBody();
  const root = new THREE.Group();
  root.add(mesh(ravenGeometry, MAT.gloss));
  const g = new Builder();
  for (const s of [-1, 1]) {
    g.ball("glow", 0.022, "#ffd24a", s * 0.075, 0.09, 0.37);
    g.ball("gloss", 0.012, "#120d0a", s * 0.084, 0.092, 0.385);
    g.beam("matte", [s * 0.06, -0.1, 0], [s * 0.08, -0.22, 0.08], 0.018, "#2d2c30");
    g.beam("matte", [s * 0.08, -0.22, 0.08], [s * 0.08, -0.24, 0.16], 0.02, "#2d2c30");
  }
  for (let i = -2; i <= 2; i++) g.box("gloss", 0.06, 0.012, 0.34, "#17181d", i * 0.035, 0.01, -0.4, 0, i * 0.13);
  root.add(g.build());
  const wings = [-1, 1].map((s) => {
    const w = wing(s);
    root.add(w.mirror);
    return w;
  });
  return {
    root,
    animate(phase, power = 1) {
      const a = Math.sin(phase) * 0.75 * power + 0.12, b = Math.sin(phase - 0.9) * 0.55 * power - 0.1;
      for (const w of wings) {
        w.inner.rotation.z = a;
        w.outer.rotation.z = b;
      }
      root.children[0].position.y = -Math.sin(phase) * 0.03 * power;
    }
  };
}

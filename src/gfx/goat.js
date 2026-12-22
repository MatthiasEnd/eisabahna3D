/** ’s Böckle: weiches Netz mit echtem Zottelfell (Schalentechnik), Hörnern, Halsband und Gangarten. */
import * as THREE from "three";
import { Blob } from "./sdf.js";
import { Builder, MAT, paint } from "./builder.js";
import { bindWorld } from "./bend.js";
import { fbm, lerp, smoothstep } from "./noise.js";
import { neckLoop } from "./rope.js";
import { JUMP_DURATION, DUCK_DURATION } from "../config.js";

export const HEAD = 1.22;
const CREAM = "#f6ecd8", TAN = "#cdb48c", BROWN = "#7a5b3b", DARK = "#33261c", PINK = "#d9a08e";

function furMaterial(length, density) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (shader) => {
    bindWorld(shader);
    shader.uniforms.uFur = { value: new THREE.Vector2(length, density) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float layer; uniform vec2 uFur; varying float vLayer; varying vec3 vFur;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vLayer = layer; vFur = position;
        vec3 comb = vec3(sin(position.y * 23.0 + position.z * 17.0) * 0.3, -0.75, 0.75);
        transformed += normalize(normal + comb * layer) * layer * uFur.x;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec2 uFur; varying float vLayer; varying vec3 vFur;
        float furHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 fc = vFur * uFur.y;
        float strand = furHash(floor(fc));
        if (strand < vLayer * 0.92 || length(fract(fc) - 0.5) > 0.78 - vLayer * 0.42) discard;
        diffuseColor.rgb *= mix(0.62, 1.12, vLayer) * (0.86 + strand * 0.24);`);
  };
  m.customProgramCacheKey = () => "fur";
  return m;
}

function furry(geometry, length, layers, density = 46) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(geometry, MAT.matte);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  if (layers > 0) {
    const g = geometry.clone();
    const layer = new Float32Array(layers);
    for (let i = 0; i < layers; i++) layer[i] = (i + 1) / layers;
    g.setAttribute("layer", new THREE.InstancedBufferAttribute(layer, 1));
    const shells = new THREE.InstancedMesh(g, furMaterial(length, density), layers);
    const id = new THREE.Matrix4();
    for (let i = 0; i < layers; i++) shells.setMatrixAt(i, id);
    shells.frustumCulled = false;
    shells.receiveShadow = true;
    shells.name = "fur";
    group.add(shells);
  }
  return group;
}

function horn(side) {
  const points = [], n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = t * 3.5;
    points.push(new THREE.Vector3(side * (0.07 + t * 0.2 + Math.sin(t * 3.1) * 0.17), 0.16 + Math.sin(a) * 0.27 * (1 - t * 0.25), -0.02 + (1 - Math.cos(a)) * 0.19));
  }
  const curve = new THREE.CatmullRomCurve3(points), seg = 72, rad = 12;
  const g = new THREE.TubeGeometry(curve, seg, 1, rad), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, c);
    const r = lerp(0.074, 0.014, t) * (1 + Math.sin(t * 95) * 0.09 * (1 - t));
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const col = new THREE.Color();
  return paint(g, (x, y, z) => col.set("#8a7250").lerp(new THREE.Color("#3b2c1e"), smoothstep(0.1, 0.42, z + (y - 0.2) * 0.2) * 0.8));
}

const shade = (c, x, y, z, n) => {
  const m = fbm(x * 0.7 + 3, z * 0.7 + y * 0.5 + 5, 8, 3);
  c.lerp(new THREE.Color(TAN), smoothstep(0.45, 0.75, m) * 0.55);
  c.multiplyScalar(0.84 + 0.16 * smoothstep(-0.7, 0.4, n.y));
};

export function createGoat({ furLayers = 14 } = {}) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.position.y = 0.98;

  const torso = new Blob(0.16)
    .ell(0, 0.02, 0.4, 0.33, 0.35, 0.36, CREAM)
    .ell(0, -0.02, 0, 0.34, 0.37, 0.5, CREAM)
    .ell(0, 0.0, -0.42, 0.29, 0.36, 0.32, CREAM);
  torso.both((s) => torso.ell(s * 0.19, -0.13, 0.46, 0.17, 0.27, 0.22, CREAM).ell(s * 0.15, -0.12, -0.44, 0.14, 0.25, 0.17, CREAM));
  torso.cap([0, 0.1, -0.5], [0, 0.42, -0.74], 0.23, 0.165, CREAM);
  body.add(furry(torso.mesh(0.045, (c, x, y, z, n) => {
    shade(c, x, y, z, n);
    // Dunkler Aalstrich über den Rücken
    c.lerp(new THREE.Color(BROWN), smoothstep(0.13, 0.02, Math.abs(x)) * smoothstep(0.55, 0.95, n.y) * 0.55);
  }), 0.105, furLayers));

  // Kopf
  const head = new THREE.Group();
  head.position.set(0, 0.52, -0.8);
  head.scale.setScalar(HEAD);
  body.add(head);
  const skull = new Blob(0.07)
    .ell(0, 0.05, 0.02, 0.145, 0.155, 0.18, CREAM)
    .cap([0, 0.02, -0.1], [0, -0.09, -0.34], 0.115, 0.075, CREAM)
    .ell(0, -0.1, -0.37, 0.075, 0.062, 0.06, PINK);
  skull.both((s) => skull.ell(s * 0.1, 0.09, -0.1, 0.05, 0.05, 0.06, CREAM));
  head.add(furry(skull.mesh(0.022, shade), 0.022, Math.round(furLayers * 0.6), 60));
  const beard = new Blob(0.05).cap([0, -0.16, -0.3], [0, -0.38, -0.27], 0.05, 0.012, "#d8c6a2");
  head.add(furry(beard.mesh(0.018), 0.05, Math.round(furLayers * 0.5), 60));

  const face = new Builder();
  for (const s of [-1, 1]) {
    face.add("gloss", new THREE.SphereGeometry(0.06, 20, 14), "#fbf6ea", s * 0.125, 0.1, -0.13);
    face.add("gloss", new THREE.SphereGeometry(0.024, 14, 10), "#120d0a", s * 0.152, 0.1, -0.172);
    face.add("matte", new THREE.SphereGeometry(0.018, 8, 6), "#4a2c25", s * 0.034, -0.08, -0.44);
    face.add("gloss", horn(s), null);
  }
  head.add(face.build());

  const ears = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.12, 0.09, 0.05);
    const ear = new Blob(0.04).cap([s * 0.02, 0, 0], [s * 0.19, -0.03, 0.03], 0.034, 0.05, CREAM).cap([s * 0.19, -0.03, 0.03], [s * 0.31, -0.07, 0.05], 0.05, 0.012, CREAM);
    const g = ear.mesh(0.018, (c, x, y, z, n) => n.z < -0.3 && c.set(PINK));
    g.scale(1, 1, 0.55);
    pivot.add(furry(g, 0.03, Math.round(furLayers * 0.4), 70));
    head.add(pivot);
    return pivot;
  });

  // Halsband mit Glöckle
  const collar = new Builder();
  collar.add("gloss", new THREE.TorusGeometry(0.235, 0.034, 10, 36), "#a52a1e");
  collar.add("metal", new THREE.TorusGeometry(0.05, 0.012, 8, 18), "#d6ab4f", 0, 0.29, 0);
  collar.cyl("metal", 0.03, 0.07, 0.1, "#d9a83c", 0, -0.3, 0);
  const collarGroup = collar.build();
  collarGroup.position.set(0, 0.39, -0.715);
  collarGroup.rotation.x = 0.93;
  collarGroup.scale.setScalar(1.14);
  body.add(collarGroup);
  // Unter dem Halsband die Seilschlinge, mit der er angebunden ist
  const { group: loop, end: ropeAnchor } = neckLoop(0.3);
  loop.position.set(0, 0.265, -0.62);
  loop.rotation.x = 0.93;
  body.add(loop);

  // Schwänzle
  const tail = new THREE.Group();
  tail.position.set(0, 0.27, 0.66);
  tail.add(furry(new Blob(0.06).cap([0, 0, 0], [0, 0.24, 0.12], 0.06, 0.085, CREAM).cap([0, 0.24, 0.12], [0, 0.5, 0.03], 0.085, 0.02, TAN).mesh(0.024, shade), 0.08, Math.round(furLayers * 0.7)));
  body.add(tail);

  const thigh = new Blob(0.05).cap([0, 0.02, 0], [0, -0.36, 0.02], 0.15, 0.072, CREAM).mesh(0.032, shade);
  const shin = new Blob(0.03).cap([0, 0, 0], [0, -0.32, 0], 0.062, 0.042, "#ddcdae").ell(0, 0, 0, 0.066, 0.066, 0.066, CREAM)
    .mesh(0.02, (c, x, y) => c.lerp(new THREE.Color(BROWN), smoothstep(-0.12, -0.33, y) * 0.75));
  const hoof = new Builder();
  for (const s of [-1, 1]) hoof.add("gloss", new THREE.CylinderGeometry(0.028, 0.042, 0.11, 10), DARK, s * 0.03, -0.38, -0.012);
  const legs = [[-0.19, -0.44], [0.19, -0.44], [-0.21, 0.44], [0.21, 0.44]].map(([x, z], i) => {
    const hip = new THREE.Group(), knee = new THREE.Group();
    hip.position.set(x, -0.18, z);
    hip.add(furry(thigh, 0.07, Math.round(furLayers * 0.7)));
    knee.position.set(0, -0.37, 0.02);
    knee.add(furry(shin, 0.022, Math.round(furLayers * 0.35), 70), hoof.build());
    hip.add(knee);
    body.add(hip);
    return { hip, knee, front: i < 2, side: x < 0 ? -1 : 1 };
  });

  function animate(g, time) {
    const p = g.runPhase * Math.PI * 2;
    const jumping = g.jump > 0, t = jumping ? 1 - g.jump / JUMP_DURATION : 0;
    let duck = 0;
    if (g.duck > 0) {
      const q = 1 - g.duck / DUCK_DURATION;
      duck = Math.min(1, q / 0.14, (1 - q) / 0.16);
    }
    const run = jumping ? 0 : 1 - duck;
    const bound = Math.max(0, Math.sin(p)) * 0.13 * run;
    root.position.y = g.y + bound;
    body.position.y = lerp(0.98, 0.4, duck);
    body.rotation.x = Math.cos(p) * 0.1 * run + (jumping ? lerp(0.42, -0.36, t) : 0) - duck * 0.06;
    body.rotation.z = -g.lean * 0.9 + Math.sin(p * 0.5) * 0.03 * run;
    body.rotation.y = -g.lean * 0.8;
    const squash = g.flash > 0 ? 0.12 : 0;
    body.scale.set(1 + squash, 1 - squash - duck * 0.08, 1);
    head.rotation.x = -Math.cos(p + 0.6) * 0.1 * run + duck * 0.45 - (jumping ? 0.15 : 0);
    head.rotation.y = -g.lean * 0.6;
    head.position.y = 0.52 - duck * 0.16;
    tail.rotation.x = -0.05 + Math.sin(p * 1.5) * 0.18;
    tail.rotation.z = Math.sin(time * 13) * 0.35;
    ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (Math.sin(p + 1) * 0.28 * run - (jumping ? 0.55 : 0) + duck * 0.2); });

    for (const l of legs) {
      const phase = p + (l.front ? 0 : 2.5) + l.side * 0.32;
      let hip = Math.sin(phase) * 0.86, knee = Math.max(0, Math.cos(phase)) * 1.25 * (l.front ? 1 : -1);
      let splay = 0;
      if (jumping) {
        hip = l.front ? lerp(1.25, 0.5, t) : lerp(-0.95, -0.35, t);
        knee = l.front ? lerp(-1.5, -0.2, t) : lerp(-0.4, -1.0, t);
      }
      if (duck > 0) {
        hip = lerp(hip, l.front ? 1.35 : 0.5, duck);
        knee = lerp(knee, l.front ? 0.05 : 0.7, duck);
        splay = l.side * duck * (l.front ? 0.35 : 1.15);
      }
      l.hip.rotation.set(hip, 0, splay);
      l.knee.rotation.x = l.front && !jumping && duck === 0 ? -Math.abs(knee) : knee;
    }
    root.visible = !(g.invuln > 0 && g.flash <= 0 && Math.sin(time * 38) > 0.45);
  }

  return { root, body, head, ropeAnchor, animate };
}

/**
 * Köpfe der Figuren: Die Karikaturen des Originals werden von vorne auf passend geformte
 * 3D-Köpfe projiziert. Seiten und Rückseite behalten ihre Vertexfarben.
 *
 * Alle Teile eines Kopfs liegen im selben Koordinatensystem (Blick +z, Ursprung nahe der
 * Nasenwurzel), dadurch treffen Hut, Haar und Gesicht dieselbe Bildstelle ohne eigene UVs.
 */
import * as THREE from "three";
import farmerUrl from "../../assets/paint/face_farmer.webp";
import grandmaUrl from "../../assets/paint/face_grandma.webp";
import cyclistUrl from "../../assets/paint/face_cyclist.webp";
import { Blob } from "./sdf.js";
import { Builder, paint } from "./builder.js";
import { bindWorld } from "./bend.js";
import { lerp, smoothstep } from "./noise.js";

/** w, h: Bildausschnitt; x, y: Kopfursprung darin (Bildpunkte); s: Meter je Bildpunkt. */
function portrait(url, { w, h, x, y, s }, options = {}) {
  const map = new THREE.TextureLoader().load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, defines: { STANDARD: "", NO_HATCH: "" }, ...options
  });
  m.onBeforeCompile = (shader) => {
    bindWorld(shader);
    shader.uniforms.faceMap = { value: map };
    shader.uniforms.faceRect = { value: new THREE.Vector4(1 / (w * s), 1 / (h * s), x / w, 1 - y / h) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFacePos; varying float vFacing;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacePos = position; vFacing = normal.z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D faceMap; uniform vec4 faceRect; varying vec3 vFacePos; varying float vFacing;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 faceUv = vFacePos.xy * faceRect.xy + faceRect.zw;
        vec4 drawn = texture2D(faceMap, faceUv);
        vec2 inside = step(vec2(0.0), faceUv) * step(faceUv, vec2(1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, drawn.rgb, drawn.a * inside.x * inside.y * smoothstep(0.02, 0.3, abs(vFacing)));`)
      // Die Zeichnung bringt ihre Schatten schon mit: im Schatten des Dachs etwas aufhellen
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.34;");
  };
  m.customProgramCacheKey = () => "portrait";
  return m;
}

function part(geometry, material) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Bäurle mit Schlapphut; die Pfeife ist ein eigenes Teil. */
export function farmerHead() {
  const group = new THREE.Group(), drawn = portrait(farmerUrl, { w: 191, h: 176, x: 98, y: 100, s: 0.0034 });
  const skin = "#dfa883", h = new Blob(0.05);
  h.ell(0, 0.06, 0, 0.153, 0.205, 0.17, skin).ell(0, -0.1, 0.03, 0.12, 0.125, 0.13, skin);
  h.ell(0.004, -0.02, 0.17, 0.034, 0.042, 0.045, skin, 0, 0.03).cap([0, 0.05, 0.155], [0.004, -0.01, 0.185], 0.017, 0.027, skin, 0.03);
  h.ell(0, -0.185, 0.095, 0.05, 0.035, 0.045, "#b98a66");
  for (const s of [-1, 1]) h.ell(s * 0.163, 0.005, -0.01, 0.022, 0.055, 0.035, "#d99a7a", 0, 0.02).ell(s * 0.075, -0.05, 0.12, 0.045, 0.04, 0.04, skin);
  group.add(part(h.mesh(0.017, (c, x, y, z) => { if (z < -0.02 && y > -0.08) c.set("#5a4030"); }), drawn));

  // Hut: vorne hochgeklappt, an den Seiten weit und tief hängend
  const U = 64, V = 22, pos = [], idx = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const a = (i / U) * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), v = j / V;
    const base = { x: 0.168 * sx, y: 0.225 + 0.02 * cz, z: 0.18 * cz };
    if (v < 0.5) {
      const t = v * 2, r = Math.pow(Math.sin(t * Math.PI / 2), 0.62), dent = Math.sin(a * 3 + 0.6) * 0.008 * t;
      pos.push(base.x * r * 0.97, lerp(0.328, base.y, Math.pow(t, 3)) + dent, base.z * r * 0.97);
    } else {
      const t = (v - 0.5) * 2, side = sx * sx, wave = Math.sin(a * 5 + 0.8) * 0.014 * t;
      const ex = sx * (sx < 0 ? 0.312 : 0.278), ez = cz * (cz > 0 ? 0.275 : 0.25);
      const ey = lerp(cz > 0 ? 0.2 : -0.06, -0.02, side) - Math.max(0, -cz) * side * 0.13;
      pos.push(lerp(base.x, ex, t), lerp(base.y, ey, Math.pow(t, 1.25)) + wave, lerp(base.z, ez, t));
    }
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
    const a = j * (U + 1) + i, b = a + U + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const hat = new THREE.BufferGeometry();
  hat.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  hat.setIndex(idx);
  hat.computeVertexNormals();
  group.add(part(paint(hat, "#6b6248"), drawn));

  // Die Gläser stecken in der Zeichnung, plastisch sind nur Bügel und Pfeife
  const g = new Builder(), black = "#1b1d20";
  for (const s of [-1, 1]) g.beam("gloss", [s * 0.126, 0.036, 0.158], [s * 0.168, 0.03, 0], 0.012, black);
  g.tube("gloss", [[-0.032, -0.096, 0.158], [-0.066, -0.112, 0.2], [-0.102, -0.146, 0.222], [-0.13, -0.158, 0.23]], 0.0085, "#2a1a12", 14);
  const bowl = [[0, -0.043], [0.02, -0.04], [0.031, -0.022], [0.033, 0.005], [0.028, 0.034], [0.022, 0.034], [0.02, 0.02]].map((p) => new THREE.Vector2(...p));
  g.add("gloss", new THREE.LatheGeometry(bowl, 20), "#8a4a25", -0.142, -0.138, 0.232);
  g.cyl("glow", 0.021, 0.021, 0.006, "#ff8a3a", -0.142, -0.113, 0.232);
  group.add(g.build());
  const pipe = new THREE.Object3D();
  pipe.position.set(-0.142, -0.09, 0.232);
  group.add(pipe);
  return { group, pipe };
}

/** Oma: graue Zottelhaare, Drahtbrille, aufgerissener Mund. */
export function grandmaHead() {
  const group = new THREE.Group(), drawn = portrait(grandmaUrl, { w: 210, h: 240, x: 100, y: 135, s: 0.003 });
  const skin = "#dda687", h = new Blob(0.05);
  h.ell(0, 0.04, 0, 0.165, 0.215, 0.17, skin).ell(0, -0.13, 0.03, 0.137, 0.155, 0.135, skin);
  h.ell(-0.012, -0.05, 0.172, 0.04, 0.04, 0.045, skin, 0, 0.03).cap([-0.005, 0.03, 0.155], [-0.012, -0.04, 0.185], 0.018, 0.028, skin, 0.03);
  h.ell(-0.02, -0.262, 0.1, 0.055, 0.032, 0.045, skin);
  for (const s of [-1, 1]) h.ell(s * 0.085, -0.07, 0.115, 0.05, 0.055, 0.045, skin).ell(s * 0.07, 0.085, 0.14, 0.05, 0.02, 0.03, skin);
  group.add(part(h.mesh(0.017), drawn));

  const hair = new Blob(0.04), grey = "#c9c9cb";
  hair.ell(0.02, 0.13, -0.06, 0.215, 0.215, 0.185, grey).ell(0.015, 0.21, 0.05, 0.165, 0.115, 0.115, grey).ell(0.02, -0.02, -0.12, 0.2, 0.17, 0.11, grey);
  for (let i = 0; i < 6; i++) {
    const x = -0.15 + i * 0.062;
    hair.cap([x * 0.75, 0.25, 0.1], [x, 0.135 + (i % 2) * 0.03 - Math.abs(x) * 0.25, 0.155 - Math.abs(x) * 0.35], 0.035, 0.008, grey, 0.02);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = s * (0.185 + i * 0.006) + 0.02, z = 0.05 - i * 0.05;
    hair.cap([x, 0.12, z], [x + s * 0.012, -0.05 - (i % 2) * 0.035, z], 0.04, 0.016, grey, 0.025);
  }
  group.add(part(hair.mesh(0.014, (c, x, y, z) => c.multiplyScalar(0.86 + 0.2 * Math.sin(Math.atan2(x, z) * 34 + y * 12))), drawn));

  const g = new Builder(), wire = "#8b9184";
  for (const s of [-1, 1]) g.beam("gloss", [s * 0.16, 0.045, 0.155], [s * 0.19, 0.035, 0], 0.007, wire);
  group.add(g.build());
  return { group };
}

/** E-Bike-Opa: Helm mit Lüftungsschlitzen, Spiegelbrille und breites Grinsen. */
export function cyclistHead() {
  const image = { w: 220, h: 240, x: 110, y: 165, s: 0.0027 };
  const group = new THREE.Group(), drawn = portrait(cyclistUrl, image), glossy = portrait(cyclistUrl, image, { roughness: 0.25 });
  const skin = "#d99c78", h = new Blob(0.05), hood = "#222226";
  h.ell(0, 0.05, 0, 0.155, 0.2, 0.17, skin).ell(0, -0.055, 0.03, 0.138, 0.112, 0.135, skin);
  h.ell(0.004, 0.002, 0.175, 0.036, 0.034, 0.045, skin, 0, 0.03).ell(0, -0.132, 0.1, 0.055, 0.034, 0.045, skin);
  for (const s of [-1, 1]) h.ell(s * 0.09, -0.025, 0.12, 0.048, 0.042, 0.045, skin);
  group.add(part(h.mesh(0.017), drawn));
  const cowl = new Blob(0.05).ell(0, 0.05, -0.045, 0.18, 0.2, 0.16, hood).ell(0, -0.07, -0.05, 0.15, 0.13, 0.12, hood);
  group.add(part(cowl.mesh(0.02), drawn));

  const shell = new THREE.SphereGeometry(1, 44, 22, 0, Math.PI * 2, 0, Math.PI * 0.5), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rib = 1 + 0.022 * Math.cos(x * 19) * smoothstep(0.1, 0.5, y);
    // Vorne mit kleinem Schirm, hinten tiefer heruntergezogen
    p.setXYZ(i, x * 0.24 * rib, 0.128 + y * 0.31 * rib - (z < 0 ? -z * 0.05 * (1 - y) : 0), z * (z > 0 ? 0.265 : 0.285) * rib);
  }
  shell.computeVertexNormals();
  group.add(part(paint(shell, (x) => (Math.cos(x * 78) > 0.35 ? "#77787a" : "#2b2c2f")), drawn));

  const lens = new THREE.SphereGeometry(0.193, 32, 8, Math.PI / 2 - 1.12, 2.24, 1, 0.62);
  // SphereGeometry beginnt bei -x: so drehen, dass die Scheibe nach +z zeigt
  const q = lens.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, lerp(0.012, 0.136, 1 - Math.floor(i / 33) / 8));
  lens.computeVertexNormals();
  group.add(part(paint(lens, "#3a1838"), glossy));
  const g = new Builder(), rim = (y) => Array.from({ length: 9 }, (_, i) => { const a = -1.12 + i * 0.28; return [Math.sin(a) * 0.187, y, Math.cos(a) * 0.187 + 0.003]; });
  g.tube("gloss", rim(0.134), 0.007, "#17171a", 30);
  for (const s of [-1, 1]) g.beam("matte", [s * 0.165, 0.1, -0.01], [s * 0.05, -0.15, 0.06], 0.012, "#1c1d21");
  group.add(g.build());
  return { group };
}

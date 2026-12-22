/**
 * Köpfe der Figuren: Die Karikaturen des Originals werden von vorne auf passend geformte
 * 3D-Köpfe projiziert. Seiten und Rückseite behalten ihre Vertexfarben.
 *
 * Alle Teile eines Kopfs liegen im selben Koordinatensystem (Blick +z, Ursprung nahe der
 * Nasenwurzel), dadurch treffen Hut, Haar und Gesicht dieselbe Bildstelle ohne eigene UVs.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import farmerUrl from "../../assets/paint/face_farmer.webp";
import grandmaUrl from "../../assets/paint/face_grandma.webp";
import cyclistUrl from "../../assets/paint/face_cyclist.webp";
import farmerGlassUrl from "../../assets/paint/glass_farmer.webp";
import cyclistGlassUrl from "../../assets/paint/glass_cyclist.webp";
import { Blob } from "./sdf.js";
import { Builder, paint } from "./builder.js";
import { bindWorld } from "./bend.js";
import { lerp, smoothstep } from "./noise.js";

/**
 * w, h: Bildausschnitt; x, y: Kopfursprung darin (Bildpunkte); s: Meter je Bildpunkt.
 * hole: Ellipse (Mitte x, y, Halbachsen) im Bild, die ausgespart bleibt, damit das Gesicht nicht auf Hut oder Haar erscheint.
 */
export function portrait(url, { w, h, x, y, s }, { hole = [0, 0, 0.001, 0.001], ...options } = {}) {
  const map = new THREE.TextureLoader().load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, defines: { STANDARD: "", NO_HATCH: "" }, ...options
  });
  m.onBeforeCompile = (shader) => {
    bindWorld(shader);
    shader.uniforms.faceMap = { value: map };
    shader.uniforms.faceHole = { value: new THREE.Vector4(...hole) };
    shader.uniforms.faceRect = { value: new THREE.Vector4(1 / (w * s), 1 / (h * s), x / w, 1 - y / h) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFacePos; varying float vFacing;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacePos = position; vFacing = normal.z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D faceMap; uniform vec4 faceRect, faceHole; varying vec3 vFacePos; varying float vFacing;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 faceUv = vFacePos.xy * faceRect.xy + faceRect.zw;
        vec4 drawn = texture2D(faceMap, faceUv);
        vec2 inside = step(vec2(0.0), faceUv) * step(faceUv, vec2(1.0));
        float seen = drawn.a * inside.x * inside.y * smoothstep(0.94, 1.0, length((vFacePos.xy - faceHole.xy) / faceHole.zw));
        // Seitlich würde die Zeichnung verschmieren: dort ihr weicher Farbton von etwas weiter innen, mit Federstrichen
        vec2 innerUv = clamp((vFacePos.xy * vec2(0.84, 0.97)) * faceRect.xy + faceRect.zw, 0.0, 1.0);
        vec4 soft = texture2D(faceMap, innerUv, 5.0);
        float front = smoothstep(0.12, 0.42, abs(vFacing));
        float line = vFacePos.y * 520.0 + vFacePos.z * 330.0 + sin(vFacePos.z * 60.0) * 0.8, fw = fwidth(line);
        float stroke = smoothstep(0.35, 0.95, sin(line)) * (1.0 - smoothstep(0.8, 2.4, fw));
        vec3 side = mix(diffuseColor.rgb, soft.rgb, 0.45 * smoothstep(0.6, 0.95, soft.a) * step(0.0, vFacePos.z)) * (1.0 - 0.22 * stroke);
        diffuseColor.rgb = mix(side, drawn.rgb, seen * front);`)
      // Dunkle Federstriche leicht eingraben, damit Falten und Strähnen Licht fangen
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec2 ux = dFdx(faceUv), uy = dFdy(faceUv);
        float h0 = dot(drawn.rgb, vec3(0.333));
        vec2 dh = vec2(dot(texture2D(faceMap, faceUv + ux).rgb, vec3(0.333)) - h0, dot(texture2D(faceMap, faceUv + uy).rgb, vec3(0.333)) - h0) * 0.006 * seen * front;
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
        float det = dot(px, r1) * faceDirection;
        normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));`)
      // Die Zeichnung bringt ihre Schatten schon mit: im Schatten des Dachs etwas aufhellen
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.36;");
  };
  m.customProgramCacheKey = () => "portrait";
  m.userData.map = map;
  return m;
}

export function part(geometry, material) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Mehrere einfarbige Flächen als ein Netz; `rows` Ringe mit je `cols` Punkten. */
function loft(rows, cols, point, closed = true) {
  const pos = [], idx = [], w = cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pos.push(...point(closed && i === cols ? 0 : i / cols, j / rows));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * w + i, b = a + w;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const closedCurve = (points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, "centripetal");

/** Brillenscheibe: füllt den Umriss, wölbt sich nach `depth(x, y)` und hat ringsum einen Rand nach hinten. */
function lensPlate(outline, depth, thick) {
  const curve = closedCurve(outline.map(([x, y]) => [x, y, 0])), n = 72, edge = curve.getSpacedPoints(n);
  const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  return loft(12, n, (u, v) => {
    const e = edge[Math.round(u * n)], t = Math.min(1, v * 1.2), x = lerp(cx, e.x, t), y = lerp(cy, e.y, t);
    return [x, y, depth(x, y) - (v > 0.84 ? ((v - 0.834) / 0.166) * thick : 0)];
  });
}

/** Fassung als dünner Draht genau entlang der gezeichneten Linie. */
const wireLoop = (outline, depth, r) => new THREE.TubeGeometry(closedCurve(outline.map(([x, y]) => [x, y, depth(x, y)])), 72, r, 7, true);

/** Bildpunkte der vergrößerten Vorlage in Kopfkoordinaten. */
const traced = (points, ox, oy, s) => points.map(([x, y]) => [(x - ox) * s, (oy - y) * s]);

/** Bäurle mit Schlapphut; die Pfeife ist ein eigenes Teil. */
export function farmerHead() {
  const group = new THREE.Group(), drawn = portrait(farmerUrl, { w: 191, h: 176, x: 98, y: 100, s: 0.0034 });
  const skin = "#d9a07a", beard = "#a9805c", h = new Blob(0.05);
  h.ell(0, 0.07, -0.01, 0.15, 0.2, 0.165, skin).ell(-0.002, -0.09, 0.025, 0.115, 0.125, 0.12, skin);
  // Kinn mit Ziegenbart, Jochbeine, Stirnwulst
  h.ell(0.002, -0.178, 0.098, 0.05, 0.036, 0.042, beard, 0, 0.04);
  h.ell(-0.092, -0.035, 0.112, 0.036, 0.034, 0.034, skin, 0, 0.04).ell(0.092, -0.038, 0.112, 0.036, 0.034, 0.034, skin, 0, 0.04);
  h.cap([-0.1, 0.088, 0.122], [-0.02, 0.088, 0.156], 0.014, 0.016, skin, 0.03).cap([0.115, 0.086, 0.118], [0.03, 0.088, 0.156], 0.014, 0.016, skin, 0.03);
  // Nase: Rücken, Spitze, Flügel, Nasenlöcher
  h.cap([0.004, 0.055, 0.15], [0.006, -0.022, 0.196], 0.012, 0.019, skin, 0.025).ell(0.006, -0.03, 0.198, 0.022, 0.02, 0.022, skin, 0, 0.015);
  for (const s of [-1, 1]) {
    h.ell(0.004 + s * 0.026, -0.038, 0.172, 0.015, 0.014, 0.02, skin, 0, 0.012);
    h.ell(0.004 + s * 0.015, -0.054, 0.188, 0.007, 0.006, 0.01, "#6b3a28", 0, 0.006).carve();
  }
  // Schnurrbart, Lippen, Mundspalt, Lachfalten
  h.cap([-0.05, -0.078, 0.142], [0.002, -0.068, 0.168], 0.012, 0.015, beard, 0.02).cap([0.05, -0.08, 0.142], [0.002, -0.068, 0.168], 0.012, 0.015, beard, 0.02);
  h.cap([-0.04, -0.108, 0.142], [0.035, -0.11, 0.144], 0.013, 0.013, "#b96f5c", 0.018);
  h.cap([-0.078, -0.088, 0.142], [-0.004, -0.097, 0.174], 0.005, 0.005, "#6b3a30", 0.01).carve().cap([0.068, -0.09, 0.144], [-0.004, -0.097, 0.174], 0.005, 0.005, "#6b3a30", 0.01).carve();
  for (const s of [-1, 1]) h.cap([s * 0.046, -0.042, 0.158], [s * 0.088, -0.095, 0.134], 0.006, 0.006, skin, 0.018).carve();
  // Ohren mit Muschel
  for (const s of [-1, 1]) {
    const x = s < 0 ? -0.162 : 0.152;
    h.ell(x, 0.012, 0, 0.02, 0.056, 0.034, "#d08e6c", 0.12, 0.014).ell(x + s * 0.016, 0.016, 0.014, 0.01, 0.034, 0.018, "#a8634a", 0.12, 0.01).carve();
  }
  group.add(part(h.mesh(0.0095, (c, x, y, z) => { if (z < 0.035 && y > -0.03 && Math.abs(x) < 0.147) c.set("#4c3527"); }), drawn));

  const cloth = portrait(farmerUrl, { w: 191, h: 176, x: 98, y: 100, s: 0.0034 }, { hole: [-0.004, 0.015, 0.183, 0.206] });
  // Hut: Der Rand folgt dem gezeichneten Umriss, vorne hochgeklappt, seitlich und hinten hängend
  const edge = closedCurve([
    [-0.015, 0.262, 0.232], [0.123, 0.258, 0.212], [0.23, 0.223, 0.17], [0.272, 0.138, 0.09], [0.247, 0.0, 0.01], [0.258, -0.04, -0.07], [0.198, -0.088, -0.155], [0.11, -0.112, -0.215],
    [0, -0.1, -0.245], [-0.13, -0.115, -0.215], [-0.217, -0.104, -0.15], [-0.291, -0.021, -0.06], [-0.302, 0.034, 0.02], [-0.2, 0.12, 0.105], [-0.205, 0.172, 0.16], [-0.121, 0.222, 0.204]
  ]);
  const N = 96, rim = edge.getSpacedPoints(N), felt = "#655c42";
  const brimPoint = (u, t) => {
    const e = rim[Math.round(u * N)], a = Math.atan2(e.x / 0.29, e.z / 0.25), sx = Math.sin(a), cz = Math.cos(a);
    const x = 0.165 * sx, y = 0.222 + 0.004 * cz, z = 0.18 * cz, bulge = Math.sin(t * Math.PI) * 0.02;
    return [lerp(x, e.x, t) + sx * bulge, lerp(y, e.y, Math.pow(t, 1.35)) + Math.sin(a * 7) * 0.004 * t, lerp(z, e.z, t) + cz * bulge];
  };
  const crown = loft(22, N, (u, v) => {
    const a = u * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), r = Math.pow(Math.sin(Math.min(1, v * 1.04) * Math.PI / 2), 0.5);
    // Kniffe im Stoff: Delle oben, zwei seitliche Falten, Naht über dem Rand
    const fold = Math.sin(a * 4 + 0.9) * 0.009 * Math.sin(v * Math.PI) + Math.sin(a * 9) * 0.003 * v, seam = v > 0.86 && v < 0.92 ? 0.004 : 0;
    const y = lerp(0.342 - 0.014 * Math.exp(-Math.pow(r / 0.45, 2)), 0.216, Math.pow(v, 2.4)) + Math.sin(a * 3 + 0.4) * 0.008 * (1 - v) * r;
    return [(0.163 * r + fold + seam) * sx, y, (0.184 * r + fold + seam) * cz];
  });
  group.add(part(paint(crown, felt), cloth));
  group.add(part(paint(loft(14, N, brimPoint), felt), cloth));
  group.add(part(paint(new THREE.TubeGeometry(edge, 160, 0.0058, 7, true), "#7d7354"), cloth));

  // Sonnenbrille: gezeichnete Gläser als gewölbte Scheiben vor dem Gesicht
  const k = 0.0010625, plane = (x) => 0.19 - 2.2 * x * x;
  const lenses = [
    traced([[188, 252], [240, 243], [292, 254], [307, 280], [299, 317], [270, 343], [235, 345], [203, 322], [188, 285]], 314, 320, k),
    traced([[338, 277], [350, 254], [395, 248], [447, 256], [450, 285], [432, 332], [400, 351], [368, 343], [346, 317]], 314, 320, k)
  ];
  const glass = portrait(farmerGlassUrl, { w: 191, h: 176, x: 98, y: 100, s: 0.0034 }, { roughness: 0.22 });
  for (const o of lenses) {
    group.add(part(paint(lensPlate(o, plane, 0.03), "#17181b"), glass));
    group.add(part(paint(wireLoop(o.map(([x, y]) => [x, y]), (x) => plane(x) + 0.001, 0.0058), "#17181b"), glass));
  }
  const g = new Builder(), black = "#1b1d20";
  g.tube("gloss", [[-0.012, 0.05, 0.19], [0.007, 0.057, 0.197], [0.03, 0.051, 0.19]], 0.0058, black, 10);
  g.beam("gloss", [-0.133, 0.056, 0.151], [-0.166, 0.045, -0.005], 0.009, black);
  g.beam("gloss", [0.143, 0.056, 0.146], [0.156, 0.045, -0.005], 0.009, black);
  g.tube("gloss", [[-0.032, -0.097, 0.16], [-0.066, -0.11, 0.2], [-0.1, -0.146, 0.224], [-0.128, -0.166, 0.232]], 0.0085, "#2a1a12", 18);
  const bowl = [[0, -0.046], [0.016, -0.044], [0.028, -0.034], [0.034, -0.016], [0.035, 0.006], [0.031, 0.03], [0.028, 0.037], [0.022, 0.037], [0.02, 0.018]].map((p) => new THREE.Vector2(...p));
  g.add("gloss", new THREE.LatheGeometry(bowl, 28), "#8a4a25", -0.145, -0.138, 0.234, 0, 0, 0.12);
  g.cyl("glow", 0.021, 0.021, 0.006, "#ff8a3a", -0.148, -0.112, 0.234);
  group.add(g.build());
  const pipe = new THREE.Object3D();
  pipe.position.set(-0.148, -0.09, 0.234);
  group.add(pipe);
  return { group, pipe };
}

/** Oma: graue Zottelhaare, Drahtbrille, aufgerissener Mund. */
export function grandmaHead() {
  const group = new THREE.Group(), drawn = portrait(grandmaUrl, { w: 210, h: 240, x: 100, y: 135, s: 0.003 });
  const skin = "#d79c7a", h = new Blob(0.05);
  h.ell(0, 0.05, -0.01, 0.162, 0.21, 0.165, skin).ell(-0.004, -0.13, 0.022, 0.138, 0.152, 0.13, skin);
  h.ell(-0.018, -0.25, 0.1, 0.05, 0.034, 0.042, skin, 0, 0.04);
  // Zornige Brauen, dazwischen die Stirnfalten
  h.cap([-0.135, 0.098, 0.112], [-0.04, 0.082, 0.16], 0.014, 0.018, skin, 0.025).cap([0.125, 0.092, 0.112], [0.022, 0.08, 0.16], 0.014, 0.018, skin, 0.025);
  for (const x of [-0.03, 0.016]) h.cap([x, 0.075, 0.176], [x * 1.1, 0.12, 0.17], 0.004, 0.003, skin, 0.012).carve();
  // Augenhöhlen mit Augäpfeln und Tränensäcken
  for (const [x, y] of [[-0.09, 0.046], [0.078, 0.036]]) {
    h.ell(x, y, 0.166, 0.044, 0.024, 0.022, skin, 0, 0.02).carve().ell(x, y, 0.134, 0.027, 0.02, 0.022, skin, 0, 0.006);
    h.cap([x - 0.026, y - 0.031, 0.138], [x + 0.026, y - 0.031, 0.144], 0.007, 0.007, skin, 0.015);
  }
  h.cap([-0.008, 0.055, 0.156], [-0.014, -0.022, 0.198], 0.012, 0.021, skin, 0.025).ell(-0.014, -0.032, 0.2, 0.026, 0.023, 0.023, skin, 0, 0.015);
  for (const s of [-1, 1]) {
    h.ell(-0.014 + s * 0.034, -0.046, 0.172, 0.018, 0.016, 0.022, skin, 0, 0.012);
    h.ell(-0.014 + s * 0.018, -0.062, 0.19, 0.009, 0.007, 0.01, "#5b2c20", 0, 0.006).carve();
    h.ell(-0.006 + s * 0.108, -0.06, 0.112, 0.036, 0.044, 0.034, skin, 0, 0.04);
  }
  // Mund: Lippenring, Höhle, Zunge und zwei Zahnreihen
  h.ell(-0.018, -0.152, 0.122, 0.074, 0.064, 0.044, "#b5614c", 0, 0.03);
  for (const [a, b] of [[[-0.064, -0.042, 0.164], [-0.102, -0.165, 0.138]], [[0.036, -0.042, 0.164], [0.074, -0.165, 0.138]]]) h.cap(a, b, 0.006, 0.007, skin, 0.018).carve();
  h.ell(-0.018, -0.15, 0.172, 0.058, 0.047, 0.07, "#34100e", 0, 0.012).carve();
  h.ell(-0.018, -0.168, 0.112, 0.04, 0.018, 0.034, "#a2473c", 0, 0.008);
  const teeth = new Blob(0.004);
  for (let i = 0; i < 7; i++) {
    const t = i / 3 - 1, z = 0.148 - t * t * 0.018;
    teeth.ell(-0.018 + t * 0.042, -0.117 - t * t * 0.007, z, 0.0085, 0.0125, 0.008, "#e2d3a4").ell(-0.018 + t * 0.039, -0.18 + t * t * 0.01, z - 0.004, 0.0078, 0.0105, 0.008, "#d8c794");
  }
  for (const [x, s] of [[-0.172, -1], [0.176, 1]]) h.ell(x, -0.03, -0.005, 0.018, 0.05, 0.032, "#cf8e6e", 0.12, 0.012).ell(x + s * 0.014, -0.026, 0.012, 0.01, 0.03, 0.016, "#a8634a", 0.12, 0.01).carve();
  group.add(part(h.mesh(0.0095), drawn), part(teeth.mesh(0.0042), drawn));

  // Haar: Grundform und darüber einzelne spitz zulaufende Strähnen vom Scheitel aus
  const hair = new Blob(0.04), grey = "#a9a8a6";
  hair.ell(0.02, 0.135, -0.055, 0.205, 0.2, 0.18, grey).ell(0.02, 0.215, 0.04, 0.155, 0.1, 0.105, grey).ell(0.02, 0.01, -0.09, 0.188, 0.16, 0.12, grey);
  const curls = portrait(grandmaUrl, { w: 210, h: 240, x: 100, y: 135, s: 0.003 }, { hole: [0, -0.1, 0.172, 0.17] });
  const locks = [], crownAt = new THREE.Vector3(0.05, 0.342, -0.02), tone = new THREE.Color();
  const rand = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 150; i++) {
    const a = (i * 2.39996) % (Math.PI * 2), sx = Math.sin(a), cz = Math.cos(a), layer = rand(i) * 0.012;
    // Je eine Handvoll Strähnen läuft zu einer gemeinsamen Spitze zusammen
    const tuft = Math.round(a / 0.27), aim = tuft * 0.27 + (rand(tuft + 400) - 0.5) * 0.14, long = rand(tuft + 500) * 0.8 + rand(i + 50) * 0.2;
    // Vorne kurzer Pony, an den Schläfen bis zum Ohrläppchen, hinten bis in den Nacken
    const face = smoothstep(0.55, 0.9, cz), tip = lerp(0.015 - long * 0.135, 0.135 + long * 0.055, face);
    const rx = 0.212 + layer, rz = (cz > 0 ? 0.155 : 0.225) + layer, points = [];
    for (let j = 0; j <= 9; j++) {
      const t = j / 9, out = Math.pow(Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), 0.8), flick = Math.pow(t, 4) * (rand(tuft + 90) * 0.06 - 0.025);
      const swirl = lerp(a, aim, 0.8 * t * t) + Math.sin(t * 5 + tuft) * 0.07 * t, y = lerp(crownAt.y + layer, tip, Math.pow(t, lerp(1.9, 1.7, face)));
      points.push(new THREE.Vector3(
        lerp(crownAt.x, 0.02 + Math.sin(swirl) * (rx - Math.max(0, 0.02 - y) * 0.12), out) + sx * flick, y,
        lerp(crownAt.z, -0.02 + Math.cos(swirl) * rz, out) + cz * flick));
    }
    const curve = new THREE.CatmullRomCurve3(points), frames = curve.computeFrenetFrames(16, false), width = 0.024 + rand(i + 7) * 0.014;
    const lock = loft(16, 6, (u, v) => {
      const p = curve.getPoint(v), j = Math.round(v * 16), q = u * Math.PI * 2;
      // Flache Strähne: breit entlang der Kopfhaut, dünn nach außen
      const radial = new THREE.Vector3(p.x - 0.02, (p.y - 0.12) * 0.8, p.z + 0.03).normalize(), side = radial.clone().cross(frames.tangents[j]).normalize();
      const w = width * Math.min(1, 0.35 + v * 2) * Math.pow(1 - v * 0.95, 0.7);
      p.addScaledVector(side, Math.cos(q) * w).addScaledVector(radial, Math.sin(q) * w * 0.38);
      return [p.x, p.y, p.z];
    });
    tone.set(grey).multiplyScalar(0.78 + rand(i + 33) * 0.5);
    locks.push(paint(lock, `#${tone.getHexString()}`));
  }
  group.add(part(hair.mesh(0.014, (c) => c.multiplyScalar(0.6)), curls), part(mergeGeometries(locks), curls));

  const k = 0.0009375, plane = (x) => 0.196 - 1.7 * x * x, g = new Builder(), wire = "#6f756b";
  const metal = portrait(grandmaUrl, { w: 210, h: 240, x: 100, y: 135, s: 0.003 }, { hole: [0, 0, 9, 9], roughness: 0.3 });
  for (const o of [
    [[806, 350], [830, 340], [880, 338], [925, 350], [943, 375], [938, 405], [915, 435], [880, 448], [840, 443], [815, 415]],
    [[989, 380], [1000, 360], [1040, 353], [1090, 352], [1130, 365], [1133, 385], [1120, 425], [1095, 458], [1060, 465], [1020, 450], [995, 415]]
  ]) group.add(part(paint(wireLoop(traced(o, 976, 432, k), plane, 0.0031), wire), metal));
  g.tube("gloss", [[-0.033, 0.05, 0.195], [-0.01, 0.058, 0.2], [0.014, 0.05, 0.196]], 0.0036, wire, 10);
  g.beam("gloss", [-0.16, 0.075, 0.152], [-0.18, 0.05, 0], 0.006, wire);
  g.beam("gloss", [0.146, 0.056, 0.16], [0.185, 0.04, 0], 0.006, wire);
  group.add(g.build());
  return { group };
}

let cyclistModel = null;

/** Mehrere E-Bike-Opas teilen sich Netz und Material, damit beim Fahren keiner neu modelliert werden muss. */
export function cyclistHead() {
  cyclistModel ??= buildCyclistHead();
  return { group: cyclistModel.clone() };
}

/** E-Bike-Opa: Helm mit Lüftungsschlitzen, Spiegelbrille und breites Grinsen. */
function buildCyclistHead() {
  const image = { w: 220, h: 240, x: 110, y: 165, s: 0.0027 };
  const group = new THREE.Group(), drawn = portrait(cyclistUrl, image), glossy = portrait(cyclistGlassUrl, image, { roughness: 0.18 });
  const skin = "#d09069", h = new Blob(0.05), hood = "#222226";
  h.ell(0, 0.05, -0.01, 0.152, 0.2, 0.165, skin).ell(0, -0.05, 0.022, 0.136, 0.115, 0.13, skin);
  h.ell(0, -0.138, 0.104, 0.048, 0.03, 0.04, skin, 0, 0.035);
  h.cap([0, 0.06, 0.158], [0, 0.012, 0.194], 0.014, 0.022, skin, 0.025).ell(0, 0.003, 0.192, 0.029, 0.026, 0.026, skin, 0, 0.022);
  for (const s of [-1, 1]) {
    h.ell(s * 0.034, -0.01, 0.17, 0.019, 0.017, 0.022, skin, 0, 0.02).ell(s * 0.018, -0.026, 0.192, 0.009, 0.006, 0.01, "#5b2c20", 0, 0.006).carve();
    // Dicke Grinsebacken mit tiefer Falte bis zum Mundwinkel
    h.ell(s * 0.1, -0.022, 0.116, 0.038, 0.034, 0.038, skin, 0, 0.03);
    h.cap([s * 0.05, -0.014, 0.164], [s * 0.094, -0.066, 0.142], 0.006, 0.007, skin, 0.016).carve();
  }
  h.cap([-0.055, -0.052, 0.142], [0.055, -0.052, 0.142], 0.013, 0.013, skin, 0.02).cap([-0.045, -0.112, 0.134], [0.045, -0.112, 0.134], 0.012, 0.012, "#b9705a", 0.02);
  for (const s of [-1, 1]) h.cap([s * 0.07, -0.066, 0.152], [0, -0.084, 0.176], 0.008, 0.016, "#3a1512", 0.008).carve();
  const teeth = new Blob(0.003);
  for (let i = 0; i < 9; i++) { const t = i / 4 - 1; teeth.ell(t * 0.056, -0.082 + t * t * 0.013, 0.151 - t * t * 0.018, 0.0085, 0.0145 - t * t * 0.006, 0.008, "#efe6cb"); }
  group.add(part(h.mesh(0.0095), drawn), part(teeth.mesh(0.0042), drawn));
  const cowl = new Blob(0.05).ell(0, 0.05, -0.045, 0.176, 0.2, 0.16, hood).ell(0, -0.07, -0.05, 0.15, 0.13, 0.12, hood);
  for (const s of [-1, 1]) cowl.cap([s * 0.152, 0.1, 0.06], [s * 0.1, -0.12, 0.05], 0.014, 0.014, hood, 0.03);
  group.add(part(cowl.mesh(0.016), drawn));

  // Helm: Schale mit echten Öffnungen an den gezeichneten Stellen, oben und hinten längs weitergeführt
  const shell = "#55565a", dark = "#0f1012", m = new Blob(0.03);
  m.ell(0, 0.2, -0.015, 0.236, 0.235, 0.275, shell);
  m.cap([0, 0.41, 0.09], [0, 0.44, -0.08], 0.017, 0.02, shell, 0.03);
  for (const s of [-1, 1]) {
    m.cap([s * 0.05, 0.4, 0.12], [s * 0.06, 0.41, -0.12], 0.02, 0.02, shell, 0.03).cap([s * 0.14, 0.35, 0.1], [s * 0.15, 0.35, -0.14], 0.02, 0.02, shell, 0.03);
    m.cap([s * 0.224, 0.262, 0.08], [s * 0.22, 0.25, -0.16], 0.017, 0.015, shell, 0.03);
    m.cap([s * 0.07, 0.36, 0.25], [s * 0.095, 0.375, 0.09], 0.024, 0.03, dark, 0.012).carve();
    m.cap([s * 0.17, 0.3, 0.2], [s * 0.2, 0.32, 0.02], 0.018, 0.022, dark, 0.012).carve();
    m.cap([s * 0.165, 0.215, 0.215], [s * 0.225, 0.205, 0.09], 0.017, 0.022, dark, 0.012).carve();
    m.cap([s * 0.1, 0.41, -0.03], [s * 0.11, 0.37, -0.2], 0.024, 0.022, dark, 0.012).carve();
    m.cap([s * 0.245, 0.305, -0.03], [s * 0.21, 0.29, -0.19], 0.022, 0.02, dark, 0.012).carve();
    m.cap([s * 0.25, 0.2, -0.02], [s * 0.2, 0.19, -0.2], 0.022, 0.02, dark, 0.012).carve();
    m.cap([s * 0.028, 0.43, 0.09], [s * 0.03, 0.43, -0.1], 0.013, 0.013, dark, 0.012).carve();
    m.cap([0, 0.252, 0.268], [s * 0.13, 0.25, 0.215], 0.021, 0.016, dark, 0.012).carve();
    m.cap([s * 0.04, 0.3, -0.29], [s * 0.05, 0.2, -0.3], 0.024, 0.02, dark, 0.012).carve();
  }
  // Unterkante: vorne über der Brille, seitlich und hinten tiefer
  m.push((x, y, z) => (y - (0.17 - 0.7 * x * x - Math.max(0, -z) * 0.22)) * 0.9, dark, [0, 0.2, 0], [0, 0.2, 0], 0.014).carve();
  m.ell(0, 0.12, -0.02, 0.19, 0.24, 0.225, dark, 0, 0.012).carve();
  group.add(part(m.mesh(0.0105), drawn));

  const k = 0.00084375, plane = (x) => 0.212 - 2.5 * x * x;
  const visor = traced([[1468, 382], [1560, 367], [1664, 371], [1770, 367], [1860, 382], [1860, 430], [1842, 490], [1790, 514], [1732, 510], [1697, 470], [1664, 427], [1630, 470], [1600, 510], [1540, 514], [1488, 490], [1470, 430]], 1664, 528, k);
  group.add(part(paint(lensPlate(visor, plane, 0.028), "#17171a"), glossy));
  group.add(part(paint(wireLoop(visor, plane, 0.0058), "#17171a"), glossy));
  const g = new Builder();
  for (const s of [-1, 1]) {
    g.beam("gloss", [s * 0.163, 0.105, 0.145], [s * 0.18, 0.1, -0.02], 0.013, "#17171a");
    g.tube("matte", [[s * 0.185, 0.12, 0.02], [s * 0.158, -0.03, 0.045], [s * 0.1, -0.15, 0.06], [0, -0.176, 0.07]], 0.006, "#1c1d21", 18);
  }
  group.add(g.build());
  return group;
}

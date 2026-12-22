/** Gemalter Himmel, Alb-Panorama, Tageszeit und Licht. */
import * as THREE from "three";
import skyUrl from "../../assets/paint/sky.webp";
import { loadImage } from "./painted.js";
import { MIST_COLOR } from "./mist.js";
import { clamp, lerp, smoothstep } from "./noise.js";
import { STOPS } from "./land.js";
import { TURN } from "../config.js";

/** Lichtstimmungen entlang einer Runde (p = Anteil der Runde): Morgen in Schtuegert, Abend am Bodensee. */
const MOODS = [
  { p: 0.0, sun: "#ffe6bf", power: 2.5, dir: [-0.75, 0.62, 0.5], sky: "#fff3e4", tint: "#fff0de", ground: "#8d8565", hemi: 2.3, fog: "#efe0c0" },
  { p: 0.2, sun: "#fff6e4", power: 2.9, dir: [-0.45, 0.95, 0.45], sky: "#f2f6fa", tint: "#f6fbff", ground: "#8f8c6a", hemi: 2.4, fog: "#e9e2cb" },
  { p: 0.45, sun: "#ffefcf", power: 2.8, dir: [0.4, 0.8, 0.5], sky: "#fbf3e6", tint: "#fff8ea", ground: "#928862", hemi: 2.35, fog: "#ecdfc0" },
  { p: 0.64, sun: "#ffcf8c", power: 2.7, dir: [0.75, 0.42, 0.25], sky: "#ffeed8", tint: "#ffe4c0", ground: "#97825f", hemi: 2.35, fog: "#edd3a6" },
  { p: 0.82, sun: "#ffa765", power: 2.5, dir: [0.8, 0.27, -0.12], sky: "#fbdfd2", tint: "#fccfa8", ground: "#8d745f", hemi: 2.35, fog: "#dcae84" },
  { p: 0.92, sun: "#f3b796", power: 2, dir: [-0.3, 0.4, 0.4], sky: "#e6dce6", tint: "#e6d2dc", ground: "#857a76", hemi: 2.45, fog: "#ceb4a4" },
  { p: 1.0, sun: "#ffe6bf", power: 2.5, dir: [-0.75, 0.62, 0.5], sky: "#fff3e4", tint: "#fff0de", ground: "#8d8565", hemi: 2.3, fog: "#efe0c0" }
].map((m) => ({ ...m, ...Object.fromEntries(["sun", "sky", "tint", "ground", "fog"].map((k) => [k, new THREE.Color(m[k])])), dir: new THREE.Vector3(...m.dir).normalize() }));

function loadTexture(url) {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** So viel vom Himmel zeigt ein Bild. Daneben folgt es gespiegelt, nach dieser Drehung steht die Sonne also wieder vorne. */
const SKY_SPAN = 1.95;
const RADIUS = 620;
/** Blickrichtungen des Bodensees in Radiant, 0 ist die Fahrtrichtung vor der Kurve. */
const LAKE = { from: -1.6, to: 1.15, edges: [-1.55, -1.35, 0.84, 1.06] };

/**
 * Ferne auf einem Zylinderstück. Die Bilder sind schon in Bildtiefe gemalt und werden nicht gebogen.
 * span: Winkel, den ein Bild einnimmt. veil: Dunst am Fuß und oben. Der Dunst schluckt auch bei Nebel zuerst die Füße.
 */
function backdrop(name, { from, to, start = from, span, bottom, top, order, veil = [0, 0], cut = 0, wrap = THREE.ClampToEdgeWrapping, extra = "" }) {
  const map = loadImage(name);
  map.wrapS = wrap;
  const g = new THREE.CylinderGeometry(RADIUS, RADIUS, top - bottom, 72, 1, true, Math.PI - to, to - from);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: {
      map: { value: map }, tint: { value: new THREE.Color() }, fogColor: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
      opacity: { value: 1 }, mist: { value: 0 }, lake: { value: 0 }, time: { value: 0 }
    },
    vertexShader: `
      varying float vAz; varying float vUp;
      void main() { vAz = ${to.toFixed(4)} - uv.x * ${(to - from).toFixed(4)}; vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 tint, fogColor, sunColor; uniform float opacity, mist, lake, time; varying float vAz; varying float vUp;
      void main() {
        vec2 at = vec2((vAz - ${start.toFixed(4)}) / ${span.toFixed(4)}, vUp);
        vec4 t = texture2D(map, at);
        vec3 c = t.rgb * tint;
        float a = t.a * opacity;
        ${extra}
        c = mix(c, fogColor, max(mix(${veil[0].toFixed(3)}, ${veil[1].toFixed(3)}, smoothstep(0.0, 1.0, vUp)), mist * mix(1.0, 0.82, vUp)));
        ${cut ? `a *= 1.0 - lake * smoothstep(${LAKE.edges[0]}, ${LAKE.edges[1]}, vAz) * (1.0 - smoothstep(${LAKE.edges[2]}, ${LAKE.edges[3]}, vAz));` : ""}
        gl_FragColor = vec4(c, a);
      }`
  }));
  m.position.y = (bottom + top) / 2;
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
}

export class Sky {
  constructor(scene, shadowSize) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    const map = loadTexture(skyUrl);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(800, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
        uniforms: { map: { value: map }, tint: { value: new THREE.Color() }, fogColor: { value: new THREE.Color() }, heading: { value: 0 }, mist: { value: 0 } },
        vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `
          uniform sampler2D map; uniform vec3 tint; uniform vec3 fogColor; uniform float heading, mist; varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float az = atan(d.x, -d.z) + heading, el = asin(clamp(d.y, -1.0, 1.0)), v = clamp((el + 0.03) / 1.02, 0.004, 0.996);
            vec3 c = texture2D(map, vec2(0.5 + az / ${SKY_SPAN}, v)).rgb * tint;
            c = mix(fogColor, c, (smoothstep(-0.03, 0.10, el) * 0.88 + 0.12) * (1.0 - mist * mix(0.97, 0.5, smoothstep(0.1, 0.8, el))));
            gl_FragColor = vec4(c, 1.0);
          }`
      })
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    // Albtrauf ringsum: Ein Bild nimmt genau den Winkel der großen Kurve ein, danach steht alles wieder wie zuvor
    this.hills = backdrop("hillsFar", { from: -Math.PI, to: Math.PI, start: -TURN.angle / 2, span: TURN.angle, bottom: -30, top: 74, order: -9, veil: [0.96, 0.12], cut: 1, wrap: THREE.RepeatWrapping });
    const lake = { from: LAKE.from, to: LAKE.to, span: LAKE.to - LAKE.from };
    this.lake = [
      backdrop("lakeAlps", { ...lake, bottom: 13, top: 116, order: -8, veil: [0.42, 0.1] }),
      backdrop("lakeWater", { ...lake, from: LAKE.edges[0], to: LAKE.edges[3], start: 0, span: 1.37, bottom: -34, top: 13.5, order: -7, veil: [0, 0.35], wrap: THREE.MirroredRepeatWrapping, extra: `
        // Glitzerbahn unter der tief stehenden Sonne
        float path = exp(-vAz * vAz * 90.0), wave = sin(vUp * 160.0 + sin(vAz * 220.0 + time * 0.8) * 2.0) * sin(vAz * 310.0 - time * 0.6 + vUp * 70.0);
        c = mix(c, sunColor * 1.25, path * (0.35 + 0.6 * smoothstep(0.1, 0.8, wave)));
        a *= smoothstep(${LAKE.edges[0]}, ${LAKE.edges[1]}, vAz) * (1.0 - smoothstep(${LAKE.edges[2]}, ${LAKE.edges[3]}, vAz));` }),
      backdrop("lakeShore", { ...lake, bottom: -17, top: 37, order: -6, veil: [0.2, 0.1] })
    ];
    this.group.add(this.dome, this.hills, ...this.lake);

    this.sun = new THREE.DirectionalLight("#fff", 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(shadowSize);
    const cam = this.sun.shadow.camera;
    cam.left = -34; cam.right = 34; cam.top = 46; cam.bottom = -30; cam.near = 1; cam.far = 190;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.hemi = new THREE.HemisphereLight("#fff", "#887", 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2("#eadfc4", 0.0062);
    this.mood = { sun: new THREE.Color(), sky: new THREE.Color(), tint: new THREE.Color(), ground: new THREE.Color(), fog: new THREE.Color(), dir: new THREE.Vector3() };
  }

  /**
   * p: Anteil der Runde 0..1, inside: wie tief die Kamera im Tunnel steckt (0..1), heading: Blickrichtung aus den Kurven,
   * turn: Anteil der großen Kurve, der schon hinter uns liegt, turns: große Kurven früherer Runden, amount: 0 ohne Drehung, mist: Nebel 0..1, at: Stelle in der Runde, time: Uhr
   */
  update({ p, inside, heading, turn, turns, amount, mist, at, time }) {
    let i = 0;
    while (i < MOODS.length - 2 && p > MOODS[i + 1].p) i++;
    const a = MOODS[i], b = MOODS[i + 1], t = clamp((p - a.p) / (b.p - a.p)), m = this.mood;
    for (const k of ["sun", "sky", "tint", "ground", "fog"]) m[k].copy(a[k]).lerp(b[k], t);
    m.dir.copy(a.dir).lerp(b.dir, t).normalize();
    this.sun.color.copy(m.sun);
    this.sun.intensity = a.power + (b.power - a.power) * t;
    this.sun.target.position.set(0, 0, -20);
    this.sun.position.copy(this.sun.target.position).addScaledVector(m.dir, 95);
    this.hemi.color.copy(m.sky);
    this.hemi.groundColor.copy(m.ground);
    this.hemi.intensity = (a.hemi + (b.hemi - a.hemi) * t) * (1 - inside * 0.4);
    this.scene.fog.color.copy(m.fog).lerp(MIST_COLOR, mist);
    const fog = this.scene.fog.color, turned = heading + turn * TURN.angle * amount, dome = this.dome.material.uniforms;
    dome.tint.value.copy(m.tint);
    dome.fogColor.value.copy(fog);
    dome.heading.value = heading + ((turns % 2) + turn * amount) * SKY_SPAN;
    // Der Himmel verschwindet eher als das Land, sonst stünden helle Umrisse vor dunklem Grund
    dome.mist.value = 1 - (1 - mist) ** 3;
    // Der Blick auf den See öffnet sich vor Meckebeure. Mit ruhiger Kamera dreht der Zug kaum, dann verschwindet er im Dunst
    const shut = smoothstep(TURN.from, TURN.to, at) * (1 - amount);
    const lake = smoothstep(STOPS[4] - 250, STOPS[4] - 80, at) * (1 - shut) * (1 - smoothstep(TURN.to, TURN.to + 90, at));
    for (const m2 of [this.hills, ...this.lake]) {
      const u = m2.material.uniforms;
      u.tint.value.copy(m.tint);
      u.fogColor.value.copy(fog);
      u.sunColor.value.copy(m.sun);
      u.mist.value = mist;
      u.lake.value = lake;
      u.time.value = time;
      m2.rotation.y = turned;
      if (m2 !== this.hills) {
        u.opacity.value = lake;
        m2.visible = lake > 0.01;
      }
    }
  }
}

/** Gemalter Himmel, Alb-Panorama, Tageszeit und Licht. */
import * as THREE from "three";
import skyUrl from "../../assets/paint/sky.webp";
import farUrl from "../../assets/paint/hills_far.webp";
import midUrl from "../../assets/paint/hills_mid.webp";
import { clamp } from "./noise.js";

/** Lichtstimmungen entlang einer Runde (p = Anteil der Strecke Schtuegert–Durlesbach). */
const MOODS = [
  { p: 0.0, sun: "#ffe6bf", power: 2.5, dir: [-0.75, 0.62, 0.5], sky: "#fff3e4", tint: "#fff0de", ground: "#8d8565", hemi: 2.3, fog: "#efe0c0" },
  { p: 0.3, sun: "#fff6e4", power: 2.9, dir: [-0.45, 0.95, 0.45], sky: "#f2f6fa", tint: "#f6fbff", ground: "#8f8c6a", hemi: 2.4, fog: "#e9e2cb" },
  { p: 0.62, sun: "#ffefcf", power: 2.8, dir: [0.4, 0.8, 0.5], sky: "#fbf3e6", tint: "#fff8ea", ground: "#928862", hemi: 2.35, fog: "#ecdfc0" },
  { p: 0.84, sun: "#ffcf8c", power: 2.7, dir: [0.75, 0.42, 0.25], sky: "#ffeed8", tint: "#ffe4c0", ground: "#97825f", hemi: 2.35, fog: "#edd3a6" },
  { p: 1.0, sun: "#ffa765", power: 2.5, dir: [0.8, 0.27, -0.12], sky: "#fbdfd2", tint: "#fccfa8", ground: "#8d745f", hemi: 2.35, fog: "#e8bd92" }
].map((m) => ({ ...m, ...Object.fromEntries(["sun", "sky", "tint", "ground", "fog"].map((k) => [k, new THREE.Color(m[k])])), dir: new THREE.Vector3(...m.dir).normalize() }));

function loadTexture(url) {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Hintergrundflächen sind schon in Bildtiefe gemalt und werden nicht gebogen. */
function flat(material) {
  material.onBeforeCompile = () => {};
  material.customProgramCacheKey = () => "flat";
  return material;
}

function panorama(url, radius, bottom, height, span, order) {
  const map = loadTexture(url);
  map.repeat.x = (Math.PI * 2) / span;
  map.offset.x = 0.5 - (map.repeat.x / 2) % 2;
  const g = new THREE.CylinderGeometry(radius, radius, height, 64, 1, true);
  const m = new THREE.Mesh(g, flat(new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false })));
  // Nahtstelle des Zylinders liegt hinter der Kamera
  m.rotation.y = 0;
  m.position.y = bottom + height / 2;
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
        uniforms: { map: { value: map }, tint: { value: new THREE.Color() }, fogColor: { value: new THREE.Color() } },
        vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `
          uniform sampler2D map; uniform vec3 tint; uniform vec3 fogColor; varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float az = atan(d.x, -d.z) / 1.95, el = asin(clamp(d.y, -1.0, 1.0));
            vec3 c = texture2D(map, vec2(0.5 + az, clamp((el + 0.03) / 1.02, 0.004, 0.996))).rgb * tint;
            c = mix(fogColor, c, smoothstep(-0.03, 0.10, el) * 0.88 + 0.12);
            gl_FragColor = vec4(c, 1.0);
          }`
      })
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.far = panorama(farUrl, 640, -34, 100, 1.55, -9);
    this.mid = panorama(midUrl, 560, -52, 82, 1.35, -8);
    this.group.add(this.dome, this.far, this.mid);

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

  /** p: Tageszeit 0..1, inside: wie tief die Kamera im Tunnel steckt (0..1), heading: Blick in die Kurve. */
  update(p, inside, heading) {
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
    this.scene.fog.color.copy(m.fog);
    this.dome.material.uniforms.tint.value.copy(m.tint);
    this.dome.material.uniforms.fogColor.value.copy(m.fog);
    this.far.material.color.copy(m.tint).lerp(m.fog, 0.25);
    this.mid.material.color.copy(m.tint);
    this.dome.rotation.y = heading * 0.6;
    this.far.rotation.y = heading * 0.75;
    this.mid.rotation.y = heading * 0.9;
  }
}

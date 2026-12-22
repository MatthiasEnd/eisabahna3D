/**
 * Nebel vor Ulm: zieht über den Wiesen auf, verschluckt die Alb und lichtet sich kurz vor dem Bahnhof.
 * Die Bänke liegen fest auf der Strecke und kommen näher wie alles andere auch. Nahe am Böckle löst sich
 * der Nebel auf, damit Hindernisse rechtzeitig zu sehen sind.
 */
import * as THREE from "three";
import { uBend } from "./bend.js";
import { hash2, smoothstep, lerp } from "./noise.js";
import { STOPS } from "./land.js";
import { lapPosition } from "../config.js";

const GAP = 16, COUNT = 12;
const STOP = STOPS[1];
export const MIST_COLOR = new THREE.Color("#dee0d3");

/** Dichte 0..1 an der Stelle s der Strecke. */
export function mistAt(s) {
  const rest = STOP - lapPosition(s);
  return smoothstep(360, 265, rest) * (1 - smoothstep(118, 52, rest));
}

/** Nahtlos wiederholbare Nebelschwade: oben ausgefranst, unten weich auslaufend. */
function bankTexture() {
  const w = 256, h = 64, data = new Uint8Array(w * h * 4), waves = [[1, 0.6, 0.3], [2, 1.9, 0.26], [3, 4.1, 0.2], [5, 0.4, 0.14], [8, 2.7, 0.1]];
  for (let x = 0; x < w; x++) {
    const a = (x / w) * Math.PI * 2, crest = waves.reduce((sum, [k, phase, amp]) => sum + amp * Math.sin(k * a + phase), 0);
    for (let y = 0; y < h; y++) {
      const v = 1 - y / h, swirl = 0.5 + 0.5 * Math.sin(3 * a + v * 7 + 1.4 * Math.sin(2 * a + v * 4)) * Math.sin(5 * a - v * 5), top = 0.3 - crest * 0.2;
      const alpha = smoothstep(top - 0.22, top + 0.42, v) * (1 - smoothstep(0.85, 1, v) * 0.6) * (0.72 + 0.28 * swirl), i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  const t = new THREE.DataTexture(data, w, h);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class Mist {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aBank", this.a);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: bankTexture() }, color: { value: MIST_COLOR.clone() }, uBend },
      vertexShader: `
        attribute vec4 aBank; uniform vec2 uBend; varying vec2 vUv; varying float vAlpha;
        void main() {
          vec3 p = vec3(position.x * 260.0, (position.y + 0.5) * aBank.y - 1.2, aBank.x);
          float d = max(0.0, -p.z); p.xy += uBend * d * d;
          vUv = vec2(uv.x * 3.0 + aBank.z, uv.y); vAlpha = aBank.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: "uniform sampler2D map; uniform vec3 color; varying vec2 vUv; varying float vAlpha; void main() { gl_FragColor = vec4(color, texture2D(map, vUv).a * vAlpha); }"
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }

  update(distance, time) {
    const level = (this.level = mistAt(distance));
    this.mesh.visible = level > 0.01;
    if (!this.mesh.visible) return;
    const lap = distance - lapPosition(distance), last = lap + STOP - 26, first = Math.ceil((distance + 26) / GAP);
    let n = 0;
    for (let k = first + COUNT - 1; k >= first; k--) {
      const s = k * GAP, d = s - distance;
      if (s > last) continue;
      const drift = hash2(k, 3) + time * lerp(0.002, 0.007, hash2(k, 4)) * (k % 2 ? 1 : -1);
      this.a.setXYZW(n++, -d, lerp(4, 11 + 5 * hash2(k, 2), level), drift, level * smoothstep(26, 56, d) * lerp(0.3, 0.46, hash2(k, 1)));
    }
    this.mesh.geometry.instanceCount = n;
    this.a.needsUpdate = true;
  }
}

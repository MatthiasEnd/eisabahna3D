/** Dampf, Staub, Federn und Sterne: ein einziger Zeichenaufruf mit den gestochenen Rauch-Sprites des Originals. */
import * as THREE from "three";
import smokeUrl from "../../assets/paint/smoke.webp";
import smoke2Url from "../../assets/paint/smoke_2.webp";
import { uBend } from "./bend.js";

const MAX = 360;
const KIND = { smoke: 0, wisp: 1, dust: 2, star: 3, feather: 4, crumb: 5 };

function atlas() {
  const S = 256, c = document.createElement("canvas");
  c.width = S * 3;
  c.height = S * 2;
  const g = c.getContext("2d");
  const cell = (k, fn) => {
    g.save();
    g.translate((k % 3) * S + S / 2, Math.floor(k / 3) * S + S / 2);
    fn();
    g.restore();
  };
  cell(KIND.dust, () => {
    // Weiche Staubwolke mit Tuschekringeln
    for (const [x, y, r] of [[-38, 14, 46], [34, 18, 50], [0, -22, 54], [0, 22, 48]]) {
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(90,70,50,0.75)";
    g.lineWidth = 5;
    for (const [x, y, r, a] of [[-38, 14, 46, 2.2], [34, 18, 50, -0.6], [0, -22, 54, 3.8]]) {
      g.beginPath();
      g.arc(x, y, r, a, a + 1.9);
      g.stroke();
    }
  });
  cell(KIND.star, () => {
    g.fillStyle = "#fff";
    g.strokeStyle = "#2a1c12";
    g.lineWidth = 9;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? 34 : 108;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  });
  cell(KIND.feather, () => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(-104, 0);
    g.quadraticCurveTo(0, -58, 104, 0);
    g.quadraticCurveTo(0, 46, -104, 0);
    g.fill();
    g.strokeStyle = "#777";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-118, 0);
    g.lineTo(100, 0);
    g.stroke();
  });
  cell(KIND.crumb, () => {
    g.fillStyle = "#fff";
    g.strokeStyle = "#3a2516";
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(-60, -30);
    g.lineTo(20, -70);
    g.lineTo(70, 10);
    g.lineTo(0, 66);
    g.closePath();
    g.fill();
    g.stroke();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  for (const [k, url] of [[KIND.smoke, smokeUrl], [KIND.wisp, smoke2Url]]) {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(236 / img.width, 236 / img.height);
      cell(k, () => g.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s));
      t.needsUpdate = true;
    };
    img.src = url;
  }
  return t;
}

export class Particles {
  constructor(scene) {
    this.list = [];
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aPos", this.a);
    g.setAttribute("aColor", this.b);
    g.setAttribute("aSpin", this.c);
    this.geometry = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: atlas() }, uBend, light: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: `
        attribute vec4 aPos; attribute vec4 aColor; attribute vec2 aSpin;
        uniform vec2 uBend; varying vec4 vColor; varying vec2 vUv;
        void main() {
          vec3 p = aPos.xyz; float d = max(0.0, -p.z); p.xy += uBend * d * d;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float s = sin(aSpin.x), c = cos(aSpin.x);
          mv.xy += mat2(c, s, -s, c) * position.xy * aPos.w;
          gl_Position = projectionMatrix * mv;
          vColor = aColor;
          vUv = (vec2(mod(aSpin.y, 3.0), 1.0 - floor(aSpin.y / 3.0)) + uv) / vec2(3.0, 2.0);
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 light; varying vec4 vColor; varying vec2 vUv;
        void main() {
          vec4 t = texture2D(map, vUv);
          if (t.a * vColor.a < 0.01) discard;
          gl_FragColor = vec4(t.rgb * vColor.rgb * light, t.a * vColor.a);
        }`
    });
    this.light = mat.uniforms.light.value;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.color = new THREE.Color();
  }

  /** drift: Anteil, mit dem das Teilchen mit der Landschaft nach hinten zieht. */
  spawn(kind, x, y, z, o = {}) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({
      kind: KIND[kind], x, y, z, vx: 0, vy: 0, vz: 0, size: 0.5, grow: 0, gravity: 0, life: 0.6, age: 0,
      rot: Math.random() * 6.3, spin: 0, alpha: 1, drift: 1, color: "#fff", ...o
    });
  }

  burst(kind, n, x, y, z, speed, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.4 + Math.random() * 0.6);
      this.spawn(kind, x, y, z, {
        vx: Math.cos(a) * v, vy: Math.random() * v, vz: Math.sin(a) * v * 0.6, spin: (Math.random() - 0.5) * 12, ...o,
        size: (o.size || 0.3) * (0.7 + Math.random() * 0.6)
      });
    }
  }

  clear() {
    this.list.length = 0;
  }

  update(dt, speed) {
    let n = 0;
    this.list = this.list.filter((p) => (p.age += dt) < p.life && p.z < 9);
    // Von hinten nach vorne zeichnen
    this.list.sort((a, b) => a.z - b.z);
    for (const p of this.list) {
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + speed * p.drift) * dt;
      p.rot += p.spin * dt;
      p.size += p.grow * dt;
      const t = p.age / p.life, fade = Math.min(1, t * 8) * (1 - t * t);
      this.a.setXYZW(n, p.x, p.y, p.z, p.size);
      this.color.set(p.color);
      this.b.setXYZW(n, this.color.r, this.color.g, this.color.b, p.alpha * fade);
      this.c.setXY(n, p.rot, p.kind);
      n++;
    }
    this.geometry.instanceCount = n;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

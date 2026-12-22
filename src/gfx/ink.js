/** Letzter Bildschritt: Tuschekonturen aus dem Tiefenbild, Papierkorn und warme Kolorierung. */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

export class InkPass {
  constructor(samples) {
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.material = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.target.texture }, tDepth: { value: this.target.depthTexture },
        size: { value: new THREE.Vector2() }, px: { value: 1 }, near: { value: 0.1 }, far: { value: 1000 },
        time: { value: 0 }, hit: { value: 0 }
      },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tColor; uniform highp sampler2D tDepth;
        uniform vec2 size; uniform float px, near, far, time, hit;
        // Kehrwert der Entfernung: auf ebenen Flächen im Bildraum exakt linear
        float inv(vec2 uv) { float d = texture2D(tDepth, uv).x; return (1.0 / near - d * (1.0 / near - 1.0 / far)); }
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
        }
        void main() {
          vec2 frag = vUv * size / px;
          // Leicht verwackelte Hand, die ein paar Mal pro Sekunde neu ansetzt
          float seed = floor(time * 6.0) * 7.0;
          vec2 jit = (vec2(noise(frag * 0.05 + seed), noise(frag * 0.05 + 40.0 - seed)) - 0.5) * 1.5 * px / size;
          vec2 uv = vUv + jit, o = 1.05 * px / size;
          float c = inv(uv);
          float lap = abs(inv(uv + vec2(o.x, 0.0)) + inv(uv - vec2(o.x, 0.0)) - 2.0 * c) + abs(inv(uv + vec2(0.0, o.y)) + inv(uv - vec2(0.0, o.y)) - 2.0 * c);
          float dist = 1.0 / c;
          float line = smoothstep(0.018, 0.075, lap / c) * mix(0.9, 0.16, smoothstep(14.0, 130.0, dist));
          line *= 1.0 - smoothstep(180.0, 420.0, dist);
          line *= 0.78 + 0.22 * noise(frag * 0.22);

          vec4 src = texture2D(tColor, vUv);
          vec3 col = src.rgb;
          line *= min(1.0, src.a);
          col = col / (1.0 + max(0.0, max(col.r, max(col.g, col.b)) - 0.85) * 0.55);
          col = mix(col, vec3(0.045, 0.026, 0.014), line * 0.86);
          col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

          // Handkoloriertes, leicht vergilbtes Papier
          float l = dot(col, vec3(0.3, 0.59, 0.11));
          col = mix(vec3(l), col, 0.92);
          col = mix(col * vec3(1.01, 0.985, 0.93), col, 0.35) + vec3(0.018, 0.012, 0.0);
          float grain = noise(frag * 0.9) * 0.5 + noise(frag * vec2(0.28, 0.34)) * 0.3 + noise(frag * 0.035) * 0.35;
          col *= 0.945 + grain * 0.105;
          vec2 q = vUv - 0.5;
          float vig = smoothstep(0.32, 0.82, length(q * vec2(1.0, 0.92)) + (noise(frag * 0.012) - 0.5) * 0.1);
          col = mix(col, col * vec3(0.72, 0.6, 0.44), vig * 0.55);
          col = mix(col, col * vec3(1.0, 0.55, 0.45), hit * (0.25 + vig * 0.6));
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(w, h, pixelRatio) {
    this.target.setSize(w, h);
    this.material.uniforms.size.value.set(w, h);
    this.material.uniforms.px.value = Math.max(1, pixelRatio);
  }

  render(renderer, scene, camera) {
    this.material.uniforms.near.value = camera.near;
    this.material.uniforms.far.value = camera.far;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
  }
}

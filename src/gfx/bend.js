/**
 * „Gebogene Welt“: Alle Materialien krümmen sich im Vertex-Shader mit der Entfernung,
 * dadurch entstehen Kurven und Kuppen, obwohl die Spiellogik auf einer Geraden rechnet.
 * Schattenmaterialien bleiben ungebogen, weil die Schatten im geraden Weltraum berechnet werden.
 */
import * as THREE from "three";

export const uBend = { value: new THREE.Vector2(0, 0) };
export const uTime = { value: 0 };

export const BEND_GLSL = `
uniform vec2 uBend;
uniform float uTime;
vec3 bendWorld(vec3 p) {
  float d = max(0.0, -p.z);
  p.xy += uBend * d * d;
  return p;
}`;

THREE.ShaderChunk.common += BEND_GLSL;

THREE.ShaderChunk.project_vertex = `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
mvPosition.xyz = bendWorld(mvPosition.xyz);
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;

// Wind für Gras und Laub: Material mit defines.SWAY (Auslenkung in Metern je Meter Höhe).
THREE.ShaderChunk.begin_vertex += `
#ifdef SWAY
  float swayPhase = uTime * 1.9 + position.y * 0.6;
  #ifdef USE_INSTANCING
    swayPhase += instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.35;
  #endif
  transformed.x += sin(swayPhase) * SWAY * position.y;
  transformed.z += cos(swayPhase * 0.8) * SWAY * 0.6 * position.y;
#endif
`;

/** In onBeforeCompile eigener Materialien ebenfalls aufrufen. */
export function bindWorld(shader) {
  shader.uniforms.uBend = uBend;
  shader.uniforms.uTime = uTime;
}

THREE.Material.prototype.onBeforeCompile = function (shader) {
  if (this.isMeshDepthMaterial || this.isShaderMaterial) return;
  bindWorld(shader);
};

/** Weltposition wie im Shader krümmen (für DOM-Einblendungen). */
export function bendPoint(v) {
  const d = Math.max(0, -v.z);
  v.x += uBend.value.x * d * d;
  v.y += uBend.value.y * d * d;
  return v;
}

/**
 * Kupferstich-Schraffur: Linien liegen als Ebenenschar fest im Objekt und folgen so seiner Form.
 * Je dunkler eine Stelle beleuchtet ist, desto dichter wird schraffiert.
 */
THREE.ShaderChunk.common += `
#ifdef STANDARD
  varying vec3 vHatch;
#endif`;
THREE.ShaderChunk.project_vertex += `
#ifdef STANDARD
  vHatch = transformed;
  #ifdef USE_INSTANCING
    vHatch = (instanceMatrix * vec4(vHatch, 1.0)).xyz;
  #endif
#endif`;
THREE.ShaderChunk.opaque_fragment = `
#if defined(STANDARD) && !defined(NO_HATCH)
{
  const vec3 W = vec3(0.3, 0.59, 0.11);
  float lit = dot(totalDiffuse, W) / (dot(diffuseColor.rgb, W) + 0.02);
  float dist = length(vViewPosition);
  float lod = log2(max(dist, 1.0) / 5.0);
  float l0 = floor(lod), lf = smoothstep(0.35, 0.65, lod - l0);
  float wob = sin(vHatch.x * 5.0 + vHatch.y * 3.0) * 0.012 + sin(vHatch.z * 4.0) * 0.012;
  float a = dot(vHatch, vec3(0.42, 0.78, 0.46)) + wob, b = dot(vHatch, vec3(-0.62, 0.55, 0.56)) + wob;
  float f = 19.0 * exp2(-l0);
  vec2 q0 = vec2(a, b) * f, q1 = q0 * 0.5;
  vec2 s = mix(abs(fract(q0) - 0.5), abs(fract(q1) - 0.5), lf) * 2.0;
  float dark = 1.0 - smoothstep(0.18, 0.92, lit);
  float w1 = dark * 0.62, w2 = max(0.0, dark - 0.5) * 0.9;
  float h = max((1.0 - smoothstep(w1 - 0.22, w1 + 0.08, s.x)) * step(0.02, w1), (1.0 - smoothstep(w2 - 0.22, w2 + 0.08, s.y)) * step(0.02, w2));
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.36, 0.31, 0.28), h * 0.62);
}
#endif
` + THREE.ShaderChunk.opaque_fragment;

// Gras und Laub: Rückseiten nicht abdunkeln und schwächer konturieren (Alpha = Tuschestärke).
THREE.ShaderChunk.normal_fragment_begin = THREE.ShaderChunk.normal_fragment_begin.replace(
  "float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;",
  `#ifdef SWAY
    float faceDirection = 1.0;
  #else
    float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
  #endif`
);
THREE.ShaderChunk.opaque_fragment += `
#ifdef INK
  gl_FragColor.a = INK;
#endif
`;

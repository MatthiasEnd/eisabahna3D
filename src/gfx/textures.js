/** Alle Oberflächen werden beim Start berechnet: keine Bilddateien, läuft auch über file://. */
import * as THREE from "three";
import { fbm, hash2, rng, clamp, smoothstep } from "./noise.js";

function canvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finish(source, { srgb = true, repeat = true } = {}) {
  const t = source.isTexture ? source : new THREE.CanvasTexture(source);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * Farb- und Normalentextur aus einer Funktion (u, v) -> [r, g, b, höhe, alpha?] mit Werten 0..1.
 */
function surface(size, fn, strength = 2) {
  const color = canvas(size), normal = canvas(size);
  const cctx = color.getContext("2d"), nctx = normal.getContext("2d");
  const cd = cctx.createImageData(size, size), nd = nctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [r, g, b, h, a = 1] = fn(x / size, y / size);
      cd.data[i * 4] = r * 255;
      cd.data[i * 4 + 1] = g * 255;
      cd.data[i * 4 + 2] = b * 255;
      cd.data[i * 4 + 3] = a * 255;
      height[i] = h;
    }
  }
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength * size / 256;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength * size / 256;
      const l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      nd.data[i] = (dx * l * 0.5 + 0.5) * 255;
      nd.data[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      nd.data[i + 2] = (l * 0.5 + 0.5) * 255;
      nd.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cd, 0, 0);
  nctx.putImageData(nd, 0, 0);
  return { map: finish(color), normalMap: finish(normal, { srgb: false }) };
}

/** Zellrauschen: Abstand zum nächsten und zweitnächsten Punkt samt Zellzufall. */
function cells(u, v, n) {
  const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = (xi + i + n) % n, cy = (yi + j + n) % n;
      const px = xi + i + 0.15 + hash2(cx, cy) * 0.7, py = yi + j + 0.15 + hash2(cx + 57, cy + 91) * 0.7;
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + 13, cy + 7); } else if (d < d2) d2 = d;
    }
  }
  return { d1, edge: d2 - d1, id };
}

export function makeTextures() {
  const T = {};

  // Helle Struktur; die Farbe kommt aus den Vertexfarben der Landschaft.
  T.grass = surface(512, (u, v) => {
    const blades = fbm(u * 1, v * 1, 64, 2) * 0.6 + fbm(u + v * 0.2, v, 128, 1) * 0.4;
    const patch = fbm(u, v, 6, 3);
    const l = 0.46 + blades * 0.62 * (0.6 + patch * 0.6);
    return [clamp(l * (0.95 + patch * 0.14)), clamp(l), clamp(l * 0.9), blades];
  }, 2.2);

  // Schotterbett samt ausgefranstem Rand (u quer zum Gleis).
  T.gravel = surface(1024, (u, v) => {
    const big = cells(u, v, 84), small = cells(u + 0.37, v + 0.11, 146);
    const c = big.edge > 0.1 ? big : small;
    const h = smoothstep(0, 0.4, c.edge) * (0.6 + c.id * 0.4);
    const dirt = fbm(u, v, 8, 4);
    const l = (0.42 + h * 0.36) * (0.8 + c.id * 0.3) * (0.8 + dirt * 0.4);
    const warm = 0.95 + hash2(c.id * 9999, 3) * 0.09;
    const edge = Math.min(u, 1 - u);
    const a = edge + (fbm(u, v, 24, 3) - 0.5) * 0.1 > 0.045 ? 1 : 0;
    return [clamp(l * 1.04 * warm), clamp(l * 1.0), clamp(l * 0.91), h, a];
  }, 3.2);

  T.wood = surface(256, (u, v) => {
    const plank = Math.floor(v * 4), f = v * 4 - plank;
    const grain = fbm(u * 0.25, v + plank * 0.13, 32, 3) * 0.5 + fbm(u, v * 1, 4, 2) * 0.2 +
      Math.sin((v * 90 + fbm(u, v, 4, 3) * 9) * 2) * 0.09;
    const gap = smoothstep(0, 0.05, f) * smoothstep(1, 0.95, f);
    const l = (0.55 + grain * 0.6 + hash2(plank, 4) * 0.12) * (0.35 + gap * 0.65);
    return [clamp(l), clamp(l * 0.97), clamp(l * 0.93), gap * 0.7 + grain * 0.3];
  }, 2.5);

  T.stone = surface(512, (u, v) => {
    const row = Math.floor(v * 8), fv = v * 8 - row;
    const x = u * 5 + (row % 2) * 0.5, col = Math.floor(x), fu = x - col;
    const n = fbm(u, v, 16, 4);
    const joint = smoothstep(0.02, 0.09, fu) * smoothstep(0.98, 0.91, fu) * smoothstep(0.03, 0.13, fv) * smoothstep(0.97, 0.87, fv);
    const tone = 0.72 + hash2(col % 5, row) * 0.26;
    const l = (0.35 + joint * 0.55) * tone * (0.7 + n * 0.55);
    return [clamp(l), clamp(l * 0.95), clamp(l * 0.85), joint * (0.7 + n * 0.5)];
  }, 3);

  // Gewachsener Fels: senkrechte Klüfte, waagrechte Bänke
  T.rock = surface(256, (u, v) => {
    const crack = Math.abs(fbm(u, v * 0.25, 8, 3) - 0.5) * 2, layer = Math.abs(fbm(u * 0.25, v, 8, 2) - 0.5) * 2, n = fbm(u, v, 16, 3);
    const h = smoothstep(0, 0.16, crack) * (0.55 + 0.45 * smoothstep(0, 0.12, layer));
    const l = (0.44 + h * 0.4) * (0.82 + n * 0.36);
    return [clamp(l), clamp(l * 0.97), clamp(l * 0.9), h];
  }, 2.6);

  T.roof = surface(256, (u, v) => {
    const row = Math.floor(v * 8), fv = v * 8 - row;
    const x = u * 8 + (row % 2) * 0.5, col = Math.floor(x), fu = (x - col) * 2 - 1;
    const round = Math.sqrt(Math.max(0, 1 - fu * fu * 0.85));
    const h = round * (0.35 + fv * 0.65);
    const l = (0.45 + h * 0.5) * (0.74 + hash2(col % 8, row) * 0.36);
    return [clamp(l), clamp(l * 0.96), clamp(l * 0.93), h];
  }, 3);

  T.plaster = surface(256, (u, v) => {
    const n = fbm(u, v, 12, 4), l = 0.84 + n * 0.2;
    return [clamp(l), clamp(l), clamp(l), n];
  }, 1.4);

  T.bark = surface(256, (u, v) => {
    const n = fbm(u, v * 0.25, 16, 3), m = fbm(u, v, 32, 2);
    const h = Math.abs(n - 0.5) * 2, l = 0.42 + h * 0.75 + m * 0.18;
    return [clamp(l), clamp(l * 0.96), clamp(l * 0.9), h];
  }, 3);

  T.leafRound = leaves(11, "round");
  T.leafBirch = leaves(23, "birch");
  T.leafNeedle = leaves(37, "needle");
  T.leafApple = leaves(41, "round");
  T.flower = flowerTexture();
  return T;
}

/** Laubbüschel mit Transparenz: viele einzelne Blätter an kleinen Zweigen. */
function leaves(seed, type) {
  const S = 256, c = canvas(S), g = c.getContext("2d"), r = rng(seed);
  // Deckende Grundfarbe mit Alpha 0 verhindert dunkle Säume beim Verkleinern.
  g.fillStyle = "rgba(140,150,110,0.004)";
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  const count = type === "needle" ? 46 : type === "birch" ? 150 : 125;
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * S * 0.41;
    const l = 142 + r() * 100 * (0.55 + 0.45 * (i / count));
    g.save();
    g.translate(Math.cos(a) * rad, Math.sin(a) * rad);
    g.rotate(type === "birch" ? Math.PI / 2 + (r() - 0.5) * 0.9 : a + (r() - 0.5) * 2);
    if (type === "needle") {
      g.lineCap = "round";
      for (let k = 0; k < 13; k++) {
        const t = (k / 12 - 0.5) * 2.4, len = 24 + r() * 10, m = l * (0.8 + r() * 0.35);
        g.strokeStyle = `rgb(${m * 0.92},${m},${m * 0.86})`;
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(t) * len, Math.sin(t) * len);
        g.stroke();
      }
    } else {
      const len = type === "birch" ? 9 + r() * 6 : 12 + r() * 9, w = len * (type === "birch" ? 0.42 : 0.55);
      g.fillStyle = `rgb(${l * 0.97},${l},${l * 0.82})`;
      g.beginPath();
      g.moveTo(-len, 0);
      g.quadraticCurveTo(0, -w * 1.5, len, 0);
      g.quadraticCurveTo(0, w * 1.5, -len, 0);
      g.fill();
      g.strokeStyle = `rgba(${l * 1.2},${l * 1.25},${l},0.6)`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-len * 0.9, 0);
      g.lineTo(len * 0.8, 0);
      g.stroke();
    }
    g.restore();
  }
  return finish(c, { repeat: false });
}

function flowerTexture() {
  const S = 128, c = canvas(S), g = c.getContext("2d"), r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = 18 + r() * 92, y = 18 + r() * 92, s = 8 + r() * 6;
    g.fillStyle = "#fff";
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      g.beginPath();
      g.arc(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.48, 0, 7);
      g.fill();
    }
    g.fillStyle = "#e8b93c";
    g.beginPath();
    g.arc(x, y, s * 0.34, 0, 7);
    g.fill();
  }
  return finish(c, { repeat: false });
}

/** Emailleschild mit Stationsnamen. */
export function signTexture(text) {
  const c = canvas(1024, 224), g = c.getContext("2d");
  g.fillStyle = "#23394b";
  g.fillRect(0, 0, 1024, 224);
  g.strokeStyle = "#f3ead2";
  g.lineWidth = 8;
  g.strokeRect(20, 20, 984, 184);
  g.fillStyle = "#f8f1dd";
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 128;
  do {
    g.font = `700 ${size}px Cinzel, Georgia, serif`;
    size -= 6;
  } while (g.measureText(text).width > 900);
  g.fillText(text, 512, 118);
  return finish(c, { repeat: false });
}

/** Bemalte Holztafel mit einer oder mehreren Zeilen Text. */
export function plankTexture(lines, w, h, { paper = "#ead9b4", ink = "#33261a", stroke = null } = {}) {
  const c = canvas(1024, Math.round((1024 * h) / w)), g = c.getContext("2d"), W = c.width, H = c.height, r = rng(lines[0].length * 7 + 1);
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(110,78,44,${0.03 + r() * 0.07})`;
    g.fillRect(r() * W, r() * H, 80 + r() * 380, 1 + r() * 3);
  }
  g.strokeStyle = ink;
  g.lineWidth = W * 0.008;
  g.strokeRect(W * 0.018, W * 0.018, W * 0.964, H - W * 0.036);
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const row = (H * 0.8) / lines.length;
  let size = row * 0.86;
  do {
    g.font = `700 ${size}px Cinzel, Georgia, serif`;
    size *= 0.95;
  } while (Math.max(...lines.map((l) => g.measureText(l).width)) > W * 0.9);
  lines.forEach((l, i) => g.fillText(l, W / 2, H * 0.1 + row * (i + 0.54)));
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = H * 0.07;
    g.beginPath();
    g.moveTo(W * 0.05, H * 0.92);
    g.lineTo(W * 0.95, H * 0.08);
    g.stroke();
  }
  return finish(c, { repeat: false });
}

export function clockTexture() {
  const c = canvas(256), g = c.getContext("2d");
  g.fillStyle = "#f8f3e4";
  g.fillRect(0, 0, 256, 256);
  g.translate(128, 128);
  g.strokeStyle = g.fillStyle = "#1d1a17";
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i / 12) * Math.PI * 2);
    g.fillRect(-4, -112, i % 3 ? 6 : 12, i % 3 ? 18 : 30);
    g.restore();
  }
  g.lineCap = "round";
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-42, -40);
  g.stroke();
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(46, -74);
  g.stroke();
  return finish(c, { repeat: false });
}

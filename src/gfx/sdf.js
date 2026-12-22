/**
 * Organische Formen (Böckle, Leute, Raben): weich verschmolzene Grundkörper als
 * Distanzfunktion, daraus per „Surface Nets“ ein glattes Dreiecksnetz.
 */
import * as THREE from "three";

/** Vergröbert alle Netze auf schwächeren Geräten: 1 ist voll, 1.2 spart rund ein Drittel der Dreiecke. */
export const detail = { cell: 1 };

export class Blob {
  constructor(smooth = 0.06) {
    this.k = smooth;
    this.parts = [];
    this.box = new THREE.Box3();
  }

  push(d, color, min, max, k = this.k) {
    this.parts.push({ d, color: new THREE.Color(color), k });
    this.box.expandByPoint(new THREE.Vector3(...min)).expandByPoint(new THREE.Vector3(...max));
    return this;
  }

  /** Ellipsoid; rx kippt um die Querachse. */
  ell(x, y, z, a, b, c, color, rx = 0, k) {
    const cs = Math.cos(rx), sn = Math.sin(rx), m = Math.max(a, b, c);
    const s = Math.min(a, b, c);
    return this.push((px, py, pz) => {
      const dx = px - x, dy0 = py - y, dz0 = pz - z;
      const dy = dy0 * cs + dz0 * sn, dz = -dy0 * sn + dz0 * cs;
      const k0 = Math.hypot(dx / a, dy / b, dz / c), k1 = Math.hypot(dx / (a * a), dy / (b * b), dz / (c * c));
      return k1 < 1e-6 ? -s : (k0 * (k0 - 1)) / k1;
    }, color, [x - m, y - m, z - m], [x + m, y + m, z + m], k);
  }

  /** Kapsel mit zwei Radien. */
  cap(a, b, ra, rb, color, k) {
    const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz || 1;
    const m = Math.max(ra, rb);
    return this.push((x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2));
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
    }, color,
    [Math.min(ax, b[0]) - m, Math.min(ay, b[1]) - m, Math.min(az, b[2]) - m],
    [Math.max(ax, b[0]) + m, Math.max(ay, b[1]) + m, Math.max(az, b[2]) + m], k);
  }

  /** Nimmt den zuletzt gesetzten Körper weg, statt ihn anzufügen (Mundhöhle, Falten, Lüftungsschlitze). */
  carve() {
    this.parts[this.parts.length - 1].cut = true;
    return this;
  }

  /** Spiegelbildlich links und rechts. */
  both(fn) {
    fn(-1);
    fn(1);
    return this;
  }

  dist(x, y, z) {
    let d = 1e9;
    for (const p of this.parts) {
      const e = p.cut ? -p.d(x, y, z) : p.d(x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k;
      d = p.cut ? Math.max(d, e) + h * h * p.k * 0.25 : Math.min(d, e) - h * h * p.k * 0.25;
    }
    return d;
  }

  color(x, y, z, out) {
    let sum = 0;
    out.setRGB(0, 0, 0);
    for (const p of this.parts) {
      const w = Math.exp(-Math.max(-0.02, p.d(x, y, z)) * 90);
      sum += w;
      out.r += p.color.r * w;
      out.g += p.color.g * w;
      out.b += p.color.b * w;
    }
    return out.multiplyScalar(1 / (sum || 1));
  }

  /** `tint(color, x, y, z, normal)` darf die Farbe je Punkt noch verändern. */
  mesh(cell, tint) {
    cell *= detail.cell;
    const min = this.box.min.clone().addScalar(-cell * 2.5), size = this.box.max.clone().sub(min).addScalar(cell * 2.5);
    const nx = Math.ceil(size.x / cell) + 1, ny = Math.ceil(size.y / cell) + 1, nz = Math.ceil(size.z / cell) + 1;
    const f = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx;) {
      const d = this.dist(min.x + x * cell, min.y + y * cell, min.z + z * cell);
      // Fern der Oberfläche zählt nur das Vorzeichen: so weit springen, wie sicher nichts dazwischenliegt
      for (let skip = Math.max(1, Math.floor((Math.abs(d) * 0.5) / cell)); skip > 0 && x < nx; skip--) f[id(x++, y, z)] = d;
    }
    const pos = [], index = [], vert = new Int32Array(f.length).fill(-1);
    const corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const i = id(x, y, z);
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of edges) {
        const fa = f[i + corners[a]], fb = f[i + corners[b]];
        if (fa < 0 === fb < 0) continue;
        const t = fa / (fa - fb);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t;
        sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
        n++;
      }
      if (!n) continue;
      vert[i] = pos.length / 3;
      pos.push(min.x + (x + sx / n) * cell, min.y + (y + sy / n) * cell, min.z + (z + sz / n) * cell);
    }
    const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d));
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = id(x, y, z), inside = f[i] < 0;
      if (inside !== f[i + 1] < 0) quad(vert[i - nx - nx * ny], vert[i - nx * ny], vert[i], vert[i - nx], !inside);
      if (inside !== f[i + nx] < 0) quad(vert[i - 1 - nx * ny], vert[i - 1], vert[i], vert[i - nx * ny], !inside);
      if (inside !== f[i + nx * ny] < 0) quad(vert[i - 1 - nx], vert[i - nx], vert[i], vert[i - 1], !inside);
    }
    const count = pos.length / 3, normals = new Float32Array(pos.length), colors = new Float32Array(pos.length);
    const c = new THREE.Color(), n = new THREE.Vector3(), e = cell * 0.5;
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      n.set(
        this.dist(x + e, y, z) - this.dist(x - e, y, z),
        this.dist(x, y + e, z) - this.dist(x, y - e, z),
        this.dist(x, y, z + e) - this.dist(x, y, z - e)
      ).normalize().toArray(normals, i * 3);
      this.color(x, y, z, c);
      if (tint) tint(c, x, y, z, n);
      c.toArray(colors, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setIndex(index);
    return g;
  }
}

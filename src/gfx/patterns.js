import { hash2 } from "./noise.js";

const PETALS = ["#c8352f", "#e9dcc4", "#b8566a", "#8a9a5b", "#e3a13c"];

/** Blumenmuster für Omas Bluse, direkt in die Vertexfarben gemalt. */
export function cellFlowers(color, x, y, z) {
  const u = (Math.atan2(x, z) * 0.35 + 5) * 9.5, v = (y + 5) * 9.5;
  let best = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = Math.floor(u) + i, cy = Math.floor(v) + j;
    const d = Math.hypot(cx + hash2(cx, cy) - u, cy + hash2(cy, cx + 9) - v);
    if (d < best) { best = d; id = hash2(cx + 3, cy + 5); }
  }
  if (best < 0.13) color.set("#f0c35a");
  else if (best < 0.42) color.set(PETALS[Math.floor(id * PETALS.length)]);
}

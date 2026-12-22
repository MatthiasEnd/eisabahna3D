/** Spielkonstanten. Alle Strecken in Metern, alle Zeiten in Sekunden. */

export const STATIONS = [
  { name: "Schtuegert", at: 0, verse: "„Auf de schwäbsche Eisebahne geit es viele Statione!“" },
  { name: "Ulm", at: 264, verse: "„Oi Billetle, send so guet!“ – ’s Bäurle bindet d’ Geiß na." },
  { name: "Biberach", at: 539, verse: "„Böckle, tue nor woidle springe, ’s Fuader will i der scho bringe!“" },
  { name: "Meckebeure", at: 814, verse: "„Setzt si zu seim Weible na ond brennt ’s stinket Pfeifle a!“" },
  { name: "Durlesbach", at: 1100, verse: "„Findt er nor no Kopf ond Soil an dem hendre Wagetoil!“" }
];

/** Von Schtuegert bis Durlesbach. */
export const ROUTE_LENGTH = 1100;
/** Ganze Runde: hinter Durlesbach führt noch ein Tunnel zurück nach Schtuegert. */
export const LAP_LENGTH = 1254;

export const TUNNELS = [
  { from: 122, to: 182 },
  { from: 655, to: 715 },
  { from: 1160, to: 1220 }
];

export const LANE_WIDTH = 2.3;
export const SPAWN_DISTANCE = 92;

export const SPEED_START = 12.2;
export const SPEED_MAX = 30;

export const JUMP_DURATION = 0.62;
export const JUMP_HEIGHT = 2.15;
export const DUCK_DURATION = 0.66;
export const BUFFER_WINDOW = 0.15;
export const INVULN_TIME = 1.65;

export const OBSTACLES = {
  buffer_stop: { jumpable: false, halfDepth: 0.95 },
  cask: { jumpable: true, halfDepth: 0.85, clear: 0.6 },
  suitcase: { jumpable: true, halfDepth: 0.75, clear: 0.5 },
  bicyclist: { jumpable: false, halfDepth: 1.1 }
};

export const HIGHSCORE_KEY = "eisebahne_3d_highscore_v1";
export const QUALITY_KEY = "eisebahne_3d_quality_v1";

export const QUOTES = {
  hit: ["Määh!", "Autsch!", "Uff!", "Heilandzack!", "Hoppala!"],
  grandma: ["Du Lomp!", "Wart no!", "Sapperlot!", "Saga mol!"],
  rollingPin: ["Duck di!", "Aua! Nudelholz!", "Heida Bimbam!"],
  raven: ["Krah! Duck di!", "Frecher Rab!", "Au! Mei Kopf!"],
  bicyclist: ["Klingeling!", "Aufbasse!", "E-Bike Opa!"],
  hayHeal: ["+1 Kraft!", "Frisch Fuader!"]
};

/** Strecken-Abschnitte auf absolute Distanz umrechnen. */
export function lapPosition(s) {
  return ((s % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
}

export function isTunnel(s, margin = 0) {
  const p = lapPosition(s);
  return TUNNELS.some((t) => p > t.from - margin && p < t.to + margin);
}

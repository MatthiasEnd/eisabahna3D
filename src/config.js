/** Spielkonstanten. Alle Strecken in Metern, alle Zeiten in Sekunden. */

/**
 * Reihenfolge wie auf der echten Strecke. Im Volkslied kommt Meckebeure des Reimes wegen vor Durlesbach.
 * Die Verse erzählen das Lied der Reihe nach und hängen deshalb am Platz in der Runde, nicht am Ort.
 */
export const STATIONS = [
  { name: "Schtuegert", at: 0, verse: "„Auf de schwäbsche Eisebahne geit es viele Statione!“" },
  { name: "Ulm", at: 960, verse: "„Oi Billetle, send so guet!“ – ’s Bäurle bindet d’ Geiß na." },
  { name: "Biberach", at: 1920, verse: "„Böckle, tue nor woidle springe, ’s Fuader will i der scho bringe!“" },
  { name: "Durlesbach", at: 2880, verse: "„Setzt si zu seim Weible na ond brennt ’s stinket Pfeifle a!“" },
  { name: "Meckebeure", at: 3840, verse: "„Findt er nor no Kopf ond Soil an dem hendre Wagetoil!“" }
];

/** So weit hinter der Meldung liegt die Mitte des Bahnsteigs. */
export const STOP_AHEAD = 14;

/** Ganze Runde: Hinter Meckebeure führt die große Kurve am Bodensee zurück nach Schtuegert. Vielfaches von 120, damit sich das Gelände jede Runde wiederholt. */
export const LAP_LENGTH = 4800;

export const TUNNELS = [
  { from: 270, to: 330 },
  { from: 1500, to: 1560 }
];
/** Die Bahnhofshalle in Ulm. */
export const HALL = { from: 962, to: 994 };

/** Die große Kurve vom Bodensee zurück nach Schtuegert: gut 100 Grad nach rechts. */
export const TURN = { from: 4060, to: 4550, angle: 1.75 };

export const LANE_WIDTH = 2.3;
export const SPAWN_DISTANCE = 92;

export const SPEED_START = 15;
/** Diesem Tempo nähert sich die Fahrt immer weiter an, erreicht es aber nie ganz. */
export const SPEED_MAX = 44;
/** Nach dieser Strecke ist die Grundschwierigkeit erreicht, danach steigt sie langsamer, aber ohne Ende. */
export const RAMP_DISTANCE = 1200;

/** Das Bäurle holt so lange aus, wirft das Fass und schaut ihm noch kurz nach. */
export const TOSS_WINDUP = 0.8;
export const TOSS_FOLLOW = 0.6;
export const TOSS_FLIGHT = 0.55;

/** Kombo-Punkte, ab denen der Faktor auf 2, 3, 4 … steigt. */
export const COMBO_STEPS = [10, 24, 42, 65, 95, 130, 175];

export const JUMP_DURATION = 0.62;
export const JUMP_HEIGHT = 2.15;
export const DUCK_DURATION = 0.66;
export const BUFFER_WINDOW = 0.15;
export const INVULN_TIME = 1.65;

export const OBSTACLES = {
  buffer_stop: { jumpable: false, halfDepth: 0.95 },
  cask: { jumpable: true, halfDepth: 0.85, clear: 0.6 },
  barrel: { jumpable: false, halfDepth: 0.95 },
  suitcase: { jumpable: true, halfDepth: 0.75, clear: 0.5 },
  bicyclist: { jumpable: false, halfDepth: 1.1 }
};

export const HIGHSCORE_KEY = "eisebahne_3d_highscore_v1";
export const QUALITY_KEY = "eisebahne_3d_quality_v1";
export const LOAD_KEY = "eisebahne_3d_load_v1";
export const CALM_KEY = "eisebahne_3d_calm_v1";

export const QUOTES = {
  hit: ["Määh!", "Autsch!", "Uff!", "Heilandzack!", "Hoppala!"],
  grandma: ["Du Lomp!", "Wart no!", "Sapperlot!", "Saga mol!"],
  rollingPin: ["Duck di!", "Aua! Nudelholz!", "Heida Bimbam!"],
  raven: ["Krah! Duck di!", "Frecher Rab!", "Au! Mei Kopf!"],
  bicyclist: ["Klingeling!", "Aufbasse!", "E-Bike Opa!"],
  barrel: ["Obacht, groß’s Fass!", "Obacht! Uf d’ Seit!"],
  toss: ["Obacht!", "Hoppla!", "Vorsicht, Fass!", "Weg do!"],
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

/** Tunnel oder Bahnhofshalle: Hier stößt kein Rabe vom Himmel herab. */
export function isCovered(s, margin = 0) {
  const p = lapPosition(s);
  return isTunnel(s, margin) || (p > HALL.from - margin && p < HALL.to + margin);
}

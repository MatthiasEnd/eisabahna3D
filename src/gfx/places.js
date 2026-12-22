/** Alle Orte der Strecke: baut sie nach und nach auf und zeigt sie, solange sie in Sichtweite sind. */
import * as THREE from "three";
import { createStuttgart } from "./places/stuttgart.js";
import { createUlm } from "./places/ulm.js";
import { createBiberach } from "./places/biberach.js";
import { createSpa } from "./places/spa.js";
import { createDurlesbach, createReute } from "./places/durlesbach.js";
import { createMeckenbeuren } from "./places/meckenbeuren.js";
import { createLake } from "./places/bodensee.js";
import { createTurbine, createFlock } from "./places/alb.js";
import { hamlet } from "./houses.js";
import { createPassenger, STANDING, PASSENGERS } from "./passengers.js";
import { GUESTS } from "./bathers.js";
import { plant } from "./props.js";
import { nextLap } from "./terrain.js";
import { STOPS, SPA_AT, REUTE_AT, TURBINES, HAMLETS, FLOCKS, groundHeight } from "./land.js";
import { rng } from "./noise.js";
import { TURN } from "../config.js";

const [, ULM, BIBERACH, DURLESBACH, MECKENBEUREN] = STOPS;

// at: Stelle des Ursprungs, from und to: Ausdehnung davor und dahinter, far: Sichtweite
const PLACES = [
  { at: 0, from: -10, to: 150, far: 300, create: createStuttgart },
  ...TURBINES.map(([at], i) => ({ at, from: -4, to: 6, far: 330, create: () => createTurbine(i) })),
  ...HAMLETS.map(([at, x, church], i) => ({ at, from: -26, to: 26, far: 290, create: () => {
    const group = new THREE.Group(), village = hamlet(i + 40, church);
    village.position.set(x, groundHeight(x, at), 0);
    group.add(village);
    return { group };
  } })),
  ...FLOCKS.map(([at], i) => ({ at, from: -10, to: 10, far: 170, create: () => createFlock(i) })),
  { at: ULM, from: -100, to: 190, far: 300, create: createUlm },
  { at: BIBERACH, from: -20, to: 115, far: 300, create: createBiberach },
  { at: SPA_AT, from: -6, to: 98, far: 240, create: createSpa },
  { at: DURLESBACH, from: -20, to: 30, far: 260, create: createDurlesbach },
  { at: REUTE_AT, from: -10, to: 40, far: 420, create: createReute },
  { at: MECKENBEUREN, from: -20, to: 34, far: 280, create: createMeckenbeuren },
  { at: TURN.from, from: -80, to: TURN.to - TURN.from + 80, far: 260, create: createLake }
];

/** Wartende in lockeren Abständen, halb zum Gleis und halb zum ankommenden Böckle gedreht; auf den Bänken wird gesessen. */
function addPassengers(group, { people = [], seats = [] }, seed) {
  const r = rng(seed * 13 + 5), all = [];
  const put = (kind, [x, y, z], ry, scale) => {
    const p = createPassenger(kind, scale);
    p.position.set(x, y, z);
    group.add(p);
    all.push({ p, ry, phase: r() * 6 });
  };
  people.forEach((at, i) => put((i * 3 + seed * 5) % STANDING, at, -Math.sign(at[0]) * (Math.PI / 2) * (0.35 + r() * 0.75), 0.96 + r() * 0.12));
  seats.forEach((at, i) => put(STANDING + ((i + seed) % 2), at, at[3], 1));
  return all;
}

/** Bereich vor und hinter dem Böckle (z), in dem Schatten zu sehen sind; dahinter wird gar nichts mehr gezeichnet. */
const SHADOW_FAR = -110, BEHIND = 40;

/** Alle Netze eines Ortes mit ihrer Ausdehnung entlang der Strecke. */
function measure(group) {
  const parts = [], box = new THREE.Box3();
  group.position.set(0, 0, 0);
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh) return;
    box.setFromObject(o);
    if (!box.isEmpty()) parts.push({ o, near: box.max.z + 1.5, far: box.min.z - 1.5, cast: o.castShadow });
  });
  return parts;
}

export class Places {
  constructor(scroll, prepare) {
    this.scroll = scroll;
    this.prepare = prepare;
    this.slots = PLACES.map((place) => ({ ...place, built: null }));
    // Die Figuren brauchen am längsten; einzeln vorab berechnet ruckelt nichts
    this.figures = [...Array.from({ length: PASSENGERS }, (_, i) => () => createPassenger(i)), ...Object.values(GUESTS).map((make) => () => make(1))];
    this.build(this.slots[0]);
  }

  build(slot) {
    const made = slot.create(), { group } = made, index = this.slots.indexOf(slot);
    if (made.trees) plant(group, made.trees);
    slot.people = addPassengers(group, made, index);
    // Rauch und Dampf steigen von festen Punkten auf
    slot.vents = (made.vents || []).map(({ parent, at, kind, size }) => {
      const point = new THREE.Object3D();
      point.position.set(...at);
      parent.add(point);
      return { point, kind, size };
    });
    group.traverse((o) => { o.frustumCulled = false; });
    group.visible = false;
    slot.parts = measure(group);
    this.scroll.add(group);
    slot.built = made;
    this.prepare?.(group);
  }

  /** Die nächste Figur oder den nächsten noch fehlenden Ort bauen; liefert false, wenn alles steht. */
  buildNext(distance) {
    const figure = this.figures.shift();
    if (figure) {
      figure();
      return true;
    }
    const open = this.slots.filter((s) => !s.built);
    if (!open.length) return false;
    const ahead = (s) => nextLap(s.at + s.from, s.to - s.from, distance);
    this.build(open.reduce((a, b) => (ahead(b) < ahead(a) ? b : a)));
    return true;
  }

  update(distance, time) {
    for (const s of this.slots) {
      const start = nextLap(s.at + s.from, s.to - s.from, distance), rest = start - distance;
      if (!s.built) {
        if (rest > s.far) continue;
        this.build(s);
      }
      const { group, update } = s.built;
      group.position.z = -(start - s.from);
      group.visible = rest < s.far;
      s.near = group.visible && rest < 95;
      if (!group.visible) continue;
      const z = group.position.z + distance;
      for (const { o, near, far, cast } of s.parts) {
        o.layers.mask = z + far < BEHIND ? 1 : 0;
        o.castShadow = cast && z + near > SHADOW_FAR;
      }
      update?.(time, s.near, distance - (start - s.from));
      // Kaum merklich das Gewicht verlagern
      if (s.near) for (const { p, ry, phase } of s.people) p.rotation.y = ry + Math.sin(time * 0.7 + phase) * 0.05;
    }
  }

  /** Alle Schlote und Dampfaustritte in der Nähe. */
  *activeVents() {
    for (const s of this.slots) if (s.built && s.built.group.visible) for (const v of s.vents) yield v;
  }
}

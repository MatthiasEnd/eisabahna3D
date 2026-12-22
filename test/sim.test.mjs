import test from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../src/sim.js";
import { STATIONS, LAP_LENGTH, OBSTACLES, JUMP_DURATION, TOSS_WINDUP } from "../src/config.js";

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quiet(sim) {
  for (const key of Object.keys(sim.timers)) sim.timers[key] = Infinity;
  sim.entities = [];
  return sim;
}

/** Einfacher Mitspieler: weicht aus, springt und duckt mit menschlicher Vorausschau. */
export function autopilot(sim) {
  const g = sim.goat;
  const horizon = sim.speed * 0.85;
  const threats = sim.entities.filter((e) => e.type !== "collect" && !e.hit && e.d > -1 && e.d < horizon);
  const danger = (lane) => Math.min(Infinity, ...threats.filter((e) => e.lane === lane).map((e) => Math.max(0, e.d)));
  const here = threats.filter((e) => e.lane === g.lane).sort((a, b) => a.d - b.d)[0];
  if (!here) return;
  const options = [-1, 1].map((x) => g.lane + x).filter((l) => Math.abs(l) <= 1 && danger(l) === Infinity);
  if (options.length) return sim.shiftLane(options[0] - g.lane);
  const eta = here.d / sim.speed;
  if (here.type === "high" && eta < 0.25 && g.duck <= 0) sim.duck();
  else if (OBSTACLES[here.kind]?.jumpable && eta < JUMP_DURATION / 2 && g.jump <= 0) sim.jump();
  else if (here.type === "obstacle" && !OBSTACLES[here.kind].jumpable) {
    const best = [-1, 1].map((x) => g.lane + x).filter((l) => Math.abs(l) <= 1).sort((a, b) => danger(b) - danger(a))[0];
    if (danger(best) > here.d + 4) sim.shiftLane(best - g.lane);
  }
}

test("Meckebeure wird erreicht, erst danach beginnt Runde 2", () => {
  const log = [];
  const sim = quiet(new Sim((type, data) => {
    if (type === "station") log.push(data.station.name);
    if (type === "lap") log.push(`Runde ${data.lap}`);
  }, seeded(1)));
  while (sim.distance < LAP_LENGTH + 1000) sim.update(1 / 60);
  assert.deepEqual(log, [...STATIONS.slice(1).map((s) => s.name), "Runde 2", "Ulm"]);
});

test("Spurwechsel im Sprung und beim Ducken geht nicht verloren", () => {
  for (const action of ["jump", "duck"]) {
    const sim = quiet(new Sim(undefined, seeded(2)));
    sim[action]();
    for (let i = 0; i < 6; i++) sim.update(1 / 60);
    assert.equal(sim.shiftLane(1), true);
    assert.ok(sim.goat[action] > 0, `${action} läuft weiter`);
    for (let i = 0; i < 30; i++) sim.update(1 / 60);
    assert.ok(Math.abs(sim.goat.x - 1) < 0.01);
  }
});

function meet(kind, type, act) {
  const events = [];
  const sim = quiet(new Sim((t) => events.push(t), seeded(3)));
  sim.spawn({ type, kind, lane: 0, d: 20 });
  let acted = false;
  for (let i = 0; i < 180; i++) {
    const e = sim.entities[0];
    if (!acted && e && e.d < sim.speed * JUMP_DURATION / 2) {
      acted = true;
      if (act) sim[act]();
    }
    sim.update(1 / 60);
  }
  return { sim, events };
}

test("Hindernisse: springen, ducken und treffen", () => {
  assert.equal(meet("cask", "obstacle", "jump").sim.lives, 3);
  assert.ok(meet("cask", "obstacle", "jump").events.includes("dodge"));
  assert.equal(meet("suitcase", "obstacle", null).sim.lives, 2);
  assert.equal(meet("buffer_stop", "obstacle", "jump").sim.lives, 2);
  assert.equal(meet("raven", "high", "duck").sim.lives, 3);
  assert.equal(meet("raven", "high", "jump").sim.lives, 2);
});

test("Brezelbogen lässt sich mit einem Sprung ganz einsammeln", () => {
  for (const distance of [0, 3 * LAP_LENGTH]) {
    const sim = quiet(new Sim(undefined, seeded(4)));
    sim.distance = distance;
    sim.update(1 / 60);
    sim.spawnArc(0);
    let jumped = false;
    for (let i = 0; i < 900; i++) {
      const mid = sim.entities[2];
      if (!jumped && mid && mid.d < sim.speed * JUMP_DURATION / 2) {
        jumped = true;
        sim.jump();
      }
      sim.update(1 / 60);
    }
    assert.equal(sim.brezels, 5);
  }
});

test("Brezeln und Heu lassen sich auch geduckt einsammeln", () => {
  const sim = quiet(new Sim(undefined, seeded(5)));
  sim.lives = 2;
  sim.spawn({ type: "collect", kind: "brezel", lane: 0, d: 3 });
  sim.spawn({ type: "collect", kind: "hay", lane: 0, d: 4 });
  sim.duck();
  for (let i = 0; i < 20; i++) sim.update(1 / 60);
  assert.ok(sim.goat.duck > 0);
  assert.equal(sim.brezels, 1);
  assert.equal(sim.lives, 3);
});

test("Prellböcke stehen nur auf den äußeren Spuren", () => {
  const seen = new Set();
  const sim = new Sim(undefined, seeded(6));
  for (let i = 0; i < 60 * 240; i++) {
    sim.lives = 3;
    sim.update(1 / 60);
    for (const e of sim.entities) if (e.kind === "buffer_stop") seen.add(e.lane);
  }
  assert.deepEqual([...seen].sort(), [-1, 1]);
});

test("Das Bäurle holt aus, wirft das Fass und die Ankunft verschiebt sich nicht", () => {
  const log = [];
  let now = 0;
  const sim = quiet(new Sim((type) => log.push([type, now]), seeded(7)));
  const cask = sim.spawn({ type: "obstacle", kind: "cask", lane: 0, d: 60, toss: "aboard" });
  // Liegt schon die ganze Zeit neben dem Gleis und gibt vor, wann das Fass ankommen muss
  const still = sim.spawn({ type: "obstacle", kind: "cask", lane: 1, d: 60 });
  let windup = 0;
  for (; cask.d > 0; now += 1 / 60) {
    sim.goat.invuln = 1;
    sim.update(1 / 60);
    if (!windup && sim.toss.active) windup = now;
  }
  const [thrown] = log.find(([type]) => type === "toss").slice(1);
  assert.ok(Math.abs(thrown - windup - TOSS_WINDUP) < 0.05);
  assert.equal(log.filter(([type]) => type === "thud").length, 3);
  assert.ok(Math.abs(cask.d - still.d) < 0.01);
});

test("Ist die Oma dran, fällt statt des Fasses ein Koffer", () => {
  const sim = quiet(new Sim(undefined, seeded(8)));
  sim.grandma = { active: true, t: 0, thrown: false, thrownAt: 0 };
  const cask = sim.spawn({ type: "obstacle", kind: "cask", lane: 0, d: 32, toss: "aboard" });
  sim.goat.lane = 1;
  for (let i = 0; i < 40; i++) sim.update(1 / 60);
  assert.equal(cask.kind, "suitcase");
  assert.equal(sim.toss.active, false);
});

test("Das große Fass steht in der Mitte und ist zu hoch zum Springen", () => {
  assert.equal(meet("barrel", "obstacle", "jump").sim.lives, 2);
  assert.equal(meet("barrel", "obstacle", null).sim.lives, 2);
  const sim = new Sim(undefined, seeded(9));
  const seen = new Map();
  while (sim.distance < LAP_LENGTH) {
    sim.lives = 3;
    sim.update(1 / 60);
    for (const e of sim.entities) if (e.kind === "barrel") seen.set(e.id, e.lane);
  }
  assert.ok(seen.size >= 10, `nur ${seen.size} große Fässer in Runde 1`);
  assert.deepEqual([...new Set(seen.values())], [0]);
});

test("Nur in der Mitte bleiben reicht nicht", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sim = new Sim(undefined, seeded(seed));
    while (!sim.over && sim.lap < 2) {
      const next = sim.entities.filter((e) => e.type !== "collect" && !e.hit && e.lane === 0 && e.d > 0).sort((a, b) => a.d - b.d)[0];
      if (next && next.d / sim.speed < 0.28) next.type === "high" ? sim.duck() : sim.goat.jump <= 0 && sim.jump();
      sim.update(1 / 60);
    }
    assert.ok(sim.over, `Fahrt ${seed} kommt ohne Ausweichen durch`);
  }
});

test("Die meisten Brezeln liegen außen", () => {
  let outer = 0, middle = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const sim = new Sim(undefined, seeded(seed)), seen = new Set();
    while (sim.distance < LAP_LENGTH) {
      sim.lives = 3;
      sim.update(1 / 60);
      for (const e of sim.entities) if (e.kind === "brezel" && !seen.has(e.id)) {
        seen.add(e.id);
        e.lane === 0 ? middle++ : outer++;
      }
    }
  }
  assert.ok(middle < outer * 0.25, `${middle} in der Mitte, ${outer} außen`);
});

test("Es wird immer schneller und dichter, auch nach Runde 3", () => {
  let speed = 0, rows = 0;
  for (let lap = 0; lap < 5; lap++) {
    const sim = new Sim(undefined, seeded(11));
    sim.distance = lap * LAP_LENGTH;
    sim.lap = lap + 1;
    const start = sim.nextId, seen = new Set();
    for (let i = 0; i < 60 * 240; i++) {
      sim.distance = lap * LAP_LENGTH + 2400;
      sim.lives = 3;
      sim.update(1 / 60);
      for (const e of sim.entities) if (e.type === "obstacle" && e.id >= start) seen.add(e.id);
    }
    assert.ok(sim.speed > speed, `Runde ${lap + 1}: Tempo ${sim.speed}`);
    assert.ok(seen.size > rows, `Runde ${lap + 1}: ${seen.size} Hindernisse nach ${rows}`);
    speed = sim.speed;
    rows = seen.size;
  }
});

test("Die Kombo wächst über ×4 hinaus und fällt bei einem Treffer zurück", () => {
  const sim = quiet(new Sim(undefined, seeded(12)));
  sim.addCombo(41);
  assert.equal(sim.multiplier, 3);
  sim.addCombo(200);
  assert.equal(sim.multiplier, 8);
  sim.damage({}, "");
  assert.equal(sim.multiplier, 1);
});

test("Die Strecke ist fair: ein vorausschauender Spieler kommt weit", () => {
  const laps = [];
  for (let seed = 1; seed <= 30; seed++) {
    const sim = new Sim(undefined, seeded(seed));
    while (!sim.over && sim.lap < 5) {
      autopilot(sim);
      sim.update(1 / 60);
    }
    laps.push(sim.lap);
  }
  const good = laps.filter((l) => l >= 2).length;
  assert.ok(good >= 24, `nur ${good} von 30 Fahrten erreichen Runde 2: ${laps}`);
});

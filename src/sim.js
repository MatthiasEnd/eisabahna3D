/**
 * Spiellogik ohne jede Darstellung: Strecke, Böckle, Spawning, Kollision, Punkte.
 * Alles, was gesehen oder gehört werden soll, wird über `emit(type, data)` gemeldet.
 *
 * Koordinaten: `d` ist der Abstand vor dem Böckle in Metern (0 = Böckle, negativ = vorbei).
 */
import {
  STATIONS, LAP_LENGTH, RAMP_DISTANCE, SPAWN_DISTANCE, SPEED_START, SPEED_MAX, TOSS_WINDUP, TOSS_FOLLOW, TOSS_FLIGHT,
  JUMP_DURATION, JUMP_HEIGHT, DUCK_DURATION, BUFFER_WINDOW, INVULN_TIME, COMBO_STEPS, OBSTACLES, QUOTES, isCovered
} from "./config.js";

const LANES = [-1, 0, 1];
/** Aufschlag und zwei kleine Hüpfer eines geworfenen Fasses: [Sekunden nach dem Wurf, Wucht]. */
const THUDS = [[TOSS_FLIGHT, 1], [TOSS_FLIGHT + 0.3, 0.5], [TOSS_FLIGHT + 0.48, 0.25]];
/** Fallende Kurve von `from` (Anfang) gegen `to`, ohne es je zu erreichen. */
const ease = (from, to, difficulty, rate) => to + (from - to) * Math.exp(-difficulty * rate);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Sim {
  constructor(emit = () => {}, random = Math.random) {
    this.emit = emit;
    this.random = random;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.over = false;
    this.distance = 0;
    this.lap = 1;
    this.stationIndex = 0;
    this.speed = SPEED_START;
    this.score = 0;
    this.scoreFloat = 0;
    this.lives = 3;
    this.brezels = 0;
    this.combo = 0;
    this.multiplier = 1;
    this.brezelStreak = 0;
    this.brezelStreakTimer = 0;
    this.entities = [];
    this.nextId = 1;
    this.lastOpenLanes = LANES;
    this.goat = {
      lane: 0, x: 0, y: 0, lean: 0,
      jump: 0, duck: 0, jumpBuffer: 0, duckBuffer: 0, hop: 0,
      invuln: 0, flash: 0, runPhase: 0
    };
    this.timers = {
      row: 0.2, collect: 0.4, hay: 9, bike: 14, raven: 20 + this.random() * 6,
      grandma: 34 + this.random() * 12, farmer: 7, barrel: 7 + this.random() * 4
    };
    this.grandma = { active: false, t: 0, thrown: false, thrownAt: 0 };
    this.farmer = { active: true, t: 0, dur: 3.4 };
    this.toss = { active: false, t: 0, kind: "cask" };
    this.prefill();
  }

  /** Die ersten Sekunden Strecke sind schon belegt, sonst liefe das Böckle lange ins Leere. */
  prefill() {
    const dt = 1 / 30;
    for (let t = 0; t < 3; t += dt) {
      this.updateSpawns(dt);
      for (const e of this.entities) e.d -= this.speed * dt;
    }
  }

  // --- Abgeleitete Werte -------------------------------------------------

  /** Steigt über alle Runden hinweg und fällt nie zurück. */
  get difficulty() {
    const p = this.distance / RAMP_DISTANCE;
    return p <= 1 ? p : 1 + (p - 1) * 0.45;
  }

  get lapDistance() {
    return this.distance - (this.lap - 1) * LAP_LENGTH;
  }

  get routeProgress() {
    return clamp(this.lapDistance / LAP_LENGTH, 0, 1);
  }

  /** Der Zug zieht bei Tempo etwas davon, damit genug Reaktionszeit bleibt. */
  get wagonDistance() {
    return 17 + (this.speed - SPEED_START) * 0.67;
  }

  pick(list) {
    return list[Math.floor(this.random() * list.length)];
  }

  // --- Eingabe -----------------------------------------------------------

  /** Spurwechsel geht auch im Sprung und beim Ducken. */
  shiftLane(delta) {
    const g = this.goat;
    const next = clamp(g.lane + delta, -1, 1);
    if (this.over || next === g.lane) return false;
    g.lane = next;
    g.lean = delta * 0.3;
    if (g.jump <= 0 && g.duck <= 0) g.hop = 0.18;
    this.emit("shift", { dir: delta });
    return true;
  }

  jump() {
    const g = this.goat;
    if (this.over) return;
    if (g.jump > 0) {
      g.jumpBuffer = BUFFER_WINDOW;
      return;
    }
    g.jump = JUMP_DURATION;
    g.duck = g.hop = g.jumpBuffer = g.duckBuffer = 0;
    this.emit("jump");
  }

  /** In der Luft bricht Ducken den Sprung sofort ab. */
  duck() {
    const g = this.goat;
    if (this.over) return;
    if (g.duck > 0.08) {
      g.duckBuffer = BUFFER_WINDOW;
      return;
    }
    g.duck = DUCK_DURATION;
    g.jump = g.hop = g.jumpBuffer = g.duckBuffer = 0;
    this.emit("duck");
  }

  // --- Schritt -----------------------------------------------------------

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.speed = ease(SPEED_START, SPEED_MAX, this.difficulty, 0.58);
    const step = this.speed * dt;
    this.distance += step;

    this.scoreFloat += step * 0.79 * this.multiplier;
    const whole = Math.floor(this.scoreFloat);
    this.score += whole;
    this.scoreFloat -= whole;

    if (this.brezelStreakTimer > 0 && (this.brezelStreakTimer -= dt) <= 0) this.brezelStreak = 0;

    this.updateRoute();
    this.updateGoat(dt);
    this.updateToss(dt);
    this.updatePassengers(dt);
    this.updateSpawns(dt);
    this.updateEntities(dt);
  }

  updateRoute() {
    const next = STATIONS[this.stationIndex + 1];
    if (next && this.lapDistance >= next.at) {
      this.stationIndex++;
      const last = this.stationIndex === STATIONS.length - 1;
      this.score += (last ? 200 : 100) * this.multiplier;
      this.emit("station", { station: next, index: this.stationIndex, lap: this.lap });
      this.peekFarmer(3.8);
    } else if (this.lapDistance >= LAP_LENGTH) {
      this.lap++;
      this.stationIndex = 0;
      this.emit("lap", { lap: this.lap });
    }
  }

  updateGoat(dt) {
    const g = this.goat;
    g.x += (g.lane - g.x) * (1 - Math.exp(-dt * 14));
    g.lean += (0 - g.lean) * (1 - Math.exp(-dt * 9));
    g.runPhase += dt * (2.5 + this.speed * 0.045);
    for (const key of ["jump", "duck", "hop", "jumpBuffer", "duckBuffer", "invuln", "flash"]) {
      const was = g[key];
      g[key] = Math.max(0, was - dt);
      if (key === "jump" && was > 0 && g.jump === 0) {
        this.emit("land");
        if (g.jumpBuffer > 0) this.jump();
      }
      if (key === "duck" && was > 0 && g.duck === 0 && g.duckBuffer > 0) this.duck();
    }
    g.y =
      g.jump > 0 ? Math.sin((1 - g.jump / JUMP_DURATION) * Math.PI) * JUMP_HEIGHT :
      g.hop > 0 ? Math.sin((g.hop / 0.18) * Math.PI) * 0.28 : 0;
  }

  peekFarmer(dur) {
    if (this.grandma.active || this.toss.active) return;
    this.farmer = { active: true, t: 0, dur };
  }

  /** Fässer in der Mitte wirft das Bäurle vom Wagen. Bis dahin fahren sie unsichtbar mit, der Zeitpunkt der Ankunft bleibt gleich. */
  updateToss(dt) {
    const toss = this.toss, rear = this.wagonDistance;
    if (toss.active && (toss.t += dt) > TOSS_WINDUP + TOSS_FOLLOW) toss.active = false;
    for (const e of this.entities) {
      if (!e.toss) continue;
      if (e.toss === "aboard" && e.d < rear + this.speed * TOSS_WINDUP) {
        if (this.grandma.active) {
          // Die Oma steht im Weg: Statt des Fasses fällt ein Koffer vom Dach
          e.kind = "suitcase";
          e.toss = null;
          continue;
        }
        e.toss = "windup";
        this.farmer.active = false;
        this.toss = { active: true, t: 0, kind: e.kind };
        if (e.kind === "barrel") this.emit("barrel", { quote: this.pick(QUOTES.barrel) });
      } else if (e.toss === "windup" && e.d <= rear) {
        e.toss = "thrown";
        e.flight = 0;
        this.toss.t = Math.max(this.toss.t, TOSS_WINDUP);
        this.emit("toss", { quote: e.kind === "cask" && this.random() < 0.5 ? this.pick(QUOTES.toss) : null });
      } else if (e.toss === "thrown") {
        const before = e.flight;
        e.flight += dt;
        for (const [at, strength] of THUDS) if (before < at && e.flight >= at) this.emit("thud", { entity: e, strength });
      }
    }
  }

  /** Holt das Bäurle gerade aus oder gleich? */
  get tossSoon() {
    return this.toss.active || this.entities.some((e) => (e.toss === "aboard" || e.toss === "windup") && e.d < this.wagonDistance + this.speed * (TOSS_WINDUP + 0.6));
  }

  updatePassengers(dt) {
    const gm = this.grandma;
    if (gm.active) {
      gm.t += dt;
      if (!gm.thrown && gm.t >= 0.85) {
        // Erst werfen, wenn am Aufschlagpunkt kein Bodenhindernis steht: ducken und springen zugleich geht nicht.
        const arrival = this.wagonDistance / 1.15;
        const clear = !this.entities.some((e) => e.type === "obstacle" && Math.abs(e.d - arrival) < 8);
        if (clear) {
          gm.thrown = true;
          gm.thrownAt = gm.t;
          this.spawn({ type: "high", kind: "rolling_pin", lane: this.goat.lane, d: this.wagonDistance });
          this.emit("pinThrown");
        }
      }
      if (gm.thrown ? gm.t > gm.thrownAt + 1.4 : gm.t > 4) {
        gm.active = false;
        this.timers.grandma = 50 + this.random() * 14;
      }
      return;
    }
    if (this.toss.active) return;
    if ((this.timers.grandma -= dt) <= 0 && !this.tossSoon) {
      this.farmer.active = false;
      this.grandma = { active: true, t: 0, thrown: false, thrownAt: 0 };
      this.emit("grandma", { quote: this.pick(QUOTES.grandma) });
      return;
    }
    const f = this.farmer;
    if (f.active) {
      f.t += dt;
      if (f.t >= f.dur) {
        f.active = false;
        this.timers.farmer = 5.5 + this.random() * 4.5;
      }
    } else if ((this.timers.farmer -= dt) <= 0) {
      this.peekFarmer(3.2 + this.random() * 1.1);
      this.emit("whistle");
    }
  }

  // --- Spawning ----------------------------------------------------------

  spawn(e) {
    const entity = { id: this.nextId++, hit: false, collected: false, h: 0, age: 0, ...e };
    this.entities.push(entity);
    return entity;
  }

  updateSpawns(dt) {
    const t = this.timers;
    for (const key of ["row", "collect", "hay", "bike", "raven", "barrel"]) t[key] -= dt;

    if (t.bike <= 0) {
      t.bike = this.trySpawnBike()
        ? ease(16.5, 6.5, this.difficulty, 0.5) + this.random() * 4
        : 0.3;
    }

    if (t.row <= 0) {
      const gap = ease(1.68, 0.68, this.difficulty, 0.85) + this.random() * 0.34;
      // Raben stürzen nicht durch Tunnelwände.
      if (t.raven <= 0 && !isCovered(this.distance + SPAWN_DISTANCE, 45)) {
        this.spawnRaven();
        t.raven = ease(21, 8, this.difficulty, 0.45) + this.random() * 5;
        t.row = gap + 0.2;
      } else {
        this.spawnRow();
        t.row = gap;
      }
    }

    if (t.collect <= 0) {
      this.spawnBrezels();
      t.collect = 1.45 + this.random() * 0.65;
    }

    if (t.hay <= 0) {
      if (this.lives < 3 || this.random() < 0.28) this.spawnHay();
      // Frisches Futter wird mit der Zeit rar
      t.hay = this.lives < 3 ? ease(9, 38, this.difficulty, 0.6) + this.random() * 4 : 14 + this.random() * 6;
    }
  }

  freeLanes(from) {
    const busy = new Set(this.entities.filter((e) => e.d > from).map((e) => e.lane));
    return LANES.filter((l) => !busy.has(l));
  }

  /** Eine Hindernisreihe; mindestens eine von der letzten Lücke aus erreichbare Spur bleibt frei. */
  spawnRow() {
    const difficulty = this.difficulty;
    if (this.timers.barrel <= 0 && this.spawnBarrel()) return;
    if (difficulty > 1 && this.random() < ease(0, 0.2, difficulty - 1, 0.6) && this.spawnWall()) return;
    const count = this.random() < ease(0.04, 0.7, difficulty, 0.5) ? 2 : 1;

    const reachable = LANES.filter((l) => this.lastOpenLanes.some((open) => Math.abs(l - open) <= 1));
    const guaranteed = this.pick(reachable);
    const withBrezels = new Set(
      this.entities.filter((e) => e.type === "collect" && e.d > SPAWN_DISTANCE - 8).map((e) => e.lane)
    );
    const candidates = LANES.filter((l) => l !== guaranteed && !withBrezels.has(l));
    if (!candidates.length) return;
    if (candidates.length > 1 && this.random() < 0.5) candidates.reverse();
    const lanes = candidates.slice(0, count);
    this.lastOpenLanes = LANES.filter((l) => !lanes.includes(l));

    for (const lane of lanes) {
      const r = this.random();
      const kind = lane === 0
        ? (r < 0.56 ? "cask" : "suitcase") // auf dem Gleis des Zuges steht nie ein Prellbock
        : (r < 0.38 ? "cask" : r < 0.74 ? "suitcase" : "buffer_stop");
      this.spawn({ type: "obstacle", kind, lane, d: SPAWN_DISTANCE, toss: lane === 0 && kind === "cask" ? "aboard" : null });
      if (lanes.length === 1 && OBSTACLES[kind].jumpable && this.random() < (lane === 0 ? 0.15 : 0.6)) this.spawnArc(lane);
    }
  }

  /** Das große Fass steht hochkant mitten im Gleis und ist zu hoch zum Springen: Wer in der Mitte läuft, muss zur Seite. */
  spawnBarrel() {
    if (this.entities.some((e) => e.lane === 0 && e.d > SPAWN_DISTANCE - 8)) return false;
    const lanes = [0];
    // Später steht manchmal auch noch eine Seite voll
    if (this.random() < ease(0, 0.6, this.difficulty, 0.4)) {
      const side = this.random() < 0.5 ? -1 : 1;
      if (this.lastOpenLanes.includes(-side) || this.lastOpenLanes.includes(0)) {
        lanes.push(side);
        this.spawn({ type: "obstacle", kind: this.random() < 0.5 ? "cask" : "suitcase", lane: side, d: SPAWN_DISTANCE, toss: null });
      }
    }
    this.spawn({ type: "obstacle", kind: "barrel", lane: 0, d: SPAWN_DISTANCE, toss: "aboard" });
    this.lastOpenLanes = LANES.filter((l) => !lanes.includes(l));
    this.timers.barrel = ease(12, 4.5, this.difficulty, 0.5) + this.random() * 4;
    return true;
  }

  /** Quer über alle Spuren liegt etwas: Ausweichen hilft nicht, aber jedes Stück lässt sich überspringen. */
  spawnWall() {
    if (this.entities.some((e) => e.d > SPAWN_DISTANCE - 10)) return false;
    for (const lane of LANES) {
      const kind = this.random() < 0.5 ? "cask" : "suitcase";
      this.spawn({ type: "obstacle", kind, lane, d: SPAWN_DISTANCE, toss: lane === 0 && kind === "cask" ? "aboard" : null });
    }
    this.lastOpenLanes = LANES;
    this.timers.collect = Math.max(this.timers.collect, 0.6);
    return true;
  }

  /** Brezelbogen, der genau der Sprungkurve über das Hindernis folgt. */
  spawnArc(lane) {
    for (let i = -2; i <= 2; i++) {
      const t = 0.5 + (i * 0.115) / JUMP_DURATION;
      this.spawn({
        type: "collect", kind: "brezel", lane,
        d: SPAWN_DISTANCE + i * 0.115 * this.speed,
        h: Math.sin(t * Math.PI) * JUMP_HEIGHT
      });
    }
    this.timers.collect = Math.max(this.timers.collect, 1);
  }

  /** Der E-Bike-Opa fährt nur außen und nie so, dass er mit einer Reihe alle Spuren sperrt. */
  trySpawnBike() {
    const meet = SPAWN_DISTANCE / 1.26;
    const near = this.entities.filter((e) => e.type !== "collect" && Math.abs(e.d - meet) < 14);
    const blocked = new Set(near.map((e) => e.lane));
    const lanes = [-1, 1].filter((lane) =>
      !this.entities.some((e) => e.lane === lane && e.d > meet - 6) &&
      new Set([...blocked, lane]).size < 3 && !near.some((e) => e.type === "high")
    );
    if (!lanes.length) return false;
    const lane = this.pick(lanes);
    this.spawn({ type: "obstacle", kind: "bicyclist", lane, d: SPAWN_DISTANCE });
    this.lastOpenLanes = [0, -lane];
    this.timers.row = Math.max(this.timers.row, 0.72);
    this.emit("bike");
    return true;
  }

  spawnRaven() {
    const free = this.freeLanes(SPAWN_DISTANCE - 9);
    const lane = free.includes(this.goat.lane) && this.random() < 0.52 ? this.goat.lane
      : free.length ? this.pick(free) : this.goat.lane;
    this.spawn({ type: "high", kind: "raven", lane, d: SPAWN_DISTANCE });
    this.lastOpenLanes = LANES;
    this.emit("raven");
  }

  spawnBrezels() {
    const free = this.freeLanes(SPAWN_DISTANCE - 13);
    // Das meiste liegt außen, wer nur in der Mitte läuft, geht fast leer aus
    const outer = free.filter((l) => l !== 0);
    if (!free.length || (!outer.length && this.random() > 0.3)) return;
    const start = outer.length && this.random() < 0.88 ? this.pick(outer) : this.pick(free);
    const neighbours = free.filter((l) => Math.abs(l - start) === 1);
    const diagonal = this.random() < 0.25 && neighbours.length > 0;
    const end = diagonal ? this.pick(neighbours) : start;
    const count = diagonal ? 4 + Math.floor(this.random() * 2) : 4 + Math.floor(this.random() * 3);
    for (let i = 0; i < count; i++) {
      this.spawn({
        type: "collect", kind: "brezel",
        lane: i < Math.ceil(count / 2) ? start : end,
        d: SPAWN_DISTANCE + i * 3
      });
    }
  }

  spawnHay() {
    const free = this.freeLanes(SPAWN_DISTANCE - 14);
    if (free.length) this.spawn({ type: "collect", kind: "hay", lane: this.pick(free), d: SPAWN_DISTANCE });
  }

  // --- Bewegung & Kollision ----------------------------------------------

  updateEntities(dt) {
    const g = this.goat;
    for (const e of this.entities) {
      const factor = e.kind === "bicyclist" ? 1.26 : e.kind === "rolling_pin" ? 1.15 : 1;
      e.age += dt;
      e.d -= this.speed * factor * dt;
      if (e.hit || e.collected || Math.abs(g.x - e.lane) >= 0.44) continue;

      if (e.type === "collect") this.checkCollect(e);
      else if (e.type === "high") this.checkHigh(e);
      else this.checkObstacle(e);
      if (this.over) return;
    }
    this.entities = this.entities.filter((e) => e.d > -9 && !e.collected);
  }

  checkCollect(e) {
    const g = this.goat;
    if (Math.abs(e.d) > 1.15 || Math.abs(g.y - e.h) > 1.05) return;
    e.collected = true;
    let points = 0;
    let quote = null;
    if (e.kind === "brezel") {
      this.brezels++;
      points = 10 * this.multiplier;
      this.emit("brezel", { streak: this.brezelStreak, entity: e, points });
      this.brezelStreak = Math.min(7, this.brezelStreak + 1);
      this.brezelStreakTimer = 1.1;
      this.addCombo(1);
    } else if (this.lives < 3) {
      this.lives++;
      quote = this.pick(QUOTES.hayHeal);
      this.emit("heal", { quote, entity: e });
    } else {
      points = 50 * this.multiplier;
      this.addCombo(2);
      this.emit("hay", { entity: e, points });
    }
    this.score += points;
  }

  checkHigh(e) {
    if (Math.abs(e.d) > 0.95) return;
    e.hit = true;
    if (this.goat.duck > 0.05) {
      this.reward("Duck!", e.kind === "raven" ? 25 : 20, e);
    } else {
      this.damage(e, this.pick(e.kind === "raven" ? QUOTES.raven : QUOTES.rollingPin));
    }
  }

  checkObstacle(e) {
    const spec = OBSTACLES[e.kind];
    const g = this.goat;
    if (Math.abs(e.d) <= spec.halfDepth) {
      if (spec.jumpable && g.y > spec.clear) {
        e.cleared = true;
        return;
      }
      if (e.cleared && e.d < 0) return; // beim Landen hinter dem Hindernis nicht mehr hängen bleiben
      e.hit = true;
      const quote = e.kind === "bicyclist" ? this.pick(QUOTES.bicyclist)
        : g.jump > 0.08 && !spec.jumpable && e.kind !== "bicyclist" ? "Zu hoch!" : this.pick(QUOTES.hit);
      this.damage(e, quote);
    } else if (e.cleared && e.d < 0) {
      e.hit = true;
      this.reward("Hopp!", 15, e);
    }
  }

  reward(label, base, entity) {
    const points = base * this.multiplier;
    this.score += points;
    this.emit("dodge", { label, points, entity });
    this.addCombo(entity.lane === 0 ? 1 : 2);
  }

  damage(entity, quote) {
    const g = this.goat;
    if (g.invuln > 0) return;
    this.lives--;
    this.combo = 0;
    this.multiplier = 1;
    this.brezelStreak = 0;
    g.invuln = INVULN_TIME;
    g.flash = 0.35;
    this.emit("hit", { entity, quote });
    if (this.lives <= 0) {
      this.over = true;
      this.emit("over");
    }
  }

  addCombo(amount) {
    this.combo += amount;
    const next = 1 + COMBO_STEPS.filter((at) => this.combo >= at).length;
    if (next > this.multiplier) {
      this.multiplier = next;
      this.emit("combo", { multiplier: next });
    }
  }
}

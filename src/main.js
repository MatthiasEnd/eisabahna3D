/** Verbindet Spiellogik, 3D-Ansicht, Ton, Eingabe und Menüs. */
import { Sim } from "./sim.js";
import { View, QUALITY_LEVELS, MAX_LOAD } from "./gfx/view.js";
import { SoundEngine } from "./audio.js";
import { prepare, shareResult } from "./share.js";
import { STATIONS, LAP_LENGTH, HIGHSCORE_KEY, QUALITY_KEY, LOAD_KEY, CALM_KEY, SPEED_START } from "./config.js";

const $ = (id) => document.getElementById(id);
const show = (el, on = true) => el.classList.toggle("hidden", !on);
const GOOD = "#2f5734", GOLD = "#a06a10", BAD = "#9b3124";
const QUALITY_NAMES = { auto: "Auto", high: "Hoch", medium: "Mittel", low: "Niedrig" };

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Privatmodus */ } }
};

function pickQuality() {
  const saved = store.get(QUALITY_KEY);
  if (QUALITY_LEVELS.includes(saved)) return saved;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return touch || (navigator.hardwareConcurrency || 4) <= 4 ? "medium" : "high";
}

/** Sparstufe der letzten Tage, damit ein schwaches Gerät nicht jedes Mal neu ruckelt. Nach einer Woche wird frisch gemessen. */
const WEEK = 7 * 24 * 3600 * 1000;
function savedLoad(quality) {
  const [level, at, tier] = (store.get(LOAD_KEY) || "").split(":");
  return tier === quality && Date.now() - at < WEEK ? Math.min(MAX_LOAD, +level || 0) : 0;
}

/** Ohne eigene Wahl gilt, was im Betriebssystem unter „Bewegung reduzieren“ steht. */
function prefersCalm() {
  const saved = store.get(CALM_KEY);
  return saved === null ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : saved === "1";
}

class Game {
  constructor() {
    this.mode = "title"; // title | playing | paused | finale | ended
    this.best = parseInt(store.get(HIGHSCORE_KEY) || "0", 10) || 0;
    this.sound = new SoundEngine();
    this.sound.onStateChange = () => this.syncSound();
    this.sim = new Sim((type, data) => this.onEvent(type, data));
    this.quality = pickQuality();
    this.view = new View($("game-canvas"), this.quality);
    this.view.setLoad(savedLoad(this.quality));
    this.view.setCalm(prefersCalm(), true);
    this.sim.timers.grandma = Infinity; // die Oma kommt erst während der Fahrt
    this.titleDistance = 0;
    this.last = 0;
    this.frames = { time: 0, count: 0, slow: 0, steady: 0, before: 0, stuck: 0 };

    this.routeDots = [...STATIONS.map((s) => s.at), LAP_LENGTH].map((at) => {
      const dot = document.createElement("span");
      dot.className = "route-dot";
      $("route-stops").appendChild(dot);
      return { dot, at: at / LAP_LENGTH };
    });
    this.updateHighscore();
    this.bindMenus();
    this.bindInput();
    this.syncSound();
    this.syncVolumes();
    this.tick = this.tick.bind(this);
    this.view.update(0.001, this.sim, "title", this.titleDistance, SPEED_START);
    this.view.render();
    $("btn-start").disabled = false;
    $("btn-start").textContent = "Abfahrt!";
    requestAnimationFrame(this.tick);
    this.buildAhead();
  }

  /** Die übrigen Orte entstehen nach und nach hinter dem Startmenü, damit das Spiel sofort bereit ist. */
  buildAhead() {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
    setTimeout(() => idle(() => {
      if (this.view.places.buildNext(this.mode === "title" ? this.titleDistance : this.sim.distance)) this.buildAhead();
    }), this.mode === "title" ? 16 : 120);
  }

  // --- Ablauf --------------------------------------------------------------

  start() {
    this.sound.unlock(() => this.syncSound());
    this.sim.reset();
    this.view.reset();
    this.mode = "playing";
    this.record = false;
    for (const id of ["overlay-start", "overlay-controls", "overlay-settings", "overlay-pause", "overlay-end", "share-feedback"]) show($(id), false);
    show($("hud"));
    this.updateHud();
    this.banner(STATIONS[0].name, STATIONS[0].verse);
    this.sound.playDepartureWhistle();
    this.sound.startMusic(0.45);
    this.sound.setTempoFactor(1);
  }

  togglePause() {
    if (this.mode === "playing") {
      this.mode = "paused";
      show($("overlay-pause"));
      this.sound.startMenuMusic(0.42);
    } else if (this.mode === "paused") {
      this.mode = "playing";
      show($("overlay-pause"), false);
      show($("overlay-settings"), false);
      this.sound.playDepartureWhistle();
      this.sound.startMusic(0.45);
    }
  }

  tick(ts) {
    requestAnimationFrame(this.tick);
    const raw = (ts - (this.last || ts)) / 1000;
    this.last = ts;
    this.watchFrameRate(raw);
    this.step(Math.min(0.05, Math.max(0.001, raw)));
    this.view.render();
  }

  step(dt) {
    if (this.mode === "paused") return;
    let distance = this.sim.distance, speed = this.sim.speed;
    if (this.mode === "title") {
      this.titleDistance += SPEED_START * 0.75 * dt;
      distance = this.titleDistance;
      speed = SPEED_START * 0.75;
      this.sim.goat.runPhase += dt * 2.5;
      this.sim.updatePassengers(dt);
    } else if (this.mode === "playing") {
      this.sim.update(dt);
      distance = this.sim.distance;
      speed = this.sim.speed;
      this.sound.setTempoFactor(0.96 + Math.min(0.42, this.sim.difficulty * 0.16));
      this.updateHud();
    } else {
      speed = 0;
    }
    const event = this.view.update(dt, this.sim, this.mode, distance, speed);
    if (event === "impact") this.popup("KLATSCH!", BAD, this.view.project(this.view.goat.head.position));
    if (this.mode === "finale" && this.view.finale.t > 2.1) this.showEnd();
  }

  /** Läuft es dauerhaft zäh, spart das Spiel stufenweise an der Grafik, bis es flüssig ist. */
  watchFrameRate(dt) {
    if (dt <= 0 || dt > 0.5 || document.hidden || this.mode === "paused") return;
    const f = this.frames;
    f.time += dt;
    f.count++;
    if (Math.abs(dt - 1 / 30) < 0.003) f.steady++;
    if (f.time < 1.5) return;
    const rate = f.count / f.time, capped = f.steady > f.count * 0.9;
    f.slow = rate < 45 ? f.slow + 1 : 0;
    // Einzelne Ruckler (Laden, Shader übersetzen) zählen nicht
    if (f.slow >= 2) {
      f.slow = 0;
      // Exakt 30 Bilder, und Sparen ändert nichts: Dann bremst der Stromsparmodus, nicht die Grafik
      f.stuck = capped && rate < f.before * 1.05 ? f.stuck + 1 : 0;
      f.before = rate;
      if (f.stuck < 2 && this.view.load < MAX_LOAD) {
        this.view.setLoad(this.view.load + 1);
        store.set(LOAD_KEY, `${this.view.load}:${Date.now()}:${this.quality}`);
      }
    }
    f.time = f.count = f.steady = 0;
  }

  // --- Ereignisse der Spiellogik ---------------------------------------------

  onEvent(type, data = {}) {
    if (this.mode === "title") return; // Vorschau hinter dem Startmenü bleibt stumm
    const s = this.sound;
    this.view.onEvent(type, data, this.sim);
    const at = (h) => this.view.project(this.view.goatPoint(h));
    switch (type) {
      case "shift": s.playShift(); break;
      case "jump": s.playHop(); break;
      case "duck": s.playDuck(); break;
      case "whistle": s.playWhistle(false); break;
      case "bike": s.playBikeBell(); break;
      case "raven": s.playRavenCaw(true); break;
      case "pinThrown": s.playRollingPinThrow(); break;
      case "toss":
        s.playRollingPinThrow();
        if (data.quote) this.popup(data.quote, GOLD, this.wagonPoint());
        break;
      case "barrel":
        s.playWhistle(true);
        this.popup(data.quote, BAD, this.wagonPoint());
        break;
      case "thud": s.playCaskThud(data.strength); break;
      case "grandma": s.playGrandmaScold(); this.popup(data.quote, BAD, this.wagonPoint()); break;
      case "brezel":
        s.playBrezel(data.streak);
        if (this.sim.brezels % 2 === 1 || data.streak >= 3) this.popup(`+${data.points}`, GOOD, at(2.4));
        break;
      case "heal": s.playHeal(); this.popup(data.quote, GOOD, at(2.5)); break;
      case "hay": s.playCollect("hay"); this.popup(`Fuader! +${data.points}`, GOLD, at(2.5)); break;
      case "dodge": s.playCollect("pretzel"); this.popup(`${data.label} +${data.points}`, GOOD, at(2.7)); break;
      case "combo": this.popup(`Kombo ×${data.multiplier}!`, GOLD, at(3.3)); break;
      case "hit":
        if (data.entity.kind === "bicyclist") s.playBikeBell();
        if (data.entity.kind === "raven") s.playRavenCaw(false);
        if (data.entity.type === "high") s.playBonk();
        else s.playHit();
        this.popup(data.quote, BAD, at(2.8));
        break;
      case "station": s.playStation(); this.banner(data.station.name, data.station.verse); break;
      case "lap": this.banner(`Runde ${data.lap} · ${STATIONS[0].name}`, "„Oifach weiterfahre – ’s Böckle hält durch!“"); break;
      case "over":
        this.mode = "finale";
        s.stopMusic();
        s.playFinale();
        this.record = this.sim.score > this.best;
        if (this.record) {
          this.best = this.sim.score;
          store.set(HIGHSCORE_KEY, String(this.best));
        }
        this.updateHud();
        break;
    }
  }

  // --- Anzeige -----------------------------------------------------------------

  /** Über der hinteren Bühne des Zuges, in Bildschirmpixeln. */
  wagonPoint() {
    return this.view.project(this.view.goatPoint().set(0, 5.4, this.view.train.root.position.z));
  }

  popup(text, color, { x, y }) {
    const el = document.createElement("div");
    el.className = "popup";
    el.textContent = text;
    el.style.setProperty("--tone", color);
    $("popups").appendChild(el);
    const half = el.offsetWidth / 2 + 10;
    el.style.left = `${Math.max(half, Math.min(this.view.width - half, x))}px`;
    el.style.top = `${y}px`;
    setTimeout(() => el.remove(), 950);
  }

  banner(title, verse) {
    const el = $("station-banner");
    $("banner-title").textContent = title;
    $("banner-verse").textContent = verse;
    show(el);
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => show(el, false), 2800);
  }

  updateHud() {
    const s = this.sim, set = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
    set("hud-score", String(s.score));
    set("hud-brezels", String(s.brezels));
    set("hud-mult", `×${s.multiplier}`);
    show($("hud-mult"), s.multiplier > 1);
    set("hud-lives", "♦".repeat(s.lives) + "◇".repeat(3 - s.lives));
    const pct = s.routeProgress, name = STATIONS[s.stationIndex].name;
    $("route-fill").style.width = $("route-goat").style.left = `${pct * 100}%`;
    set("hud-station-name", s.lap > 1 ? `Runde ${s.lap} · ${name}` : name);
    for (const { dot, at } of this.routeDots) dot.classList.toggle("reached", pct >= at - 0.004);
  }

  updateHighscore() {
    $("start-highscore").textContent = `Dein Rekord: ${this.best} Punkte`;
    show($("start-highscore"), this.best > 0);
  }

  get result() {
    const s = this.sim;
    return { score: s.score, brezels: s.brezels, station: STATIONS[s.stationIndex].name, lap: s.lap, bestScore: this.best, isNewRecord: this.record };
  }

  showEnd() {
    this.mode = "ended";
    const s = this.sim, name = STATIONS[s.stationIndex].name, next = STATIONS[s.stationIndex + 1];
    const round = s.lap > 1 ? `Runde ${s.lap} · ` : "";
    $("end-badge").textContent = round + (next ? `Liegen geblieben vor ${next.name}` : `Hinter ${name} liegen geblieben`);
    $("end-title").textContent = "Nor no Kopf ond Soil!";
    $("end-score").textContent = String(s.score);
    $("end-station").textContent = name;
    $("end-items").textContent = String(s.brezels);
    $("end-best").textContent = String(this.best);
    show($("hud"), false);
    show($("station-banner"), false);
    show($("overlay-end"));
    this.updateHighscore();
    this.sound.startMenuMusic(0.62);
    prepare(this.result).catch(() => {});
  }

  async share() {
    const btn = $("btn-share"), info = $("share-feedback"), label = btn.textContent;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "Erstell Bild…";
    show(info, false);
    let status = "error";
    try {
      ({ status } = await shareResult(this.result));
    } catch (err) {
      console.error(err);
    }
    btn.disabled = false;
    btn.textContent = label;
    info.textContent = {
      shared: "Ergebnis geteilt!", downloaded_copied: "Bild gespeichert & Text kopiert!", downloaded: "Bild gespeichert!",
      error: "Teila hat grad net klappt."
    }[status] || "";
    show(info, info.textContent !== "");
    clearTimeout(this.shareTimer);
    this.shareTimer = setTimeout(() => show(info, false), 3600);
  }

  // --- Ton -----------------------------------------------------------------------

  ensureMusic() {
    if (this.sound.muted) return;
    if (this.mode === "playing") {
      if (!this.sound.playing || this.sound.track !== "game") this.sound.startMusic(0.06);
    } else if (this.mode !== "finale") {
      this.sound.startMenuMusic({ title: 0.68, paused: 0.42, ended: 0.62 }[this.mode]);
    }
  }

  get needsUnlock() {
    return !this.sound.unlocked || (this.sound.ctx && this.sound.ctx.state !== "running");
  }

  unlockSound() {
    this.sound.unlock(() => {
      this.ensureMusic();
      this.syncSound();
    }, true);
  }

  toggleMute() {
    // Solange der Browser den Ton noch sperrt, schaltet der Knopf frei statt stumm.
    if (this.needsUnlock) {
      this.sound.setMuted(false);
      this.unlockSound();
    } else {
      this.sound.toggleMute();
      this.ensureMusic();
    }
    this.syncSound();
  }

  syncSound() {
    const s = this.sound, locked = !s.muted && !s.unlocked, btn = $("btn-mute");
    $("btn-mute-img").src = `assets/ui/btn_sound_${s.isAudible() ? "on" : "off"}.webp`;
    btn.classList.toggle("sound-needs-unlock", locked);
    btn.title = locked ? "Klicken für Ton" : s.muted ? "Ton einschalten" : "Ton ausschalten";
    btn.setAttribute("aria-label", btn.title);
    $("btn-settings-mute").textContent = s.muted ? "Ton: Aus" : "Ton: An";
  }

  syncVolumes() {
    for (const [key, value] of [["music", this.sound.musicVolume], ["sfx", this.sound.sfxVolume]]) {
      const pct = Math.round(value * 100);
      $(`slider-${key}`).value = String(pct);
      $(`val-${key}`).textContent = `${pct}%`;
    }
  }

  // --- Menüs & Eingabe --------------------------------------------------------------

  bindMenus() {
    const click = (id, fn) => $(id).addEventListener("click", (e) => {
      e.currentTarget.blur();
      fn();
    });
    click("btn-start", () => this.start());
    click("btn-restart", () => this.start());
    click("btn-restart-pause", () => this.start());
    click("btn-share", () => this.share());
    click("btn-mute", () => this.toggleMute());
    click("btn-settings-mute", () => this.toggleMute());
    click("btn-pause", () => this.togglePause());
    click("btn-resume", () => this.togglePause());

    const home = () => (this.mode === "paused" ? "overlay-pause" : "overlay-start");
    const open = (id) => () => { show($(home()), false); show($(id)); };
    this.closeSubmenu = () => {
      const sub = ["overlay-controls", "overlay-settings"].map($).find((el) => !el.classList.contains("hidden"));
      if (!sub) return false;
      show(sub, false);
      show($(home()));
      return true;
    };
    click("btn-open-controls", open("overlay-controls"));
    click("btn-open-settings", open("overlay-settings"));
    click("btn-pause-settings", open("overlay-settings"));
    for (const id of ["btn-controls-back", "btn-controls-ok", "btn-settings-back"]) click(id, this.closeSubmenu);

    for (const [key, setter] of [["music", "setMusicVolume"], ["sfx", "setSfxVolume"]]) {
      $(`slider-${key}`).addEventListener("input", (e) => {
        this.sound[setter](Number(e.target.value) / 100);
        $(`val-${key}`).textContent = `${e.target.value}%`;
      });
    }

    const calm = $("btn-settings-calm");
    const syncCalm = () => {
      calm.textContent = this.view.calm ? "An" : "Aus";
      calm.setAttribute("aria-pressed", String(this.view.calm));
    };
    syncCalm();
    click("btn-settings-calm", () => {
      this.view.setCalm(!this.view.calm);
      store.set(CALM_KEY, this.view.calm ? "1" : "0");
      syncCalm();
    });

    let quality = store.get(QUALITY_KEY) || "auto";
    $("btn-quality").textContent = QUALITY_NAMES[quality] || "Auto";
    click("btn-quality", () => {
      const order = Object.keys(QUALITY_NAMES);
      quality = order[(order.indexOf(quality) + 1) % order.length];
      store.set(QUALITY_KEY, quality);
      store.set(LOAD_KEY, "");
      $("btn-quality").textContent = QUALITY_NAMES[quality];
      show($("quality-hint"));
    });
  }

  bindInput() {
    const wake = (e) => {
      if (!e.target.closest?.("#btn-mute") && this.needsUnlock) this.unlockSound();
    };
    for (const type of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(type, wake, { passive: true });

    const resize = () => this.view.resize();
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", () => setTimeout(resize, 120));
    window.visualViewport?.addEventListener("resize", resize);

    const visible = () => {
      if (document.hidden && this.mode === "playing") this.togglePause();
      this.sound.handleVisibilityChange(document.hidden);
      this.syncSound();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", visible);
    window.addEventListener("focus", visible);
    window.addEventListener("blur", () => this.mode === "playing" && this.togglePause());

    const keys = {
      ArrowLeft: () => this.sim.shiftLane(-1), KeyA: () => this.sim.shiftLane(-1),
      ArrowRight: () => this.sim.shiftLane(1), KeyD: () => this.sim.shiftLane(1),
      ArrowUp: () => this.sim.jump(), KeyW: () => this.sim.jump(), Space: () => this.sim.jump(),
      ArrowDown: () => this.sim.duck(), KeyS: () => this.sim.duck()
    };
    window.addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Escape" && this.closeSubmenu()) return;
      if (e.code === "KeyM") this.toggleMute();
      else if (e.code === "KeyP" || e.code === "Escape") this.togglePause();
      else if (this.mode === "playing" && keys[e.code]) {
        e.preventDefault();
        keys[e.code]();
      } else if ((e.code === "Space" || e.code === "Enter") && !e.target.closest?.("button, input")) {
        const sub = ["overlay-controls", "overlay-settings"].some((id) => !$(id).classList.contains("hidden"));
        if (sub) return;
        e.preventDefault();
        if (this.mode === "paused") this.togglePause();
        else if (this.mode === "title" || this.mode === "ended") this.start();
      }
    });

    // Wischen wirkt sofort; nach einer Geste darf derselbe Finger gleich die nächste machen.
    const canvas = $("game-canvas");
    let touch = null;
    canvas.addEventListener("pointerdown", (e) => {
      if (this.mode === "playing") touch = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!touch || touch.id !== e.pointerId || this.mode !== "playing") return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (touch.used ? 46 : 26)) return;
      if (Math.abs(dx) >= Math.abs(dy)) this.sim.shiftLane(Math.sign(dx));
      else if (dy < 0) this.sim.jump();
      else this.sim.duck();
      touch = { ...touch, x: e.clientX, y: e.clientY, used: true };
    });
    canvas.addEventListener("pointerup", (e) => {
      if (touch && !touch.used && this.mode === "playing") {
        const rel = e.clientX / this.view.width, lane = rel < 0.34 ? -1 : rel > 0.66 ? 1 : 0;
        if (lane === this.sim.goat.lane) this.sim.jump();
        else this.sim.shiftLane(Math.sign(lane - this.sim.goat.lane));
      }
      touch = null;
    });
    canvas.addEventListener("pointercancel", () => { touch = null; });
  }
}

// Bahnhofsschilder werden mit der Schmuckschrift gemalt, deshalb erst die Schrift laden.
async function boot() {
  try {
    await Promise.race([document.fonts.load('700 40px "Cinzel"'), new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* Ersatzschrift genügt */ }
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try {
    window.game = new Game();
  } catch (err) {
    console.error(err);
    $("btn-start").textContent = "Koi 3D möglich";
    document.querySelector("#overlay-start .subtitle").textContent = "Der Browser onderstützt leider koi WebGL 2. Probier’s mit em aktuella Chrome, Firefox oder Safari.";
  }
}
boot();

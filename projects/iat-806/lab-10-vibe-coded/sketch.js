// IAT 806 · Lab 10 · vibe coding fun
// ------------------------------------------------------------
// The lab's creatures, with everything turned up.
// The three ideas are still the same:
//
//   1. STATES        → the STATES list and the switch in update()
//   2. TARGET        → draw() decides what each creature reacts to
//   3. PERSONALITIES → personalities.js
//
// gas.js is the fart simulation, sound.js makes the noises,
// orchestra.js is exactly what it sounds like.
// The images were rendered with the scripts in tools/.
// ------------------------------------------------------------

const STATES = {
  wandering: "wandering",
  chasing: "chasing",
  fleeing: "fleeing",
  farting: "farting",
  pooping: "pooping",
  disgusted: "disgusted",
  hungry: "hungry", // smelled the beans
  rocket: "rocket", // ate the beans
  flying: "flying", // blown up
  flushed: "flushed", // went down the toilet
  performing: "performing", // in the orchestra
};

const W = 1200;
const H = 750;
const HOW_MANY = 17;
const TILT = 0.67; // the camera looks down at 42 degrees, so the ground is squashed
const SPRITE = 232; // size of one picture in the sprite sheets
const DIRECTIONS = 16;
const TOILET = { x: 640, y: 150 };
const OUTHOUSE = { x: 165, y: 235 };
const BUSY = new Set(["farting", "pooping", "rocket", "flying", "flushed", "performing"]);

const images = {};
let creatures = [];
let poops = [];
let plants = [];
let beans = [];
let sparks = [];
let gas, gasView, sound, orchestra, orchestraButton;
let layer; // the creatures are drawn here first, so the night can darken them
let night = 0;
let wantNight = false;
let matchLit = false;
let flushing = 0;
let shake = 0;
let flash = 0;
let lastBoom = 0;
let calm = false; // the viewer asked for less motion
let started = false;
let counts = { farts: 0, poops: 0, booms: 0 };

async function setup() {
  const holder = document.getElementById("sketch-holder");
  const canvas = createCanvas(W, H);
  canvas.parent(holder);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.elt.style.width = "100%";
  canvas.elt.style.height = "auto";
  canvas.elt.style.touchAction = "manipulation";
  calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  background(18, 26, 14);
  fill(220);
  textAlign(CENTER);
  textSize(22);
  text("digesting...", W / 2, H / 2);

  const files = { day: "day.jpg", night: "night.jpg" };
  for (const s of ["brave", "timid", "fiber", "unicorn", "poop", "poop-gold", "beans", ...PLANTS]) files[s] = s + ".webp";
  await Promise.all(
    Object.entries(files).map(([name, file]) => {
      const img = new Image();
      img.src = "assets/" + file;
      images[name] = img;
      return img.decode();
    }),
  );

  gas = new Gas(W, H, 8);
  gasView = new GasView(gas, 760, 480);
  sound = new Sound();
  orchestra = new Orchestra();
  layer = document.createElement("canvas");
  layer.width = W * pixelDensity();
  layer.height = H * pixelDensity();

  for (let i = 0; i < HOW_MANY; i++) {
    creatures.push(new Creature(random(220, W - 120), random(290, H - 90), randomPersonality()));
  }
  // at least one of each of the interesting ones
  creatures[0].become(new Unicorn());
  creatures[1].become(new HighFiber());
  buttons(holder);
  started = true;
}

function draw() {
  if (!started) return;
  const ctx = drawingContext;
  night += ((wantNight ? 1 : 0) - night) * 0.04;

  simulate();

  // the mouse is the normal target, as long as it's on the canvas
  const mouse = { x: mouseX, y: mouseY };
  const mouseHere = mouseX > 0 && mouseX < W && mouseY > 0 && mouseY < H && (mouseX || mouseY);

  for (const c of creatures) {
    let target = mouseHere ? mouse : { x: -9999, y: -9999 };
    if (!BUSY.has(c.state)) {
      // TARGET: the closest smell wins, then beans, then the mouse
      const yuck = closest(c, [
        ...creatures.filter((o) => o !== c && o.state === STATES.farting && o.personality.fart_kind === "gas" && near(c, o, 80 + 40 * o.personality.fart_power)),
        ...poops.filter((p) => near(c, p, p.size * 1.4)),
        ...(gas.smell(c.x, c.y - c.size * 0.4) > 0.3 ? [gas.source(c.x, c.y)] : []),
      ]);
      const food = closest(c, beans);
      if (yuck && c.state !== STATES.fleeing) {
        target = yuck;
        c.enter(STATES.disgusted);
      } else if (food && c.state !== STATES.fleeing) {
        target = food;
        c.enter(STATES.hungry);
      } else if (c.state === STATES.disgusted || c.state === STATES.hungry) {
        c.enter(STATES.wandering);
      }
    }
    c.update(target);
  }
  separate();

  // poop turns into plants
  for (const p of poops) {
    if (p.should_dissapear() && !p.gone) plants.push(new Plant(p.x, p.y));
  }
  poops = poops.filter((p) => !p.should_dissapear());
  plants = plants.filter((p) => !p.gone).slice(-40);
  beans = beans.filter((b) => b.servings > 0 && !b.gone);

  if (orchestra.update(sound)) finale();
  sound.mood(night, orchestra.playing);
  if (orchestraButton) {
    orchestraButton.textContent = orchestra.playing ? "stop orchestra (o)" : "orchestra (o)";
    orchestraButton.style.background = orchestra.playing ? "#a3302a" : "#2c3a1c";
  }

  paint(ctx, mouse);
}

// ---------- the air ----------

function simulate() {
  const moved = Math.hypot(mouseX - pmouseX, mouseY - pmouseY);
  if (moved > 0.5 && moved < 300) {
    gas.stir(mouseX, mouseY, 55, (mouseX - pmouseX) * 0.16, (mouseY - pmouseY) * 0.16);
  }
  if (matchLit) {
    const tip = matchTip();
    gas.ignite(tip.x, tip.y, 13, 0.9);
  }
  if (flushing > 0) {
    flushing--;
    gas.flush(TOILET.x, TOILET.y, 420, 0.16 * Math.min(1, flushing / 40));
    for (const thing of [...poops, ...plants, ...beans]) {
      const d = Math.hypot(thing.x - TOILET.x, thing.y - TOILET.y);
      if (d > 330) continue;
      const a = Math.atan2(thing.y - TOILET.y, thing.x - TOILET.x) + 0.035;
      const r = d * 0.972 - 0.8;
      thing.x = TOILET.x + Math.cos(a) * r;
      thing.y = TOILET.y + Math.sin(a) * r;
      thing.shrink = constrain(d / 90, 0.1, 1);
      if (d < 26) {
        thing.gone = true;
        sound.plop(thing.x);
      }
    }
  }
  gas.step();

  // things that burn
  if (gas.burned > 3 && millis() - lastBoom > 260) {
    lastBoom = millis();
    const power = constrain(gas.burned / 60, 0.08, 1);
    if (power > 0.2) counts.booms++;
    sound.boom(W / 2, power);
    if (!calm) {
      shake = Math.max(shake, 26 * power);
      flash = Math.max(flash, power * 0.5);
    }
  }
  shake *= 0.9;
  flash *= 0.86;
}

function matchTip() {
  return { x: mouseX, y: mouseY - 6 };
}

// ---------- the creatures ----------

class Creature {
  constructor(x, y, personality) {
    this.x = x;
    this.y = y;
    this.z = 0; // height above the ground
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.seed = random(1000);
    this.heading = random(TWO_PI); // where the body points
    this.spin = 0;
    this.steps = random(10);
    this.squash = 0;
    this.squashSpeed = 0;
    this.soot = 0;
    this.sick = 0;
    this.bloat = 0;
    this.scale = 1;
    this.state = STATES.wandering;
    this.since = millis();
    this.personality = personality;
  }

  get size() {
    return this.personality.size * (1 + 0.35 * this.bloat);
  }

  get age() {
    return (millis() - this.since) / 1000;
  }

  enter(state) {
    if (this.state === state) return;
    this.state = state;
    this.since = millis();
  }

  become(personality) {
    this.personality = personality;
    this.squashSpeed = 0.25;
  }

  walkTo(target, speed, stop = 0) {
    const d = Math.hypot(target.x - this.x, target.y - this.y);
    if (d < stop) return;
    const f = Math.min(1, (d - stop) / 30) * speed * 0.16;
    this.vx += ((target.x - this.x) / d) * f;
    this.vy += ((target.y - this.y) / d) * f;
  }

  walkFrom(target, speed, wiggle = 0) {
    // the pull to the middle keeps them from getting stuck on the edge
    const a = Math.atan2(this.y - target.y, this.x - target.x) + wiggle;
    const edge = Math.max(Math.abs(this.x - 620) / 520, Math.abs(this.y - 470) / 250);
    const home = Math.max(0, edge - 0.75) * 2.2;
    this.vx += (Math.cos(a) + ((620 - this.x) / 520) * home) * speed * 0.16;
    this.vy += (Math.sin(a) + ((470 - this.y) / 250) * home) * speed * 0.16;
  }

  update(target) {
    const d = Math.hypot(target.x - this.x, target.y - this.y);
    let face = null; // where to look. null means: where I'm going

    switch (this.state) {
      case STATES.wandering: {
        const a = noise(this.seed, frameCount * 0.004) * TWO_PI * 3;
        const go = noise(this.seed + 50, frameCount * 0.01) > 0.42 ? 0.13 : 0;
        this.vx += Math.cos(a) * go;
        this.vy += Math.sin(a) * go;
        if (d < 170) this.enter(STATES.chasing);
        else if (Math.random() < this.personality.fart_prob) this.fart();
        else if (Math.random() < this.personality.poop_prob) this.poop();
        break;
      }

      case STATES.chasing:
        this.personality.chase(this, target);
        face = target;
        if (d > 240) this.enter(STATES.wandering);
        break;

      case STATES.fleeing:
        this.personality.flee(this, target);
        if (d > 330 || this.age > 3) this.enter(STATES.wandering);
        break;

      // draw() puts them in and out of these two
      case STATES.disgusted:
        this.personality.flee(this, target);
        break;

      case STATES.hungry:
        this.walkTo(target, 4.2);
        if (d < 34 + this.size / 2 && target.servings > 0) {
          target.servings--;
          sound.play("munch", this.x, 0.5);
          this.enter(STATES.rocket);
        }
        break;

      case STATES.farting:
        face = this.aim;
        this.blow(0.26 * this.personality.fart_power, 6);
        this.vx += Math.cos(this.heading) * 0.06;
        this.vy += Math.sin(this.heading) * 0.06;
        if (this.age > this.fartLength) this.enter(STATES.wandering);
        break;

      case STATES.pooping:
        if (this.age > 1.8) {
          const b = this.butt();
          poops.push(new Poop(b.x, constrain(b.ground + 8, 170, H - 20), this.personality.size * 0.42, this.personality.poop_kind));
          counts.poops++;
          sound.plop(this.x);
          this.squashSpeed = 0.2;
          this.enter(STATES.wandering);
        }
        break;

      // fills up like a balloon, then lets go
      case STATES.rocket:
        if (this.age < 1.3) {
          this.bloat = Math.min(1, this.bloat + 0.016);
        } else {
          if (!this.launched) {
            this.launched = true;
            counts.farts++;
            sound.fart({ freq: this.personality.fart_pitch * 2.3, length: 2.6, x: this.x, loud: 0.55 });
          }
          this.bloat = Math.max(0, this.bloat - 0.0065);
          this.heading += (noise(this.seed, frameCount * 0.05) - 0.5) * 0.62;
          this.vx += Math.cos(this.heading) * 1.5;
          this.vy += Math.sin(this.heading) * 1.1;
          this.z += (45 + 25 * Math.sin(frameCount * 0.2 + this.seed) - this.z) * 0.08;
          this.blow(0.26, 9);
          if (this.x < 90 || this.x > W - 90) this.heading = Math.PI - this.heading;
          if (this.y < 200 || this.y > H - 60) this.heading = -this.heading;
          if (this.age > 3.9) {
            this.launched = false;
            this.enter(STATES.flying);
          }
        }
        face = "keep";
        break;

      case STATES.flying:
        this.spin += this.vx * 0.016;
        face = "keep";
        if (this.z <= 0 && this.age > 0.1) {
          if (this.vz < -5) {
            this.vz *= -0.45; // boing
            this.squashSpeed = -0.22;
            sound.play("boing", this.x, 0.22, 85 / this.size);
          } else {
            this.spin = 0;
            this.enter(STATES.wandering);
          }
        }
        break;

      // down the golden toilet, out of the outhouse
      case STATES.flushed: {
        const r = Math.hypot(this.x - TOILET.x, this.y - TOILET.y);
        const a = Math.atan2(this.y - TOILET.y, this.x - TOILET.x) + 0.09;
        this.x = TOILET.x + Math.cos(a) * (r * 0.955 - 0.7);
        this.y = TOILET.y + Math.sin(a) * (r * 0.955 - 0.7);
        this.vx = this.vy = 0;
        this.spin += 0.16;
        this.scale = constrain(r / 110, 0.08, 1);
        face = "keep";
        if (r < 14) {
          sound.plop(this.x);
          this.x = OUTHOUSE.x + 45;
          this.y = OUTHOUSE.y + 75;
          this.vx = random(5, 11);
          this.vy = random(4, 8);
          this.vz = random(7, 11);
          this.z = 20;
          this.enter(STATES.flying);
        }
        break;
      }

      // butts to the audience
      case STATES.performing:
        if (!this.seat) {
          this.enter(STATES.wandering);
          break;
        }
        this.walkTo(this.seat, 7);
        if (Math.hypot(this.seat.x - this.x, this.seat.y - this.y) < 25) {
          this.vx *= 0.7;
          this.vy *= 0.7;
          face = { x: this.x + (this.x - 610) * 0.12, y: this.y - 100 };
        }
        break;
    }

    this.physics(target);
    this.turn(face);
  }

  physics() {
    // an explosion throws them in the air
    const hot = gas.heatAt(this.x, this.y - this.size * 0.35);
    if (hot > 0.75 && this.state !== STATES.flying && this.state !== STATES.flushed && this.soot < 0.75) {
      const wind = gas.wind(this.x, this.y - this.size * 0.35);
      const push = 90 / this.size;
      const a = Math.hypot(wind.x, wind.y) > 1 ? Math.atan2(wind.y, wind.x) : random(TWO_PI);
      this.vx += Math.cos(a) * 9 * push + random(-2, 2);
      this.vy += Math.sin(a) * 5 * push;
      this.vz = (9 + 5 * Math.min(2, hot)) * Math.sqrt(push);
      this.z = Math.max(this.z, 1);
      this.soot = 1;
      this.bloat = 0;
      this.launched = false;
      sound.squeak(this.x, this.size);
      this.enter(STATES.flying);
    }
    this.soot = Math.max(0, this.soot - 0.0022);
    this.sick += ((this.state === STATES.disgusted ? 1 : 0) - this.sick) * 0.08;

    const air = this.z > 0 && this.state !== STATES.rocket;
    if (air) {
      this.vz -= 0.55;
      this.z = Math.max(0, this.z + this.vz);
    }
    const drag = air ? 0.985 : this.state === STATES.rocket ? 0.88 : 0.86;
    this.vx *= drag;
    this.vy *= drag;
    this.x += this.vx;
    this.y += this.vy;
    if (this.state !== STATES.flushed) {
      this.scale += (1 - this.scale) * 0.12;
      if (this.state !== STATES.rocket && this.state !== STATES.hungry) this.bloat *= 0.95;
      // the outhouse is solid: go around the front or the side
      if (this.x < 268 && this.y < 292 && this.z < 60) {
        if (268 - this.x < 292 - this.y) this.x = 268;
        else this.y = 292;
      }
      this.avoid(TOILET, 62);
      const m = this.personality.size / 2;
      if (this.x < m || this.x > W - m) this.vx *= -0.6;
      if (this.y < 165 || this.y > H - 22) this.vy *= -0.6;
      this.x = constrain(this.x, m, W - m);
      this.y = constrain(this.y, 165, H - 22);
    }

    // jelly
    this.squashSpeed = (this.squashSpeed - this.squash * 0.16) * 0.84;
    this.squash += this.squashSpeed;
    this.steps += Math.hypot(this.vx, this.vy) * (9 / this.size);
  }

  avoid(spot, r) {
    const dx = this.x - spot.x;
    const dy = (this.y - spot.y) / TILT;
    const d = Math.hypot(dx, dy) || 1;
    const room = r + this.personality.size * 0.3;
    if (d < room) {
      this.x = spot.x + (dx / d) * room;
      this.y = spot.y + (dy / d) * room * TILT;
    }
  }

  turn(face) {
    if (face === "keep") return;
    let want = null;
    if (face) want = Math.atan2((face.y - this.y) / TILT, face.x - this.x);
    else if (Math.hypot(this.vx, this.vy) > 0.35) want = Math.atan2(this.vy / TILT, this.vx);
    if (want === null) return;
    const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += diff * 0.14;
  }

  // where the butt is on the canvas
  butt() {
    const r = this.size / 2;
    const y = this.y - Math.sin(this.heading) * r * 0.95 * TILT;
    return { x: this.x - Math.cos(this.heading) * r * 0.95, y: y - r * 0.55 - this.z, ground: y };
  }

  blow(amount, speed) {
    const b = this.butt();
    const a = this.heading + Math.PI + random(-0.3, 0.3);
    gas.puff(b.x, b.y, 10 + this.size * 0.11, amount, Math.cos(a) * speed * 0.35, Math.sin(a) * speed * 0.3, this.personality.fart_kind);
    this.squash += random(-0.02, 0.02);
  }

  fart() {
    const p = this.personality;
    this.fartLength = p.fart_dur * random(0.7, 1.3);
    // half of the time the butt points at you
    const a = random() < 0.5 ? random(-2.2, -0.9) : random(TWO_PI);
    this.aim = { x: this.x + Math.cos(a) * 500, y: this.y + Math.sin(a) * 500 };
    counts.farts++;
    sound.fart({ freq: p.fart_pitch * random(0.85, 1.2), length: this.fartLength, x: this.x, loud: 0.3 + 0.1 * p.fart_power });
    this.squashSpeed = 0.12;
    this.enter(STATES.farting);
    this.since = millis();
  }

  poop() {
    sound.play("guts", this.x, 0.5);
    this.enter(STATES.pooping);
  }

  // one note in the orchestra
  toot(power) {
    const b = this.butt();
    gas.puff(b.x, b.y, 17, 0.5 * power, -Math.cos(this.heading) * 4, -Math.sin(this.heading) * 4, this.personality.fart_kind);
    this.squashSpeed = 0.17 * power;
    this.glow = 1;
    counts.farts++;
  }

  perform() {
    this.spin = 0;
    this.bloat = 0;
    this.launched = false;
    this.z = 0;
    this.enter(STATES.performing);
  }

  scare() {
    if (BUSY.has(this.state) && this.state !== STATES.farting && this.state !== STATES.pooping) return;
    this.enter(STATES.fleeing);
    this.since = millis();
    this.vz = 5;
    this.z = 1;
    this.squashSpeed = 0.2;
    sound.squeak(this.x, this.size);
    this.blow(0.5, 8); // a little one slipped out
  }

  mood() {
    switch (this.state) {
      case STATES.farting:
      case STATES.pooping:
        return 1;
      case STATES.performing:
        return this.squash > 0.04 ? 1 : 0;
      case STATES.fleeing:
      case STATES.disgusted:
      case STATES.flying:
      case STATES.flushed:
        return 2;
      case STATES.rocket:
        return this.age < 1.3 ? 1 : 2;
    }
    // a blink now and then
    return (frameCount + this.seed * 7) % 210 < 7 ? 1 : 0;
  }

  // how green and how burnt they look, from 0 to 1. both fade in and out
  tints() {
    return { sick: this.sick, soot: constrain((this.soot - 0.6) / 0.25, 0, 1) };
  }

  show(ctx) {
    const bob = this.z > 0 ? 0 : Math.abs(Math.sin(this.steps)) * Math.min(1, Math.hypot(this.vx, this.vy) / 1.5) * this.size * 0.09;
    const strain = this.state === STATES.pooping ? Math.sin(frameCount * 0.9) * 1.6 : 0;
    const shrink = 1 / (1 + this.z / 260);
    shadow(ctx, this.x, this.y, this.size * 0.58 * shrink * this.scale, 0.72 * shrink);
    const turn = Math.round((this.heading / TWO_PI) * DIRECTIONS);
    const dir = ((turn % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    const s = (this.size / 0.6) * this.scale;
    const q = constrain(this.squash, -0.35, 0.35);
    ctx.save();
    ctx.translate(this.x + strain, this.y - this.z - bob);
    if (this.spin) {
      ctx.translate(0, -this.size * 0.45);
      ctx.rotate(this.spin);
      ctx.translate(0, this.size * 0.45);
    }
    ctx.scale(1 + q, 1 - q);
    const mood = this.mood();
    const put = (tint) => {
      const pic = sprite(this.personality.sprite, mood, dir, tint);
      ctx.drawImage(pic.img, pic.x, pic.y, pic.s, pic.s, -s / 2, -s * 0.735, s, s);
    };
    put("");
    for (const [tint, amount] of Object.entries(this.tints())) {
      if (amount < 0.03) continue;
      ctx.globalAlpha = amount;
      put(tint);
    }
    ctx.restore();
  }
}

function near(a, b, r) {
  return Math.hypot(a.x - b.x, a.y - b.y) < r;
}

function closest(c, things) {
  let best = null;
  let bestD = Infinity;
  for (const t of things) {
    const d = Math.hypot(t.x - c.x, t.y - c.y);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

// soft bodies push each other away
function separate() {
  for (let i = 0; i < creatures.length; i++) {
    for (let j = i + 1; j < creatures.length; j++) {
      const a = creatures[i];
      const b = creatures[j];
      if (a.z > 40 || b.z > 40 || a.state === STATES.flushed || b.state === STATES.flushed) continue;
      const dx = b.x - a.x;
      const dy = (b.y - a.y) / TILT;
      const d = Math.hypot(dx, dy) || 1;
      const room = (a.size + b.size) * 0.47;
      if (d >= room) continue;
      const f = (room - d) * 0.06;
      const share = b.size / (a.size + b.size);
      a.vx -= (dx / d) * f * share;
      a.vy -= (dy / d) * f * share * TILT;
      b.vx += (dx / d) * f * (1 - share);
      b.vy += (dy / d) * f * (1 - share) * TILT;
    }
  }
}

// ---------- pictures ----------

const tinted = new Map();

// one picture out of a sprite sheet. green and burnt ones are made when they're needed
function sprite(kind, mood, dir, tint) {
  if (!tint) return { img: images[kind], x: dir * SPRITE, y: mood * SPRITE, s: SPRITE };
  const key = kind + mood + "," + dir + tint;
  let c = tinted.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 180;
    const g = c.getContext("2d");
    const put = () => g.drawImage(images[kind], dir * SPRITE, mood * SPRITE, SPRITE, SPRITE, 0, 0, 180, 180);
    put();
    if (tint === "sick") {
      g.globalCompositeOperation = "color";
      g.fillStyle = "rgba(120,190,50,0.72)";
      g.fillRect(0, 0, 180, 180);
      // dark fur turns grey without this
      g.globalCompositeOperation = "screen";
      g.fillStyle = "rgb(30,58,8)";
      g.fillRect(0, 0, 180, 180);
    } else {
      g.globalCompositeOperation = "multiply";
      g.fillStyle = "rgb(150,138,130)";
      g.fillRect(0, 0, 180, 180);
    }
    g.globalCompositeOperation = "destination-in";
    put();
    tinted.set(key, c);
  }
  return { img: c, x: 0, y: 0, s: 180 };
}

function shadow(ctx, x, y, r, dark) {
  ctx.save();
  ctx.translate(x + r * 0.22, y - r * 0.08);
  ctx.scale(1, 0.52);
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.25);
  g.addColorStop(0, `rgba(8,14,4,${dark})`);
  g.addColorStop(1, "rgba(8,14,4,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
  ctx.restore();
}

function light(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function twinkle(ctx, x, y, r, rgb) {
  if (r < 0.5) return;
  ctx.fillStyle = `rgba(${rgb},0.95)`;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const q = i % 2 ? r * 0.22 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.fill();
}

function paint(ctx, mouse) {
  ctx.save();
  if (shake > 0.4) ctx.translate(random(-shake, shake), random(-shake, shake));
  const full = (img) => ctx.drawImage(img, -14, -9, W + 28, H + 18);
  full(images.day);
  if (night > 0.01) {
    ctx.globalAlpha = night;
    full(images.night);
    ctx.globalAlpha = 1;
  }

  // everything on the ground, back to front
  const things = [...poops, ...plants, ...beans, ...creatures].sort((a, b) => a.y - b.y);
  const dark = night > 0.01;
  const g = dark ? layer.getContext("2d") : ctx;
  if (dark) {
    const k = layer.width / W;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
  }
  for (const t of things) t.show(g);
  for (const p of poops) p.showFlies(g);
  if (dark) {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = `rgba(10,18,52,${0.36 * night})`;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    ctx.drawImage(layer, 0, 0, W, H);
  }

  gasView.render(millis() / 1000, night);
  gasView.draw(ctx);
  glows(ctx);
  specks(ctx);
  if (flushing > 0) whirlpool(ctx);
  if (matchLit) drawMatch(ctx);
  ctx.restore();

  if (flash > 0.01) {
    ctx.fillStyle = `rgba(255,214,150,${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  // darker corners
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 0.98);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  scoreboard(ctx);
}

function glows(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // fire lights up the ground around it
  for (let y = 60; y < H; y += 90) {
    for (let x = 60; x < W; x += 90) {
      const hot = gas.heatAt(x, y);
      if (hot > 0.15) light(ctx, x, y, 190, "255,130,40", Math.min(0.2, hot * 0.12) * (0.6 + 0.8 * night));
    }
  }
  if (matchLit) light(ctx, mouseX, mouseY, 210 + 12 * Math.sin(frameCount * 0.7), "255,150,60", 0.14 + 0.3 * night);
  for (const c of creatures) {
    if (c.glow > 0.03) {
      c.glow *= 0.88;
      light(ctx, c.x, c.y - c.size * 0.4, c.size * 1.3, "255,235,170", 0.38 * c.glow);
    }
  }
  if (orchestra.playing) light(ctx, 610, 430, 620, "255,225,160", 0.1 + 0.1 * night);
  ctx.restore();
}

// pollen in the day, fireflies at night
function specks(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const t = frameCount * 0.0016 + i * 13.7;
    const x = ((noise(i * 3.1, t) * 1.8 - 0.4) * W + W) % W;
    const y = ((noise(i * 7.7 + 40, t) * 1.8 - 0.4) * H + H) % H;
    const blink = Math.max(0, Math.sin(frameCount * 0.03 + i * 2.4));
    if (night < 0.98 && i % 2) light(ctx, x, y, 2.6, "255,250,210", 0.6 * (1 - night));
    if (night > 0.02) light(ctx, x, y, 13, "190,255,90", 0.75 * blink * night);
  }
  for (const s of sparks) {
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.07;
    s.life -= 0.02;
    twinkle(ctx, s.x, s.y, s.r * s.life, s.rgb);
  }
  sparks = sparks.filter((s) => s.life > 0);
  ctx.restore();
}

function sparkle(x, y, n, rgb) {
  for (let i = 0; i < n; i++) {
    sparks.push({ x, y, vx: random(-3, 3), vy: random(-4.5, 1), r: random(4, 10), life: 1, rgb });
  }
}

function whirlpool(ctx) {
  const a = 0.45 * Math.min(1, flushing / 40);
  ctx.save();
  ctx.translate(TOILET.x, TOILET.y);
  ctx.scale(1, TILT);
  ctx.lineCap = "round";
  for (let arm = 0; arm < 5; arm++) {
    ctx.beginPath();
    for (let r = 22; r < 300; r += 8) {
      const t = arm * 1.257 + r * 0.017 - frameCount * 0.16 + 260 / (r + 40);
      ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 300);
    g.addColorStop(0, `rgba(170,235,255,${a})`);
    g.addColorStop(1, "rgba(170,235,255,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  ctx.restore();
}

// the flame itself is real: it's heat in the simulation
function drawMatch(ctx) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#5e4022";
  ctx.beginPath();
  ctx.moveTo(mouseX + 1, mouseY + 3);
  ctx.lineTo(mouseX + 35, mouseY + 63);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#d9b47c";
  ctx.stroke();
  ctx.fillStyle = "#2a1512";
  ctx.beginPath();
  ctx.ellipse(mouseX, mouseY, 5, 7, -0.5, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function scoreboard(ctx) {
  ctx.save();
  ctx.font = "600 15px ui-rounded, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 5;
  ctx.fillStyle = "rgba(255,255,240,0.92)";
  ctx.fillText(`farts ${counts.farts}   poops ${counts.poops}   explosions ${counts.booms}`, W - 22, H - 20);
  ctx.textAlign = "left";
  const air = gas.total > 900 ? "air quality: do not light a match" : gas.total > 300 ? "air quality: ripe" : "air quality: fresh";
  ctx.fillText(air, 22, H - 20);
  ctx.restore();
}

// ---------- things you can do ----------

const ACTIONS = {
  m: ["match", lightMatch],
  b: ["beans", dropBeans],
  " ": ["everybody fart", everybodyFart],
  o: ["orchestra", toggleOrchestra],
  t: ["flush", flushToilet],
  n: ["night", () => (wantNight = !wantNight)],
  r: ["new creatures", reroll],
  j: ["music", () => (sound.music = !sound.music)],
  s: ["sound", () => sound.toggle()],
};

function lightMatch() {
  matchLit = !matchLit;
  if (matchLit) sound.play("match", mouseX, 0.8);
}

function dropBeans() {
  const here = mouseX > 60 && mouseX < W - 60 && mouseY > 200 && mouseY < H - 30;
  beans.push(new Beans(here ? mouseX : random(300, 950), here ? mouseY : random(320, 620)));
  beans = beans.slice(-4);
  sound.blip(900, 500, 0.08, mouseX, 0.2, "square");
}

function everybodyFart() {
  for (const c of creatures) {
    if (!BUSY.has(c.state)) setTimeout(() => !BUSY.has(c.state) && c.fart(), random(350));
  }
}

function toggleOrchestra() {
  if (orchestra.playing) return orchestra.stop();
  beans = [];
  orchestra.start(creatures.filter((c) => c.state !== STATES.flushed));
}

// somebody found the lighter
function finale() {
  for (const c of creatures) gas.puff(c.x, c.y - c.size * 0.4, 70, 0.5);
  gas.ignite(610, 420, 60, 1.6);
  sparkle(610, 400, 60, "255,220,120");
  setTimeout(() => sound.play("fanfare-sad", 600, 0.5), 1500);
  setTimeout(() => sound.play("applause", 600, 0.8), 4600);
}

function flushToilet() {
  if (flushing > 0 || orchestra.playing) return;
  flushing = 230;
  sound.play("flush", TOILET.x, 1);
  for (const c of creatures) {
    if (near(c, TOILET, 290)) c.enter(STATES.flushed);
  }
}

function reroll() {
  if (orchestra.playing) return;
  for (const c of creatures) {
    c.become(randomPersonality());
    sparkle(c.x, c.y - c.size * 0.4, 5, "255,240,190");
  }
  sound.play("fanfare-happy", W / 2, 0.35);
}

function keyPressed(event) {
  if (!started || event?.metaKey || event?.ctrlKey || event?.altKey) return;
  if (key === "Escape" && orchestra.playing) return orchestra.stop();
  // the space bar on a focused button already clicks it
  if (event?.target?.closest?.("button, input, textarea, a")) return;
  const action = ACTIONS[key.toLowerCase()];
  if (!action) return;
  sound.wake();
  action[1]();
  return false;
}

function mousePressed(event) {
  if (!started || event?.target !== drawingContext.canvas) return;
  sound.wake();
  if (near({ x: mouseX, y: mouseY }, { x: TOILET.x, y: TOILET.y - 30 }, 62)) {
    flushToilet();
    return;
  }
  gas.brush(mouseX, mouseY, 130, (k, s, dx, dy) => {
    gas.u[k] += dx * 0.12 * s;
    gas.v[k] += dy * 0.12 * s;
  });
  for (const c of creatures) {
    if (near(c, { x: mouseX, y: mouseY + 25 }, 190)) c.scare();
  }
}

// the same actions as buttons, for people without a keyboard
function buttons(holder) {
  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin:12px 0";
  for (const [k, [name, run]] of Object.entries(ACTIONS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${name} (${k === " " ? "space" : k})`;
    b.style.cssText =
      "font:600 14px system-ui,sans-serif;padding:8px 13px;border-radius:999px;border:1px solid #8a9a5b;background:#2c3a1c;color:#f3f6df;cursor:pointer";
    b.addEventListener("click", () => {
      sound.wake();
      run();
      b.blur();
    });
    if (k === "o") orchestraButton = b;
    row.append(b);
  }
  holder.append(row);
}

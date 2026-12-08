// The farts and the orchestra are made from scratch with the Web Audio API.
// Everything else is a free recording: see assets/sounds/CREDITS.txt

// name: how many versions there are
const SAMPLES = {
  guts: 6,
  squeak: 4,
  boom: 3,
  squish: 3,
  flush: 1,
  munch: 1,
  match: 1,
  boing: 1,
  "fanfare-sad": 1,
  "fanfare-happy": 1,
  applause: 1,
};

// name: length of the loop in seconds. the files have half a second extra
// on both sides, so there is no gap when they start over
const LOOPS = { "music-day": 16.363651, "music-night": 90, birds: 28.688254, crickets: 20.938707 };

class Sound {
  constructor() {
    this.on = true;
    this.ctx = null;
    this.voices = 0;
    this.music = true;
  }

  // browsers only allow sound after a click or a key
  wake() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const c = (this.ctx = new Ctx());
      this.out = c.createGain();
      this.out.gain.value = this.on ? 0.55 : 0;
      const squash = c.createDynamicsCompressor();
      this.out.connect(squash).connect(c.destination);
      this.hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // a wet little tunnel for the farts to echo in
      const room = c.createBuffer(2, c.sampleRate * 0.7, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const r = room.getChannelData(ch);
        for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / r.length, 4);
      }
      this.room = c.createConvolver();
      this.room.buffer = room;
      const wet = c.createGain();
      wet.gain.value = 0.16;
      this.room.connect(wet).connect(this.out);
      this.load();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  toggle() {
    this.on = !this.on;
    if (this.ctx) this.out.gain.setTargetAtTime(this.on ? 0.55 : 0, this.ctx.currentTime, 0.02);
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  ready() {
    return this.ctx && this.ctx.state === "running" && this.voices < 32;
  }

  place(x) {
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain();
    if (p.pan) p.pan.value = Math.max(-0.8, Math.min(0.8, (x / 1200) * 1.6 - 0.8));
    p.connect(this.out);
    p.connect(this.room);
    return p;
  }

  // two lips flapping: a buzzy wave that opens and closes some hiss.
  // "steady" keeps it in tune, for the orchestra
  fart({ freq = 80, length = 0.8, x = 600, loud = 0.5, steady = false, when = 0 }) {
    if (!this.ready()) return;
    const c = this.ctx;
    const t = Math.max(when, c.currentTime + 0.005);
    const buzz = c.createOscillator();
    buzz.type = "sawtooth";
    buzz.frequency.setValueAtTime(freq * (steady ? 0.94 : 1.25), t);
    buzz.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    if (!steady) {
      for (let s = 0.08; s < length; s += 0.05 + Math.random() * 0.09) {
        const droop = 1 - 0.35 * (s / length);
        buzz.frequency.linearRampToValueAtTime(freq * droop * (0.8 + Math.random() * 0.45), t + s);
      }
    }
    const throat = c.createBiquadFilter();
    throat.type = "lowpass";
    throat.Q.value = 5;
    throat.frequency.setValueAtTime(Math.min(3200, freq * 9), t);
    throat.frequency.exponentialRampToValueAtTime(Math.min(1600, freq * 4), t + length);

    const air = c.createBufferSource();
    air.buffer = this.hiss;
    air.loop = true;
    const airTone = c.createBiquadFilter();
    airTone.type = "bandpass";
    airTone.frequency.value = Math.min(2600, 500 + freq * 5);
    airTone.Q.value = 0.8;
    const flap = c.createGain();
    flap.gain.value = 0.06;
    const flapAmount = c.createGain();
    flapAmount.gain.value = steady ? 0.12 : 0.3;
    buzz.connect(flapAmount).connect(flap.gain);
    air.connect(airTone).connect(flap);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(loud, t + 0.012);
    if (steady) {
      env.gain.setValueAtTime(loud, t + length * 0.6);
    } else {
      // it sputters out
      for (let s = length * 0.5; s < length - 0.07; s += 0.06 + Math.random() * 0.05) {
        env.gain.linearRampToValueAtTime(loud * 0.12, t + s);
        env.gain.linearRampToValueAtTime(loud * (1 - s / length) * 1.3, t + s + 0.025);
      }
    }
    env.gain.linearRampToValueAtTime(0.0001, t + length);
    buzz.connect(throat).connect(env);
    flap.connect(env);
    const place = this.place(x);
    env.connect(place);
    buzz.start(t);
    air.start(t, Math.random());
    buzz.stop(t + length + 0.02);
    air.stop(t + length + 0.02);
    this.voices++;
    buzz.onended = () => {
      this.voices--;
      place.disconnect();
    };
  }

  // a falling tone: plops, squeaks, boings, pops
  blip(from, to, length, x = 600, loud = 0.3, type = "sine") {
    if (!this.ready()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(loud, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const place = this.place(x);
    o.connect(env).connect(place);
    o.start(t);
    o.stop(t + length + 0.02);
    this.voices++;
    o.onended = () => {
      this.voices--;
      place.disconnect();
    };
  }

  rush(from, to, length, x, loud) {
    if (!this.ready()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const air = c.createBufferSource();
    air.buffer = this.hiss;
    air.loop = true;
    const tone = c.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 3;
    tone.frequency.setValueAtTime(from, t);
    tone.frequency.exponentialRampToValueAtTime(to, t + length);
    const env = c.createGain();
    env.gain.setValueAtTime(loud, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const place = this.place(x);
    air.connect(tone).connect(env).connect(place);
    air.start(t, Math.random());
    air.stop(t + length);
    this.voices++;
    air.onended = () => {
      this.voices--;
      place.disconnect();
    };
  }

  // the files are only downloaded after the first click
  async load() {
    this.samples = {};
    this.loops = {};
    const get = async (file) => {
      const answer = await fetch("assets/sounds/" + file + ".mp3");
      return this.ctx.decodeAudioData(await answer.arrayBuffer());
    };
    const jobs = [];
    for (const [name, count] of Object.entries(SAMPLES)) {
      this.samples[name] = [];
      for (let i = 0; i < count; i++) {
        jobs.push(get(count > 1 ? name + i : name).then((b) => this.samples[name].push(b)));
      }
    }
    for (const [name, length] of Object.entries(LOOPS)) {
      jobs.push(
        get(name).then((b) => {
          const s = this.ctx.createBufferSource();
          s.buffer = b;
          s.loop = true;
          s.loopStart = 0.25;
          s.loopEnd = 0.25 + length;
          const gain = this.ctx.createGain();
          gain.gain.value = 0;
          s.connect(gain).connect(this.out);
          s.start(0, 0.25);
          this.loops[name] = gain;
        }),
      );
    }
    // if a file is missing the game goes on without it
    const results = await Promise.allSettled(jobs);
    for (const r of results) if (r.status === "rejected") console.warn("sound:", r.reason);
  }

  // music and nature, every frame. night goes from 0 to 1
  mood(night, quiet) {
    if (!this.loops) return;
    const music = this.music && !quiet ? 1 : 0;
    const want = {
      "music-day": 0.3 * music * (1 - night),
      "music-night": 0.34 * music * night,
      birds: 0.5 * (1 - night) * (quiet ? 0.3 : 1),
      crickets: 0.16 * night * (quiet ? 0.3 : 1),
    };
    for (const [name, gain] of Object.entries(this.loops)) {
      gain.gain.value += (want[name] - gain.gain.value) * 0.04;
    }
  }

  play(name, x = 600, loud = 0.5, rate = 1) {
    const list = this.samples?.[name];
    if (!this.ready() || !list?.length) return;
    const s = this.ctx.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    const gain = this.ctx.createGain();
    gain.gain.value = loud;
    const place = this.place(x);
    s.connect(gain).connect(place);
    s.start();
    this.voices++;
    s.onended = () => {
      this.voices--;
      place.disconnect();
    };
  }

  plop(x) {
    this.play("squish", x, 0.8);
    this.blip(210, 620, 0.09, x, 0.25);
  }

  // small creatures squeak higher
  squeak(x, size) {
    this.play("squeak", x, 0.22, Math.max(0.5, Math.min(1.7, 85 / size)));
  }

  boom(x, power) {
    this.play("boom", x, 0.35 + 0.6 * power, 1.15 - 0.4 * power);
    this.rush(2600, 50, 0.5 + power * 0.9, x, 0.15 + 0.35 * power);
    this.blip(130, 28, 0.4 + power * 0.5, x, 0.4 + 0.4 * power);
  }
}

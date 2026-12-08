// In the Hall of the Mountain King (Edvard Grieg, 1875), for butts.
// The creatures line up, every note is farted by one of them,
// it gets faster and faster, and then somebody finds the lighter.

const THEME = "B2 C#3 D3 E3 F#3 D3 F#3 - F3 C#3 F3 - E3 C3 E3 - B2 C#3 D3 E3 F#3 D3 F#3 B3 A3 F#3 D3 F#3 A3 - - -";
const ANSWER = "F#3 G#3 A#3 B3 C#4 A#3 C#4 - D4 A#3 D4 - C#4 A#3 C#4 - F#3 G#3 A#3 B3 C#4 A#3 C#4 - D4 A#3 D4 - C#4 - - -";

class Orchestra {
  constructor() {
    this.playing = false;
  }

  static pitch(name) {
    const [, letter, sharp, octave] = name.match(/([A-G])(#?)(\d)/);
    return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (sharp ? 1 : 0) + 12 * (Number(octave) + 1);
  }

  static frequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // [{ time, midi, length, bass }]
  static score() {
    const notes = [];
    const phrases = [
      [THEME, 0],
      [ANSWER, 0],
      [THEME, 12],
      [ANSWER, 12],
      [THEME, 12],
    ];
    const total = phrases.length * 32;
    let time = 0;
    let step = 0;
    for (const [phrase, up] of phrases) {
      const root = phrase === THEME ? "B1" : "F#2";
      phrase.split(" ").forEach((name, i, all) => {
        const beat = 0.25 * Math.pow(0.36, step / total); // faster and faster
        if (name !== "-") {
          let hold = 1;
          while (all[i + hold] === "-" && hold < 3) hold++;
          notes.push({ time, midi: Orchestra.pitch(name) + up, length: beat * hold * 0.88 });
        }
        if (i % 4 === 0) {
          const fifth = i % 8 === 4 ? 7 : 0;
          notes.push({ time, midi: Orchestra.pitch(root) + fifth, length: beat * 1.3, bass: true });
        }
        time += beat;
        step++;
      });
    }
    // BWAP! BWAP! ... BWAAAAAP
    for (const [wait, length] of [
      [0.25, 0.2],
      [0.55, 0.2],
      [0.95, 1.3],
    ]) {
      for (const name of ["B1", "F#2", "B2", "D3", "F#3", "B3"]) {
        notes.push({ time: time + wait, midi: Orchestra.pitch(name), length, bass: name === "B1", tutti: true });
      }
    }
    return { notes, end: time + 2.1 };
  }

  start(creatures) {
    const { notes, end } = Orchestra.score();
    this.notes = notes;
    this.end = end;
    this.next = 0;
    this.seen = 0;
    this.playing = true;
    this.began = performance.now() / 1000 + 2.2; // time to walk to their places
    // big ones play low, small ones play high
    this.players = [...creatures].sort((a, b) => b.size - a.size);
    const perRow = Math.ceil(this.players.length / 2);
    this.players.forEach((c, i) => {
      const row = i < perRow ? 0 : 1;
      const count = row ? this.players.length - perRow : perRow;
      const spot = row ? i - perRow : i;
      const a = count > 1 ? spot / (count - 1) - 0.5 : 0;
      c.seat = { x: 610 + a * (row ? 620 : 860), y: 365 + row * 150 + 70 * Math.cos(a * 2.6) };
      c.perform();
    });
  }

  stop() {
    this.playing = false;
    for (const c of this.players || []) c.seat = null;
  }

  player(note) {
    const lows = Math.max(1, Math.round(this.players.length / 4));
    if (note.bass) return this.players[note.midi % lows];
    const high = this.players.length - lows;
    if (high < 1) return this.players[0];
    const t = Math.min(0.999, Math.max(0, (note.midi - 47) / 28));
    return this.players[lows + Math.floor(t * high)];
  }

  // returns true on the frame it finishes
  update(sound) {
    if (!this.playing) return false;
    const t = performance.now() / 1000 - this.began;
    // sound is planned a little ahead so it stays in time
    while (this.next < this.notes.length && this.notes[this.next].time < t + 0.12) {
      const n = this.notes[this.next++];
      sound.fart({
        freq: Orchestra.frequency(n.midi),
        length: Math.max(0.09, n.length),
        x: this.player(n).x,
        loud: n.bass ? 0.5 : 0.34,
        steady: true,
        when: sound.now + Math.max(0, n.time - t),
      });
    }
    while (this.seen < this.notes.length && this.notes[this.seen].time <= t) {
      const n = this.notes[this.seen++];
      this.player(n).toot(n.tutti ? 2.2 : 1);
    }
    if (t > this.end) {
      this.stop();
      return true;
    }
    return false;
  }
}

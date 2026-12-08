// IAT 806 · Lab 10 · vibe coding fun · personalities.js
// ------------------------------------------------------------
// Same idea as the lab: everything that makes the creatures DIFFERENT
// lives here. The Creature class just asks "how do I chase?"
// ------------------------------------------------------------

class Personality {
  constructor(sprite, size, fleeSpeed) {
    this.sprite = sprite; // which sprite sheet
    this.size = size; // width of the body in pixels
    this.fleeSpeed = fleeSpeed;
    this.chaseSpeed = 1.5;
    this.fart_prob = 0.0009;
    this.fart_dur = 1.6; // seconds
    this.fart_power = 1;
    this.fart_pitch = 5200 / size;
    this.fart_kind = "gas";
    this.poop_prob = 0;
    this.poop_kind = "poop";
  }

  // come closer, but don't stand on the target
  chase(creature, target) {
    creature.walkTo(target, this.chaseSpeed, 40 + creature.size / 2);
  }

  flee(creature, target) {
    creature.walkFrom(target, this.fleeSpeed);
  }
}

// small, yellow, horns. runs straight at you
class Brave extends Personality {
  constructor() {
    super("brave", 58, 3.2);
    this.chaseSpeed = 3.4;
    this.fart_dur = 0.5;
    this.fart_power = 0.75;
  }
}

// floppy ears. sneaks up on you, and runs in a zigzag
class Timid extends Personality {
  constructor() {
    super("timid", 74, 4.6);
    this.chaseSpeed = 1.2;
  }

  chase(creature, target) {
    creature.walkTo(target, this.chaseSpeed, 130);
  }

  flee(creature, target) {
    creature.walkFrom(target, this.fleeSpeed, 0.9 * Math.sin(frameCount * 0.2 + creature.seed));
  }
}

// ate too much fiber. the biggest butt in the meadow
class HighFiber extends Personality {
  constructor() {
    super("fiber", 118, 2.4);
    this.chaseSpeed = 1.0;
    this.fart_prob = 0.002;
    this.fart_dur = 2.8;
    this.fart_power = 1.8;
    this.poop_prob = 0.0014;
  }
}

// rare. farts rainbows, poops gold, knows it
class Unicorn extends Personality {
  constructor() {
    super("unicorn", 84, 3.6);
    this.fart_prob = 0.0022;
    this.fart_dur = 2.2;
    this.fart_power = 1.2;
    this.fart_kind = "glitter";
    this.fart_pitch = 150;
    this.poop_prob = 0.0007;
    this.poop_kind = "poop-gold";
  }

  // circles around the target, to be admired
  chase(creature, target) {
    const a = Math.atan2(creature.y - target.y, creature.x - target.x) + 0.5;
    creature.walkTo({ x: target.x + Math.cos(a) * 130, y: target.y + Math.sin(a) * 100 }, 2.6, 4);
  }
}

// the only place that lists every personality
function randomPersonality() {
  return random([new Brave(), new Brave(), new Brave(), new Timid(), new Timid(), new Timid(), new HighFiber(), new HighFiber(), new Unicorn()]);
}

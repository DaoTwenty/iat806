// IAT 806 · Lab 10 starter · personalities.js
// ------------------------------------------------------------
// Everything that makes brave and timid creatures DIFFERENT
// lives in this file. The Creature class doesn't know which
// personality it has. It just asks it: "how do I chase?"
//
// To add a new personality you only touch THIS file:
//   1. write a class that extends Personality
//   2. add it to the list in randomPersonality()
//
// index.html loads this file BEFORE sketch.js.
// ------------------------------------------------------------

const FART_PROB = 0.0005; 
const FART_DURATION = 5;
const FART_RADIUS = 50;

const POOP_PROB = 0.001;
const POOP_DURATION = 2;
const POOP_LIFETIME = 20;

// what every personality has: a colour, a chase() and a flee()
class Personality {
  constructor(body_color, fleeSpeed, size) {
    this.color = body_color;
    this.disgust_color = color("#01933e");
    this.fart_color = lerpColor(color(this.color), color("#4d310d"), 0.7);
    this.fleeSpeed = fleeSpeed;
    this.fart_prob = FART_PROB;
    this.fart_dur = FART_DURATION;
    this.fart_radius = FART_RADIUS;
    // every personality has its own size
    // we also had to change show() so that everything is drawn in proportion to it
    this.size = size;
    // no pooping by default
    this.poop_prob = 0;
  }

  // every personality writes its own chase()
  chase(creature, target) {}

  // run straight away from the target.
  // A personality can use this one, or write its own flee().
  flee(creature, target) {
    let angle = atan2(creature.y - target.y, creature.x - target.x);
    creature.x += cos(angle) * this.fleeSpeed;
    creature.y += sin(angle) * this.fleeSpeed;
  }
}

class Brave extends Personality {
  constructor() {
    super([255, 200, 0], 2, 20); // yellow, flees slowly
  }

  // comes at you fast
  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.05);
    creature.y = lerp(creature.y, target.y, 0.05);
  }
}

class Timid extends Personality {
  constructor() {
    super([140, 190, 255], 5, 30); // blue, flees fast
  }

  // comes at you slowly
  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.015);
    creature.y = lerp(creature.y, target.y, 0.015);
  }
}

// PERSONALITY: ate too much fiber. big and slow to chase,
// farts more often with a bigger cloud, and is the only one that poops
class HighFiber extends Personality {
  constructor() {
    super([140, 190, 255], 5, 50); // blue, flees fast
    this.fart_prob = 2 * FART_PROB;
    this.fart_radius = 2 * FART_RADIUS;
    this.poop_prob = POOP_PROB;
  }

  // comes at you slowly
  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.01);
    creature.y = lerp(creature.y, target.y, 0.01);
  }

}

// the only place that lists every personality
function randomPersonality() {
  return random([new Brave(), new Timid(), new HighFiber()]);
}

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

// what every personality has: a colour, a chase() and a flee()
class Personality {
  constructor(color, fleeSpeed) {
    this.color = color;
    this.fleeSpeed = fleeSpeed;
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
    super([255, 200, 0], 2); // yellow, flees slowly
  }

  // comes at you fast
  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.05);
    creature.y = lerp(creature.y, target.y, 0.05);
  }
}

class Timid extends Personality {
  constructor() {
    super([140, 190, 255], 5); // blue, flees fast
  }

  // comes at you slowly
  chase(creature, target) {
    creature.x = lerp(creature.x, target.x, 0.015);
    creature.y = lerp(creature.y, target.y, 0.015);
  }
}

// the only place that lists every personality
function randomPersonality() {
  return random([new Brave(), new Timid()]);
}

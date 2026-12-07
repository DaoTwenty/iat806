// IAT 806 · Lab 10 starter
// ------------------------------------------------------------
// The creature sketch from class. Creatures wander around, chase
// their target when it comes close, and run away when you click
// near them.
//
// The three places you can change it:
//
//   1. STATES   → the STATES list, the switch in update(), and show()
//   2. TARGET   → draw() decides what the creatures react to
//   3. PERSONALITIES → personalities.js. How each kind of creature
//                     chases, flees, and what colour it is.
// ------------------------------------------------------------

// every state a creature can be in
const STATES = {
  wandering: "wandering",
  chasing: "chasing",
  fleeing: "fleeing",
  // STATE: my new states
  farting: "farting",
  pooping: "pooping",
  disgusted: "disgusted"
};

const FART_GREEN = "#264e0f5f";

let creatures = [];
let poops = [];
let enemy;

function setup() {

  angleMode(RADIANS);
  ellipseMode(CENTER);

  let canvas = createCanvas(600, 400);
  canvas.parent("sketch-holder"); // put the canvas inside <div id="sketch-holder">

  enemy = new Ball();
  for (let i = 0; i < 20; i++) {
    creatures.push(
      new Creature(random(width), random(height), randomPersonality()),
    );
  }
}

function draw() {
  background(240);

  // remove poops past their lifetime
  poops = poops.filter(
    (p) => !p.should_dissapear()
  );

  // show remaining poops
  for (let p of poops) {
    p.show();
  }

  // what do the creatures react to? Pick one:
  let target = { x: mouseX, y: mouseY }; // the mouse
  // let target = { x: enemy.x, y: enemy.y }; // the red ball

  for (let c of creatures) {
    let final_target = target;

    // TARGET: creatures don't only react to the mouse anymore,
    // if there is a fart or a poop close by, that becomes the target and they run from it

    // check who is farting close by
    let stinkers = creatures.filter(
      (other) => 
        other != c && 
        other.state == STATES.farting && 
        dist(c.x, c.y, other.x, other.y) < 2 * other.personality.fart_radius
    );

    // same for the poops on the ground
    let smelly_poops = poops.filter(
      (p) =>  
        dist(c.x, c.y, p.x, p.y) < 2 * p.size
    );

    // we only run from the closest one
    let yuck = [...stinkers, ...smelly_poops].sort(
      (a, b) => dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y)
    )[0];

    if (yuck && c.state != STATES.farting && c.state != STATES.pooping) {
      final_target = {x: yuck.x, y: yuck.y};
      c.state = STATES.disgusted;
    } else if (c.state === STATES.disgusted) {
      c.state = STATES.wandering;
    }

    c.update(final_target);
    c.show(final_target);
  }

  // the red ball. Uncomment to see it.
  // enemy.move();
  // enemy.show();

  noStroke();
  fill(0);
  textSize(12);
  text("move the mouse near them · click to scare them", 10, 20);
}

function mousePressed() {
  for (let c of creatures) {
    if (dist(c.x, c.y, mouseX, mouseY) < 150) {
      c.state = STATES.fleeing;
    }
  }
}

class Creature {
  constructor(x, y, personality) {
    this.x = x;
    this.y = y;
    this.personality = personality; // a Brave, a Timid, ... from personalities.js
    this.state = STATES.wandering;
    this.fart_start = -1;
    this.poop_start = -1;
    this.angle = 0;
  }

  update(target) {
    let d = dist(this.x, this.y, target.x, target.y);

    switch (this.state) {
      case STATES.wandering:
        this.wander();
        if (d < 100) {
          this.state = STATES.chasing;
        } else if (Math.random() < this.personality.fart_prob) {
          // randomly fart at a certain percentage
          this.state = STATES.farting;
          this.fart_start = millis();
        } else if (Math.random() < this.personality.poop_prob) {
          this.state = STATES.pooping;
          this.poop_start = millis();
        }
        break;

      case STATES.chasing:
        this.personality.chase(this, target); // ask the personality
        if (d > 150) {
          this.state = STATES.wandering;
        }
        break;

      case STATES.fleeing:
        this.personality.flee(this, target); // ask the personality
        if (d > 200) {
          this.state = STATES.wandering;
        }
        break;

      // STATE: disgusted, they turn green and run from the smell
      // draw() puts them in and out of this state
      case STATES.disgusted:
        this.personality.flee(this, target);
        break;

      // STATE: farting, happens randomly when wandering
      // they stop, fart for a few seconds, then go back to wandering
      case STATES.farting:
        if (this.fart_start < 0) {
          this.fart_start = millis();
        }
        else if (millis() - this.fart_start > 1000 * this.personality.fart_dur) {
          this.state = STATES.wandering;
        }
        break;

      // STATE: pooping, same idea but only HighFiber can do it
      // the poop stays on the ground after they leave
      case STATES.pooping:
        // after poop duration, we drop the poop
        if (millis() - this.poop_start > 1000 * POOP_DURATION) {
          poops.push(new Poop(this.x, this.y, this.personality.size / 2));
          this.state = STATES.wandering;
        }
        break;
      
    }

    // stay on the canvas
    this.x = constrain(this.x, 15, width - 15);
    this.y = constrain(this.y, 15, height - 15);

    this.angle = atan2(target.y - this.y, target.x - this.x);
  }

  // jitter around
  wander() {
    this.x += random(-2, 2);
    this.y += random(-2, 2);
  }

  show(target) {
    stroke(0);
    strokeWeight(1);
    if (this.state === STATES.fleeing) {
      fill(255, 90, 90);
    } else if (this.state === STATES.farting) {
      fill(this.personality.fart_color);
    } else if (this.state === STATES.disgusted) {
      fill(this.personality.disgust_color);
    } else {
      fill(this.personality.color);
    }

    push();

    translate(this.x, this.y);

    circle(0, 0, this.personality.size);
    rotate(this.angle);

    // if farting draw behind and cloud
    if (this.state === STATES.farting) {

      // right cheeck
      push();
      rotate(Math.PI/8);
      translate(-this.personality.size/2, 0);
      circle(0, 0, this.personality.size/3);
      pop();

      // left cheeck
      push();
      rotate(-Math.PI/8);
      translate(-this.personality.size/2, 0);
      circle(0, 0, this.personality.size/3);
      pop();

      // draw cloud
      push();
      fill(FART_GREEN);
      noStroke();
      translate(-this.personality.size/2, 0);
      circle(
        0, 
        0,
        // Fart grows then shrinks back to zero for the duration of the fart
        this.personality.fart_radius * sin(Math.PI * (millis() - this.fart_start)/(1000 * this.personality.fart_dur))
      );
      pop();
    }

    // the eye looks at the target
    fill(255);
    // Draw eye, squint if farting or pooping
    push();
    translate(this.personality.size/5, 0);
    if (this.state === STATES.farting || this.state === STATES.pooping) {
      translate(this.personality.size/15, 0);
      ellipse(0, 0, this.personality.size/4, this.personality.size/2.5);
    } else {
      circle(0, 0, this.personality.size/2.5);
    }
    pop();
    fill(0);

    push();
    translate(this.personality.size/3.75, 0);
    circle(0, 0, this.personality.size/6);
    pop();

    pop();

  }
}

// a red ball that jitters around on its own
class Ball {
  constructor() {
    this.x = width / 2;
    this.y = height / 2;
  }

  move() {
    this.x += random(-5, 5);
    this.y += random(-5, 5);
    this.x = constrain(this.x, 0, width);
    this.y = constrain(this.y, 0, height);
  }

  show() {
    noStroke();
    fill("red");
    circle(this.x, this.y, 25);
  }
}

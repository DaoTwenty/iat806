// Things that lie on the ground: poop, the plants that grow out of it, and beans.

const POOP_LIFETIME = 22; // seconds before it turns into a plant
const PLANTS = ["mushroom", "mushroom-blue", "flower-pink", "flower-white", "flower-purple"];

// lands with a wobble, like jelly
function wobble(age) {
  return 1 + 0.45 * Math.exp(-age * 4.5) * Math.cos(age * 22);
}

class Thing {
  constructor(x, y, sprite, size) {
    this.x = x;
    this.y = y;
    this.sprite = sprite;
    this.size = size;
    this.start = millis();
  }

  get age() {
    return (millis() - this.start) / 1000;
  }

  // the picture is square, and the thing stands at 70% of its height
  show(ctx) {
    const squash = wobble(this.age);
    const w = (this.size * (2 - squash) * this.grown()) / this.fill();
    const h = (this.size * squash * this.grown()) / this.fill();
    shadow(ctx, this.x, this.y, this.size * 0.55 * this.grown(), 0.4);
    ctx.drawImage(images[this.sprite], this.x - w / 2, this.y - h * 0.7, w, h);
  }

  grown() {
    return 1;
  }

  fill() {
    return 0.72;
  }
}

class Poop extends Thing {
  constructor(x, y, size, sprite = "poop") {
    super(x, y, sprite, size);
    this.flies = [0, 1, 2].map(() => ({ a: random(TWO_PI), s: random(2.2, 4.2), r: random(0.5, 1), seed: random(99) }));
  }

  should_dissapear() {
    return this.gone || this.age > POOP_LIFETIME;
  }

  // sinks into the ground at the end
  grown() {
    return constrain((POOP_LIFETIME - this.age) / 1.5, 0.05, 1) * (this.shrink ?? 1);
  }

  showFlies(ctx) {
    const gold = this.sprite === "poop-gold";
    for (const f of this.flies) {
      const t = this.age * f.s + f.seed;
      const x = this.x + Math.cos(t + f.a) * this.size * f.r * 0.8 + Math.sin(t * 3.7) * 7;
      const y = this.y - this.size * 0.55 + Math.sin(t * 1.6) * this.size * 0.35 + Math.cos(t * 5.1) * 5;
      if (gold) {
        twinkle(ctx, x, y, 5 + 4 * Math.sin(t * 5), "255,225,130");
        continue;
      }
      ctx.fillStyle = "rgba(225,235,245,0.55)";
      const flap = frameCount % 2 ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, 3, flap, 0.6, 0, TWO_PI);
      ctx.ellipse(x + 2, y - 2, 3, flap, -0.6, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = "#14110f";
      ctx.beginPath();
      ctx.ellipse(x, y, 2.3, 1.7, 0, 0, TWO_PI);
      ctx.fill();
    }
  }
}

// the circle of life
class Plant extends Thing {
  constructor(x, y) {
    super(x, y, random(PLANTS), random(34, 58));
  }

  grown() {
    const t = Math.min(1, this.age / 1.1);
    return Math.max(0.02, (1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2)) * (this.shrink ?? 1));
  }
}

// a can of beans. more fuel
class Beans extends Thing {
  constructor(x, y) {
    super(x, y, "beans", 46);
    this.servings = 5;
  }

  fill() {
    return 0.42;
  }
}

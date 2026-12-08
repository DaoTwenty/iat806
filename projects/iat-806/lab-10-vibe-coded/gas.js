// The fart gas is a small fluid simulation.
// ------------------------------------------------------------
// Gas:     a grid of cells. Every cell knows how much gas, glitter gas,
//          heat and smoke it holds, and which way the air moves.
//          The sketch can ask it questions: how bad does it smell here?
// GasView: a shader that turns that grid into clouds and fire.
// ------------------------------------------------------------

class Gas {
  constructor(w, h, cell) {
    this.cell = cell;
    this.w = Math.ceil(w / cell) + 2;
    this.h = Math.ceil(h / cell) + 2;
    this.n = this.w * this.h;
    const field = () => new Float32Array(this.n);
    this.u = field(); // air speed, in cells per frame
    this.v = field();
    this.gas = field();
    this.glitter = field();
    this.heat = field();
    this.smoke = field();
    this.p = field();
    this.div = field();
    this.grow = field(); // burning gas expands
    this.curl = field();
    this.tmp = field();
    this.spare = [field(), field(), field(), field(), field(), field()];
    this.burned = 0; // how much gas burned this frame
    this.total = 0; // how much gas is in the air
    this.time = 0;
  }

  // run f(index, strength) for every cell in a soft circle
  brush(x, y, r, f) {
    const cx = x / this.cell + 0.5;
    const cy = y / this.cell + 0.5;
    const cr = Math.max(1.2, r / this.cell);
    const x0 = Math.max(1, Math.floor(cx - cr));
    const x1 = Math.min(this.w - 2, Math.ceil(cx + cr));
    const y0 = Math.max(1, Math.floor(cy - cr));
    const y1 = Math.min(this.h - 2, Math.ceil(cy + cr));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const d = Math.hypot(i - cx, j - cy) / cr;
        if (d < 1) f(j * this.w + i, (1 - d * d) * (1 - d * d), i - cx, j - cy);
      }
    }
  }

  // puff some gas in, blowing in the direction vx, vy (pixels per frame)
  puff(x, y, r, amount, vx = 0, vy = 0, kind = "gas") {
    const f = this[kind];
    this.brush(x, y, r, (k, s) => {
      f[k] = Math.min(2.5, f[k] + amount * s);
      this.u[k] += (vx / this.cell) * s;
      this.v[k] += (vy / this.cell) * s;
    });
  }

  // move the air without adding anything
  stir(x, y, r, vx, vy) {
    this.brush(x, y, r, (k, s) => {
      this.u[k] += (vx / this.cell) * s;
      this.v[k] += (vy / this.cell) * s;
    });
  }

  ignite(x, y, r, heat = 1) {
    this.brush(x, y, r, (k, s) => {
      this.heat[k] = Math.max(this.heat[k], heat * s);
    });
  }

  // a whirlpool that swallows everything
  flush(x, y, r, power) {
    this.brush(x, y, r, (k, s, dx, dy) => {
      const d = Math.hypot(dx, dy) + 0.5;
      this.u[k] += ((-dx * 0.7 - dy) / d) * power * s;
      this.v[k] += ((-dy * 0.7 + dx) / d) * power * s;
      if (d < 4) {
        this.gas[k] *= 0.6;
        this.glitter[k] *= 0.6;
        this.smoke[k] *= 0.6;
      }
    });
  }

  index(x, y) {
    const i = Math.min(this.w - 2, Math.max(1, Math.round(x / this.cell + 0.5)));
    const j = Math.min(this.h - 2, Math.max(1, Math.round(y / this.cell + 0.5)));
    return j * this.w + i;
  }

  smell(x, y) {
    return this.gas[this.index(x, y)];
  }

  heatAt(x, y) {
    return this.heat[this.index(x, y)];
  }

  wind(x, y) {
    const k = this.index(x, y);
    return { x: this.u[k] * this.cell, y: this.v[k] * this.cell };
  }

  // where is the smell coming from? returns a point, so it works as a target
  source(x, y) {
    const k = this.index(x, y);
    const g = this.gas;
    const w = this.w;
    let gx = g[k + 1] - g[k - 1];
    let gy = g[k + w] - g[k - w];
    const len = Math.hypot(gx, gy) || 1;
    return { x: x + (gx / len) * 40, y: y + (gy / len) * 40 };
  }

  burn() {
    const { gas, glitter, heat, smoke, grow, n } = this;
    let burned = 0;
    let total = 0;
    for (let k = 0; k < n; k++) {
      grow[k] = 0;
      const fuel = gas[k] + glitter[k];
      total += fuel;
      if (fuel > 0.03 && heat[k] > 0.22) {
        const b = Math.min(fuel, fuel * 0.16 + 0.02);
        const keep = 1 - b / fuel;
        gas[k] *= keep;
        glitter[k] *= keep;
        heat[k] = Math.min(3, heat[k] + b * 5);
        smoke[k] = Math.min(1.5, smoke[k] + b * 0.55);
        grow[k] = b * 2.4;
        burned += b;
      }
    }
    this.burned = burned;
    this.total = total;
  }

  forces() {
    const { u, v, gas, glitter, heat, smoke, curl, w, h } = this;
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        curl[k] = 0.5 * (v[k + 1] - v[k - 1] - u[k + w] + u[k - w]);
      }
    }
    const t = this.time;
    for (let j = 2; j < h - 2; j++) {
      const breeze = 0.0035 * Math.sin(t * 0.011 + j * 0.09);
      for (let i = 2; i < w - 2; i++) {
        const k = j * w + i;
        // hot air goes up, and the gas drifts up a little too
        v[k] -= heat[k] * 0.045 + (gas[k] + glitter[k] + smoke[k]) * 0.0035;
        u[k] += breeze;
        // vorticity confinement: keeps the little swirls alive
        const gx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]);
        const gy = Math.abs(curl[k + w]) - Math.abs(curl[k - w]);
        const len = Math.sqrt(gx * gx + gy * gy) + 1e-5;
        u[k] += (gy / len) * curl[k] * 0.22;
        v[k] -= (gx / len) * curl[k] * 0.22;
      }
    }
  }

  // make the air flow around instead of piling up
  project() {
    const { u, v, p, div, grow, w, h } = this;
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        div[k] = u[k + 1] - u[k] + v[k + w] - v[k] - grow[k];
        p[k] *= 0.8;
      }
    }
    for (let pass = 0; pass < 14; pass++) {
      for (let j = 1; j < h - 1; j++) {
        for (let k = j * w + 1, end = j * w + w - 1; k < end; k++) {
          p[k] = 0.25 * (p[k - 1] + p[k + 1] + p[k - w] + p[k + w] - div[k]);
        }
      }
    }
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        u[k] -= p[k] - p[k - 1];
        v[k] -= p[k] - p[k - w];
      }
    }
  }

  // every cell looks back along the wind and takes what was there
  carry() {
    const { u, v, gas, glitter, heat, smoke, w, h } = this;
    const [u2, v2, gas2, glitter2, heat2, smoke2] = this.spare;
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        let x = i - u[k];
        let y = j - v[k];
        x = x < 0.5 ? 0.5 : x > w - 1.501 ? w - 1.501 : x;
        y = y < 0.5 ? 0.5 : y > h - 1.501 ? h - 1.501 : y;
        const x0 = x | 0;
        const y0 = y | 0;
        const fx = x - x0;
        const fy = y - y0;
        const q = y0 * w + x0;
        const r = q + 1;
        const s = q + w;
        const t = s + 1;
        const a = (1 - fx) * (1 - fy);
        const b = fx * (1 - fy);
        const c = (1 - fx) * fy;
        const d = fx * fy;
        u2[k] = (u[q] * a + u[r] * b + u[s] * c + u[t] * d) * 0.985;
        v2[k] = (v[q] * a + v[r] * b + v[s] * c + v[t] * d) * 0.985;
        gas2[k] = (gas[q] * a + gas[r] * b + gas[s] * c + gas[t] * d) * 0.9968;
        glitter2[k] = (glitter[q] * a + glitter[r] * b + glitter[s] * c + glitter[t] * d) * 0.996;
        heat2[k] = (heat[q] * a + heat[r] * b + heat[s] * c + heat[t] * d) * 0.925;
        smoke2[k] = (smoke[q] * a + smoke[r] * b + smoke[s] * c + smoke[t] * d) * 0.982;
      }
    }
    this.spare = [u, v, gas, glitter, heat, smoke];
    this.u = u2;
    this.v = v2;
    this.gas = gas2;
    this.glitter = glitter2;
    this.heat = heat2;
    this.smoke = smoke2;
  }

  step() {
    this.time++;
    this.burn();
    this.forces();
    this.project();
    this.carry();
    // heat leaks into the next cells, that's how fire spreads
    const { heat, tmp, w, h } = this;
    for (let j = 1; j < h - 1; j++) {
      for (let k = j * w + 1, end = j * w + w - 1; k < end; k++) {
        tmp[k] = heat[k] * 0.6 + 0.1 * (heat[k - 1] + heat[k + 1] + heat[k - w] + heat[k + w]);
      }
    }
    this.tmp = heat;
    this.heat = tmp;
  }
}

const GAS_VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const GAS_FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D stuff, wind, grain;
uniform vec2 grid;
uniform float time, night;

// smooth lookup, so the small grid doesn't show
vec4 smoothLook(vec2 at) {
  vec2 x = at * grid - 0.5;
  vec2 f = fract(x);
  x -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (x - 0.5 + w1 / g0) / grid;
  vec2 b = (x + 1.5 + w3 / g1) / grid;
  vec4 s = (texture2D(stuff, vec2(a.x, a.y)) * g0.x + texture2D(stuff, vec2(b.x, a.y)) * g1.x) * g0.y
         + (texture2D(stuff, vec2(a.x, b.y)) * g0.x + texture2D(stuff, vec2(b.x, b.y)) * g1.x) * g1.y;
  return s * s * 2.5;
}

float cloud(vec2 q) {
  float n = texture2D(grain, q).r * 0.50;
  n += texture2D(grain, q * 2.03 + 0.17).r * 0.26;
  n += texture2D(grain, q * 4.11 + 0.41).r * 0.15;
  n += texture2D(grain, q * 8.30 + 0.73).r * 0.09;
  return n;
}

// the wrinkles of the cloud move with the wind
float wrinkles(vec2 at, vec2 w) {
  vec2 q = at * vec2(1.6, 1.0) * 1.15;
  float a = fract(time * 0.35), b = fract(time * 0.35 + 0.5);
  float n = mix(cloud(q - w * a), cloud(q - w * b + 0.37), abs(1.0 - 2.0 * a));
  return clamp((n - 0.28) * 2.3, 0.0, 1.0);
}

float thick(float d, float n) { return max(0.0, d * (0.25 + 2.3 * n) - 0.16 * (1.0 - n)); }

vec3 rainbow(float h) { return 0.62 + 0.38 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67))); }

// tiny stars that blink
float glints(vec2 at) {
  vec2 q = at * vec2(96.0, 60.0);
  vec2 id = floor(q);
  vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5);
  float d = length(fract(q) - 0.25 - 0.5 * h.xy);
  return smoothstep(0.24, 0.0, d) * step(0.45, h.z) * pow(max(0.0, sin(time * 5.0 + h.z * 90.0)), 4.0);
}

void main() {
  vec4 s = smoothLook(uv);
  if (s.r + s.g + s.b + s.a < 0.012) { gl_FragColor = vec4(0.0); return; }
  vec2 w = (texture2D(wind, uv).rg - 0.5) * 0.55;
  float n = wrinkles(uv, w);

  // look towards the sun: more gas in the way means more shadow
  vec2 sun = vec2(-0.011, -0.017);
  vec4 s1 = smoothLook(uv + sun), s2 = smoothLook(uv + sun * 2.6);
  float n1 = wrinkles(uv + sun, w);
  float shade = thick(s1.r + s1.g + s1.a, n1) + 0.6 * (s2.r + s2.g + s2.a);
  float light = exp(-0.85 * shade);

  float gas = thick(s.r, n), glit = thick(s.g, n), soot = thick(s.a, n);
  float all = gas + glit + soot + 0.0001;
  vec3 gasCol = mix(vec3(0.34, 0.36, 0.03), vec3(1.0, 0.98, 0.52), light);
  gasCol = mix(gasCol, vec3(0.06, 0.22, 0.07) + vec3(0.25, 0.75, 0.22) * (0.25 + 0.75 * n) * (0.4 + light), night);
  vec3 glitCol = rainbow(uv.x * 2.2 - uv.y * 1.6 + n * 0.7 + time * 0.12) * (0.55 + 0.6 * light);
  glitCol += glints(uv) * 1.4;
  vec3 sootCol = mix(vec3(0.03), vec3(0.34, 0.31, 0.28), light) * (1.0 - 0.6 * night);
  vec3 col = (gasCol * gas + glitCol * glit + sootCol * soot) / all;
  float alpha = 0.93 * (1.0 - exp(-2.3 * all));

  // fire
  float t = s.b * (0.10 + 1.45 * n);
  float f = smoothstep(0.10, 0.55, t);
  vec3 fire = vec3(0.55, 0.05, 0.0) * smoothstep(0.08, 0.35, t)
            + vec3(0.45, 0.27, 0.01) * smoothstep(0.30, 0.85, t)
            + vec3(0.0, 0.48, 0.06) * smoothstep(0.80, 1.7, t)
            + vec3(0.0, 0.18, 0.65) * smoothstep(1.7, 3.2, t);
  col = mix(col, min(fire, 1.0), f);
  alpha = max(alpha * (1.0 - f), 0.0) + f;

  gl_FragColor = vec4(min(col, 1.0) * alpha, alpha);
}`;

class GasView {
  constructor(gas, width, height) {
    this.gas = gas;
    this.canvas = document.createElement("canvas");
    this.stuff = new Uint8Array(gas.n * 4);
    this.wind = new Uint8Array(gas.n * 4);
    const gl = this.canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true });
    this.ok = !!gl && this.start(gl, width, height);
    if (!this.ok) {
      // no WebGL: plain blurry clouds
      this.canvas = document.createElement("canvas");
      this.canvas.width = gas.w;
      this.canvas.height = gas.h;
      this.flat = this.canvas.getContext("2d");
      this.pixels = this.flat.createImageData(gas.w, gas.h);
    }
  }

  start(gl, width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, GAS_VERTEX],
      [gl.FRAGMENT_SHADER, GAS_FRAGMENT],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn(gl.getShaderInfoLog(s));
        return false;
      }
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    this.at = (name) => gl.getUniformLocation(program, name);
    this.textures = ["stuff", "wind", "grain"].map((name, i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      const wrap = name === "grain" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(this.at(name), i);
      return t;
    });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, GasView.grain());
    gl.uniform2f(this.at("grid"), this.gas.w, this.gas.h);
    gl.viewport(0, 0, width, height);
    this.canvas.addEventListener("webglcontextlost", () => (this.lost = true));
    return true;
  }

  // smooth noise that repeats, 256 x 256
  static grain() {
    const size = 256;
    const out = new Uint8Array(size * size * 4);
    const cells = 16;
    const dots = Float32Array.from({ length: cells * cells }, Math.random);
    const ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells;
        const gy = (y / size) * cells;
        const x0 = gx | 0;
        const y0 = gy | 0;
        const x1 = (x0 + 1) % cells;
        const y1 = (y0 + 1) % cells;
        const fx = ease(gx - x0);
        const fy = ease(gy - y0);
        const top = dots[y0 * cells + x0] * (1 - fx) + dots[y0 * cells + x1] * fx;
        const low = dots[y1 * cells + x0] * (1 - fx) + dots[y1 * cells + x1] * fx;
        out.fill(255 * (top * (1 - fy) + low * fy), (y * size + x) * 4, (y * size + x) * 4 + 4);
      }
    }
    return out;
  }

  render(seconds, night) {
    const { gas, glitter, heat, smoke, u, v, n, w, h } = this.gas;
    if (this.lost) return;
    if (!this.ok) {
      const d = this.pixels.data;
      for (let k = 0; k < n; k++) {
        const f = Math.min(1, heat[k]);
        const a = gas[k] + glitter[k] + smoke[k];
        d[k * 4] = 190 + 65 * f;
        d[k * 4 + 1] = 200 - 70 * f;
        d[k * 4 + 2] = 70 + 150 * Math.min(1, glitter[k] * 2) - 60 * f;
        d[k * 4 + 3] = 255 * Math.max(f, 0.85 * (1 - Math.exp(-1.5 * a)));
      }
      this.flat.putImageData(this.pixels, 0, 0);
      return;
    }
    const a = this.stuff;
    const b = this.wind;
    const pack = (x) => Math.min(255, 255 * Math.sqrt(x / 2.5));
    for (let k = 0; k < n; k++) {
      const q = k * 4;
      a[q] = pack(gas[k]);
      a[q + 1] = pack(glitter[k]);
      a[q + 2] = pack(heat[k]);
      a[q + 3] = pack(smoke[k]);
      b[q] = 127.5 + Math.max(-127, Math.min(127, u[k] * 42));
      b[q + 1] = 127.5 + Math.max(-127, Math.min(127, v[k] * 42));
    }
    const gl = this.gl;
    [a, b].forEach((data, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    });
    gl.uniform1f(this.at("time"), seconds);
    gl.uniform1f(this.at("night"), night);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // the grid has one extra cell on every side
  draw(ctx) {
    const { w, h, cell } = this.gas;
    ctx.drawImage(this.canvas, -cell, -cell, w * cell, h * cell);
  }
}

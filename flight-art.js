'use strict';

// TEMPLAR · Vuelo entre ciudades — arte procedural (pixel art) del shoot'em up.
// Todo se genera en código: sprites en una rejilla 2× (medio píxel lógico) con contorno
// y luz automática desde arriba a la izquierda; fondos en teselas 1× cacheadas que se
// generan poco a poco (presupuesto por frame) y se componen en un búfer 640×362.
window.TemplarFlightArt = (() => {
  const W = 640, H = 360, T = 384, SP = 2;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clamp01 = (v) => clamp(+v || 0, 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const i0 = (v) => Math.floor(v) | 0;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function ctx2d(c) {
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return g;
  }

  // ---------------------------------------------------------------- hashing / noise
  function hash(a, b = 0, c = 0) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x3c6ef372 | 0, 0x165667b1) ^ Math.imul((c | 0) + 0x7f4a7c15 | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const BIG = 1 << 20;
  function vnoise(x, y, py, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    const a = hash(xi, y0, seed), b = hash(xi + 1, y0, seed), c = hash(xi, y1, seed), d = hash(xi + 1, y1, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  // Value noise with a precomputed lattice (much faster than hashing per sample).
  // x spans [0, W] (+margin), y is periodic with `py` lattice cells.
  function lattice(scaleX, scaleY, py, seed) {
    const nx = Math.ceil((W + 4) / scaleX) + 2;
    const v = new Float32Array(nx * py);
    for (let j = 0; j < py; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = hash(i - 1, j, seed);
    return (x, y) => {
      const fxs = x / scaleX + 1, fys = y / scaleY;
      const xi = Math.floor(fxs), yi = Math.floor(fys);
      const fx = fxs - xi, fy = fys - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const x0 = clamp(xi, 0, nx - 1), x1 = clamp(xi + 1, 0, nx - 1);
      const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
      const a = v[y0 * nx + x0], b = v[y0 * nx + x1], c = v[y1 * nx + x0], d = v[y1 * nx + x1];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

  // ---------------------------------------------------------------- colours
  const parsed = new Map();
  function C(v) {
    if (typeof v === 'number') return v;
    let r = parsed.get(v);
    if (r === undefined) {
      let s = v.replace('#', '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      r = parseInt(s.slice(0, 6), 16);
      parsed.set(v, r);
    }
    return r;
  }
  const P = (...list) => list.map(C);
  function mul(c, f) {
    const r = clamp(Math.round(((c >> 16) & 255) * f), 0, 255);
    const g = clamp(Math.round(((c >> 8) & 255) * f), 0, 255);
    const b = clamp(Math.round((c & 255) * f), 0, 255);
    return (r << 16) | (g << 8) | b;
  }
  function mixc(a, b, t) {
    const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
    const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
    const bl = Math.round(lerp(a & 255, b & 255, t));
    return (r << 16) | (g << 8) | bl;
  }
  function css(c, a) {
    c = C(c);
    if (a === undefined || a >= 1) return '#' + (c | 0x1000000).toString(16).slice(1);
    return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${Math.max(0, a).toFixed(3)})`;
  }
  const ramp = (pal, v) => pal[clamp(Math.floor(v * pal.length), 0, pal.length - 1)];

  // ---------------------------------------------------------------- sprite painter
  // Source coordinates: origin at the sprite centre, y grows downwards, ships authored nose-up.
  // Pixel centres are inverse-mapped (bank warp, vertical flip) so every shape stays crisp.
  function pointInPoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function segDist(x, y, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const l = dx * dx + dy * dy;
    let t = l ? ((x - x0) * dx + (y - y0) * dy) / l : 0;
    t = clamp(t, 0, 1);
    const ex = x0 + dx * t - x, ey = y0 + dy * t - y;
    return Math.sqrt(ex * ex + ey * ey);
  }
  const mirror = (pts) => pts.map(([x, y]) => [-x, y]);

  class Sprite {
    constructor(w, h, { bank = 0, flip = false, outline = '#0d0b12', rim = 1 } = {}) {
      this.w = w;
      this.h = h;
      this.px = new Int32Array(w * h).fill(-1);
      this.em = new Uint8Array(w * h);
      this.bank = bank;
      this.kb = bank * 0.2;
      this.flip = flip;
      this.outline = C(outline);
      this.rim = rim;
    }
    warp(x) { return x >= 0 ? x * (1 - this.kb) : x * (1 + this.kb); }
    unwarp(X) { return X >= 0 ? X / (1 - this.kb) : X / (1 + this.kb); }
    fill(x0, y0, x1, y1, test, color, glow) {
      const cx = this.w / 2, cy = this.h / 2;
      const sx0 = this.warp(x0), sx1 = this.warp(x1);
      const sy0 = this.flip ? -y1 : y0, sy1 = this.flip ? -y0 : y1;
      const i0 = Math.max(0, Math.floor(sx0 + cx - 1)), i1 = Math.min(this.w - 1, Math.ceil(sx1 + cx + 1));
      const j0 = Math.max(0, Math.floor(sy0 + cy - 1)), j1 = Math.min(this.h - 1, Math.ceil(sy1 + cy + 1));
      const fn = typeof color === 'function';
      const fixed = color === null || fn ? 0 : C(color);
      for (let j = j0; j <= j1; j++) {
        const Y = j + 0.5 - cy;
        const y = this.flip ? -Y : Y;
        for (let i = i0; i <= i1; i++) {
          const x = this.unwarp(i + 0.5 - cx);
          if (!test(x, y)) continue;
          const k = j * this.w + i;
          if (color === null) {
            this.px[k] = -1;
            this.em[k] = 0;
            continue;
          }
          let c = fn ? color(x, y) : fixed;
          if (c == null || c < 0) continue;
          c = C(c);
          if (!glow && this.kb) c = mul(c, 1 - this.bank * 0.2 * clamp(x / 14, -1, 1));
          this.px[k] = c;
          this.em[k] = glow ? 1 : 0;
        }
      }
    }
    poly(pts, color, glow) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      this.fill(x0, y0, x1, y1, (x, y) => pointInPoly(x, y, pts), color, glow);
    }
    polyM(pts, color, glow) { this.poly(pts, color, glow); this.poly(mirror(pts), color, glow); }
    sym(half, color, glow) { this.poly(half.concat(mirror(half).reverse()), color, glow); }
    ellipse(cx, cy, rx, ry, color, glow) {
      this.fill(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, color, glow);
    }
    ellipseM(cx, cy, rx, ry, color, glow) { this.ellipse(cx, cy, rx, ry, color, glow); this.ellipse(-cx, cy, rx, ry, color, glow); }
    line(x0, y0, x1, y1, w, color, glow) {
      const r = w / 2;
      this.fill(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, (x, y) => segDist(x, y, x0, y0, x1, y1) <= r, color, glow);
    }
    lineM(x0, y0, x1, y1, w, color, glow) { this.line(x0, y0, x1, y1, w, color, glow); this.line(-x0, y0, -x1, y1, w, color, glow); }
    path(pts, w0, w1, color, glow) {
      for (let i = 0; i < pts.length - 1; i++) {
        const w = lerp(w0, w1, i / Math.max(1, pts.length - 2));
        this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, color, glow);
      }
    }
    shape(x0, y0, x1, y1, test, color, glow) { this.fill(x0, y0, x1, y1, test, color, glow); }
    toCanvas() {
      const { w, h, px, em } = this;
      const out = new Int32Array(px);
      if (this.rim) {
        for (let j = 0; j < h; j++) {
          for (let i = 0; i < w; i++) {
            const k = j * w + i;
            const c = px[k];
            if (c < 0 || em[k]) continue;
            const up = j > 0 ? px[k - w] : -1, left = i > 0 ? px[k - 1] : -1;
            const down = j < h - 1 ? px[k + w] : -1, right = i < w - 1 ? px[k + 1] : -1;
            if (up < 0 || left < 0) out[k] = mixc(c, 0xffffff, 0.2 * this.rim);
            else if (down < 0 || right < 0) out[k] = mul(c, 1 - 0.28 * this.rim);
          }
        }
      }
      const c = makeCanvas(w, h);
      const g = c.getContext('2d');
      const img = g.createImageData(w, h);
      const d = img.data;
      const ol = this.outline;
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const k = j * w + i;
          let col = out[k];
          if (col < 0) {
            if (ol < 0) continue;
            const near = (i > 0 && px[k - 1] >= 0) || (i < w - 1 && px[k + 1] >= 0) || (j > 0 && px[k - w] >= 0) || (j < h - 1 && px[k + w] >= 0);
            if (!near) continue;
            col = ol;
          }
          const o = k * 4;
          d[o] = (col >> 16) & 255;
          d[o + 1] = (col >> 8) & 255;
          d[o + 2] = col & 255;
          d[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      return c;
    }
  }

  // Cross pattée test (arms flare towards the tips).
  function patteeTest(cx, cy, s, inner = 0.26, outer = 0.66) {
    return (x, y) => {
      const u = Math.abs(x - cx) / s, v = Math.abs(y - cy) / s;
      if (u > 1 || v > 1) return false;
      return u <= inner + (outer - inner) * v * v || v <= inner + (outer - inner) * u * u;
    };
  }
  function pattee(S, cx, cy, s, color, glow, inner, outer) {
    S.shape(cx - s, cy - s, cx + s, cy + s, patteeTest(cx, cy, s, inner, outer), color, glow);
  }

  // ---------------------------------------------------------------- palettes
  const PAL = {
    silver: P('#3a414e', '#58616f', '#7f8a99', '#a7b1bd', '#cdd4dc', '#eef2f6'),
    white: P('#7a828f', '#a1a9b4', '#c4cbd3', '#e0e5ea', '#f6f8fa'),
    gold: P('#5e3a10', '#93621f', '#c99234', '#efc25f', '#ffeaa8'),
    red: P('#430a0c', '#76100f', '#a91c1b', '#d3322a', '#f05a44'),
    glass: P('#081430', '#12356b', '#2462aa', '#4f9fe2', '#bfe8ff'),
    gun: P('#101017', '#1b1c24', '#2a2b35', '#3c3e4b', '#565867', '#7a7c8c'),
    ember: P('#4a0a10', '#8e101c', '#d0202e', '#ff4c4c', '#ffb0a0'),
  };
  const DRAGON_PAL = {
    basilisco: {
      body: P('#260a08', '#43120e', '#651b12', '#8c2a17', '#b84a24'),
      wing: P('#320b09', '#55130f', '#7d1f17', '#a8341f', '#d65a2a'),
      bone: P('#1e0806', '#3a110c', '#6e2a18'),
      glow: P('#ff7a22', '#ffc85a', '#fff0b0'),
      eye: C('#ffe46a'), horn: P('#8a6a4a', '#c9a77a'), outline: '#120504',
    },
    quimera: {
      body: P('#140a22', '#25133a', '#381e58', '#512b7c', '#7342a8'),
      wing: P('#1a0d2e', '#301852', '#47247a', '#6634a8', '#9152d8'),
      bone: P('#0e0718', '#21103a', '#3f2466'),
      glow: P('#c24cff', '#f08aff', '#ffd8ff'),
      eye: C('#ff6ad5'), horn: P('#6d5a86', '#b4a3cf'), outline: '#090512',
    },
    plaga: {
      body: P('#0f140a', '#1b2512', '#2a381b', '#405424', '#5c742e'),
      wing: P('#161e0d', '#273516', '#3e521e', '#5d7d26', '#8ab234'),
      bone: P('#0b0f06', '#1c260f', '#3a4a1c'),
      glow: P('#7fe02a', '#c4ff5a', '#efffb8'),
      eye: C('#d8ff4a'), horn: P('#5a5a3a', '#9a9a6a'), outline: '#060803',
    },
  };

  // ---------------------------------------------------------------- ship builders
  function buildCommander(S) {
    const { silver, white, gold, red, glass } = PAL;
    const wing = [[6, -6], [14, -2], [26, 5.5], [36, 12.5], [38, 15], [38, 21], [31, 23], [22, 22], [15, 25.5], [8, 26.5]];
    const leY = (x) => -6 + (Math.abs(x) - 6) * 0.62;
    S.polyM(wing, (x, y) => ramp(white, 0.98 - (y - leY(x)) * 0.034 + (x < 0 ? 0.05 : 0) - Math.abs(x) * 0.002));
    // panel line + trailing strip
    S.lineM(15, 4.5, 33, 15.5, 0.8, white[1]);
    S.lineM(15, 24.6, 37, 21.6, 1.3, silver[2]);
    // gold leading edge
    S.lineM(6.5, -5.2, 36.6, 13.4, 1.5, gold[3]);
    S.lineM(9, -3.2, 36, 14.5, 0.6, gold[1]);
    // wing-tip cannons
    S.polyM([[34.6, 2], [36.2, -0.6], [37.8, 2], [38.2, 17], [34.6, 17]], (x) => ramp(silver, 0.8 - (Math.abs(x) - 34.6) * 0.12));
    S.polyM([[34.6, 2], [36.2, -1], [37.8, 2], [37.8, 4.2], [34.6, 4.2]], gold[3]);
    // red templar crosses
    pattee(S, 23.5, 11.5, 6.2, red[0]);
    pattee(S, -23.5, 11.5, 6.2, red[0]);
    const crossCol = (x, y) => ramp(red, 0.78 - (y - 11.5) * 0.05 - (Math.abs(x) - 23.5) * 0.03);
    pattee(S, 23.5, 11.5, 5.1, crossCol);
    pattee(S, -23.5, 11.5, 5.1, crossCol);
    // canards
    S.polyM([[4.5, -21], [12, -15.5], [12.6, -11.5], [4.5, -11.5]], (x, y) => ramp(white, 0.9 - (y + 21) * 0.04));
    S.lineM(5, -20.6, 12.2, -15.2, 1, gold[3]);
    // nacelles (3 engines: centre + two pods)
    const nac = [[10, -4], [11.2, -9.5], [13.8, -9.5], [15, -4], [15.6, 22], [14.6, 25.5], [10.4, 25.5], [9.4, 22]];
    S.polyM(nac, (x, y) => {
      const t = (Math.abs(x) - 12.5) / 3 * (x < 0 ? -1 : 1);
      return ramp(silver, 0.66 - t * 0.34 - Math.max(0, y - 14) * 0.012);
    });
    S.polyM([[9.6, 3], [15.4, 3], [15.5, 5.2], [9.5, 5.2]], (x) => ramp(gold, 0.85 - (x < 0 ? -x - 9.5 : x - 9.5) * 0.08));
    S.polyM([[9.4, 18.5], [15.6, 18.5], [15.6, 19.6], [9.4, 19.6]], gold[1]);
    S.ellipseM(12.5, -8.6, 1.7, 0.9, silver[0]);
    // tail fins
    S.polyM([[5, 15], [10, 26], [10.4, 31], [6, 29]], (x, y) => ramp(white, 0.8 - (y - 15) * 0.03));
    S.lineM(5.4, 15.6, 9.9, 26, 0.9, gold[2]);
    // fuselage
    const fus = [[0, -37.5], [1.6, -34.5], [3.1, -28], [4.3, -20], [5.1, -12], [5.7, -4], [6.6, 6], [7, 16], [6.6, 26], [5.1, 32], [3, 34.5]];
    S.sym(fus, (x, y) => ramp(silver, 0.7 - x / 7 * 0.36 - (y > 24 ? 0.14 : 0) + (y < -26 ? 0.08 : 0)));
    S.line(0, -8, 0, 30, 0.7, silver[2]);
    S.lineM(3, -10, 3.8, 25, 0.9, gold[3]);
    // nose
    S.poly([[0, -38], [1.7, -33.5], [-1.7, -33.5]], gold[3]);
    S.poly([[-1.9, -32.8], [1.9, -32.8], [2.2, -31.6], [-2.2, -31.6]], gold[1]);
    // canopy
    S.ellipse(0, -19.5, 3.5, 8.2, gold[2]);
    S.ellipse(0, -19.5, 2.7, 7.2, (x, y) => ramp(glass, 0.62 - x * 0.12 - (y + 19.5) * 0.05), true);
    S.line(-0.9, -24.5, -0.9, -20, 0.9, glass[4], true);
    // heraldic shield emblem
    const shieldPts = (s) => [[0, -2 * s], [3.8 * s, -2 * s], [3.8 * s, 2.4 * s], [2.4 * s, 5.4 * s], [0, 7 * s]];
    S.sym(shieldPts(1).map(([x, y]) => [x * 1.2, y * 1.15 + 3.2]), gold[3]);
    S.sym(shieldPts(1).map(([x, y]) => [x * 0.88, y * 0.86 + 3.6]), (x, y) => ramp(white, 0.95 - (y - 2) * 0.03));
    S.shape(-0.8, 1.6, 0.8, 9.2, (x, y) => Math.abs(x) <= 0.75 && y >= 1.7 && y <= 9.2, red[2]);
    S.shape(-2.8, 3.4, 2.8, 4.9, (x, y) => Math.abs(x) <= 2.7 && y >= 3.4 && y <= 4.9, red[2]);
    // nozzles
    S.ellipse(0, 34, 2.7, 1.9, '#14171f');
    S.ellipse(0, 34.4, 1.5, 1, '#8fd4ff', true);
    S.ellipseM(12.5, 25.8, 2.2, 1.5, '#14171f');
    S.ellipseM(12.5, 26.1, 1.2, 0.8, '#8fd4ff', true);
  }

  function buildEscort(S) {
    const { silver, white, gold, red, glass } = PAL;
    const wing = [[4, -4], [12, 2], [23, 10.5], [26, 14], [25.4, 17.2], [16, 16.4], [5, 18.5]];
    S.polyM(wing, (x, y) => ramp(white, 0.9 - (y + 4 - (Math.abs(x) - 4) * 0.66) * 0.04 + (x < 0 ? 0.05 : 0)));
    S.lineM(4.5, -3.2, 24.5, 12.2, 1.1, silver[3]);
    S.polyM([[22.8, 9.2], [26.2, 13.6], [25.6, 17.2], [22.8, 16.8]], red[2]);
    pattee(S, 14.6, 10.8, 4.6, red[0]);
    pattee(S, -14.6, 10.8, 4.6, red[0]);
    pattee(S, 14.6, 10.8, 3.7, (x, y) => ramp(red, 0.75 - (y - 10.8) * 0.06));
    pattee(S, -14.6, 10.8, 3.7, (x, y) => ramp(red, 0.75 - (y - 10.8) * 0.06));
    S.polyM([[3.6, 12], [8.4, 20.5], [8.6, 24], [4.2, 22]], (x, y) => ramp(silver, 0.8 - (y - 12) * 0.04));
    const fus = [[0, -28.5], [1.5, -25], [2.8, -18], [3.8, -9], [4.5, 1], [4.9, 11], [4.2, 19], [2.6, 23.5]];
    S.sym(fus, (x, y) => ramp(silver, 0.72 - x / 5 * 0.36 - (y > 16 ? 0.12 : 0)));
    S.poly([[0, -29], [1.3, -25.5], [-1.3, -25.5]], gold[3]);
    S.lineM(2.2, -6, 2.8, 17, 0.7, gold[2]);
    S.ellipse(0, -14.5, 2.6, 6, silver[0]);
    S.ellipse(0, -14.5, 1.9, 5.2, (x, y) => ramp(glass, 0.6 - x * 0.15 - (y + 14.5) * 0.06), true);
    S.line(-0.6, -18, -0.6, -15, 0.8, glass[4], true);
    S.ellipse(0, 23.4, 2.2, 1.5, '#14171f');
    S.ellipse(0, 23.8, 1.2, 0.8, '#8fd4ff', true);
  }

  function buildErebus(S) {
    const { gun, ember } = PAL;
    const metal = (x, y) => ramp(gun, 0.72 - x / 12 * 0.2 - (y + 20) * 0.008);
    const wing = [[3, -8], [10, -1.5], [19, 7], [25, 17.5], [19.5, 14.5], [11, 9.5], [5, 13]];
    S.polyM(wing, (x, y) => ramp(gun, 0.95 - (y + 8 - (Math.abs(x) - 3) * 0.65) * 0.045 + (x < 0 ? 0.08 : 0)));
    S.lineM(3.6, -6.8, 23.8, 15.6, 1.1, ember[2], true);
    S.lineM(9.5, 4.8, 15, 9, 1, ember[1], true);
    S.polyM([[2.6, -17], [7.5, -9.5], [6.4, -6.5], [3, -8]], metal);
    S.lineM(3, -16.4, 7, -9.6, 0.7, ember[3], true);
    S.polyM([[2.4, 11], [6.4, 18.5], [6, 21], [3.2, 18]], metal);
    const fus = [[0, -25.5], [1.5, -20], [3, -11], [3.7, 0], [4, 9], [3.3, 16], [2, 19.5]];
    S.sym(fus, (x, y) => ramp(gun, 0.8 - x / 4 * 0.3 - (y > 12 ? 0.15 : 0)));
    S.line(0, -4, 0, 16, 0.8, ember[1], true);
    S.ellipse(0, -11.5, 2.4, 5.4, gun[0]);
    S.ellipse(0, -11.5, 1.7, 4.6, (x, y) => ramp(ember, 0.8 - (y + 11.5) * 0.06 - x * 0.1), true);
    S.line(-0.5, -14.5, -0.5, -12.5, 0.7, ember[4], true);
    S.ellipseM(1.8, 19.4, 1.3, 1.2, '#08080c');
    S.ellipseM(1.8, 19.7, 0.8, 0.7, ember[3], true);
  }

  function buildCerbero(S) {
    const { gun, ember, silver } = PAL;
    const wing = [[6, -6], [19, 0], [31, 9.5], [33.5, 18], [28, 19.5], [18, 17.5], [10, 22]];
    S.polyM(wing, (x, y) => ramp(gun, 0.84 - (y + 6 - (Math.abs(x) - 6) * 0.6) * 0.04 + (x < 0 ? 0.07 : 0)));
    S.lineM(7, -4.6, 31.5, 10.6, 1.4, ember[2], true);
    // armour plates
    S.polyM([[18, 5], [27, 11.5], [27, 15.5], [18, 13]], gun[4]);
    S.lineM(18.5, 9, 26.5, 13.8, 0.8, ember[1], true);
    // wing-tip guns
    S.polyM([[29.2, -3], [31, -5.2], [32.8, -3], [32.8, 11], [29.2, 11]], (x) => ramp(gun, 0.85 - (Math.abs(x) - 29) * 0.12));
    S.polyM([[29.2, -3], [31, -5.6], [32.8, -3], [32.8, -1.4], [29.2, -1.4]], ember[2], true);
    // missiles under wings
    for (const mx of [21.5, 24.5]) {
      S.lineM(mx, 1 + (mx - 21.5) * 0.6, mx, 10 + (mx - 21.5) * 0.6, 1.8, silver[2]);
      S.lineM(mx, 0.6 + (mx - 21.5) * 0.6, mx, 2 + (mx - 21.5) * 0.6, 1.8, ember[2], true);
    }
    // engine pods
    const pod = [[10, -14], [11.6, -18.5], [15.4, -18.5], [17, -14], [17.6, 20], [16.2, 24.5], [10.8, 24.5], [9.4, 20]];
    S.polyM(pod, (x, y) => {
      const t = (Math.abs(x) - 13.5) / 3.6 * (x < 0 ? -1 : 1);
      return ramp(gun, 0.72 - t * 0.3 - Math.max(0, y - 14) * 0.015);
    });
    S.polyM([[9.6, -2], [17.4, -2], [17.4, 0.4], [9.6, 0.4]], ember[1], true);
    S.polyM([[9.6, 12], [17.4, 12], [17.4, 13.2], [9.6, 13.2]], gun[0]);
    S.ellipseM(13.5, -17.6, 2, 1, gun[0]);
    // fuselage
    const fus = [[0, -31.5], [2.2, -28], [4.4, -21], [5.8, -12], [6.8, 0], [7.2, 12], [6.6, 22], [5, 26.5]];
    S.sym(fus, (x, y) => ramp(gun, 0.78 - x / 7 * 0.3 - (y > 18 ? 0.14 : 0)));
    S.lineM(3, -31.5, 3, -24, 1.2, gun[5]);
    S.lineM(4.6, -6, 5.2, 20, 0.8, ember[1], true);
    S.polyM([[0.8, 2], [4.4, 5], [4.4, 7], [0.8, 4.4]], ember[2], true);
    S.ellipse(0, -16, 2.8, 6.2, gun[0]);
    S.ellipse(0, -16, 2, 5.3, (x, y) => ramp(ember, 0.82 - (y + 16) * 0.05 - x * 0.08), true);
    S.line(-0.6, -19.5, -0.6, -16.5, 0.8, ember[4], true);
    // nozzles (3)
    S.ellipse(0, 26.4, 3, 2, '#08080c');
    S.ellipse(0, 26.8, 1.7, 1.1, ember[3], true);
    S.ellipseM(13.5, 24.4, 2.6, 1.6, '#08080c');
    S.ellipseM(13.5, 24.8, 1.4, 0.9, ember[3], true);
  }

  const FLAP = [[1.0, 0.2], [0.94, -0.6], [0.8, -1], [0.64, -0.4], [0.7, 0.5], [0.88, 1]];
  function buildDragon(S, kind, frame) {
    const pal = DRAGON_PAL[kind];
    const [span, lift] = FLAP[frame % FLAP.length];
    const sway = Math.sin((frame / FLAP.length) * TAU);
    const Sh = [4.6, -7];
    const E = [4.6 + 10 * span, -15 - 3 * lift];
    const Wr = [4.6 + 19 * span, -19.5 - 4.5 * lift];
    const F1 = [4.6 + 33.6 * span, -9 - 4 * lift];
    const F2 = [4.6 + 31 * span, 5 - 2 * lift];
    const F3 = [4.6 + 22 * span, 13.5 - lift];
    const F4 = [4.6 + 12 * span, 16.5];
    const R = [5.2, 9];
    const reach = F1[0] - Wr[0] + 12;
    const pull = (a, b, k) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      return [lerp(mx, Wr[0], k), lerp(my, Wr[1], k)];
    };
    const memb = [Sh, E, Wr, F1, pull(F1, F2, 0.34), F2, pull(F2, F3, 0.3), F3, pull(F3, F4, 0.26), F4, pull(F4, R, 0.2), R];
    const wingCol = (x, y) => {
      const dx = Math.abs(x) - Wr[0], dy = y - Wr[1];
      const d = Math.sqrt(dx * dx + dy * dy) / reach;
      return ramp(pal.wing, 0.18 + d * 0.72 + (x < 0 ? 0.07 : 0));
    };
    S.polyM(memb, wingCol);
    if (kind === 'plaga') {
      // tattered membrane: tears along the trailing edge
      const tears = [[pull(F1, F2, 0.12), 2.6], [pull(F2, F3, 0.08), 2.2], [pull(F3, F4, 0.05), 1.6], [[lerp(Wr[0], F2[0], 0.62), lerp(Wr[1], F2[1], 0.62)], 1.2]];
      for (const [[tx, ty], tr] of tears) {
        S.ellipse(tx, ty, tr, tr * 0.9, null);
        S.ellipse(-tx, ty, tr, tr * 0.9, null);
      }
    }
    // membrane folds between the fingers
    for (const F of [F1, F2, F3]) S.lineM(lerp(Wr[0], F[0], 0.25), lerp(Wr[1], F[1], 0.25) + 2.2, lerp(Wr[0], F[0], 0.8), lerp(Wr[1], F[1], 0.8) + 2.6, 0.7, pal.wing[1]);
    // glowing veins
    S.lineM(Wr[0], Wr[1] + 1, lerp(Wr[0], F1[0], 0.82), lerp(Wr[1], F1[1], 0.82) + 2.2, 0.7, pal.glow[0], true);
    S.lineM(Wr[0], Wr[1] + 1.4, lerp(Wr[0], F3[0], 0.75) - 1.2, lerp(Wr[1], F3[1], 0.75), 0.6, pal.glow[0], true);
    // bones
    S.lineM(Sh[0], Sh[1], E[0], E[1], 2.8, pal.bone[1]);
    S.lineM(E[0], E[1], Wr[0], Wr[1], 2.2, pal.bone[1]);
    for (const [F, w] of [[F1, 1.4], [F2, 1.3], [F3, 1.2], [F4, 1.1]]) S.lineM(Wr[0], Wr[1], F[0], F[1], w, pal.bone[0]);
    S.lineM(Sh[0] + 0.5, Sh[1] - 0.7, E[0], E[1] - 0.7, 0.8, pal.bone[2]);
    S.lineM(E[0], E[1] - 0.6, Wr[0], Wr[1] - 0.6, 0.7, pal.bone[2]);
    S.ellipseM(Wr[0], Wr[1], 1.4, 1.4, pal.horn[1]);
    S.lineM(Wr[0], Wr[1] - 1, Wr[0] + 1.2, Wr[1] - 3.6, 0.9, pal.horn[1]);
    for (const F of [F1, F2]) S.ellipseM(F[0], F[1], 0.7, 0.7, pal.horn[0]);
    // tail (behind body)
    const tail = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      tail.push([sway * 4.5 * Math.sin(t * 2.4) * t, 8 + 23 * t]);
    }
    for (let i = 0; i < tail.length - 1; i++) {
      const w = lerp(5.2, 1.3, i / (tail.length - 2));
      S.line(tail[i][0], tail[i][1], tail[i + 1][0], tail[i + 1][1], w, (x, y) => ramp(pal.body, 0.62 - (x - tail[i][0]) * 0.12 - y * 0.004));
    }
    const tip = tail[tail.length - 1];
    if (kind === 'quimera') {
      S.line(tip[0], tip[1] - 2, tip[0] - 3.2, tip[1] + 2.6, 1.2, pal.glow[0], true);
      S.line(tip[0], tip[1] - 2, tip[0] + 3.2, tip[1] + 2.6, 1.2, pal.glow[0], true);
    } else {
      S.poly([[tip[0], tip[1] - 2.6], [tip[0] + 2.6, tip[1] + 0.6], [tip[0], tip[1] + 3.8], [tip[0] - 2.6, tip[1] + 0.6]], kind === 'plaga' ? pal.glow[0] : pal.body[3], kind === 'plaga');
    }
    // hind legs
    S.lineM(4.5, 5, 7.5, 10.5, 1.8, pal.body[1]);
    S.lineM(7.5, 10.5, 8.2, 12.2, 0.9, pal.horn[1]);
    // body
    S.ellipse(0, -1.5, 6.2, 11.6, (x, y) => ramp(pal.body, 0.7 - x / 6 * 0.3 - (y + 1.5) * 0.01));
    // neck + head
    S.line(0, -12, 0, -20, 5.2, (x, y) => ramp(pal.body, 0.68 - x * 0.08));
    const head = [[0, -33], [2.2, -31], [3.4, -27], [4.2, -23], [2.8, -19.5], [0, -19]];
    S.sym(head, (x, y) => ramp(pal.body, 0.82 - x / 4 * 0.3 + (y + 33) * -0.008));
    // horns
    const hornCol = (x, y) => ramp(pal.horn, 0.6 - (y + 24) * 0.08);
    S.lineM(3, -24.5, 6.2, -19.5, 1.2, hornCol);
    S.lineM(6.2, -19.5, 7, -16.2, 0.8, hornCol);
    S.lineM(2.4, -22, 4.4, -17.6, 0.8, hornCol);
    if (kind === 'quimera') {
      S.lineM(1.4, -27.5, 4.5, -28.5, 0.8, pal.horn[1]);
      S.line(0, -27, 0, -21, 0.7, pal.glow[1], true);
    }
    // eyes + nostrils
    S.ellipseM(1.9, -26, 0.8, 0.9, pal.eye, true);
    S.ellipseM(0.9, -31.3, 0.45, 0.45, pal.bone[0]);
    // dorsal spikes / glowing spine
    for (let y = -17; y <= 21; y += 3.2) {
      const glow = kind !== 'quimera' || y % 2 < 1;
      S.ellipse(0, y, 0.8, 1, glow ? pal.glow[0] : pal.horn[1], glow);
    }
    if (kind === 'basilisco') {
      S.lineM(2.5, -8, 3.6, 4, 0.7, pal.glow[0], true);
      S.lineM(2.2, 5, 1.4, 9, 0.6, pal.glow[0], true);
    }
    if (kind === 'quimera') {
      S.ellipse(0, -5, 1.8, 2.2, pal.glow[1], true);
      S.ellipse(-0.4, -5.6, 0.7, 0.8, pal.glow[2], true);
    }
    if (kind === 'plaga') {
      for (const [bx, by, br] of [[3, -6, 1.1], [-2.8, 2, 0.9], [2.2, 6.5, 0.8], [-3.6, -9, 0.7]]) S.ellipse(bx, by, br, br, pal.glow[1], true);
    }
  }

  // ---------------------------------------------------------------- ship registry
  const SHIPS = {
    commander: { gw: 80, gh: 80, ally: true, build: buildCommander, outline: '#0c0a10', w: 40, h: 40, r: 11, flame: 'blue', engines: [[0, 17.5, 1.05], [-6.25, 13.4, 0.8], [6.25, 13.4, 0.8]], shadow: [9, 17] },
    escort: { gw: 56, gh: 60, ally: true, build: buildEscort, outline: '#0c0a10', w: 28, h: 30, r: 9, flame: 'blue', engines: [[0, 12.4, 0.85]], shadow: [8, 15] },
    erebus: { gw: 52, gh: 52, build: buildErebus, outline: '#050407', w: 26, h: 26, r: 10, flame: 'red', engines: [[-0.9, -10.3, 0.55], [0.9, -10.3, 0.55]], shadow: [7, 13] },
    cerbero: { gw: 68, gh: 68, build: buildCerbero, outline: '#050407', w: 34, h: 34, r: 14, flame: 'red', engines: [[0, -13.8, 0.9], [-6.75, -12.8, 0.75], [6.75, -12.8, 0.75]], shadow: [8, 15] },
    basilisco: { gw: 80, gh: 72, dragon: true, w: 40, h: 36, r: 14, shadow: [10, 18] },
    quimera: { gw: 80, gh: 72, dragon: true, w: 40, h: 36, r: 14, shadow: [10, 18] },
    plaga: { gw: 80, gh: 72, dragon: true, w: 40, h: 36, r: 13, shadow: [10, 18] },
  };
  const sizes = {};
  for (const k of Object.keys(SHIPS)) sizes[k] = { w: SHIPS[k].w, h: SHIPS[k].h, r: SHIPS[k].r };

  const spriteCache = new Map();
  function shipSprite(kind, frame) {
    const key = kind + '|' + frame;
    let e = spriteCache.get(key);
    if (e) return e;
    const def = SHIPS[kind];
    let S;
    if (def.dragon) {
      S = new Sprite(def.gw, def.gh, { flip: true, outline: DRAGON_PAL[kind].outline });
      buildDragon(S, kind, frame);
    } else {
      const bank = [-1, -0.5, 0, 0.5, 1][frame];
      S = new Sprite(def.gw, def.gh, { bank, flip: !def.ally, outline: def.outline });
      def.build(S);
    }
    e = { img: S.toCanvas(), white: null, dark: null, shadow: null };
    spriteCache.set(key, e);
    return e;
  }
  function tinted(src, fill, alpha = 1) {
    const c = makeCanvas(src.width, src.height);
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha;
    g.fillStyle = fill;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // engine flames: authored pointing down (+y), length along y
  const flameCache = new Map();
  const FLAME_COL = {
    blue: ['rgba(38,96,255,0.82)', '#4aa8ff', '#a8e4ff', '#ffffff'],
    red: ['rgba(190,16,32,0.85)', '#ff3a3a', '#ff9a70', '#fff0d8'],
  };
  function flameSprite(color, frame, up) {
    const key = color + frame + (up ? 'u' : 'd');
    let c = flameCache.get(key);
    if (c) return c;
    const gw = 10, gh = 30;
    c = makeCanvas(gw, gh);
    const g = c.getContext('2d');
    const cols = FLAME_COL[color];
    const R = rng(frame * 7919 + (color === 'red' ? 3 : 1));
    for (let j = 0; j < gh; j++) {
      const t = j / gh;
      const jitter = (R() - 0.5) * 1.2;
      const hw = Math.max(0, 4.6 * Math.pow(1 - t, 0.75) * (j < 2 ? 0.85 : 1) + jitter * (t > 0.2 ? 1 : 0.3));
      const layers = [[hw, cols[0]], [hw * 0.68, cols[1]], [hw * 0.42 * (t < 0.7 ? 1 : 0), cols[2]], [hw * 0.2 * (t < 0.4 ? 1 : 0), cols[3]]];
      for (const [w, col] of layers) {
        if (w < 0.5) continue;
        const x0 = Math.round(gw / 2 - w), x1 = Math.round(gw / 2 + w);
        g.fillStyle = col;
        g.fillRect(x0, up ? gh - 1 - j : j, Math.max(1, x1 - x0), 1);
      }
    }
    if (R() < 2) {
      g.fillStyle = cols[2];
      const sx = Math.round(3 + R() * 4), sy = Math.round(gh * (0.72 + R() * 0.2));
      g.fillRect(sx, up ? gh - 1 - sy : sy, 1, 1);
    }
    flameCache.set(key, c);
    return c;
  }
  const glowCache = new Map();
  function glowSprite(color) {
    let c = glowCache.get(color);
    if (c) return c;
    c = makeCanvas(32, 32);
    const g = c.getContext('2d');
    const col = C(color);
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, css(col, 0.9));
    grad.addColorStop(0.35, css(col, 0.38));
    grad.addColorStop(1, css(col, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    glowCache.set(color, c);
    return c;
  }
  function glow(g, color, x, y, r, a) {
    if (a <= 0 || r <= 0) return;
    const prevOp = g.globalCompositeOperation, prevA = g.globalAlpha;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = prevA * a;
    g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    g.globalCompositeOperation = prevOp;
    g.globalAlpha = prevA;
  }

  const half = (v) => Math.round(v * 2) / 2;

  function drawShip(g, kind, x, y, o = {}) {
    const def = SHIPS[kind] || SHIPS.erebus;
    if (!SHIPS[kind]) kind = 'erebus';
    const alpha = o.alpha == null ? 1 : clamp01(o.alpha);
    if (alpha <= 0) return;
    const clock = +o.clock || 0;
    const roll = clamp01(o.roll), flash = clamp01(o.flash);
    const thrust = o.thrust == null ? 0.55 : clamp01(o.thrust);
    const bank = clamp(+o.bank || 0, -1, 1);
    const reduced = !!o.reduced;
    let frame;
    if (def.dragon) {
      const f = Math.floor(clock * (reduced ? 6 : 9) + (+o.phase || 0) * 6);
      frame = ((f % 6) + 6) % 6;
    } else frame = Math.round((bank + 1) * 2);
    const e = shipSprite(kind, frame);
    const px = half(x), py = half(y);
    const w = def.w, h = def.h;
    let ax = 1, lift = 1, under = false;
    if (roll > 0 && roll < 1) {
      const c = Math.cos(roll * TAU);
      ax = Math.max(0.12, Math.abs(c));
      under = c < 0;
      lift = 1 + 0.1 * Math.sin(roll * Math.PI);
    }
    const dw = w * ax * lift, dh = h * lift;
    g.save();
    g.imageSmoothingEnabled = false;
    const base = g.globalAlpha * alpha;
    g.globalAlpha = base;
    // projected shadow on the ground
    if (o.shadow !== false) {
      if (!e.shadow) e.shadow = tinted(e.img, '#000');
      const s = 0.82;
      g.globalAlpha = base * 0.3;
      g.drawImage(e.shadow, half(px + def.shadow[0] * lift - (dw * s) / 2), half(py + def.shadow[1] * lift - (dh * s) / 2), dw * s, dh * s);
      g.globalAlpha = base;
    }
    // engine flames (behind the hull)
    if (def.engines) {
      const kb = bank * 0.2;
      const color = def.flame;
      const dir = def.ally ? 1 : -1;
      const glowCol = color === 'blue' ? '#3d8cff' : '#ff3030';
      def.engines.forEach(([ex, ey, sc], i) => {
        const wx = ex >= 0 ? ex * (1 - kb) : ex * (1 + kb);
        const fx = px + wx * ax * lift * (under ? -1 : 1), fy = py + ey * lift;
        const fr = Math.floor(clock * (reduced ? 8 : 26) + i * 1.7) % 3;
        const flick = reduced ? 1 : 0.88 + 0.12 * Math.sin(clock * 47 + i * 2.1);
        const len = (4.5 + 10 * thrust) * sc * flick;
        const fw = 5 * sc * Math.max(0.5, ax);
        glow(g, glowCol, fx, fy + dir * 1.5, (6 + 4 * thrust) * sc, 0.55);
        const img = flameSprite(color, fr, dir < 0);
        if (dir > 0) g.drawImage(img, fx - fw / 2, fy - 0.5, fw, len);
        else g.drawImage(img, fx - fw / 2, fy + 0.5 - len, fw, len);
      });
    }
    let img = e.img;
    if (under) {
      if (!e.dark) e.dark = tinted(e.img, '#0b1022', 0.42);
      img = e.dark;
    }
    const lx = half(px - dw / 2), ly = half(py - dh / 2);
    g.drawImage(img, lx, ly, dw, dh);
    if (flash > 0) {
      if (!e.white) e.white = tinted(e.img, '#ffffff');
      g.globalAlpha = base * flash;
      g.drawImage(e.white, lx, ly, dw, dh);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- projectiles
  function pix(g, x, y, w, h, col) {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  }
  function streak(g, gw, gh, maxw, head, cols, seed, sparkle) {
    const R = rng(seed);
    for (let j = 0; j < gh; j++) {
      const t = j < head ? (j + 1) / head : Math.pow(1 - (j - head) / (gh - head), 0.65);
      const w = maxw * t;
      const layers = [[w, cols[0]], [w * 0.66, cols[1]], [j < gh * 0.72 ? Math.max(j < gh * 0.55 ? 0.5 : 0, w * 0.3) : 0, cols[2]]];
      for (const [lw, col] of layers) {
        if (lw < 0.45) continue;
        const x0 = Math.round(gw / 2 - lw), x1 = Math.round(gw / 2 + lw);
        pix(g, x0, j, Math.max(1, x1 - x0), 1, col);
      }
    }
    if (sparkle) {
      for (let i = 0; i < 3; i++) pix(g, Math.floor(gw / 2 + (R() - 0.5) * gw * 0.9), Math.floor(gh * (0.6 + R() * 0.38)), 1, 1, cols[1]);
    }
  }
  function flipCanvasY(src) {
    const c = makeCanvas(src.width, src.height);
    const g = c.getContext('2d');
    g.translate(0, src.height);
    g.scale(1, -1);
    g.drawImage(src, 0, 0);
    return c;
  }
  function disc(g, cx, cy, r, col) {
    g.fillStyle = col;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      const dy = y + 0.5 - cy;
      if (Math.abs(dy) > r) continue;
      const hw = Math.sqrt(r * r - dy * dy);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
  const PROJ = {
    bolt: { gw: 8, gh: 26, up: true, frames: 2, fps: 18, glow: '#3d84ff', glowR: 7, build(g, f) { streak(g, 8, 26, 3.6, 6, ['rgba(40,100,255,0.78)', '#58b4ff', '#f2fcff'], 11 + f, true); } },
    triple: { gw: 6, gh: 20, up: true, frames: 2, fps: 18, glow: '#4a8cff', glowR: 5, build(g, f) { streak(g, 6, 20, 2.6, 5, ['rgba(70,120,255,0.72)', '#7cc6ff', '#ecfaff'], 21 + f, true); } },
    needle: { gw: 6, gh: 22, up: false, frames: 2, fps: 16, glow: '#ff2238', glowR: 5, build(g, f) { streak(g, 6, 22, 2.2, 7, ['rgba(170,12,30,0.85)', '#ff3550', '#ffe0e0'], 31 + f, true); } },
    missile: {
      gw: 10, gh: 24, up: false, frames: 2, fps: 14, glow: '#ff4a2a', glowR: 4,
      build(g, f) {
        // authored nose-up, flipped later
        pix(g, 3, 2, 4, 1, '#c8202a');
        pix(g, 3, 1, 4, 1, '#ff6b4a');
        pix(g, 4, 0, 2, 1, '#ffb090');
        pix(g, 2, 3, 6, 13, '#14141a');
        pix(g, 3, 3, 4, 13, '#555865');
        pix(g, 3, 3, 1, 13, '#8a8d9a');
        pix(g, 6, 3, 1, 13, '#33353f');
        pix(g, 3, 8, 4, 1, '#c8202a');
        pix(g, 1, 13, 8, 4, '#14141a');
        pix(g, 2, 13, 2, 3, '#8e1218');
        pix(g, 6, 13, 2, 3, '#8e1218');
        pix(g, 3, 16, 4, 2, '#1a1a20');
        const len = f ? 6 : 4;
        pix(g, 3, 18, 4, len, 'rgba(255,90,40,0.9)');
        pix(g, 4, 18, 2, len - 1, '#ffd890');
      },
    },
    fireball: {
      gw: 18, gh: 26, up: false, frames: 3, fps: 14, glow: '#ff6a1a', glowR: 10,
      build(g, f) {
        // authored travelling up: ball on top, flames trailing down; flipped later
        const R = rng(90 + f * 13);
        const cx = 9, cy = 8;
        for (let k = 0; k < 4; k++) {
          const ox = (k - 1.5) * 2.6 + (R() - 0.5) * 1.5;
          const len = 8 + R() * 8;
          for (let j = 0; j < len; j++) {
            const w = Math.max(0.6, 2.4 * (1 - j / len));
            const col = j < len * 0.35 ? '#ffb02a' : j < len * 0.7 ? '#f0601a' : 'rgba(180,30,12,0.8)';
            pix(g, Math.round(cx + ox * (0.6 + j / len) - w / 2), Math.round(cy + 2 + j), Math.max(1, Math.round(w)), 1, col);
          }
        }
        disc(g, cx, cy, 6.8, '#7a1a08');
        disc(g, cx, cy, 6, '#c8380f');
        disc(g, cx, cy, 5, '#f06a1c');
        disc(g, cx - 0.5, cy - 0.5, 3.6, '#ffb835');
        disc(g, cx - 1, cy - 1, 2, '#fff3c0');
        pix(g, Math.round(cx + 3 + R() * 2), Math.round(cy - 6 + R() * 2), 1, 1, '#ffd060');
      },
    },
    orb: {
      gw: 20, gh: 20, up: false, frames: 4, fps: 10, glow: '#b44cff', glowR: 10,
      build(g, f) {
        disc(g, 10, 10, 6.4, '#2a0b4a');
        disc(g, 10, 10, 5.4, '#6a22b8');
        disc(g, 9.4, 9.4, 3.8, '#a85cf2');
        disc(g, 9, 9, 2, '#f4dcff');
        pix(g, 8, 8, 1, 1, '#ffffff');
        for (let i = 0; i < 3; i++) {
          const a = (f / 4 + i / 3) * TAU;
          pix(g, Math.round(10 + Math.cos(a) * 8.4), Math.round(10 + Math.sin(a) * 8.4), 2, 2, '#e9a6ff');
          pix(g, Math.round(10 + Math.cos(a - 0.5) * 8.4), Math.round(10 + Math.sin(a - 0.5) * 8.4), 1, 1, '#9a46e0');
        }
      },
    },
    acid: {
      gw: 14, gh: 24, up: false, frames: 2, fps: 8, glow: '#7ae02a', glowR: 8,
      build(g, f) {
        // authored travelling up: droplet head on top, trail below; flipped later
        disc(g, 7, 7, 5.4, '#1a3608');
        disc(g, 7, 7, 4.6, '#4fa818');
        for (let j = 0; j < 8; j++) {
          const w = 4.4 * (1 - j / 8);
          pix(g, Math.round(7 - w), 10 + j, Math.max(1, Math.round(w * 2)), 1, j < 4 ? '#4fa818' : '#3a7c12');
        }
        disc(g, 6.2, 6.2, 2.6, '#a8f04a');
        pix(g, 5, 4, 2, 1, '#f0ffc8');
        pix(g, 4, 5, 1, 1, '#f0ffc8');
        pix(g, f ? 5 : 8, 19, 1, 2, '#6fcf22');
        pix(g, f ? 8 : 6, 22, 1, 1, '#4fa818');
      },
    },
    cross: {
      gw: 28, gh: 40, up: true, frames: 2, fps: 10, glow: '#ffc23a', glowR: 18,
      sprite: true,
      build(S, f) {
        const { gold } = PAL;
        const col = (x, y) => ramp(gold, 0.86 - x * 0.04 - y * 0.008);
        // vertical beam with flared ends
        S.shape(-4, -19, 4, 19, (x, y) => {
          const v = Math.abs(y);
          const hw = 1.9 + (v > 13 ? (v - 13) * 0.35 : 0);
          return Math.abs(x) <= hw && v <= 19;
        }, col, true);
        S.shape(-12, -12, 12, -3, (x, y) => {
          const u = Math.abs(x);
          const hh = 2.1 + (u > 7 ? (u - 7) * 0.35 : 0);
          return Math.abs(y + 7.5) <= hh && u <= 12;
        }, col, true);
        S.line(0, -17, 0, 17, 1.1, gold[4], true);
        S.line(-10, -7.5, 10, -7.5, 1.1, gold[4], true);
        S.ellipse(0, -7.5, 2.1, 2.1, f ? '#ffffff' : gold[4], true);
      },
    },
  };
  const projCache = new Map();
  function projSprite(kind, frame) {
    const key = kind + frame;
    let c = projCache.get(key);
    if (c) return c;
    const d = PROJ[kind];
    if (d.sprite) {
      const S = new Sprite(d.gw, d.gh, { outline: '#3a2006', rim: 0 });
      d.build(S, frame);
      c = S.toCanvas();
    } else {
      c = makeCanvas(d.gw, d.gh);
      d.build(c.getContext('2d'), frame);
      if (!d.up) c = flipCanvasY(c);
    }
    projCache.set(key, c);
    return c;
  }

  function drawProjectile(g, kind, x, y, o = {}) {
    const d = PROJ[kind] || PROJ.bolt;
    if (!PROJ[kind]) kind = 'bolt';
    const age = +o.age || 0;
    const frame = Math.floor(age * d.fps) % d.frames;
    const img = projSprite(kind, frame);
    const w = d.gw / SP, h = d.gh / SP;
    const baseAngle = d.up ? -Math.PI / 2 : Math.PI / 2;
    const rot = o.angle == null || !isFinite(o.angle) ? 0 : o.angle - baseAngle;
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(half(x), half(y));
    if (Math.abs(rot) > 0.03) g.rotate(rot);
    const pulse = 0.85 + 0.15 * Math.sin(age * 22);
    if (kind === 'cross') {
      // trailing holy sparks + halo
      g.fillStyle = '#ffe9a0';
      for (let i = 0; i < 7; i++) {
        const t = ((age * 3 + i / 7) % 1);
        const sx = (hash(i, 3) - 0.5) * 10 * (0.4 + t);
        const sy = 8 + t * 22;
        g.globalAlpha = (1 - t) * 0.9;
        g.fillRect(Math.round(sx * 2) / 2, Math.round(sy * 2) / 2, 1, 1);
      }
      g.globalAlpha = 1;
      glow(g, d.glow, 0, -3, d.glowR * pulse, 0.75);
      glow(g, '#fff3c8', 0, -4, 7, 0.5);
    } else {
      glow(g, d.glow, 0, d.up ? -h * 0.15 : h * 0.15, d.glowR * pulse, kind === 'orb' || kind === 'fireball' ? 0.7 : 0.55);
    }
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }

  // ---------------------------------------------------------------- explosions
  const PUFF = {
    flash: P('#ffd36a', '#ffe9a0', '#fff6d8', '#ffffff'),
    fire: P('#9a2a0e', '#d8541a', '#f58f22', '#ffc443', '#fff0a8'),
    fireDim: P('#4a140a', '#7a240e', '#b2401a', '#de6e22', '#f7a63a'),
    smoke: P('#211d1c', '#332e2c', '#48413e', '#625955', '#7e746d'),
    darkSmoke: P('#140c0b', '#221513', '#33201c', '#472d26'),
  };
  const puffCache = new Map();
  function puffSprite(pal, r) {
    const key = pal + r;
    let c = puffCache.get(key);
    if (c) return c;
    const cols = PUFF[pal];
    const R2 = r * SP;
    const size = (r + 1) * 2 * SP;
    c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const d = img.data;
    const cx = size / 2;
    const seed = r * 31 + pal.length;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const dx = i + 0.5 - cx, dy = j + 0.5 - cx;
        const ang = Math.atan2(dy, dx);
        const bump = 0.86 + 0.14 * hash(Math.floor((ang + Math.PI) / TAU * 9), seed);
        const dist = Math.sqrt(dx * dx + dy * dy) / (R2 * bump);
        if (dist > 1) continue;
        const light = (-dx - dy) / (R2 * 1.414);
        const v = (1 - dist) * 0.5 + light * 0.42 + 0.3 + (bayer(i, j) - 0.5) * 0.18;
        const col = ramp(cols, v);
        const o = (j * size + i) * 4;
        d[o] = (col >> 16) & 255;
        d[o + 1] = (col >> 8) & 255;
        d[o + 2] = col & 255;
        d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    puffCache.set(key, c);
    return c;
  }
  function puff(g, pal, x, y, r, a = 1) {
    r = clamp(Math.round(r), 1, 28);
    if (a <= 0) return;
    const prev = g.globalAlpha;
    g.globalAlpha = prev * a;
    g.drawImage(puffSprite(pal, r), half(x - r - 1), half(y - r - 1), (r + 1) * 2, (r + 1) * 2);
    g.globalAlpha = prev;
  }
  // tapered 4/8-point star: thick near the core, hairline at the tips
  function star(g, x, y, len, col, diag) {
    g.fillStyle = col;
    const L = Math.max(1, Math.round(len * 2) / 2);
    const L2 = Math.round(L * 0.45 * 2) / 2;
    g.fillRect(x - L, y - 0.25, L * 2, 0.5);
    g.fillRect(x - 0.25, y - L, 0.5, L * 2);
    g.fillRect(x - L2, y - 0.5, L2 * 2, 1);
    g.fillRect(x - 0.5, y - L2, 1, L2 * 2);
    if (diag) {
      const D = Math.round(len * 0.42 * 2) / 2;
      for (let i = 0.5; i <= D; i += 0.5) {
        g.fillRect(x + i - 0.25, y + i - 0.25, 0.5, 0.5);
        g.fillRect(x - i - 0.25, y + i - 0.25, 0.5, 0.5);
        g.fillRect(x + i - 0.25, y - i - 0.25, 0.5, 0.5);
        g.fillRect(x - i - 0.25, y - i - 0.25, 0.5, 0.5);
      }
    }
  }

  function drawExplosion(g, x, y, o = {}) {
    const dur = o.duration > 0 ? +o.duration : 0.7;
    const t = (+o.age || 0) / dur;
    if (t < 0 || t >= 1) return;
    const kind = o.kind === 'spark' || o.kind === 'dragon' ? o.kind : 'blast';
    const size = o.size > 0 ? +o.size : kind === 'spark' ? 6 : kind === 'dragon' ? 22 : 16;
    const reduced = !!o.reduced;
    const seed = o.seed != null ? o.seed | 0 : (Math.round(size * 13) + Math.round(dur * 97)) * 7 + kind.length;
    const R = rng(seed);
    const px = half(x), py = half(y);
    g.save();
    g.imageSmoothingEnabled = false;
    if (kind === 'spark') {
      const k = 1 - t;
      g.globalCompositeOperation = 'lighter';
      glow(g, '#ffb040', px, py, size * 1.6 * k + 2, 0.7 * k);
      star(g, px, py, size * (0.4 + 0.8 * Math.sin(Math.min(1, t * 3) * Math.PI / 2)) * k + 1, '#ffe7a0', !reduced);
      g.fillStyle = '#ffffff';
      g.fillRect(px - 1, py - 1, 2, 2);
      const n = reduced ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, sp = (0.6 + R() * 0.8) * size * 1.6;
        const d = sp * Math.sqrt(t);
        g.fillStyle = i % 2 ? '#ffd060' : '#ff8a30';
        g.globalAlpha = k;
        g.fillRect(half(px + Math.cos(a) * d), half(py + Math.sin(a) * d), 1, 1);
      }
      g.restore();
      return;
    }
    const big = kind === 'dragon';
    // debris & embers are pre-rolled so the pattern is stable
    const debris = [];
    const nd = reduced ? 5 : big ? 10 : 9;
    for (let i = 0; i < nd; i++) debris.push([R() * TAU, 0.7 + R() * 0.8, R(), R()]);
    const puffs = [];
    const np = reduced ? 5 : 8;
    for (let i = 0; i < np; i++) puffs.push([R() * TAU, R(), 0.6 + R() * 0.5, R()]);
    // 1) flash
    if (t < 0.16) {
      const k = 1 - t / 0.16;
      g.globalCompositeOperation = 'lighter';
      glow(g, big ? '#ff9a30' : '#ffd070', px, py, size * (1.8 + 1.2 * (1 - k)), 0.9 * k);
      if (!reduced) star(g, px, py, size * (0.75 + 0.4 * (1 - k)), '#fff2c0', true);
      g.globalCompositeOperation = 'source-over';
      puff(g, 'flash', px, py, size * (0.35 + 0.35 * (1 - k)), k);
    }
    // 2) smoke (behind fire)
    if (t > 0.22) {
      const st = (t - 0.22) / 0.78;
      for (const [a, d, s, r2] of puffs) {
        const dist = size * (0.25 + 0.5 * d) * (0.55 + st * 0.8);
        const rr = size * 0.34 * s * (0.85 + st * 0.9);
        const a2 = Math.min(1, (1 - st) * 1.5) * (0.95 - r2 * 0.2);
        puff(g, big ? 'darkSmoke' : 'smoke', px + Math.cos(a) * dist, py + Math.sin(a) * dist - st * size * 0.5, rr, a2);
      }
    }
    // 3) fireball
    if (t > 0.03 && t < 0.62) {
      const ft = (t - 0.03) / 0.59;
      const pal = ft < 0.45 ? 'fire' : 'fireDim';
      const grow = Math.sin(Math.min(1, ft * 2.2) * Math.PI / 2);
      const fade = ft > 0.7 ? 1 - (ft - 0.7) / 0.3 : 1;
      for (const [a, d, s] of puffs) {
        const dist = size * 0.5 * d * (0.35 + grow);
        const rr = size * 0.44 * s * (0.55 + grow * 0.65) * (1 - ft * 0.3);
        puff(g, pal, px + Math.cos(a) * dist, py + Math.sin(a) * dist - ft * 2, rr, fade);
      }
      puff(g, ft < 0.3 ? 'flash' : pal, px, py, size * 0.4 * (0.6 + grow * 0.5) * (1 - ft * 0.5), fade);
      if (big && !reduced) {
        g.globalCompositeOperation = 'lighter';
        glow(g, '#ff6a1a', px, py, size * 1.6, 0.45 * fade);
        g.globalCompositeOperation = 'source-over';
      }
    }
    // 4) debris chunks (ships) / scales + embers (dragons)
    if (t > 0.06) {
      const dt = (t - 0.06) / 0.94;
      for (const [a, sp, r1, r2] of debris) {
        const dist = size * sp * (1 - Math.pow(1 - dt, 2)) * 1.25;
        const dx = px + Math.cos(a) * dist;
        const dy = py + Math.sin(a) * dist + (big ? -dt * size * 0.8 * r2 : dt * dt * size * 0.2);
        const fade = 1 - dt;
        g.globalAlpha = Math.min(1, fade * 1.4);
        if (big) {
          const flick = reduced ? 1 : (Math.sin((t * 40) + r1 * 10) > -0.3 ? 1 : 0.4);
          g.fillStyle = r1 < 0.5 ? '#ffc040' : '#ff6a20';
          g.globalAlpha = fade * flick;
          g.fillRect(half(dx), half(dy), 1, 1);
          if (r2 < 0.4) {
            g.fillStyle = '#3a1510';
            g.globalAlpha = fade;
            g.fillRect(half(dx + 3), half(dy + 2), 1.5, 1);
          }
        } else {
          const spin = Math.floor(dt * 12 + r1 * 4) % 2;
          g.fillStyle = '#16151b';
          g.fillRect(half(dx - 1), half(dy - 1), spin ? 2.5 : 1.5, spin ? 1.5 : 2.5);
          g.fillStyle = dt < 0.5 ? '#ff9a3a' : '#7a3a20';
          g.fillRect(half(dx - 0.5), half(dy - 0.5), 1, 0.5);
          if (!reduced && dt < 0.6) {
            g.fillStyle = 'rgba(70,60,58,0.5)';
            g.fillRect(half(dx - Math.cos(a) * 2.5), half(dy - Math.sin(a) * 2.5), 1, 1);
          }
        }
      }
      g.globalAlpha = 1;
    }
    // 5) dragon fire tongues
    if (big && t < 0.55) {
      const ft = t / 0.55;
      const n = reduced ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + seed;
        const len = size * (0.5 + 0.5 * hash(i, seed)) * Math.sin(ft * Math.PI);
        for (let j = 0; j < 5; j++) {
          const q = j / 5;
          puff(g, q < 0.4 ? 'fire' : 'fireDim', px + Math.cos(a) * len * q, py + Math.sin(a) * len * q - ft * 3, (1 - q) * size * 0.16 + 1, 1 - ft * 0.6);
        }
      }
    }
    g.restore();
  }

  // ---------------------------------------------------------------- power-ups
  const POWER = {
    triple: { gw: 32, gh: 32, glow: '#3d8cff', build(S) {
      const blue = P('#0f2a66', '#1d4fb0', '#2f7ae6', '#5eaeff', '#bfe6ff');
      for (let k = 0; k < 3; k++) {
        const oy = -9 + k * 6.2;
        S.poly([[0, oy - 4.5], [11, oy + 4], [11, oy + 7.4], [0, oy - 0.6], [-11, oy + 7.4], [-11, oy + 4]], (x, y) => ramp(blue, 0.85 - (y - oy) * 0.06 - x * 0.012 - k * 0.08), true);
      }
    } },
    shield: { gw: 32, gh: 32, glow: '#9fc8ff', build(S) {
      const { gold, white, red } = PAL;
      const sh = (s) => [[0, -12.5 * s], [11 * s, -12.5 * s], [11 * s, -2 * s], [9 * s, 5 * s], [5 * s, 10 * s], [0, 13 * s]];
      S.sym(sh(1), (x, y) => ramp(gold, 0.85 - y * 0.02 - x * 0.03));
      S.sym(sh(0.8).map(([x, y]) => [x, y - 0.6]), (x, y) => ramp(white, 0.9 - (y + 10) * 0.025 - x * 0.012));
      pattee(S, 0, -1.5, 7, red[0], false, 0.24, 0.6);
      pattee(S, 0, -1.5, 6, (x, y) => ramp(red, 0.8 - y * 0.04 - x * 0.03), false, 0.24, 0.6);
    } },
    life: { gw: 32, gh: 32, glow: '#ffc23a', build(S) {
      pattee(S, 0, 0, 12.5, (x, y) => ramp(PAL.gold, 0.92 - y * 0.025 - x * 0.025), true, 0.3, 0.72);
      S.line(0, -9, 0, 9, 1.2, PAL.gold[4], true);
      S.line(-9, 0, 9, 0, 1.2, PAL.gold[4], true);
    } },
    lance: { gw: 40, gh: 32, glow: '#ffd050', build(S) {
      const feather = P('#8a6a3a', '#c9a464', '#efd8a0', '#fff6dc');
      const wing = [[2.5, -3], [8, -9], [14, -12], [19, -12.5], [18, -9], [16, -7.5], [19, -6.5], [16, -3.5], [18, -2.2], [14, 0.6], [15, 2.2], [10, 3.6], [4, 3]];
      S.polyM(wing, (x, y) => ramp(feather, 0.9 - y * 0.03 - Math.abs(x) * 0.015));
      S.lineM(6, -5, 15, -9.5, 0.6, feather[0]);
      S.lineM(6, -2, 15, -4.5, 0.6, feather[0]);
      const col = (x, y) => ramp(PAL.gold, 0.9 - y * 0.02 - x * 0.04);
      S.shape(-3, -15, 3, 15, (x, y) => Math.abs(x) <= 1.6 + (Math.abs(y) > 11 ? (Math.abs(y) - 11) * 0.35 : 0) && Math.abs(y) <= 15, col, true);
      S.shape(-8, -9, 8, -2, (x, y) => Math.abs(y + 5.5) <= 1.5 + (Math.abs(x) > 5 ? (Math.abs(x) - 5) * 0.35 : 0) && Math.abs(x) <= 8, col, true);
      S.line(0, -13, 0, 13, 0.8, PAL.gold[4], true);
    } },
  };
  const powerCache = new Map();
  function powerSprite(kind, shimmer) {
    const key = kind + shimmer;
    let c = powerCache.get(key);
    if (c) return c;
    const d = POWER[kind];
    if (shimmer < 0) {
      const S = new Sprite(d.gw, d.gh, { outline: '#120b06' });
      d.build(S);
      c = S.toCanvas();
    } else {
      const base = powerSprite(kind, -1);
      c = makeCanvas(base.width, base.height);
      const g = c.getContext('2d');
      g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,255,255,0.55)';
      const p = -16 + shimmer * 9;
      g.beginPath();
      g.moveTo(p, base.height);
      g.lineTo(p + 6, base.height);
      g.lineTo(p + 6 + base.height, 0);
      g.lineTo(p + base.height, 0);
      g.closePath();
      g.fill();
    }
    powerCache.set(key, c);
    return c;
  }
  function drawPowerup(g, kind, x, y, o = {}) {
    const d = POWER[kind] || POWER.life;
    if (!POWER[kind]) kind = 'life';
    const clock = +o.clock || 0;
    const reduced = !!o.reduced;
    const bob = reduced ? 0 : half(Math.sin(clock * 3.2) * 1.5);
    const cyc = Math.floor(clock * 10) % 18;
    const img = powerSprite(kind, !reduced && cyc < 7 ? cyc : -1);
    const w = d.gw / SP, h = d.gh / SP;
    const px = half(x), py = half(y + bob);
    g.save();
    g.imageSmoothingEnabled = false;
    glow(g, d.glow, px, py, 13 + 2 * Math.sin(clock * 5), 0.38 + 0.18 * Math.sin(clock * 5));
    g.drawImage(img, px - w / 2, py - h / 2, w, h);
    if (!reduced) {
      const a = clock * 2.4;
      const sx = px + Math.cos(a) * 10, sy = py + Math.sin(a) * 9;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 9);
      g.fillStyle = '#fff6d0';
      g.fillRect(half(sx - 0.5), half(sy - 1.5), 1, 3);
      g.fillRect(half(sx - 1.5), half(sy - 0.5), 3, 1);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- shield bubble
  const ringCache = new Map();
  function ringSprite(r) {
    let c = ringCache.get(r);
    if (c) return c;
    const size = (r + 2) * 2 * SP;
    c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const d = img.data;
    const cx = size / 2, R2 = r * SP;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const dx = i + 0.5 - cx, dy = j + 0.5 - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > R2 + 1) continue;
        let col, a;
        if (dist > R2 - 1.2) {
          const lit = (-dx - dy) / (R2 * 1.414);
          col = lit > 0.35 ? 0xf2fbff : lit > -0.2 ? 0xa8dcff : 0x5a9ae8;
          a = 0.95;
        } else if (dist > R2 - 3) {
          col = 0x6fb8ff;
          a = 0.45;
        } else {
          const f = dist / R2;
          // hex shimmer
          const hx = i / (3.4 * SP), hy = j / (3 * SP);
          const hexEdge = Math.abs(((hx + (Math.floor(hy) % 2) * 0.5) % 1) - 0.5) > 0.44 || Math.abs((hy % 1) - 0.5) > 0.44;
          col = hexEdge ? 0x9fd6ff : 0x3d7fd6;
          a = (hexEdge ? 0.16 : 0.05) + f * f * 0.22;
          if (bayer(i, j) > 0.55 + f * 0.4) a *= 0.5;
        }
        const o = (j * size + i) * 4;
        d[o] = (col >> 16) & 255;
        d[o + 1] = (col >> 8) & 255;
        d[o + 2] = col & 255;
        d[o + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    ringCache.set(r, c);
    return c;
  }
  function drawShield(g, x, y, o = {}) {
    const clock = +o.clock || 0;
    const strength = o.strength == null ? 1 : clamp01(o.strength);
    const r = clamp(Math.round(o.radius > 0 ? o.radius : 24), 6, 60);
    const reduced = !!o.reduced;
    let a = 0.45 + 0.5 * strength;
    if (strength < 0.34 && !reduced && Math.sin(clock * 26) < -0.2) a *= 0.35;
    const px = half(x), py = half(y);
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha *= a * (0.9 + 0.1 * Math.sin(clock * 6));
    const img = ringSprite(r);
    g.drawImage(img, px - r - 2, py - r - 2, (r + 2) * 2, (r + 2) * 2);
    // orbiting glints
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#e8f8ff';
    const n = reduced ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const base = clock * 2.2 + k * Math.PI;
      for (let i = 0; i < 6; i++) {
        const an = base - i * 0.09;
        g.globalAlpha = a * (1 - i / 6);
        g.fillRect(half(px + Math.cos(an) * (r - 0.5) - 0.5), half(py + Math.sin(an) * (r - 0.5) - 0.5), 1, 1);
      }
    }
    g.restore();
  }

  function drawSpeedLines(g, o = {}) {
    const k = clamp01(o.intensity == null ? 1 : o.intensity);
    if (k <= 0) return;
    const clock = +o.clock || 0;
    const n = o.reduced ? 14 : 34;
    g.save();
    for (let i = 0; i < n; i++) {
      const sp = 500 + hash(i, 5) * 700;
      const len = (18 + hash(i, 6) * 50) * (0.4 + k);
      const span = H + len + 40;
      const y = ((clock * sp + hash(i, 7) * span) % span) - len - 20;
      const x = Math.floor(hash(i, 8) * W);
      g.globalAlpha = (0.12 + hash(i, 9) * 0.3) * k;
      g.fillStyle = i % 3 ? '#cfe4ff' : '#ffffff';
      g.fillRect(x, y, i % 4 ? 0.5 : 1, len);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- routes
  const ROUTE_TABLE = [
    [['sea', 0, 1]],
    [['sea', 0, 1]],
    [['land', 0, 0.8], ['sea', 0.8, 0.9], ['land', 0.9, 1]],
    [['land', 0, 1]],
    [['land', 0, 0.55], ['sea', 0.55, 0.68], ['land', 0.68, 1]],
    [['land', 0, 1]],
    [['land', 0, 1]],
    [['land', 0, 1]],
    [['land', 0, 0.45], ['sea', 0.45, 0.6], ['land', 0.6, 1]],
  ];
  const ROUTE_STYLE = [
    { sea: 'ocean', land: 'temperate' },
    { sea: 'med', land: 'warm' },
    { sea: 'channel', land: 'temperate' },
    { sea: 'channel', land: 'lush' },
    { sea: 'channel', land: 'lush' },
    { sea: 'med', land: 'warm' },
    { sea: 'med', land: 'temperate' },
    { sea: 'med', land: 'temperate' },
    { sea: 'med', land: 'warm' },
  ];
  const routeCache = new Map();
  function route(fromIndex) {
    const i = clamp(Math.floor(+fromIndex || 0), 0, ROUTE_TABLE.length - 1);
    let r = routeCache.get(i);
    if (r) return r;
    const segments = ROUTE_TABLE[i].map(([type, start, end]) => ({ type, start, end }));
    const totals = { sea: 0, land: 0 };
    for (const s of segments) totals[s.type] += s.end - s.start;
    r = {
      from: i,
      to: i + 1,
      segments,
      kind: totals.sea > totals.land ? 'sea' : 'land',
      alpine: i === 7 ? 0.5 : null,
      style: ROUTE_STYLE[i],
    };
    Object.freeze(segments);
    routeCache.set(i, r);
    return r;
  }

  // ---------------------------------------------------------------- resources (progressive generation)
  const res = new Map();
  let queue = [];
  function resource(key, factory) {
    let r = res.get(key);
    if (!r) {
      r = { key, factory, gen: null, value: null, done: false };
      res.set(key, r);
    }
    return r;
  }
  function stepRes(r) {
    if (r.done) return;
    if (!r.gen) r.gen = r.factory(r);
    if (r.gen.next().done) r.done = true;
  }
  function finish(r) {
    while (!r.done) stepRes(r);
    return r.value;
  }
  function pump(budget) {
    const t0 = now();
    while (queue.length && now() - t0 < budget) {
      const r = res.get(queue[0]);
      if (!r || r.done) {
        queue.shift();
        continue;
      }
      stepRes(r);
    }
  }

  // ---------------------------------------------------------------- sea tiles
  const SEA = {
    ocean: { tones: P('#0a1f3a', '#0d2747', '#113155', '#163c64', '#1d4874', '#255584'), crest: P('#2c6592', '#79aecf', '#d4ebf4'), trough: C('#081a31'), shallow: P('#1f6f86', '#2d8a9c', '#4fa9b2'), glint: C('#eaf7ff') },
    med: { tones: P('#0b2a44', '#0e3452', '#123f61', '#174b70', '#1d5980', '#246890'), crest: P('#2f7aa0', '#84c0d8', '#ddf2f6'), trough: C('#09223a'), shallow: P('#1f7d8c', '#2f99a2', '#55b8b4'), glint: C('#f0fbff') },
    channel: { tones: P('#10232f', '#142b39', '#183444', '#1d3e4f', '#23495b', '#2a5467'), crest: P('#36677a', '#8ab2bd', '#dbeaee'), trough: C('#0c1c26'), shallow: P('#2c6670', '#3c7f86', '#5e9c9c'), glint: C('#eef6f8') },
  };
  const SEA_FRAMES = 8;
  function seaResource(palName) {
    return resource('sea:' + palName, function* (r) {
      const pal = SEA[palName];
      r.value = { frames: [], pal };
      const base = new Float32Array(W * T);
      const low = new Float32Array(W * T);
      const L1 = lattice(80, 64, T / 64, 11), L2 = lattice(32, 32, T / 32, 12), L3 = lattice(12, 8, T / 8, 13);
      for (let y = 0; y < T; y++) {
        for (let x = 0; x < W; x++) {
          const n1 = L1(x, y) * 0.65 + L2(x, y) * 0.35;
          const n2 = L3(x, y);
          low[y * W + x] = n1;
          base[y * W + x] = n1 * 0.78 + n2 * 0.22;
        }
        if (y % 48 === 47) yield;
      }
      const tones = pal.tones;
      const nt = tones.length;
      const abgr = (col) => 0xff000000 | ((col & 255) << 16) | (col & 0xff00) | ((col >> 16) & 255);
      const toneA = tones.map(abgr);
      const crestA = pal.crest.map(abgr), troughA = abgr(pal.trough), glintA = abgr(pal.glint);
      const swell = (x, y, ph) => Math.sin(TAU * (y / 48 - ph) + x * 0.021 + low[((((y % T) + T) % T) * W) + clamp(x, 0, W - 1)] * 5.5);
      for (let f = 0; f < SEA_FRAMES; f++) {
        const ph = f / SEA_FRAMES;
        const c = makeCanvas(W, T);
        const g = c.getContext('2d');
        const img = g.createImageData(W, T);
        const d = new Uint32Array(img.data.buffer);
        for (let y = 0; y < T; y++) {
          for (let x = 0; x < W; x++) {
            const k = y * W + x;
            const sw = Math.sin(TAU * (y / 48 - ph) + x * 0.021 + low[k] * 5.5);
            const v = base[k] * 0.74 + sw * 0.15 + 0.05;
            d[k] = toneA[clamp(Math.floor(v * nt + bayer(x, y) - 0.5), 0, nt - 1)];
          }
          if (y % 128 === 127) yield;
        }
        // whitecaps ride the swell fronts: a candidate shows only near a swell crest
        const put = (x, y, v) => {
          x = ((x % W) + W) % W;
          y = ((y % T) + T) % T;
          d[y * W + x] = v;
        };
        const cw = 20, ch = 12;
        for (let cj = 0; cj < T / ch; cj++) {
          for (let ci = 0; ci < W / cw; ci++) {
            const h1 = hash(ci, cj, 101), h2 = hash(ci, cj, 202), h3 = hash(ci, cj, 303), h4 = hash(ci, cj, 404);
            if (h4 < 0.3) continue;
            const cx = Math.round(ci * cw + h1 * cw);
            const cy = Math.round(cj * ch + h2 * ch);
            const sv = swell(cx, cy, ph) + (h3 - 0.5) * 0.35;
            if (sv < 0.6) continue;
            const amp = Math.min(1, (sv - 0.6) / 0.35);
            const L = Math.max(1, Math.round((2 + h3 * 9) * amp));
            const x0 = cx - (L >> 1);
            const tilt = h1 < 0.5 ? 1 : -1;
            for (let i = 0; i < L; i++) {
              const edge = i === 0 || i === L - 1;
              const lift = Math.round((i / Math.max(1, L - 1)) * (L > 6 ? 1 : 0)) * tilt;
              const yy = cy + lift + (edge && L > 3 ? 1 : 0);
              const gap = !edge && L > 5 && hash(ci * 31 + i, cj, 808) < 0.16;
              if (!gap) put(x0 + i, yy, edge ? crestA[0] : amp > 0.55 && i > L * 0.2 && i < L * 0.8 ? crestA[2] : crestA[1]);
              put(x0 + i + 1, yy + 1, crestA[0]);
              put(x0 + i + 1, yy + 2, troughA);
            }
            if (amp > 0.7 && L > 5) {
              put(x0 - 2, cy + 2, crestA[0]);
              put(x0 + L + 1, cy + 1 + tilt, crestA[0]);
            }
          }
        }
        // sparse glints
        for (let i = 0; i < 90; i++) {
          if ((f + Math.floor(hash(i, 505) * 64)) % SEA_FRAMES) continue;
          put(Math.floor(hash(i, 606) * W), Math.floor(hash(i, 707) * T), glintA);
        }
        g.putImageData(img, 0, 0);
        r.value.frames.push(c);
        yield;
      }
    });
  }

  // ---------------------------------------------------------------- land tiles
  const LAND = {
    temperate: {
      grass: P('#2f4a27', '#36532b', '#3e5c30'),
      hedge: C('#1d3118'),
      tree: P('#142211', '#1f3318', '#2c4520', '#3f5e2b', '#567a36'),
      fields: [P('#6b6533', '#78713a'), P('#4b6a2e', '#577834'), P('#55432d', '#614d33'), P('#3c5f31', '#46693a'), P('#7d6b38', '#8a773e'), P('#5a6a2c', '#667632')],
      road: P('#3f382c', '#76694f', '#8f8163'),
      river: P('#1c3e50', '#26546b', '#4d8aa2'),
      roof: P('#7a3828', '#8e452e', '#565a63', '#6c4630', '#80503a'),
      sand: P('#8e7f58', '#ad9a6c', '#c5b386'),
      rock: P('#3a3632', '#55504a', '#706a60'),
    },
    lush: {
      grass: P('#2a4a26', '#30542b', '#385e31'),
      hedge: C('#183015'),
      tree: P('#11200f', '#1b3216', '#28461f', '#3a5f2b', '#527c38'),
      fields: [P('#46692e', '#527636'), P('#3a5f2c', '#456b34'), P('#6a6634', '#77723b'), P('#4f4130', '#5a4a36'), P('#557a38', '#61873f'), P('#335a2c', '#3c6533')],
      road: P('#3c372d', '#706654', '#8a7f69'),
      river: P('#1b3a4a', '#245066', '#4b869c'),
      roof: P('#6e3a2e', '#585d66', '#7d4533', '#4c5058', '#8a5a40'),
      sand: P('#857a5a', '#a3966e', '#bcae88'),
      rock: P('#36342f', '#504c46', '#6a655c'),
    },
    warm: {
      grass: P('#3d4a26', '#46522a', '#4f5c2f'),
      hedge: C('#273117'),
      tree: P('#1a2210', '#283418', '#384a22', '#4d632c', '#667d38'),
      fields: [P('#8a7640', '#977f45'), P('#6d6a36', '#7a763c'), P('#7a5a36', '#86643c'), P('#56622e', '#626e34'), P('#9a8350', '#a68d56'), P('#6a4a34', '#76523a')],
      road: P('#4a3e2c', '#8c7a58', '#a8946c'),
      river: P('#1d4452', '#285c6c', '#4f93a2'),
      roof: P('#94482e', '#a85a36', '#8a3e28', '#b26a42', '#7a4a34'),
      sand: P('#a08a5c', '#c2aa76', '#d8c28e'),
      rock: P('#46403a', '#625a50', '#7e7466'),
    },
  };
  const stampCache = new Map();
  function crownStamp(palName, r, kind) {
    const key = palName + r + kind;
    let c = stampCache.get(key);
    if (c) return c;
    const L = LAND[palName];
    const size = r * 2 + 3;
    c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const cx = r + 1, cy = r + 1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (kind === 'shadow') {
          const sx = dx - 1, sy = dy - 1;
          if (Math.sqrt(sx * sx + sy * sy) <= r + 0.2) pix(g, x, y, 1, 1, 'rgba(6,12,6,0.55)');
          continue;
        }
        if (d > r + 0.2) continue;
        const lit = (-dx - dy) / (r * 1.5);
        const v = 0.45 + lit * 0.5 - (d / r) * 0.15;
        const col = kind === 'olive' ? ramp([C('#3a4430'), C('#566248'), C('#73805e'), C('#8e9a74')], v) : ramp(L.tree.slice(1), v);
        pix(g, x, y, 1, 1, css(col));
      }
    }
    stampCache.set(key, c);
    return c;
  }
  // 128×128 canopy, periodic in both axes: forests are filled with it as a pattern
  const canopyCache = new Map();
  function canopyTile(palName) {
    let c = canopyCache.get(palName);
    if (c) return c;
    const S = 128;
    c = makeCanvas(S, S);
    const g = c.getContext('2d');
    pix(g, 0, 0, S, S, css(LAND[palName].tree[0]));
    const R = rng(777 + palName.length);
    const crowns = [];
    for (let i = 0; i < 2600; i++) crowns.push([R() * S, R() * S, R() < 0.35 ? 3 : 2]);
    crowns.sort((a, b) => a[1] - b[1]);
    for (const pass of ['shadow', 'tree']) {
      for (const [x, y, rr] of crowns) {
        const st = crownStamp(palName, rr, pass);
        for (const ox of [-S, 0, S]) {
          if ((ox < 0 && x < S - rr - 3) || (ox > 0 && x > rr + 3)) continue;
          for (const oy of [-S, 0, S]) {
            if ((oy < 0 && y < S - rr - 3) || (oy > 0 && y > rr + 3)) continue;
            g.drawImage(st, Math.round(x - rr - 1 + ox), Math.round(y - rr - 1 + oy));
          }
        }
      }
    }
    canopyCache.set(palName, c);
    return c;
  }
  function tree(g, palName, x, y, r, kind = 'tree') {
    g.drawImage(crownStamp(palName, r, 'shadow'), Math.round(x - r - 1), Math.round(y - r - 1));
    g.drawImage(crownStamp(palName, r, kind), Math.round(x - r - 1), Math.round(y - r - 1));
  }
  function house(g, L, R, x, y, w, h, roofIdx) {
    const roof = L.roof[roofIdx % L.roof.length];
    pix(g, x + 1, y + 1, w, h, 'rgba(8,10,6,0.5)');
    pix(g, x, y, w, h, css(roof));
    if (w >= h) {
      pix(g, x, y, w, Math.max(1, Math.floor(h / 2)), css(mixc(roof, 0xffe8c8, 0.22)));
      pix(g, x, y + h - 1, w, 1, css(mul(roof, 0.75)));
    } else {
      pix(g, x, y, Math.max(1, Math.floor(w / 2)), h, css(mixc(roof, 0xffe8c8, 0.22)));
      pix(g, x + w - 1, y, 1, h, css(mul(roof, 0.75)));
    }
  }
  function church(g, L, x, y) {
    pix(g, x + 1, y + 1, 4, 11, 'rgba(8,10,6,0.5)');
    pix(g, x - 2, y + 4, 10, 4, 'rgba(8,10,6,0.5)');
    pix(g, x - 3, y + 3, 10, 3, '#5f636b');
    pix(g, x - 3, y + 3, 10, 1, '#8d9098');
    pix(g, x, y, 4, 11, '#5f636b');
    pix(g, x, y, 2, 11, '#8d9098');
    pix(g, x, y + 10, 4, 4, '#b6ab90');
    pix(g, x, y + 10, 4, 1, '#ddd3b8');
    pix(g, x + 1, y + 11, 2, 2, '#4a4238');
  }
  function village(g, palName, L, R, cx, cy, n, avoid) {
    const spots = [];
    for (let i = 0; i < n * 4 && spots.length < n; i++) {
      const a = R() * TAU, d = 5 + R() * (7 + n * 1.3);
      const x = Math.round(cx + Math.cos(a) * d * 1.35), y = Math.round(cy + Math.sin(a) * d);
      if (avoid && (avoid(x, y) || avoid(x + 5, y + 4))) continue;
      if (spots.some(([sx, sy]) => Math.abs(sx - x) < 7 && Math.abs(sy - y) < 6)) continue;
      spots.push([x, y]);
    }
    // gardens first
    for (const [x, y] of spots) {
      if (R() < 0.6) pix(g, x - 2, y + 4, 3, 2, css(L.fields[Math.floor(R() * L.fields.length)][1]));
    }
    spots.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of spots) {
      const wide = R() < 0.5;
      house(g, L, R, x, y, wide ? 5 + Math.floor(R() * 2) : 4, wide ? 4 : 5 + Math.floor(R() * 2), Math.floor(R() * 5));
    }
    if (n >= 6 && !(avoid && (avoid(cx, cy - 6) || avoid(cx, cy + 6)))) {
      pix(g, cx - 5, cy - 4, 11, 9, css(mixc(L.road[1], L.grass[1], 0.35)));
      church(g, L, cx - 1, cy - 6);
    }
    if (R() < 0.7) tree(g, palName, cx - 9, cy + 6, 2);
  }

  function* genLand(r, palName, seed, opts = {}) {
    const L = LAND[palName];
    const R = rng(seed);
    const c = makeCanvas(W, T);
    const g = ctx2d(c);
    // 1) base grass with dithered noise
    {
      const img = g.createImageData(W, T);
      const d = new Uint32Array(img.data.buffer);
      const abgr = (col) => 0xff000000 | ((col & 255) << 16) | (col & 0xff00) | ((col >> 16) & 255);
      const gr = L.grass.map(abgr);
      const N1 = lattice(40, 32, T / 32, seed + 1), N2 = lattice(7, 6, T / 6, seed + 2);
      for (let y = 0; y < T; y++) {
        for (let x = 0; x < W; x++) {
          const n = N1(x, y) * 0.7 + N2(x, y) * 0.3;
          d[y * W + x] = gr[clamp(Math.floor(n * 3 + bayer(x, y) - 0.5), 0, 2)];
        }
        if (y % 96 === 95) yield;
      }
      g.putImageData(img, 0, 0);
    }
    yield;
    g.save();
    g.beginPath();
    g.rect(0, 3, W, T - 3);
    g.clip();
    // 2) field patchwork (BSP)
    const leaves = [];
    const split = (x, y, w, h, depth) => {
      if ((w < 120 && h < 96 && (R() < 0.6 || (w < 70 && h < 60))) || depth > 8 || (w < 50 && h < 44)) {
        leaves.push([x, y, w, h]);
        return;
      }
      const vert = w / h > 1.3 ? true : h / w > 1.3 ? false : R() < 0.5;
      if (vert) {
        const cut = Math.round(w * (0.32 + R() * 0.36));
        split(x, y, cut, h, depth + 1);
        split(x + cut, y, w - cut, h, depth + 1);
      } else {
        const cut = Math.round(h * (0.32 + R() * 0.36));
        split(x, y, w, cut, depth + 1);
        split(x, y + cut, w, h - cut, depth + 1);
      }
    };
    split(0, 3, W, T - 3, 0);
    const forests = [];
    for (const [x, y, w, h] of leaves) {
      const t = R();
      if (t < 0.12) {
        forests.push([x + w / 2, y + h / 2, w / 2, h / 2, true]);
        continue;
      }
      if (t < 0.27) {
        // pasture: keep grass, a few bushes
        for (let i = 0; i < (w * h) / 900; i++) tree(g, palName, x + 3 + R() * (w - 6), y + 3 + R() * (h - 6), 1);
        continue;
      }
      const cols = L.fields[Math.floor(R() * L.fields.length)];
      pix(g, x + 1, y + 1, w - 2, h - 2, css(cols[0]));
      const style = R();
      g.fillStyle = css(cols[1]);
      if (style < 0.42) {
        const sp = 2 + Math.floor(R() * 2);
        for (let yy = y + 2; yy < y + h - 1; yy += sp) g.fillRect(x + 1, yy, w - 2, 1);
      } else if (style < 0.8) {
        const sp = 2 + Math.floor(R() * 2);
        for (let xx = x + 2; xx < x + w - 1; xx += sp) g.fillRect(xx, y + 1, 1, h - 2);
      } else if (style < 0.92) {
        // orchard / vineyard rows
        for (let yy = y + 4; yy < y + h - 3; yy += 5) for (let xx = x + 4; xx < x + w - 3; xx += 5) tree(g, palName, xx + ((yy / 5) % 2) * 2, yy, 1, palName === 'warm' ? 'olive' : 'tree');
      } else {
        for (let i = 0; i < (w * h) / 14; i++) g.fillRect(x + 1 + Math.floor(R() * (w - 2)), y + 1 + Math.floor(R() * (h - 2)), 1, 1);
      }
      // a darker headland strip on one side
      if (R() < 0.5) pix(g, x + 1, y + h - 3, w - 2, 1, css(mul(cols[0], 0.85)));
    }
    // hedgerows
    g.fillStyle = css(L.hedge);
    for (const [x, y, w, h] of leaves) {
      g.fillRect(x, y, w, 1);
      g.fillRect(x, y, 1, h);
    }
    for (const [x, y, w, h] of leaves) {
      if (R() < 0.55) for (let xx = x + 2; xx < x + w; xx += 4 + Math.floor(R() * 9)) tree(g, palName, xx, y, R() < 0.3 ? 2 : 1);
      if (R() < 0.45) for (let yy = y + 2; yy < y + h; yy += 4 + Math.floor(R() * 9)) tree(g, palName, x, yy, R() < 0.3 ? 2 : 1);
    }
    yield;
    // 3) forests: canopy pattern + crisp crowns along the edges
    for (let i = 0, n = 2 + Math.floor(R() * 3); i < n; i++) forests.push([R() * W, 30 + R() * (T - 60), 20 + R() * 40, 14 + R() * 28, false]);
    if (!canopyCache.has(palName)) {
      canopyTile(palName);
      yield;
    }
    const canopy = g.createPattern(canopyTile(palName), 'repeat');
    for (const [fx, fy, rx, ry, rect] of forests) {
      const edge = [];
      g.fillStyle = canopy;
      if (rect) {
        const x0 = Math.round(fx - rx + 1), y0 = Math.round(fy - ry + 1), w = Math.round(rx * 2 - 2), h = Math.round(ry * 2 - 2);
        g.fillRect(x0, y0, w, h);
        for (let x = x0 + 2; x < x0 + w - 1; x += 3 + R() * 3) edge.push([x, y0 + 1, 2]);
        for (let y = y0 + 2; y < y0 + h - 1; y += 3 + R() * 3) edge.push([x0 + 1, y, 2]);
      } else {
        const pts = [];
        const n = 30;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU;
          const m = 0.72 + 0.4 * vnoise(k * 0.45, i0(fx), BIG, seed) + 0.1 * Math.sin(a * 3 + fx);
          pts.push([fx + Math.cos(a) * rx * m, fy + Math.sin(a) * ry * m]);
        }
        g.beginPath();
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
        for (let k = 0; k < n; k++) {
          const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % n];
          const len = Math.hypot(x1 - x0, y1 - y0);
          for (let t = 0; t < len; t += 2.5 + R() * 2) {
            const q = t / len;
            edge.push([lerp(x0, x1, q) + (fx - lerp(x0, x1, q)) * 0.04, lerp(y0, y1, q) + (fy - lerp(y0, y1, q)) * 0.04, R() < 0.4 ? 3 : 2]);
          }
        }
      }
      edge.sort((p, q) => p[1] - q[1]);
      for (const [x, y, rr] of edge) g.drawImage(crownStamp(palName, rr, 'shadow'), Math.round(x - rr - 1), Math.round(y - rr - 1));
      for (const [x, y, rr] of edge) g.drawImage(crownStamp(palName, rr, 'tree'), Math.round(x - rr - 1), Math.round(y - rr - 1));
    }
    yield;
    // 4) river (side to side, never crossing the tile seams)
    let riverY = null;
    if (opts.river !== false && R() < 0.6) {
      const y0 = 70 + R() * (T - 140), y1 = 70 + R() * (T - 140);
      const amp = 10 + R() * 22, fr = 0.008 + R() * 0.012, ph = R() * TAU;
      const rw = 4 + Math.floor(R() * 3);
      riverY = (x) => clamp(lerp(y0, y1, x / W) + amp * Math.sin(x * fr + ph) + 6 * Math.sin(x * 0.05 + ph * 2), 40, T - 40);
      let prev = riverY(-1);
      const cols = L.river;
      for (let x = -1; x <= W; x++) {
        const y = riverY(x);
        const top = Math.min(prev, y), bot = Math.max(prev, y);
        pix(g, x, Math.round(top - rw / 2 - 2), 1, Math.round(bot - top + rw + 4), css(L.tree[1]));
        prev = y;
      }
      prev = riverY(-1);
      for (let x = -1; x <= W; x++) {
        const y = riverY(x);
        const top = Math.min(prev, y), bot = Math.max(prev, y);
        pix(g, x, Math.round(top - rw / 2), 1, Math.round(bot - top + rw), css(cols[1]));
        pix(g, x, Math.round(bot + rw / 2) - 1, 1, 1, css(cols[0]));
        if ((x * 7 + Math.round(y)) % 11 === 0) pix(g, x, Math.round(top - rw / 2) + 1, 2, 1, css(cols[2]));
        prev = y;
      }
      for (let i = 0; i < 26; i++) {
        const x = R() * W;
        tree(g, palName, x, riverY(x) + (R() < 0.5 ? -1 : 1) * (rw / 2 + 3), R() < 0.4 ? 2 : 1);
      }
    }
    // 5) main road (crosses the seams at the same x in every variant)
    const X0 = W / 2; // seam crossing at the centre, so mirrored tiles still join
    const a1 = (R() - 0.5) * 70, a2 = (R() - 0.5) * 34;
    const roadX = (y) => X0 + a1 * Math.sin((TAU * y) / T) + a2 * Math.sin((2 * TAU * y) / T);
    const sideRoads = [];
    for (let i = 0, n = 1 + Math.floor(R() * 2.5); i < n; i++) {
      const ys = 50 + R() * (T - 100);
      const dir = R() < 0.5 ? -1 : 1;
      const slope = (R() - 0.5) * 0.5;
      const wob = R() * TAU;
      sideRoads.push({ ys, dir, f: (x) => clamp(ys + (x - roadX(ys)) * slope + 7 * Math.sin(x * 0.03 + wob), 8, T - 8) });
    }
    for (const s of sideRoads) {
      const xs = Math.round(roadX(s.ys));
      const xe = s.dir < 0 ? -2 : W + 2;
      for (let x = xs; x !== xe; x += s.dir) pix(g, x, Math.round(s.f(x)) - 1, 1, 4, css(L.road[0]));
      for (let x = xs; x !== xe; x += s.dir) pix(g, x, Math.round(s.f(x)), 1, 2, css(L.road[1]));
    }
    for (let y = 0; y < T; y++) pix(g, Math.round(roadX(y)) - 2, y, 5, 1, css(L.road[0]));
    for (let y = 0; y < T; y++) {
      const x = Math.round(roadX(y));
      pix(g, x - 1, y, 3, 1, css(L.road[1]));
      if (y % 7 === 0) pix(g, x, y, 1, 1, css(L.road[2]));
    }
    if (riverY) {
      for (let y = 0; y < T; y++) {
        const x = roadX(y);
        if (Math.abs(riverY(x) - y) < 5) {
          pix(g, Math.round(x) - 3, y, 7, 1, '#6d6152');
          pix(g, Math.round(x) - 2, y, 5, 1, css(L.road[2]));
        }
      }
    }
    yield;
    // 6) villages and farms
    const onRoad = (x, y) => Math.abs(x - roadX(y)) < 5 || sideRoads.some((s) => Math.abs(y - s.f(x)) < 4 && (s.dir < 0 ? x < roadX(s.ys) + 3 : x > roadX(s.ys) - 3)) || (riverY && Math.abs(riverY(x) - y) < 7);
    const nv = 1 + Math.floor(R() * 2);
    for (let i = 0; i < nv; i++) {
      const vy = 40 + R() * (T - 80);
      village(g, palName, L, R, roadX(vy) + (R() < 0.5 ? -14 : 14), vy, 8 + Math.floor(R() * 9), onRoad);
    }
    if (sideRoads.length) {
      const s = sideRoads[0];
      const vx = clamp(roadX(s.ys) + s.dir * (60 + R() * 140), 20, W - 20);
      village(g, palName, L, R, vx, s.f(vx) + (R() < 0.5 ? -10 : 10), 5 + Math.floor(R() * 6), onRoad);
    }
    for (let i = 0, n = 3 + Math.floor(R() * 5); i < n; i++) {
      const x = 10 + R() * (W - 20), y = 10 + R() * (T - 20);
      if (onRoad(x, y)) continue;
      house(g, L, R, Math.round(x), Math.round(y), 5, 4, Math.floor(R() * 5));
      if (R() < 0.6) house(g, L, R, Math.round(x + 7), Math.round(y + 1), 8, 4, 2);
      tree(g, palName, x - 3, y + 5, 2);
    }
    // 7) texture speckle
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = i % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,240,200,0.06)';
      g.fillRect(Math.floor(R() * W), Math.floor(R() * T), 1, 1);
    }
    g.restore();
    // 8) seam hedgerow (identical band in every land tile)
    pix(g, 0, 0, W, 3, css(L.grass[0]));
    pix(g, 0, 1, W, 1, css(L.hedge));
    for (let x = 3; x < W; x += 5 + (x * 7) % 9) tree(g, palName, x, 1, (x * 13) % 5 === 0 ? 2 : 1);
    for (let y = 0; y < 3; y++) {
      const x = Math.round(roadX(y));
      pix(g, x - 2, y, 5, 1, css(L.road[0]));
      pix(g, x - 1, y, 3, 1, css(L.road[1]));
    }
    r.value = c;
  }
  function landResource(palName, v) {
    return resource(`land:${palName}:${v}`, function* (r) {
      yield* genLand(r, palName, 1000 + v * 7717 + palName.length * 31);
    });
  }

  // ---------------------------------------------------------------- alpine tiles
  // Height field periodic over 2T: tile n uses half (n & 1), so consecutive tiles join seamlessly.
  // Mountains are painted over the regular farmland tiles, so valleys keep fields and villages and
  // every seam stays the farmland hedge seam.
  let alpL = null;
  function alpineHeight(x, y) {
    const P2 = 2 * T;
    if (!alpL) alpL = [lattice(120, 128, P2 / 128, 901), lattice(60, 64, P2 / 64, 902), lattice(28, 32, P2 / 32, 903), lattice(12, 16, P2 / 16, 904), lattice(64, 64, P2 / 64, 905)];
    const n = alpL[0](x, y) * 0.5 + alpL[1](x, y) * 0.27 + alpL[2](x, y) * 0.15 + alpL[3](x, y) * 0.08;
    const rid = 1 - Math.abs(2 * alpL[4](x, y) - 1);
    return n * 0.78 + rid * rid * n * 0.42;
  }
  const ALP = {
    forest: P('#101c10', '#172817', '#1f341d', '#294325', '#35542d'),
    rock: P('#26221f', '#38332e', '#4d4640', '#665d54', '#80766a', '#9a9083'),
    snow: P('#5d6c84', '#8191a8', '#a9b7c8', '#cfd9e4', '#eef3f8', '#ffffff'),
  };
  function alpineField() {
    return resource('alpField', function* (r) {
      const H2 = 2 * T;
      const e = new Float32Array(W * H2);
      for (let y = 0; y < H2; y++) {
        for (let x = 0; x < W; x++) e[y * W + x] = clamp((alpineHeight(x, y) - 0.4) / 0.4, 0, 1);
        if (y % 48 === 47) yield;
      }
      r.value = e;
    });
  }
  // dense conifer canopy, periodic in y (period T) so alpine tiles stay seamless
  function forestTexture(palName) {
    return resource('alpForest:' + palName, function* (r) {
      const c = makeCanvas(W, T);
      const g = c.getContext('2d');
      g.fillStyle = g.createPattern(canopyTile(palName), 'repeat');
      g.fillRect(0, 0, W, T);
      r.value = g.getImageData(0, 0, W, T).data;
    });
  }
  function alpineResource(palName, v, halfIdx, transition) {
    return resource(`alp:${palName}:${v}:${halfIdx}:${transition ? 't' : 'f'}`, function* (r) {
      const field = finish(alpineField());
      const land = finish(landResource(palName, v));
      const fo = finish(forestTexture(palName));
      const c = makeCanvas(W, T);
      const g = c.getContext('2d');
      g.drawImage(land, 0, 0);
      const img = g.getImageData(0, 0, W, T);
      const d = new Uint32Array(img.data.buffer);
      const abgr = (col) => 0xff000000 | ((col & 255) << 16) | (col & 0xff00) | ((col >> 16) & 255);
      const H2 = 2 * T;
      const y0 = halfIdx ? 0 : T;
      const E = (x, y) => {
        const fy = (((y0 + y) % H2) + H2) % H2;
        const k = transition ? smooth(T * 1.02, T * 0.1, y) : 1;
        return field[fy * W + clamp(x, 0, W - 1)] * k;
      };
      for (let y = 0; y < T; y++) {
        for (let x = 0; x < W; x++) {
          const h = E(x, y);
          const dith = bayer(x, y) - 0.5;
          const thr = 0.03 + (dith + 0.5) * 0.04;
          if (h < thr) {
            // 1px dark rim where the mountain forest meets the farmland
            if (h > 0.002 && (E(x + 1, y) >= thr || E(x - 1, y) >= thr || E(x, y + 1) >= thr || E(x, y - 1) >= thr)) d[y * W + x] = abgr(ALP.forest[1]);
            continue;
          }
          const dx = E(x + 1, y) - E(x - 1, y), dy = E(x, y + 1) - E(x, y - 1);
          const shade = clamp(0.5 + (dx * 0.8 + dy) * 9, 0, 1);
          const fy = (y0 + y) % T;
          const grain = hash(x >> 1, (y0 + y) >> 1, 7) - 0.5;
          const sn = 0.56 - (shade - 0.5) * 0.2 + grain * 0.05 + dith * 0.03;
          const rockLine = h > 0.24 + grain * 0.03;
          let col;
          if (h > sn) col = ramp(ALP.snow, shade * 1.15 + 0.02 + dith * 0.16 + (h - sn) * 0.4 + grain * 0.1);
          else if (rockLine) col = ramp(ALP.rock, shade * 1.05 + (h - 0.26) * 0.45 - 0.05 + dith * 0.18 + grain * 0.3);
          else {
            // canopy texture, shaded by the slope
            const o = (fy * W + x) * 4;
            const f = 0.72 + shade * 0.7 - (h > 0.2 ? (h - 0.2) * 2 : 0);
            col = (clamp(Math.round(fo[o] * f), 0, 255) << 16) | (clamp(Math.round(fo[o + 1] * f), 0, 255) << 8) | clamp(Math.round(fo[o + 2] * f), 0, 255);
          }
          d[y * W + x] = abgr(col);
        }
        if (y % 64 === 63) yield;
      }
      g.putImageData(img, 0, 0);
      r.value = c;
    });
  }

  // ---------------------------------------------------------------- coast overlays
  function coastResource(routeObj, k, landBelow) {
    const style = routeObj.style;
    return resource(`coast:${routeObj.from}:${k}:${landBelow ? 'b' : 'a'}`, function* (r) {
      const palName = style.land;
      const L = LAND[palName];
      const seed = 5000 + routeObj.from * 97 + (k + 2) * 13;
      // reuse a regular farmland variant (shared with the neighbouring tiles' cache)
      const land = finish(landResource(palName, (((k + 2) % 3) + 3) % 3));
      yield;
      const sea = SEA[style.sea];
      const R = rng(seed + 1);
      const c = makeCanvas(W, T);
      const g = ctx2d(c);
      const coast = new Float32Array(W);
      for (let x = 0; x < W; x++) {
        const n1 = vnoise(x / 110, 0.5, BIG, seed + 3), n2 = vnoise(x / 34, 3.5, BIG, seed + 4), n3 = vnoise(x / 9, 7.5, BIG, seed + 5);
        coast[x] = clamp(T / 2 + (n1 - 0.5) * 150 + (n2 - 0.5) * 36 + (n3 - 0.5) * 6, 70, T - 70);
      }
      g.drawImage(land, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      for (let x = 0; x < W; x++) {
        const cy = Math.round(coast[x]);
        if (landBelow) g.fillRect(x, 0, 1, cy);
        else g.fillRect(x, cy, 1, T - cy);
      }
      g.globalCompositeOperation = 'source-over';
      yield;
      // beach / cliffs on the land side
      const dir = landBelow ? 1 : -1; // direction from the water line into the land
      for (let x = 0; x < W; x++) {
        const cy = Math.round(coast[x]);
        const cliff = vnoise(x / 60, 9.5, BIG, seed + 6) > 0.62;
        const bw = cliff ? 3 : 3 + Math.floor(vnoise(x / 20, 2.5, BIG, seed + 7) * 5);
        for (let i = 0; i < bw; i++) {
          const y = landBelow ? cy + i : cy - 1 - i;
          let col;
          if (cliff) col = i === 0 ? L.rock[2] : i === 1 ? L.rock[1] : L.rock[0];
          else col = i === 0 ? L.sand[0] : i < bw - 1 ? L.sand[i % 3 === 1 ? 2 : 1] : mul(L.sand[1], 0.85);
          pix(g, x, y, 1, 1, css(col));
        }
        if (cliff) pix(g, x, landBelow ? cy + bw : cy - 1 - bw, 1, 1, 'rgba(10,8,6,0.45)');
      }
      // shallows on the sea side (dithered, opaque pixels over the animated sea)
      for (let x = 0; x < W; x++) {
        const cy = coast[x];
        for (let i = 0; i < 18; i++) {
          const y = Math.round(landBelow ? cy - 1 - i : cy + i);
          if (y < 0 || y >= T) continue;
          const p = Math.pow(1 - i / 18, 1.6) * 0.95;
          if (bayer(x, y) < p) pix(g, x, y, 1, 1, css(i < 3 ? sea.shallow[2] : i < 8 ? sea.shallow[1] : sea.shallow[0]));
        }
      }
      yield;
      // harbour town, pier and boats
      let px = 0, best = -1;
      for (let x = 60; x < W - 60; x += 7) {
        const flat = Math.abs(coast[x + 8] - coast[x - 8]);
        const score = (vnoise(x / 60, 9.5, BIG, seed + 6) > 0.62 ? -10 : 0) - flat + R() * 4 - Math.abs(x - 420) * 0.02;
        if (score > best || best < 0) {
          best = score;
          px = x;
        }
      }
      const cyp = coast[px];
      village(g, palName, L, R, px, cyp + dir * 16, 10, (x, y) => (landBelow ? y < coast[clamp(Math.round(x), 0, W - 1)] + 5 : y > coast[clamp(Math.round(x), 0, W - 1)] - 7));
      for (let i = 0; i < 14; i++) pix(g, px + 4, Math.round(cyp - dir * i), 2, 1, i % 3 ? '#6b5236' : '#4a3826');
      for (let b = 0; b < 4; b++) {
        const bx = px - 16 + b * 11 + Math.round(R() * 4), by = Math.round(cyp - dir * (8 + R() * 10));
        pix(g, bx + 1, by + 1, 4, 2, 'rgba(0,10,20,0.45)');
        pix(g, bx, by, 4, 2, '#d8d2c2');
        pix(g, bx, by + 1, 4, 1, '#8a8274');
        pix(g, bx + 1, by, 1, 1, '#8a3a2a');
      }
      // reef rocks
      for (let i = 0; i < 10; i++) {
        const x = Math.floor(R() * W);
        const y = Math.round(coast[x] - dir * (5 + R() * 14));
        pix(g, x, y, 2, 1, css(L.rock[1]));
        pix(g, x, y + 1, 2, 1, css(L.rock[0]));
      }
      r.value = { canvas: c, coast, landBelow };
    });
  }

  // ---------------------------------------------------------------- clouds
  const cloudCache = [];
  function cloudSprite(i) {
    if (cloudCache[i]) return cloudCache[i];
    const R = rng(7000 + i * 31);
    const w = Math.round(70 + R() * 80), h = Math.round(30 + R() * 20);
    const c = makeCanvas(w, h);
    const sh = makeCanvas(w, h);
    const g = c.getContext('2d'), gs = sh.getContext('2d');
    const blobs = [];
    const n = 9 + Math.floor(R() * 5);
    for (let k = 0; k < n; k++) {
      const t = R();
      const bell = Math.sin(t * Math.PI);
      const rr = h * (0.16 + 0.2 * bell + R() * 0.08);
      blobs.push([w * (0.12 + 0.76 * t), h * 0.66 - bell * h * 0.2 + (R() - 0.5) * h * 0.12, rr]);
    }
    const pal = P('#6d7d96', '#93a2b8', '#b9c5d4', '#dce3eb', '#f6f8fa');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let best = -1, lit = 0;
        for (const [bx, by, br] of blobs) {
          const dx = x + 0.5 - bx, dy = (y + 0.5 - by) * 1.15;
          const d = Math.sqrt(dx * dx + dy * dy) / br;
          if (d <= 1 && 1 - d > best) {
            best = 1 - d;
            lit = (-dx * 0.55 - dy) / br;
          }
        }
        if (best < 0) continue;
        const v = 0.56 + lit * 0.4 + best * 0.2 - (y / h) * 0.3 + (bayer(x, y) - 0.5) * 0.08;
        if (best < 0.08 && bayer(x, y) > 0.5) continue;
        pix(g, x, y, 1, 1, css(ramp(pal, v)));
        pix(gs, x, y, 1, 1, '#000');
      }
    }
    cloudCache[i] = { img: c, shadow: sh, w, h };
    return cloudCache[i];
  }

  // ---------------------------------------------------------------- background state
  let state = null;
  const buf = { c: null, g: null, atm: null };
  function ensureBuffers() {
    if (buf.c) return;
    buf.c = makeCanvas(W, H + 2);
    buf.g = ctx2d(buf.c);
    const a = makeCanvas(W, H + 2);
    const ag = a.getContext('2d');
    const lin = ag.createLinearGradient(0, 0, 0, H + 2);
    lin.addColorStop(0, 'rgba(150,170,196,0.13)');
    lin.addColorStop(0.3, 'rgba(120,140,170,0.03)');
    lin.addColorStop(0.65, 'rgba(0,0,0,0)');
    lin.addColorStop(1, 'rgba(4,6,16,0.32)');
    ag.fillStyle = lin;
    ag.fillRect(0, 0, W, H + 2);
    const rad = ag.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.62);
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, 'rgba(4,5,14,0.42)');
    ag.fillStyle = rad;
    ag.fillRect(0, 0, W, H + 2);
    buf.atm = a;
  }

  const LEAD = 0.035;
  function boundariesOf(rt) {
    const list = [];
    rt.segments.forEach((s, i) => {
      if (i > 0 && s.type !== rt.segments[i - 1].type) list.push({ at: s.start, type: s.type });
    });
    if (rt.alpine != null) list.push({ at: rt.alpine, type: 'alpine' });
    list.sort((a, b) => a.at - b.at);
    return list;
  }
  function newState(rt, scroll, progress) {
    if (!state || state.from !== rt.from) {
      // drop the previous route's tiles (keeps memory bounded)
      res.clear();
      queue = [];
    }
    const first = rt.segments[0].type;
    const st = { from: rt.from, rt, zones: [{ type: first, start: -Infinity, k: -1 }], bounds: boundariesOf(rt), pinned: [], lastScroll: scroll, lastProgress: progress };
    if (first === 'sea' && progress < 0.03) {
      // take off from the origin city's coast
      st.zones = [{ type: 'land', start: -Infinity, k: -2 }, { type: 'sea', start: Math.floor((scroll + 120 - T / 2) / T + 0.5), k: -1 }];
    }
    // queue everything this route will need (generated within a small per-frame budget)
    const keys = [];
    const style = rt.style;
    const types = new Set(rt.segments.map((s) => s.type));
    if (st.zones[0].type === 'land') types.add('land');
    if (types.has('sea')) keys.push(seaResource(style.sea).key);
    if (types.has('land')) for (let v = 0; v < 3; v++) keys.push(landResource(style.land, v).key);
    const pairs = [];
    let prev = st.zones[0].type;
    if (st.zones.length > 1) pairs.push([-1, prev, 'sea']), (prev = 'sea');
    st.bounds.forEach((b, i) => {
      pairs.push([i, prev, b.type]);
      prev = b.type;
    });
    for (const [k, a, b] of pairs) {
      if (a === 'land' && b === 'sea') keys.push(coastResource(rt, k, true).key);
      else if (a === 'sea' && b === 'land') keys.push(coastResource(rt, k, false).key);
      else if (b === 'alpine') {
        keys.push(alpineField().key, forestTexture(style.land).key);
        for (let v = 0; v < 3; v++) for (let hh = 0; hh < 2; hh++) keys.push(alpineResource(style.land, v, hh, true).key);
        for (let v = 0; v < 3; v++) for (let hh = 0; hh < 2; hh++) keys.push(alpineResource(style.land, v, hh, false).key);
      }
    }
    queue = keys.filter((k, i) => keys.indexOf(k) === i);
    return st;
  }
  function updateState(rt, scroll, progress) {
    if (!state || state.from !== rt.from || scroll < state.lastScroll - 2 || progress < state.lastProgress - 0.02) state = newState(rt, scroll, progress);
    const st = state;
    // estimate ground pixels per unit of progress, so coastlines line up with the route table
    if (!st.anchor) st.anchor = [scroll, progress];
    const dp = progress - st.anchor[1];
    if (dp > 0.004) {
      const inst = (scroll - st.anchor[0]) / dp;
      if (inst > 0 && isFinite(inst)) st.v = st.v ? lerp(st.v, inst, 0.35) : inst;
      st.anchor = [scroll, progress];
    }
    st.bounds.forEach((b, i) => {
      if (st.pinned[i]) return;
      const startC = Math.ceil((scroll + H + 1) / T);
      const due = st.v ? progress + (startC * T + T / 2 - H / 2 - scroll) / st.v >= b.at : progress >= b.at - LEAD;
      if (!due) return;
      const last = st.zones[st.zones.length - 1];
      let start = progress > b.at + 0.03 ? Math.floor((scroll - 420) / T) : startC;
      if (last.start !== -Infinity) start = Math.max(start, last.start + 1);
      st.zones.push({ type: b.type, start, k: i });
      st.pinned[i] = true;
      if (b.type === 'alpine') {
        const key = alpineResource(rt.style.land, landVariant(start, rt.from), start & 1, true).key;
        queue.unshift(key);
      }
    });
    st.lastScroll = scroll;
    st.lastProgress = progress;
    return st;
  }
  function tileInfo(st, n) {
    let zi = 0;
    for (let i = st.zones.length - 1; i >= 0; i--) {
      if (st.zones[i].start <= n) {
        zi = i;
        break;
      }
    }
    const z = st.zones[zi];
    if (zi > 0 && z.start === n) return { type: z.type, from: st.zones[zi - 1].type, k: z.k };
    return { type: z.type };
  }
  // 0..5: three generated farmland tiles plus their mirror images; never the same twice in a row
  function landVariant6(n, from) {
    const v = Math.floor(hash(n, from, 17) * 6);
    const prev = Math.floor(hash(n - 1, from, 17) * 6);
    return v === prev ? (v + 1) % 6 : v;
  }
  function landVariant(n, from) {
    return landVariant6(n, from) % 3;
  }

  function drawTile(b, st, n, y, clock, reduced, coasts) {
    const rt = st.rt;
    const info = tileInfo(st, n);
    const style = rt.style;
    const seaFrame = () => {
      const sr = seaResource(style.sea);
      if (!sr.value || !sr.value.frames.length) {
        while (!sr.done && (!sr.value || !sr.value.frames.length)) stepRes(sr);
      }
      const fr = sr.value.frames;
      const idx = Math.floor(clock * (reduced ? 1.5 : 4.5)) % SEA_FRAMES;
      return fr[Math.min(idx, fr.length - 1)];
    };
    const land = (v) => {
      const want = landResource(style.land, v);
      if (want.done) return want.value;
      // while the other variants are still being generated, reuse one that is ready
      for (let k = 0; k < 3; k++) {
        const alt = res.get(`land:${style.land}:${k}`);
        if (alt && alt.done) return alt.value;
      }
      return finish(want);
    };
    if (info.from) {
      if ((info.from === 'land' && info.type === 'sea') || (info.from === 'sea' && info.type === 'land')) {
        const landBelow = info.from === 'land';
        const co = finish(coastResource(rt, info.k, landBelow));
        b.drawImage(seaFrame(), 0, y);
        b.drawImage(co.canvas, 0, y);
        coasts.push([co, y]);
        return;
      }
      if (info.type === 'alpine') {
        b.drawImage(finish(alpineResource(style.land, landVariant(n, rt.from), n & 1, true)), 0, y);
        return;
      }
    }
    if (info.type === 'sea') b.drawImage(seaFrame(), 0, y);
    else if (info.type === 'alpine') b.drawImage(finish(alpineResource(style.land, landVariant(n, rt.from), n & 1, false)), 0, y);
    else {
      const v6 = landVariant6(n, rt.from);
      const img = land(v6 % 3);
      if (v6 < 3) b.drawImage(img, 0, y);
      else {
        b.save();
        b.translate(W, 0);
        b.scale(-1, 1);
        b.drawImage(img, 0, y);
        b.restore();
      }
    }
  }

  function drawFoam(b, co, y0, clock, reduced) {
    const { coast, landBelow } = co;
    const dir = landBelow ? -1 : 1; // towards the sea
    const t = reduced ? clock * 0.5 : clock;
    for (let x = 0; x < W; x += 2) {
      const cy = coast[x] + y0;
      if (cy < -8 || cy > H + 10) continue;
      const wob = (1 + Math.sin(t * 2.1 + x * 0.09)) * 1.1;
      b.fillStyle = '#e2f0f0';
      b.fillRect(x, Math.round(cy + dir * (1 + wob) - (dir < 0 ? 1 : 0)), 2, 1);
      const s = Math.sin(x * 0.21 + t * 1.3);
      if (s > 0.1) {
        b.fillStyle = s > 0.6 ? '#b9d7da' : '#86b3bb';
        b.fillRect(x, Math.round(cy + dir * (5 + wob * 1.8)), 2, 1);
      }
    }
  }

  function drawClouds(b, scroll, clock, reduced) {
    const spacing = 280;
    const ground = scroll; // shadow position follows the ground; clouds are closer (parallax 1.35)
    const k0 = Math.floor((ground - 500) / spacing), k1 = Math.floor((ground + 900) / spacing);
    const items = [];
    for (let k = k0; k <= k1; k++) {
      if (hash(k, 31) > 0.42) continue;
      const Gk = k * spacing + hash(k, 32) * 120;
      const cl = cloudSprite(Math.floor(hash(k, 33) * 5));
      const rel = ground + H - Gk; // shadow centre screen y
      const cyc = (H * 0.45) + (rel - H * 0.45) * 1.35;
      const span = W + 220;
      const cx = ((((hash(k, 34) * span + clock * (reduced ? 2 : 5)) % span) + span) % span) - 110;
      items.push([cl, cx, cyc, rel]);
    }
    for (const [cl, cx, cyc, rel] of items) {
      b.globalAlpha = 0.2;
      b.drawImage(cl.shadow, Math.round(cx - cl.w / 2 + 26), Math.round(rel - cl.h / 2 + 34));
    }
    for (const [cl, cx, cyc] of items) {
      b.globalAlpha = 0.8;
      b.drawImage(cl.img, Math.round(cx - cl.w / 2), Math.round(cyc - cl.h / 2));
    }
    b.globalAlpha = 1;
  }

  function drawBackground(g, o = {}) {
    let rt = o.route;
    if (typeof rt === 'number') rt = route(rt);
    if (!rt || !rt.segments) rt = route(0);
    if (!rt.style) rt = route(rt.from);
    ensureBuffers();
    const scroll = Math.max(-1e9, +o.scroll || 0);
    const progress = clamp01(o.progress);
    const clock = +o.clock || 0;
    const boost = clamp01(o.boost);
    const reduced = !!o.reduced;
    const st = updateState(rt, scroll, progress);
    pump(o.budget != null ? o.budget : 2.2);
    const b = buf.g;
    const s = Math.floor(scroll), f = scroll - s;
    const Atop = s + H + 1;
    const n0 = Math.floor((s - 1) / T), n1 = Math.floor(Atop / T);
    const coasts = [];
    for (let n = n0; n <= n1; n++) drawTile(b, st, n, Atop - ((n + 1) * T - 1), clock, reduced, coasts);
    for (const [co, y] of coasts) drawFoam(b, co, y, clock, reduced);
    drawClouds(b, scroll, clock, reduced);
    b.drawImage(buf.atm, 0, 0);
    if (boost > 0) {
      b.fillStyle = 'rgba(200,225,255,0.5)';
      const n = reduced ? 10 : 26;
      for (let i = 0; i < n; i++) {
        const sp = 600 + hash(i, 41) * 600;
        const len = 10 + 50 * boost * (0.5 + hash(i, 42));
        const span = H + len + 20;
        const y = ((clock * sp + hash(i, 43) * span) % span) - len;
        b.globalAlpha = boost * (0.15 + 0.25 * hash(i, 44));
        b.fillRect(Math.floor(hash(i, 45) * W), Math.round(y), 1, Math.round(len));
      }
      b.globalAlpha = 1;
    }
    const fq = Math.round(f * 2) / 2;
    g.save();
    g.imageSmoothingEnabled = false;
    if (boost > 0.01) {
      const sc = 1 + 0.16 * boost;
      const hh = (H + 2) * sc;
      const top = -1 + fq - (hh - (H + 2)) / 2;
      g.drawImage(buf.c, 0, 0, W, H + 2, 0, top, W, hh);
      if (!reduced) {
        // one trailing ghost copy reads as motion blur
        g.globalAlpha = 0.3 * boost;
        g.drawImage(buf.c, 0, 0, W, H + 2, 0, top + 8 * boost, W, hh);
      }
    } else {
      g.drawImage(buf.c, 0, -1 + fq);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- destination panorama
  const destCache = new Map();
  function cityOf(i) {
    const list = window.TemplarWorld && window.TemplarWorld.cities;
    return (list && list[i]) || { name: '', sky: ['#121b2c', '#374454', '#b26b58'], far: '#454a5d', middle: '#323c51', near: '#222d3b', light: '#d99c67', moon: '#f5bc83', motif: 'tower' };
  }
  const COASTAL = { tower: 1, fort: 1, spire: 1, gothic: 1, port: 1, dome: 1, mill: 0, mansard: 1, block: 1, arcade: 0 };
  function destPanorama(toIndex) {
    let p = destCache.get(toIndex);
    if (p) return p;
    const city = cityOf(toIndex);
    const DH = 176, HZ = 112;
    const c = makeCanvas(W, DH);
    const g = ctx2d(c);
    const R = rng(300 + toIndex * 77);
    const sky = (city.sky || ['#121b2c', '#374454', '#b26b58']).map(C);
    // dithered sky bands
    for (let y = 0; y < HZ + 6; y++) {
      const t = y / (HZ + 6);
      for (let x = 0; x < W; x += 4) {
        const tt = clamp(t + (bayer(x >> 2, y) - 0.5) * 0.09, 0, 1);
        const col = tt < 0.55 ? mixc(sky[0], sky[1], Math.floor((tt / 0.55) * 6) / 6) : mixc(sky[1], sky[2], Math.floor(((tt - 0.55) / 0.45) * 6) / 6);
        pix(g, x, y, 4, 1, css(col));
      }
    }
    // sun / moon
    const moon = C(city.moon || '#f5bc83');
    const mx = 470, my = HZ - 30;
    for (let r = 26; r > 11; r -= 5) {
      g.globalAlpha = 0.08;
      disc(g, mx, my, r, css(moon));
    }
    g.globalAlpha = 1;
    disc(g, mx, my, 10, css(moon));
    disc(g, mx - 2, my - 2, 6, css(mixc(moon, 0xffffff, 0.35)));
    const far = C(city.far), mid = C(city.middle), near = C(city.near), light = C(city.light);
    const lights = [];
    const B = (x, base, w, h, col, win) => {
      pix(g, Math.round(x), Math.round(base - h), Math.round(w), Math.round(h), css(col));
      pix(g, Math.round(x), Math.round(base - h), 1, Math.round(h), css(mixc(col, light, 0.12)));
      if (win) {
        for (let yy = base - h + 3; yy < base - 2; yy += 3) for (let xx = x + 2; xx < x + w - 1; xx += 3) if (R() < win) {
          pix(g, Math.round(xx), Math.round(yy), 1, 1, css(mixc(light, col, 0.25)));
          if (R() < 0.18) lights.push([Math.round(xx), Math.round(yy)]);
        }
      }
    };
    const spire = (x, base, w, h, col) => {
      for (let i = 0; i < h; i++) {
        const ww = Math.max(1, Math.round(w * (1 - i / h)));
        pix(g, Math.round(x - ww / 2), Math.round(base - i), ww, 1, css(col));
      }
    };
    const dome = (x, base, r, col) => {
      for (let i = 0; i <= r; i++) {
        const ww = Math.round(Math.sqrt(r * r - i * i) * 2);
        pix(g, Math.round(x - ww / 2), Math.round(base - i), ww, 1, css(col));
      }
    };
    const row = (base, col, minH, maxH, x0 = 0, x1 = W, win = 0, minW = 8, maxW = 20) => {
      for (let x = x0; x < x1;) {
        const w = minW + R() * (maxW - minW);
        B(x, base, w, minH + R() * (maxH - minH), col, win);
        x += w - 1;
      }
    };
    const motif = city.motif || 'tower';
    const fb = HZ + 6, mb = HZ + 24, nb = HZ + 40;
    const water = COASTAL[motif];
    const waterCol = mixc(mul(near, 0.75), 0x173450, 0.45);
    // solid ground / bay between the horizon and the waterfront
    for (let y = fb - 2; y < nb + 2; y++) {
      const t = (y - fb + 2) / (nb - fb + 4);
      const col = water ? mixc(mixc(far, waterCol, 0.6), waterCol, t) : mixc(mixc(far, near, 0.5), mul(near, 0.85), t);
      pix(g, 0, y, W, 1, css(col));
    }
    if (water) {
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(R() * W), y = fb + Math.floor(R() * (nb - fb));
        pix(g, x, y, 2 + Math.floor(R() * 5), 1, css(mixc(light, waterCol, 0.55 + R() * 0.3)));
      }
    }
    // far hills / horizon
    for (let x = 0; x < W; x++) {
      const hh = 6 + vnoise(x / 70, 1.5, BIG, toIndex) * 16;
      pix(g, x, Math.round(fb - hh), 1, Math.round(hh) + 2, css(mixc(far, sky[2], 0.35)));
    }
    row(fb + 2, far, 6, motif === 'tower' ? 34 : 18, 0, W, 0, 10, 26);
    // middle layer with the landmark
    const cx = 320;
    if (motif === 'tower') {
      row(mb, mid, 16, 58, 60, 590, 0.3, 9, 18);
      B(cx - 14, mb, 28, 52, mid, 0.3);
      B(cx - 9, mb - 52, 18, 12, mid, 0.2);
      B(cx - 5, mb - 64, 10, 10, mid, 0);
      spire(cx, mb - 74, 4, 18, mid);
      B(cx + 40, mb, 16, 70, mid, 0.35);
      spire(cx + 48, mb - 70, 6, 10, mid);
      B(cx - 70, mb, 20, 64, mid, 0.35);
    } else if (motif === 'fort') {
      for (let x = 360; x < W; x++) {
        const hh = 34 * Math.sin(clamp((x - 360) / 280, 0, 1) * Math.PI) ** 0.7;
        pix(g, x, Math.round(mb - hh), 1, Math.round(hh), css(mixc(mid, far, 0.3)));
      }
      B(470, mb - 30, 40, 10, mid, 0);
      for (let x = 470; x < 510; x += 4) pix(g, x, mb - 42, 2, 2, css(mid));
      row(mb, mid, 6, 16, 40, 380, 0.25, 8, 14);
      B(60, mb, 300, 8, mix(mid, near), 0);
      for (let x = 60; x < 360; x += 6) pix(g, x, mb - 11, 3, 3, css(mix(mid, near)));
    } else if (motif === 'spire') {
      row(mb, mid, 10, 18, 40, 600, 0.3, 14, 20);
      const sp = [[-26, 58], [-18, 70], [-9, 80], [0, 96], [9, 80], [18, 70], [26, 58], [36, 50]];
      for (const [dx, hh] of sp) {
        spire(cx + dx, mb - 8, 8, hh, mid);
        disc(g, cx + dx, mb - 8 - hh, 1.6, css(mixc(mid, light, 0.3)));
      }
      B(cx - 32, mb, 70, 22, mid, 0.2);
    } else if (motif === 'gothic') {
      row(mb, mid, 8, 16, 0, 160, 0.25);
      row(mb, mid, 8, 16, 470, W, 0.25);
      B(170, mb, 260, 22, mid, 0.3);
      for (let x = 172; x < 430; x += 8) spire(x, mb - 22, 2, 7, mid);
      B(176, mb, 18, 56, mid, 0.2);
      for (let x = 176; x < 194; x += 5) spire(x + 1, mb - 56, 2, 8, mid);
      B(440, mb, 12, 64, mid, 0.2);
      B(438, mb - 64, 16, 8, mid, 0);
      spire(446, mb - 72, 14, 20, mid);
      disc(g, 446, mb - 54, 3, css(light));
      lights.push([446, mb - 54]);
    } else if (motif === 'mill') {
      row(mb, mid, 10, 24, 0, W, 0.2, 14, 26);
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 80 + R() * 30, hh = 40 + R() * 30;
        B(x, mb, 4, hh, mid, 0);
        g.globalAlpha = 0.35;
        for (let k = 0; k < 5; k++) disc(g, x + 2 + k * 4, mb - hh - 4 - k * 3, 2.5 + k, css(mixc(far, sky[1], 0.5)));
        g.globalAlpha = 1;
      }
      for (let x = 100; x < 560; x += 10) for (let k = 0; k < 4; k++) pix(g, x + k, mb - 18 - k * 2, 10 - k * 2, 2, css(mid));
    } else if (motif === 'mansard') {
      row(mb, mid, 16, 24, 0, W, 0.35, 14, 22);
      for (let x = 0; x < W; x += 18) for (let k = 0; k < 4; k++) pix(g, x + k, mb - 24 - k * 2, 16 - k * 2, 2, css(mid));
      for (let i = 0; i < 104; i++) {
        const hw = 27 * Math.pow(1 - i / 104, 2.1) + 1.5;
        if (i < 14 && Math.abs(0) < 1) {
          const arch = 14 - i;
          pix(g, Math.round(cx - hw), mb - i, Math.round(hw - arch * 0.9), 1, css(mid));
          pix(g, Math.round(cx + arch * 0.9), mb - i, Math.round(hw - arch * 0.9), 1, css(mid));
        } else pix(g, Math.round(cx - hw), mb - i, Math.round(hw * 2), 1, css(mid));
      }
      pix(g, cx - 12, mb - 30, 24, 2, css(mid));
      pix(g, cx - 6, mb - 62, 12, 2, css(mid));
      pix(g, cx, mb - 114, 1, 10, css(mid));
      lights.push([cx, mb - 104], [cx - 3, mb - 60], [cx + 3, mb - 30]);
    } else if (motif === 'port') {
      for (let x = 60; x < 300; x++) {
        const hh = 40 * Math.sin(clamp((x - 60) / 240, 0, 1) * Math.PI) ** 0.8;
        pix(g, x, Math.round(mb - hh), 1, Math.round(hh), css(mixc(mid, far, 0.25)));
      }
      B(176, mb - 40, 16, 14, mid, 0);
      B(181, mb - 70, 6, 30, mid, 0);
      spire(184, mb - 70, 6, 8, mid);
      pix(g, 183, mb - 84, 2, 6, css(mixc(mid, light, 0.5)));
      row(mb, mid, 8, 20, 300, W, 0.3, 10, 18);
      for (let i = 0; i < 9; i++) pix(g, 330 + i * 26 + Math.round(R() * 10), mb - 34, 1, 34, css(mid));
    } else if (motif === 'block') {
      row(mb, mid, 14, 26, 0, W, 0.35, 16, 26);
      B(cx - 30, mb, 60, 6, mid, 0);
      for (let i = 0; i < 6; i++) B(cx - 28 + i * 11, mb - 6, 3, 18, mid, 0);
      B(cx - 32, mb - 24, 64, 6, mid, 0);
      B(cx - 6, mb - 32, 12, 8, mid, 0);
      B(cx + 120, mb, 4, 104, mid, 0);
      disc(g, cx + 122, mb - 74, 7, css(mid));
      pix(g, cx + 121, mb - 124, 2, 20, css(mid));
      lights.push([cx + 122, mb - 124], [cx + 119, mb - 75]);
    } else if (motif === 'arcade') {
      row(mb, mid, 10, 22, 0, W, 0.3, 12, 22);
      B(cx - 48, mb, 96, 34, mid, 0.2);
      for (let x = cx - 46; x < cx + 48; x += 6) spire(x, mb - 34, 2, 12 + ((x * 7) % 5) * 2, mid);
      spire(cx, mb - 34, 10, 50, mid);
      pix(g, cx - 1, mb - 88, 2, 6, css(mixc(mid, light, 0.6)));
      dome(cx + 140, mb - 18, 12, mid);
    } else if (motif === 'dome') {
      row(mb, mid, 8, 18, 0, W, 0.25, 12, 20);
      B(cx - 46, mb, 92, 18, mid, 0.2);
      dome(cx, mb - 18, 26, mid);
      dome(cx - 32, mb - 18, 14, mid);
      dome(cx + 32, mb - 18, 14, mid);
      for (const mxp of [cx - 74, cx - 56, cx + 56, cx + 74]) {
        B(mxp - 1, mb, 3, 66, mid, 0);
        spire(mxp, mb - 66, 3, 12, mid);
        pix(g, mxp - 2, mb - 48, 5, 1, css(mid));
      }
      dome(120, mb - 10, 14, mid);
      B(96, mb, 3, 50, mid, 0);
      spire(97, mb - 50, 3, 10, mid);
      lights.push([cx, mb - 44]);
    }
    // near layer: waterfront / walls with lit windows
    row(nb, near, 4, 14, 0, W, 0.4, 10, 24);
    pix(g, 0, nb, W, 2, css(mul(near, 0.8)));
    // ground / water strip fading into the terrain
    for (let y = nb + 2; y < DH; y++) {
      const t = (y - nb - 2) / (DH - nb - 2);
      for (let x = 0; x < W; x++) {
        if (bayer(x, y) < t * 1.1) continue;
        let col = water ? waterCol : mul(near, 0.75);
        if (water && hash(x >> 1, y, 61) < 0.04) col = mixc(col, light, 0.4);
        pix(g, x, y, 1, 1, css(col));
      }
    }
    if (water) {
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(R() * W), y = nb + 4 + Math.floor(R() * 14);
        pix(g, x, y, 2 + Math.floor(R() * 4), 1, css(mixc(light, 0x16304a, 0.4)));
      }
    }
    p = { canvas: c, h: DH, lights };
    destCache.set(toIndex, p);
    return p;
  }
  function mix(a, b) { return mixc(C(a), C(b), 0.5); }

  function drawDestination(g, o = {}) {
    const toIndex = clamp(Math.floor(+o.toIndex || 0), 0, 99);
    const t = clamp01(o.t);
    if (t <= 0) return;
    const clock = +o.clock || 0;
    const p = destPanorama(toIndex);
    const e = 1 - Math.pow(1 - t, 3);
    const y0 = Math.round(-p.h + p.h * e);
    const city = cityOf(toIndex);
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha *= Math.min(1, t * 2.5);
    g.drawImage(p.canvas, 0, y0, W, p.h);
    // twinkling windows / beacons
    const light = city.light || '#d99c67';
    g.fillStyle = light;
    const base = g.globalAlpha;
    p.lights.forEach(([x, y], i) => {
      const a = 0.5 + 0.5 * Math.sin(clock * (1.2 + (i % 5) * 0.4) + i * 2.3);
      g.globalAlpha = base * a;
      g.fillRect(x, y0 + y, 1, 1);
    });
    g.globalAlpha = base * 0.25 * e;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowSprite(light), 470 - 40, y0 + 82 - 40, 80, 80);
    g.restore();
  }

  // ---------------------------------------------------------------- warm-up helpers
  function prewarm(fromIndex) {
    for (const k of Object.keys(SHIPS)) {
      const frames = SHIPS[k].dragon ? 6 : 5;
      for (let f = 0; f < frames; f++) shipSprite(k, f);
    }
    for (const k of Object.keys(PROJ)) for (let f = 0; f < PROJ[k].frames; f++) projSprite(k, f);
    for (const k of Object.keys(POWER)) powerSprite(k, -1);
    if (fromIndex != null) {
      // builds everything the first frames of this route need (call it while the flight loads)
      const rt = route(fromIndex);
      const scratch = makeCanvas(2, 2).getContext('2d');
      drawBackground(scratch, { route: rt, progress: 0, scroll: 0, clock: 0, budget: 0 });
    }
  }

  return {
    version: '0.58.0',
    sizes,
    route,
    drawBackground,
    drawDestination,
    drawShip,
    drawProjectile,
    drawExplosion,
    drawPowerup,
    drawShield,
    drawSpeedLines,
    prewarm,
    // QA helper: finishes every queued background tile synchronously
    _flush() {
      while (queue.length) {
        const r = res.get(queue.shift());
        if (r) finish(r);
      }
    },
  };
})();

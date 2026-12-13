/* Shared pieces of the rating simulator: glyph geometry without a browser, and simulated children writing
   with a pencil, a finger or a mouse. Run with node; see tests/rating-sim.js. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');

/* ---------- load the app's own glyphs (js/glyphs.js sets window.GLYPHS) ---------- */
function loadGlyphs() {
  const ctx = {}; ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/glyphs.js'), 'utf8'), ctx);
  return ctx.GLYPHS;
}
const G = loadGlyphs();
const CHARS = [...Object.keys(G.upper), ...Object.keys(G.lower), ...Object.keys(G.digits), ...Object.keys(G.bonus)];
const strokesOf = c => G.upper[c] || G.lower[c] || G.digits[c] || G.bonus[c];

/* ---------- an SVG path (absolute M/L/C) as a dense polyline with lengths, like getPointAtLength ---------- */
function polyOf(d) {
  const tok = d.match(/[MLC]|-?\d+(?:\.\d+)?/g), out = [];
  let i = 0, cmd = '', x = 0, y = 0;
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[MLC]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { x = num(); y = num(); out.push([x, y]); cmd = 'L'; }
    else if (cmd === 'L') { x = num(); y = num(); out.push([x, y]); }
    else if (cmd === 'C') {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for (let k = 1; k <= 64; k++) {
        const t = k / 64, u = 1 - t;
        out.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
      }
      x = x3; y = y3;
    }
  }
  const cum = [0];
  for (let k = 1; k < out.length; k++) cum.push(cum[k - 1] + Math.hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]));
  const len = cum[cum.length - 1];
  const at = l => {
    l = Math.max(0, Math.min(len, l));
    let k = 1; while (k < cum.length - 1 && cum[k] < l) k++;
    const a = out[k - 1], b = out[k] || a, seg = cum[k] - cum[k - 1] || 1, f = (l - cum[k - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  return { len, at };
}

/* the same shape geo() in js/app.js builds */
const cache = {};
function geo(c) {
  if (cache[c]) return cache[c];
  const strokes = strokesOf(c).map(d => {
    const p = polyOf(d), len = p.len, pts = [];
    for (let l = 0; l <= len; l += 1.5) pts.push(p.at(l));
    pts.push(p.at(len));
    const s = p.at(0), s2 = p.at(Math.min(3, len));
    return { d, len, pts, start: s, dir: [s2[0] - s[0], s2[1] - s[1]], poly: p };
  });
  const all = strokes.flatMap(s => s.pts), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  return cache[c] = { strokes, pts: all, starts: strokes.map(s => s.start), len: strokes.reduce((a, s) => a + s.len, 0), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
const moved = (g, dx, dy) => ({ pts: g.pts.map(p => [p[0] + dx, p[1] + dy]), starts: g.starts.map(p => [p[0] + dx, p[1] + dy]), strokes: g.strokes.map(s => ({ len: s.len, pts: s.pts.map(p => [p[0] + dx, p[1] + dy]) })), len: g.len, n: g.strokes.length, x0: g.x0 + dx, x1: g.x1 + dx, y0: g.y0 + dy, y1: g.y1 + dy });

/* ---------- random numbers that repeat from run to run ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const gauss = r => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

/* ---------- where letters are shown: CSS pixels per letter unit ----------
   board: the Practise board is 125 units across (Normal is at most 340 px wide; Big fills the height).
   book: a challenge page draws 1 unit as ZOOM px (Normal 1, Big 1.6, Giant 2.4). */
const PLACES = {
  'phone board normal': 2.6, 'ipad board normal': 2.72, 'ipad board big': 4.6, 'ipad board giant': 5.6,
  'book normal': 1, 'book big': 1.6, 'book giant': 2.4,
};

/* ---------- input devices: what they add on top of the child's own hand, in CSS pixels ----------
   step: distance between reported points; jitter: point-to-point noise; aim: a slow wander away from the line
   (a fingertip hides the line it follows, a mouse is hard to steer); bias: a steady offset (where a finger
   pad touches against where the child aims). */
const DEVICES = {
  pen:   { type: 'pen',   step: 2.5, jitter: .35, aim: 1.2, bias: .6 },
  touch: { type: 'touch', step: 7,   jitter: .9,  aim: 4,   bias: 3 },
  mouse: { type: 'mouse', step: 3.5, jitter: .5,  aim: 2.6, bias: 0 },
};

/* ---------- how neatly the child writes, in letter units on an 80-unit letter (independent of the device) ----------
   dev: how far the line wanders; start: how far from the start dot the pen goes down; ends: stopping short or
   running on at the end of a line. */
const SKILLS = {
  neat:  { dev: 1.3, start: 1.5, ends: 1.5 },
  good:  { dev: 2.6, start: 3,   ends: 3 },
  okay:  { dev: 4.2, start: 4.5, ends: 5 },
  rough: { dev: 6.5, start: 7,   ends: 8 },
  messy: { dev: 10,  start: 10,  ends: 12 },
};

/* one stroke following polyline p, from a to b (lengths), in letter units */
function drawStroke(p, len, r, sk, dv, px) {
  const pts = [], aimU = dv.aim / px, jit = dv.jitter / px, bias = gauss(r) * dv.bias / px, biasA = r() * 6.283;
  const bx = Math.cos(biasA) * bias, by = Math.sin(biasA) * bias;
  /* a slow wander: a few sine waves along the line */
  const waves = [0, 1, 2].map(() => ({ f: (1 + r() * 3) * 6.283 / 90, ph: r() * 6.283, a: gauss(r) }));
  const amp = Math.hypot(sk.dev, aimU) * .6;
  const wander = l => waves.reduce((s, w) => s + w.a * Math.sin(w.f * l + w.ph), 0) * amp;
  const l0 = Math.abs(gauss(r)) * sk.start * .5, l1 = len + gauss(r) * sk.ends * .5;
  const sx = gauss(r) * sk.start * .5, sy = gauss(r) * sk.start * .5;
  if (len < 3) { /* a dot: a tap or a tiny line */
    const c = p.at(0), n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) pts.push([c[0] + sx + bx + gauss(r) * jit, c[1] + sy + by + gauss(r) * jit + i * .4]);
    return pts;
  }
  const step = dv.step / px * (.6 + r() * .8);
  for (let l = Math.min(l0, len - 1); l <= l1; l += step) {
    const a = p.at(l), b = p.at(l + .5), dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
    let ext = 0; if (l > len) ext = l - len; /* running on past the end, along the last direction */
    const e = ext ? p.at(len) : a, ed = ext ? (() => { const z = p.at(len - .5), w = p.at(len); const q = Math.hypot(w[0] - z[0], w[1] - z[1]) || 1; return [(w[0] - z[0]) / q, (w[1] - z[1]) / q]; })() : [dx / n, dy / n];
    const off = wander(l), fade = Math.min(1, l / 6); /* the start error fades as the hand finds the line */
    pts.push([e[0] + ed[0] * ext - ed[1] * off + bx + sx * (1 - fade) + gauss(r) * jit, e[1] + ed[1] * ext + ed[0] * off + by + sy * (1 - fade) + gauss(r) * jit]);
  }
  return pts;
}

/* a whole try at character c. kind changes what the child does wrong. */
function attempt(c, skill, device, px, seed, kind = 'ok') {
  const r = rng(seed), g = geo(c), sk = SKILLS[skill], dv = DEVICES[device];
  let order = g.strokes.map((s, i) => i);
  if (kind === 'order' && order.length > 1) order = order.slice().reverse();
  let us = order.map(i => {
    const s = g.strokes[i];
    if (kind === 'backwards' && s.len >= 3) {
      const p = s.poly, rev = { at: l => p.at(s.len - l) };
      return drawStroke(rev, s.len, r, sk, dv, px);
    }
    return drawStroke(s.poly, s.len, r, sk, dv, px);
  });
  if (kind === 'missing' && us.length > 1) us = us.slice(0, -1);
  if (kind === 'extra') us.push(drawStroke(polyOf(`M${g.x0} ${(g.y0 + g.y1) / 2} L${g.x1} ${(g.y0 + g.y1) / 2 + 5}`), g.x1 - g.x0, r, sk, dv, px));
  if (kind === 'split') { /* the finger lifts in the middle of the longest line */
    let k = 0; us.forEach((s, i) => { if (s.length > us[k].length) k = i; });
    const s = us[k], m = Math.floor(s.length / 2); us.splice(k, 1, s.slice(0, m), s.slice(m + 1));
  }
  if (kind === 'scribble') {
    us = [[]]; const w = g.x1 - g.x0, h = g.y1 - g.y0;
    for (let i = 0; i < 40; i++) us[0].push([g.x0 + r() * w, g.y0 + r() * h]);
  }
  if (kind === 'wrong') { /* another character drawn neatly where this one should be */
    const other = { A: 'S', a: 's', 1: '8', O: 'X', o: 'x', i: 'w' }[c] || (c === 'S' ? 'A' : 'O');
    return attempt(other in G.upper || other in G.lower || other in G.digits ? other : 'O', skill, device, px, seed, 'ok').map(s => s);
  }
  return us.map(s => { const o = s.map(q => [q[0], q[1], .5]); o.ptr = dv.type; o.touch = dv.type === 'touch'; return o; });
}

module.exports = { G, CHARS, strokesOf, geo, moved, rng, gauss, PLACES, DEVICES, SKILLS, attempt, polyOf, ROOT };

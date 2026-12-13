/* Star rating for one written character. Plain functions with no page access, so tests/rating-sim.js runs the
   very same code under node.

   Everything is measured in letter units (the letter is 80 units tall, the grey track is 10 wide), but the pen
   is not equally exact everywhere: a fingertip wanders a few screen pixels whatever the size of the letter, so on
   a small letter those pixels are many letter units. Each device therefore adds a margin in CSS pixels (SLACK),
   turned into letter units with the letter's size on screen (px: CSS pixels per letter unit). The same child
   then gets the same stars on a phone, an iPad, a big board or a small exercise-book page.

   The rules, which the checklist beside the board shows one by one:
     cover  the ink goes over the whole letter               (coverage)
     stay   the ink stays on the grey letter, no scribbling  (accuracy and ink length)
     lines  exactly the letter's number of lines
     start  every line starts at its green number            (normal and strict)
     way    every line goes the way of its arrow             (normal and strict)
   3 stars need all of them. 2 and 1 stars need only enough cover and stay, at a lower bar. */
(function () {
  const RATING = {
    gentle: { tol: 9, three: [.82, .84], two: [.62, .6],  one: [.35, .35], order: false, ink: 2.2 },
    normal: { tol: 6, three: [.9, .86],  two: [.68, .75], one: [.45, .5],  order: true,  ink: 1.7 },
    strict: { tol: 5, three: [.92, .9],  two: [.75, .82], one: [.55, .66], order: true,  ink: 1.45 },
  };
  /* CSS pixels each input device adds to the tolerance: a pencil tip is exact, a mouse is hard to steer, and a
     fingertip covers the line it follows and touches down beside where the child aims. They wobble independently of
     the child's own hand, so they are added like the sides of a right-angled triangle, not one on top of the other. */
  const SLACK = { pen: 1.2, mouse: 2, touch: 5.5 };
  const CHECKS = ['cover', 'stay', 'lines', 'start', 'way'];

  /* credit for one point at distance d from the line: full well inside the tolerance, none well outside it,
     sliding in between, so a few pixels more or less never turn 3 stars into 1 */
  const credit = (d, T) => d <= T * .75 ? 1 : d >= T * 1.25 ? 0 : (T * 1.25 - d) / (T * .5);

  /* nearest-distance lookups through a grid of cells T wide */
  function grid(pts, T) {
    const m = new Map(), key = (i, j) => i * 100003 + j;
    pts.forEach((p, n) => { const k = key(Math.floor(p[0] / T), Math.floor(p[1] / T)); let a = m.get(k); if (!a) m.set(k, a = []); a.push(n); });
    /* distance to the nearest point, looking at most 2 cells away (anything further gets no credit anyway) */
    return (p, want) => {
      const i = Math.floor(p[0] / T), j = Math.floor(p[1] / T);
      let best = Infinity, at = -1;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const c = m.get(key(i + a, j + b)); if (!c) continue;
        for (const n of c) { const q = pts[n], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) { best = d; at = n; } }
      }
      return want ? at : best;
    };
  }

  /* a point every unit along a stroke, as the ink is drawn (a quick stroke reports points far apart) */
  const dense = s => {
    const o = [s[0]];
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let j = 1; j <= k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    return o;
  };
  const heading = (s, fromEnd) => {
    /* the direction of the first (or last) few units of a stroke */
    const pts = fromEnd ? s.slice().reverse() : s, a = pts[0];
    let b = a; for (const p of pts) { b = p; if (Math.hypot(p[0] - a[0], p[1] - a[1]) >= 4) break; }
    const dx = fromEnd ? a[0] - b[0] : b[0] - a[0], dy = fromEnd ? a[1] - b[1] : b[1] - a[1], n = Math.hypot(dx, dy);
    return n ? [dx / n, dy / n] : null;
  };

  /* a finger or pencil that lifts for a moment in the middle of a line, and lands again where it left off going
     the same way, has still drawn one line: join the two halves (only when that gives the letter's own count) */
  function joinLifts(U, g, T, px) {
    if (U.length !== g.strokes.length + 1) return U;
    let best = -1, bd = Infinity;
    for (let i = 0; i + 1 < U.length; i++) {
      const a = U[i], b = U[i + 1], e = a[a.length - 1], s = b[0], gap = Math.hypot(s[0] - e[0], s[1] - e[1]);
      if (gap > Math.max(T * .8, 16 / px) || a.length < 2 || b.length < 2) continue;
      /* a lift is in the middle of a line: the first part must stop short of the end of its line (B's second line
         ends where its third begins, and that is two lines) */
      const m = g.strokes[i], me = m && m.pts[m.pts.length - 1];
      if (!me || Math.hypot(e[0] - me[0], e[1] - me[1]) < T * 1.5) continue;
      /* landing again right on the spot joins in any case (a lift at the corner of a V); a little further on it must
         go on the same way, or it is a new line that happens to start nearby */
      const h1 = heading(a, true), h2 = heading(b, false);
      if (gap > Math.max(T * .35, 5 / px) && (!h1 || !h2 || h1[0] * h2[0] + h1[1] * h2[1] < .5)) continue;
      if (gap < bd) { bd = gap; best = i; }
    }
    if (best < 0) return U;
    return [...U.slice(0, best), [...U[best], ...U[best + 1]], ...U.slice(best + 2)];
  }

  /* does stroke s go the way of model stroke m? Follow which part of the model each bit of ink is nearest to:
     it should mostly move forward. Dots and tiny strokes have no way to go. */
  function wayOk(s, m, T) {
    if (!m || m.len < 8 || s.length < 2) return true;
    const near = grid(m.pts, T), step = 1.5;
    let fwd = 0, back = 0, last = -1;
    for (let i = 0; i < s.length; i += 2) {
      const p = s[i]; if (near(p) > T * 1.5) continue;
      const k = near(p, true);
      if (last >= 0) { const d = (k - last) * step; if (Math.abs(d) < 15) d > 0 ? fwd += d : back -= d; }
      last = k;
    }
    return fwd + back < 6 || fwd >= back * 2;
  }

  /* most of stroke s lies along model stroke m */
  function follows(s, m, T) {
    if (!m) return false;
    const near = grid(m.pts, T);let k = 0;
    for (const p of s) if (near(p) < T * 1.5) k++;
    return k >= s.length * .6;
  }

  /* us: the strokes, each a list of [x, y, ...] points in letter units, with .ptr (pen, touch or mouse).
     g: the letter where it stands: {pts, starts, strokes:[{pts, len}], len, x0, x1, y0, y1}.
     o: {rating, align (compare shape only: a copied letter), px (CSS pixels per letter unit)}. */
  function grade(us, g, o = {}) {
    const R = RATING[o.rating] || RATING.normal, px = o.px || 2.7;
    const ptr = us.some(s => s.ptr === 'touch' || s.touch) ? 'touch' : us.some(s => s.ptr === 'mouse') ? 'mouse' : 'pen';
    const T = Math.hypot(R.tol, SLACK[ptr] / px), n0 = g.strokes.length;
    let U = us.filter(s => s.length).map(s => s.map(p => [p[0], p[1]]));
    if (o.align && U.length) { /* copied letters: compare shape, not exact position or size */
      const f = U.flat(), xs = f.map(p => p[0]), ys = f.map(p => p[1]), ux = (Math.min(...xs) + Math.max(...xs)) / 2, uy = (Math.min(...ys) + Math.max(...ys)) / 2, uh = Math.max(...ys) - Math.min(...ys);
      const gx = (g.x0 + g.x1) / 2, gy = (g.y0 + g.y1) / 2, gh = g.y1 - g.y0, k = uh > 6 ? Math.min(1.6, Math.max(.6, gh / uh)) : 1;
      U = U.map(s => s.map(p => [gx + (p[0] - ux) * k, gy + (p[1] - uy) * k]));
    }
    U = joinLifts(U, g, T, px).map(dense);
    const f = U.flat(), checks = {};
    if (!f.length) return { n: 0, missed: g.pts, outside: [], cov: 0, acc: 0, ord: 0, way: 0, countOk: false, ratio: 0, lines: 0, checks: list(R, { cover: 0, stay: 0, lines: 0, start: 0, way: 0 }, n0, 0) };

    const toInk = grid(f, T), toLetter = grid(g.pts, T);
    let cs = 0; const missed = [];
    for (const q of g.pts) { const c = credit(toInk(q), T); cs += c; if (c < .5) missed.push(q); }
    let as = 0; const outside = [];
    for (const p of f) { const c = credit(toLetter(p), T); as += c; if (c < .5) outside.push(p); }
    const cov = cs / g.pts.length, acc = as / f.length;

    let ok = 0, ways = 0;
    g.starts.forEach((st, i) => {
      if (!U[i]) return;
      /* the right start, and the line drawn there is this line (two lines of 5, D or P start at one point) */
      if (Math.hypot(U[i][0][0] - st[0], U[i][0][1] - st[1]) < T * 2 && follows(U[i], g.strokes[i], T)) ok++;
      if (wayOk(U[i], g.strokes[i], T)) ways++;
    });
    const ord = ok / n0, way = ways / n0, countOk = U.length === n0;

    /* ink length in steps of at least 2 units (or a few pixels): the tiny sideways wobble of a slow pencil is not
       scribbling, real scribbling goes back and forth much further */
    const minStep = Math.max(2, 3 / px);
    let ink = 0;
    U.forEach(s => { let l = s[0]; for (let i = 1; i < s.length; i++) { const d = Math.hypot(s[i][0] - l[0], s[i][1] - l[1]); if (d >= minStep || i === s.length - 1) { ink += d; l = s[i]; } } });
    const ratio = ink / Math.max(g.len, 1);

    const pass = t => cov >= t[0] && acc >= t[1];
    checks.cover = cov >= R.three[0] ? 2 : cov >= R.two[0] ? 1 : 0;
    checks.stay = acc >= R.three[1] && ratio < R.ink ? 2 : acc >= R.two[1] && ratio < R.ink + .3 ? 1 : 0;
    checks.lines = countOk ? 2 : 0;
    checks.start = ord === 1 ? 2 : 0;
    checks.way = way === 1 ? 2 : 0;
    const three = pass(R.three) && ratio < R.ink && countOk && (!R.order || (ord === 1 && way === 1));
    const n = three ? 3 : pass(R.two) && ratio < R.ink + .3 ? 2 : pass(R.one) && ratio < R.ink * 2 ? 1 : 0;
    return { n, cov, acc, ord, way, countOk, ratio, lines: U.length, missed, outside: o.align ? [] : outside, checks: list(R, checks, n0, U.length) };
  }

  /* the checklist for this rating level: [{k, v}] where v is 2 (done), 1 (almost: good enough for 2 stars),
     0 (not yet) or null (not checked yet) */
  function list(R, c, want, got) {
    return CHECKS.filter(k => R.order || (k !== 'start' && k !== 'way')).map(k => ({ k, v: k in c ? c[k] : null, want, got }));
  }
  const rules = rating => list(RATING[rating] || RATING.normal, {}, 0, 0);

  (typeof window !== 'undefined' ? window : globalThis).RATE = { RATING, SLACK, grade, rules };
})();

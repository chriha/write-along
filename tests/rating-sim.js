/* Checks the star rating (js/rating.js) with simulated children: every letter and number, written with a pencil,
   a finger or a mouse, at every size the app shows letters, from neat to messy, and with typical mistakes.

     node tests/rating-sim.js           all places and devices (about 2 minutes)
     node tests/rating-sim.js --quick   five typical ones

   It fails (exit code 1) when a rating level gives the wrong stars for a kind of writing, when stars depend on the
   device or the size more than they should, or when the checklist beside the board disagrees with the stars. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const L = require('./sim-lib.js');
const ctx = {}; ctx.window = ctx;
vm.runInNewContext(fs.readFileSync(path.join(L.ROOT, 'js/rating.js'), 'utf8'), ctx);
const RATE = ctx.RATE, RATINGS = ['gentle', 'normal', 'strict'];
const quick = process.argv.includes('--quick');
const cols = quick
  ? [['ipad board normal', 'pen'], ['ipad board big', 'touch'], ['book normal', 'touch'], ['book normal', 'pen'], ['book giant', 'mouse']]
  : Object.keys(L.PLACES).flatMap(p => Object.keys(L.DEVICES).map(d => [p, d]));
let fails = 0;
const fail = m => { fails++; console.log('  FAIL ' + m); };
const grade = (c, skill, place, dv, seed, kind, rating) => {
  const px = L.PLACES[place], us = L.attempt(c, skill, dv, px, seed, kind);
  return RATE.grade(us, L.moved(L.geo(c), 0, 0), { rating, px });
};

/* ---------- 1. how neat writing has to be: average stars [low, high] per level (gentle, normal, strict) ---------- */
const WANT = {
  neat:  [[2.95, 3], [2.95, 3], [2.9, 3]],
  good:  [[2.95, 3], [2.9, 3],  [2.75, 3]],
  okay:  [[2.9, 3],  [2.6, 2.95], [2, 2.6]],
  rough: [[2.6, 3],  [1.8, 2.5], [1, 1.8]],
  messy: [[1.8, 2.8], [1, 1.8],  [0.2, 1.1]],
};
/* how far one device and size may differ from the average: little for writing that should get 3 stars. Rough and
   messy writing may differ more: the margin that keeps a neat finger fair on the smallest letters (a challenge page
   at Normal size) also forgives a messy finger there a little */
const SPREAD_TOP = .2, SPREAD = 1;
console.log('Neatness, per rating level (average stars over all characters; then each place/device):');
for (const skill in WANT) RATINGS.forEach((rating, ri) => {
  const means = cols.map(([pl, dv]) => {
    let s = 0;
    L.CHARS.forEach((c, ci) => { const r = grade(c, skill, pl, dv, ci * 1000 + 11, 'ok', rating); s += r.n;
      /* the checklist and the stars must agree: 3 stars exactly when every rule is done */
      const all = r.checks.every(x => x.v === 2);
      if (all !== (r.n === 3)) fail(`${c} ${skill} ${rating}: ${r.n} stars but checklist ${JSON.stringify(r.checks.map(x => x.k + x.v))}`);
    });
    return s / L.CHARS.length;
  });
  const avg = means.reduce((a, b) => a + b) / means.length, sp = Math.max(...means) - Math.min(...means), [lo, hi] = WANT[skill][ri];
  console.log(`  ${skill.padEnd(6)} ${rating.padEnd(7)} ${avg.toFixed(2)}  (want ${lo}–${hi}, device/size spread ${sp.toFixed(2)})`);
  if (avg < lo || avg > hi) fail(`${skill} on ${rating}: ${avg.toFixed(2)} stars, want ${lo}–${hi}`);
  const lim = lo >= 2.75 ? SPREAD_TOP : SPREAD;
  if (sp > lim) fail(`${skill} on ${rating}: stars differ by ${sp.toFixed(2)} between ${cols[means.indexOf(Math.min(...means))].join('/')} and ${cols[means.indexOf(Math.max(...means))].join('/')} (limit ${lim})`);
});

/* ---------- 2. mistakes: what each level does with them ---------- */
const multi = L.CHARS.filter(c => L.geo(c).strokes.length > 1);
const directed = L.CHARS.filter(c => L.geo(c).strokes.some(s => s.len >= 8));
const MISTAKES = [
  /* [kind, characters, rule: (stars per rating) => problem or ''] */
  ['order', multi, (n, rating) => rating !== 'gentle' && n.max > 2 ? 'lines in the wrong order got 3 stars' : rating === 'gentle' && n.avg < 2.9 ? 'gentle should not mind the order' : ''],
  ['backwards', directed, (n, rating) => rating !== 'gentle' && n.max > 2 ? 'a line drawn the wrong way got 3 stars' : rating === 'gentle' && n.avg < 2.9 ? 'gentle should not mind the way lines go' : ''],
  ['extra', L.CHARS, n => n.max > 2 ? 'an extra line got 3 stars' : ''],
  ['missing', multi, n => n.max > 2 ? 'a missing line got 3 stars' : ''],
  ['split', L.CHARS, n => n.avg < 2.75 ? 'a pen lifting for a moment mid-line cost stars' : ''],
  ['scribble', L.CHARS, n => n.max > 1 || n.avg > .15 ? 'scribbling over the letter got stars' : ''],
  ['wrong', L.CHARS, (n, rating) => n.avg > (rating === 'gentle' ? 1.2 : .7) ? 'writing another character got stars' : ''],
];
console.log('\nMistakes (neat writing otherwise):');
for (const [kind, chars, rule] of MISTAKES) for (const rating of RATINGS) {
  const all = [];
  for (const [pl, dv] of cols.slice(0, quick ? 5 : 6)) chars.forEach((c, ci) => all.push(grade(c, 'neat', pl, dv, ci * 977 + 5, kind, rating).n));
  const n = { avg: all.reduce((a, b) => a + b, 0) / all.length, max: Math.max(...all) }, p = rule(n, rating);
  console.log(`  ${kind.padEnd(9)} ${rating.padEnd(7)} average ${n.avg.toFixed(2)}, best ${n.max}${p ? '  <- ' + p : ''}`);
  if (p) fail(`${kind} on ${rating}: ${p}`);
}

/* ---------- 3. the checklist names the right rules for each level ---------- */
const keys = r => RATE.rules(r).map(x => x.k).join(' ');
if (keys('gentle') !== 'cover stay lines') fail('gentle checklist: ' + keys('gentle'));
if (keys('normal') !== 'cover stay lines start way' || keys('strict') !== keys('normal')) fail('normal/strict checklist: ' + keys('normal'));

console.log(fails ? `\n${fails} problem(s)` : '\nAll good');
process.exit(fails ? 1 : 0);

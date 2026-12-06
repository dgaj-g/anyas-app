/* G1 for Irish. Run: node tools/gates/g1-ga.js   (--max N seeds per lesson, default 300; --quick for a short run)
   The judge is separate from the content: it reads Anya's Irish booklet afresh (SOURCE.txt, typed from her photos, and SHOW.txt,
   how a meaning is shown), builds its OWN tables, and checks js/ga.js against them. It never trusts js/ga.js or the build scripts.
   1 COVERAGE  every line of the booklet is on a See it card (parts of a sentence are covered by the whole sentence)
   2 PAIRS     every Irish line on a card, option, activity or why line is a line of the booklet (fadas exact), with its own meaning;
               numbers 1 to 100 and every time are worked out by the gate from the booklet's own words
   3 SHAPE     one right answer; wrong answers really wrong, never a same-meaning twin, never a real Irish line offered as a misspelling
   4 LENGTH    card question 14 words, answer + memory line 25 (one screen), job, clue and help 14, an option 11
   5 DRAWS + LEAKS  thousands of quizzes and Try its: the right size, never already solved, no question gives away another
   6 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };
const QUICK = !!opt('quick'), MAXS = +(opt('max') || (QUICK ? 40 : 300));
const BUILD = process.env.GA_BUILD || path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App', '_build', 'irish');
const SRC = path.join(BUILD, 'SOURCE.txt'), SHW = path.join(BUILD, 'SHOW.txt');
const stop = m => { console.error('G1-GA CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(SRC)) stop('the typed booklet was not found at ' + SRC + '. Set GA_BUILD to the folder with SOURCE.txt.');
if (!fs.existsSync(SHW)) stop('SHOW.txt was not found at ' + SHW + '.');
const nfc = s => String(s).normalize('NFC');
let GA0 = null; try { GA0 = require(path.join(__dirname, '..', '..', 'js', 'ga.js')); } catch (e) { GA0 = null; }

/* ================= the gate's own tables ================= */
const SEC = {}, SLIP = [], ATS = []; let cur = null;
fs.readFileSync(SRC, 'utf8').split('\n').map(nfc).forEach(raw => {
  const line = raw.replace(/\s+$/, ''); if (!line.trim() || line.startsWith('#')) return;
  if (line.startsWith('==')) { cur = line.slice(3).split(/\s+/)[0]; SEC[cur] = []; return; }
  if (line.startsWith('@')) { ATS.push(line.slice(1).trim()); return; }
  if (line.startsWith('!')) { const [a, b] = line.slice(1).split('|').map(s => s.trim()); SLIP.push([a, b]); return; }
  const k = line.indexOf('|'); if (k < 0) stop('a line with no "|": ' + line);
  SEC[cur].push([line.slice(0, k).trim(), line.slice(k + 1).trim()]);
});
['ROOM', 'CLASS1', 'ORDERS1', 'ORDERS2', 'PHRASES2', 'PHRASES3', 'GREET', 'NUM', 'TIME'].forEach(s => { if (!SEC[s] || !SEC[s].length) stop('SOURCE.txt has no ' + s + ' section.'); });
const slip = s => SLIP.reduce((t, [p, q]) => t.replace(new RegExp('(?<![\\p{L}])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'gu'), q), s);
const SHOW = {}, BUILT = {};
fs.readFileSync(SHW, 'utf8').split('\n').map(nfc).forEach(raw => { const l = raw.trim(); if (!l || l.startsWith('#')) return; const [a, b] = l.split('=>').map(s => s.trim()); if (a.startsWith('+')) BUILT[a.slice(1)] = b; else SHOW[a] = b; });

const key = s => nfc(s).replace(/\.$/, '').trim();                 // a line as the app shows it: no closing full stop
const low = e => /^I\b|^I’/.test(e) ? e : e.charAt(0).toLowerCase() + e.slice(1);
const cap = e => e.charAt(0).toUpperCase() + e.slice(1);
const enShow = e => low(e.replace(/\.$/, '').trim());
const FORM = {};                                                     // shown Irish -> shown meaning
const PART = new Set();                                             // lines that are only part of a sentence
const ROWS = [];                                                     // every booklet line that must be on a card: [shown Irish, section]
const addForm = (ga, en, sec, row = true) => { const k = key(ga); const e = SHOW[ga] || SHOW[k + '.'] || SHOW[k] || en;
  if (!SHOW[ga] && !SHOW[k] && !SHOW[k + '.'] && /\/|\(sing|\(pl/.test(en)) fault0('PAIRS', `"${ga}": the booklet's English "${en}" needs a SHOW.txt line`);
  if (!(k in FORM)) FORM[k] = SHOW[ga] || SHOW[k] || SHOW[k + '.'] ? e : enShow(e); if (row) ROWS.push([k, sec]); };
const F0 = []; function fault0(kind, msg) { F0.push({ kind, msg }); }
/* the last k words of the left side swapped for the right side: "An dtuigeann tú / sibh?" -> "An dtuigeann tú?", "An dtuigeann sibh?" */
const splitSlash = a => { const [L, R] = a.split(' / ').map(s => s.trim()); const tail = (R.match(/[?.!]$/) || [''])[0];
  const lw = L.split(' '), rw = R.split(' '); return [L + (L.endsWith(tail) ? '' : tail), lw.slice(0, Math.max(0, lw.length - rw.length)).concat(rw).join(' ')]; };
const isPart = a => /\.\.$|…$|^…|^\.\.\.\./.test(a) || /^…|^\.+\s/.test(a);
const PH2 = SEC.PHRASES2.map(([a, b]) => [slip(a), b]), PH3 = SEC.PHRASES3.map(([a, b]) => [slip(a), b]), GR = SEC.GREET.map(([a, b]) => [slip(a), b]);
SEC.ROOM.forEach(([a, b]) => addForm(slip(a), b, 'ROOM'));
SEC.CLASS1.forEach(([a, b]) => addForm(slip(a), b, 'CLASS1'));
const PLURAL = {};
['ORDERS1', 'ORDERS2'].forEach(s => SEC[s].forEach(([a, b]) => { const [sg, pl] = a.split(' / ').map(x => slip(x.trim())); const [es, ep] = b.includes(' / ') ? splitSlash(b) : [b, b];
  PLURAL[key(sg)] = key(pl); addForm(sg, es, s); addForm(pl, ep, s); }));
/* sentence parts: the booklet prints a start once, then endings */
const PERM = PH2.slice(0, 9), LATE = PH3.slice(3, 10), FORGOT = PH3.slice(10, 13);
if (!/^An bhfuil cead agam/.test(PERM[0][0]) || !/^Tá mé mall mar/.test(LATE[0][0]) || !/^Rinne mé dearmad/.test(FORGOT[0][0])) stop('the sentence starts are not where they were in SOURCE.txt. Read it again.');
[PERM, LATE, FORGOT].forEach(g => g.forEach(([a]) => PART.add(a)));
PH2.slice(9).forEach(([a, b]) => { if (a.includes(' / ')) splitSlash(a).forEach(x => addForm(x, b, 'PHRASES2')); else addForm(a, b, 'PHRASES2'); });
PH3.filter(r => LATE.indexOf(r) < 0 && FORGOT.indexOf(r) < 0).forEach(([a, b]) => { if (a.includes(' / ')) splitSlash(a).forEach(x => addForm(x, b, 'PHRASES3')); else addForm(a, b, 'PHRASES3'); });
GR.forEach(([a, b]) => { if (isPart(a)) { PART.add(a); return; } const k = key(a); if (Object.keys(FORM).some(f => f.toLowerCase() === k.toLowerCase()) && !(k in FORM)) return; addForm(a, b, 'GREET'); });
/* the sentences the app builds: each must be a start plus an ending, word for word, in the booklet's order */
const start = a => a.replace(/\s*(\.\.|…)\s*$/, '').trim();
const expectBuilt = {};
{ const s = start(PERM[0][0]); PERM.slice(1).forEach(([a, b]) => { expectBuilt[`${s} ${a}`] = `have I permission ${b}`; }); }   // endings typed as printed; the "!" line gives bhanaltra
{ const s = start(LATE[0][0]); LATE.slice(1).forEach(([a, b]) => { const e = b.replace(/\.$/, ''); expectBuilt[`${s} ${a}.`] = `I am late because ${e.startsWith('I ') ? e : e.charAt(0).toLowerCase() + e.slice(1)}.`; }); }
{ const s = start(FORGOT[0][0]); FORGOT.slice(1).forEach(([a, b]) => { if (!a.startsWith(s + ' ')) stop(`"${a}" does not start "${s}"`); expectBuilt[`${a}.`] = b + '.'; }); }   // printed whole
{ const im = GR.find(([a]) => /^Is mise/.test(a)), nm = GR.find(([a]) => /an t-ainm atá orm/.test(a));
  expectBuilt[`${start(im[0])} Anya.`] = im[1].replace(/\s*…$/, '') + ' Anya.';
  expectBuilt[`Anya ${nm[0].replace(/^[.…\s]+/, '')}`] = low(nm[1].replace(/[\s.…]+$/, '')) + ' Anya.'; }
Object.keys(BUILT).forEach(ga => { if (!(ga in expectBuilt)) fault0('PAIRS', `SHOW.txt builds "${ga}", which is not a start plus an ending of the booklet`);
  else if (expectBuilt[ga] !== BUILT[ga]) fault0('PAIRS', `"${ga}" is shown as "${BUILT[ga]}", the booklet's parts say "${expectBuilt[ga]}"`); FORM[key(ga)] = BUILT[ga]; });
Object.keys(expectBuilt).forEach(ga => { if (!(ga in BUILT)) fault0('COVERAGE', `the booklet's sentence "${ga}" is not built`); ROWS.push([key(ga), 'BUILT']); });
/* the booklet's headings with no English beside them: only through SHOW.txt */
ATS.forEach(a => { if (SHOW[a]) FORM[key(a)] = SHOW[a]; });
if (!('Cén t-am é?' in FORM)) fault0('COVERAGE', '"Cén t-am é?" has no meaning in SHOW.txt');
else ROWS.push(['Cén t-am é?', 'TIME']);
/* numbers */
const NUMB = {}; SEC.NUM.forEach(([a, b]) => { NUMB[+a] = slip(b); });
const num = n => NUMB[n] && (n <= 20 || n % 10 === 0) ? NUMB[n] : NUMB[n - n % 10] + ' ' + NUMB[n % 10];
[21, 22, 31, 32, 41].forEach(n => { if (NUMB[n] && NUMB[n] !== NUMB[n - n % 10] + ' ' + NUMB[n % 10]) stop(`the number rule does not give the booklet's ${n}`); });
const NUMOF = {}; for (let n = 1; n <= 100; n++) NUMOF[num(n)] = n;
Object.keys(NUMB).forEach(n => ROWS.push([NUMB[n], 'NUM']));
/* times */
const HOURW = {}; SEC.TIME.forEach(([a, b]) => { const m = /^Tá sé (.+) a chlog$/.exec(slip(a)); if (m && /^\d+$/.test(b)) HOURW[+b] = m[1]; });
for (let h = 1; h <= 12; h++) if (HOURW[h] !== NUMB[h]) stop(`the clock hour ${h} is not the booklet's number word`);
const TW = {}; SEC.TIME.forEach(([a, b]) => { if (!/^Tá sé/.test(a)) TW[b] = a; });
['past', 'to', 'quarter', 'half', 'a.m.', 'p.m.'].forEach(w => { if (!TW[w]) stop('the clock page has no word for ' + w); });
const TIME = {};                                                     // Irish time -> [English, kind, hour]
for (let h = 1; h <= 12; h++) { const H = HOURW[h];
  TIME[`Tá sé ${H} a chlog`] = [`${h} o’clock`, 'oclock', h];
  TIME[`Tá sé ${TW.quarter} ${TW.past} ${H}`] = [`quarter past ${h}`, 'past', h];
  TIME[`Tá sé ${TW.half} ${TW.past} ${H}`] = [`half past ${h}`, 'half', h];
  TIME[`Tá sé ${TW.quarter} ${TW.to} ${H}`] = [`quarter to ${h}`, 'to', h];
  TIME[`Tá sé ${H} a chlog ${TW['a.m.']}`] = [`${h} a.m.`, 'am', h];
  TIME[`Tá sé ${H} a chlog ${TW['p.m.']}`] = [`${h} p.m.`, 'pm', h]; }
const TIMEOF = {}; Object.keys(TIME).forEach(t => { TIMEOF[TIME[t][0].toLowerCase()] = t; });
for (let h = 1; h <= 12; h++) ROWS.push([`Tá sé ${HOURW[h]} a chlog`, 'TIME']);
Object.keys(TW).forEach(w => { FORM[TW[w]] = SHOW[TW[w]] || w; ROWS.push([TW[w], 'TIME']); });
FORM['a chlog'] = 'o’clock';                                         // in every o'clock line of the clock page
Object.keys(SHOW).forEach(a => { if (!(key(a) in FORM)) fault0('PAIRS', `SHOW.txt line "${a}" is not a line of the booklet`); });
const okTime = (t, asked) => { const x = TIME[t]; if (!x) return false; if (x[1] === 'am') return asked ? x[2] >= 6 && x[2] <= 11 : x[2] <= 11; if (x[1] === 'pm') return asked ? x[2] >= 1 && x[2] <= 6 : x[2] <= 11; return true; };

/* same-meaning groups: two of these are never a right and a wrong answer together (the judge's own table) */
const base = e => e.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').replace(/[.!?]+$/, '').trim(), par = e => ((e.match(/\(([^)]*)\)\s*$/) || [])[1] || '');
const GROUP = {}; [['GOOD', ['i am well', 'i am excellent', 'i am great', 'i am great altogether', 'i am very well', 'i am on the pig’s back']],
  ['FINE', ['i am fine', 'i am grand']], ['OK', ['i am alright']], ['BAD', ['i am bad', 'i am terrible']], ['TIRED', ['i am tired']]].forEach(([g, xs]) => xs.forEach(x => { GROUP[x] = g; }));
const wordPre = (a, b) => b.startsWith(a) && /^,|^ for now$/.test(b.slice(a.length));   // goodbye / goodbye for now, excuse me / excuse me, Miss
function twins(e1, e2) {
  const b1 = base(e1), b2 = base(e2), p1 = par(e1), p2 = par(e2), g1 = GROUP[b1], g2 = GROUP[b2];
  if (g1 && g2 && (g1 === g2 || (g1 === 'FINE' && (g2 === 'GOOD' || g2 === 'OK')) || (g2 === 'FINE' && (g1 === 'GOOD' || g1 === 'OK')))) return true;
  if (b1 === b2) return !((p1 && p2 && p1 !== p2) || (!p1 && p2 === 'to the class') || (!p2 && p1 === 'to the class'));
  return wordPre(b1, b2) || wordPre(b2, b1);
}
const ALLGA = () => Object.keys(FORM).concat(Object.keys(NUMOF), Object.keys(TIME));
const nrm = s => nfc(s).toLowerCase().replace(/'/g, '’').replace(/[.?!,…]/g, ' ').replace(/\s+/g, ' ').trim();
const REAL = new Set(ALLGA().map(nrm));
const enOf = ga => FORM[key(ga)] != null ? FORM[key(ga)] : NUMOF[ga] != null ? String(NUMOF[ga]) : TIME[ga] ? TIME[ga][0] : null;
const words = s => String(s || '').split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B1 = '(?<![\\p{L}’\'-])', B2 = '(?![\\p{L}’\'-])';
const gaRe = g => new RegExp(B1 + esc(key(g).replace(/[?!]$/, '')) + B2, 'iu');
const enRe = e => /^\d+$/.test(e) ? new RegExp('(?<!\\d)' + e + '(?!\\d)') : new RegExp(B1 + esc(e.replace(/[.?!]$/, '')) + B2, 'iu');
if (process.env.GA_DUMP) { console.log(JSON.stringify({ FORM, ROWS, n: ROWS.length }, null, 1)); process.exit(0); }

/* ================= the checks ================= */
const dot = x => /\.$/.test(x) ? x : x + '.';   /* a line that already ends with a dot (8 a.m.) takes no second full stop */
function check(GA, o = {}) {
  const F = F0.slice(), fault = (kind, msg) => F.push({ kind, msg });
  const lessons = []; GA.TOPICS.forEach(T => T.lessons.forEach(L => lessons.push([T, L])));
  const cards = []; lessons.forEach(([T, L]) => (L.cards || []).forEach(c => cards.push([T, L, c])));
  const len = (s, n, what, where) => { if (words(s) > n) fault('LENGTH', `${where}: ${what} has ${words(s)} words (limit ${n}): "${s}"`); };

  /* ---------- COVERAGE ---------- */
  const shown = new Set(cards.filter(([, , c]) => c.kind !== 'spell').map(([, , c]) => key(c.ga)));
  ROWS.forEach(([ga, sec]) => { if (!shown.has(key(ga))) fault('COVERAGE', `${sec}: "${ga}" is not on any See it card`); });

  /* ---------- PAIRS: every card ---------- */
  const dbl = (x, where) => { if (typeof x === 'string') { if (/[?!][”’\"]? ?\.|(?<![.…])\.[”’\"]? ?\.(?!\.)/.test(x)) fault('SHAPE', `${where}: a doubled full stop: "${x}"`); }
    else if (x && typeof x === 'object') Object.values(x).forEach(v => dbl(v, where)); };
  cards.forEach(([T, L, c]) => {
    const where = `${T.id}/${L.id} card "${c.ga}"`; dbl(c, where);
    len(c.q, 14, 'the question', where); len((c.a || '') + ' ' + (c.hook || ''), 25, 'the answer and memory line', where);
    if (c.kind === 'word') {
      const e = FORM[key(c.ga)];
      if (e == null) { fault('PAIRS', `${where}: not a line of the booklet`); return; }
      if (c.en !== e) fault('PAIRS', `${where}: means "${c.en}", the booklet says "${e}"`);
      if (c.q !== `What does “${c.ga}” mean?`) fault('PAIRS', `${where}: question "${c.q}"`);
      const ce = cap(e); if (c.a !== `“${c.ga}” means: ${ce}${/[?.!…]$/.test(ce) ? '' : '.'}`) fault('PAIRS', `${where}: answer "${c.a}" does not say "${ce}"`);
    } else if (c.kind === 'num') {
      const n = NUMOF[c.ga]; if (n == null) { fault('PAIRS', `${where}: not a number of the booklet`); return; }
      if (c.en !== String(n) || c.a !== `“${c.ga}” is ${n}.` || (c.pic && c.pic !== String(n))) fault('PAIRS', `${where}: says ${c.en} / "${c.a}", it is ${n}`);
    } else if (c.kind === 'time') {
      const t = TIME[c.ga]; if (!t) { fault('PAIRS', `${where}: not a time of the clock page`); return; }
      if (!okTime(c.ga, true)) fault('PAIRS', `${where}: a.m. is 6 to 11 and p.m. is 1 to 6 in this app`);
      if (c.en !== t[0] || c.a !== `“${c.ga}” means: It is ${dot(t[0])}`) fault('PAIRS', `${where}: says "${c.en}" / "${c.a}", it is ${t[0]}`);
    } else if (c.kind === 'spell') {
      const e = enOf(c.ga); if (e == null) { fault('PAIRS', `${where}: not a line of the booklet`); return; }
      if (c.en.replace(/\.$/, '') !== e.replace(/\.$/, '')) fault('PAIRS', `${where}: spells "${c.en}", the line means "${e}"`);
      if (c.a !== `It is spelt “${c.ga}”${/[?!.]$/.test(c.ga) ? '' : '.'}`) fault('PAIRS', `${where}: answer "${c.a}"`);
      (c.wrong || []).forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of the booklet`); if (nrm(w) === nrm(c.ga)) fault('SHAPE', `${where}: the misspelling "${w}" is the right spelling`); });
      if ((c.wrong || []).length < 3) fault('SHAPE', `${where}: fewer than 3 misspellings`);
    } else fault('PAIRS', `${where}: unknown card kind ${c.kind}`);
  });

  /* ---------- a quiz question, worked out by the gate ---------- */
  function qcheck(q, where) {
    len(q.prompt, 14, 'the question', where); q.options.forEach(x => len(x, 11, 'an option', where));
    if (new Set(q.options.map(x => x.toLowerCase())).size !== q.options.length || q.options.length !== 4) fault('SHAPE', `${where}: needs 4 different options: ${q.options.join(' / ')}`);
    const right = q.options[q.answer], wrong = q.options.filter((x, i) => i !== q.answer); let m, truth, why, keys = [];
    const wrongGa = (test) => wrong.forEach(w => { const e = enOf(w); if (e == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a line of the booklet`); else test(w, e); });
    if ((m = /^What does “(.+)” mean\?$/.exec(q.prompt))) {
      const e = FORM[key(m[1])]; if (e == null) { fault('PAIRS', `${where}: "${m[1]}" is not a line of the booklet`); return []; }
      truth = cap(e); keys = [[m[1], e]]; const ce = cap(e); why = `“${m[1]}” means: ${ce}${/[?.!…]$/.test(ce) ? '' : '.'}`;
      wrong.forEach(w => { const of = Object.keys(FORM).filter(g => cap(FORM[g]) === w); if (!of.length) fault('PAIRS', `${where}: wrong answer "${w}" is not the meaning of a line of the booklet`);
        if (twins(w, e)) fault('SHAPE', `${where}: wrong answer "${w}" means the same as "${e}"`); });
    } else if ((m = /^Which one means ‘(.+)’\?$/.exec(q.prompt))) {
      if (/(?<![ap]\.m)\.$/.test(m[1])) fault('SHAPE', `${where}: a full stop before the question mark: "${q.prompt}"`);
      truth = (enOf(right) || '').replace(/(?<![ap]\.m)\.$/, '') === m[1] ? right : null; keys = [[right, m[1]]];
      if (!truth) fault('SHAPE', `${where}: the marked "${right}" does not mean "${m[1]}"`);
      why = `“${right}” means: ${cap(m[1])}${/[?.!…]$/.test(m[1]) ? '' : '.'}`; truth = right;
      wrongGa((w, e) => { if (twins(e, m[1])) fault('SHAPE', `${where}: wrong answer "${w}" (${e}) means the same as "${m[1]}"`); });
    } else if ((m = /^What number is “(.+)”\?$/.exec(q.prompt))) {
      const n = NUMOF[m[1]]; if (n == null) { fault('PAIRS', `${where}: "${m[1]}" is not a number word`); return []; }
      truth = String(n); why = `“${m[1]}” is ${n}.`; keys = [[m[1], String(n)]];
      wrong.forEach(w => { if (!/^\d+$/.test(w) || +w < 1 || +w > 100) fault('SHAPE', `${where}: wrong answer "${w}" is not a number 1 to 100`); });
    } else if ((m = /^Which one is (\d+)\?$/.exec(q.prompt))) {
      truth = num(+m[1]); why = `“${truth}” is ${m[1]}.`; keys = [[truth, m[1]]];
      wrong.forEach(w => { if (NUMOF[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a number word of the booklet`); });
    } else if ((m = /^What time is “(.+)”\?$/.exec(q.prompt))) {
      const t = TIME[m[1]]; if (!t) { fault('PAIRS', `${where}: "${m[1]}" is not a time of the clock page`); return []; }
      if (!okTime(m[1], true)) fault('PAIRS', `${where}: "${m[1]}": a.m. is 6 to 11 and p.m. is 1 to 6`);
      truth = cap(t[0]); why = `“${m[1]}” means: It is ${dot(t[0])}`; keys = [[m[1], t[0]]];
      wrong.forEach(w => { const g = TIMEOF[w.toLowerCase()]; if (!g || !okTime(g, false)) fault('SHAPE', `${where}: wrong answer "${w}" is not a time of the clock page`); });
    } else if ((m = /^Which one is (.+)\?$/.exec(q.prompt)) && TIMEOF[m[1].toLowerCase()]) {
      truth = TIMEOF[m[1].toLowerCase()]; if (!okTime(truth, true)) fault('PAIRS', `${where}: "${m[1]}": a.m. is 6 to 11 and p.m. is 1 to 6`);
      why = `“${truth}” means: It is ${dot(m[1])}`; keys = [[truth, m[1]]];
      wrong.forEach(w => { if (!TIME[w] || !okTime(w, false)) fault('PAIRS', `${where}: wrong answer "${w}" is not a time of the clock page`); });
    } else if ((m = /^What is “(.+)” ([+−]) “(.+)”\?$/.exec(q.prompt))) {
      const a = NUMOF[m[1]], b = NUMOF[m[3]]; if (a == null || b == null) { fault('PAIRS', `${where}: a number in "${q.prompt}" is not a number word`); return []; }
      const r = m[2] === '+' ? a + b : a - b; if (r < 1 || r > 100) fault('SHAPE', `${where}: the answer ${r} is not 1 to 100`);
      truth = num(r); why = `${a} ${m[2]} ${b} = ${r}, so it is “${truth}”.`; keys = [[m[1], String(a)], [m[3], String(b)], [truth, String(r)]];
      wrong.forEach(w => { if (NUMOF[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a number word`); });
    } else if ((m = /^Which is the right spelling of (?:‘(.+)’|(\d+))\?$/.exec(q.prompt))) {
      const e = m[1] || m[2]; truth = m[2] ? num(+m[2]) : Object.keys(FORM).find(g => FORM[g].replace(/\.$/, '') === e && g === right) || null;
      if (!truth) { fault('SHAPE', `${where}: the marked "${right}" is not the Irish for "${e}"`); truth = right; }
      why = `It is spelt “${truth}”${/[?!.]$/.test(truth) ? '' : '.'}`; keys = [[truth, e]];
      wrong.forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of the booklet`); });
    } else { fault('SHAPE', `${where}: a question the gate does not know: "${q.prompt}"`); return []; }
    if (right !== truth) fault('SHAPE', `${where}: marks "${right}", the answer is "${truth}"`);
    wrong.forEach(w => { if (w === truth) fault('SHAPE', `${where}: a wrong answer is right`); });
    if (q.why !== why) fault('PAIRS', `${where}: the why line "${q.why}" should be "${why}"`);
    return keys;
  }

  /* ---------- a Try it, worked out by the gate ---------- */
  const QA = { 'Dia duit': 'Dia is Muire duit', 'Cé thusa?': 'Is mise Anya', 'Cad é an t-ainm atá ort?': 'Anya an t-ainm atá orm', 'Cad é mar atá tú?': 'Tá mé go maith' };
  const CHAT = ['hello (to one person)', 'hello back (to one person)', 'how are you?', 'I am well'];
  const permS = start(PERM[0][0]) + ' ', lateS = start(LATE[0][0]) + ' ';
  function tcheck(act, where, L) {
    len(act.job, 14, 'the job', where); len(act.clue, 14, 'the clue', where);
    (GA.HELP[act.kind] || []).forEach(h => len(h, 14, 'the help', where));
    if (act.kind === 'order') {
      const xs = act.items.map(x => x.text); if (xs.length < 4) fault('DRAWS', `${where}: only ${xs.length} to order`);
      const rank = t => NUMOF[t] != null ? NUMOF[t] : TIME[t] ? TIME[t][2] : CHAT.indexOf(enOf(t));
      const want = act.items.slice().sort((a, b) => a.k - b.k).map(x => rank(x.text));
      if (want.some(v => v == null || v < 0)) fault('PAIRS', `${where}: "${act.items.map(x => x.text).join(' / ')}" cannot be put in order`);
      for (let i = 1; i < want.length; i++) if (!(want[i] > want[i - 1])) fault('PAIRS', `${where}: the right order is not smallest first: ${want.join(', ')}`);
      if (act.items.every((x, i) => x.k === i)) fault('DRAWS', `${where}: already in order`);
    } else if (act.kind === 'match') {
      if (act.left.length < 3) fault('DRAWS', `${where}: only ${act.left.length} pairs`);
      const R = {}; act.right.forEach(x => { R[x.k] = x.text; });
      if (act.right.every((x, i) => x.k === act.left[i].k)) fault('DRAWS', `${where}: already matched`);
      const rights = act.left.map(l => R[l.k]);
      act.left.forEach(l => { const a = l.text, b = R[l.k];
        if (/^\p{Extended_Pictographic}/u.test(a)) { if (enOf(b) == null) fault('PAIRS', `${where}: "${b}" is not a line of the booklet`); return; }
        if (enOf(a) != null && (enOf(a) === b || String(NUMOF[a]) === b)) return;
        if (PLURAL[key(a)] === b) return;
        if (QA[a] === b) return;
        if (TIME[a] && TIME[a][0] === b) return;
        if (L.id === 'f1' && BUILT[permS + a] === 'have I permission ' + b) return;
        if (L.id === 'f2' && BUILT[lateS + a + '.'] === 'I am late because ' + b) return;
        fault('PAIRS', `${where}: "${a}" is matched to "${b}", which the booklet does not give`); });
      rights.forEach((x, i) => rights.forEach((y, j) => { if (i < j && x.toLowerCase() === y.toLowerCase()) fault('SHAPE', `${where}: two partners read "${x}"`);
        if (i < j && x !== y && /[a-z]/i.test(x) && /[a-z]/i.test(y) && !/^\d/.test(x) && enOf(act.left[i].text) === x && twins(x, y)) fault('SHAPE', `${where}: "${x}" and "${y}" mean the same, so the match has two answers`); }));
    } else if (act.kind === 'sort') {
      if (act.items.length < 4) fault('DRAWS', `${where}: only ${act.items.length} to sort`);
      act.items.forEach(it => { const bin = act.bins[it.right], e = enOf(it.text), g = e && GROUP[base(e)]; let ok;
        if (/^One person$|^The whole class$/.test(bin)) ok = bin === 'One person' ? key(it.text) in PLURAL : Object.values(PLURAL).indexOf(key(it.text)) >= 0;
        else if (/^Hello$|^Goodbye$/.test(bin)) ok = e && base(e).startsWith(bin.toLowerCase());
        else if (/^Alright$|^Bad$|^Tired$/.test(bin)) ok = { Alright: ['OK', 'FINE'], Bad: ['BAD'], Tired: ['TIRED'] }[bin].indexOf(g) >= 0;
        else if (/^Good$|^Not good$/.test(bin)) ok = bin === 'Good' ? ['GOOD', 'FINE'].indexOf(g) >= 0 : ['BAD', 'TIRED'].indexOf(g) >= 0;
        if (!ok) fault('PAIRS', `${where}: "${it.text}" is put in "${bin}"`); len(it.text, 14, 'a card', where); });
    } else if (act.kind === 'gap') {
      if (act.items.length < 3) fault('DRAWS', `${where}: only ${act.items.length} gaps`);
      act.items.forEach(it => { const right = it.bins[it.right], wrong = it.bins.filter((x, i) => i !== it.right); let m; len(it.text, 14, 'a gap line', where);
        if ((m = /^“(.+)” means ___\.$/.exec(it.text))) { const e = enOf(m[1]); if (e == null) { fault('PAIRS', `${where}: "${m[1]}" is not a line of the booklet`); return; }
          if (right !== e) fault('PAIRS', `${where}: "${m[1]}" means "${e}", not "${right}"`);
          wrong.forEach(w => { if (twins(w, e) || w === e) fault('SHAPE', `${where}: wrong answer "${w}" means the same as "${e}"`); });
          if (TIME[m[1]]) wrong.forEach(w => { if (!TIMEOF[w.toLowerCase()]) fault('SHAPE', `${where}: "${w}" is not a time`); });
        } else if ((m = /^(.+): (.+)$/.exec(it.text)) && m[2].includes('___')) {
          const fill = x => m[2].replace('___', x), en = m[1];
          const okLine = g => [g, g + '.'].some(x => { const e = enOf(x); return e != null && e.replace(/\.$/, '').toLowerCase() === en.toLowerCase(); });
          if (!okLine(fill(right))) fault('PAIRS', `${where}: "${fill(right)}" does not mean "${en}"`);
          wrong.forEach(w => { if (okLine(fill(w))) fault('SHAPE', `${where}: "${fill(w)}" also means "${en}"`); });
        } else if ((m = /^“(.+)” ([+−]) “(.+)” = ___$/.exec(it.text))) {
          const a = NUMOF[m[1]], b = NUMOF[m[3]], r = m[2] === '+' ? a + b : a - b;
          if (right !== num(r)) fault('PAIRS', `${where}: ${a} ${m[2]} ${b} is ${r}, not "${right}"`);
          wrong.forEach(w => { if (NUMOF[w] == null || NUMOF[w] === r) fault('SHAPE', `${where}: wrong answer "${w}"`); });
        } else if ((m = /^(?:‘(.+)’|(\d+)) in Irish is ___\.$/.exec(it.text))) {
          const e = m[1] || m[2], ok = m[2] ? right === num(+m[2]) : (enOf(right) || '').replace(/\.$/, '') === e;
          if (!ok) fault('PAIRS', `${where}: "${right}" is not the Irish for ${e}`);
          wrong.forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of the booklet`); });
        } else fault('SHAPE', `${where}: a gap the gate does not know: "${it.text}"`); });
    } else if (act.kind === 'spell') {
      if (act.items.length < 3) fault('DRAWS', `${where}: only ${act.items.length} to spell`);
      act.items.forEach(it => { let m = /^Spell (?:‘(.+)’|(\d+)) in Irish\.$/.exec(it.text); len(it.text, 14, 'a spelling', where);
        if (!m) { fault('SHAPE', `${where}: a spelling the gate does not know: "${it.text}"`); return; }
        const ok = m[2] ? it.right === num(+m[2]) : (enOf(it.right) || '').replace(/\.$/, '') === m[1];
        if (!ok) fault('PAIRS', `${where}: "${it.right}" is not the Irish for ${m[1] || m[2]}`);
        const ls = [...it.right].filter(ch => /\p{L}/u.test(ch)), shown = [...it.hint].filter(ch => /\p{L}/u.test(ch));
        if (shown.join('') !== ls.slice(0, shown.length).join('') || shown.length > Math.ceil(ls.length / 3) || !shown.length) fault('SHAPE', `${where}: the help "${it.hint}" is not the start of "${it.right}"`);
        if (!GA.mark({ kind: 'spell', items: [it] }, [it.right.toUpperCase() + ' '])[0]) fault('SHAPE', `${where}: typing "${it.right}" in capitals is marked wrong`);
        if (/[áéíóú]/i.test(it.right) && GA.mark({ kind: 'spell', items: [it] }, [it.right.normalize('NFD').replace(/́/g, '')])[0]) fault('SHAPE', `${where}: "${it.right}" with no fadas is marked right`); });
    } else fault('SHAPE', `${where}: unknown activity ${act.kind}`);
  }

  /* ---------- DRAWS + LEAKS ---------- */
  const nd = o.draws || MAXS;
  lessons.forEach(([T, L]) => {
    const nc = (L.cards || []).length, want = L.mix ? 10 : L.gen ? 8 : Math.min(8, nc, L.quiz || 8);
    if (GA.quizN(L) !== want) fault('DRAWS', `${T.id}/${L.id}: quizN is ${GA.quizN(L)}, not ${want}`);
    for (let s = 1; s <= nd; s++) {
      const qs = GA.quizSet(T.id, L, 3000 + s), where = `${T.id}/${L.id} quiz ${s}`;
      if (qs.length !== want) fault('DRAWS', `${where}: ${qs.length} questions, not ${want}`);
      const ks = qs.map((q, k) => qcheck(q, `${where} q${k + 1}`)); qs.forEach((q, k) => dbl(q, `${where} q${k + 1}`));
      if (new Set(qs.map(q => q.prompt)).size !== qs.length) fault('DRAWS', `${where}: a question is asked twice`);
      qs.forEach((qi, a) => { const hay = qi.prompt + ' ' + qi.why; qs.forEach((qj, b) => { if (a === b) return;
        const k = (ks[b] || []).find(([g, e]) => gaRe(g).test(hay) && enRe(e).test(hay)); if (k) fault('LEAKS', `${T.id}/${L.id}: "${qi.prompt}" gives away "${k[0]}" = ${k[1]}, the answer to "${qj.prompt}"`); }); });
      if (!L.mix && s <= Math.max(20, nd / 4)) GA.trySet(L, 500 + s).forEach((act, i) => { tcheck(act, `${T.id}/${L.id} try ${s}.${i + 1}`, L); dbl(act, `${T.id}/${L.id} try ${s}.${i + 1}`); });
    }
  });
  return F;
}

/* ================= run, then the planted controls ================= */
if (!GA0) { console.log('G1-GA FAILED: js/ga.js is missing or does not load.'); process.exit(1); }
const sig = f => f.kind + ' ' + f.msg.replace(/quiz \d+|try \d+\.\d+|q\d+/g, '#');
const base0 = check(GA0), baseSig = new Set(base0.map(sig));
const byKind = {}; base0.forEach(f => { (byKind[f.kind] = byKind[f.kind] || []).push(f); });
['COVERAGE', 'PAIRS', 'SHAPE', 'LENGTH', 'DRAWS', 'LEAKS'].forEach(k => { const xs = byKind[k] || [], u = [...new Set(xs.map(sig))];
  console.log(`${xs.length ? '✗' : '✓'} ${k}${xs.length ? ': ' + xs.length + ' problem(s)' : ''}`); u.slice(0, 14).forEach(x => console.log('    ' + x.slice(k.length + 1))); if (u.length > 14) console.log(`    … and ${u.length - 14} more`); });

const clone = x => JSON.parse(JSON.stringify(x));
const findCard = (D, ga) => { for (const T of D.topics) for (const L of T.lessons) for (const c of (L.cards || [])) if (c.ga === ga && c.kind !== 'spell') return c; return null; };
const findSpell = (D, ga) => { for (const T of D.topics) for (const L of T.lessons) for (const c of (L.cards || [])) if (c.ga === ga && c.kind === 'spell') return c; return null; };
const wrapQuiz = (api, fn) => { const o2 = Object.create(api); o2.quizSet = (t, L, sd) => api.quizSet(t, L, sd).map(q => { fn(q); return q; }); return o2; };
const PLANTS = [
  ['a dropped fada (rialóir → rialoir)', 'PAIRS', D => { const c = findCard(D, 'rialóir'); c.ga = 'rialoir'; c.q = c.q.replace('rialóir', 'rialoir'); c.a = c.a.replace('rialóir', 'rialoir'); }],
  ['swapped meanings (peann ↔ solas)', 'PAIRS', D => { const a = findCard(D, 'peann'), b = findCard(D, 'solas'); [a.en, b.en] = [b.en, a.en]; [a.a, b.a] = [a.a.replace('Pen', 'Light'), b.a.replace('Light', 'Pen')]; }],
  ['déag for dhéag (12)', 'PAIRS', D => { const c = findCard(D, 'a dó dhéag'); c.ga = 'a dó déag'; c.q = c.q.replace('dhéag', 'déag'); c.a = c.a.replace('dhéag', 'déag'); }],
  ['13 ↔ 30 in the number table', 'PAIRS', D => { const n = D.read.num; [n['13'], n['30']] = [n['30'], n['13']]; }],
  ['a wrong time (past made to)', 'PAIRS', D => { D.read.en.past = 'quarter to {n}'; }],
  ['a missing card (doras)', 'COVERAGE', D => { for (const T of D.topics) for (const L of T.lessons) if (L.cards) L.cards = L.cards.filter(c => c.ga !== 'doras'); }],
  ['the booklet slip taught (fuinnegg)', 'PAIRS', D => { const c = findCard(D, 'fuinneog'); c.ga = 'fuinnegg'; c.q = c.q.replace('fuinneog', 'fuinnegg'); c.a = c.a.replace('fuinneog', 'fuinnegg'); }],
  ['an untaught form (an banaltra)', 'PAIRS', D => { const g = 'An bhfuil cead agam dul go dtí an bhanaltra?', c = findCard(D, g); c.ga = g.replace('bhanaltra', 'banaltra'); c.q = c.q.replace('bhanaltra', 'banaltra'); c.a = c.a.replace('bhanaltra', 'banaltra'); }],
  ['a 10-word option', 'LENGTH', null, api => wrapQuiz(api, q => { const w = (q.answer + 1) % 4; q.options[w] = q.options[w] + ' one two three four five six seven eight nine ten eleven twelve'; })],
  ['a same-meaning twin offered as wrong', 'SHAPE', null, api => wrapQuiz(api, q => { if (q.prompt === 'What does “Tá mé go holc” mean?' || q.prompt === 'What does “Tá mé go dona” mean?') q.options[(q.answer + 1) % 4] = 'I am terrible'; })],
  ['a real line offered as a misspelling', 'SHAPE', D => { const c = findSpell(D, 'a trí déag'); c.wrong[0] = 'a trí'; }],
  ['a wrong sum', 'SHAPE', null, api => wrapQuiz(api, q => { if (/^What is “/.test(q.prompt)) q.answer = (q.answer + 1) % 4; })],
  ['a doubled full stop (8 a.m..)', 'SHAPE', D => { const c = findCard(D, 'peann'); c.a = c.a.replace(/\.?$/, '..'); }],
  ['a stop after a question in quotes (?”.)', 'SHAPE', D => { const c = findCard(D, 'peann'); c.a = 'It is spelt “Cad é?”.'; }],
  ['a 13-word card question', 'LENGTH', D => { const c = findCard(D, 'peann'); c.q = 'What does “peann” mean? one two three four five six seven eight nine ten eleven'; }],
  ['a full stop inside a quoted question (‘I am Anya.’?)', 'SHAPE', null, api => wrapQuiz(api, q => { const m = /^Which one means ‘(.+)’\?$/.exec(q.prompt); if (m && !/\.$/.test(m[1])) q.prompt = `Which one means ‘${m[1]}.’?`; })],
  ['two pupils with one answer (fadas not checked)', 'SHAPE', null, api => { const o2 = Object.create(api); o2.mark = (act, given) => act.kind === 'spell' ? act.items.map((it, i) => (given[i] || '').normalize('NFD').replace(/́/g, '').toLowerCase().trim() === it.right.normalize('NFD').replace(/́/g, '').toLowerCase()) : api.mark(act, given); return o2; }],
];
let missed = 0;
if (!GA0.DATA || !GA0.make) { console.log('✗ CONTROLS: js/ga.js does not give DATA and make()'); missed = PLANTS.length; }
else PLANTS.forEach(([name, kind, plant, wrap]) => {
  let api;
  try { const D = clone(GA0.DATA); if (plant) plant(D); api = GA0.make(D); if (wrap) api = wrap(api); } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  const got = check(api, { draws: QUICK ? 12 : 40 }).filter(f => f.kind === kind && !baseSig.has(sig(f)));
  if (got.length) console.log(`  caught: ${name}  (${got[0].msg.slice(0, 110)})`); else { missed++; console.log(`✗ NOT CAUGHT: ${name}`); }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base0.length || missed) { console.log(`G1-GA FAILED: ${base0.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-GA PASSED.');

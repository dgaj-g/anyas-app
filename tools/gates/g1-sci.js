#!/usr/bin/env node
/* G1 for Science. Every card, activity and quiz question is checked against the fact list made from Anya's own notes
   and question book (sci-facts.json). Readings, letters, pH answers and table rows are worked out again from the data.
   Planted faults at the end must all be caught, or the gate fails.
   Run: node tools/gates/g1-sci.js [--kind SOURCE] [--where acid/] [--max 40] [--own] [--pending file.json] */
'use strict';
const fs = require('fs'), path = require('path');
const SCI = require('../../js/sci.js');
const J = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const SRC = J('sci-facts.json'), REVIEWED = J('sci-reviewed.json');
const FACT = SRC.facts, DG = SRC.dg, DGF = SRC.dgFacts, NOT = SCI.NOT;
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };

const line = id => id.startsWith('dg.') ? (DGF[id.slice(3)] || '') : (FACT[id] || '');
const dgId = p => p && p.startsWith('dg:') ? 'dg.' + p.slice(3) : null;
const GHS = { corrosive: 'cor', caution: 'cau', toxic: 'tox', flammable: 'fla', explosive: 'exp' };
const ghsKey = p => typeof p === 'string' && p.startsWith('ghs:') ? p.slice(4) : null;
const ghsIds = k => Object.keys(FACT).filter(id => id.startsWith('haz.' + GHS[k] + '.') || (k === 'caution' && id === 'haz.weak.caution') || (k === 'corrosive' && id === 'haz.strong.corrosive'));
const picOK = p => ghsKey(p) ? !!GHS[ghsKey(p)] : p.startsWith('dg:') ? !!DG[p.slice(3)] : /[^\x00-\x7f]/.test(p);

/* ---------- words ---------- */
const fold = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/cm³/g, 'cm3');
const toks = s => (fold(s).match(/[a-z0-9]+(?:'[a-z]+)?/g) || []).map(w => w.replace(/'[a-z]*$/, ''));
const IRR = { gave: 'give', felt: 'feel', came: 'come', said: 'say', told: 'tell', saw: 'see', made: 'make', shown: 'show', drawn: 'draw', left: 'left', men: 'man', women: 'woman',
  larger: 'large', largest: 'large', bigger: 'big', biggest: 'big', longer: 'long', longest: 'long', further: 'far', furthest: 'far', nearest: 'near', smaller: 'small', smallest: 'small',
  eight: '8', seven: '7', six: '6', five: '5', four: '4', three: '3', two: '2' };
function stem(w) { let x = IRR[w] || w; if (/^\d/.test(x)) return x;
  for (const [suf, rep] of [['ied', 'y'], ['ies', 'y'], ['ing', ''], ['ed', ''], ['es', ''], ['ly', ''], ['s', '']]) if (x.length - suf.length >= 3 && x.endsWith(suf)) { x = x.slice(0, -suf.length) + rep; break; }
  return x.replace(/([a-z])\1$/, '$1').replace(/e$/, ''); }
/* Little joining words carry no fact. Words that DO carry one (not, no, only, first, last, before, after, all, most, more, never) are checked like any other. */
const STOP = new Set(('the a an of to in on at for by with from and or but as is are was were be been it its they them their he him his she her we us our you your this that these those there so if then than who what which how why where ' +
  'do does did has have had can could would will also some other others each one into about up out still now when while because between through').split(' '));
const words = s => toks(s).filter(w => !STOP.has(w));
const count = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const stems = ids => new Set(ids.flatMap(n => toks(line(n))).map(stem));
const norm = s => toks(s).join(' ');

/* A "row" is one line of the notes. Lines that hold several separate facts are split, so a pair cannot borrow from two of them. */
const MULTI = { 'acid.ph.table': /\.\s+/, 'dg.ph-scale': /\.\s+/, 'for.scenes': /\.\s+/, 'sep.which': /\.\s+/, 'acid.subs': /,\s+/, 'acid.home': /;\s+|:\s+/, 'acid.ph.below7': /\.\s+/, 'sep.fil.where': / and the /,
  'for.arrows.speed': /\.\s+/, 'sol.nail': / but /, 'sol.lemonade': /\.\s+/, 'for.box': / and the /, 'acid.care': /\.\s+/, 'acid.sting.bee': /\.\s+/, 'acid.sting.wasp': /\.\s+/, 'dg.filtration-letters': /\.\s+/, 'dg.evaporation-letters': /\.\s+/,
  'for.wmg.units': /,\s+| and /, 'for.inv.para': / and you /, 'for.inv.mat': /,\s+/, 'dg.wm-graph': /\.\s+/, 'dg.for-table': /\.\s+/, 'dg.fall-steady': /\.\s+/, 'dg.fall-fast': /\.\s+/, 'dg.fall-slow': /\.\s+/, 'dg.para-table': /\.\s+/, 'for.ps.times': /\.\s+/, 'for.ps.odd.eg': /\.\s+/ };
const TABLES = ['acid.ph.table', 'dg.ph-scale', 'for.scenes', 'sep.which', 'acid.subs', 'acid.home'];
const rowsOf = ids => ids.flatMap(id => (MULTI[id] ? line(id).split(MULTI[id]) : [line(id)]).map(t => new Set(toks(t).map(stem))));
const inOneRow = (text, rows, own) => { const ws = words(text).map(stem).filter(s => !own.has(s)); return rows.some(r => ws.every(s => r.has(s))); };

/* ---------- the pH table, worked out from the picture's own data ---------- */
const TABLE = DG['ph-scale'].table.map(r => ({ lo: r[0], hi: r[1], kind: r[2], colour: r[3] }));
const cls = n => TABLE.find(r => n >= r.lo && n <= r.hi) || null;
const SUBS = {}; (FACT['acid.subs'].split(': ')[1] || '').split(', ').forEach(x => { const m = /^(.+) pH (\d+)\.?$/.exec(x); if (m) SUBS[m[1].toLowerCase()] = +m[2]; });
[['bee sting', 'acid.sting.bee'], ['wasp sting', 'acid.sting.wasp']].forEach(([n, id]) => { const m = /sting has pH (\d+)/.exec(FACT[id]); if (m) SUBS[n] = +m[1]; });
const EG = {}; Object.keys(FACT).filter(k => k.startsWith('acid.eg.')).forEach(k => { const m = /^(.+?) is a (strong|weak) (acid|alkali|base)\b/.exec(FACT[k]); if (m) EG[m[1].toLowerCase()] = m[2] + ' ' + (m[3] === 'base' ? 'alkali' : m[3]); });
const NUMW = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' };
/* worked out again: W = mg with g from her notes, the weight graph, the results table, the falling-object diagrams */
const G = (m => m ? +m[1] : NaN)(/is (\d+) N\/kg/.exec(FACT['for.g'] || ''));
const WMG = /^An? (\d+) kg object is on Earth\. What is its weight\?$/;
const FORCES = id => id === 'for' || id === 'wt';
function graphQ(d, q0) { const q = q0.replace(/^Use the graph\. /, ''); let m;
  if ((m = /^What is the weight of a (\d+) kg mass\?$/.exec(q)) && d.masses.includes(+m[1])) return { a: `${+m[1] * d.g} N`, unit: 'N' };
  if ((m = /^Which mass has a weight of (\d+) N\?$/.exec(q)) && d.masses.includes(+m[1] / d.g)) return { a: `${+m[1] / d.g} kg`, unit: 'kg' };
  if (/^On this graph, what goes up the side\?$/.test(q)) return { a: 'Weight in newtons (N)' };
  if (/^On this graph, what goes along the bottom\?$/.test(q)) return { a: 'Mass in kilograms (kg)' };
  return null; }
function tableQ(d, q0) { const q = q0.replace(/^Look at the table\. /, ''), get = n => d.rows.find(r => r[0].toLowerCase() === n.toLowerCase()), the = r => 'The ' + r[0].toLowerCase(); let m;
  if ((m = /^Which object needed the (biggest|smallest) force\?$/.exec(q))) { const vs = d.rows.map(r => r[1]), x = m[1] === 'biggest' ? Math.max(...vs) : Math.min(...vs), w = d.rows.filter(r => r[1] === x);
    return w.length === 1 ? { a: the(w[0]), why: `${the(w[0])} needed ${x} N.`, card: `${the(w[0])}. It needed ${x} N`, names: d.rows.map(the) } : null; }
  if ((m = /^What force was needed to pull the (.+)\?$/.exec(q)) && get(m[1])) return { a: `${get(m[1])[1]} N`, unit: 'N' };
  if ((m = /^How much more force did the (.+) need than the (.+)\?$/.exec(q)) && get(m[1]) && get(m[2])) { const a = get(m[1])[1], b = get(m[2])[1];
    return { a: `${a - b} N`, unit: 'N', why: `${a} N − ${b} N = ${a - b} N`, card: `${a - b} N more. The ${m[1]} needed ${a} N and the ${m[2]} needed ${b} N.` }; }
  return null; }
function fallQ(d, q) { const st = d.state === 'steady', sl = d.state === 'slow';
  if (/^Look at (the|this) diagram\. Which force is bigger\?$/.test(q)) return { a: st ? 'They are the same size' : sl ? 'The air resistance' : 'The weight' };
  if (/^Look at (the|this) diagram\. How is (this object|the parachute) moving\?$/.test(q)) return { a: st ? 'Falling at a steady speed' : sl ? 'Slowing down' : 'Speeding up' };
  return null; }
/* the class parachute table, and averages of three times, worked out again */
const dp1 = x => (Math.round(x * 10) / 10).toFixed(1);
function paraQ(d, q0) { const q = q0.replace(/^Look at the table\. /, ''), the = r => `The ${r[0]} cm parachute`; let m;
  if ((m = /^Which parachute took the (longest|shortest) time to fall\?$/.exec(q))) { const vs = d.rows.map(r => r[1]), x = m[1] === 'longest' ? Math.max(...vs) : Math.min(...vs), w = d.rows.filter(r => r[1] === x);
    return w.length === 1 ? { a: the(w[0]), names: d.rows.map(the) } : null; }
  if ((m = /^What was the average time for the (\d+) cm parachute\?$/.exec(q)) && d.rows.find(r => r[0] === +m[1])) return { a: `${dp1(d.rows.find(r => r[0] === +m[1])[1])} s`, unit: 's' };
  return null; }
function timesQ(q) { let m;
  if ((m = /^Times: ([\d.]+) s, ([\d.]+) s and ([\d.]+) s\. What is the average\?$/.exec(q))) { const v = m.slice(1, 4).map(Number); return { a: `${dp1((v[0] + v[1] + v[2]) / 3)} s`, unit: 's', why: `(${m[1]} + ${m[2]} + ${m[3]}) ÷ 3 = ${dp1((v[0] + v[1] + v[2]) / 3)} s` }; }
  if ((m = /^Times: ([\d.]+) s, ([\d.]+) s and ([\d.]+) s\. Which is the odd result\?$/.exec(q))) { const t = m.slice(1, 4), v = t.map(Number), far = v.map((x, i) => Math.min(...v.filter((_, j) => j !== i).map(y => Math.abs(x - y)))), mx = Math.max(...far), w = t.filter((_, i) => far[i] === mx);
    return w.length === 1 && mx >= 0.5 ? { a: `${w[0]} s` } : null; }
  if ((m = /^Leave out ([\d.]+) s\. What is the average of ([\d.]+) s and ([\d.]+) s\?$/.exec(q))) { const r = dp1((+m[2] + +m[3]) / 2); return { a: `${r} s`, unit: 's', why: `(${m[2]} + ${m[3]}) ÷ 2 = ${r} s` }; }
  return null; }
function implied(q) {
  const set = new Set(), low = fold(q); let m; const reN = /\bph (\d+)(?! to)\b/g;
  while ((m = reN.exec(low))) { const c = cls(+m[1]); set.add(c ? c.kind : 'none'); }
  (low.match(/\b(strong|weak) (acid|alkali)s?\b/g) || []).forEach(x => set.add(x.replace(/s$/, '')));
  if (/\bneutral\b/.test(low)) set.add('neutral');
  TABLE.forEach(r => { if (new RegExp('\\b' + r.colour + '\\b').test(low)) set.add(r.kind); });
  Object.keys(SUBS).forEach(s => { if (low.includes(s)) set.add(cls(SUBS[s]).kind); });
  Object.keys(EG).forEach(s => { if (low.includes(s)) set.add(EG[s]); });
  return set;
}
function ansType(a) {
  const low = fold(a).replace(/^(a|an) /, '').replace(/ solution$/, ''); let m;
  if (/^(strong|weak) (acid|alkali)$/.test(low)) return { t: 'kind', v: low };
  if (low === 'neutral') return { t: 'kind', v: 'neutral' };
  if (low === 'acid' || low === 'alkali') return { t: 'gen', v: low };
  if (TABLE.some(r => r.colour === low)) return { t: 'colour', v: low };
  if ((m = /^(?:ph )?(\d+) to (\d+)$/.exec(low))) return { t: 'range', lo: +m[1], hi: +m[2] };
  if ((m = /^(?:ph )?(\d+)$/.exec(low))) return { t: 'num', v: +m[1] };
  return null;
}
const agree = (row, t) => t.t === 'kind' ? t.v === row.kind : t.t === 'gen' ? row.kind.endsWith(t.v) : t.t === 'colour' ? t.v === row.colour : t.t === 'range' ? (t.lo === row.lo && t.hi === row.hi) : (t.v >= row.lo && t.v <= row.hi);
/* every "pH 5" in a sentence: whose pH is it, and is the number right? */
function phClaims(text) {
  const low = fold(text), out = []; let m; const re = /\bph (\d+)(?: to (\d+))?/g;
  while ((m = re.exec(low))) {
    const before = low.slice(0, m.index).trim().replace(/,$/, '').replace(/\s+(has|have|is|of|at)$/, '').trim(), n = +m[1], n2 = m[2] != null ? +m[2] : null;
    const sub = Object.keys(SUBS).filter(s => before.endsWith(s) || before.endsWith(s + ' solution')).sort((a, b) => b.length - a.length)[0];
    const kd = ['strong acid', 'weak acid', 'weak alkali', 'strong alkali', 'neutral solution', 'neutral'].find(k => before.endsWith(k));
    if (sub) out.push({ placed: true, free: false, ok: n2 == null && SUBS[sub] === n, what: sub });
    else if (kd) { const r = TABLE.find(x => x.kind === kd.replace(' solution', '')); out.push({ placed: true, free: false, ok: n2 == null ? (n >= r.lo && n <= r.hi) : (n === r.lo && n2 === r.hi), what: kd }); }
    else if (before === '' || /(^|\s)(a|the) solution$/.test(before) || /[.?!:]$/.test(before)) out.push({ placed: true, free: true, ok: true, what: 'free' });
    else out.push({ placed: false, free: false, ok: false, what: before.slice(-28) });
  }
  return out;
}
/* contact and non-contact forces, from the two lines of the notes that list them */
const listOf = t => t.replace(/\.$/, '').split(/,\s+|\s+and\s+/).map(x => x.trim().toLowerCase()).filter(Boolean);
const GROUPS = [{ name: 'contact', re: /(?<!non-)\bcontact\b/, members: listOf((FACT['for.contactlist'] || '').split(' are contact')[0]) },
  { name: 'non-contact', re: /\bnon-contact\b/, members: listOf((FACT['for.three'] || '').split(': ')[1] || '') }];
const MEMBERS = GROUPS.flatMap(g => g.members);
function groupEval(text) {
  const low = fold(text), gs = GROUPS.filter(g => g.re.test(low)); if (gs.length !== 1) return null;
  const ms = MEMBERS.filter(m => new RegExp('\\b' + m + '\\b').test(low)); if (!ms.length) return null;
  return ms.every(m => gs[0].members.includes(m));
}

/* ---------- the check ---------- */
function check(TOPICS, o) {
  o = o || {}; const bad = [], pending = [], say = (kind, where, msg) => bad.push({ kind, where, msg });
  const usedFacts = new Set(), revUsed = new Set(), ownUsed = new Set();
  const need = (kind, where, key, msg) => { if (REVIEWED[key]) { revUsed.add(key); return; } pending.push({ key, kind, msg }); say(kind, where, msg); };
  if (TABLE.map(r => `pH ${r.lo === r.hi ? r.lo : Array.from({ length: r.hi - r.lo + 1 }, (_, i) => r.lo + i).join(', ').replace(/, (\d+)$/, ' and $1')}: ${r.kind}, ${r.colour}.`).join(' ') !== FACT['acid.ph.table']) say('RECOMPUTE', 'acid.ph.table', 'the pH picture and the pH line of the notes do not say the same');
  Object.keys(EG).forEach(s => { if (SUBS[s] != null && cls(SUBS[s]).kind !== EG[s]) say('RECOMPUTE', 'acid.subs', `${s}: pH ${SUBS[s]} does not fit “${EG[s]}”`); });
  if (GROUPS[0].members.length !== 6 || GROUPS[1].members.length !== 3) say('RECOMPUTE', 'for', 'the lists of contact and non-contact forces did not read as 6 and 3');

  TOPICS.forEach(T => {
    const all = [], topicQ = new Map();
    T.lessons.filter(L => !L.mix).forEach(L => {
      const at = x => `${T.id}/${L.id}/${x}`, own = new Set((L.own || []).flatMap(w => toks(w)).map(stem));
      const cardIds = cd => cd.src.concat([dgId(cd.pic), dgId(cd.qpic)].filter(Boolean));
      const itemIds = (cd, e) => cd.src.concat(e.src || [], [dgId(e.pic)].filter(Boolean));
      const lessonIds = [...new Set(L.cards.flatMap(cardIds).concat((L.tries || []).flatMap(t => t.src || []), L.bank.flatMap(e => (e.src || []).concat([dgId(e.pic)].filter(Boolean)))))];
      lessonIds.forEach(id => { if (!line(id)) say('SOURCE', at(''), 'points at a line of the notes that does not exist: ' + id); else if (!id.startsWith('dg.')) usedFacts.add(id); });
      const unionSrc = stems(lessonIds), lessonRows = rowsOf(lessonIds);
      const srcCheck = (text, set, where, what) => words(text).forEach(w => { const s = stem(w); if (set.has(s)) return; if (own.has(s)) { ownUsed.add(L.id + '|' + s); return; } say('SOURCE', where, `${what}: “${w}” is not on this card’s lines of the notes — ${JSON.stringify(text)}`); });
      const qCheck = (text, where, set) => [...String(text).matchAll(/[A-Za-z0-9’']+/g)].forEach(m => { const w = m[0], before = String(text).slice(0, m.index).trim(), start = !before || /[.?!:]$/.test(before);
        if (!(/^\d/.test(w) || (!start && /^[A-Z]/.test(w)))) return; const t = toks(w)[0]; if (!t || STOP.has(t)) return; const s = stem(t);
        if (set.has(s)) return; if (own.has(s)) { ownUsed.add(L.id + '|' + s); return; } say('SOURCE', where, `question: “${w}” is not in this lesson’s lines of the notes — ${JSON.stringify(text)}`); });
      const hygiene = (text, where) => { if (/teacher/i.test(text)) say('SHAPE', where, 'the word “teacher”: ' + text); if (/cm3/.test(text)) say('SHAPE', where, 'cm3 should be cm³: ' + text); };
      /* true sentences: every pH number must belong to something and be right; forces must sit in the right group */
      const truth = (text, where) => {
        phClaims(text).forEach(c => { if (!c.placed) need('RECOMPUTE', where, `ph|${L.id}|${text}`, `the checker cannot tell whose pH this is (…${c.what}): ${text}`); else if (!c.ok) say('RECOMPUTE', where, `the pH number does not fit ${c.what}: ${text}`); });
        if (FORCES(T.id) && groupEval(text) === false) say('RECOMPUTE', where, 'a force is in the wrong group (contact / non-contact): ' + text);
      };
      const untruth = (text, where, key) => {
        const cs = phClaims(text).filter(c => !c.free);
        if ((cs.length && cs.every(c => c.placed && c.ok)) || (FORCES(T.id) && groupEval(text) === true)) say('RECOMPUTE', where, 'marked as untrue, but the notes make it true: ' + text);
        else if (inOneRow(text, lessonRows, own)) need('SHAPE', where, key, 'marked as untrue, but one line of the notes may back it: ' + text);
      };
      const ghsCheck = (k, ids, where) => ids.forEach(id => { const m = /^haz\.(cor|cau|tox|fla|exp)\./.exec(id);
        if ((m && m[1] !== GHS[k]) || (id === 'haz.weak.caution' && k !== 'caution') || (id === 'haz.strong.corrosive' && k !== 'corrosive')) say('RECOMPUTE', where, `the picture is the ${k} symbol but the line ${id} is about another symbol`); });

      /* ----- cards ----- */
      const ids = new Set();
      L.cards.forEach(cd => {
        const where = at(cd.id), set = stems(cardIds(cd));
        if (ids.has(cd.id)) say('SHAPE', where, 'two cards share this name'); ids.add(cd.id);
        if (!cd.src.length) say('SOURCE', where, 'the card points at no line of the notes');
        [cd.pic, cd.qpic].filter(Boolean).forEach(p => { if (!picOK(p)) say('SHAPE', where, 'unknown picture: ' + p); });
        if (!cd.pic) say('SHAPE', where, 'the card has no picture');
        srcCheck(cd.a, set, where, 'card answer'); qCheck(cd.q, where, unionSrc); hygiene(cd.q + ' ' + cd.a, where); truth(cd.q, where); truth(cd.a, where);
        if (!/\?$/.test(cd.q)) say('SHAPE', where, 'the card question does not end with a question mark: ' + cd.q);
        if (count(cd.q) > 12) say('LENGTH', where, `card question is ${count(cd.q)} words (12 at most): ${cd.q}`);
        if (count(cd.a) + count(cd.hook) > 20) say('LENGTH', where, `card answer is ${count(cd.a) + count(cd.hook)} words (20 at most): ${cd.a}`);
        if (!L.bank.some(e => e.f === cd.id)) say('SHAPE', where, 'the card has no quiz question');
        [cd.pic, cd.qpic].forEach(p => { if (ghsKey(p) && GHS[ghsKey(p)]) ghsCheck(ghsKey(p), cd.src, where); });
        if (ghsKey(cd.qpic) && !fold(cd.a).includes(ghsKey(cd.qpic))) say('RECOMPUTE', where, `the question shows the ${ghsKey(cd.qpic)} symbol but the answer does not name it: ${cd.a}`);
        const d = cd.qpic && DG[cd.qpic.slice(3)]; let m;
        if (d && d.type === 'cyl' && !cd.a.startsWith(d.read + ' cm³')) say('RECOMPUTE', where, `the picture reads ${d.read} cm³ but the card says: ${cd.a}`);
        if (d && d.type === 'chrom') { if (!(m = /^Look at ink ([W-Z])\. How many dyes are in it\?$/.exec(cd.q))) say('RECOMPUTE', where, 'a chromatogram card the checker does not know: ' + cd.q);
          else if (!cd.a.startsWith(NUMW[(d.inks[m[1]] || []).length] + '.')) say('RECOMPUTE', where, `ink ${m[1]} has ${(d.inks[m[1]] || []).length} spots but the card says: ${cd.a}`); }
        if (d && (d.type === 'letters' || d.type === 'eye')) say('RECOMPUTE', where, 'this picture cannot be the question side of a card');
        if (d && d.type === 'ftable') { const r = tableQ(d, cd.q); if (!r || !r.card) say('RECOMPUTE', where, 'a results table card the checker does not know: ' + cd.q); else if (!cd.a.startsWith(r.card)) say('RECOMPUTE', where, `the table gives “${r.card}” but the card says: ${cd.a}`); }
        if (d && d.type === 'wm') { const r = graphQ(d, cd.q); if (!r || !r.unit) say('RECOMPUTE', where, 'a graph card the checker does not know: ' + cd.q); else if (!cd.a.startsWith(r.a + '.')) say('RECOMPUTE', where, `the graph gives ${r.a} but the card says: ${cd.a}`); }
        if ((m = WMG.exec(cd.q))) { const w = `W = mg, so W = ${m[1]} kg × ${G} N/kg = ${+m[1] * G} N.`; if (cd.a !== w) say('RECOMPUTE', where, `W = mg gives “${w}” but the card says: ${cd.a}`); }
      });
      if (L.cards.length < 4) say('SHAPE', at(''), 'fewer than 4 cards');

      /* ----- quiz questions ----- */
      const seenQ = new Set();
      L.bank.forEach((e, i) => {
        const cd = L.cards.find(x => x.id === e.f), where = at(e.f + '#' + i);
        if (!cd) return say('SHAPE', where, 'the question belongs to no card');
        const iIds = itemIds(cd, e), set = stems(iIds), rows = rowsOf(iIds), R = msg => say('RECOMPUTE', where, `${msg} — ${e.q} → ${e.a}`);
        if (e.pic && !picOK(e.pic)) say('SHAPE', where, 'unknown picture: ' + e.pic);
        srcCheck(e.a, set, where, 'right answer'); srcCheck(e.why, set, where, 'why'); qCheck(e.q, where, new Set([...unionSrc, ...set]));
        hygiene([e.q, e.a, e.why].concat(e.w).join(' '), where); truth(e.q, where); truth(e.why, where);
        if (!/\?$/.test(e.q)) say('SHAPE', where, 'the question does not end with a question mark: ' + e.q);
        const opts = [e.a].concat(e.w), low = opts.map(norm), key = norm(e.q) + '|' + (e.pic || '');
        if (e.w.length < 2) say('SHAPE', where, 'fewer than two wrong answers');
        if (new Set(low).size !== low.length) say('SHAPE', where, 'two options are the same: ' + opts.join(' | '));
        if (seenQ.has(key)) say('SHAPE', where, 'the same question twice: ' + e.q); seenQ.add(key);
        if (topicQ.has(key) && topicQ.get(key) !== L.id) say('SHAPE', where, `the same question is also in lesson ${topicQ.get(key)}: ${e.q}`); topicQ.set(key, L.id);
        opts.forEach(x => { if (count(x) > 9) say('LENGTH', where, `option is ${count(x)} words (9 at most): ${x}`); });
        if (count(e.q) > 14) say('LENGTH', where, `question is ${count(e.q)} words (14 at most): ${e.q}`);
        if (count(e.q) + count(e.why) + 3 > 25) say('LENGTH', where, `question + why is ${count(e.q) + count(e.why) + 3} words (25 at most): ${e.q} / ${e.why}`);
        [ghsKey(e.pic), ghsKey(cd.pic), ghsKey(cd.qpic)].filter(k => k && GHS[k]).forEach(k => ghsCheck(k, e.src || [], where));
        if (ghsKey(e.pic) && GHS[ghsKey(e.pic)] && !inOneRow(e.a, rowsOf(ghsIds(ghsKey(e.pic))), own)) R(`the answer is not on the ${ghsKey(e.pic)} symbol’s own lines`);

        /* worked out again from the picture or the table */
        let verified = false; const d = e.pic && e.pic.startsWith('dg:') ? DG[e.pic.slice(3)] : null; let m;
        if (d && d.type === 'cyl') {
          const right = /small line/.test(e.q) ? `${d.minor} cm³` : /^What volume|^How much/.test(e.q) ? `${d.read} cm³` : null;
          if (!right) R('a measuring cylinder question the checker does not know');
          else { verified = true; if (e.a !== right) R(`the picture says ${right}`); e.w.forEach(x => { if (!/^\d+ cm³$/.test(x) || x === right) R('a wrong answer must be a different volume: ' + x); }); }
        } else if (d && d.type === 'eye') { if (/\d/.test(e.a)) R('no reading can be asked from the eye-level picture');
        } else if (d && d.type === 'letters') {
          const map = d.map, letters = Object.keys(map);
          if ((m = /^Which letter shows the (.+)\?$/.exec(e.q))) { const right = letters.find(k => map[k] === m[1]); verified = true; if (!right || e.a !== right) R(`on the picture the ${m[1]} is ${right || 'not labelled'}`); e.w.forEach(x => { if (!letters.includes(x) || x === right) R('a wrong answer must be another letter on the picture: ' + x); }); }
          else if ((m = /^What is the part labelled ([A-E])\?$/.exec(e.q))) { const right = map[m[1]] ? 'The ' + map[m[1]] : null; verified = true; if (e.a !== right) R(`on the picture ${m[1]} is ${right}`); e.w.forEach(x => { if (x === right) R('a wrong answer is right: ' + x); }); }
          else R('a lettered-picture question the checker does not know');
          if (/\b[B-E]\b/.test(e.why)) R('the why names a letter, which would give other questions away');
        } else if (d && d.type === 'chrom') {
          const inks = d.inks, names = Object.keys(inks), cnt = k => inks[k].length, top = k => Math.max(...inks[k]); let right;
          const only = fn => { const mx = Math.max(...names.map(fn)), w = names.filter(k => fn(k) === mx); return w.length === 1 ? 'Ink ' + w[0] : null; };
          if ((m = /^How many dyes are in ink ([W-Z])\?$/.exec(e.q))) right = NUMW[cnt(m[1])];
          else if (/^Which ink is a pure substance\?$/.test(e.q)) { const w = names.filter(k => cnt(k) === 1); right = w.length === 1 ? 'Ink ' + w[0] : null; }
          else if (/^Which ink has the most soluble dye\?$/.test(e.q)) right = only(top);
          else if (/^Which ink has the most dyes\?$/.test(e.q)) right = only(cnt);
          if (right === undefined) R('a chromatogram question the checker does not know');
          else { verified = true; if (e.a !== right) R('the picture says ' + right); e.w.forEach(x => { if (x === right) R('a wrong answer is right: ' + x); }); }
        } else if (d && (d.type === 'wm' || d.type === 'ftable' || d.type === 'fall' || d.type === 'ptable')) {
          const r = d.type === 'wm' ? graphQ(d, e.q) : d.type === 'ftable' ? tableQ(d, e.q) : d.type === 'ptable' ? paraQ(d, e.q) : fallQ(d, e.q);
          if (!r) R(`a ${d.type === 'wm' ? 'graph' : /table/.test(d.type) ? 'results table' : 'diagram'} question the checker does not know`);
          else { verified = true; if (e.a !== r.a) R('the picture says ' + r.a);
            if (r.why && e.why !== r.why) R(`the why should be “${r.why}”: ${e.why}`);
            e.w.forEach(x => { if (x === r.a) R('a wrong answer is right: ' + x);
              if (r.unit && !new RegExp('^\\d+(\\.\\d)? ' + r.unit + '$').test(x)) R(`a wrong answer must be a different number of ${r.unit}: ${x}`);
              if (r.names && !r.names.includes(x)) R('a wrong answer must be another object in the table: ' + x); }); }
        }
        if (!verified && /^(Times: |Leave out )/.test(e.q)) { const r = timesQ(e.q);
          if (!r) R('a times question the checker does not know');
          else { verified = true; if (e.a !== r.a) R('the sum gives ' + r.a); if (r.why && e.why !== r.why) R(`the why should be “${r.why}”: ${e.why}`);
            e.w.forEach(x => { if (x === r.a) R('a wrong answer is right: ' + x); if (r.unit && !/^\d+\.\d s$/.test(x)) R('a wrong answer must be a different time: ' + x); }); } }
        if (!verified && (m = WMG.exec(e.q))) { const mm = +m[1], right = `${mm * G} N`; verified = true;
          if (G !== 10) R(`g on Earth must be 10 N/kg in this topic (her notes say ${G})`);
          if (e.a !== right) R(`W = mg gives ${right}`);
          if (e.why !== `W = ${mm} kg × ${G} N/kg = ${right}`) R('the why must show the working, W = m kg × g N/kg = W N: ' + e.why);
          e.w.forEach(x => { if (!/^\d+ N$/.test(x) || x === right) R('a wrong answer must be a different weight: ' + x); }); }
        if (!verified && /^What is g on Earth\?$/.test(e.q)) { verified = true; if (e.a !== `${G} N/kg`) R(`g on Earth is ${G} N/kg`); e.w.forEach(x => { if (x === e.a) R('a wrong answer is right: ' + x); }); }
        if (!verified && T.id === 'acid') {
          const t = ansType(e.a), imp = implied(e.q);
          if (t && !(imp.size === 0 && (t.t === 'num' || t.t === 'range'))) {
            if (imp.size !== 1) need('RECOMPUTE', where, `ph|${L.id}|${e.q}`, `the checker cannot tell which kind of solution this means (${[...imp].join(', ') || 'none named'}): ${e.q} → ${e.a}`);
            else { const row = TABLE.find(r => r.kind === [...imp][0]); verified = true;
              if (!row || !agree(row, t)) R(`the table says ${row ? `${row.kind}, ${row.colour}, pH ${row.lo} to ${row.hi}` : 'nothing for this pH'}`);
              e.w.forEach(x => { const tx = ansType(x); if (tx && row && agree(row, tx)) R('a wrong answer is right too: ' + x); }); }
          }
        }
        if (!verified && FORCES(T.id)) {
          const v = groupEval(e.q + ' ' + e.a);
          if (v !== null) { verified = true; if (!v) R('the force is in the other group (contact / non-contact)'); e.w.forEach(x => { if (groupEval(e.q + ' ' + x) === true) R('a wrong answer is right too: ' + x); }); }
        }
        const tabs = iIds.filter(id => TABLES.includes(id));
        if (!verified && tabs.length) {
          const tr = rowsOf(tabs), aw = words(e.a).map(stem).filter(s => !own.has(s)), qs = words(e.q).map(stem), sup = r => aw.every(s => r.has(s));
          if (tr.some(sup)) {
            const score = r => qs.filter(s => r.has(s)).length, mx = Math.max(...tr.map(score)), best = tr.filter(r => score(r) === mx);
            if (mx === 0) need('ROW', where, `row|${L.id}|${e.q}`, 'the checker cannot find the row of the table this question is about: ' + e.q);
            else { verified = true; if (!best.some(sup)) say('ROW', where, `the answer is on a different row of the table from the question: ${e.q} → ${e.a}`);
              e.w.forEach(x => { const xw = words(x).map(stem); if (xw.length && best.some(r => xw.every(s => r.has(s)))) say('ROW', where, `a wrong answer is on the question’s own row: ${e.q} → ${x}`); }); }
          }
        }
        if (!verified) {
          if (!inOneRow(e.a, rows, own)) need('ROW', where, `a|${L.id}|${e.q}`, `the right answer is not on one single line of the notes: ${e.q} → ${e.a}`);
          e.w.forEach(x => { if (words(x).length && inOneRow(x, rows, new Set())) need('SHAPE', where, `w|${L.id}|${e.q}|${x}`, `a wrong answer may also be right (one line of the notes holds all its words): ${e.q} → ${x}`); });
        }
        all.push({ L: L.id, f: e.f, q: e.q, a: e.a, why: e.why, facts: cd.src.concat(e.src || []) });
      });

      /* ----- Try it ----- */
      if (!L.tries || L.tries.length < 2) say('SHAPE', at('try'), 'fewer than two Try it activities');
      (L.tries || []).forEach((t, i) => {
        const where = at('try' + (i + 1)), tSrc = (text, what) => srcCheck(text, unionSrc, where, what);
        const one = (text, what) => { if (!inOneRow(text, lessonRows, own)) need('ROW', where, `r|${L.id}|${text}`, `${what} is not backed by one single line of the notes: ${text}`); };
        if (count(t.job) > 14) say('LENGTH', where, `job line is ${count(t.job)} words (14 at most): ${t.job}`);
        if (count(t.clue) > 14) say('LENGTH', where, `clue is ${count(t.clue)} words (14 at most): ${t.clue}`);
        tSrc(t.clue, 'clue'); truth(t.clue, where); qCheck(t.job, where, unionSrc); hygiene(JSON.stringify(t), where); (t.bins || []).forEach(b => tSrc(b, 'box'));
        const uniq = (xs, what) => { if (new Set(xs.map(norm)).size !== xs.length) say('SHAPE', where, what + ' are not all different: ' + xs.join(' | ')); };
        const short = (x, n) => { if (count(x) > n) say('LENGTH', where, `“${x}” is ${count(x)} words (${n} at most)`); };
        if (t.kind === 'order') {
          uniq(t.items, 'tiles'); if (t.items.length < 3 || t.items.length > 5) say('SHAPE', where, 'order needs 3 to 5 tiles');
          t.items.forEach(x => { tSrc(x, 'tile'); short(x, 8); truth(x, where); });
          const tbl = t.items.map(x => /^(.+): (\d+) N$/.exec(x)), ft = DG['for-table'];
          if (tbl.every(Boolean)) { const vs = tbl.map(m => +m[2]); if (!/smallest first/.test(t.job) || vs.some((v, k) => k && v < vs[k - 1])) say('RECOMPUTE', where, 'the forces are not in order, smallest first');
            tbl.forEach(m => { const r = ft.rows.find(r => r[0] === m[1]); if (!r || r[1] !== +m[2]) say('RECOMPUTE', where, `the table does not say ${m[1]}: ${m[2]} N`); }); }
          const sub = t.items.map(x => /W = (\d+) kg × (\d+) N\/kg/.exec(x)).find(Boolean), ans = t.items.map(x => /W = (\d+) N$/.exec(x)).find(Boolean), jm = /weight of an? (\d+) kg object/.exec(t.job);
          if (sub || jm) { if (!sub || !ans || !jm || +sub[1] !== +jm[1] || +sub[2] !== G || +ans[1] !== +sub[1] * G) say('RECOMPUTE', where, 'the W = mg working does not add up: ' + t.items.join(' > '));
            if (!/^Write the equation/.test(t.items[0]) || !/^Give the answer/.test(t.items[t.items.length - 1])) say('RECOMPUTE', where, 'the equation must come first and the answer last'); }
          need('ORDER', where, `o|${L.id}|${t.items.join(' > ')}`, 'the order has not been checked by hand against the notes: ' + t.items.join(' > '));
        } else if (t.kind === 'match') {
          uniq(t.pairs.map(p => p[0]), 'left sides'); uniq(t.pairs.map(p => p[1]), 'right sides'); if (t.pairs.length < 3 || t.pairs.length > 5) say('SHAPE', where, 'match needs 3 to 5 pairs');
          t.pairs.forEach(p => {
            const g = ghsKey(p[0]) || ghsKey(p[1]);
            if (g) { const text = ghsKey(p[0]) ? p[1] : p[0]; if (!GHS[g]) return say('SHAPE', where, 'unknown symbol: ' + g); short(text, 7);
              if (!inOneRow(text, rowsOf(ghsIds(g)), own)) say('RECOMPUTE', where, `“${text}” is not on the ${g} symbol’s own lines of the notes`); return; }
            const mw = /^(\d+) kg$/.exec(p[0]), wn = /^(\d+) N$/.exec(p[1]); if (mw || wn) { if (!mw || !wn || +wn[1] !== +mw[1] * G) say('RECOMPUTE', where, `on Earth ${p[0]} has a weight of ${mw ? +mw[1] * G + ' N' : '?'}, not ${p[1]}`); }
            tSrc(p[0] + ' ' + p[1], 'pair'); short(p[0], 6); short(p[1], 7); one(p[0] + ' ' + p[1], 'pair'); truth(p[0] + ', ' + p[1], where);
          });
        } else if (t.kind === 'sort') {
          uniq(t.items.map(x => x[0]), 'cards'); if (t.bins.length < 2 || t.bins.length > 4) say('SHAPE', where, 'sort needs 2 to 4 boxes');
          const tf = t.items.some(x => x[2] === NOT), bl = t.bins.map(fold), bee = bl.indexOf('a bee sting'), wasp = bl.indexOf('a wasp sting'), ana = ['acid', 'neutral', 'alkali'].map(k => bl.indexOf(k));
          t.bins.forEach((b, bi) => { short(b, 4); if (!t.items.some(x => x[1] === bi)) say('SHAPE', where, 'nothing goes in the box “' + b + '”'); });
          t.items.forEach(x => {
            if (!(x[1] >= 0 && x[1] < t.bins.length)) return say('SHAPE', where, 'card points at no box: ' + x[0]); short(x[0], 9);
            if (x[2] === NOT) return untruth(x[0], where, `n|${L.id}|${x[0]}`);
            tSrc(x[0], 'card'); truth(x[0], where); let m;
            if (bee >= 0 && wasp >= 0) { if (!(m = /, pH (\d+)$/.exec(x[0]))) return say('RECOMPUTE', where, 'a sting card needs a pH number: ' + x[0]);
              if (+m[1] === 7 || x[1] !== (+m[1] > 7 ? bee : wasp)) say('RECOMPUTE', where, `pH ${m[1]} is ${+m[1] > 7 ? 'an alkali, so it neutralises a bee sting' : 'an acid, so it neutralises a wasp sting'}: ${x[0]}`); return; }
            if (ana.every(k => k >= 0) && (m = /^pH (\d+)$/.exec(x[0]))) { const n = +m[1]; if (x[1] !== (n < 7 ? ana[0] : n === 7 ? ana[1] : ana[2])) say('RECOMPUTE', where, `pH ${n} is in the wrong box`); return; }
            if (tf) return one(x[0], 'a card marked true');
            if (FORCES(T.id) && groupEval(x[0] + ': ' + t.bins[x[1]]) === false) return say('RECOMPUTE', where, `${x[0]} is in the wrong box`);
            one(x[0] + ' ' + t.bins[x[1]], 'card and box');
          });
        } else if (t.kind === 'gap') {
          t.items.forEach(x => {
            if ((x[0].match(/___/g) || []).length !== 1) say('SHAPE', where, 'a gap sentence needs exactly one gap: ' + x[0]); uniq(x[1], 'gap words'); if (x[1].length !== 3) say('SHAPE', where, 'a gap needs three words');
            const full = x[0].replace('___', x[1][0]); tSrc(full, 'gap sentence'); short(x[0], 12); one(full, 'gap sentence'); truth(full, where);
            x[1].slice(1).forEach(w => untruth(x[0].replace('___', w), where, `g|${L.id}|${x[0]}|${w}`));
          });
        } else say('SHAPE', where, 'unknown kind of activity');
      });
      (L.own || []).forEach(w => { if (!toks(w).map(stem).every(x => ownUsed.has(L.id + '|' + x)) && !o.planted) say('SOURCE', at('own'), `“${w}” is declared as an added word but nothing uses it`); });
    });
    /* LEAKS: question i (its words, or the why shown after it) states the answer to question j. Two lessons that share a fact never meet in a mixed quiz. */
    all.forEach(i => all.forEach(j => { if (i === j || (i.L === j.L && i.f === j.f)) return;
      if (i.L !== j.L && i.facts.some(f => j.facts.includes(f))) return;
      const text = ' ' + norm(i.q + ' ' + i.why) + ' ', ans = norm(j.a); if (!ans || !text.includes(' ' + ans + ' ')) return;
      const key = words(j.q).map(stem), have = new Set(words(i.q + ' ' + i.why).map(stem)), hit = key.filter(w => have.has(w)).length;
      if (key.length && hit / key.length >= 0.6) need('LEAK', `${T.id}/${i.L}`, `l|${i.L}|${i.q} => ${j.L}|${j.q}`, `“${i.q} / ${i.why}” gives away “${j.q}” (${j.L}) → ${j.a}`); }));
  });
  Object.keys(FACT).forEach(id => { if (!usedFacts.has(id) && !(SRC.sheetOnly || []).includes(id)) say('COVERAGE', id, 'no card, activity or question uses this line of the notes: ' + FACT[id]); });
  Object.keys(SCI.HELP).forEach(kd => SCI.HELP[kd].forEach(s => { if (count(s) > 14) say('LENGTH', 'help/' + kd, `help line is ${count(s)} words (14 at most): ${s}`); }));
  Object.keys(SCI.SAY).forEach(kd => { if (count(SCI.SAY[kd]) > 14) say('LENGTH', 'say/' + kd, `line is ${count(SCI.SAY[kd])} words (14 at most)`); });
  if (!o.planted) Object.keys(REVIEWED).forEach(k => { if (!String(REVIEWED[k]).trim()) say('SHAPE', 'reviewed list', 'an entry with no reason: ' + k); else if (!revUsed.has(k)) say('SHAPE', 'reviewed list', 'an entry that nothing needs any more: ' + k); });
  bad.pending = pending; return bad;
}

/* ---------- what the engine really deals ---------- */
function draws(S, seeds) {
  const bad = [], say = (where, msg) => bad.push({ kind: 'DRAW', where, msg });
  S.TOPICS.forEach(T => T.lessons.forEach(L => { const where = `${T.id}/${L.id}`; try {
    const N = S.quizN(L), real = T.lessons.filter(x => !x.mix);
    for (let seed = 1; seed <= seeds; seed++) {
      const qs = S.quizSet(T.id, L, seed), fail = msg => { say(where, `seed ${seed}: ${msg}`); return true; };
      if (qs.length !== N && fail(`${qs.length} questions, not ${N}`)) break;
      const keys = qs.map(q => norm(q.prompt) + '|' + (q.pic || '')); if (new Set(keys).size !== keys.length && fail('the same question twice')) break;
      if (!L.mix) { if (new Set(qs.map(q => q.f)).size !== qs.length && fail('two questions from one card')) break; }
      else { const n = real.map(x => qs.filter(q => q.lesson === x.id).length); if (Math.min(...n) === 0 && fail('a lesson is left out of the mixed quiz')) break; if (Math.max(...n) - Math.min(...n) > 1 && fail('the mixed quiz is lopsided: ' + n.join(' '))) break;
        if (qs.some((a, i) => qs.some((b, j) => j > i && a.lesson !== b.lesson && a.facts.some(f => b.facts.includes(f)))) && fail('two lessons ask about the same fact in one mixed quiz')) break; }
      if (qs.some(q => q.options.length < 3 || q.options.length > 4 || new Set(q.options.map(norm)).size !== q.options.length || !(q.answer >= 0 && q.answer < q.options.length)) && fail('a question with bad options')) break;
      if (qs.some(q => count(q.prompt) > 14 || count(q.prompt) + count(q.why) + 3 > 25) && fail('a question screen over 25 words')) break;
      if (qs.some(q => q.pic && !picOK(q.pic)) && fail('a question with an unknown picture')) break;
    }
    if (!L.mix) for (let seed = 1; seed <= Math.min(seeds, 100); seed++) {
      const acts = S.trySet(L, seed); let stop = false; const fail = msg => { say(where, `try, seed ${seed}: ${msg}`); stop = true; };
      acts.forEach(a => {
        if (a.kind === 'order') { if (a.items.every((x, i) => x.k === i)) fail('order arrives already in order'); const right = a.items.map((_, i) => i); if (!S.mark(a, right).every(Boolean) || S.mark(a, right.slice().reverse()).every(Boolean)) fail('order is marked wrongly'); }
        else if (a.kind === 'match') { if (a.right.some((x, i) => x.k === i)) fail('a pair arrives side by side'); const g = {}; a.left.forEach(l => { g[l.k] = l.k; }); const sh = {}; a.left.forEach((l, i) => { sh[l.k] = a.left[(i + 1) % a.left.length].k; });
          if (!S.mark(a, g).every(Boolean) || S.mark(a, sh).some(Boolean)) fail('match is marked wrongly'); }
        else { if (a.items.some(it => !(it.right >= 0 && it.right < it.bins.length))) fail('a card with no right box'); const g = a.items.map(it => it.right), sh = a.items.map(it => (it.right + 1) % it.bins.length);
          if (!S.mark(a, g).every(Boolean) || S.mark(a, sh).some(Boolean)) fail(a.kind + ' is marked wrongly'); }
      });
      if (stop) break;
    }
  } catch (err) { say(where, 'the engine stopped: ' + err.message); } }));
  [[3, 3, 3], [5, 4, 2], [8, 8, 3], [10, 10, 3], [8, 6, 1], [8, 7, 2], [10, 5, 0]].forEach(([t, s, st]) => { if (S.stars(s, t) !== st) say('stars', `${s}/${t} should be ${st} stars`); });
  return bad;
}

/* ---------- planted faults: every one must be caught ---------- */
const clone = x => JSON.parse(JSON.stringify(x));
const each = (Ts, fn) => Ts.forEach(T => T.lessons.filter(L => !L.mix).forEach(L => fn(T, L)));
function item(Ts, pred) { let hit = null; each(Ts, (T, L) => L.bank.forEach(e => { const cd = L.cards.find(c => c.id === e.f); if (!hit && cd && pred(e, L, T, cd)) hit = { T, L, e, cd }; })); if (!hit) throw new Error('target missing'); return hit; }
function tryOf(Ts, pred) { let hit = null; each(Ts, (T, L) => L.tries.forEach(t => { if (!hit && pred(t, L, T)) hit = { T, L, t }; })); if (!hit) throw new Error('target missing'); return hit; }
const swap = h => { const a = h.e.a; h.e.a = h.e.w[0]; h.e.w[0] = a; };
const plain = (e, L, T, cd) => !e.pic && cd.src.length === 1 && !MULTI[cd.src[0]] && !(e.src || []).length && T.id !== 'acid' && !FORCES(T.id);
const PLANTS = [
  ['a wrong number in a card answer', 'SOURCE', Ts => { let done = false; each(Ts, (T, L) => L.cards.forEach(cd => { if (!done && /\b14\b/.test(cd.a)) { cd.a = cd.a.replace(/\b14\b/, '15'); done = true; } })); if (!done) throw new Error('target missing'); }],
  ['a wrong number in a why', 'SOURCE', Ts => { const h = item(Ts, e => /\d/.test(e.why)); h.e.why = h.e.why.replace(/\d+/, '99'); }],
  ['an answer that is not in her notes', 'SOURCE', Ts => { item(Ts, plain).e.a = 'It glows in the dark'; }],
  ['a card taken away', 'COVERAGE', Ts => { const n = {}; each(Ts, (T, L) => { L.cards.forEach(cd => cd.src.forEach(f => { n[f] = (n[f] || 0) + 1; })); L.tries.forEach(t => t.src.forEach(f => { n[f] = (n[f] || 0) + 1; })); L.bank.forEach(e => (e.src || []).forEach(f => { n[f] = (n[f] || 0) + 1; })); });
    let done = false; each(Ts, (T, L) => { const cd = L.cards.find(c => c.src.some(f => n[f] === 1)); if (cd && !done) { L.cards = L.cards.filter(c => c !== cd); L.bank = L.bank.filter(e => e.f !== cd.id); done = true; } }); if (!done) throw new Error('target missing'); }],
  ['two options the same', 'SHAPE', Ts => { const h = item(Ts, plain); h.e.w[0] = h.e.a; }],
  ['a wrong answer taken from the card’s own line', 'SHAPE', Ts => { const h = item(Ts, (e, L, T, cd) => plain(e, L, T, cd) && words(line(cd.src[0])).length > words(e.a).length + 1); const a = new Set(words(h.e.a)); h.e.w[0] = words(line(h.cd.src[0])).filter(w => !a.has(w)).slice(-2).join(' '); }],
  ['a card with no question', 'SHAPE', Ts => { const L = Ts[0].lessons[0]; L.bank = L.bank.filter(e => e.f !== L.cards[0].id); }],
  ['a question that is too long', 'LENGTH', Ts => { const h = item(Ts, plain); h.e.q = 'Now think very hard about this and tell me, ' + h.e.q.charAt(0).toLowerCase() + h.e.q.slice(1); }],
  ['a card answer that is too long', 'LENGTH', Ts => { const cd = Ts[0].lessons[0].cards[0]; cd.a = Array(8).fill(cd.a).join(' '); }],
  ['an untrue card marked as true', 'SOURCE', Ts => { const h = tryOf(Ts, (t, L) => L.id === 'h1' && t.kind === 'sort'); h.t.items.find(x => x[2] === NOT).length = 2; }],
  ['an order tile twice', 'SHAPE', Ts => { const h = tryOf(Ts, t => t.kind === 'order'); h.t.items[1] = h.t.items[0]; }],
  ['a why that gives another question away', 'LEAK', Ts => { const L = Ts[1].lessons[0], i = L.bank[0], j = L.bank.find(e => e.f !== i.f); i.why = j.q.replace('?', '') + ' ' + j.a; }],
  ['a wrong gap word that fits', 'SHAPE', Ts => { const h = tryOf(Ts, (t, L) => L.id === 'f1' && t.kind === 'gap'); const x = h.t.items.find(y => y[1][0] === 'pull'); x[1][1] = 'pulls'; }],
  ['a wrong measuring cylinder reading', 'RECOMPUTE', Ts => swap(item(Ts, e => e.pic === 'dg:cyl-18'))],
  ['the wrong letter on the filtration picture', 'RECOMPUTE', Ts => swap(item(Ts, e => e.q === 'Which letter shows the residue?'))],
  ['the wrong name for a lettered part', 'RECOMPUTE', Ts => swap(item(Ts, e => e.q === 'What is the part labelled D?'))],
  ['the wrong kind of solution for a pH number', 'RECOMPUTE', Ts => swap(item(Ts, e => /^A solution has pH \d+\. What is it\?$/.test(e.q)))],
  ['a wrong pH for a named substance', 'RECOMPUTE', Ts => { const h = item(Ts, e => /^Vinegar has pH 4\./.test(e.q)); h.e.q = h.e.q.replace('pH 4', 'pH 5'); }],
  ['a pH card in the wrong box', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'sort' && t.bins.join('/') === 'Acid/Neutral/Alkali' && t.items.some(x => x[0] === 'pH 9')); h.t.items.find(x => x[0] === 'pH 9')[1] = 0; }],
  ['a sting remedy in the wrong box', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'sort' && /bee sting/i.test(t.bins[0])); h.t.items[0][1] = 1 - h.t.items[0][1]; }],
  ['a wrong count of dyes on the chromatogram', 'RECOMPUTE', Ts => swap(item(Ts, e => /^How many dyes are in ink W\?$/.test(e.q)))],
  ['two hazard symbols with their names swapped', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'match' && t.pairs.some(p => ghsKey(p[0]))); const a = h.t.pairs[0][1]; h.t.pairs[0][1] = h.t.pairs[1][1]; h.t.pairs[1][1] = a; }],
  ['a contact force in the non-contact box', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'sort' && t.bins.join('/') === 'Contact/Non-contact'); h.t.items.find(x => x[0] === 'Friction')[1] = 1; }],
  ['two scenes with their forces swapped', 'ROW', Ts => { const h = tryOf(Ts, (t, L) => L.id === 'f3' && t.kind === 'match'); const a = h.t.pairs[0][1]; h.t.pairs[0][1] = h.t.pairs[1][1]; h.t.pairs[1][1] = a; }],
  ['a scene question with another scene’s force', 'ROW', Ts => swap(item(Ts, e => /doormat/.test(e.q)))],
  ['two lessons made to share one fact', 'DRAW', Ts => { const T = Ts[2], f = T.lessons[0].cards[0].src[0]; T.lessons.slice(0, 2).forEach(L => L.cards.forEach(cd => { if (!cd.src.includes(f)) cd.src.push(f); })); }],
  ['a wrong reading from the weight graph', 'RECOMPUTE', Ts => swap(item(Ts, e => e.q === 'Use the graph. What is the weight of a 3 kg mass?'))],
  ['a wrong mass read back from the weight graph', 'RECOMPUTE', Ts => swap(item(Ts, e => e.q === 'Use the graph. Which mass has a weight of 40 N?'))],
  ['a wrong value read from the results table', 'RECOMPUTE', Ts => swap(item(Ts, e => /What force was needed to pull the book\?$/.test(e.q)))],
  ['the wrong object for the biggest force', 'RECOMPUTE', Ts => swap(item(Ts, e => /Which object needed the biggest force\?$/.test(e.q)))],
  ['a wrong difference between two table forces', 'RECOMPUTE', Ts => swap(item(Ts, e => /need than the shoe\?$/.test(e.q)))],
  ['a wrong W = mg answer', 'RECOMPUTE', Ts => swap(item(Ts, e => /^A 7 kg object/.test(e.q)))],
  ['a wrong number in the W = mg working', 'RECOMPUTE', Ts => { item(Ts, e => /^A 12 kg object/.test(e.q)).e.why = 'W = 12 kg × 10 N/kg = 102 N'; }],
  ['a wrong worked example on a card', 'RECOMPUTE', Ts => { let done = false; each(Ts, (T, L) => L.cards.forEach(cd => { if (!done && WMG.test(cd.q)) { cd.a = cd.a.replace('= 50 N', '= 15 N'); done = true; } })); if (!done) throw new Error('target missing'); }],
  ['the W = mg steps with a wrong answer', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'order' && t.items.some(x => /^Substitute/.test(x))); h.t.items[h.t.items.length - 1] = h.t.items[h.t.items.length - 1].replace(/\d+ N$/, '14 N'); }],
  ['a mass matched to the wrong weight', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'match' && t.pairs.some(p => /^\d+ kg$/.test(p[0]))); const a = h.t.pairs[0][1]; h.t.pairs[0][1] = h.t.pairs[1][1]; h.t.pairs[1][1] = a; }],
  ['table forces out of order', 'RECOMPUTE', Ts => { const h = tryOf(Ts, t => t.kind === 'order' && t.items.every(x => /: \d+ N$/.test(x))); const a = h.t.items[0]; h.t.items[0] = h.t.items[1]; h.t.items[1] = a; }],
  ['the steady-speed answer on the speeding-up diagram', 'RECOMPUTE', Ts => swap(item(Ts, e => e.pic === 'dg:fall-fast' && /moving\?$/.test(e.q)))],
  ['the speeding-up answer on the slowing-down diagram', 'RECOMPUTE', Ts => swap(item(Ts, e => e.pic === 'dg:fall-slow' && /moving\?$/.test(e.q)))],
  ['a wrong average of three times', 'RECOMPUTE', Ts => swap(item(Ts, e => /^Times: .* average\?$/.test(e.q)))],
  ['a wrong working for an average', 'RECOMPUTE', Ts => { const h = item(Ts, e => /^Leave out /.test(e.q)); h.e.why = h.e.why.replace('= 2.1 s', '= 2.2 s'); }],
  ['the wrong odd result', 'RECOMPUTE', Ts => swap(item(Ts, e => /^Times: .* odd result\?$/.test(e.q)))],
  ['the wrong parachute named from the table', 'RECOMPUTE', Ts => swap(item(Ts, e => e.pic === 'dg:para-table' && /longest/.test(e.q)))],
  ['the measured variable put in the change box', 'ROW', Ts => { const h = tryOf(Ts, t => t.kind === 'sort' && t.bins[0] === 'Change'); h.t.items.find(x => x[0] === 'The time it takes to fall')[1] = 0; }],
  ['the word teacher', 'SHAPE', Ts => { item(Ts, plain).e.why = 'Ask your teacher.'; }]
];

/* ---------- run ---------- */
const base = check(SCI.TOPICS), baseAll = base.concat(draws(SCI, 400)), sig = b => `${b.kind}|${b.where}|${b.msg}`, baseSig = new Set(baseAll.map(sig));
if (opt('own')) { SCI.TOPICS.forEach(T => T.lessons.filter(L => !L.mix && L.own && L.own.length).forEach(L => console.log(`${T.id}/${L.id}: ${L.own.join(', ')}`))); process.exit(0); }
if (opt('pending')) fs.writeFileSync(opt('pending'), JSON.stringify(base.pending, null, 1));
const kinds = {}; baseAll.forEach(b => { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
const show = baseAll.filter(b => (!opt('kind') || b.kind === opt('kind')) && (!opt('where') || b.where.startsWith(opt('where'))));
show.slice(0, +(opt('max') || 60)).forEach(b => console.log(`[${b.kind}] ${b.where} — ${b.msg}`));
if (show.length > +(opt('max') || 60)) console.log(`… and ${show.length - +(opt('max') || 60)} more`);
let missed = 0; const caught = [];
PLANTS.forEach(([name, kind, plant]) => {
  const Ts = clone(SCI.TOPICS); let res;
  try { plant(Ts); res = check(Ts, { planted: true }).concat(draws(SCI.make(Ts), 60)); } catch (err) { console.log(`CONTROL BROKEN: ${name} — ${err.message}`); missed++; return; }
  if (res.some(b => b.kind === kind && !baseSig.has(sig(b)))) caught.push(name); else { console.log(`CONTROL MISSED: ${name} (expected a ${kind} fault)`); missed++; }
});
const nq = SCI.TOPICS.reduce((n, T) => n + T.lessons.reduce((m, L) => m + (L.bank ? L.bank.length : 0), 0), 0), nc = SCI.TOPICS.reduce((n, T) => n + T.lessons.reduce((m, L) => m + (L.cards ? L.cards.length : 0), 0), 0);
console.log(`\n${Object.keys(FACT).length} lines of the notes, ${nc} cards, ${nq} questions, ${Object.keys(REVIEWED).length} reviewed by hand. Planted faults caught: ${caught.length} of ${PLANTS.length}.`);
console.log('Problems by kind: ' + (Object.keys(kinds).map(k => `${k} ${kinds[k]}`).join(', ') || 'none'));
if (baseAll.length || missed) { console.log(`G1-SCIENCE FAILED: ${baseAll.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-SCIENCE PASSED.');

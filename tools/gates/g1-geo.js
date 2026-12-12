/* G1 for Geography. Run: node tools/gates/g1-geo.js   (--quick for a short run)
   The judge is separate from the content: it opens Anya's Geography notes afresh (the Word file, its own reading of word/document.xml),
   keeps its OWN list of the names printed on her maps (typed from her photos, never from the build), and checks js/geo.js against them.
   From the build folder it takes only proofs.json: for each question, the two pieces of her notes that must sit on ONE line of them.
   1 PROOF     every question's proof is on one line of her notes; the right answer's words are on that line; no wrong answer is in the quote
   2 WORDS     every answer she is shown (card backs, hooks, right answers, why lines, Try it tiles) uses only words from her notes or maps
   3 PICTURES  every picture question's answer is the name on her map for that picture; the file exists, is in sw.js, and is credited
   4 TABLE     the population sums are worked out again from her table
   5 COVERAGE  every key word and every map name from her notes is on a card and in a question; every map name is in a Try it
   6 SHAPE     one right answer, no doubles, the app's word limits, picture answers 26 characters at most
   7 DRAWS     hundreds of quizzes and Try its: right size, nothing gives another away, every tap has its place on the map
   8 PRIVATE   none of the private words
   9 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const QUICK = process.argv.includes('--quick'), MAXS = QUICK ? 40 : 300;
const ROOT = path.join(__dirname, '..', '..');
const BUILD = path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App');
const DOC = process.env.GEO_NOTES || path.join(BUILD, 'Geography', 'Anya_Geography_Final.docx');
const PROOFS_F = path.join(BUILD, '_build', 'geography', 'proofs.json');
const stop = m => { console.error('G1-GEO CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(DOC)) stop('her Geography notes were not found at ' + DOC);
if (!fs.existsSync(PROOFS_F)) stop('proofs.json was not found at ' + PROOFS_F);
let XML = ''; try { XML = execFileSync('unzip', ['-p', DOC, 'word/document.xml'], { maxBuffer: 1 << 26 }).toString(); } catch (e) { stop('the Word file would not open'); }
const un = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const textOf = x => un((x.match(/<w:t[ >][^<]*<\/w:t>|<w:t>[^<]*<\/w:t>|<w:br\/>|<\/w:p>/g) || []).map(t => t[1] === '/' || t.startsWith('<w:br') ? ' ' : t.replace(/<[^>]+>/g, '')).join(''));
/* a table row is one line; every other paragraph is one line */
const LINES = [];
XML.split(/(<w:tbl>[\s\S]*?<\/w:tbl>)/).forEach(part => {
  if (part.startsWith('<w:tbl>')) (part.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || []).forEach(r => LINES.push(textOf(r)));
  else (part.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).forEach(p => LINES.push(textOf(p)));
});
const norm = s => String(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const SRC = LINES.map(norm).filter(Boolean);
if (SRC.length < 100) stop('her notes read as only ' + SRC.length + ' lines');
const need = t => { if (!SRC.some(l => l.includes(norm(t)))) stop('her notes no longer have "' + t + '". They have changed: read them again.'); return t; };

/* ================= the gate's own tables ================= */
/* names printed on the maps in her notes and workbook (typed from the photos) */
const MAPS = {
  continent: ['North America', 'South America', 'Europe', 'Africa', 'Asia', 'Australia', 'Antarctica'],
  ocean: ['Pacific Ocean', 'Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Southern Ocean'],
  nation: ['England', 'Scotland', 'Wales', 'Northern Ireland', 'Republic of Ireland'],
  county: ['Derry', 'Antrim', 'Tyrone', 'Fermanagh', 'Armagh', 'Down'],
  town: ['Derry', 'Omagh', 'Enniskillen', 'Antrim', 'Belfast', 'Armagh', 'Newry'],
  europe: ['UK', 'France', 'Spain', 'Germany', 'Italy', 'Poland', 'Ukraine', 'Norway', 'Sweden', 'Finland'],
  mountain: ['Sperrin Mountains', 'Antrim Mountains', 'Mourne Mountains', 'Slieve Gullion'],
  river: ['River Bann', 'River Foyle', 'River Lagan'],
  lough: ['Lough Neagh', 'Lower Lough Erne', 'Upper Lough Erne'],
  basin: ['Source', 'Mouth', 'Confluence', 'Tributary', 'Watershed'],
  compass: ['North', 'East', 'South', 'West'] };
const slug = (set, n) => set + '-' + (set === 'nation' ? { England: 'england', Scotland: 'scotland', Wales: 'wales', 'Northern Ireland': 'ni', 'Republic of Ireland': 'roi' }[n]
  : n.toLowerCase().replace(/ ocean$| mountains$|^river |^slieve /g, '').replace(/^lough |(?<=r) lough/g, '').replace(/ /g, '-'));
const PICNAME = { 'uk': 'The UK', 'great-britain': 'Great Britain', 'british-isles': 'The British Isles' };
Object.keys(MAPS).forEach(set => MAPS[set].forEach(n => { PICNAME[slug(set, n)] = n; }));
const TAPMAP = { continents: MAPS.continent, oceans: MAPS.ocean, nations: MAPS.nation, counties: MAPS.county, towns: MAPS.town, europe: MAPS.europe,
  physical: MAPS.mountain.concat(MAPS.river, MAPS.lough), basin: MAPS.basin };
/* the key words of her notes: each must still be there, and each must be taught and asked */
const TERMS = ['Physical Geography', 'Human Geography', 'Environmental Geography', 'North', 'South', 'East', 'West', 'headings and units', 'largest continent', 'smallest continent', 'Equator',
  'largest ocean', 'smallest ocean', 'British Isles', 'United Kingdom', 'Great Britain', 'Republic of Ireland', 'Weather', 'Climate', 'Atmosphere', 'further from the Equator', 'high land',
  'North Atlantic Drift', 'equable climate', 'prevailing winds', 'windward', 'leeward', 'south-west', 'Immigrant', 'Emigrant', 'Push factor', 'Pull factor', 'Population density', 'Many people per km',
  'Few people per km', 'coalfields', 'Scottish Highlands', 'Urban', 'Rural', 'Access to shops', 'More modes of transport', 'Close to a range of schools', 'More job opportunities', 'Restaurants and coffee shops',
  'water cycle', 'Evaporation', 'Condensation', 'Precipitation', 'Surface runoff', 'Infiltration', 'Throughflow', 'Groundwater', 'Water table', 'Impermeable rock', 'Drainage basin', 'Source', 'Mouth',
  'Watershed', 'Confluence', 'Tributary', 'Valley', 'Estuary', 'Floodplain'].map(need);
const TERMSAY = { 'physical geography': 'physical', 'human geography': 'human', 'environmental geography': 'environmental', 'united kingdom': 'uk' };
/* her population table, read here */
const POP = {}; ['England', 'Scotland', 'Wales', 'Northern Ireland'].forEach(n => { const l = SRC.find(x => new RegExp('^' + n.toLowerCase() + '\\s*[\\d.]+$').test(x.replace(/\s+/g, ' '))) || SRC.find(x => x.startsWith(n.toLowerCase()) && /\d/.test(x) && x.length < 40);
  if (!l) stop('the population of ' + n + ' was not found in her table'); POP[n] = parseFloat(l.match(/[\d.]+\s*$/)[0]); });
/* words that are not in her notes but only join her words together, each one read and allowed here by hand */
const GLUE = ('this that these those with from they them then than there their what when where which your into have does also each both more most many some very just only about called means mean made make makes ' +
  'part parts side sides area areas place places line lines first next last after before again back down over under near here will would their name names thing things kind kinds type types ' +
  'county country countries nation nations settlement settlements town towns city cities ocean oceans continent continents river rivers lough loughs mountain mountains island islands world ' +
  'million people person number numbers table tables notes reason reasons example examples answer step steps stage stages million biggest bigger smaller ' +
  'colder warmer cooler wetter drier higher lower flatter warm cold cool rain rains falls fall water moves move goes turns turn start starts ends meet meets joins join live lives leave leaves ' +
  'true false right wrong north south east west left down orange contains').split(' ');
const OWNWORDS = ['fat dad', 'i for in', 'e for exit'];   /* the memory hooks that are ours, not hers: told to Dad */

const load = () => { try { delete require.cache[require.resolve(path.join(ROOT, 'js', 'geo.js'))]; return require(path.join(ROOT, 'js', 'geo.js')); } catch (e) { return null; } };
const GEO0 = load();
const PROOFS = JSON.parse(fs.readFileSync(PROOFS_F, 'utf8'));
let PRIV = null; try { PRIV = fs.readFileSync(path.join(BUILD, '_build', 'geography', 'PRIVATE_WORDS.txt'), 'utf8').split('\n').map(w => w.trim()).filter(Boolean); } catch (e) {}
const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const CRED = fs.existsSync(path.join(ROOT, 'img', 'geo', 'CREDITS.md')) ? fs.readFileSync(path.join(ROOT, 'img', 'geo', 'CREDITS.md'), 'utf8') : '';

const VOCAB = new Set(); const addW = s => norm(s).split(/[^a-z0-9²'-]+/).forEach(w => { if (w) { VOCAB.add(w); w.split('-').forEach(x => VOCAB.add(x)); } });
SRC.forEach(addW); Object.values(MAPS).forEach(xs => xs.forEach(addW)); GLUE.forEach(w => VOCAB.add(w)); Object.values(PICNAME).forEach(addW);
const strip = w => [w, w.replace(/'s$/, ''), w.replace(/s$/, ''), w.replace(/es$/, ''), w + 's', w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ed$/, ''), w.replace(/d$/, '')];
const known = w => strip(w).some(x => VOCAB.has(x));
const words = s => norm(s).split(/[^a-z0-9²'-]+/).filter(w => w.length >= 4 && !/^[\d.]+$/.test(w));
const wc = s => String(s).trim().split(/\s+/).length;

function check(G, P) {
  const F = [], D = G.DATA, ALL = []; G.TOPICS.forEach(T => T.lessons.forEach(L => ALL.push([T, L])));
  const newWords = (where, s) => { if (OWNWORDS.some(o => norm(s).includes(o))) return; const bad = words(s).filter(w => !known(w)); if (bad.length) F.push(`words: ${where} uses "${bad.join(', ')}", not in her notes: "${s}"`); };
  const taught = new Set(), asked = new Set(), tapped = new Set(), picAsked = new Set(), picShown = new Set();
  const note = (set, s) => { const n = norm(s); TERMS.forEach(t => { const k = norm(t); if (n.includes(k) || (TERMSAY[k] && new RegExp('\\b' + TERMSAY[k] + '\\b').test(n))) set.add(k); }); };
  ALL.forEach(([T, L]) => {
    if (L.mix || L.draw) return;
    (L.cards || []).forEach((c, i) => {
      const w = `${L.id} card ${i + 1}`;
      newWords(w + ' back', c.a); if (c.hook) newWords(w + ' hook', c.hook);
      note(taught, c.q + ' ' + c.a + ' ' + (c.hook || ''));
      if (wc(c.q) > 14) F.push(`length: ${w} question is over 14 words`); if (wc(c.a) > 18) F.push(`length: ${w} answer is over 18 words`);
      [c.pic, c.qpic].forEach(p => { if (p && /^geo:/.test(p)) { const k = p.slice(4); picShown.add(k); if (!fs.existsSync(path.join(ROOT, 'img', 'geo', k + '.svg'))) F.push(`pictures: ${w} wants img/geo/${k}.svg, which is not there`); } });
      const k = c.qpic && c.qpic.slice(4);
      if (k && PICNAME[k] && /orange/.test(c.q) && !norm(c.a).includes(norm(PICNAME[k]).replace(/^the /, ''))) F.push(`pictures: ${w} shows ${k} but answers "${c.a}"`);
      if (c.qpic && /orange/.test(c.q) && !PICNAME[k]) F.push(`pictures: ${w} asks about an orange part on ${k}, which has none`);
    });
    (L.qbank || []).forEach((q, i) => {
      const w = `${L.id} question ${i + 1}`, right = q.options[0], pr = P[L.id + ':' + i];
      note(asked, q.prompt + ' ' + right + ' ' + q.why);
      newWords(w + ' right answer', right); newWords(w + ' why line', q.why);
      if (new Set(q.options.map(norm)).size !== q.options.length) F.push(`shape: ${w} has the same answer twice`);
      if (q.options.length < 2 || q.options.length > 4) F.push(`shape: ${w} has ${q.options.length} answers`);
      if (wc(q.prompt) > 16) F.push(`length: ${w} is over 16 words`); if (wc(q.why) > 20) F.push(`length: ${w} why line is over 20 words`);
      q.options.forEach(o => { if (o.length > 50) F.push(`length: ${w} answer "${o}" is over 50 characters`); if (q.pic && o.length > 26) F.push(`length: ${w} picture answer "${o}" is over 26 characters`); });
      if (q.hk && !D.qhelp[q.hk]) F.push(`shape: ${w} has no help line for "${q.hk}"`);
      if (!pr || !pr.p || !pr.p.length) { F.push(`proof: ${w} has no proof`); return; }
      const lines = [];
      pr.p.forEach(([a, t]) => {
        if (a === 'MAP') { if (!q.pic) F.push(`proof: ${w} says MAP but has no picture`); return; }
        const l = SRC.find(x => x.includes(norm(a)) && x.includes(norm(t)));
        if (!l) F.push(`proof: ${w}: "${a}" and "${t}" are not together on one line of her notes`); else lines.push(l);
        q.options.slice(1).forEach(o => { if (!pr.free && norm(t).includes(norm(o).replace(/^(the|an|a) /, ''))) F.push(`proof: ${w}: the wrong answer "${o}" is inside its own proof`); });
      });
      if (q.pic) {
        const k = q.pic.replace(/^geo:/, ''); picAsked.add(k);
        if (!fs.existsSync(path.join(ROOT, 'img', 'geo', k + '.svg'))) F.push(`pictures: ${w} wants img/geo/${k}.svg, which is not there`);
        if (k === 'table') return;
        if (!PICNAME[k]) F.push(`pictures: ${w} uses ${k}, which has no name on her maps`);
        else if (norm(right) !== norm(PICNAME[k])) F.push(`pictures: ${w} shows ${k} (${PICNAME[k]}) but its right answer is "${right}"`);
        const set = Object.keys(MAPS).find(s => MAPS[s].includes(PICNAME[k]) && k.startsWith(s));
        if (set) q.options.slice(1).forEach(o => { if (!Object.values(MAPS).some(xs => xs.includes(o))) F.push(`pictures: ${w}: the wrong answer "${o}" is not a name from her maps`); });
      } else if (lines.length) {   /* the right answer's own words must be on its line of her notes, always */
        const bad = words(right).filter(x => !lines.some(l => strip(x).some(y => l.includes(y))) && !GLUE.includes(x));
        if (bad.length) F.push(`proof: ${w}: the right answer "${right}" has "${bad.join(', ')}", not on its line of her notes`);
      }
    });
    /* the table sums, worked out here */
    (L.qbank || []).forEach((q, i) => {
      const w = `${L.id} question ${i + 1}`; let m;
      if (q.pic !== 'geo:table') return;
      const ns = Object.keys(POP).sort((a, b) => b.length - a.length);
      const val = n => POP[n].toFixed(1) + ' million';
      if (/largest/.test(q.prompt)) { const want = ns.slice().sort((a, b) => POP[b] - POP[a])[0]; if (q.options[0] !== want) F.push(`table: ${w} should answer ${want}`); }
      else if (/smallest/.test(q.prompt)) { const want = ns.slice().sort((a, b) => POP[a] - POP[b])[0]; if (q.options[0] !== want) F.push(`table: ${w} should answer ${want}`); }
      else if ((m = q.prompt.match(/population of (.+)\?/))) { if (!POP[m[1]] || q.options[0] !== val(m[1])) F.push(`table: ${w} should answer ${POP[m[1]]} million`); }
      else if ((m = q.prompt.match(/has (.+) than (.+)\?/))) { const d = (POP[m[1]] - POP[m[2]]).toFixed(1); if (!(POP[m[1]] > POP[m[2]]) || q.options[0] !== d + ' million') F.push(`table: ${w} should answer ${d} million`);
        if (!q.why.includes(`${POP[m[1]].toFixed(1)} − ${POP[m[2]].toFixed(1)} = ${d}`)) F.push(`table: ${w} why line does not show ${POP[m[1]]} − ${POP[m[2]]} = ${d}`); }
      else F.push(`table: ${w} is a kind of table question this gate cannot work out`);
    });
    (L.tries || []).forEach((t, i) => {
      const w = `${L.id} try ${i + 1}`;
      if (wc(t.job) > 12) F.push(`length: ${w} job line is over 12 words`); if (!t.clue || wc(t.clue) > 14) F.push(`length: ${w} clue is missing or over 14 words`);
      if (t.kind === 'match') t.pairs.forEach(p => { newWords(w, p[0] + ' ' + p[1]); note(taught, p[0]); });
      else if (t.kind === 'order') t.items.forEach(x => newWords(w, x));
      else if (t.kind === 'sort') { t.items.forEach(x => { newWords(w, x[0]); if (!(x[1] >= 0 && x[1] < t.bins.length)) F.push(`shape: ${w} "${x[0]}" has no box`); Object.values(MAPS).forEach(xs => xs.forEach(n => { if (norm(n).includes(norm(x[0]))) tapped.add(n); })); }); }
      else if (t.kind === 'gap') t.items.forEach(x => { if (!x[0].includes('___')) F.push(`shape: ${w} "${x[0]}" has no gap`); const full = x[0].replace('___', x[1][0]); newWords(w, full);
        const body = norm(full).replace(/^[a-z ]+: /, '').replace(/\.$/, '');
        if (!SRC.some(l => l.includes(body)) && !SRC.some(l => words(full).every(y => strip(y).some(z => l.includes(z))))) F.push(`proof: ${w}: "${full}" is not a line of her notes`);
        if (new Set(x[1]).size !== x[1].length) F.push(`shape: ${w} has the same word twice`); })
      else if (t.kind === 'tap') {
        const M = D.maps[t.map], own = TAPMAP[t.map];
        if (!M || !own) { F.push(`tap: ${w} uses the map "${t.map}", which is not there`); return; }
        if (M.regs.map(r => r.n).sort().join('|') !== own.slice().sort().join('|')) F.push(`tap: the map "${t.map}" does not have exactly the names on her map`);
        t.items.forEach(n => { if (!own.includes(n)) F.push(`tap: ${w} asks for "${n}", which is not on her map`); tapped.add(n); });
        const dots = M.regs.filter(r => r.dot);
        dots.forEach((a, x) => dots.slice(x + 1).forEach(b => { if (Math.hypot(a.dot[0] - b.dot[0], a.dot[1] - b.dot[1]) < 44) F.push(`tap: on "${t.map}" the dots for ${a.n} and ${b.n} are too close to tap`); }));
      } else F.push(`shape: ${w} is a kind this gate does not know: ${t.kind}`);
    });
  });
  /* coverage */
  TERMS.forEach(t => { const k = norm(t); if (!taught.has(k)) F.push(`coverage: "${t}" from her notes is on no card`); if (!asked.has(k)) F.push(`coverage: "${t}" from her notes is in no question`); });
  Object.keys(PICNAME).forEach(k => { if (/^compass/.test(k) ? false : !picAsked.has(k)) F.push(`coverage: no question shows ${k} (${PICNAME[k]})`); if (!picShown.has(k) && !/^compass/.test(k)) F.push(`coverage: no card shows ${k} (${PICNAME[k]})`); });
  MAPS.compass.forEach(n => { if (!picAsked.has('compass-' + n.toLowerCase())) F.push(`coverage: no question shows the compass pointing ${n}`); });
  Object.keys(TAPMAP).forEach(m => TAPMAP[m].forEach(n => { if (!tapped.has(n)) F.push(`coverage: "${n}" is in no Try it`); }));
  /* pictures in sw.js and credited */
  new Set([...picAsked, ...picShown]).forEach(k => { if (!SW.includes(`img/geo/${k}.svg`)) F.push(`pictures: img/geo/${k}.svg is not in sw.js`); });
  if (!/Natural Earth/.test(CRED) || !/OpenStreetMap contributors/.test(CRED)) F.push('pictures: img/geo/CREDITS.md must credit Natural Earth and OpenStreetMap contributors');
  /* draws */
  ALL.forEach(([T, L]) => {
    for (let s = 1; s <= MAXS; s++) {
      const qs = G.quizSet(T.id, L, s);
      if (qs.length !== G.quizN(L)) { F.push(`draws: ${L.id} quiz came out with ${qs.length} questions, not ${G.quizN(L)} (seed ${s})`); break; }
      const bad = qs.find(q => q.answer < 0 || q.options.length < 2);
      if (bad) { F.push(`draws: ${L.id} quiz has a question with no right answer`); break; }
      const seen = new Set(); let dup = null; qs.forEach(q => { const k = q.prompt + '|' + q.options[q.answer]; if (seen.has(k)) dup = k; seen.add(k); });
      if (dup) { F.push(`draws: ${L.id} quiz asks "${dup}" twice (seed ${s})`); break; }
      if (L.tries) { let stopNow = false; G.trySet(L, s).forEach(a => {
        if (stopNow) return;
        if (a.kind === 'tap' && (a.items.some(it => it.right < 0) || a.items.length < 3)) { F.push(`draws: ${L.id} tap has a name with no place on the map`); stopNow = true; }
        if (a.kind === 'order' && a.items.every((x, i) => x.k === i)) { F.push(`draws: ${L.id} order comes already solved`); stopNow = true; }
        if ((a.kind === 'sort' || a.kind === 'gap') && a.items.some(it => !(it.right >= 0))) { F.push(`draws: ${L.id} ${a.kind} has an item with no right box`); stopNow = true; }
      }); if (stopNow) break; }
    }
  });
  /* private */
  if (!PRIV || !PRIV.length) F.push('privacy: PRIVATE_WORDS.txt is missing or empty'); else { const all = JSON.stringify({ t: D.topics, q: D.qhelp }).toLowerCase(); PRIV.forEach(p => { if (all.includes(p.toLowerCase())) F.push(`privacy: the private word "${p}" is in the lessons`); }); }
  return F;
}

if (!GEO0) { console.log('G1-GEO FAILED: js/geo.js is missing or does not load.'); process.exit(1); }
const base = check(GEO0, PROOFS);
const nq = GEO0.TOPICS.reduce((n, T) => n + T.lessons.reduce((m, L) => m + (L.qbank || []).length, 0), 0);
console.log(`G1-GEO: ${SRC.length} lines of her notes read; ${GEO0.TOPICS.reduce((n, T) => n + T.lessons.length, 0)} lessons, ${nq} questions, ${MAXS} draws each.`);
base.slice(0, 60).forEach(f => console.log('✗ ' + f)); if (base.length > 60) console.log(`… and ${base.length - 60} more`);
if (!base.length) console.log('✓ proof, words, pictures, table, coverage, shape, draws, private words');

const clone = x => JSON.parse(JSON.stringify(x));
const L_ = (D, id) => { for (const T of D.topics) for (const L of T.lessons) if (L.id === id) return L; };
const PLANTS = [
  ['a picture question with the wrong county as its answer', D => { const q = L_(D, 'gw6').qbank[0]; q.options = [q.options[1], q.options[0], q.options[2], q.options[3]]; }, /pictures:/],
  ['a definition with the wrong word as its answer', D => { const q = L_(D, 'gu2').qbank[0]; q.options = [q.options[1], q.options[0], q.options[2]]; }, /proof:/],
  ['a fact that is not in her notes (the largest ocean is the Atlantic)', D => { const q = L_(D, 'gw4').qbank[5]; q.options = ['Atlantic Ocean', 'Pacific Ocean', 'Indian Ocean']; }, /proof:/],
  ['a card with a made-up fact', D => { L_(D, 'gu2').cards[0].a = 'The temperature measured by a thermometer.'; }, /words:/],
  ['a wrong sum from the table', D => { const q = L_(D, 'gw2').qbank.find(x => /more people has England than Scotland/.test(x.prompt)); q.options = ['50.8 million', '50.3 million', '61.3 million']; }, /table:/],
  ['a card that names the wrong continent for its picture', D => { L_(D, 'gw3').cards[1].a = 'South America.'; }, /pictures:/],
  ['a key word dropped from the cards', D => { const L = L_(D, 'gr2'); L.cards = L.cards.filter(c => !/water table/i.test(c.q + c.a)); L.tries[0].pairs = L.tries[0].pairs.filter(p => p[0] !== 'Water table'); }, /coverage: "Water table"/],
  ['a map name that is asked nowhere', D => { const L = L_(D, 'gw7'); L.qbank = L.qbank.filter(q => q.options[0] !== 'Omagh'); L.quiz = 6; }, /coverage: no question shows town-omagh/],
  ['a tap for a place that is not on her map', D => { L_(D, 'gw6').tries[0].items[0] = 'Donegal'; }, /tap:/],
  ['a map with a name changed', D => { D.maps.europe.regs[1].n = 'Belgium'; }, /tap:|draws:/],
  ['the same answer twice', D => { const q = L_(D, 'gu4').qbank[0]; q.options[2] = q.options[1]; }, /shape:/],
  ['a quiz longer than its questions', D => { L_(D, 'gw7').quiz = 9; }, /draws:/],
  ['a question with no proof', (D, P) => { delete P['gr1:0']; }, /proof: gr1 question 1 has no proof/],
  ['a proof that is not in her notes', (D, P) => { P['gr3:5'].p = [['Source', 'The end of the river']]; }, /proof:/],
  ['a missing word filled wrongly', D => { L_(D, 'gu4').tries[1].items[0][1] = ['leeward', 'windward', 'ocean']; }, /proof:/],
  ['a private word in a lesson', D => { L_(D, 'gw7').cards[0].hook = 'Near ' + ((PRIV || [])[PRIV ? PRIV.length - 1 : 0] || '') + '.'; }, /privacy:/],
  ['a picture that does not exist', D => { L_(D, 'gw9').qbank[0].pic = 'geo:europe-belgium'; }, /pictures:/],
  ['a question that is too long', D => { L_(D, 'gu1').qbank[3].prompt = 'Which one of these three names is the one that means a country that is made up of four nations?'; }, /length:/],
];
let missed = 0;
PLANTS.forEach(([name, plant, re]) => {
  let api, P = clone(PROOFS);
  try { const D = clone(GEO0.DATA); plant(D, P); api = GEO0.make(D); } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  const got = check(api, P).filter(f => re.test(f));
  if (!got.length) { console.log(`✗ control NOT caught: ${name}`); missed++; }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base.length || missed) { console.log(`G1-GEO FAILED: ${base.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-GEO PASSED');

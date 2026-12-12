/* G1 for History. Run: node tools/gates/g1-hist.js   (--quick for a short run)
   The judge is separate from the content: it opens Anya's History notes afresh (the Word file, its own reading of word/document.xml),
   keeps its OWN lists (key words, people, dates, the two armies) and checks js/hist.js against them.
   From the build folder it takes only proofs.json: for each question, the two pieces of her notes that must sit on ONE line of them.
   1 PROOF     every question's proof is on one line of her notes; the right answer's words and the prompt's numbers are on that line; no wrong answer is in the quote
   2 REAL      her rule: every answer she can pick or place is a real item from her notes. No true/false, no spot-the-mistake, nothing made up
   3 CARDS     every sentence on a card back uses the words and numbers of one line of her notes
   4 TRIES     pairs sit on one line; a filled gap is a line of her notes; orders follow her notes; sorted items sit with their heading; typed answers fit their question
   5 CENTURY   every century is worked out again
   6 COVERAGE  every key word, person, date, time and factor from her notes is on a card and in a question
   7 SHAPE     one right answer, no doubles, the app's word limits
   8 DRAWS     hundreds of quizzes and Try its: right size, nothing asked twice, each typed answer marks right, another answer marks wrong
   9 PRIVATE   none of the private words
   10 CONTROLS faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const QUICK = process.argv.includes('--quick'), MAXS = QUICK ? 40 : 300;
const ROOT = path.join(__dirname, '..', '..');
const BUILD = path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App');
const DOC = process.env.HIST_NOTES || path.join(BUILD, 'History', 'Year_8_History_Revision_Notes.docx');
const PROOFS_F = path.join(BUILD, '_build', 'history', 'proofs.json');
const stop = m => { console.error('G1-HIST CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(DOC)) stop('her History notes were not found at ' + DOC);
if (!fs.existsSync(PROOFS_F)) stop('proofs.json was not found at ' + PROOFS_F);
let XML = ''; try { XML = execFileSync('unzip', ['-p', DOC, 'word/document.xml'], { maxBuffer: 1 << 26 }).toString(); } catch (e) { stop('the Word file would not open'); }
const un = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const textOf = x => un((x.match(/<w:t[ >][^<]*<\/w:t>|<w:t>[^<]*<\/w:t>|<w:br\/>|<\/w:p>/g) || []).map(t => t[1] === '/' || t.startsWith('<w:br') ? ' ' : t.replace(/<[^>]+>/g, '')).join(''));
/* a table row is one line, its cells joined by " | "; every other paragraph is one line */
const LINES = [];
XML.split(/(<w:tbl>[\s\S]*?<\/w:tbl>)/).forEach(part => {
  if (part.startsWith('<w:tbl>')) (part.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || []).forEach(r => LINES.push((r.match(/<w:tc[ >][\s\S]*?<\/w:tc>/g) || []).map(c => textOf(c).replace(/\s+/g, ' ').trim()).join(' | ')));
  else (part.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).forEach(p => LINES.push(textOf(p)));
});
const norm = s => String(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const SRC = LINES.map(norm).filter(Boolean);
if (SRC.length < 100) stop('her notes read as only ' + SRC.length + ' lines');
const ALLSRC = SRC.join('\n');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* "has": the piece is in the text as whole words, not as part of a longer word or number */
const has = (text, piece) => { const p = norm(piece); if (!p) return false; return new RegExp('(^|[^a-z0-9])' + esc(p) + '($|[^a-z0-9])').test(text); };
const inNotes = t => SRC.some(l => has(l, t));
/* side by side: on one line with at most a few joining words between them */
const at = (l, p) => { const m = new RegExp('(^|[^a-z0-9])' + esc(norm(p)) + '($|[^a-z0-9])').exec(l); return m ? m.index + m[1].length : -1; };
const next = (a, b) => SRC.some(l => { const i = at(l, a), j = at(l, b); if (i < 0 || j < 0) return false; const gap = j - (i + norm(a).length); return gap >= 0 && gap <= 12; });
const need = t => { if (!inNotes(t)) stop('her notes no longer have "' + t + '". They have changed: read them again.'); return t; };
const toks = s => norm(s).replace(/(\d),(\d{3})/g, '$1$2').replace(/'s\b/g, '').match(/[a-z0-9æ]+(?:[.'–-][a-z0-9]+)*/g) || [];
const LTOK = SRC.map(l => new Set(toks(l)));
const wc = s => String(s).trim().split(/\s+/).filter(Boolean).length;
const nth = n => n + (n % 100 >= 10 && n % 100 <= 20 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
const century = y => Math.ceil(y / 100);

/* ================= the gate's own lists, typed from her notes ================= */
const TERMS = ['Cause', 'Consequence', 'Bias', 'Chronology', 'Timeline', 'Legend', 'Primary source', 'Secondary source', 'AD', 'BC', 'Decade', 'Century', 'Millennium', 'Anachronism'].map(need);
const PEOPLE = ['Edward the Confessor', 'Harold Godwinson', 'William of Normandy', 'Harald Hardrada', 'Edgar Ætheling', 'Tostig', 'Leofwine', 'Gyrth', 'Witan', 'Pope', 'Vikings', 'Northmen'].map(need);
const DATES = ['1035', '5 January', '6 January', 'June', 'August', '18 September', '20 September', '25 September', '27–29 September', '6 October', '11 October', '14 October', '10th', '1320', '1188'].map(need);
const TIMES = ['2.30 am', '7 am', '11 am', '12.30 pm', '1.30 pm', '4.30 pm', '5.15 pm'].map(need);
const FACTORS = ['Leadership / skill', 'Luck', 'Mistakes', 'Tactics', 'Weapons / soldiers'].map(need);
const ARMY = { Saxons: ['Housecarls', 'Fyrd', 'Shield wall'], Normans: ['Knights', 'Cavalry', 'Infantry', 'Archers'] };
Object.values(ARMY).forEach(xs => xs.forEach(need));
const OTHER = ['Helped', 'Founded', 'Raised', 'Inspired', 'Missionaries of Charity', 'Normandy', 'Fulford', 'Stamford Bridge', 'Hastings', 'Senlac Hill', '250', '365', '366', 'feigned', 'Quote from the source', 'own knowledge', 'brother-in-law', 'harvest'].map(need);
const COVER = [].concat(TERMS, PEOPLE, DATES, TIMES, FACTORS, ARMY.Saxons, ARMY.Normans, OTHER);
/* the armies table: its heading row, then one row for each pair of key words; column 1 is Harold's Saxons, column 2 William's Normans */
const ARMY_AT = SRC.findIndex(l => l.startsWith('saxons (harold) | normans (william)')); if (ARMY_AT < 0) stop('the two armies table was not found in her notes');
const armySide = w => { for (let i = ARMY_AT + 1; i <= ARMY_AT + 3; i++) { const c = SRC[i].split(' | '); for (let k = 0; k < c.length; k++) if (has(c[k], w)) return k; } return -1; };
Object.keys(ARMY).forEach((side, k) => ARMY[side].forEach(w => { if (armySide(w) !== k) stop('her notes no longer put ' + w + ' with the ' + side); }));
/* card sentences that are not her notes word for word, read and passed by hand. Nothing else may be new. */
const HAND = [
  'Harold with an O is English.', 'Harald with an A is Norwegian.',          /* memory hook, told to Dad */
  'No.',                                                                     /* "Do the sources agree?" No. The accounts disagree. */
  'Helped, Founded, Raised, Inspired.',                                      /* the four memory words, one from each row */
  'Leadership / skill, Luck, Mistakes, Tactics, Weapons / soldiers.',         /* the five factor names, one from each row */
  'Harold Godwinson, William of Normandy, Harald Hardrada and Edgar Ætheling.', /* the four contenders, one from each row */
  'Luck, mistakes and tactics.',
  'The years 1–100 are the 1st century.',
  'The Saxons (Harold).', 'The Normans (William).',
  'Saxons (Harold): housecarls, fyrd and the shield wall.', 'Normans (William): knights / cavalry, infantry and archers.', /* column 1 and column 2 of her armies table; the gate checks each word's side itself */
].map(norm);
const BANNED = /\btrue or false\b|\bfalse\b|\bmistake in\b|\bspot the\b|\bincorrect\b|\bodd one out\b|\bwhich is wrong\b|\bnot true\b|\bwrong one\b|\bwrong answer\b/i;
const STOPW = new Set(('which what when where whom whose does that this with from were they them their there have been each time type name many much after than then just were will your around nearly actually answer').split(' '));

let HIST0 = null; try { HIST0 = require(path.join(ROOT, 'js', 'hist.js')); } catch (e) {}
const PROOFS = JSON.parse(fs.readFileSync(PROOFS_F, 'utf8'));
let PRIV = null; try { PRIV = fs.readFileSync(path.join(BUILD, '_build', 'history', 'PRIVATE_WORDS.txt'), 'utf8').split('\n').map(w => w.trim()).filter(Boolean); } catch (e) {}

const lineWith = t => SRC.map((l, i) => (l.includes(norm(t)) ? i : -1)).filter(i => i >= 0);
const sentences = s => String(s).split(/(?<=[.!?])\s+(?=[A-Z“])/).map(x => x.trim()).filter(Boolean);
/* the words that carry the fact: every number, and every word of four letters or more */
const content = s => toks(s).filter(w => (/\d/.test(w) || w.length >= 4) && w !== 'they' && w !== 'term');   /* 'The term is …' is a frame, not a fact */
const fits = (sentence, extra) => { const c = content(sentence).filter(w => !(extra || []).includes(w)); return LTOK.map((set, i) => (c.every(w => set.has(w)) ? i : -1)).filter(i => i >= 0); };

function check(H, P) {
  const F = [], D = H.DATA, taught = [], asked = [];
  const real = (w, what, t) => { if (!inNotes(t)) F.push(`real: ${w}: ${what} "${t}" is not in her notes`); };
  const ALL = []; D.topics.forEach(T => T.lessons.forEach(L => ALL.push([T, L])));
  ALL.forEach(([T, L]) => {
    if (!L.qbank) return;
    /* ---- cards ---- */
    if (!(L.cards.length >= 5 && L.cards.length <= 8)) F.push(`shape: ${L.id} has ${L.cards.length} cards (5 to 8)`);
    L.cards.forEach((c, i) => {
      const w = `${L.id} card ${i + 1}`;
      if (wc(c.q) > 14) F.push(`length: ${w} question is over 14 words`); if (wc(c.a) > 18) F.push(`length: ${w} answer is over 18 words`); if (c.hook && wc(c.hook) > 14) F.push(`length: ${w} hook is over 14 words`);
      if (wc(c.q) + wc(c.a) + wc(c.hook || '') > 40) F.push(`length: ${w} has too much to read`);
      if (!/\?$|\.$/.test(c.q) || !/[.”]$/.test(c.a)) F.push(`shape: ${w} needs its question mark or full stop`);
      if (BANNED.test(c.q + ' ' + c.a)) F.push(`real: ${w} is a true/false or spot-the-mistake card`);
      taught.push(norm(c.q + ' ' + c.a + ' ' + (c.hook || '')));
      const yr = /^Which century is (?:the year )?(\d+) in\?$/.exec(c.q);
      if (L.id === 'hw4' && yr) { if (!has(norm(c.a), nth(century(+yr[1])))) F.push(`century: ${w} gives the wrong century for ${yr[1]}`);
        const hk = c.hook || ''; const m = /hundreds part, (\d+), and add 1/.exec(hk); if (m && (+m[1] !== Math.floor(+yr[1] / 100) || +yr[1] % 100 === 0)) F.push(`century: ${w} hook has the wrong sum`);
        if (/ends in 00/.test(hk) && +yr[1] % 100 !== 0) F.push(`century: ${w} hook says 00 for a year that does not end in 00`); return; }
      let lines = [];
      sentences(c.a).concat(c.hook ? sentences(c.hook) : []).forEach(s => {
        if (HAND.includes(norm(s))) return;
        const f = fits(s); if (!f.length) F.push(`cards: ${w}: "${s}" is not from one line of her notes`); lines = lines.concat(f);
      });
      toks(c.q).filter(n => /^\d/.test(n) && n !== '1066').forEach(n => { if (lines.length && !lines.some(i => LTOK[i].has(n)) ) F.push(`cards: ${w}: the ${n} in the question is not on the line of its answer`); });
    });
    /* ---- questions ---- */
    if (!(L.quiz >= 5 && L.quiz <= L.qbank.length + 0)) F.push(`shape: ${L.id} quiz size ${L.quiz} does not fit its ${L.qbank.length} questions`);
    L.qbank.forEach((q, i) => {
      const w = `${L.id} question ${i + 1}`, pr = P[`${L.id}:${i}`], right = q.options[0];
      if (wc(q.prompt) > 18) F.push(`length: ${w} is over 18 words`); if (wc(q.why) > 20) F.push(`length: ${w} why line is over 20 words`);
      if (q.options.length < 2 || q.options.length > 4) F.push(`shape: ${w} has ${q.options.length} answers`);
      if (new Set(q.options.map(norm)).size !== q.options.length) F.push(`shape: ${w} has the same answer twice`);
      q.options.forEach(o => { if (o.length > 50) F.push(`length: ${w} answer "${o}" is over 50 characters`); });
      if (BANNED.test(q.prompt) || q.options.some(o => /^(true|false|yes|no)$/i.test(o))) F.push(`real: ${w} is a true/false or spot-the-mistake question`);
      if (!['who', 'when', 'term', 'fact', 'cent'].includes(q.k)) F.push(`shape: ${w} has no kind`);
      asked.push(norm(q.prompt + ' ' + right));
      if (!pr) { F.push(`proof: ${w} has no proof`); return; }
      if (pr.calc != null || q.k === 'cent') {
        const m = /^Which century is the year (\d+) in\?$/.exec(q.prompt);
        if (!m || +m[1] !== pr.calc) { F.push(`century: ${w} is not a century question this gate can work out`); return; }
        if (right !== nth(century(+m[1]))) F.push(`century: ${w}: ${m[1]} is in the ${nth(century(+m[1]))} century, not the ${right}`);
        q.options.slice(1).forEach(o => { if (!/^\d+(st|nd|rd|th)$/.test(o) || o !== nth(parseInt(o, 10)) || Math.abs(parseInt(o, 10) - century(+m[1])) > 2) F.push(`century: ${w} answer "${o}" is not a century close by`); });
        if (!has(norm(q.why), String(Math.floor(+m[1] / 100))) && +m[1] % 100) F.push(`century: ${w} why line has the wrong sum`);
        if ((+m[1] % 100 === 0) !== /ends in 00/.test(q.why)) F.push(`century: ${w} why line has the wrong rule`);
        return;
      }
      q.options.forEach(o => real(w, 'the answer', o));
      if (!pr.p.length) { F.push(`proof: ${w} has no proof`); return; }
      let lines = [], ok = true;
      pr.p.forEach(([a, b]) => { const f = SRC.map((l, k) => (l.includes(norm(a)) && l.includes(norm(b)) ? k : -1)).filter(k => k >= 0); if (!f.length) { F.push(`proof: ${w}: "${a}" and "${b}" are not on one line of her notes`); ok = false; } lines = lines.concat(f); });
      if (!ok) return;
      const set = new Set([].concat(...lines.map(k => [...LTOK[k]])));
      const miss = toks(right).filter(x => !set.has(x)); if (miss.length) F.push(`proof: ${w}: the answer "${right}" is not on the line of its proof (${miss.join(', ')})`);
      toks(q.prompt).filter(n => /^\d/.test(n)).forEach(n => { if (!set.has(n)) F.push(`proof: ${w}: the ${n} in the question is not on the line of its proof`); });
      if (/^Which army (used|had)/.test(q.prompt)) { const ws = [].concat(ARMY.Saxons, ARMY.Normans).filter(x => has(norm(q.prompt), x)); if (!ws.length || ws.some(x => Object.keys(ARMY)[armySide(x)] !== right)) F.push(`proof: ${w}: her armies table does not put that with the ${right}`); }
      if (!pr.free) q.options.slice(1).forEach(o => { if (pr.p.some(([a, b]) => has(norm(b), o))) F.push(`proof: ${w}: the other answer "${o}" is in the proof too, so it is right as well`); });
      const why = HAND.includes(norm(q.why)) ? [] : sentences(q.why.replace(/^[A-Z][A-Za-z /’]+: /, '')); why.forEach(s => { if (!fits(s).length && !HAND.includes(norm(s))) F.push(`proof: ${w}: the why line "${s}" is not from one line of her notes`); });
    });
    /* ---- Try its ---- */
    if (L.tries.length < 3) F.push(`shape: ${L.id} has fewer than 3 Try its`);
    if (new Set(L.tries.map(t => t.kind)).size < 2) F.push(`shape: ${L.id} Try its are all one kind`);
    L.tries.forEach((t, i) => {
      const w = `${L.id} try ${i + 1}`, pr = P[`sort:${L.id}:${i}`];
      if (wc(t.job) > 12) F.push(`length: ${w} job line is over 12 words`); if (!t.clue || wc(t.clue) > 14) F.push(`length: ${w} clue is missing or over 14 words`);
      if (BANNED.test(t.job + ' ' + t.clue)) F.push(`real: ${w} is a spot-the-mistake game`);
      if (t.kind === 'match') {
        if (new Set(t.pairs.map(p => norm(p[0]))).size !== t.pairs.length) F.push(`shape: ${w} has the same left side twice`);
        if (!t.each && new Set(t.pairs.map(p => norm(p[1]))).size !== t.pairs.length) F.push(`shape: ${w} has the same right side twice`);
        const n = t.each ? new Set(t.pairs.map(p => p[1])).size : (t.pick || t.pairs.length); if (n < 3 || n > 5) F.push(`shape: ${w} shows ${n} pairs (3 to 5)`);
        t.pairs.forEach(p => { real(w, 'the tile', p[0]); real(w, 'the tile', p[1]); if (p[0].length > 90 || p[1].length > 90) F.push(`length: ${w} tile is over 90 characters`);
          const one = (a, b) => SRC.some(l => has(l, a) && has(l, b));
          if (!one(p[0], p[1])) F.push(`tries: ${w}: "${p[0]}" and "${p[1]}" are not on one line of her notes`);
          /* no other right-hand tile may fit this left-hand one: either the pair sits side by side and the other does not, or no other tile shares its line */
          t.pairs.forEach(o => { if (norm(o[1]) === norm(p[1])) return; if (next(p[0], o[1]) || (!next(p[0], p[1]) && SRC.some(l => has(l, p[0]) && has(l, o[1]) && !has(l, p[1])))) F.push(`tries: ${w}: "${p[0]}" fits "${o[1]}" too`); }); });
      } else if (t.kind === 'order') {
        if (t.items.length < 4 || t.items.length > 7) F.push(`shape: ${w} has ${t.items.length} things to order (4 to 7)`);
        t.items.forEach(x => { real(w, 'the tile', x); if (x.length > 90) F.push(`length: ${w} tile is over 90 characters`); });
        /* the items must follow one another in one short stretch of her notes: start at any place the first one is written */
        const it = t.items.map(norm), starts = []; SRC.forEach((l, k) => { if (l.includes(it[0])) starts.push(k); });
        const chain = k0 => { let k = k0, pos = SRC[k0].indexOf(it[0]) + it[0].length; for (let n = 1; n < it.length; n++) { let f = SRC[k].indexOf(it[n], pos); while (f < 0 && ++k < SRC.length && k <= k0 + 2 * it.length) { f = SRC[k].indexOf(it[n]); } if (f < 0) return n; pos = f + it[n].length; } return 0; };
        const bad = starts.length ? Math.min(...starts.map(chain)) : 0; if (!starts.length || bad) F.push(`tries: ${w}: "${t.items[bad]}" does not come next in her notes`);
      } else if (t.kind === 'sort') {
        if (t.bins.length < 2 || t.bins.length > 3) F.push(`shape: ${w} has ${t.bins.length} boxes (2 or 3)`);
        if (!pr) { F.push(`tries: ${w} has no heading proof`); return; }
        t.bins.forEach((b, k) => { if (!pr.calc) real(w, 'the box', b); if (!t.items.some(x => x[1] === k)) F.push(`shape: ${w} box "${b}" has nothing in it`); });
        t.items.forEach(x => {
          if (!(x[1] >= 0 && x[1] < t.bins.length)) { F.push(`shape: ${w} "${x[0]}" has no box`); return; }
          if (pr.calc) { if (!/^\d+$/.test(x[0]) || nth(century(+x[0])) !== t.bins[x[1]]) F.push(`century: ${w}: ${x[0]} is not in the ${t.bins[x[1]]} century`); return; }
          real(w, 'the tile', x[0]);
          if (pr.own === 'army') { if (armySide(x[0]) !== x[1] || Object.keys(ARMY)[x[1]] !== t.bins[x[1]]) F.push(`tries: ${w}: "${x[0]}" is not with the ${t.bins[x[1]]} in her notes`); return; }
          if (!pr.a) { F.push(`tries: ${w} has no heading proof`); return; }
          pr.a.forEach((a, k) => { const ls = lineWith(a); if (ls.length !== 1) { F.push(`tries: ${w}: the heading "${a}" is on ${ls.length} lines of her notes`); return; }
            const on = has(SRC[ls[0]], x[0]); if (k === x[1] && !on) F.push(`tries: ${w}: "${x[0]}" is not under "${t.bins[k]}" in her notes`); if (k !== x[1] && on) F.push(`tries: ${w}: "${x[0]}" is under "${t.bins[k]}" as well`); });
          if (pr.a.length !== t.bins.length) F.push(`tries: ${w} needs one heading for each box`);
          pr.a.forEach((a, k) => { if (!has(SRC[(lineWith(a))[0]] || '', t.bins[k])) F.push(`tries: ${w}: the box "${t.bins[k]}" is not the heading of its line`); });
        });
      } else if (t.kind === 'gap') {
        t.items.forEach(x => {
          if ((x[0].match(/___/g) || []).length !== 1) { F.push(`shape: ${w} "${x[0]}" needs one gap`); return; }
          if (new Set(x[1].map(norm)).size !== x[1].length || x[1].length < 2 || x[1].length > 3) F.push(`shape: ${w} needs 2 or 3 different words`);
          x[1].forEach(o => real(w, 'the word', o));
          const body = y => norm(x[0].replace(/^…/, '').replace('___', y)).replace(/\.$/, '');
          if (!SRC.some(l => l.includes(body(x[1][0])))) F.push(`tries: ${w}: "${x[0].replace('___', x[1][0])}" is not a line of her notes`);
          x[1].slice(1).forEach(o => { if (SRC.some(l => l.includes(body(o)))) F.push(`tries: ${w}: "${o}" fits the gap too`); });
        });
      } else if (t.kind === 'spell') {
        const n = t.pick || t.items.length; if (n < 3 || n > 5) F.push(`shape: ${w} asks for ${n} typed answers (3 to 5)`);
        t.items.forEach(x => {
          const yr = /^Which century is (\d+) in\?$/.exec(x[0]);
          if (yr) { if (x[1] !== nth(century(+yr[1]))) F.push(`century: ${w}: ${yr[1]} is not in the ${x[1]} century`); return; }
          if (wc(x[0]) > 14) F.push(`length: ${w} "${x[0]}" is over 14 words`); if (x[1].length > 24) F.push(`length: ${w} answer "${x[1]}" is too long to type`);
          real(w, 'the typed answer', x[1]);
          const c = content(x[0]).filter(y => !STOPW.has(y)), wantN = Math.min(2, c.length);
          const fit = [x[1], x[1].replace(/ 1066$/, '')].some(a => SRC.some((l, k) => has(l, a) && c.filter(y => LTOK[k].has(y)).length >= wantN));
          if (!fit) F.push(`tries: ${w}: "${x[0]}" and its answer "${x[1]}" are not on one line of her notes`);
          t.items.forEach(o => { if (o !== x && H.same(o[1], x[1], x[2])) F.push(`shape: ${w}: "${o[1]}" would be marked right for "${x[0]}" too`); });
        });
      } else F.push(`shape: ${w} is a kind this gate does not know: ${t.kind}`);
    });
  });
  /* coverage */
  COVER.forEach(t => { if (!taught.some(x => has(x, t))) F.push(`coverage: "${t}" from her notes is on no card`); if (!asked.some(x => has(x, t))) F.push(`coverage: "${t}" from her notes is in no question`); });
  /* draws */
  ALL.forEach(([T, L]) => {
    for (let s = 1; s <= MAXS; s++) {
      const qs = H.quizSet(T.id, L, s);
      if (qs.length !== H.quizN(L)) { F.push(`draws: ${L.id} quiz came out with ${qs.length} questions, not ${H.quizN(L)} (seed ${s})`); break; }
      if (qs.find(q => q.answer < 0 || q.options.length < 2)) { F.push(`draws: ${L.id} quiz has a question with no right answer`); break; }
      const seen = new Set(); let dup = null; qs.forEach(q => { const k = q.prompt + '|' + q.options[q.answer]; if (seen.has(k)) dup = k; seen.add(k); });
      if (dup) { F.push(`draws: ${L.id} quiz asks "${dup}" twice (seed ${s})`); break; }
      if (L.draw) { const ks = L.draw.filter(d => d.k); if (ks.length === L.draw.length) { const src = {}; D.topics.forEach(T2 => T2.lessons.forEach(L2 => (L2.qbank || []).forEach(b => { src[b.prompt + '|' + b.options[0]] = b.k; })));
        const got = {}; qs.forEach(q => { const k = src[q.prompt + '|' + q.options[q.answer]]; got[k] = (got[k] || 0) + 1; }); if (ks.some(d => got[d.k] !== d.n)) { F.push(`draws: ${L.id} did not draw the kinds it names (seed ${s})`); break; } } }
      if (L.tries) { let bad = null; H.trySet(L, s).forEach(a => {
        if (bad) return;
        if (a.kind === 'order' && a.items.every((x, i) => x.k === i)) bad = 'order comes already solved';
        if ((a.kind === 'sort' || a.kind === 'gap') && a.items.some(it => !(it.right >= 0))) bad = a.kind + ' has an item with no right box';
        if (a.kind === 'sort' && a.bins.some((b, k) => !a.items.some(it => it.right === k))) bad = 'sort has an empty box';
        if (a.kind === 'match' && new Set(a.right.map(x => x.text)).size !== a.right.length) bad = 'match has the same tile twice';
        if (a.kind === 'spell') { if (!H.mark(a, a.items.map(it => it.right)).every(Boolean)) bad = 'a typed right answer is marked wrong';
          a.items.forEach(it => it.ok.concat([it.right.toUpperCase(), ' ' + it.right + '. ']).forEach(o => { if (!H.same(o, it.right, it.ok)) bad = `"${o}" is marked wrong for "${it.right}"`; }));
          a.items.forEach((it, i) => a.items.forEach((o, j) => { if (i !== j && norm(o.right) !== norm(it.right) && H.same(o.right, it.right, it.ok)) bad = `"${o.right}" is marked right for "${it.right}"`; }));
          if (a.items.some(it => !it.hint || it.hint.split('_')[0].length < 1 || it.hint.split('_')[0] === it.right && it.right.length > 3)) bad = 'a typed answer has no start to show'; }
      }); if (bad) { F.push(`draws: ${L.id}: ${bad} (seed ${s})`); break; } }
    }
  });
  /* typed marking: slips that must never be forgiven */
  [['Harold', 'Harald Hardrada', ['Hardrada', 'Harald']], ['6 January', '5 January', []], ['12th', '11th', ['11']], ['2.30 pm', '2.30 am', []], ['366', '365', []], ['Gyrth', 'Leofwine', []], ['25 September 1067', '25 September 1066', []], ['Hastings', 'Fulford', []]]
    .forEach(([g, r, ok]) => { if (H.same(g, r, ok)) F.push(`draws: typing "${g}" is marked right for "${r}"`); });
  [['25th of Sept', '25 September'], ['september 25', '25 September 1066'], ['11th century', '11th'], ['2:30am', '2.30 am'], ['the witan', 'The Witan'], ['1000', '1,000'], ['Edgar Atheling', 'Edgar Ætheling']]
    .forEach(([g, r]) => { if (!H.same(g, r, [])) F.push(`draws: typing "${g}" is marked wrong for "${r}"`); });
  /* private */
  if (!PRIV || !PRIV.length) F.push('privacy: PRIVATE_WORDS.txt is missing or empty'); else { const all = JSON.stringify(D).toLowerCase(); PRIV.forEach(p => { if (all.includes(p.toLowerCase())) F.push('privacy: a private word is in the lessons'); }); }
  return F;
}

if (!HIST0) { console.log('G1-HIST FAILED: js/hist.js is missing or does not load.'); process.exit(1); }
const base = check(HIST0, PROOFS);
const nq = HIST0.TOPICS.reduce((n, T) => n + T.lessons.reduce((m, L) => m + (L.qbank || []).length, 0), 0);
console.log(`G1-HIST: ${SRC.length} lines of her notes read; ${HIST0.TOPICS.reduce((n, T) => n + T.lessons.length, 0)} lessons, ${nq} questions, ${MAXS} draws each.`);
base.slice(0, 70).forEach(f => console.log('✗ ' + f)); if (base.length > 70) console.log(`… and ${base.length - 70} more`);
if (!base.length) console.log('✓ proof, real items only, cards, tries, centuries, coverage, shape, draws, private words');

const clone = x => JSON.parse(JSON.stringify(x));
const L_ = (D, id) => { for (const T of D.topics) for (const L of T.lessons) if (L.id === id) return L; };
const Qf = (D, id, re) => L_(D, id).qbank.find(q => re.test(q.prompt));
const Tk = (D, id, kind, n) => L_(D, id).tries.filter(t => t.kind === kind)[n || 0];
const PLANTS = [
  ['a made-up answer to pick (a name not in her notes)', D => { Qf(D, 'hn4', /King of Norway/).options[3] = 'Robert the Bruce'; }, /real:/],
  ['a made-up word in a gap tray', D => { Tk(D, 'hn1', 'gap').items[0][1][2] = 'Romans'; }, /real:/],
  ['a true or false question', D => { const q = Qf(D, 'hk3', /won the Battle of Hastings/); q.prompt = 'True or false? William won the Battle of Hastings.'; q.options = ['True', 'False']; }, /real:/],
  ['the wrong man as the winner of Stamford Bridge', D => { const q = Qf(D, 'hn4', /King of Norway/); q.options = [q.options[1], q.options[0], q.options[2], q.options[3]]; }, /proof:/],
  ['the wrong date for the Battle of Hastings', D => { const q = Qf(D, 'hk2', /When was the Battle of Hastings/); q.options = ['11 October', '14 October', '6 October']; }, /proof:/],
  ['a question with a changed number in it', D => { Qf(D, 'hk3', /25 September 1066/).prompt = 'Which battle was on 26 September 1066?'; }, /proof:/],
  ['a definition given to the wrong term', D => { const q = L_(D, 'hw1').qbank[0]; q.options = [q.options[1], q.options[0], q.options[2], q.options[3]]; }, /proof:/],
  ['two right answers to one question', D => { Qf(D, 'hn1', /countries such as ___ and Denmark/).options[1] = 'Denmark'; }, /proof:.*right as well/],
  ['a card with a wrong date', D => { L_(D, 'hn3').cards[6].a = 'He was crowned on 7 January 1066.'; }, /cards:/],
  ['a card with a wrong person', D => { L_(D, 'hk2').cards[0].a = 'Harold Godwinson landed in northern England.'; }, /cards:/],
  ['a card with a made-up fact', D => { L_(D, 'hn1').cards[4].a = 'They built stone castles and spoke Latin.'; }, /cards:/],
  ['a card whose question has the wrong date', D => { L_(D, 'hk2').cards[1].q = 'What happened on 21 September 1066?'; }, /cards:/],
  ['a wrong century', D => { const q = L_(D, 'hw4').qbank[0]; q.options = ['10th', '11th', '12th', '9th']; }, /century:/],
  ['a year sorted into the wrong century', D => { Tk(D, 'hw4', 'sort').items[2][1] = 1; }, /century:/],
  ['a typed century that is wrong', D => { Tk(D, 'hw4', 'spell').items[1][1] = '21st'; }, /century:/],
  ['a century card that is wrong', D => { L_(D, 'hw4').cards[2].a = '2000 = 21st century.'; }, /century:/],
  ['two events swapped in a time order', D => { const t = Tk(D, 'hk2', 'order'); const x = t.items[1]; t.items[1] = t.items[2]; t.items[2] = x; }, /tries:.*does not come next/],
  ['a date joined to the wrong event', D => { const t = Tk(D, 'hk2', 'match'); const x = t.pairs[0][1]; t.pairs[0][1] = t.pairs[1][1]; t.pairs[1][1] = x; }, /tries:/],
  ['a fact sorted under the wrong man', D => { Tk(D, 'hn4', 'sort').items[2][1] = 1; }, /tries:/],
  ['a key word given to the wrong army', D => { Tk(D, 'hk4', 'sort').items[1][1] = 1; }, /tries:/],
  ['a man put in the wrong battle', D => { Tk(D, 'hv3', 'sort').items[1][1] = 1; }, /tries:/],
  ['a missing word filled wrongly', D => { const it = Tk(D, 'hk5', 'gap').items[0]; it[1] = ['100', '250', '365']; }, /tries:/],
  ['a typed answer that does not fit its question', D => { const t = Tk(D, 'hk2', 'spell'); t.items[0][1] = '14 October'; t.items[1][1] = '25 September'; }, /tries:/],
  ['a typed answer that is not in her notes', D => { Tk(D, 'hn4', 'spell').items[2][1] = 'Sweyn'; }, /real:/],
  ['a key word dropped from the cards', D => { const L = L_(D, 'hw1'); L.cards = L.cards.filter(c => !/anachronism/i.test(c.q + c.a)); L.cards.push(L.cards[0]); }, /coverage: "Anachronism"/],
  ['a person asked nowhere', D => { D.topics.forEach(T => T.lessons.forEach(L => { if (L.qbank) L.qbank.forEach(q => { q.prompt = q.prompt.replace(/Gyrth/g, 'he'); if (q.options[0] === 'Gyrth') q.options[0] = 'Tostig '; }); })); }, /coverage: "Gyrth"/],
  ['the same answer twice', D => { const q = L_(D, 'hk1').qbank[0]; q.options[2] = q.options[1]; }, /shape:/],
  ['a quiz longer than its questions', D => { L_(D, 'hn1').quiz = 9; }, /draws:|shape:/],
  ['a question with no proof', (D, P) => { delete P['hn1:0']; }, /proof: hn1 question 1 has no proof/],
  ['a proof that is not in her notes', (D, P) => { P['hk2:0'].p = [['18 September', 'Harald Hardrada landed at Hastings']]; }, /proof:/],
  ['a private word in a lesson', D => { L_(D, 'hn1').cards[0].hook = 'Near ' + ((PRIV || [])[PRIV ? PRIV.length - 1 : 0] || '') + '.'; }, /privacy:/],
  ['a question that is too long', D => { L_(D, 'hk1').qbank[0].prompt = 'On which day of which month in the year 1066 did the old king Edward the Confessor die without any children?'; }, /length:/],
  ['typed answers too close to tell apart', D => { const t = Tk(D, 'hv3', 'spell'); t.items[0][2] = [t.items[2][1]]; }, /shape:.*marked right/],
];
let missed = 0;
PLANTS.forEach(([name, plant, re]) => {
  let api, P = clone(PROOFS);
  try { const D = clone(HIST0.DATA); plant(D, P); api = HIST0.make(D); api.same = HIST0.same; } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  let got = []; try { got = check(api, P).filter(f => re.test(f)); } catch (e) { console.log(`✗ control broke the gate: ${name} (${e.message})`); missed++; return; }
  if (!got.length) { console.log(`✗ control NOT caught: ${name}`); missed++; }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base.length || missed) { console.log(`G1-HIST FAILED: ${base.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-HIST PASSED');

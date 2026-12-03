/* G1 for French. Run: node tools/gates/g1-fr.js   (--max N seeds per lesson for the draws, default 400; --quick for a short run)
   The judge is separate from the content: it reads Anya's French sheet afresh (the Word file, through textutil), builds its OWN
   tables from it, and checks js/fr.js against them. It never trusts js/fr.js or the build scripts for a French word or a meaning.
   1 COVERAGE  every French row of the sheet (38 words, 1 to 31, 12 months, every key phrase, the examples) is on a See it card
   2 PAIRS     every French and English pair on a card, activity, answer or why line is a row of the sheet (accents, apostrophes exact)
   3 SHAPE     one right answer; wrong answers really wrong, another row of the sheet, never a same-meaning twin; nothing repeated
   4 READING   thousands of made-up messages per kind, translated by the gate's own tables: the marked answer is true, every wrong one false
   5 LENGTH    the app's word limits, plus the reading limits (18 French words, 8-word question, 20-character answers)
   6 LEAKS + DRAWS  no question in a quiz gives away another; thousands of quizzes and Try its are the right size, never already solved
   7 HOOKS     every memory line is in plan.py HOOK word for word, on its own word's card
   8 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };
const QUICK = !!opt('quick'), MAXS = +(opt('max') || (QUICK ? 60 : 400)), NREAD = QUICK ? 600 : 5000;
const BUILD = path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App');
const DOC = process.env.FR_SHEET || path.join(BUILD, 'French', 'Anya French.docx');
const PLAN = process.env.FR_PLAN || path.join(BUILD, '_build', 'french', 'plan.py');
const stop = m => { console.error('G1-FR CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(DOC)) stop('the French sheet was not found at ' + DOC + '. Set FR_SHEET to the Word file.');
if (!fs.existsSync(PLAN)) stop('plan.py was not found at ' + PLAN + '. Set FR_PLAN.');
const readDoc = () => { try { return execFileSync('textutil', ['-convert', 'txt', '-format', 'docx', '-stdout', DOC]).toString(); } catch (e) { return ''; } };
const plain = t => t.length > 500 && !/[\u0000-\u0008\u000e-\u001f]/.test(t);
let TEXT = readDoc(); if (!plain(TEXT)) TEXT = readDoc();
if (!plain(TEXT)) stop('the French sheet did not read as plain text. Run it again.');
const LINES = TEXT.split('\n').map(s => s.replace(/ /g, ' ').trim());

/* ================= the gate's own tables, from the Word file ================= */
const at = (re, from = 0) => { for (let i = from; i < LINES.length; i++) if (re.test(LINES[i])) return i; stop('the sheet no longer has a line matching ' + re + '. It has changed: read it again.'); };
const nonEmpty = (a, b) => LINES.slice(a, b).filter(Boolean);
const pairsOf = xs => { const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]); return out; };
const S2 = at(/^2\s+Numbers/), S3 = at(/^3\s+The 12 months/), S4 = at(/^4\s+Birthday/), S5 = at(/^5\s+Pets/);
const W1 = at(/^WORDS TO RECOGNISE$/), MSP = at(/^MORE SENTENCE PATTERNS$/), W5 = at(/^WORDS TO RECOGNISE$/, S5), XP = at(/^Extra practice:/, S5);
const ROWS = [];          // every French row: { fr, en:[forms], kind, topic, sec }
const addRow = (fr, en, kind, topic) => { ROWS.push({ fr, en: [en], kind, topic }); };
pairsOf(nonEmpty(W1 + 1, MSP)).forEach(([f, e]) => addRow(f, e, 'word', 'sac'));
pairsOf(nonEmpty(W5 + 1, XP)).forEach(([f, e]) => addRow(f, e, 'word', 'animaux'));
const NUM = {}, NUMW = {};
for (let i = S2; i < S3; i++) { const m = /^(\d+)\s{2,}([a-zéè -]+)$/.exec(LINES[i]); if (m) { NUM[m[2]] = +m[1]; NUMW[+m[1]] = m[2]; addRow(m[2], m[1], 'num', 'nombres'); } }
const MON = [], MONEN = [];
{ const mm = nonEmpty(S3 + 1, at(/^READ THE NUMBER/, S3)); pairsOf(mm).forEach(([f, e]) => { MON.push(f); MONEN.push(e); addRow(f, e, 'month', 'mois'); }); }
const ORDER_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MI = {}; MON.forEach((f, i) => { MI[f] = ORDER_EN.indexOf(MONEN[i]) + 1; });
const MFR = {}; MON.forEach(f => { MFR[MI[f]] = f; });
const MLEN = { 1: 31, 2: 28, 3: 31, 4: 30, 5: 31, 6: 30, 7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31 };     // February: up to 28, as the plan rules
const SUF = d => (d === 1 || d === 21 || d === 31) ? 'st' : (d === 2 || d === 22) ? 'nd' : (d === 3 || d === 23) ? 'rd' : 'th';
const DATE_EN = (d, m) => `${d}${SUF(d)} ${ORDER_EN[m - 1]}`;
/* phrases */
const PH = [];
const addPh = (fr, en, topic) => { PH.push([fr, en]); ROWS.push({ fr, en: [en], kind: 'phrase', topic }); };
{ const k = at(/^LEARN THIS KEY PHRASE$/); addPh(LINES[k + 1], LINES[k + 2], 'sac'); }
for (let i = MSP; i < S2; i++) { const m = /^EXAMPLE\s+•\s+(.+)$/.exec(LINES[i]); if (m) m[1].split(';').forEach(p => { const [f, e] = p.split('=').map(s => s.trim()); addPh(f, e, 'sac'); }); }
{ const j = at(/^JUST IN CASE!/, S2), re = /(le premier(?: [a-zéû]+)?) = (.+?)\.(?=\s|$)/g; let m; while ((m = re.exec(LINES[j]))) addPh(m[1], m[2], 'mois'); }
{ const j = at(/^READ THE NUMBER AND MONTH TOGETHER$/, S3), f = LINES[j + 1].split('•').map(s => s.trim()), e = LINES[j + 2].split('•').map(s => s.trim()); f.forEach((x, i) => addPh(x, e[i], 'mois')); }
{ const k = at(/^LEARN THESE KEY PHRASES$/, S4); pairsOf(LINES.slice(k + 1, k + 9)).forEach(([f, e]) => addPh(f, e, 'anniv')); }
{ const m = /^Extra practice:\s+(.+?)\s+=\s+(.+)$/.exec(LINES[XP]); addPh(m[1], m[2], 'animaux'); }
/* example sentences: French line, English line */
const EX = [];
{ const k = at(/^EXAMPLE:$/); EX.push([LINES[k + 1], LINES[k + 2], 'sac']); }
for (let i = MSP; i < S2; i++) if (/^EXAMPLE\s+•/.test(LINES[i])) EX.push([LINES[i + 1], LINES[i + 2], 'sac']);
for (const n of [1, 2]) { const k = at(new RegExp('^EXAMPLE ' + n + '$'), S4); EX.push([LINES[k + 1], LINES[k + 2], 'anniv']); }
const TIP = LINES[at(/^When reading:/, S4)];
const nWords = ROWS.filter(r => r.kind === 'word').length, nNum = Object.keys(NUM).length, nMon = MON.length;
if (nWords !== 38 || nNum !== 31 || nMon !== 12) stop(`the sheet gave ${nWords} words, ${nNum} numbers and ${nMon} months, not 38, 31 and 12. It has changed: read it again.`);
/* from plan.py: how a meaning is SHOWN, the reading forms, the memory lines, the help lines, the names */
let PLANJ; try { PLANJ = JSON.parse(execFileSync('python3', ['-I', '-c', "import json,runpy,sys; g=runpy.run_path(sys.argv[1]); print(json.dumps({k:g[k] for k in ['SHOW','READ_SHOW','HOOK','HELP_READ','HELP_READ_FIRST','NAMES','NEVER']}, ensure_ascii=False))", PLAN]).toString()); } catch (e) { stop('plan.py did not load in Python: ' + e.message.split('\n')[0]); }
const { SHOW, READ_SHOW, HOOK, HELP_READ, NAMES, NEVER } = PLANJ, HELP_FIRST = PLANJ.HELP_READ_FIRST;
const PCASE = ['un stylo', 'un crayon', 'une gomme', 'une règle', 'un taille-crayon', 'un surligneur', 'un crayon de couleur', 'un effaceur', 'des ciseaux', 'un compas', 'un rapporteur'];
ROWS.forEach(r => { const e = r.en[0]; if (SHOW[e]) r.en.push(SHOW[e]); if (READ_SHOW[r.fr]) r.en.push(READ_SHOW[r.fr]); });
const BYFR = {}; ROWS.forEach(r => { (BYFR[r.fr] = BYFR[r.fr] || []).push(r); });
const lc1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const same = (a, b) => lc1(String(a).trim()) === lc1(String(b).trim()) || String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const ensOf = fr => (BYFR[fr] || []).reduce((a, r) => a.concat(r.en), []);
const meaningOK = (fr, en) => ensOf(fr).some(e => same(e, en) || same(e.replace(/[.…]$/, ''), en.replace(/[.…]$/, '')));
/* a part of an example: the French part is in the example's French line and the English part in its English line */
const exPart = (fr, en) => EX.some(([f, e]) => fr.length > 1 && f.indexOf(fr) >= 0 && e.toLowerCase().indexOf(en.replace(/[.…]$/, '').toLowerCase()) >= 0);
const exWhole = (fr, en) => EX.some(([f, e]) => f === fr && e === en);
const pairOK = (fr, en) => meaningOK(fr, en) || exPart(fr, en);
const isRow = fr => !!BYFR[fr];
const topicOf = fr => (BYFR[fr] || [{}])[0].topic;
const enOf = fr => ensOf(fr)[0];
const neverTogether = (a, b) => NEVER.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const frOfEn = en => ROWS.filter(r => r.en.some(e => same(e, en))).map(r => r.fr);

if (process.env.FR_DUMP) { console.log(JSON.stringify({PH, EX, TIP, n: ROWS.length, words: ROWS.filter(r=>r.kind==="word").map(r=>r.fr+" = "+r.en.join(" | "))}, null, 1)); process.exit(0); }
/* ================= the app ================= */
let FR0 = null;
try { FR0 = require('../../js/fr.js'); } catch (e) { FR0 = null; }
const words = s => String(s).trim().split(/\s+/).filter(w => /[\p{L}\p{N}…]/u.test(w)).length;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B1 = '(?<![\\p{L}’\'-])', B2 = '(?![\\p{L}’\'-])';
const frRe = fr => new RegExp(B1 + fr.replace(/…/g, '\u0000').split('\u0000').map(s => esc(s.trim())).join('.*?') + (fr.endsWith('…') ? '' : B2), 'iu');
const enRe = en => /^\d+$/.test(en) ? new RegExp('\\b' + en + '(st|nd|rd|th)?\\b') : new RegExp(B1 + en.replace(/[.]$/, '').replace(/…/g, '\u0000').split('\u0000').map(s => esc(s.trim())).filter(Boolean).join('.*?') + B2, 'iu');

function check(FR, opts) {
  const F = [], fault = (kind, msg) => F.push({ kind, msg }), o = opts || {};
  if (!FR || !Array.isArray(FR.TOPICS) || !FR.TOPICS.length) { fault('COVERAGE', 'js/fr.js is missing or has no topics'); return F; }
  const topic = id => FR.TOPICS.find(T => T.id === id);
  const lessons = []; FR.TOPICS.forEach(T => (T.lessons || []).forEach(L => lessons.push([T, L])));
  /* ---------- cards ---------- */
  const onCard = new Set(), cardFr = {};
  lessons.forEach(([T, L]) => (L.cards || []).forEach(c => {
    const where = `${T.id}/${L.id} card "${c.q}"`;
    if (words(c.q) > 12) fault('LENGTH', `${where}: the card question has ${words(c.q)} words (12 at most)`);
    if (words(c.a) + words(c.hook || '') > 20) fault('LENGTH', `${where}: the answer and memory line have ${words(c.a) + words(c.hook || '')} words (20 at most)`);
    let fr = null;
    if (c.note) {
      if (exWhole(c.note, c.a)) { onCard.add(c.note); fr = c.note; }
      else fault('PAIRS', `${where}: the message and its English are not an example of the sheet: "${c.note}" / "${c.a}"`);
      if (words(c.note) > 18) fault('LENGTH', `${where}: the message has ${words(c.note)} French words (18 at most)`);
    } else if (/“/.test(c.q) || /“/.test(c.a)) {
      const m = /^“(.+)” (means|is) (.+?)$/.exec(c.a);
      if (!m) { fault('PAIRS', `${where}: the answer is not "“French” means …" or "“French” is …": "${c.a}"`); return; }
      fr = m[1]; const en = m[3].replace(/\.$/, '');
      const q = /“(.+)”/.exec(c.q); if (!q || q[1] !== fr) fault('PAIRS', `${where}: the front asks about "${q && q[1]}" but the back answers "${fr}"`);
      if (!isRow(fr) && !exPart(fr, en)) fault('PAIRS', `${where}: "${fr}" is not a French row of the sheet`);
      else if (!pairOK(fr, en)) fault('PAIRS', `${where}: "${fr}" does not mean "${en}" on the sheet`);
      else onCard.add(fr);
      if (BYFR[fr] && BYFR[fr][0].kind === 'num' && String(c.pic) !== String(NUM[fr])) fault('PAIRS', `${where}: the number card shows "${c.pic}", not ${NUM[fr]}`);
    } else if (c.a !== TIP.replace(/^When reading:\s*/, '').replace(/^./, x => x.toUpperCase())) fault('PAIRS', `${where}: a card with no French is not the sheet's own tip line`);
    if (c.hook) { if (!fr || HOOK[fr] !== c.hook) fault('HOOKS', `${where}: the memory line "${c.hook}" is not plan.py HOOK for "${fr}"`); }
    if (fr) cardFr[fr] = (cardFr[fr] || []).concat(c);
  }));
  Object.keys(HOOK).forEach(fr => { if (cardFr[fr] && !cardFr[fr].some(c => c.hook === HOOK[fr])) fault('HOOKS', `the card for "${fr}" is missing its memory line`); });
  ROWS.forEach(r => { if (!onCard.has(r.fr)) fault('COVERAGE', `"${r.fr}" (${r.en[0]}) from the sheet has no See it card`); });
  EX.filter(x => x[0] === EX[0][0] || x[2] === 'anniv').forEach(([f]) => { if (!onCard.has(f)) fault('COVERAGE', `the example "${f}" has no See it card`); });
  if (!lessons.some(([, L]) => (L.cards || []).some(c => c.a === TIP.replace(/^When reading:\s*/, '').replace(/^./, x => x.toUpperCase())))) fault('COVERAGE', 'the tip line "When reading: …" has no card');

  /* ---------- Try it ---------- */
  const optLen = (where, s) => { if (words(s) > 9) fault('LENGTH', `${where}: "${s}" has ${words(s)} words (9 at most)`); };
  const lineLen = (where, s) => { if (words(s) > 14) fault('LENGTH', `${where}: "${s}" has ${words(s)} words (14 at most)`); };
  const fileSub = s => { const t = s.replace(/\s+/g, ' '); return EX.some(([f]) => f.indexOf(t) >= 0) || PH.some(([f]) => f.indexOf(t) >= 0); };
  const seeds = Math.max(4, Math.round(MAXS / 10));
  lessons.forEach(([T, L]) => {
    if (L.mix || L.quizOnly) return;
    if (!(L.tries || []).length) { fault('DRAWS', `${T.id}/${L.id} has no Try it`); return; }
    for (let s = 1; s <= seeds; s++) {
      const acts = FR.trySet(L, 7000 + s);
      if (acts.length !== L.tries.length) fault('DRAWS', `${T.id}/${L.id}: Try it drew ${acts.length} activities, not ${L.tries.length}`);
      acts.forEach((a, ai) => {
        const where = `${T.id}/${L.id} activity ${ai + 1} (${a.kind})`;
        if (!a.job) fault('LENGTH', `${where}: no job line`);
        lineLen(where, a.job); (FR.HELP[a.kind] || []).concat(a.clue || []).forEach(x => lineLen(where + ' help', x));
        if (a.kind === 'order') {
          const xs = a.items.slice().sort((p, q) => p.k - q.k).map(x => x.text);
          if (a.items.every((x, i) => x.k === i)) fault('DRAWS', `${where}: arrived already in order`);
          const val = x => NUM[x] != null ? NUM[x] : MI[x] != null ? 100 + MI[x] : NaN;
          xs.forEach((x, i) => { if (isNaN(val(x))) fault('PAIRS', `${where}: "${x}" is not a number or month of the sheet`); else if (i && val(xs[i - 1]) >= val(x)) fault('PAIRS', `${where}: "${xs[i - 1]}" is put before "${x}"`); optLen(where, x); });
          if (new Set(xs).size !== xs.length) fault('SHAPE', `${where}: a tile is repeated`);
        } else if (a.kind === 'match') {
          if (a.right.some((x, i) => x.k === a.left[i].k)) fault('DRAWS', `${where}: a pair arrived already side by side`);
          const R = {}; a.right.forEach(x => { R[x.k] = x.text; });
          a.left.forEach(l => { const fr = l.text, en = R[l.k]; optLen(where, fr); optLen(where, en);
            if (!pairOK(fr, en) && !exWhole(fr, en)) fault('PAIRS', `${where}: "${fr}" is matched to "${en}", which is not its meaning on the sheet`); });
          const ens = a.right.map(x => x.text.toLowerCase()); if (new Set(ens).size !== ens.length) fault('SHAPE', `${where}: two meanings on the right are the same`);
          a.left.forEach((l, i) => a.left.forEach((m, j) => { if (i < j && neverTogether(l.text, m.text)) fault('SHAPE', `${where}: "${l.text}" and "${m.text}" could swap`); }));
        } else if (a.kind === 'sort') {
          a.items.forEach(it => { const bin = a.bins[it.right], fr = it.text; optLen(where, fr);
            let want = null;
            if (a.bins.join('|') === 'Animal|School thing') want = topicOf(fr) === 'animaux' && BYFR[fr][0].kind === 'word' ? 'Animal' : topicOf(fr) === 'sac' && BYFR[fr][0].kind === 'word' ? 'School thing' : null;
            else if (a.bins.join('|') === 'Name|Birthday|Age') {
              if (!EX.some(([f]) => f.indexOf(fr) >= 0)) want = null;
              else want = /^J’ai .+ ans\.?$/.test(fr) ? 'Age' : /^le .+/.test(fr) ? 'Birthday' : /^[A-Z][a-zé]+$/.test(fr) ? 'Name' : null;
            }
            if (!want) fault('PAIRS', `${where}: the gate cannot place "${fr}" from the sheet`); else if (want !== bin) fault('PAIRS', `${where}: "${fr}" is sorted into ${bin}, not ${want}`); });
        } else if (a.kind === 'gap') {
          a.items.forEach(it => { const right = it.bins[it.right], wrong = it.bins.filter((b, k) => k !== it.right); lineLen(where, it.text.replace('___', right));
            if (new Set(it.bins.map(b => b.toLowerCase())).size !== it.bins.length) fault('SHAPE', `${where}: a choice is repeated`);
            const m = /^“(.+)” means ___\.$/.exec(it.text);
            if (m) { const fr = m[1]; if (!pairOK(fr, right)) fault('PAIRS', `${where}: "${fr}" does not mean "${right}"`);
              wrong.forEach(w => { const of = frOfEn(w); if (!of.length) fault('SHAPE', `${where}: "${w}" is not a meaning on the sheet`); else if (meaningOK(fr, w)) fault('SHAPE', `${where}: "${w}" is also right`); else if (of.some(x => neverTogether(x, fr))) fault('SHAPE', `${where}: "${w}" against "${fr}" breaks NEVER`); }); }
            else { if (!fileSub(it.text.replace('___', right))) fault('PAIRS', `${where}: "${it.text.replace('___', right)}" is not in the sheet`);
              wrong.forEach(w => { if (fileSub(it.text.replace('___', w))) fault('SHAPE', `${where}: "${w}" also makes a sentence of the sheet`); }); }
          });
        }
      });
    }
  });

  /* ---------- the questions ---------- */
  const qfaults = (q, where) => {
    const opts = q.options || [];
    if (opts.length !== 4) fault('SHAPE', `${where}: ${opts.length} answers, not 4`);
    if (!(q.answer >= 0 && q.answer < opts.length)) { fault('SHAPE', `${where}: no right answer`); return; }
    if (new Set(opts.map(x => String(x).toLowerCase())).size !== opts.length) fault('SHAPE', `${where}: an answer is repeated`);
    opts.forEach(x => optLen(where, String(x)));
    if (words(q.prompt) > 12) fault('LENGTH', `${where}: the question has ${words(q.prompt)} words (12 at most)`);
    (q.help || FR.HELP.quiz).forEach(x => lineLen(where + ' help', x));
    if (q.text != null) return readFaults(q, where);
    const right = String(opts[q.answer]), wrong = opts.filter((x, k) => k !== q.answer).map(String);
    let m, fr, en;
    if ((m = /^What does “(.+)” mean\?$/.exec(q.prompt))) { fr = m[1]; en = right;
      if (!pairOK(fr, en)) fault('PAIRS', `${where}: marks "${en}" as the meaning of "${fr}"`);
      wrong.forEach(w => { const of = frOfEn(w).filter(x => x !== fr); if (!of.length) fault('SHAPE', `${where}: wrong answer "${w}" is not the meaning of another row of the sheet`); if (meaningOK(fr, w)) fault('SHAPE', `${where}: wrong answer "${w}" also means "${fr}"`); if (frOfEn(w).some(x => neverTogether(x, fr))) fault('SHAPE', `${where}: "${w}" against "${fr}" breaks NEVER`); });
    } else if ((m = /^Which one means “(.+)”\?$/.exec(q.prompt))) { en = m[1]; fr = right;
      if (!pairOK(fr, en)) fault('PAIRS', `${where}: marks "${fr}" as meaning "${en}"`);
      wrong.forEach(w => { if (!isRow(w)) fault('SHAPE', `${where}: wrong answer "${w}" is not a French row of the sheet`); else if (meaningOK(w, en)) fault('SHAPE', `${where}: wrong answer "${w}" also means "${en}"`); if (neverTogether(w, fr)) fault('SHAPE', `${where}: "${w}" against "${fr}" breaks NEVER`); });
    } else if ((m = /^What number is “(.+)”\?$/.exec(q.prompt))) { fr = m[1]; en = right;
      if (String(NUM[fr]) !== right) fault('PAIRS', `${where}: marks ${right} for "${fr}" (the sheet: ${NUM[fr]})`);
      wrong.forEach(w => { if (!NUMW[+w]) fault('SHAPE', `${where}: wrong answer ${w} is not 1 to 31`); });
    } else if ((m = /^Which one is (\d+)\?$/.exec(q.prompt))) { fr = right; en = m[1];
      if (String(NUM[fr]) !== en) fault('PAIRS', `${where}: marks "${fr}" as ${en} (the sheet: ${NUM[fr]})`);
      wrong.forEach(w => { if (NUM[w] == null) fault('SHAPE', `${where}: wrong answer "${w}" is not a number of the sheet`); });
    } else if ((m = /^Which month is “(.+)”\?$/.exec(q.prompt))) { fr = m[1]; en = right;
      if (!meaningOK(fr, en)) fault('PAIRS', `${where}: marks ${right} for "${fr}"`);
      wrong.forEach(w => { if (MONEN.indexOf(w) < 0) fault('SHAPE', `${where}: wrong answer "${w}" is not a month of the sheet`); });
    } else if ((m = /^Which one is ([A-Z][a-z]+)\?$/.exec(q.prompt))) { en = m[1]; fr = right;
      if (!meaningOK(fr, en)) fault('PAIRS', `${where}: marks "${fr}" as ${en}`);
      wrong.forEach(w => { if (MI[w] == null) fault('SHAPE', `${where}: wrong answer "${w}" is not a month of the sheet`); });
    } else { fault('SHAPE', `${where}: the gate does not know this question: "${q.prompt}"`); return; }
    /* the why line repeats the card's own answer */
    const w = /^“(.+)” (means|is) (.+?)$/.exec(q.why || '');
    if (!w || w[1] !== fr || !pairOK(fr, w[3].replace(/\.$/, ''))) fault('PAIRS', `${where}: the why line "${q.why}" is not "${fr}" with its meaning`);
    q.__keys = [[fr, BYFR[fr] && BYFR[fr][0].kind === 'num' ? String(NUM[fr]) : en]];
  };
  /* a reading question: the gate reads the message with its own tables */
  const dayOf = w => w === 'premier' ? 1 : NUM[w];
  function readFaults(q, where) {
    const t = q.text, opts = q.options.map(String), right = opts[q.answer], wrong = opts.filter((x, k) => k !== q.answer);
    if (words(t) > 18) fault('LENGTH', `${where}: the message has ${words(t)} French words (18 at most): "${t}"`);
    if (words(q.prompt) > 8) fault('LENGTH', `${where}: the question has ${words(q.prompt)} words (8 at most)`);
    opts.forEach(x => { if (x.length > 20) fault('LENGTH', `${where}: the answer "${x}" has ${x.length} characters (20 at most)`); });
    if (/'/.test(t + q.prompt + q.why + opts.join(''))) fault('PAIRS', `${where}: a straight apostrophe: "${t}"`);
    const kind = q.kind;
    if (!q.help || q.help[0] !== HELP_FIRST || q.help[1] !== HELP_READ[kind]) fault('HOOKS', `${where}: the help is not plan.py HELP_READ for ${kind}`);
    const keys = q.__keys = [];
    const date = (dw, mw, ctx) => {
      if (dw === 'un' || /^un premier/.test(ctx)) { fault('READING', `${where}: day 1 must be "le premier": "${ctx}"`); return null; }
      const d = dayOf(dw), m = MI[mw];
      if (!d || !m) { fault('READING', `${where}: "${dw} ${mw}" is not a day and month of the sheet`); return null; }
      if (d > MLEN[m]) { fault('READING', `${where}: ${MFR[m]} has no day ${d}`); return null; }
      keys.push([dw === 'premier' ? 'le premier' : dw, dw === 'premier' ? 'the first (1st) in dates' : String(d)], [mw, ORDER_EN[m - 1]]);
      return DATE_EN(d, m);
    };
    const dateWrong = ws => ws.forEach(w => { const m = /^(\d+)(st|nd|rd|th) ([A-Z][a-z]+)$/.exec(w); if (!m) { fault('READING', `${where}: wrong answer "${w}" is not a date`); return; }
      const d = +m[1], mo = ORDER_EN.indexOf(m[3]) + 1; if (SUF(d) !== m[2]) fault('READING', `${where}: "${w}" should be ${d}${SUF(d)}`); if (!mo || d < 1 || d > MLEN[mo]) fault('READING', `${where}: "${w}" is not a real date`); });
    const BIRTH = /^Salut, je m’appelle (\S+) et mon anniversaire c’est le (.+) (\S+)\. J’ai (\S+) ans\.$/;
    let m, truth = null, why = null;
    if (kind === 'date') {
      m = /^le (.+) (\S+)$/.exec(t); if (!m || q.prompt !== 'Which date is this?') { fault('READING', `${where}: not a date message: "${t}"`); return; }
      truth = date(m[1], m[2], t); why = `“${t}” means ${truth}.`; dateWrong(wrong);
    } else if (kind === 'name' || kind === 'birthday' || kind === 'age') {
      m = BIRTH.exec(t); if (!m) { fault('READING', `${where}: not a birthday message: "${t}"`); return; }
      const [, name, dw, mw, aw] = m, d = date(dw, mw, 'le ' + dw + ' ' + mw), age = NUM[aw];
      if (NAMES.indexOf(name) < 0) fault('READING', `${where}: "${name}" is not one of plan.py NAMES`);
      if (!(age >= 11 && age <= 14)) fault('READING', `${where}: "${aw}" is not an age 11 to 14`);
      if (kind === 'name') { truth = name; why = `“je m’appelle ${name}” means my name is ${name}.`; if (q.prompt !== 'What is the girl’s name?') fault('READING', `${where}: wrong question "${q.prompt}"`);
        wrong.forEach(w => { if (NAMES.indexOf(w) < 0 || w === name) fault('READING', `${where}: wrong answer "${w}" is not another name`); }); }
      if (kind === 'birthday') { truth = d; why = `“le ${dw} ${mw}” means ${d}.`; if (q.prompt !== `When is ${name}’s birthday?`) fault('READING', `${where}: wrong question "${q.prompt}"`); dateWrong(wrong); }
      if (kind === 'age') { truth = `${age} years old`; why = `“J’ai ${aw} ans” means I am ${age} years old.`; keys.push([aw, String(age)]); if (q.prompt !== `How old is ${name}?`) fault('READING', `${where}: wrong question "${q.prompt}"`);
        wrong.forEach(w => { const a = /^(\d+) years old$/.exec(w); if (!a || +a[1] === age || +a[1] < 2) fault('READING', `${where}: wrong answer "${w}" is not another age`); }); }
      if (kind !== 'birthday') keys.length = kind === 'age' ? keys.length : 0;
      if (kind === 'name') keys.length = 0;
      if (kind === 'age') keys.splice(0, 2);
    } else if (kind === 'bag' || kind === 'pets') {
      if (kind === 'bag') m = /^(Dans mon sac, il y a|Dans ma trousse, il y a|Dans ma trousse, j’ai) (.+)\.$/.exec(t);
      else m = /^Salut, je m’appelle (\S+)\. J’ai (.+)\.$/.exec(t);
      if (!m) { fault('READING', `${where}: not a ${kind} message: "${t}"`); return; }
      if (kind === 'pets' && NAMES.indexOf(m[1]) < 0) fault('READING', `${where}: "${m[1]}" is not one of plan.py NAMES`);
      const list = m[2].split(/, | et /), items = [];
      if ((list.length !== 3 && kind === 'bag') || (list.length !== 2 && kind === 'pets') || !/ et [^,]+$/.test(m[2])) fault('READING', `${where}: the list is not "a, b et c" / "a et b": "${t}"`);
      list.forEach(it => { const row = it === 'un bâton de colle' ? 'la colle / un bâton de colle' : it;
        if (!isRow(row) || BYFR[row][0].kind !== 'word') { fault('READING', `${where}: "${it}" is not a word of the sheet`); return; }
        if (kind === 'bag' && (topicOf(row) !== 'sac' || ['un sac', 'un cartable', 'une trousse'].indexOf(row) >= 0)) fault('READING', `${where}: "${it}" cannot be a thing in the bag`);
        if (kind === 'bag' && row === 'la colle / un bâton de colle' && it !== 'un bâton de colle') fault('READING', `${where}: glue must be "un bâton de colle"`);
        if (kind === 'bag' && /trousse/.test(m[1]) && PCASE.indexOf(row) < 0) fault('READING', `${where}: "${it}" does not go in a pencil case`);
        if (kind === 'pets' && topicOf(row) !== 'animaux') fault('READING', `${where}: "${it}" is not a pet of the sheet`);
        items.push(row); });
      const readEn = row => READ_SHOW[row] || enOf(row).replace(/^./, x => x.toUpperCase());
      const inMsg = items.map(readEn);
      if (new Set(inMsg.map(x => x.toLowerCase())).size !== inMsg.length) fault('READING', `${where}: two things in the message mean the same: "${t}"`);
      if (kind === 'bag' && q.prompt !== (/trousse/.test(m[1]) ? 'Which of these is in the pencil case?' : 'Which of these is in the bag?')) fault('READING', `${where}: wrong question "${q.prompt}"`);
      if (kind === 'pets' && q.prompt !== `Which pet does ${m[1]} have?`) fault('READING', `${where}: wrong question "${q.prompt}"`);
      const hit = items.find(r => same(readEn(r), right));
      if (!hit) { fault('READING', `${where}: the marked answer "${right}" is not in the message "${t}"`); return; }
      truth = right; keys.push([hit === 'la colle / un bâton de colle' ? 'un bâton de colle' : hit, readEn(hit)]);
      why = `“${hit === 'la colle / un bâton de colle' ? 'un bâton de colle' : hit}” means ${lc1(SHOW[enOf(hit)] || enOf(hit)).replace(/^glue, or a glue stick$/, 'a glue stick')}.`;
      wrong.forEach(w => { const of = frOfEn(w);
        if (!of.length || of.every(x => BYFR[x][0].kind !== 'word' || topicOf(x) !== (kind === 'bag' ? 'sac' : 'animaux'))) fault('READING', `${where}: wrong answer "${w}" is not a ${kind === 'bag' ? 'school' : 'pet'} word of the sheet`);
        if (inMsg.some(x => same(x, w)) || of.some(x => items.indexOf(x) >= 0)) fault('READING', `${where}: wrong answer "${w}" is in the message, so it is right too: "${t}"`);
        if (kind === 'bag' && of.some(x => ['un sac', 'un cartable', 'une trousse'].indexOf(x) >= 0)) fault('READING', `${where}: wrong answer "${w}" is the bag itself`);
        items.forEach(it => { if (of.some(x => neverTogether(x, it))) fault('READING', `${where}: "${w}" against "${it}" in the message breaks NEVER`); }); });
    } else { fault('READING', `${where}: unknown reading kind "${kind}"`); return; }
    if (truth == null) return;
    if (right !== truth) fault('READING', `${where}: marks "${right}" but the message says "${truth}": "${t}"`);
    wrong.forEach(w => { if (same(w, truth)) fault('READING', `${where}: wrong answer "${w}" is right: "${t}"`); });
    if (why && q.why !== why) fault('READING', `${where}: the why line "${q.why}" should be "${why}"`);
  }

  /* ---------- READING: thousands of messages of each kind ---------- */
  ['date', 'name', 'birthday', 'age', 'bag', 'pets'].forEach(kind => {
    const n = o.nread || NREAD;
    for (let s = 1; s <= n; s++) { const q = FR.readQ(kind, FR.rng(91000 + s)); if (!q) { fault('READING', `no ${kind} message could be made`); break; } qfaults(q, `${kind} message ${s}`); }
  });

  /* ---------- DRAWS + LEAKS ---------- */
  const leakOf = (i, j) => { const hay = [i.text || '', i.prompt, i.why].join(' '); return (j.__keys || []).find(([fr, en]) => frRe(fr).test(hay) && enRe(en).test(hay)); };
  const nd = o.draws || MAXS;
  lessons.forEach(([T, L]) => {
    const want = FR.quizN(L);
    for (let s = 1; s <= nd; s++) {
      const qs = FR.quizSet(T.id, L, 3000 + s), where = `${T.id}/${L.id} quiz ${s}`;
      if (qs.length !== want) fault('DRAWS', `${where}: ${qs.length} questions, not ${want}`);
      if (!L.mix && !L.quizOnly && want !== (L.read ? 8 : Math.min(8, (L.cards || []).length))) fault('DRAWS', `${where}: quizN is ${want}`);
      qs.forEach((q, k) => qfaults(q, `${where} q${k + 1}`));
      const prompts = qs.map(q => (q.text || '') + '|' + q.prompt); if (new Set(prompts).size !== prompts.length) fault('DRAWS', `${where}: a question is asked twice`);
      const ans = qs.filter(q => q.text != null).map(q => q.kind + '|' + q.options[q.answer]); if (new Set(ans).size !== ans.length) fault('DRAWS', `${where}: two messages have the same answer`);
      qs.forEach((qi, a) => qs.forEach((qj, b) => { if (a === b) return; const k = leakOf(qi, qj); if (k) fault('LEAKS', `${T.id}/${L.id}: "${(qi.text ? qi.text + ' / ' : '') + qi.prompt}" gives away "${k[0]}" = ${k[1]}, the answer to "${(qj.text ? qj.text + ' / ' : '') + qj.prompt}"`); }));
      if (o.firstOnly) break;
    }
  });
  return F;
}

/* ================= run, then the planted controls ================= */
if (!FR0) { console.log('G1-FR FAILED: js/fr.js is missing or does not load.'); process.exit(1); }
const sig = f => f.kind + ' ' + f.msg.replace(/quiz \d+|message \d+|q\d+/g, '#');
const base = check(FR0);
const baseSig = new Set(base.map(sig));
const byKind = {}; base.forEach(f => { (byKind[f.kind] = byKind[f.kind] || []).push(f); });
const ORDER = ['COVERAGE', 'PAIRS', 'SHAPE', 'READING', 'LENGTH', 'DRAWS', 'LEAKS', 'HOOKS'];
ORDER.forEach(k => { const xs = byKind[k] || []; const uniq = [...new Set(xs.map(sig))]; console.log(`${xs.length ? '✗' : '✓'} ${k}${xs.length ? ': ' + xs.length + ' problem(s)' : ''}`); uniq.slice(0, 12).forEach(u => console.log('    ' + u.slice(k.length + 1))); if (uniq.length > 12) console.log(`    … and ${uniq.length - 12} more`); });

const clone = x => JSON.parse(JSON.stringify(x));
const findCard = (D, fr) => { for (const T of D.topics) for (const L of T.lessons) for (const c of (L.cards || [])) if (c.a && c.a.indexOf('“' + fr + '”') === 0) return c; return null; };
const wrapRead = (api, fn) => { const o = Object.create(api); o.readQ = (k, r) => { const q = api.readQ(k, r); return q ? fn(k, q) || q : q; }; return o; };
const wrapQuiz = (api, fn) => { const o = Object.create(api); o.quizSet = (t, L, sd) => api.quizSet(t, L, sd).map(q => { fn(q); return q; }); return o; };
const PLANTS = [
  ['swapped meanings', 'PAIRS', D => { const a = findCard(D, 'une gomme'), b = findCard(D, 'un stylo'); const t = a.a; a.a = t.replace('a rubber', 'a pen'); b.a = b.a.replace('a pen', 'a rubber'); }],
  ['a dropped accent (règle → regle)', 'PAIRS', D => { const c = findCard(D, 'une règle'); c.q = c.q.replace('règle', 'regle'); c.a = c.a.replace('règle', 'regle'); }],
  ['un/une swapped', 'PAIRS', D => { const c = findCard(D, 'un stylo'); c.q = c.q.replace('un stylo', 'une stylo'); c.a = c.a.replace('un stylo', 'une stylo'); }],
  ['a straight apostrophe', 'PAIRS', D => { const c = findCard(D, 'un cochon d’Inde'); c.q = c.q.replace('’', "'"); c.a = c.a.replace('’', "'"); }],
  ['a wrong figure for a number word', 'PAIRS', D => { const c = findCard(D, 'dix-sept'); c.a = c.a.replace('17', '18'); c.pic = '18'; }],
  ['seize ↔ six in the reading tables', 'READING', D => { const n = D.read.nums; const t = n[6]; n[6] = n[16]; n[16] = t; }],
  ['juin ↔ juillet in the reading tables', 'READING', D => { const m = D.read.months; const t = m[5]; m[5] = m[6]; m[6] = t; }],
  ['"un premier juin"', 'READING', null, api => wrapRead(api, (k, q) => { if (/le premier/.test(q.text)) q.text = q.text.replace('le premier', 'un premier'); })],
  ['31 février', 'READING', D => { D.read.mlen[2] = 31; }],
  ['21th', 'READING', D => { D.read.suffix[21] = 'th'; }],
  ['a wrong answer that is in the message', 'READING', null, api => wrapRead(api, (k, q) => { if (k !== 'bag') return; const items = q.text.replace(/^.*?(il y a|j’ai) /, '').replace(/\.$/, '').split(/, | et /); const other = items.find(it => !q.why.startsWith('“' + it)); if (!other) return;
    const row = other === 'un bâton de colle' ? 'la colle / un bâton de colle' : other; const en = READ_SHOW[row] || enOf(row).replace(/^./, x => x.toUpperCase()); const w = q.options.findIndex((x, i) => i !== q.answer); q.options[w] = en; })],
  ['a near word of the message offered as wrong', 'READING', null, api => wrapRead(api, (k, q) => { if (k !== 'bag') return; const tw = { 'un cahier': 'A book', 'un effaceur': 'A rubber', 'un crayon de couleur': 'A pencil' }; const hit = Object.keys(tw).find(f => q.text.indexOf(f) >= 0 && !q.why.startsWith('“' + f)); if (!hit || q.options.indexOf(tw[hit]) >= 0) return; const w = q.options.findIndex((x, i) => i !== q.answer); q.options[w] = tw[hit]; })],
  ['calculette offered against calculatrice', 'SHAPE', null, api => wrapQuiz(api, q => { const tw = { 'une calculatrice': 'une calculette', 'une calculette': 'une calculatrice' }[q.options[q.answer]]; if (tw) q.options[(q.answer + 1) % q.options.length] = tw; })],
  ['a 19-word message', 'LENGTH', null, api => wrapRead(api, (k, q) => { if (k === 'name') q.text = q.text.replace('J’ai', 'Salut, Salut, Salut, Salut, J’ai'); })],
  ['a 21-character answer', 'LENGTH', null, api => wrapRead(api, (k, q) => { if (k === 'name') q.options[(q.answer + 1) % 4] = 'Michelle-Anne-Louise1'; })],
  ['a card for a word not in the file', 'PAIRS', D => { const L = D.topics[0].lessons[0]; L.cards.push({ id: 'un bureau', q: 'What does “un bureau” mean?', a: '“un bureau” means a desk.', pic: '🎒', hook: '' }); }],
  ['a row of the file with no card', 'COVERAGE', D => { for (const T of D.topics) for (const L of T.lessons) if (L.cards) L.cards = L.cards.filter(c => c.id !== 'une gomme'); }],
  ['a changed hook', 'HOOKS', D => { const c = findCard(D, 'une gomme'); c.hook = 'Gomme looks like gum. It is a rubber!'; }],
];
let missed = 0;
if (!FR0.DATA || !FR0.make) { console.log('✗ CONTROLS: js/fr.js does not give DATA and make(), so no fault can be planted'); missed = PLANTS.length; }
else PLANTS.forEach(([name, kind, plant, wrap]) => {
  let api;
  try { const D = clone(FR0.DATA); if (plant) plant(D); api = FR0.make(D); if (wrap) api = wrap(api); } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  const got = check(api, { nread: QUICK ? 300 : 1500, draws: QUICK ? 20 : 60 }).filter(f => f.kind === kind && !baseSig.has(sig(f)));
  if (got.length) console.log(`  caught: ${name}  (${got[0].msg.slice(0, 110)})`); else { missed++; console.log(`✗ NOT CAUGHT: ${name}`); }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base.length || missed) { console.log(`G1-FR FAILED: ${base.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-FR PASSED.');

/* G1 for English ("Learn it by heart", second design): Anya's three paragraphs. Run: node tools/gates/g1-en.js   (--max N draws a game, default 300; --quick for 40)
   The judge is separate from the content. It reads her paragraphs afresh from SOURCE.txt (typed from the photo of her sheet),
   holds its own copy of the golden words, the Spot it counts and the strip labels from SPEC2.md, and checks js/en.js against them.
   1 HERS      every sentence is her sentence, letter for letter, curly quotes kept, in order; its words and its bubble pieces join back to it
   2 WORDS     a word hides only if it has a letter; its first letter and letters are right; quotes and stops stay outside the bar
   3 GOLD      the golden ⭐ words are the spec's, each once in its sentence, six a paragraph, plain letters only
   4 IMPOSTORS each wrong word keeps the quotes, stops and capital; is one plain word; is nowhere in that paragraph; replaces a word
               that is once in its sentence; no two the same in a paragraph; never a name or a trait word
   5 GAMES     Order never starts in order and each card's opening words belong to that sentence alone; no Bubbles decoy can come next;
               Fade round 2 hides all of round 1, golden words always hidden, about 4 then 7 words in 10; Spot it deals 4 (Edmund 5), at most one a sentence;
               the Memory test hides every word with a letter; stars by the app's rule
   6 SHAPE     one topic, the six games in order with their labels, All three = the three paragraphs in order; short lines
   7 PRIVACY   no surname, school or town in js/en.js; the photo is not in the repo
   8 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };
const QUICK = !!opt('quick'), MAXS = +(opt('max') || (QUICK ? 40 : 300));
const BUILD = process.env.EN_BUILD || path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App', '_build', 'english');
const SRC = path.join(BUILD, 'SOURCE.txt'), ROOT = path.join(__dirname, '..', '..'), ENJS = path.join(ROOT, 'js', 'en.js');
const stop = m => { console.error('G1-EN CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(SRC)) stop('her typed paragraphs were not found at ' + SRC + '. Set EN_BUILD to the folder with SOURCE.txt.');
let EN = null; try { EN = require(ENJS); } catch (e) { stop('js/en.js would not load: ' + e.message); }
const TEXT = fs.readFileSync(ENJS, 'utf8');
const A = TEXT.indexOf('const DATA = '), B = TEXT.indexOf(';\n  const TOPICS = DATA.topics;');
if (A < 0 || B < A) stop('js/en.js does not hold its words where the engine expects them');
let DATA0 = null; try { DATA0 = JSON.parse(TEXT.slice(A + 13, B)); } catch (e) { stop('the words in js/en.js are not clean data: ' + e.message); }
/* the same engine with other words inside it (for the planted faults) */
const make = D => { const m = { exports: {} }; new Function('module', TEXT.slice(0, A + 13) + JSON.stringify(D) + TEXT.slice(B))(m); return m.exports; };

/* ================= the gate's own copy of her paragraphs and of the spec ================= */
const PARAS = fs.readFileSync(SRC, 'utf8').normalize('NFC').split(/\n\s*\n/)
  .map(b => b.split('\n').map(s => s.trim()).filter(Boolean)).filter(b => b.length)
  .map(b => ({ head: b[0], name: b[0].split(' – ')[0], trait: (b[0].split(' – ')[1] || '').toLowerCase(), sents: b.slice(1) }));
if (PARAS.length !== 3 || PARAS.some(p => !p.trait || p.sents.length < 5)) stop('SOURCE.txt should hold three paragraphs, each a "Name – Trait" heading then its sentences');
const NAMES = PARAS.map(p => p.name.toLowerCase()), TRAITS = PARAS.map(p => p.trait);
const GOLD = { Lucy: { 3: ['adjectives', 'inquisitive'], 4: ['curious', 'discover'], 5: ['frightened', 'magical'] },
  Edmund: { 2: ['evident'], 3: ['simile'], 4: ['mocking'], 5: ['authority'], 6: ['response', 'polite'] },
  Peter: { 3: ['splendid', 'perfectly'], 4: ['emphasises'], 5: ['positive', 'exploring', 'surroundings'] } };
const SPOT = { Lucy: 4, Edmund: 5, Peter: 4 };
const GAMES = ['read', 'order', 'bubbles', 'spot', 'fade', 'quiz'];
const LABELS = { read: 'Read', order: 'Order', bubbles: 'Bubbles', spot: 'Spot it', fade: 'Fade', quiz: 'Memory test' };
const NUMW = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/* a word's own parts: what stands before its letters, the letters (inner ’ and - kept), what stands after */
const own = t => { const m = /^([^A-Za-z]*)(.*?)([^A-Za-z]*)$/.exec(String(t)); return { pre: m[1], word: m[2], post: m[3] }; };
const lw = t => own(t).word.toLowerCase();
const z = s => String(s || '').replace(/[’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const W = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const clone = x => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const paraWords = P => new Set([].concat(...P.sents.map(s => s.split(' ').map(lw))).filter(Boolean));

function judge(E, seeds) {
  const F = [], f = m => { if (F.indexOf(m) < 0) F.push(m); };
  const T = (E.TOPICS || [])[0];
  if (!T || E.TOPICS.length !== 1) return ['shape: English should have exactly one topic'];
  if (T.id !== 'learn' || T.title !== 'Learn your three paragraphs') f('shape: the topic is not "Learn your three paragraphs"');
  if (!same(T.labels, LABELS)) f('shape: the strip labels are not Read, Order, Bubbles, Spot it, Fade, Memory test');
  if (!T.blurb || W(T.blurb) > 10) f('shape: the topic line is missing or over 10 words');
  if (!same((T.lessons || []).map(l => l.id), ['lucy', 'edmund', 'peter', 'all'])) return F.concat('shape: the lessons are not Lucy, Edmund, Peter, All three');
  if (/'/.test(JSON.stringify(T))) f('words: a straight apostrophe in the English data');

  PARAS.forEach((P, pi) => {
    const L = T.lessons[pi], tag = P.name, n = P.sents.length, pw = paraWords(P), seen = {};
    if (L.id !== P.name.toLowerCase() || L.name !== P.name || L.title !== P.head || L.theme !== L.id) f(`${tag}: the lesson name, title or colour is wrong`);
    if (!same(L.stages, GAMES)) f(`${tag}: the games are not Read, Order, Bubbles, Spot it, Fade, Memory test in that order`);
    if (L.sum !== `${NUMW[n]} sentences to learn by heart`) f(`${tag}: the card line should say ${NUMW[n].toLowerCase()} sentences`);
    if (L.spotFakes !== SPOT[P.name]) f(`${tag}: Spot it should hide ${SPOT[P.name]} wrong words`);
    if (!Array.isArray(L.sents) || L.sents.length !== n) return f(`${tag}: ${(L.sents || []).length} sentences, not her ${n}`);
    let golds = 0;
    L.sents.forEach((s, k) => {
      const at = `${tag} sentence ${k + 1}`, toks = s.toks || [];
      if (s.t !== P.sents[k]) f(`${at} is not her sentence, letter for letter`);
      if (toks.join(' ') !== P.sents[k] || toks.some(t => !t || /\s/.test(t))) f(`${at}: its words do not join back to her sentence`);
      if (!Array.isArray(s.chunks) || s.chunks.join(' ') !== P.sents[k] || s.chunks.some(c => !c || W(c) > 4) || s.chunks.length < 2) f(`${at}: its bubble pieces do not join back to her sentence (or one is over four words)`);
      /* the card shows her first words exactly; only a comma right before the … may drop */
      const st = String(s.start || ''), m = W(st), opens = x => { const o = x.split(' ').slice(0, m).join(' '); return [o, o.replace(/,$/, '')]; };
      if (!/…$/.test(st) || m > 7 || opens(P.sents[k]).indexOf(st.slice(0, -1)) < 0) f(`${at}: its Order card does not open with its own first words`);
      else if (P.sents.some((o, j) => j !== k && opens(o).map(z).indexOf(z(st)) >= 0)) f(`${at}: its Order card opening also fits another sentence`);
      if (!s.ic || !s.part || W(s.part) > 5) f(`${at}: its part icon or name is missing or long`);
      /* golden words */
      const want = (GOLD[P.name][k + 1] || []).slice().sort(), got = (s.gold || []).map(i => lw(toks[i] || '')).sort();
      golds += got.length;
      if (!same(want, got) || new Set(s.gold || []).size !== (s.gold || []).length) f(`${at}: the golden words should be ${want.join(', ') || 'none'}, not ${got.join(', ') || 'none'}`);
      want.forEach(w => { if (toks.filter(t => lw(t) === w).length !== 1) f(`${at}: the golden word "${w}" is not there exactly once`); if (!/^[a-z]+$/.test(w)) f(`${at}: "${w}" is not plain letters`); });
      /* impostors */
      if (!Array.isArray(s.fakes) || s.fakes.length < 2) f(`${at}: fewer than two wrong words for Spot it`);
      const idx = {};
      (s.fakes || []).forEach(([i, fk]) => {
        const real = toks[i], o = own(real || ''), g = own(fk || ''), lab = `${at}: the wrong word "${fk}"`;
        if (!real || !o.word) return f(`${lab} replaces a word that is not there`);
        if (idx[i]) f(`${at}: two wrong words for the same word`); idx[i] = 1;
        if (g.pre !== o.pre || g.post !== o.post) f(`${lab} does not keep the quotes and stops of "${real}"`);
        if (!/^[A-Za-z]+$/.test(g.word)) f(`${lab} is not one plain word`);
        const capR = o.word[0] === o.word[0].toUpperCase(), capF = !!g.word && g.word[0] === g.word[0].toUpperCase();
        if (capR !== capF || g.word.slice(1) !== g.word.slice(1).toLowerCase()) f(`${lab} does not keep the capital letter of "${real}"`);
        if (g.word.toLowerCase() === o.word.toLowerCase()) f(`${lab} is her own word`);
        if (toks.filter(t => lw(t) === o.word.toLowerCase()).length !== 1) f(`${lab} replaces "${o.word}", which is in the sentence more than once`);
        if (pw.has(g.word.toLowerCase())) f(`${lab} is a word from her paragraph`);
        if (NAMES.indexOf(g.word.toLowerCase()) >= 0 || TRAITS.indexOf(g.word.toLowerCase()) >= 0) f(`${lab} is a name or a trait word`);
        if (seen[g.word.toLowerCase()]) f(`${tag}: the wrong word "${g.word}" is used twice`); seen[g.word.toLowerCase()] = 1;
      });
      /* every word: the engine's split, first letter and letters */
      toks.forEach(t => {
        const o = own(t), e = E.split(t), hid = o.word !== '';
        if (!e || e.pre !== o.pre || e.word !== o.word || e.post !== o.post) f(`words: "${t}" is split wrongly`);
        if (E.hideable(t) !== hid) f(`words: "${t}" ${hid ? 'has a letter but cannot hide' : 'has no letter but can hide'}`);
        if (hid && E.first(t) !== o.word[0].toLowerCase()) f(`words: the first letter of "${t}" should be ${o.word[0].toLowerCase()}`);
        if (hid && E.letters(t) !== o.word.toLowerCase().replace(/[^a-z]/g, '')) f(`words: the letters of "${t}" are wrong`);
      });
    });
    if (golds !== 6) f(`${tag}: ${golds} golden words, not 6`);
  });

  /* ---- All three ---- */
  const AL = T.lessons[3];
  if (AL.title !== 'All three' || !same(AL.stages, ['quiz']) || !same(AL.parts, ['lucy', 'edmund', 'peter'])) f('All three: not one Memory test across Lucy, Edmund and Peter');
  const ab = (E.lesson('learn', 'all') || {}).blocks || [];
  if (ab.length !== 3 || ab.some((b, i) => b.name !== PARAS[i].name || !same(b.sents.map(s => s.t), PARAS[i].sents))) f('All three: its three paragraphs are not hers, in order');

  /* ---- the games, many draws ---- */
  const allKeys = L => [].concat(...L.sents.map((s, k) => s.toks.map((t, i) => own(t).word ? k + ':' + i : null).filter(Boolean)));
  PARAS.forEach((P, pi) => {
    const L = E.lesson('learn', P.name.toLowerCase()), tag = P.name;
    if (!L || !L.blocks || L.blocks.length !== 1) return f(`${tag}: the lesson does not open as one paragraph`);
    if (!L.sents || L.sents.length !== P.sents.length) return;
    const N = allKeys(L), goldKeys = [].concat(...L.sents.map((s, k) => (s.gold || []).map(i => k + ':' + i)));
    const fades = new Set(), spotHit = L.sents.map(() => [0, 0]), fakeUsed = {}, rightAt = {};
    if (!same(E.testSet(L), N)) f(`${tag}: the Memory test does not hide every word with a letter, once each`);
    for (let sd = 1; sd <= seeds; sd++) {
      const seed = sd * 7919 + pi;
      const od = E.orderDeal(L, seed);
      if (!same(od.slice().sort((a, b) => a - b), L.sents.map((_, k) => k))) f(`${tag}: an Order deal is not each sentence once`);
      else if (od.every((x, i) => x === i)) f(`${tag}: an Order deal is already in order`);
      const [r1, r2] = E.fadeSets(L, seed);
      fades.add(r1.join());
      [r1, r2].forEach((r, j) => {
        if (new Set(r).size !== r.length) f(`${tag}: Fade round ${j + 1} hides a word twice`);
        if (r.some(key => N.indexOf(key) < 0)) f(`${tag}: Fade round ${j + 1} hides a word with no letter, or one that is not there`);
        if (goldKeys.some(key => r.indexOf(key) < 0)) f(`${tag}: Fade round ${j + 1} leaves a golden word showing`);
        const p = r.length / N.length, lo = j ? 0.65 : 0.35, hi = j ? 0.75 : 0.45;
        if (p < lo || p > hi) f(`${tag}: Fade round ${j + 1} hides ${r.length} of ${N.length} words, not about ${j ? 7 : 4} in 10`);
      });
      if (r1.some(key => r2.indexOf(key) < 0)) f(`${tag}: Fade round 2 shows a word round 1 hid`);
      const sp = E.spotDeal(L, seed);
      if (!Array.isArray(sp) || sp.length !== L.sents.length) f(`${tag}: a Spot it deal is not one entry a sentence`);
      else {
        if (sp.filter(Boolean).length !== SPOT[P.name]) f(`${tag}: a Spot it deal has ${sp.filter(Boolean).length} wrong words, not ${SPOT[P.name]}`);
        sp.forEach((x, k) => { spotHit[k][x ? 1 : 0]++; if (!x) return;
          if (!L.sents[k].fakes.some(([i, fk]) => i === x.i && fk === x.fake)) f(`${tag}: Spot it put a wrong word in sentence ${k + 1} that is not on its list`);
          fakeUsed[k + ':' + x.i] = 1; });
      }
      L.sents.forEach((s, k) => s.chunks.forEach((c, ci) => {
        const b = E.bubble(E.rng(seed * 31 + k * 101 + ci), L, k, ci), at = `${tag} sentence ${k + 1}, piece ${ci + 1}`;
        if (!b || !Array.isArray(b.opts) || b.opts.length !== 3 || new Set(b.opts.map(z)).size !== 3) return f(`${at}: Bubbles does not offer three different pieces`);
        if (b.opts[b.right] !== c) return f(`${at}: the right bubble is not her next piece`);
        rightAt[b.right] = 1;
        const rest = z(s.chunks.slice(ci).join(' '));
        b.opts.forEach((o, j) => { if (j === b.right) return;
          const oz = z(o); if (rest === oz || rest.startsWith(oz + ' ')) f(`${at}: the decoy "${o}" could also come next`);
          if (!L.sents.some(x => x.chunks.indexOf(o) >= 0)) f(`${at}: the decoy "${o}" is not from her paragraph`); });
      }));
    }
    if (seeds >= 40) {
      if (fades.size < 2) f(`${tag}: Fade hides the same words every time`);
      if (spotHit.some(h => !h[0] || !h[1])) f(`${tag}: a sentence is never perfect, or never has a wrong word, in Spot it`);
      if (L.sents.some((s, k) => s.fakes.some(([i]) => !fakeUsed[k + ':' + i]))) f(`${tag}: a wrong word on the list never comes up in Spot it`);
      if (Object.keys(rightAt).length !== 3) f(`${tag}: the right bubble is always in the same place`);
    }
  });
  [[3, 3, 3], [8, 10, 2], [79, 100, 1], [6, 10, 1], [59, 100, 0], [0, 0, 0]].forEach(([s, t, w]) => { if (E.stars(s, t) !== w) f(`stars: ${s} of ${t} should be ${w} stars`); });
  return F;
}

/* privacy: the private words (surname, school, town) live in the build folder, never in this public repo */
let PRIV = []; try { PRIV = fs.readFileSync(path.join(BUILD, 'PRIVATE_WORDS.txt'), 'utf8').split('\n').map(w => w.trim()).filter(Boolean); } catch (e) { PRIV = null; }
const privacy = (text, tracked) => {
  const F = [];
  if (!PRIV || !PRIV.length) F.push('privacy: PRIVATE_WORDS.txt is missing or empty in the build folder');
  else if (PRIV.some(w => text.toLowerCase().includes(w.toLowerCase()))) F.push('privacy: js/en.js holds a surname, school, town or email');
  if (/IMG_4359|\.heic$/im.test(tracked)) F.push('privacy: the photo of her sheet is in the repo');
  return F;
};
let TRACKED = ''; try { TRACKED = cp.execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }); } catch (e) { stop('could not list the repo files'); }

/* ================= run it ================= */
const fails = judge(EN, MAXS).concat(privacy(TEXT, TRACKED));
if (!same(make(DATA0).TOPICS, EN.TOPICS)) fails.push('gate: the planted-fault engine does not match js/en.js, so the controls would prove nothing');

/* ================= controls: each planted fault must be caught ================= */
const LUCY = 0, EDMUND = 1, PETER = 2, CS = 40;
const plant = (name, data, engine) => { const D = clone(DATA0); if (data) data(D.topics[0].lessons, D.topics[0]);
  let E2; try { E2 = make(D); if (engine) E2 = Object.assign({}, E2, engine(E2)); } catch (e) { return [name, 1]; }
  let got = []; try { got = judge(E2, CS); } catch (e) { got = ['threw: ' + e.message]; } return [name, got.length]; };
const sent = (Ls, p, k) => Ls[p].sents[k];
const controls = [
  plant('a letter changed in her sentence', Ls => { const s = sent(Ls, LUCY, 2); s.t = s.t.replace('inquisitive', 'inquisative'); s.toks[5] = s.toks[5].replace('inquisitive', 'inquisative'); }),
  plant('her words that no longer join back', Ls => { sent(Ls, PETER, 1).toks.splice(2, 1); }),
  plant('a bubble piece missing', Ls => { sent(Ls, EDMUND, 3).chunks.splice(1, 1); }),
  plant('an Order card that opens like another sentence', Ls => { sent(Ls, EDMUND, 4).start = 'This…'; }),
  plant('a golden word on the wrong word', Ls => { sent(Ls, LUCY, 3).gold[0] = 1; }),
  plant('a golden word dropped', Ls => { sent(Ls, PETER, 4).gold.pop(); }),
  plant('a wrong word that is in her paragraph', Ls => { sent(Ls, LUCY, 4).fakes[1][1] = 'curious'; }),
  plant('a wrong word that drops the quotes', Ls => { sent(Ls, LUCY, 2).fakes.push([5, 'nosy']); }),
  plant('a wrong word that loses the capital', Ls => { sent(Ls, PETER, 5).fakes[0][1] = 'overall,'; }),
  plant('a wrong word for a word that is twice in the sentence', Ls => { sent(Ls, LUCY, 2).fakes.push([3, 'a']); }),
  plant('the same wrong word twice in a paragraph', Ls => { sent(Ls, EDMUND, 1).fakes.push([5, 'clear']); }),
  plant('a straight apostrophe in a sentence', Ls => { const s = sent(Ls, EDMUND, 4); s.t = s.t.replace('’', "'"); s.toks = s.toks.map(t => t.replace('’', "'")); s.chunks = s.chunks.map(c => c.replace('’', "'")); }),
  plant('Spot it hides five wrong words in Lucy', Ls => { Ls[LUCY].spotFakes = 5; }),
  plant('a strip label changed', (Ls, T) => { T.labels.fade = 'Fading'; }),
  plant('the card line counts the sentences wrongly', Ls => { Ls[EDMUND].sum = 'Six sentences to learn by heart'; }),
  plant('All three without Peter', Ls => { Ls[3].parts = ['lucy', 'edmund']; }),
  plant('a Bubbles decoy that could also come next', null, E => ({ bubble(r, L, k, ci) { const b = E.bubble(r, L, k, ci), cs = L.sents[k].chunks;
    if (ci + 1 < cs.length) { const j = (b.right + 1) % 3; b.opts = b.opts.slice(); b.opts[j] = cs[ci] + ' ' + cs[ci + 1]; } return b; } })),
  plant('Fade round 2 that shows a word round 1 hid', null, E => ({ fadeSets(L, s) { const [a, b] = E.fadeSets(L, s); return [a, b.filter(x => x !== a[a.length - 1])]; } })),
  plant('Fade that hides the 1 in "Chapter 1."', null, E => ({ fadeSets(L, s) { const [a, b] = E.fadeSets(L, s), k = L.sents.length - 1, i = L.sents[k].toks.length - 1; return [a.concat(k + ':' + i), b.concat(k + ':' + i)]; } })),
  plant('Fade round 1 leaves a golden word showing', null, E => ({ fadeSets(L, s) { const [a, b] = E.fadeSets(L, s); return [a.slice(1), b]; } })),
  plant('Fade that hides nearly every word in round 1', null, E => ({ fadeSets(L, s) { const [, b] = E.fadeSets(L, s); return [b, b]; } })),
  plant('Order already in order', null, () => ({ orderDeal(L) { return L.sents.map((_, k) => k); } })),
  plant('Spot it with a wrong word not on the list', null, E => ({ spotDeal(L, s) { return E.spotDeal(L, s).map(x => x && { i: x.i, fake: x.fake + 'x' }); } })),
  plant('a Memory test that leaves a word showing', null, E => ({ testSet(L) { return E.testSet(L).slice(1); } })),
  plant('a first letter read from the quote mark', null, () => ({ first(t) { return String(t).charAt(0).toLowerCase(); } })),
  plant('"1." made hideable', null, () => ({ hideable(t) { return /[A-Za-z0-9]/.test(t); } })),
  plant('stars that give 2 for 7 in 10', null, E => ({ stars(s, t) { return t && s / t >= 0.7 && s < t ? 2 : E.stars(s, t); } })),
  ['the surname in js/en.js', PRIV && PRIV.length ? privacy(TEXT + PRIV[0], '').length : 1],
  ['the photo added to the repo', privacy(TEXT, TRACKED + 'English/IMG_4359.HEIC\n').length],
];
const missed = controls.filter(c => !c[1]);
console.log(`G1-EN: ${PARAS.map(p => p.sents.length).reduce((a, b) => a + b)} of her sentences; ${MAXS} draws of every game; ${controls.length} planted faults.`);
if (fails.length) { console.log('FAIL — ' + fails.length + ' problem(s):'); fails.slice(0, 40).forEach(m => console.log('  - ' + m)); }
if (missed.length) { console.log('CONTROL FAIL — these planted faults were NOT caught:'); missed.forEach(c => console.log('  - ' + c[0])); }
if (fails.length || missed.length) process.exit(1);
console.log('PASS: every sentence is hers, every word and game draw is clean, and all ' + controls.length + ' planted faults were caught.');

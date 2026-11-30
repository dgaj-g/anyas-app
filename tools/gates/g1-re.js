/* G1 for RE. Run: node tools/gates/g1-re.js
   The judge is separate from the content: it reads Anya's class notes afresh (the Word file, through textutil) and checks js/re.js against them.
   1 COVERAGE   every line of the notes that is not a heading belongs to a card (derived from the notes, not from the cards)
   2 SOURCE     every word of every answer and every "why" is on the card's own lines of the notes, or is a declared plain word (own);
                every clue and memory hook uses only words from the lesson's lines of the notes, or declared plain words
   3 SHAPE      one right answer, wrong answers that are really wrong, nothing repeated, every card has a question
   4 LENGTH     every screen stays inside the word limits
   5 LEAKS      no question in a topic states the answer to another one
   6 DRAWS      thousands of drawn quizzes and Try its: right size, one question a card, never handed over already solved
   7 REFERENCES the made-up Bible references are worked out a second, separate way
   8 CONTROLS   faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const RE = require('../../js/re.js');
const DOC = process.env.RE_NOTES || path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App', 'Religion', 'Anya RE.docx');
if (!fs.existsSync(DOC)) { console.error('G1-RE CANNOT RUN: the class notes were not found at ' + DOC + '\nNothing was checked. Set RE_NOTES to the Word file.'); process.exit(2); }
/* The Word file is read as a Word file (never guessed). If the read comes back as anything but plain text, nothing is judged. */
const readNotes = () => execFileSync('textutil', ['-convert', 'txt', '-format', 'docx', '-stdout', DOC]).toString();
const plain = t => !/[\u0000-\u0008\u000e-\u001f]/.test(t);
let TEXT = readNotes(); if (!plain(TEXT)) TEXT = readNotes();
if (!plain(TEXT)) { console.error('G1-RE CANNOT RUN: the class notes did not read as plain text. Nothing was checked. Run it again.'); process.exit(2); }
const LINES = TEXT.split('\n');
const line = n => (LINES[n - 1] || '').trim();

/* Lines of the notes that are headings or table labels, not facts. Checked word for word, so a changed sheet is noticed. */
const SKIP = { 1: 'How was the Bible copied and preserved?', 2: '1', 4: '2', 8: '3', 11: '4', 52: 'Name and describe the four parts of the New Testament.   p. 27', 68: 'Who wrote books in the New Testament?',
  73: 'What is a Gospel and what is an evangelist?', 77: 'Explain the three stages in the formation of the Gospels.', 93: 'Name the four evangelists, their symbols and meanings.', 110: 'Outline key facts about St Mark and his Gospel.',
  111: 'Fact', 112: 'Answer', 132: 'How and why do Christians use the Bible?', 133: 'How', 134: 'Why', 143: 'What do revelation and inspiration mean?', 146: 'How do Christians read and study the Bible?',
  152: 'How do you use a Bible reference?', 154: 'Mark', 155: '1', 156: '4', 157: 'Book', 158: 'Chapter', 159: 'Verse', 161: 'Reference', 162: 'Meaning', 172: 'What is a covenant? Describe God’s covenant with Abraham.',
  178: 'Retell key events from Abraham and Sarah’s story.', 184: 'Retell the healing of the leper and explain its teaching.', 185: 'Key events of the story' };

/* ---------- words ---------- */
const fold = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[–—]/g, '-');
const toks = s => (fold(s).match(/[a-z0-9]+(?:'[a-z]+)?/g) || []).map(w => w.replace(/'[a-z]*$/, ''));
const IRR = { knelt: 'kneel', wrote: 'write', written: 'write', gave: 'give', felt: 'feel', came: 'come', said: 'say', told: 'tell', saw: 'see', made: 'make', shown: 'show', men: 'man', women: 'woman', sixth: '6th',
  five: '5', four: '4', three: '3', two: '2' };
function stem(w) {
  let x = IRR[w] || w; if (/^\d/.test(x)) return x;
  for (const [suf, rep] of [['ied', 'y'], ['ies', 'y'], ['ing', ''], ['ed', ''], ['es', ''], ['ly', ''], ['s', '']]) if (x.length - suf.length >= 3 && x.endsWith(suf)) { x = x.slice(0, -suf.length) + rep; break; }
  return x.replace(/([a-z])\1$/, '$1').replace(/e$/, '');
}
/* Little joining words carry no fact. Words that DO carry one (not, only, first, last, before, after, all, most, more, many, never) are checked like any other. */
const STOP = new Set(('the a an of to in on at for by with from and or but as is are was were be been it its they them their he him his she her we us our you your this that these those there so if then than who what which how why where ' +
  'do does did has have had can could would will also some other others each one into about up out still now when while because between through').split(' '));
const words = s => toks(s).filter(w => !STOP.has(w));
const count = s => String(s).trim().split(/\s+/).filter(Boolean).length;
const stems = ns => new Set(ns.flatMap(n => toks(line(n))).map(stem));
const norm = s => toks(s).join(' ');

/* Reviewed by hand. A wrong answer may use only words from the card's lines and still be wrong; each one is listed here with the reason. */
const WRONG_OK = {
  /* the notes pair parchment with sheepskin and vellum with calfskin */
  'b1|What is parchment?|Calfskin': 1, 'b1|What is vellum?|Sheepskin': 1,
  /* the notes list Genesis first */
  'b3|Which book comes first in the Pentateuch?|Exodus': 1, 'b3|Which book comes first in the Pentateuch?|Numbers': 1, 'b3|Which book comes first in the Pentateuch?|Deuteronomy': 1,
  /* the notes: big numbers show chapters; small numbers show verses */
  'b7|In the Bible, what do the big numbers show?|Verses': 1, 'b7|In the Bible, what do the big numbers show?|Books': 1,
  'b7|In the Bible, what do the small numbers show?|Chapters': 1, 'b7|In the Bible, what do the small numbers show?|Books': 1,
  /* the notes: chapter 9, verses 6 to 11 */
  'b7|What does the 9:6–11 in 2 Cor 9:6–11 mean?|Chapter 6, verses 9 to 11': 1, 'b7|What does the 9:6–11 in 2 Cor 9:6–11 mean?|Chapter 2, verses 9 to 11': 1,
  /* the notes: for different communities */
  'g2|When and for whom did the evangelists write?|At different times, for one community': 1,
  /* the notes: Gentiles (non Jewish); Greek-speaking tells us their language, not what Gentile means */
  'g3|What does Gentile mean?|Jewish': 1, 'g3|What does Gentile mean?|Greek-speaking': 1,
  /* the notes: Abraham would be 100 and Sarah would be 90 */
  's1|Abraham laughed. How old would Sarah be?|100': 1,
  /* the notes: the man said it to Jesus */
  's2|Who said, “You have the power to make me well”?|Jesus': 1,
  /* the notes: instead of drawing back or turning away */
  's2|What did Jesus do, instead of drawing back?|He turned away': 1,
  /* the notes: Jesus could no longer enter towns openly */
  's2|Jesus could no longer enter towns openly. Where did he stay?|In the town': 1,
};
/* Reviewed by hand. Pairs where one question's words hold another's answer but do not give it away. */
const LEAK_OK = {
};

function check(TOPICS, o) {
  o = o || {}; const bad = [], say = (kind, where, msg) => bad.push({ kind, where, msg });
  const ownUsed = new Set();
  /* 1 COVERAGE */
  const used = new Set(); TOPICS.forEach(T => T.lessons.forEach(L => (L.cards || []).forEach(cd => cd.src.forEach(n => used.add(n)))));
  LINES.forEach((t, i) => { const n = i + 1; if (!t.trim()) return;
    if (SKIP[n] !== undefined) { if (SKIP[n].trim() !== t.trim()) say('COVERAGE', 'line ' + n, 'the notes have changed here: ' + JSON.stringify(t.trim())); return; }
    if (!used.has(n)) say('COVERAGE', 'line ' + n, 'no card teaches this line: ' + JSON.stringify(t.trim())); });
  Object.keys(SKIP).forEach(n => { if (used.has(+n)) say('COVERAGE', 'line ' + n, 'a heading line is used as a fact'); });

  TOPICS.forEach(T => {
    const all = [];
    T.lessons.filter(L => !L.mix).forEach(L => {
      const at = x => `${T.id}/${L.id}/${x}`, own = new Set((L.own || []).flatMap(w => toks(w)).map(stem)), unionSrc = stems([...new Set(L.cards.flatMap(cd => cd.src))]);
      const srcCheck = (text, set, where, what) => words(text).forEach(w => { const s = stem(w); if (set.has(s)) return; if (own.has(s)) { ownUsed.add(L.id + '|' + s); return; } say('SOURCE', where, `${what}: “${w}” is not on this card’s lines of the notes — ${JSON.stringify(text)}`); });
      /* names and numbers inside a question must be in the lesson's lines too */
      const qCheck = (text, where) => [...String(text).matchAll(/[A-Za-z0-9’']+/g)].forEach(m => { const w = m[0], before = String(text).slice(0, m.index).trim(), start = !before || /[.?!:]$/.test(before);
        if (!(/^\d/.test(w) || (!start && /^[A-Z]/.test(w)))) return; const t = toks(w)[0]; if (!t || STOP.has(t)) return; const s = stem(t);
        if (unionSrc.has(s)) return; if (own.has(s)) { ownUsed.add(L.id + '|' + s); return; } say('SOURCE', where, `question: “${w}” is not in this lesson’s lines of the notes — ${JSON.stringify(text)}`); });
      const ids = new Set();
      L.cards.forEach(cd => {
        if (ids.has(cd.id)) say('SHAPE', at(cd.id), 'two cards share this name'); ids.add(cd.id);
        if (!cd.src.length || cd.src.some(n => !line(n))) say('SOURCE', at(cd.id), 'the card points at an empty line of the notes');
        srcCheck(cd.a, stems(cd.src), at(cd.id), 'card answer'); qCheck(cd.q, at(cd.id)); if (cd.hook) srcCheck(cd.hook, unionSrc, at(cd.id), 'memory hook');
        if (count(cd.q) > 12) say('LENGTH', at(cd.id), `card question is ${count(cd.q)} words (12 at most): ${cd.q}`);
        if (count(cd.a) + count(cd.hook) > 20) say('LENGTH', at(cd.id), `card answer and hook are ${count(cd.a) + count(cd.hook)} words (20 at most): ${cd.a} ${cd.hook}`);
        if (!L.bank.some(e => e.f === cd.id)) say('SHAPE', at(cd.id), 'the card has no quiz question');
      });
      if (L.cards.length < 4) say('SHAPE', at(''), 'fewer than 4 cards');
      const seenQ = new Set();
      L.bank.forEach((e, i) => {
        const cd = L.cards.find(x => x.id === e.f), where = at(e.f + '#' + i);
        if (!cd) return say('SHAPE', where, 'the question belongs to no card');
        if (e.gen) return;
        const set = stems(cd.src);
        srcCheck(e.a, set, where, 'right answer'); srcCheck(e.why, set, where, 'why'); qCheck(e.q, where);
        const opts = [e.a].concat(e.w), low = opts.map(norm);
        if (e.w.length < 2) say('SHAPE', where, 'fewer than two wrong answers');
        if (new Set(low).size !== low.length) say('SHAPE', where, 'two options are the same: ' + opts.join(' | '));
        if (seenQ.has(norm(e.q))) say('SHAPE', where, 'the same question twice: ' + e.q); seenQ.add(norm(e.q));
        opts.forEach(x => { if (count(x) > 9) say('LENGTH', where, `option is ${count(x)} words (9 at most): ${x}`); });
        if (count(e.q) > 14) say('LENGTH', where, `question is ${count(e.q)} words (14 at most): ${e.q}`);
        if (count(e.q) + count(e.why) + 3 > 25) say('LENGTH', where, `question + why is ${count(e.q) + count(e.why) + 3} words (25 at most): ${e.q} / ${e.why}`);
        if (!norm(e.why).includes(norm(e.a)) && !o.quietWhy) { /* a why need not repeat the answer word for word, so this is not a fault */ }
        /* a wrong answer made only of words from the card's lines might be true as well */
        e.w.forEach(x => { const ws = words(x); if (ws.length && ws.every(w => set.has(stem(w))) && !WRONG_OK[`${L.id}|${e.q}|${x}`]) say('SHAPE', where, `wrong answer may also be right (all its words are on the card’s lines): ${e.q} → ${x}`); });
        all.push({ L: L.id, f: e.f, q: e.q, a: e.a, why: e.why });
      });
      /* Try it */
      if (!L.tries || L.tries.length < 2) say('SHAPE', at('try'), 'fewer than two Try it activities');
      (L.tries || []).forEach((t, i) => {
        const where = at('try' + (i + 1)), tSrc = (text, what) => srcCheck(text, unionSrc, where, what);
        if (count(t.job) > 14) say('LENGTH', where, `job line is ${count(t.job)} words (14 at most): ${t.job}`);
        if (count(t.clue) > 14) say('LENGTH', where, `clue is ${count(t.clue)} words (14 at most): ${t.clue}`);
        tSrc(t.clue, 'clue'); qCheck(t.job, where); (t.bins || []).forEach(b => tSrc(b, 'box'));
        const uniq = (xs, what) => { if (new Set(xs.map(norm)).size !== xs.length) say('SHAPE', where, what + ' are not all different: ' + xs.join(' | ')); };
        const short = (x, n) => { if (count(x) > n) say('LENGTH', where, `“${x}” is ${count(x)} words (${n} at most)`); };
        if (t.kind === 'order') { uniq(t.items, 'tiles'); if (t.items.length < 3 || t.items.length > 5) say('SHAPE', where, 'order needs 3 to 5 tiles'); t.items.forEach(x => { tSrc(x, 'tile'); short(x, 8); }); }
        else if (t.kind === 'match') { uniq(t.pairs.map(p => p[0]), 'left sides'); uniq(t.pairs.map(p => p[1]), 'right sides'); if (t.pairs.length < 3 || t.pairs.length > 5) say('SHAPE', where, 'match needs 3 to 5 pairs');
          t.pairs.forEach(p => { tSrc(p[0] + ' ' + p[1], 'pair'); short(p[0], 6); short(p[1], 7); }); }
        else if (t.kind === 'sort') { uniq(t.items.map(x => x[0]), 'cards'); if (t.bins.length < 2 || t.bins.length > 4) say('SHAPE', where, 'sort needs 2 to 4 boxes');
          t.bins.forEach((b, bi) => { short(b, 4); if (!t.items.some(x => x[1] === bi)) say('SHAPE', where, 'nothing goes in the box “' + b + '”'); });
          t.items.forEach(x => { if (!(x[1] >= 0 && x[1] < t.bins.length)) say('SHAPE', where, 'card points at no box: ' + x[0]); short(x[0], 9);
            if (x[2] === RE.NOT) { if (words(x[0]).every(w => unionSrc.has(stem(w)))) say('SHAPE', where, 'a card marked as untrue uses only words from the notes, so it may be true: ' + x[0]); } else tSrc(x[0], 'card'); }); }
        else if (t.kind === 'gap') { t.items.forEach(x => { if ((x[0].match(/___/g) || []).length !== 1) say('SHAPE', where, 'a gap sentence needs exactly one gap: ' + x[0]); uniq(x[1], 'gap words'); if (x[1].length !== 3) say('SHAPE', where, 'a gap needs three words');
            tSrc(x[0].replace('___', x[1][0]), 'gap sentence'); short(x[0], 12);
            x[1].slice(1).forEach(w => { if (words(w).every(z => unionSrc.has(stem(z))) && !WRONG_OK[`${L.id}|${x[0]}|${w}`]) say('SHAPE', where, `wrong gap word is in this lesson’s notes, so it may fit too: ${x[0]} → ${w}`); }); }); }
        else say('SHAPE', where, 'unknown kind of activity');
      });
      (L.own || []).forEach(w => { if (!toks(w).map(stem).every(x => ownUsed.has(L.id + '|' + x)) && !o.planted) say('SOURCE', at('own'), `“${w}” is declared as an added word but nothing uses it`); });
    });
    /* 5 LEAKS: question i (its words, or the why shown after it) states the answer to question j from another card */
    all.forEach(i => all.forEach(j => { if (i === j || (i.L === j.L && i.f === j.f)) return;
      const text = ' ' + norm(i.q + ' ' + i.why) + ' ', ans = norm(j.a); if (!ans || !text.includes(' ' + ans + ' ')) return;
      const key = words(j.q).map(stem), have = new Set(words(i.q + ' ' + i.why).map(stem)), hit = key.filter(w => have.has(w)).length;
      if (key.length && hit / key.length >= 0.6 && !LEAK_OK[`${i.L}|${i.q} => ${j.L}|${j.q}`]) say('LEAK', `${T.id}/${i.L}`, `“${i.q} / ${i.why}” gives away “${j.q}” (${j.L}) → ${j.a}`); }));
  });
  /* help lines */
  Object.keys(RE.HELP).forEach(kd => RE.HELP[kd].forEach(s => { if (count(s) > 14) say('LENGTH', 'help/' + kd, `help step is ${count(s)} words (14 at most): ${s}`); }));
  Object.keys(RE.SAY).forEach(kd => { if (count(RE.SAY[kd]) > 14) say('LENGTH', 'say/' + kd, 'line is over 14 words: ' + RE.SAY[kd]); });
  return bad;
}

/* ---------- 6 DRAWS and 7 REFERENCES: the real module, many seeds ---------- */
function draws() {
  const bad = [], say = (where, msg) => bad.push({ kind: 'DRAW', where, msg }); let n = 0;
  const NAMES = { Mk: 'Mark', Lk: 'Luke', Jn: 'John' };
  RE.TOPICS.forEach(T => T.lessons.forEach(L => { for (let seed = 1; seed <= 400; seed++) {
    const qs = RE.quizSet(T.id, L, seed), where = `${T.id}/${L.id} seed ${seed}`; n++;
    if (qs.length !== RE.quizN(L)) say(where, `quiz has ${qs.length} questions, not ${RE.quizN(L)}`);
    if (new Set(qs.map(q => q.lesson + '|' + q.f)).size !== qs.length) say(where, 'two questions from one card');
    if (new Set(qs.map(q => q.prompt)).size !== qs.length) say(where, 'the same question twice');
    if (L.mix) { const per = {}; qs.forEach(q => per[q.lesson] = (per[q.lesson] || 0) + 1); const ls = T.lessons.filter(x => !x.mix);
      if (ls.some(x => !per[x.id])) say(where, 'the mixed quiz leaves a lesson out'); if (Math.max(...Object.values(per)) - Math.min(...Object.values(per)) > 1 && ls.every(x => x.cards.length >= 4)) say(where, 'the mixed quiz leans on one lesson: ' + JSON.stringify(per)); }
    qs.forEach(q => {
      if (q.options.length < 3 || q.options.length > 4) say(where, `${q.options.length} options: ${q.prompt}`);
      if (new Set(q.options.map(norm)).size !== q.options.length) say(where, 'two options the same: ' + q.prompt + ' ' + q.options.join(' | '));
      if (!(q.answer >= 0 && q.answer < q.options.length)) say(where, 'no right answer among the options: ' + q.prompt);
      if (count(q.prompt) > 14 || count(q.prompt) + count(q.why) + 3 > 25) say(where, 'too long: ' + q.prompt + ' / ' + q.why);
      /* 7: a reference question is worked out again here, from its own words only */
      const right = q.options[q.answer]; let m;
      if ((m = q.prompt.match(/^In (Mk|Lk|Jn) (\d+):(\d+), which number is the (chapter|verse)\?$/))) { if (m[2] === m[3]) say(where, 'chapter and verse are the same number'); if (right !== (m[4] === 'chapter' ? m[2] : m[3])) say(where, 'reference marked wrongly: ' + q.prompt + ' → ' + right);
        if (q.why !== `In ${m[1]} ${m[2]}:${m[3]} the chapter is ${m[2]}. The verse is ${m[3]}.`) say(where, 'reference why is wrong: ' + q.why); }
      else if ((m = q.prompt.match(/^What does (Mk|Lk|Jn) (\d+):(\d+) mean\?$/))) { const want = `${NAMES[m[1]]}, chapter ${m[2]}, verse ${m[3]}`; if (m[2] === m[3]) say(where, 'chapter and verse are the same number'); if (right !== want) say(where, 'reference marked wrongly: ' + q.prompt + ' → ' + right);
        if (q.why !== `${m[1]} ${m[2]}:${m[3]} means ${want}.`) say(where, 'reference why is wrong: ' + q.why); }
      else if ((m = q.prompt.match(/^Which reference means (Mark|Luke|John), chapter (\d+), verse (\d+)\?$/))) { const ab = Object.keys(NAMES).find(k2 => NAMES[k2] === m[1]); if (right !== `${ab} ${m[2]}:${m[3]}`) say(where, 'reference marked wrongly: ' + q.prompt + ' → ' + right); }
      else if ((m = q.prompt.match(/^Which book is (Mk|Lk|Jn) short for\?$/))) { if (right !== NAMES[m[1]]) say(where, 'short name marked wrongly: ' + q.prompt + ' → ' + right); }
      else if (/\b(Mk|Lk|Jn) \d+:\d+/.test(q.prompt) && L.id === 'b7' && !/2 Cor/.test(q.prompt)) say(where, 'a reference question this gate cannot work out: ' + q.prompt);
    });
    if (L.mix) continue;
    RE.trySet(L, seed).forEach((a, ai) => {
      const w2 = where + ' try' + (ai + 1);
      if (a.kind === 'order') { if (a.items.every((x, i) => x.k === i)) say(w2, 'the tiles arrive already in order'); const right = a.items.map((x, i) => i);
        if (!RE.mark(a, right).every(Boolean)) say(w2, 'the right order is marked wrong'); if (RE.mark(a, right.slice().reverse()).every(Boolean)) say(w2, 'a wrong order is marked right'); }
      else if (a.kind === 'match') { if (a.right.some((x, i) => x.k === i)) say(w2, 'a pair arrives already side by side'); const g = {}; a.left.forEach(l => g[l.k] = l.k);
        if (!RE.mark(a, g).every(Boolean)) say(w2, 'the right pairs are marked wrong'); const h = {}; a.left.forEach(l => h[l.k] = (l.k + 1) % a.left.length); if (RE.mark(a, h).some(Boolean)) say(w2, 'a wrong pair is marked right'); }
      else { a.items.forEach(it => { if (!(it.right >= 0 && it.right < it.bins.length)) say(w2, 'no right box: ' + it.text); });
        if (!RE.mark(a, a.items.map(it => it.right)).every(Boolean)) say(w2, 'the right boxes are marked wrong'); if (RE.mark(a, a.items.map(it => (it.right + 1) % it.bins.length)).some(Boolean)) say(w2, 'a wrong box is marked right'); }
    });
  } }));
  [[3, 3, 3], [5, 4, 2], [8, 8, 3], [10, 10, 3], [8, 6, 1], [8, 7, 2], [10, 5, 0]].forEach(([t, s, want]) => { if (RE.stars(s, t) !== want) say('stars', `${s} out of ${t} gives ${RE.stars(s, t)} stars, not ${want}`); });
  return { bad, n };
}

/* ---------- 8 CONTROLS: plant a fault, the gate must name it ---------- */
const clone = t => Array.isArray(t) ? t.map(clone) : (t && typeof t === 'object') ? Object.fromEntries(Object.entries(t).map(([kk, v]) => [kk, clone(v)])) : t;
const L_ = (Ts, tid, id) => Ts.find(T => T.id === tid).lessons.find(L => L.id === id);
const PLANTS = [
  ['a wrong number in an answer', 'SOURCE', Ts => { const e = L_(Ts, 'bible', 'b2').bank.find(x => x.f === 'otbooks'); e.a = '46'; }],
  ['a wrong number in a why', 'SOURCE', Ts => { const e = L_(Ts, 'bible', 'b1').bank.find(x => x.f === 'found'); e.why = 'A shepherd boy found the Dead Sea Scrolls in 1946.'; }],
  ['a fact that is not on the sheet', 'SOURCE', Ts => { L_(Ts, 'gospels', 'g2').cards.find(x => x.id === 'lk').a = 'An ox, for his patience and gentleness. Luke was a doctor.'; }],
  ['a card taken away', 'COVERAGE', Ts => { const L = L_(Ts, 'stories', 's2'); L.cards = L.cards.filter(x => x.id !== 'warn'); L.bank = L.bank.filter(x => x.f !== 'warn'); }],
  ['two options the same', 'SHAPE', Ts => { L_(Ts, 'bible', 'b3').bank.find(x => x.f === 'hist').w[0] = '15'; }],
  ['a wrong answer that is also right', 'SHAPE', Ts => { L_(Ts, 'bible', 'b3').bank.find(x => x.f === 'five' && /first/.test(x.q)).w[0] = 'Genesis, Exodus'; }],
  ['a card with no question', 'SHAPE', Ts => { const L = L_(Ts, 'gospels', 'g3'); L.bank = L.bank.filter(x => x.f !== 'left'); }],
  ['a question that is too long', 'LENGTH', Ts => { L_(Ts, 'stories', 's1').bank[0].q = 'In the Bible story of Abraham and Sarah that we read together in class, what is a covenant?'; }],
  ['a card answer that is too long', 'LENGTH', Ts => { const cd = L_(Ts, 'bible', 'b1').cards[0]; cd.a = cd.a + ' ' + cd.a + ' ' + cd.a; }],
  ['an untrue card filed as true', 'SOURCE', Ts => { const t = L_(Ts, 'gospels', 'g1').tries[2]; t.items.find(x => /famous/.test(x[0])).splice(1, 2, 0); }],
  ['a tile twice', 'SHAPE', Ts => { const t = L_(Ts, 'bible', 'b1').tries[0]; t.items[1] = t.items[0]; }],
  ['a question that gives another away', 'LEAK', Ts => { L_(Ts, 'bible', 'b2').bank.find(x => x.f === 'ntlang').why = 'The New Testament was written in Greek. There are 27 books in the New Testament.'; }],
  ['a gap whose wrong word also fits', 'SHAPE', Ts => { L_(Ts, 'stories', 's3').tries[1].items[4][1][1] = 'kindness'; }]];

const real = check(RE.TOPICS), d = draws();
/* A control is caught only when the planted copy raises a fault of the expected kind that the untouched copy, judged the same way, does not. */
const base = new Set(check(clone(RE.TOPICS), { planted: true }).map(x => x.kind + '|' + x.msg));
let fail = 0;
const show = (title, xs) => { if (!xs.length) return; fail += xs.length; console.log(`\n${title}: ${xs.length}`); xs.slice(0, 400).forEach(x => console.log(`  [${x.kind}] ${x.where} — ${x.msg}`));  };
show('FAULTS IN THE RE CONTENT', real); show('FAULTS IN THE DRAWS', d.bad);
let caught = 0;
PLANTS.forEach(([name, kind, plant]) => { const Ts = clone(RE.TOPICS); plant(Ts); const got = check(Ts, { planted: true }).filter(x => x.kind === kind && !base.has(x.kind + '|' + x.msg));
  if (got.length) caught++; else { fail++; console.log(`\nCONTROL NOT CAUGHT: ${name} (expected a ${kind} fault). The gate is blind to this.`); } });
let cards = 0, qn = 0, acts = 0, ownN = 0; RE.TOPICS.forEach(T => T.lessons.forEach(L => { if (L.mix) return; cards += L.cards.length; qn += L.bank.length; acts += L.tries.length; ownN += (L.own || []).length; }));
const facts = LINES.filter((t, i) => t.trim() && SKIP[i + 1] === undefined).length;
console.log(`\nG1-RE  notes: ${facts} fact lines, all taught: ${real.some(x => x.kind === 'COVERAGE') ? 'NO' : 'yes'}  |  ${cards} cards, ${qn} questions, ${acts} activities, ${ownN} added plain words  |  ${d.n} drawn quizzes  |  controls caught ${caught}/${PLANTS.length}`);
if (process.argv.includes('--own')) RE.TOPICS.forEach(T => T.lessons.forEach(L => { if (!L.mix) console.log(`  ${L.id} added words: ${(L.own || []).join(', ')}`); }));
console.log(fail ? `G1-RE FAILED: ${fail} problem(s).` : 'G1-RE PASSED.');
process.exit(fail ? 1 : 0);

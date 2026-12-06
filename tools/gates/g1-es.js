/* G1 for Spanish. Run: node tools/gates/g1-es.js   (--max N seeds per lesson, default 300; --quick for a short run)
   The judge is separate from the content: it reads Anya's Spanish word pages afresh (SOURCE.txt, typed from her photos, and
   SHOW.txt, how a meaning is shown), builds its OWN tables, and checks js/es.js against them. It never trusts js/es.js or the build scripts.
   1 COVERAGE  every line of her pages is on a See it card
   2 PAIRS     every Spanish line on a card, option, activity or why line is a line of her pages (accents and ñ exact), with its own
               meaning; numbers 1 to 31, letters, built sentences and birthdays are worked out by the gate from her pages' own words
   3 SHAPE     one right answer; wrong answers really wrong, never a same-meaning twin, never a real line offered as a misspelling
   4 LENGTH    card question 14 words, answer + memory line 25, job, clue and help 14, an option 11
   5 DRAWS + LEAKS  thousands of quizzes and Try its: the right size, never already solved, no question gives away another
   6 PRIVACY   her own birthday (handwritten on one page) and any home town never appear
   7 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };
const QUICK = !!opt('quick'), MAXS = +(opt('max') || (QUICK ? 40 : 300));
const BUILD = process.env.ES_BUILD || path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App', '_build', 'spanish');
const SRC = path.join(BUILD, 'SOURCE.txt'), SHW = path.join(BUILD, 'SHOW.txt'), ESJS = path.join(__dirname, '..', '..', 'js', 'es.js');
const stop = m => { console.error('G1-ES CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(SRC)) stop('the typed pages were not found at ' + SRC + '. Set ES_BUILD to the folder with SOURCE.txt.');
if (!fs.existsSync(SHW)) stop('SHOW.txt was not found at ' + SHW + '.');
const nfc = s => String(s).normalize('NFC');
let ES0 = null; try { ES0 = require(ESJS); } catch (e) { ES0 = null; }

/* ================= the gate's own tables ================= */
const SEC = {}, SLIP = {}; let cur = null;
fs.readFileSync(SRC, 'utf8').split('\n').map(nfc).forEach(raw => {
  const line = raw.replace(/\s+$/, ''); if (!line.trim() || line.startsWith('#')) return;
  if (line.startsWith('==')) { cur = line.slice(3).split(/\s+/)[0]; SEC[cur] = []; return; }
  if (line.startsWith('!')) { const [a, b] = line.slice(1).split('|').map(s => s.trim()); SLIP[a] = b; return; }
  const k = line.indexOf('|'); if (k < 0) stop('a line with no "|": ' + line);
  SEC[cur].push([line.slice(0, k).trim(), line.slice(k + 1).trim()]);
});
['SALUDOS', 'SALUDOS_HAND', 'PERSONA', 'PASION', 'HERMANOS', 'NUM', 'EDAD', 'EDAD_HAND', 'MASCOTAS', 'MASCOTAS_HAND', 'COLORES', 'ALFABETO'].forEach(s => { if (!SEC[s] || !SEC[s].length) stop('SOURCE.txt has no ' + s + ' section.'); });
Object.keys(SEC).forEach(s => { SEC[s] = SEC[s].map(([a, b]) => [SLIP[a] || a, b]); });   // her slips: the line is taught in the right form
const SHOW = {}, BUILT = {};
fs.readFileSync(SHW, 'utf8').split('\n').map(nfc).forEach(raw => { const l = raw.trim(); if (!l || l.startsWith('#')) return; const [a, b] = l.split('=>').map(s => s.trim()); if (a.startsWith('+')) BUILT[a.slice(1)] = b; else SHOW[a] = b; });

const MONTHS = SEC.EDAD.filter(([, b]) => /^(January|February|March|April|May|June|July|August|September|October|November|December)$/.test(b));
if (MONTHS.length !== 12) stop('the months page does not have 12 months');
const MONTH_EN = MONTHS.map(x => x[1]);
const key = s => nfc(s).replace(/(?<!…)\.$/, '').trim();          // a line as the app shows it: no closing full stop
const low = e => /^I\b|^I’|^\d/.test(e) || MONTH_EN.some(m => e.startsWith(m)) ? e : e.charAt(0).toLowerCase() + e.slice(1);
const cap = e => e.charAt(0).toUpperCase() + e.slice(1);
const enShow = e => low(e.replace(/'/g, '’').replace(/(?<!…)\.$/, '').trim());
const F0 = []; function fault0(kind, msg) { F0.push({ kind, msg }); }
const FORM = {}, ROWS = [], SINGLE = {}, SLASHW = {};
/* "divertido/a" is one word with a boy form and a girl form, shown "divertido / divertida" */
const slash = a => { let m = /^(.+)o\/a$/.exec(a); if (m) return { show: `${m[1]}o / ${m[1]}a`, boy: m[1] + 'o', girl: m[1] + 'a' };
  if (a.includes('/')) { const [x, y] = a.split('/').map(s => key(s.trim())); return { show: `${x} / ${y}`, boy: x, girl: y }; } return null; };
const addForm = (es, en, sec, row = true) => {
  const sl = slash(es), k = sl ? sl.show : key(es), e = SHOW[es] != null ? SHOW[es] : SHOW[k] != null ? SHOW[k] : null;
  if (e == null && /\/|\(male/.test(en)) fault0('PAIRS', `"${es}": the printed English "${en}" needs a SHOW.txt line`);
  if (sl) { SLASHW[k] = sl; SINGLE[sl.boy] = [k, 'boy']; SINGLE[sl.girl] = [k, 'girl']; }
  if (!(k in FORM)) FORM[k] = e != null ? e : /^[¿¡A-ZÁÉÍÓÚÑ]/.test(k) ? cap(enShow(en)) : enShow(en);   // a whole line's meaning starts with a capital
  if (row) ROWS.push([k, sec]);
};
['SALUDOS', 'SALUDOS_HAND', 'PERSONA', 'PASION', 'HERMANOS', 'EDAD', 'EDAD_HAND', 'MASCOTAS', 'MASCOTAS_HAND', 'COLORES'].forEach(s => SEC[s].forEach(([a, b]) => addForm(a, b, s)));
['Soy hijo único.', 'Soy hija única.'].forEach(a => { if (SHOW[a]) FORM[key(a)] = SHOW[a]; });
/* numbers, letters */
const NUMB = {}; SEC.NUM.forEach(([a, b]) => { NUMB[+a] = b; });
for (let n = 1; n <= 31; n++) if (!NUMB[n]) stop('the numbers page has no ' + n);
const NUMOF = {}; Object.keys(NUMB).forEach(n => { NUMOF[NUMB[n]] = +n; ROWS.push([NUMB[n], 'NUM']); });
const LET = {}; SEC.ALFABETO.forEach(([a, b]) => { LET[a] = b; });
const LETOF = {}; Object.keys(LET).forEach(l => { if (LETOF[LET[l]]) stop('two letters said the same: ' + l); LETOF[LET[l]] = l; });
/* the persona words: the girl form, as Anya says it */
const PERSONA = {}; SEC.PERSONA.forEach(([a, b]) => { const sl = slash(a); if (sl) PERSONA[sl.girl] = FORM[sl.show]; else if (!/[?…]/.test(a)) PERSONA[a] = enShow(b); });
const START = (sec, es) => { const r = SEC[sec].find(([a]) => a === es); if (!r) stop(`"${es}" is not in ${sec}`); return r[1].replace(/…$/, '').trim(); };
const expectBuilt = {};
expectBuilt['Me llamo Anya.'] = START('SALUDOS', 'Me llamo…') + ' Anya.';
const soy = START('PERSONA', 'Soy…'); Object.keys(PERSONA).forEach(g => { expectBuilt[`Soy ${g}.`] = `${soy} ${PERSONA[g]}.`; });
const pas = START('PASION', 'Mi pasión es…'); SEC.PASION.filter(([a]) => /^(el|la) /.test(a)).forEach(([a]) => { expectBuilt[`Mi pasión es ${a}.`] = `${pas} ${FORM[a]}.`; });
const ten = START('HERMANOS', 'Tengo…'); SEC.HERMANOS.concat(SEC.MASCOTAS, SEC.MASCOTAS_HAND).filter(([a]) => /^(un|una) /.test(a)).forEach(([a]) => { expectBuilt[`Tengo ${a}.`] = `${ten} ${FORM[key(SHOW[a] ? a : a)]}.`; });
for (let n = 10; n <= 14; n++) expectBuilt[`Tengo ${NUMB[n]} años.`] = `I am ${n} years old.`;
const MLEN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const ORD = d => d + ((d % 10 === 1 && d !== 11) ? 'st' : (d % 10 === 2 && d !== 12) ? 'nd' : (d % 10 === 3 && d !== 13) ? 'rd' : 'th');
const PRIMERO = SEC.EDAD_HAND.find(([, b]) => b === '1st'); if (!PRIMERO) stop('her "Primero = 1st" line is missing');
const dayEs = d => d === 1 ? PRIMERO[0] : NUMB[d];
const bEs = (d, m) => `Mi cumpleaños es el ${dayEs(d)} de ${MONTHS[m][0]}`, bEn = (d, m) => `My birthday is the ${ORD(d)} of ${MONTH_EN[m]}.`;
if (START('EDAD', 'Mi cumpleaños es el… de…') !== 'My birthday is the… of') stop('the birthday line is not as printed');
const HERS = [26, 0];                                                // her own date, from her page: NEVER shown (checked, not used)
const DAYOF = {}; for (let d = 1; d <= 31; d++) DAYOF[dayEs(d)] = d;
const MOF = {}; MONTHS.forEach(([es], i) => { MOF[es] = i; });
function bday(s) { const m = /^Mi cumpleaños es el (.+) de (\S+?)\.?$/.exec(nfc(s)); if (!m || DAYOF[m[1]] == null || MOF[m[2]] == null) return null;
  const d = DAYOF[m[1]], mo = MOF[m[2]]; return { d, m: mo, en: bEn(d, mo), ok: d <= MLEN[mo], hers: d === HERS[0] && mo === HERS[1] }; }
Object.keys(BUILT).forEach(es => { const b = bday(es), want = b ? (b.ok && !b.hers ? b.en : null) : expectBuilt[es];
  if (want == null) fault0('PAIRS', `SHOW.txt builds "${es}", which is not a start plus an ending of her pages`);
  else if (want !== BUILT[es]) fault0('PAIRS', `"${es}" is shown as "${BUILT[es]}", her pages' parts say "${want}"`);
  FORM[key(es)] = BUILT[es].replace(/(?<!…)\.$/, ''); ROWS.push([key(es), 'BUILT']); });
['Me llamo Anya.', 'Soy lista.', 'Mi pasión es el fútbol.', 'Tengo un perro.', 'Tengo doce años.'].forEach(es => { if (!(es in BUILT)) fault0('COVERAGE', `the sentence "${es}" is not built`); });
Object.keys(SHOW).forEach(a => { const sl = slash(a); if (!((sl ? sl.show : key(a)) in FORM)) fault0('PAIRS', `SHOW.txt line "${a}" is not a line of her pages`); });

/* same-meaning groups (the judge's own): two of these are never a right and a wrong answer together */
const GROUPS = [['well', 'very well', 'fine, thanks', 'great'], ['awful', 'bad'], ['see you later!', 'goodbye!'], ['great', 'brilliant', 'cool', 'fantastic']];
const base = e => e.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').replace(/[.!?]+$/, '').trim(), par = e => ((e.match(/\(([^)]*)\)\s*$/) || [])[1] || '');
const bare = b => b.replace(/^(i am|i have|my passion is) /, '');
function twins(e1, e2) {
  const b1 = base(e1), b2 = base(e2), p1 = par(e1), p2 = par(e2);
  if (b1 === b2) return !(p1 && p2 && p1 !== p2);
  const c1 = bare(b1), c2 = bare(b2);
  if (c1 === c2) return true;                                        // "a dog" and "I have a dog"
  return GROUPS.some(g => g.includes(c1) && g.includes(c2));
}
const GOOD = GROUPS[0], BAD = GROUPS[1];
const ALLES = () => Object.keys(FORM).concat(Object.keys(NUMOF), Object.keys(SINGLE));
const nrm = s => nfc(s).toLowerCase().replace(/'/g, '’').replace(/[.?!,…¿¡]/g, ' ').replace(/\s+/g, ' ').trim();
const REAL = new Set(ALLES().map(nrm));
const enOf = es => { const k = key(es); if (FORM[k] != null) return FORM[k]; if (NUMOF[es] != null) return String(NUMOF[es]); const b = bday(es); return b && b.ok ? key(b.en) : null; };
const words = s => String(s || '').split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B1 = '(?<![\\p{L}’\'-])', B2 = '(?![\\p{L}’\'-])';
const esRe = g => new RegExp(B1 + esc(key(g).replace(/[?!]$/, '')) + B2, 'iu');
const enRe = e => /^\d+$/.test(e) ? new RegExp('(?<!\\d)' + e + '(?!\\d)') : new RegExp(B1 + esc(e.replace(/[.?!]$/, '')) + B2, 'iu');
const stopEnd = s => /[?.!…]$/.test(s) ? '' : '.';
/* the gate's own pictures for the picture matches */
const PICS = { '🎵': 'la música', '⚽': 'el fútbol', '🎾': 'el tenis', '🏅': 'el deporte', '🐇': 'un conejo', '🐈': 'un gato', '🐕': 'un perro', '🐟': 'un pez', '🐁': 'un ratón',
  '🐍': 'una serpiente', '🐢': 'una tortuga', '🐎': 'un caballo', '🐦': 'un pájaro', '🕷️': 'una araña', '🐹': 'un hámster', '⬜': 'blanco / blanca', '🟨': 'amarillo / amarilla',
  '⬛': 'negro / negra', '🟥': 'rojo / roja', '🟩': 'verde', '🟫': 'marrón', '🟦': 'azul', '🟧': 'naranja', '🩶': 'gris', '🩷': 'rosa' };
/* her own date and town: built from parts so this file does not carry them either */
const SECRET = [['veinti', 'séis de enero'], ['26', 'th of January'], ['26', ' de enero'], ['26', ' January'], ['January ', '26']].map(p => p.join(''));
if (process.env.ES_DUMP) { console.log(JSON.stringify({ FORM, ROWS, BUILT: expectBuilt, n: ROWS.length }, null, 1)); process.exit(0); }

/* ================= the checks ================= */
function check(ES, o = {}) {
  const F = F0.slice(), fault = (kind, msg) => F.push({ kind, msg });
  const lessons = []; ES.TOPICS.forEach(T => T.lessons.forEach(L => lessons.push([T, L])));
  const cards = []; lessons.forEach(([T, L]) => (L.cards || []).forEach(c => cards.push([T, L, c])));
  const len = (s, n, what, where) => { if (words(s) > n) fault('LENGTH', `${where}: ${what} has ${words(s)} words (limit ${n}): "${s}"`); };
  const priv = (x, where) => { const t = JSON.stringify(x); SECRET.forEach(s => { if (t.includes(s)) fault('PRIVACY', `${where}: her own birthday is shown`); });
    if (/Vivo en [\p{L}]/u.test(t)) fault('PRIVACY', `${where}: a town is filled in after "Vivo en"`); };
  priv(ES.DATA || {}, 'the data');

  /* ---------- COVERAGE ---------- */
  const shown = new Set(cards.filter(([, , c]) => c.kind !== 'spell').map(([, , c]) => c.kind === 'letter' ? 'L:' + c.ga : key(c.ga)));
  ROWS.forEach(([es, sec]) => { if (!shown.has(key(es))) fault('COVERAGE', `${sec}: "${es}" is not on any See it card`); });
  Object.keys(LET).forEach(l => { if (!shown.has('L:' + l)) fault('COVERAGE', `ALFABETO: the letter ${l} is not on any See it card`); });

  /* ---------- PAIRS: every card ---------- */
  const dbl = (x, where) => { if (typeof x === 'string') { if (/[?!][”’\"]? ?\.|(?<![.…])\.[”’\"]? ?\.(?!\.)|\.[’”]\?/.test(x)) fault('SHAPE', `${where}: a doubled stop: "${x}"`); }
    else if (x && typeof x === 'object') Object.values(x).forEach(v => dbl(v, where)); };
  cards.forEach(([T, L, c]) => {
    const where = `${T.id}/${L.id} card "${c.ga}"`; dbl(c, where);
    len(c.q, 14, 'the question', where); len((c.a || '') + ' ' + (c.hook || ''), 25, 'the answer and memory line', where);
    if (c.kind === 'word') {
      const e = FORM[key(c.ga)];
      if (e == null) { fault('PAIRS', `${where}: not a line of her pages`); return; }
      if (c.en !== e) fault('PAIRS', `${where}: means "${c.en}", her pages say "${e}"`);
      if (c.q !== `What does “${c.ga}” mean?`) fault('PAIRS', `${where}: question "${c.q}"`);
      if (c.a !== `“${c.ga}” means: ${cap(e)}${stopEnd(e)}`) fault('PAIRS', `${where}: answer "${c.a}" does not say "${cap(e)}"`);
      if (c.pic && PICS[c.pic] && PICS[c.pic] !== key(c.ga) && !key(c.ga).endsWith(PICS[c.pic].replace(/^(el|la) /, ''))) {
        if (!new RegExp(B1 + esc(PICS[c.pic].split(' / ')[0].replace(/^(un|una|el|la) /, '')) + B2, 'u').test(c.ga)) fault('PAIRS', `${where}: the picture ${c.pic} is ${PICS[c.pic]}`); }
    } else if (c.kind === 'num') {
      const n = NUMOF[c.ga]; if (n == null) { fault('PAIRS', `${where}: not a number of her pages`); return; }
      if (c.en !== String(n) || c.a !== `“${c.ga}” is ${n}.` || c.q !== `What number is “${c.ga}”?` || (c.pic && c.pic !== String(n))) fault('PAIRS', `${where}: says ${c.en} / "${c.a}", it is ${n}`);
    } else if (c.kind === 'letter') {
      const s = LET[c.ga]; if (s == null) { fault('PAIRS', `${where}: not a letter of her alphabet page`); return; }
      if (c.en !== s || c.q !== `How do you say the letter ${c.ga}?` || c.a !== `${c.ga} is said “${s}”.`) fault('PAIRS', `${where}: says "${c.en}" / "${c.a}", her page says "${s}"`);
    } else if (c.kind === 'spell') {
      const e = enOf(c.ga); if (e == null) { fault('PAIRS', `${where}: not a line of her pages`); return; }
      const e0 = e.replace(/(?<!…)\.$/, ''); if (c.en !== e0) fault('PAIRS', `${where}: spells "${c.en}", the line means "${e0}"`);
      const ask = /^\d+$/.test(e0) ? e0 : `‘${/^[¿¡A-ZÁÉÍÓÚÑ]/.test(c.ga) || /[?!]$/.test(e0) ? cap(e0) : e0}’`;
      if (c.q !== `How do you spell ${ask} in Spanish?`) fault('PAIRS', `${where}: question "${c.q}" should be "How do you spell ${ask} in Spanish?"`);
      if (c.a !== `It is spelt “${c.ga}”${/[?!.]$/.test(c.ga) ? '' : '.'}`) fault('PAIRS', `${where}: answer "${c.a}"`);
      (c.wrong || []).forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of her pages`); if (nrm(w) === nrm(c.ga)) fault('SHAPE', `${where}: the misspelling "${w}" is the right spelling`); });
      if ((c.wrong || []).length < 3) fault('SHAPE', `${where}: fewer than 3 misspellings`);
      Object.keys(FORM).forEach(g => { if (g !== key(c.ga) && FORM[g].toLowerCase() === e0.toLowerCase()) fault('SHAPE', `${where}: "${g}" also means "${e0}", so the spelling has two answers`); });
    } else fault('PAIRS', `${where}: unknown card kind ${c.kind}`);
  });

  /* ---------- a quiz question, worked out by the gate ---------- */
  function qcheck(q, where) {
    len(q.prompt, 14, 'the question', where); q.options.forEach(x => len(x, 11, 'an option', where));
    if (new Set(q.options.map(x => x.toLowerCase())).size !== q.options.length || q.options.length !== 4) fault('SHAPE', `${where}: needs 4 different options: ${q.options.join(' / ')}`);
    const right = q.options[q.answer], wrong = q.options.filter((x, i) => i !== q.answer); let m, truth, why, keys = [];
    const okDate = (s, w) => { const b = bday(s); if (!b) return; if (!b.ok) fault('PAIRS', `${w}: "${s}" is not a real date`); if (b.hers) fault('PRIVACY', `${w}: her own birthday is used`); };
    if ((m = /^What does “(.+)” mean\?$/.exec(q.prompt))) {
      const b = bday(m[1]); okDate(m[1], where);
      const e = enOf(m[1]); if (e == null) { fault('PAIRS', `${where}: "${m[1]}" is not a line of her pages`); return []; }
      if (/\.$/.test(m[1])) fault('SHAPE', `${where}: a full stop inside the quote: "${q.prompt}"`);
      truth = cap(e); keys = [[m[1], e]]; why = `“${m[1]}” means: ${cap(e)}${stopEnd(e)}`;
      if (b) { keys.push([MONTHS[b.m][0], MONTH_EN[b.m]], [dayEs(b.d), String(b.d)]);
        wrong.forEach(w => { const x = /^My birthday is the (\d+)(st|nd|rd|th) of (\w+)$/.exec(w), d = x && +x[1], mo = x ? MONTH_EN.indexOf(x[3]) : -1;
          if (!x) { if (!Object.keys(FORM).some(g => cap(FORM[g]) === w)) fault('PAIRS', `${where}: wrong answer "${w}" is neither a birthday nor the meaning of a line of her pages`); else if (q.kind === 'bday') fault('SHAPE', `${where}: a made-up birthday has a wrong answer that is not a birthday: "${w}"`); }
          else if (mo < 0 || ORD(d) !== x[1] + x[2] || d > MLEN[mo]) fault('SHAPE', `${where}: wrong answer "${w}" is not a real birthday`);
          else if (d === HERS[0] && mo === HERS[1]) fault('PRIVACY', `${where}: her own birthday is offered`); }); }
      else wrong.forEach(w => { const of = Object.keys(FORM).filter(g => cap(FORM[g]) === w); if (!of.length) fault('PAIRS', `${where}: wrong answer "${w}" is not the meaning of a line of her pages`);
        if (twins(w, e)) fault('SHAPE', `${where}: wrong answer "${w}" means the same as "${e}"`); });
    } else if ((m = /^Which one means ‘(.+)’\?$/.exec(q.prompt))) {
      if (/(?<!…)\.$/.test(m[1])) fault('SHAPE', `${where}: a full stop before the question mark: "${q.prompt}"`);
      const E = m[1].replace(/(?<!…)\.$/, ''); okDate(right, where);
      truth = (enOf(right) || '').replace(/(?<!…)\.$/, '') === E ? right : null; keys = [[right, E]];
      if (!truth) { fault('SHAPE', `${where}: the marked "${right}" does not mean "${E}"`); truth = right; }
      why = `“${right}” means: ${cap(E)}${stopEnd(E)}`;
      const b = bday(right); if (b) keys.push([MONTHS[b.m][0], MONTH_EN[b.m]], [dayEs(b.d), String(b.d)]);
      wrong.forEach(w => { okDate(w, where); const e = enOf(w); if (e == null) { fault('PAIRS', `${where}: wrong answer "${w}" is not a line of her pages`); return; }
        if (twins(e, E)) fault('SHAPE', `${where}: wrong answer "${w}" (${e}) means the same as "${E}"`); });
    } else if ((m = /^What number is “(.+)”\?$/.exec(q.prompt))) {
      const n = NUMOF[m[1]]; if (n == null) { fault('PAIRS', `${where}: "${m[1]}" is not a number word`); return []; }
      truth = String(n); why = `“${m[1]}” is ${n}.`; keys = [[m[1], String(n)]];
      wrong.forEach(w => { if (!/^\d+$/.test(w) || +w < 1 || +w > 31) fault('SHAPE', `${where}: wrong answer "${w}" is not a number 1 to 31`); });
    } else if ((m = /^Which one is (\d+)\?$/.exec(q.prompt))) {
      truth = NUMB[+m[1]]; why = `“${truth}” is ${m[1]}.`; keys = [[truth, m[1]]];
      wrong.forEach(w => { if (NUMOF[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a number word of her pages`); });
    } else if ((m = /^What is “(.+)” ([+−]) “(.+)”\?$/.exec(q.prompt))) {
      const a = NUMOF[m[1]], b = NUMOF[m[3]]; if (a == null || b == null) { fault('PAIRS', `${where}: a number in "${q.prompt}" is not a number word`); return []; }
      const r = m[2] === '+' ? a + b : a - b; if (r < 1 || r > 31) { fault('SHAPE', `${where}: the answer ${r} is not 1 to 31`); return []; }
      truth = NUMB[r]; why = `${a} ${m[2]} ${b} = ${r}, so it is “${truth}”.`; keys = [[m[1], String(a)], [m[3], String(b)], [truth, String(r)]];
      wrong.forEach(w => { if (NUMOF[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a number word`); });
    } else if ((m = /^How do you say the letter (.+)\?$/.exec(q.prompt))) {
      truth = LET[m[1]]; if (truth == null) { fault('PAIRS', `${where}: "${m[1]}" is not a letter of her page`); return []; }
      why = `${m[1]} is said “${truth}”.`; keys = [[m[1], truth]];
      wrong.forEach(w => { if (LETOF[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a letter sound of her page`); });
    } else if ((m = /^Which letter is said “(.+)”\?$/.exec(q.prompt))) {
      truth = LETOF[m[1]]; if (truth == null) { fault('PAIRS', `${where}: "${m[1]}" is not a letter sound of her page`); return []; }
      why = `${truth} is said “${m[1]}”.`; keys = [[truth, m[1]]];
      wrong.forEach(w => { if (LET[w] == null) fault('PAIRS', `${where}: wrong answer "${w}" is not a letter`); });
    } else if ((m = /^Which is the right spelling of (?:‘(.+)’|(\d+))\?$/.exec(q.prompt))) {
      const e = m[1] || m[2]; truth = m[2] ? NUMB[+m[2]] : ((enOf(right) || '').replace(/(?<!…)\.$/, '').toLowerCase() === e.toLowerCase() ? right : null);
      if (!truth) { fault('SHAPE', `${where}: the marked "${right}" is not the Spanish for "${e}"`); truth = right; }
      why = `It is spelt “${truth}”${/[?!.]$/.test(truth) ? '' : '.'}`; keys = [[truth, e]];
      wrong.forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of her pages`); });
    } else { fault('SHAPE', `${where}: a question the gate does not know: "${q.prompt}"`); return []; }
    if (right !== truth) fault('SHAPE', `${where}: marks "${right}", the answer is "${truth}"`);
    wrong.forEach(w => { if (w === truth) fault('SHAPE', `${where}: a wrong answer is right`); });
    if (q.why !== why) fault('PAIRS', `${where}: the why line "${q.why}" should be "${why}"`);
    return keys;
  }

  /* ---------- a Try it, worked out by the gate ---------- */
  const QA = { '¿Cómo te llamas?': x => x === 'Me llamo Anya', '¿Dónde vives?': x => x === 'Vivo en…', '¿Qué tal?': x => x === 'Bien, gracias',
    '¿Cuántos años tienes?': x => /^Tengo (\S+) años$/.test(x) && FORM[x] != null, '¿Cuándo es tu cumpleaños?': x => { const b = bday(x); return !!(b && b.ok && !b.hers); },
    '¿Tienes hermanos?': x => x === 'No tengo hermanos' || (/^Tengo un/.test(x) && /herman/.test(x) && FORM[x] != null), '¿Tienes mascotas?': x => x === 'No tengo mascotas' || (/^Tengo un/.test(x) && FORM[x] != null && !/herman/.test(x)) };
  const CHAT = ['¡Hola!', '¿Qué tal?', 'Bien, gracias', '¿Y tú?'];
  const SOYG = {}; Object.keys(PERSONA).forEach(g => { SOYG[`Soy ${g}`] = `I am ${PERSONA[g]}`; });   // only the girl forms: Anya is a girl
  function tcheck(act, where, L) {
    len(act.job, 14, 'the job', where); len(act.clue, 14, 'the clue', where);
    (ES.HELP[act.kind] || []).forEach(h => len(h, 14, 'the help', where));
    if (act.kind === 'order') {
      const xs = act.items.map(x => x.text); if (xs.length < 4) fault('DRAWS', `${where}: only ${xs.length} to order`);
      const inOrder = act.items.slice().sort((a, b) => a.k - b.k).map(x => x.text);
      if (act.items.every((x, i) => x.k === i)) fault('DRAWS', `${where}: already in order`);
      let m = /^Spell ‘(.+)’ out loud\. Tap the letters in order\.$/.exec(act.job);
      if (m) { const w = m[1], ls = [...w.normalize('NFC').toUpperCase()];
        if (!REAL.has(nrm(w)) && !Object.keys(FORM).some(g => nrm(g) === nrm(w))) fault('PAIRS', `${where}: "${w}" is not a word of her pages`);
        if (new Set(ls).size !== ls.length) fault('SHAPE', `${where}: "${w}" has a letter twice, so the order has two answers`);
        const want = ls.map(l => LET[l]); if (want.join('|') !== inOrder.join('|')) fault('PAIRS', `${where}: "${w}" is said ${want.join(', ')}, not ${inOrder.join(', ')}`);
        const c = /^The first letter is (.)\.$/.exec(act.clue); if (act.clue && /first letter/.test(act.clue) && (!c || c[1] !== ls[0])) fault('PAIRS', `${where}: the clue "${act.clue}" is wrong`);
        return; }
      const rank = t => NUMOF[t] != null ? NUMOF[t] : MOF[t] != null ? MOF[t] : CHAT.indexOf(key(t));
      const want = inOrder.map(rank);
      if (want.some(v => v == null || v < 0)) fault('PAIRS', `${where}: "${inOrder.join(' / ')}" cannot be put in order`);
      for (let i = 1; i < want.length; i++) if (!(want[i] > want[i - 1])) fault('PAIRS', `${where}: the right order is not first to last: ${inOrder.join(', ')}`);
      if (MOF[inOrder[0]] != null && !/January/.test(act.job)) fault('SHAPE', `${where}: months but the job does not say start with January`);
    } else if (act.kind === 'match') {
      if (act.left.length < 3) fault('DRAWS', `${where}: only ${act.left.length} pairs`);
      const R = {}; act.right.forEach(x => { R[x.k] = x.text; });
      if (act.right.every((x, i) => x.k === act.left[i].k)) fault('DRAWS', `${where}: already matched`);
      const rights = act.left.map(l => R[l.k]), lefts = act.left.map(l => l.text);
      act.left.forEach(l => { const a = l.text, b = R[l.k];
        if (/^\p{Extended_Pictographic}|^[⬜⬛]/u.test(a)) { if (PICS[a] !== b) fault('PAIRS', `${where}: the picture ${a} is matched to "${b}"; it is ${PICS[a] || 'not in the gate’s picture list'}`); return; }
        if (LET[a] != null) { if (LET[a] !== b) fault('PAIRS', `${where}: ${a} is said "${LET[a]}", not "${b}"`); return; }
        if (QA[a] && QA[a](b)) return;
        const e = enOf(a); if (e != null && (e === b || String(NUMOF[a]) === b)) return;
        fault('PAIRS', `${where}: "${a}" is matched to "${b}", which her pages do not give`); });
      [lefts, rights].forEach(side => side.forEach((x, i) => side.forEach((y, j) => { if (i < j && x.toLowerCase() === y.toLowerCase()) fault('SHAPE', `${where}: two cards read "${x}"`); })));
      rights.forEach((x, i) => rights.forEach((y, j) => { if (i < j && x !== y && !/^\d/.test(x) && enOf(lefts[i]) === x && enOf(lefts[j]) === y && twins(x, y)) fault('SHAPE', `${where}: "${x}" and "${y}" mean the same, so the match has two answers`); }));
      if (Object.keys(QA).includes(lefts[0])) lefts.forEach((a, i) => rights.forEach((b, j) => { if (i !== j && QA[a] && QA[a](b)) fault('SHAPE', `${where}: "${b}" also answers "${a}"`); }));
    } else if (act.kind === 'sort') {
      if (act.items.length < 4) fault('DRAWS', `${where}: only ${act.items.length} to sort`);
      act.items.forEach(it => { const bin = act.bins[it.right], t = it.text, e = enOf(t); let ok;
        if (/^Good$|^Bad$/.test(bin)) ok = e != null && (bin === 'Good' ? GOOD : BAD).includes(base(e)) && !(bin === 'Good' ? BAD : GOOD).includes(base(e));
        else if (/^Boy word$|^Girl word$/.test(bin)) ok = SINGLE[t] && SINGLE[t][1] === (bin === 'Boy word' ? 'boy' : 'girl') && SINGLE[t][0] !== 'Soy hijo único / Soy hija única';
        else if (/^A boy$|^A girl$/.test(bin)) { const g = /^una |^Soy hija/.test(t) ? 'A girl' : /^un |^Soy hijo/.test(t) ? 'A boy' : null; ok = g === bin && (enOf(t) != null || SINGLE[t]); }
        else if (/^un$|^una$/.test(bin)) ok = FORM[`${bin} ${t}`] != null && FORM[`${bin === 'un' ? 'una' : 'un'} ${t}`] == null;
        else if (/^It changes$|^It stays the same$/.test(bin)) { const sw = Object.keys(SLASHW).find(k => SLASHW[k].boy === t), col = SEC.COLORES.some(([a]) => a === t || a === t + '/a');
          ok = col && (bin === 'It changes' ? !!sw : !sw); }
        if (!ok) fault('PAIRS', `${where}: "${t}" is put in "${bin}"`); len(t, 14, 'a card', where); });
    } else if (act.kind === 'gap') {
      if (act.items.length < 3) fault('DRAWS', `${where}: only ${act.items.length} gaps`);
      act.items.forEach(it => { const right = it.bins[it.right], wrong = it.bins.filter((x, i) => i !== it.right); let m; len(it.text, 14, 'a gap line', where);
        if (new Set(it.bins).size !== it.bins.length) fault('SHAPE', `${where}: two choices read the same: ${it.bins.join(' / ')}`);
        if ((m = /^“(.+)” means ___\.$/.exec(it.text))) { const e = enOf(m[1]); if (e == null) { fault('PAIRS', `${where}: "${m[1]}" is not a line of her pages`); return; }
          if (right !== e) fault('PAIRS', `${where}: "${m[1]}" means "${e}", not "${right}"`);
          wrong.forEach(w => { if (!Object.values(FORM).includes(w)) fault('PAIRS', `${where}: "${w}" is not a meaning of a line of her pages`); if (twins(w, e) || w === e) fault('SHAPE', `${where}: wrong answer "${w}" means the same as "${e}"`); });
        } else if ((m = /^The (\d+)(st|nd|rd|th) of (\w+): el ___ de (\S+)\.$/.exec(it.text))) {
          const d = +m[1], mo = MONTH_EN.indexOf(m[3]);
          if (ORD(d) !== m[1] + m[2] || mo < 0 || MONTHS[mo][0] !== m[4]) fault('PAIRS', `${where}: "${it.text}" does not fit together`);
          if (right !== dayEs(d)) fault('PAIRS', `${where}: the ${ORD(d)} is "el ${dayEs(d)}", not "el ${right}"`);
          wrong.forEach(w => { if (w === dayEs(d)) fault('SHAPE', `${where}: wrong answer "${w}" is right`); });
        } else if ((m = /^(.+): (.+)$/.exec(it.text)) && m[2].includes('___')) {
          const fill = x => m[2].replace('___', x), en = m[1].toLowerCase();
          const okLine = g => { const k = key(g); const e = /^Soy /.test(k) ? SOYG[k] : enOf(k); return e != null && e.replace(/(?<!…)\.$/, '').toLowerCase() === en; };
          if (!okLine(fill(right))) fault('PAIRS', `${where}: "${fill(right)}" does not mean "${m[1]}"`);
          wrong.forEach(w => { if (okLine(fill(w))) fault('SHAPE', `${where}: "${fill(w)}" also means "${m[1]}"`); });
          if (/^Soy /.test(m[2]) && !/girl/.test(act.job)) fault('SHAPE', `${where}: the job does not say Anya is a girl`);
        } else if ((m = /^“(.+)” ([+−]) “(.+)” = ___$/.exec(it.text))) {
          const a = NUMOF[m[1]], b = NUMOF[m[3]], r = m[2] === '+' ? a + b : a - b;
          if (a == null || b == null || r < 1 || r > 31 || right !== NUMB[r]) fault('PAIRS', `${where}: ${a} ${m[2]} ${b} is ${r}, not "${right}"`);
          wrong.forEach(w => { if (NUMOF[w] == null || NUMOF[w] === r) fault('SHAPE', `${where}: wrong answer "${w}"`); });
        } else if ((m = /^The letter (.+) is said ___\.$/.exec(it.text))) {
          if (LET[m[1]] !== right) fault('PAIRS', `${where}: ${m[1]} is said "${LET[m[1]]}", not "${right}"`);
          wrong.forEach(w => { if (LETOF[w] == null || w === LET[m[1]]) fault('SHAPE', `${where}: wrong answer "${w}"`); });
        } else if ((m = /^(?:‘(.+)’|(\d+)) in Spanish is ___\.$/.exec(it.text))) {
          const e = m[1] || m[2], ok = m[2] ? right === NUMB[+m[2]] : (enOf(right) || '').replace(/(?<!…)\.$/, '').toLowerCase() === e.toLowerCase();
          if (!ok) fault('PAIRS', `${where}: "${right}" is not the Spanish for ${e}`);
          wrong.forEach(w => { if (REAL.has(nrm(w))) fault('SHAPE', `${where}: the misspelling "${w}" is a real line of her pages`); });
        } else fault('SHAPE', `${where}: a gap the gate does not know: "${it.text}"`); });
    } else if (act.kind === 'spell') {
      if (act.items.length < 3) fault('DRAWS', `${where}: only ${act.items.length} to spell`);
      act.items.forEach(it => { const m = /^Spell (?:‘(.+)’|(\d+)) in Spanish\.$/.exec(it.text); len(it.text, 14, 'a spelling', where);
        if (!m) { fault('SHAPE', `${where}: a spelling the gate does not know: "${it.text}"`); return; }
        const ok = m[2] ? it.right === NUMB[+m[2]] : (enOf(it.right) || '').replace(/(?<!…)\.$/, '').toLowerCase() === m[1].toLowerCase();
        if (!ok) fault('PAIRS', `${where}: "${it.right}" is not the Spanish for ${m[1] || m[2]}`);
        const ls = [...it.right].filter(ch => /\p{L}/u.test(ch)), shown = [...it.hint].filter(ch => /\p{L}/u.test(ch));
        if (shown.join('') !== ls.slice(0, shown.length).join('') || shown.length > Math.ceil(ls.length / 3) || !shown.length) fault('SHAPE', `${where}: the help "${it.hint}" is not the start of "${it.right}"`);
        const mk = g => ES.mark({ kind: 'spell', items: [it] }, [g])[0];
        if (!mk(it.right.toUpperCase() + ' ')) fault('SHAPE', `${where}: typing "${it.right}" in capitals is marked wrong`);
        if (!mk(it.right.replace(/[¿¡?!.]/g, ''))) fault('SHAPE', `${where}: typing "${it.right}" without ¿ ¡ ? ! or the full stop is marked wrong`);
        if (/[áéíóú]/i.test(it.right) && mk(it.right.normalize('NFD').replace(/́/g, '').normalize('NFC'))) fault('SHAPE', `${where}: "${it.right}" with no accents is marked right`);
        if (/ñ/i.test(it.right) && mk(it.right.replace(/ñ/g, 'n'))) fault('SHAPE', `${where}: "${it.right}" with n for ñ is marked right`); });
    } else fault('SHAPE', `${where}: unknown activity ${act.kind}`);
  }

  /* ---------- DRAWS + LEAKS ---------- */
  const nd = o.draws || MAXS;
  lessons.forEach(([T, L]) => {
    const nc = (L.cards || []).length, want = L.mix ? 10 : L.gen ? 8 : Math.min(8, nc, L.quiz || 8);
    if (ES.quizN(L) !== want) fault('DRAWS', `${T.id}/${L.id}: quizN is ${ES.quizN(L)}, not ${want}`);
    for (let s = 1; s <= nd; s++) {
      const qs = ES.quizSet(T.id, L, 3000 + s), where = `${T.id}/${L.id} quiz ${s}`;
      if (qs.length !== want) fault('DRAWS', `${where}: ${qs.length} questions, not ${want}`);
      const ks = qs.map((q, k) => qcheck(q, `${where} q${k + 1}`)); qs.forEach((q, k) => { dbl(q, `${where} q${k + 1}`); priv(q, `${where} q${k + 1}`); });
      if (new Set(qs.map(q => q.prompt)).size !== qs.length) fault('DRAWS', `${where}: a question is asked twice`);
      qs.forEach((qi, a) => { const hay = qi.prompt + ' ' + qi.why; qs.forEach((qj, b) => { if (a === b) return;
        const k = (ks[b] || []).find(([g, e]) => esRe(g).test(hay) && enRe(e).test(hay)); if (k) fault('LEAKS', `${T.id}/${L.id}: "${qi.prompt}" gives away "${k[0]}" = ${k[1]}, the answer to "${qj.prompt}"`); }); });
      if (!L.mix && s <= Math.max(20, nd / 4)) ES.trySet(L, 500 + s).forEach((act, i) => { tcheck(act, `${T.id}/${L.id} try ${s}.${i + 1}`, L); dbl(act, `${T.id}/${L.id} try ${s}.${i + 1}`); priv(act, `${T.id}/${L.id} try ${s}.${i + 1}`); });
    }
  });
  return F;
}

/* ================= run, then the planted controls ================= */
if (!ES0) { console.log('G1-ES FAILED: js/es.js is missing or does not load.'); process.exit(1); }
const KINDS = ['COVERAGE', 'PAIRS', 'SHAPE', 'LENGTH', 'DRAWS', 'LEAKS', 'PRIVACY'];
const sig = f => f.kind + ' ' + f.msg.replace(/quiz \d+|try \d+\.\d+|q\d+/g, '#');
const base0 = check(ES0);
/* her birthday and any town must not be in the repo's Spanish file, the build scripts or this gate */
[ESJS, __filename].concat(['content.py', 'es_engine.js', 'SHOW.txt', 'SPEC.md'].map(f => path.join(BUILD, f))).forEach(f => { if (!fs.existsSync(f)) return; const t = fs.readFileSync(f, 'utf8');
  SECRET.forEach(s => { if (t.includes(s)) base0.push({ kind: 'PRIVACY', msg: `${path.basename(f)} has her own birthday in it` }); }); });
const baseSig = new Set(base0.map(sig));
const byKind = {}; base0.forEach(f => { (byKind[f.kind] = byKind[f.kind] || []).push(f); });
KINDS.forEach(k => { const xs = byKind[k] || [], u = [...new Set(xs.map(sig))];
  console.log(`${xs.length ? '✗' : '✓'} ${k}${xs.length ? ': ' + xs.length + ' problem(s)' : ''}`); u.slice(0, 14).forEach(x => console.log('    ' + x.slice(k.length + 1))); if (u.length > 14) console.log(`    … and ${u.length - 14} more`); });

const clone = x => JSON.parse(JSON.stringify(x));
const findCard = (D, ga, kind) => { for (const T of D.topics) for (const L of T.lessons) for (const c of (L.cards || [])) if (c.ga === ga && (kind ? c.kind === kind : c.kind !== 'spell')) return c; return null; };
const swapIn = (c, a, b) => { ['ga', 'q', 'a', 'id'].forEach(f => { if (typeof c[f] === 'string') c[f] = c[f].split(a).join(b); }); };
const wrapQuiz = (api, fn) => { const o2 = Object.create(api); o2.quizSet = (t, L, sd) => api.quizSet(t, L, sd).map(q => { fn(q); return q; }); return o2; };
const markWith = (api, f) => { const o2 = Object.create(api); o2.mark = (act, given) => act.kind === 'spell' ? act.items.map((it, i) => f(given[i] || '') === f(it.right)) : api.mark(act, given); return o2; };
const plain = s => s.normalize('NFC').toLowerCase().replace(/[¿¡?!.,]/g, '').trim();
const fakeBday = (d, dw, mw, mEn) => api => wrapQuiz(api, q => { if (q.kind === 'bday' && /^What does/.test(q.prompt)) { const es = `Mi cumpleaños es el ${dw} de ${mw}`, en = `My birthday is the ${d} of ${mEn}.`;
  q.prompt = `What does “${es}” mean?`; q.options[q.answer] = en; q.why = `“${es}” means: ${en}`; } });
const PLANTS = [
  ['a dropped accent (un ratón → un raton)', 'PAIRS', D => { swapIn(findCard(D, 'un ratón'), 'ratón', 'raton'); }],
  ['her slip taught (una arana)', 'PAIRS', D => { swapIn(findCard(D, 'una araña'), 'araña', 'arana'); }],
  ['6 ↔ 16 in the number table', 'PAIRS', D => { const n = D.read.num; [n['6'], n['16']] = [n['16'], n['6']]; }],
  ['a boy form in her Soy sentence (Soy listo)', 'PAIRS', D => { swapIn(findCard(D, 'Soy lista'), 'Soy lista', 'Soy listo'); }],
  ['a missing card (un pez)', 'COVERAGE', D => { for (const T of D.topics) for (const L of T.lessons) if (L.cards) L.cards = L.cards.filter(c => c.ga !== 'un pez'); }],
  ['a letter sound swapped (G said hota)', 'PAIRS', D => { const c = findCard(D, 'G', 'letter'); c.en = 'hota'; c.a = 'G is said “hota”.'; }],
  ['a month meaning swapped (marzo = April)', 'PAIRS', D => { const m = D.read.months; [m[2][1], m[3][1]] = [m[3][1], m[2][1]]; }],
  ['a wrong picture (🐈 for un perro)', 'PAIRS', D => { for (const T of D.topics) for (const L of T.lessons) (L.tries || []).forEach(t => { if (t.kind === 'match' && t.pairs) t.pairs.forEach(p => { if (p[0] === '🐕') p[0] = '🐈'; if (p[0] === '🐈' && p[1] === 'un gato') p[0] = '🐕'; }); }); }],
  ['a 12-word option', 'LENGTH', null, api => wrapQuiz(api, q => { const w = (q.answer + 1) % 4; q.options[w] = q.options[w] + ' one two three four five six seven eight nine ten eleven twelve'; })],
  ['a same-meaning twin offered as wrong (fatal / Bad)', 'SHAPE', null, api => wrapQuiz(api, q => { if (q.prompt === 'What does “fatal” mean?') q.options[(q.answer + 1) % 4] = 'Bad'; })],
  ['a real line offered as a misspelling', 'SHAPE', D => { findCard(D, 'un perro', 'spell').wrong[0] = 'un gato'; }],
  ['a wrong sum', 'SHAPE', null, api => wrapQuiz(api, q => { if (/^What is “/.test(q.prompt)) q.answer = (q.answer + 1) % 4; })],
  ['a spelling whose meaning another line shares (genial / great)', 'SHAPE', D => { const c = findCard(D, 'un perro', 'spell'); c.ga = 'genial'; c.en = 'great'; c.q = 'How do you spell ‘great’ in Spanish?'; c.a = 'It is spelt “genial”.'; }],
  ['a doubled full stop', 'SHAPE', D => { const c = findCard(D, 'un perro'); c.a = c.a.replace(/\.?$/, '..'); }],
  ['a full stop inside a quoted question', 'SHAPE', null, api => wrapQuiz(api, q => { const m = /^Which one means ‘(.+)’\?$/.exec(q.prompt); if (m && !/\.$/.test(m[1])) q.prompt = `Which one means ‘${m[1]}.’?`; })],
  ['a 15-word card question', 'LENGTH', D => { const c = findCard(D, 'un perro'); c.q = 'What does “un perro” mean? one two three four five six seven eight nine ten eleven'; }],
  ['accents not checked when she types', 'SHAPE', null, api => markWith(api, s => plain(s).normalize('NFD').replace(/́/g, ''))],
  ['n accepted for ñ', 'SHAPE', null, api => markWith(api, s => plain(s).replace(/ñ/g, 'n'))],
  ['a date that does not exist (31 February)', 'PAIRS', null, fakeBday('31st', 'treinta y uno', 'febrero', 'February')],
  ['her own birthday planted', 'PRIVACY', null, fakeBday('26th', 'veinti' + 'séis', 'enero', 'January')],
];
let missed = 0;
if (!ES0.DATA || !ES0.make) { console.log('✗ CONTROLS: js/es.js does not give DATA and make()'); missed = PLANTS.length; }
else PLANTS.forEach(([name, kind, plant, wrap]) => {
  let api;
  try { const D = clone(ES0.DATA); if (plant) plant(D); api = ES0.make(D); if (wrap) api = wrap(api); } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  const got = check(api, { draws: QUICK ? 12 : 40 }).filter(f => f.kind === kind && !baseSig.has(sig(f)));
  if (got.length) console.log(`  caught: ${name}  (${got[0].msg.slice(0, 110)})`); else { missed++; console.log(`✗ NOT CAUGHT: ${name}`); }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base0.length || missed) { console.log(`G1-ES FAILED: ${base0.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-ES PASSED.');

/* G1 for HE (Home Economics). Run: node tools/gates/g1-he.js   (--max N seeds per lesson for the draws, default 300; --quick for a short run)
   The judge is separate from the content: it reads Anya's HE sheet afresh (the Word file, through textutil), builds its OWN tables
   from it, and checks js/he.js against them. It never trusts js/he.js or the build scripts for a rule, a use, a cause or a step.
   From plan.py it takes only the DESIGN: how printed wording is shown, the wrong-answer bans, the short button uses, the help and hook lines.
   1 COVERAGE  every rule, definition, piece of equipment, cooker line, HATTIE line, Eatwell line, first aid row and step is on a See it card
   2 WORDING   shown wording is the sheet's after SHOW: no "+", no "/", no "make us make"
   3 PAIRS     every card, tile, answer and pie slice is paired as on the sheet (name-use, picture-name, rule-kind, cause-prevention-accident ...)
   4 SHAPE     one right answer; every wrong answer from the sheet and really wrong; all the NEVER lists kept; picture questions only names
   5 LENGTH    the app's word limits; picture answers 26 characters at most
   6 LEAKS + DRAWS  thousands of quizzes and Try its: right size, never already solved, no question gives away another
   7 HOOKS + HELP   only plan.py HOOKS and HELP, word for word, on the right questions
   8 PICTURES  every he: picture has its file, is in sw.js, and img/he/CREDITS.md has the credit line
   9 CONTROLS  faults planted on purpose must each be caught, or this gate is not doing its job */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf('--' + n); return i < 0 ? null : (ARG[i + 1] || '1'); };
const QUICK = !!opt('quick'), MAXS = +(opt('max') || (QUICK ? 40 : 300));
const ROOT = path.join(__dirname, '..', '..');
const BUILD = path.join(os.homedir(), 'Desktop', 'Claude Work', 'Anyas App');
const DOC = process.env.HE_SHEET || path.join(BUILD, 'HE', 'Anya HE.docx');
const PLAN = process.env.HE_PLAN || path.join(BUILD, '_build', 'he', 'plan.py');
const stop = m => { console.error('G1-HE CANNOT RUN: ' + m + '\nNothing was checked.'); process.exit(2); };
if (!fs.existsSync(DOC)) stop('the HE sheet was not found at ' + DOC + '. Set HE_SHEET to the Word file.');
if (!fs.existsSync(PLAN)) stop('plan.py was not found at ' + PLAN + '. Set HE_PLAN.');
const readDoc = () => { try { return execFileSync('textutil', ['-convert', 'txt', '-format', 'docx', '-stdout', DOC]).toString(); } catch (e) { return ''; } };
const plain = t => t.length > 500 && !/[\u0000-\u0008\u000e-\u001f]/.test(t);
let TEXT = readDoc(); if (!plain(TEXT)) TEXT = readDoc();
if (!plain(TEXT)) stop('the HE sheet did not read as plain text. Run it again.');
const LINES = TEXT.split('\n').map(s => s.replace(/ /g, ' ').replace(/^•\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);

/* ================= the gate's own tables, from the Word file ================= */
const at = (re, from = 0) => { for (let i = from; i < LINES.length; i++) if (re.test(LINES[i])) return i; stop('the sheet no longer has a line matching ' + re + '. It has changed: read it again.'); };
const between = (a, b) => LINES.slice(a + 1, b);
const pairsOf = xs => { const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]); return out; };
const iPH = at(/^Personal Hygiene Rules$/), iKH = at(/^Kitchen Hygiene Rules$/), iPH2 = at(/^Personal Hygiene Rules$/, iKH), iKH2 = at(/^Kitchen Hygiene Rules$/, iPH2);
const iSR = at(/^Safety Rule$/, iKH2), iSRS = at(/^Safety Rules$/, iSR), iEQ = at(/^What it is used for$/, iSRS), iCK = at(/^The Cooker$/, iEQ);
const iCS = at(/^Cooker Safety$/, iCK), iPR = at(/^Preparation of equipment and ingredients$/, iCS), iFA = at(/^First Aid$/, iPR);
const iPV = at(/^Prevention$/, iFA), iBX = at(/^Contents of a First Aid Box$/, iPV), iMED = at(/^Medicine - not in a First Aid Box$/, iBX);
const iSF = at(/^Simple First Aid$/, iMED), iEW = at(/^Eatwell Guide$/, iSF), iWHY = at(/^Why do we need food/, iEW), iMSG = at(/^Main dietary messages/, iWHY);
const iFOR = at(/^What is the Eatwell Guide used for$/, iMSG), iFIVE = at(/^The five food groups$/, iFOR), iTWO = at(/^Eat most from the two largest groups/, iFIVE);
const iADV = at(/^Main advice$/, iTWO), iSC = at(/^\d-\d - Excellent$/, iADV);
const KINDS = ['personal', 'kitchen', 'safety'];
const RULES = [];   // { text, kind }
between(iPH, iKH).forEach(t => RULES.push({ text: t, kind: 'personal' }));
between(iKH, iPH2).forEach(t => RULES.push({ text: t, kind: 'kitchen' }));
between(iSRS, iEQ - 3).forEach(t => RULES.push({ text: t, kind: 'safety' }));
const DEF = { personal: between(iPH2, iKH2), kitchen: between(iKH2, iSR), safety: between(iSR, iSRS) };
const EQUIP = pairsOf(between(iEQ, iCK)).map(([name, use]) => ({ name, use, key: name.toLowerCase().replace(/ /g, '-') }));
const PARTS = { hob: [], grill: [], oven: [] };
{ let p = null; between(iCK, iCS).forEach(t => { const m = /^(?:The )?(Hob|Grill|Oven)$/i.exec(t); if (m) p = m[1].toLowerCase(); else PARTS[p].push(t); }); }
const CSAFE = { hob: [], grill: [], oven: [] };
{ let p = null; between(iCS, iPR).forEach(t => { const m = /^(Hob|Grill|Oven)$/.exec(t); if (m) p = m[1].toLowerCase(); else t.split(/(?<=[a-z.)])\s+(?=[A-Z])/).forEach(s => CSAFE[p].push(s.replace(/\.$/, ''))); }); }
const HAT = pairsOf(between(iPR, iFA)).map(([letter, line]) => ({ letter, line }));
const WORDS = between(iFA, at(/^Accident$/, iFA)).map(t => { const m = /^(.+?) - (.+)$/.exec(t); return { word: m[1], meaning: m[2] }; });
const ACC = [];     // { name, note, rows:[{cause, prev}] }
{ const xs = between(iPV, iBX); for (let i = 0; i + 6 < xs.length + 1; i += 7) { const m = /^(\S+)(?: (.+))?$/.exec(xs[i]); const rows = []; for (let k = 0; k < 3; k++) rows.push({ cause: xs[i + 1 + 2 * k], prev: (xs[i + 2 + 2 * k] || '').replace(/\.$/, '') }); ACC.push({ name: m[1], note: m[2] || null, rows }); } }
const CAUSES = []; ACC.forEach(a => a.rows.forEach(r => CAUSES.push({ cause: r.cause, prev: r.prev, acc: a.name })));
const BOX = between(iBX, iMED), MED = 'Medicine';
const FA = [];      // { injury, steps }
{ const names = ACC.map(a => a.name); between(iSF, iEW).forEach(t => { if (names.indexOf(t) >= 0) FA.push({ injury: t, steps: [] }); else FA[FA.length - 1].steps.push(t); }); }
const STEPS = []; FA.forEach(f => f.steps.forEach((s, i) => STEPS.push({ step: s, injury: f.injury, n: i + 1 })));
const WHY = between(iWHY, iMSG);
const MSG = []; { const xs = between(iMSG, iFOR); for (let i = 0; i + 1 < xs.length; i += 2) { const m = /^(Cups or glasses of fluid) (Water, .+)$/.exec(xs[i + 1]); MSG.push({ count: xs[i], what: m ? m[1] : xs[i + 1], drinks: m ? m[2] : null }); } }
const GUIDE = between(iFOR, iFIVE), TWO = LINES[iTWO];
const GROUPS = []; { const xs = between(iADV, iSC); for (let i = 0; i + 2 < xs.length + 1; i += 3) GROUPS.push({ full: xs[i], examples: xs[i + 1], advice: xs[i + 2].replace(/\.$/, '') }); }
const SCALE = LINES.slice(iSC, iSC + 4).map(t => { const m = /^(\d)(?:-(\d))? - (.+)$/.exec(t); return { lo: +m[1], hi: +(m[2] || m[1]), band: m[3], line: t }; });
const nr = k => RULES.filter(r => r.kind === k).length;
if (nr('personal') !== 8 || nr('kitchen') !== 8 || nr('safety') !== 10 || EQUIP.length !== 17 || CAUSES.length !== 24 || BOX.length !== 9 || HAT.length !== 6 || GROUPS.length !== 5 || WHY.length !== 5 || GUIDE.length !== 4 || MSG.length !== 3 || STEPS.length !== 13)
  stop(`the sheet gave ${nr('personal')}+${nr('kitchen')}+${nr('safety')} rules, ${EQUIP.length} equipment rows, ${CAUSES.length} causes, ${BOX.length} box items, ${STEPS.length} steps. It has changed: read it again.`);
if (CAUSES.some(c => !c.prev || /\.$/.test(c.cause))) stop('a cause on the sheet is not followed by its prevention. It has changed: read it again.');

/* ================= from plan.py: the design only ================= */
let P; try { P = JSON.parse(execFileSync('python3', ['-I', '-c', "import json,runpy,sys; g=runpy.run_path(sys.argv[1]); print(json.dumps({k:g[k] for k in ['SHOW_RULES','SHOW_EXACT','EQUIPMENT','NO_PICTURE','NO_PICTURE_LINE','NAME_NEVER','USE_NEVER','PREVENT_NEVER','CAUSE_NEVER','GROUPS','HELP','HOOKS','ARASAAC_CREDIT','COOKER','COOKER_SAFETY_QUIZ','FA_EXTRA_QUIZ','KIND_BOXES','LEFT_OUT']}, ensure_ascii=False))", PLAN]).toString()); } catch (e) { stop('plan.py could not be read: ' + e.message.split('\n')[0]); }
const SHOW = s => { let t = P.SHOW_EXACT[s] || s; if (!P.SHOW_EXACT[s]) P.SHOW_RULES.forEach(([a, b]) => { t = t.split(a).join(b); }); return t; };
const SHORT = {}; P.EQUIPMENT.forEach(e => { SHORT[e[0]] = e[4]; });
const SHORTNAME = P.GROUPS.map(g => g[0]);
const HOOK_EQ6 = P.HOOKS.eq6, HOOK_HEAT = P.HOOKS.heat;
const HELP_FIRST = 'One wrong answer is now crossed out.';

/* ================= words ================= */
const norm = s => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('the a an and or to of in on for with by is it its at as be can your you do does what which how that this are have has must'.split(' '));
const stems = s => norm(s).split(' ').filter(w => w && !STOP.has(w));
const wm = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));
const inS = (w, ws) => ws.some(x => wm(w, x));
const sub = (a, b) => { const A = stems(a), B = stems(b); return A.length > 0 && A.every(w => inS(w, B)); };
const overlap = (a, b) => { const B = stems(b); return stems(a).filter(w => inS(w, B)).length; };
const eqN = (a, b) => norm(a) === norm(b);
const noStop = s => s.replace(/\.$/, '');
const words = s => String(s).trim().split(/\s+/).filter(w => /[\p{L}\p{N}…]/u.test(w)).length;
const lc1 = s => s.charAt(0).toLowerCase() + s.slice(1), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* the one line, out of a list, that a phrase belongs to: all its words in that line, and in no other line of the list */
const uniqueSub = (phrase, lines) => { const hit = lines.filter(l => sub(phrase, l)); return hit.length === 1 ? hit[0] : null; };
const bestOf = (phrase, lines) => { const sc = lines.map(l => overlap(phrase, l)), m = Math.max(...sc); return m > 0 && sc.filter(x => x === m).length === 1 ? lines[sc.indexOf(m)] : null; };
const ruleShown = t => RULES.find(r => eqN(SHOW(r.text), t));
const KINDNAME = { personal: 'Personal hygiene', kitchen: 'Kitchen hygiene', safety: 'Safety' };
const eqByName = n => EQUIP.find(e => eqN(e.name, n));
const eqByKey = k => EQUIP.find(e => e.key === k);
const eqOfShort = s => { const hit = EQUIP.filter(e => sub(s, e.use)); return hit.length === 1 ? hit[0] : null; };
const groupOf = s => { const hit = GROUPS.filter(g => sub(s, g.full)); return hit.length === 1 ? hit[0] : null; };
const gi = g => GROUPS.indexOf(g);
const accOf = c => CAUSES.find(x => eqN(x.cause, c));
const prevRow = p => CAUSES.find(x => eqN(SHOW(x.prev), p));
const stepOf = s => { const hit = bestOf(s, STEPS.map(x => x.step)); return hit ? STEPS.find(x => x.step === hit) : null; };
const INJ = { 'A cut': 'Cuts', 'A burn': 'Burns', Poisoning: 'Poisoning', Choking: 'Choking', Electrocution: 'Electrocution' };
const partLines = p => PARTS[p].map(SHOW);
const ALLPARTLINES = [].concat(...['hob', 'grill', 'oven'].map(partLines));
const partOfLine = l => ['hob', 'grill', 'oven'].find(p => partLines(p).indexOf(l) >= 0);
const PARTNAME = { hob: 'The hob', grill: 'The grill', oven: 'The oven' };
const nameOfPart = s => { const m = /^(?:the )?(hob|grill|oven)$/i.exec(s); return m ? m[1].toLowerCase() : null; };
const ALLSHOWN = [].concat(RULES.map(r => r.text), DEF.personal, DEF.kitchen, DEF.safety, EQUIP.map(e => e.name), EQUIP.map(e => e.use), ALLPARTLINES, ...Object.values(CSAFE), HAT.map(h => h.line),
  WORDS.map(w => w.word + ' ' + w.meaning), CAUSES.map(c => c.cause + ' ' + c.prev), ACC.map(a => a.name + ' ' + (a.note || '')), BOX, [MED], STEPS.map(s => s.step), WHY, GUIDE, [TWO],
  MSG.map(m => m.count + ' ' + m.what + ' ' + (m.drinks || '')), GROUPS.map(g => g.full + ' ' + g.examples + ' ' + g.advice), SCALE.map(s => s.line)).map(SHOW);
const onSheet = w => ALLSHOWN.some(l => norm(l).split(' ').indexOf(norm(w)) >= 0 || norm(l).indexOf(norm(w)) >= 0);
const neverIn = (groups, xs) => groups.find(g => xs.filter(x => g.indexOf(x) >= 0).length > 1);

/* ================= a question: what it asks, the right answer by the sheet, what it owns and what it gives away ================= */
const PIC = /^he:([a-z0-9-]+)$/;
const KINDOPTS = P.KIND_BOXES, DEFOPTS = ['Personal hygiene', 'Kitchen hygiene', 'A safety rule'];
const FIXED = {};      // prompt -> { right, wrong, src }
P.COOKER_SAFETY_QUIZ.forEach(([q, right, wrong]) => { FIXED[q] = { right, wrong }; });
P.FA_EXTRA_QUIZ.forEach(([q, right, wrong]) => { FIXED[q] = { right, wrong }; });
const COOKQ = {}; P.COOKER.forEach(([q, back, part, src, quiz]) => { COOKQ[q] = { back: noStop(back), part: nameOfPart(part), src: src.map(SHOW) }; });
const SAFEALL = [].concat(...Object.values(CSAFE)).map(SHOW).concat(RULES.filter(r => r.kind === 'safety').map(r => SHOW(r.text)), STEPS.map(s => SHOW(s.step)), HAT.map(h => SHOW(h.line)), [SHOW(MSG[2].what)]);
/* returns { ok, msg, own:[], tells:[], helpKind } ; msg says what is wrong */
function solve(q) {
  const o = q.options, R = o[q.answer], wrong = o.filter((x, i) => i !== q.answer), p = q.prompt;
  const bad = msg => ({ ok: false, msg });
  const good = (own, tells, helpKind) => ({ ok: true, own, tells: tells || [], helpKind: helpKind || null });
  let m;
  if (q.pic && !/^Which food group is the slice marked “\?”$/.test(p) && p !== 'What is this called?') return bad('a picture on a question that is not a picture question');
  if ((m = /^Which kind of rule is this\? “(.+)”$/.exec(p))) {
    const r = ruleShown(m[1]); if (!r) return bad(`“${m[1]}” is not a rule on the sheet`);
    if (o.length !== 3 || KINDOPTS.some(k => o.indexOf(k) < 0)) return bad('a kind-of-rule question without the three kinds');
    if (R !== KINDNAME[r.kind]) return bad(`“${m[1]}” is a ${r.kind} rule, not ${R}`);
    return good(['rule:' + r.text], [], 'kind');
  }
  if ((m = /^Which of these is a (personal hygiene|kitchen hygiene|safety) rule\?$/.exec(p))) {
    const k = m[1].split(' ')[0], rs = o.map(ruleShown); if (rs.some(x => !x)) return bad(`an answer that is not a rule on the sheet: ${o[rs.indexOf(undefined)]}`);
    if (rs[q.answer].kind !== k) return bad(`the marked rule “${R}” is not a ${m[1]} rule`);
    if (rs.filter(x => x.kind === k).length !== 1) return bad(`two answers are ${m[1]} rules`);
    return good(['rule:' + rs[q.answer].text]);
  }
  if ((m = /^Which one is this\? “(.+)”$/.exec(p))) {
    const k = KINDS.find(k => DEF[k].some(d => eqN(SHOW(d), m[1]))); if (!k) return bad(`“${m[1]}” is not a definition on the sheet`);
    if (o.length !== 3 || DEFOPTS.some(x => o.indexOf(x) < 0)) return bad('a definition question without the three answers');
    if (R !== DEFOPTS[KINDS.indexOf(k)]) return bad(`“${m[1]}” defines ${k}, not ${R}`);
    return good(['def:' + m[1]]);
  }
  if ((m = /^Finish the rule: “(.+)”$/.exec(p))) {
    if (m[1].indexOf('…') < 0) return bad('a finish-the-rule question with no gap');
    const fill = x => m[1].replace('…', x).replace(/\s+/g, ' ');
    const r = ruleShown(fill(R)); if (!r) return bad(`“${fill(R)}” is not a rule on the sheet`);
    const w = wrong.find(x => ruleShown(fill(x))); if (w) return bad(`the wrong ending “${w}” also makes a rule`);
    const ns = wrong.find(x => !onSheet(x)); if (ns) return bad(`the wrong ending “${ns}” is not a word on the sheet`);
    return good(['rule:' + r.text]);
  }
  if (p === 'What is this called?') {
    const pm = PIC.exec(q.pic || ''); if (!pm) return bad('“What is this called?” with no picture');
    const e = eqByKey(pm[1]); if (!e) return bad(`he:${pm[1]} is not a piece of equipment on the sheet`);
    if (P.NO_PICTURE.indexOf(e.key) >= 0) return bad(`a picture question for ${e.name}, which has no picture`);
    if (!eqN(R, e.name)) return bad(`the ${e.name} picture is marked “${R}”`);
    const nn = o.find(x => !eqByName(x)); if (nn) return bad(`a picture question with an answer that is not a name: “${nn}”`);
    const keys = o.map(x => eqByName(x).key), nv = P.NAME_NEVER.find(([a, b]) => (keys[q.answer] === a && keys.indexOf(b) >= 0) || (keys[q.answer] === b && keys.indexOf(a) >= 0));
    if (nv) return bad(`NAME_NEVER broken: ${nv[0]} and ${nv[1]} offered together on a picture question`);
    return good(['pic:' + e.key, 'picture:' + e.key], [], 'name');
  }
  if ((m = /^What is (a|an) (.+) used for\?$/.exec(p))) {
    const e = eqByName(m[2]); if (!e) return bad(`${m[2]} is not equipment on the sheet`);
    const es = o.map(eqOfShort); if (es.some(x => !x)) return bad(`an answer that is not a use on the sheet: “${o[es.indexOf(null)]}”`);
    if (es[q.answer] !== e) return bad(`${e.name} is marked as for “${R}”`);
    if (es.filter(x => x === e).length > 1) return bad('two answers are the same use');
    const nv = neverIn(P.USE_NEVER, es.map(x => x.key)); if (nv) return bad(`USE_NEVER broken: ${nv.join(', ')} offered together`);
    return good(['use:' + e.key]);
  }
  if ((m = /^Which one is for (.+)\?$/.exec(p))) {
    const e = eqOfShort(m[1]); if (!e) return bad(`“${m[1]}” is not one use on the sheet`);
    const es = o.map(eqByName); if (es.some(x => !x)) return bad('an answer that is not a name on the sheet');
    if (es[q.answer] !== e) return bad(`“${m[1]}” is the ${e.name}, not ${R}`);
    const nv = neverIn(P.USE_NEVER, es.map(x => x.key)); if (nv) return bad(`USE_NEVER broken: ${nv.join(', ')} offered together`);
    return good(['use:' + e.key]);
  }
  if ((m = /^Which part of the cooker (.+)\?$/.exec(p))) {
    if (/stew/i.test(m[1])) return bad('COOKER_NEVER broken: a question asks which part stews');
    const l = bestOf(m[1], ALLPARTLINES); if (!l) return bad(`“${m[1]}” is not one cooker line on the sheet`);
    if (o.length !== 3 || ['The hob', 'The grill', 'The oven'].some(x => o.indexOf(x) < 0)) return bad('a which-part question without the three parts');
    if (R !== PARTNAME[partOfLine(l)]) return bad(`“${m[1]}” is ${PARTNAME[partOfLine(l)]} on the sheet, not ${R}`);
    return good(['ck:' + l], [], 'cooker');
  }
  if (COOKQ[p]) {
    const c = COOKQ[p]; if (!c.part || !c.src.every(s => partLines(c.part).indexOf(s) >= 0)) return bad(`the cooker card “${p}” is not from its part on the sheet`);
    if (!eqN(R, c.back) || !uniqueSub(R, ALLPARTLINES) || partOfLine(uniqueSub(R, ALLPARTLINES)) !== c.part) return bad(`“${p}” is marked “${R}”`);
    const w = wrong.find(x => { const l = uniqueSub(x, ALLPARTLINES); return !l || partOfLine(l) === c.part; }); if (w) return bad(`the wrong answer “${w}” is not from another part of the cooker`);
    return good(['ck:' + uniqueSub(R, ALLPARTLINES)]);
  }
  if ((m = /^HATTIE: what is the (H|A|first T|second T|I|E) for\?$/.exec(p))) {
    const idx = { H: 0, A: 1, 'first T': 2, 'second T': 3, I: 4, E: 5 }[m[1]], lines = HAT.map(h => h.line);
    if (HAT[idx].letter !== m[1].slice(-1)) return bad('the HATTIE letters are not in the sheet order');
    const hit = o.map(x => bestOf(x, lines)); if (hit.some(x => !x)) return bad('an answer that is not a HATTIE line');
    if (hit[q.answer] !== lines[idx]) return bad(`HATTIE ${m[1]} is “${SHOW(lines[idx])}” on the sheet, not “${R}”`);
    if (new Set(hit).size !== hit.length) return bad('two answers are the same HATTIE line');
    return good(['hat:' + idx], [], 'hattie');
  }
  if (FIXED[p] || p === 'Why do you collect a tray?' || p === 'How many of the 2 fish portions should be oily?' || p === 'Which two groups should we eat most from?') {
    if (p === 'Which two groups should we eat most from?') {
      const gs = o.map(x => x.split(', and ').map(groupOf)); if (gs.some(g => g.length !== 2 || g.some(x => !x))) return bad('a two-groups answer that is not two food groups');
      const ok = gs.map(g => g.every(x => sub(SHORTNAME[gi(x)], TWO))); if (ok.filter(Boolean).length !== 1 || !ok[q.answer]) return bad(`“${R}” is not the two largest groups on the sheet`);
      return good(['two'], ['msg:largest']);
    }
    const lines = SAFEALL, src = bestOf(p + ' ' + R, lines); if (!src) return bad(`“${p}” is not about one line of the sheet`);
    if (!sub(R, src + ' ' + (FIXED[p] && /hob/i.test(R) ? 'hob' : ''))) return bad(`“${R}” is not what the sheet says for “${p}”`);
    const w = wrong.find(x => sub(x, src)); if (w) return bad(`the wrong answer “${w}” is also in “${src}”`);
    const ns = wrong.find(x => !stems(x).every(s => ALLSHOWN.some(l => inS(s, stems(l))))); if (ns) return bad(`the wrong answer “${ns}” has words that are not on the sheet`);
    if (FIXED[p] && (!eqN(R, FIXED[p].right) || wrong.some(x => FIXED[p].wrong.indexOf(x) < 0))) return bad(`“${p}” does not use plan.py's answers`);
    const own = /tray/.test(p) ? 'hat:3' : /oily/.test(p) ? 'msg:2 a week' : /blister/.test(p) ? 'fa:Do not burst blisters' : /cover a burn/.test(p) ? 'fa:Only cover if the blister bursts' : 'src:' + src;
    return good([own], /oily/.test(p) ? ['adv:2'] : []);
  }
  if (p === 'Which of these is a reason we need food?') {
    const i = WHY.map(SHOW).findIndex(x => eqN(x, R)); if (i < 0) return bad(`“${R}” is not a reason on the sheet`);
    const w = wrong.find(x => !(ruleShown(x) || {}).kind || ruleShown(x).kind !== 'kitchen'); if (w) return bad(`the wrong answer “${w}” is not a kitchen hygiene rule`);
    return good(['why:' + i]);
  }
  if (p === 'Which of these is something the Eatwell Guide is for?') {
    const i = GUIDE.map(SHOW).findIndex(x => eqN(x, R)); if (i < 0) return bad(`“${R}” is not a use of the guide on the sheet`);
    const w = wrong.find(x => !(ruleShown(x) || {}).kind || ruleShown(x).kind !== 'personal'); if (w) return bad(`the wrong answer “${w}” is not a personal hygiene rule`);
    return good(['for:' + i]);
  }
  if ((m = /^How many (portions of fruit and veg a day|cups or glasses of fluid a day|portions of fish a week)\?$/.exec(p))) {
    const g = bestOf(m[1], MSG.map(x => x.what)); if (!g) return bad('a how-many question the sheet does not answer');
    const msg = MSG.find(x => x.what === g); if (!eqN(R, msg.count)) return bad(`“${p}” is ${msg.count} on the sheet, not ${R}`);
    if (o.some(x => !MSG.find(y => eqN(y.count, x)))) return bad('a how-many answer that is not on the sheet');
    return good(['msg:' + msg.count]);
  }
  if (/^Which food group is the slice marked “\?”$/.test(p)) {
    const pm = /^he:pie-([0-4])$/.exec(q.pic || ''); if (!pm) return bad('a pie question without a marked pie');
    const gs = o.map(x => SHORTNAME.indexOf(x)); if (gs.some(x => x < 0)) return bad('a pie answer that is not a short group name');
    if (gs.some(x => !groupOf(SHORTNAME[x]))) return bad('a short group name that is not one group on the sheet');
    if (gi(groupOf(R)) !== +pm[1]) return bad(`slice ${pm[1]} is ${GROUPS[+pm[1]].full} on the sheet, not ${R}`);
    return good(['pie:' + pm[1], 'picture:pie-' + pm[1]], [], 'pie');
  }
  if ((m = /^Which food group has this advice\? “(.+)”$/.exec(p))) {
    const g = GROUPS.find(x => eqN(SHOW(x.advice), noStop(m[1]))); if (!g) return bad(`“${m[1]}” is not advice on the sheet`);
    if (o.some(x => SHORTNAME.indexOf(x) < 0)) return bad('an advice answer that is not a short group name'); if (groupOf(R) !== g) return bad(`“${m[1]}” is for ${g.full}, not ${R}`);
    return good(['adv:' + gi(g)].concat(gi(g) === 0 ? ['msg:5 a day'] : gi(g) === 2 ? ['msg:2 a week'] : []));
  }
  if ((m = /^Which food group has (.+)\?$/.exec(p))) {
    const g = GROUPS.find(x => eqN(x.examples, m[1])); if (!g) return bad(`“${m[1]}” is not one group's examples on the sheet`);
    if (o.some(x => SHORTNAME.indexOf(x) < 0)) return bad('an examples answer that is not a short group name'); if (groupOf(R) !== g) return bad(`“${m[1]}” is ${g.full}, not ${R}`);
    return good(['ex:' + gi(g)]);
  }
  if ((m = /^A meal has (all 5|\d|only \d) food groups?\. How balanced is it\?$/.exec(p))) {
    const n = +m[1].replace(/\D/g, ''), hit = SCALE.filter(s => n >= s.lo && n <= s.hi); if (hit.length !== 1) return bad(`SCALE asked for ${n} groups, which is in ${hit.length} bands on the sheet`);
    if ([5, 2, 1].indexOf(n) < 0) return bad(`a scale question for ${n} groups`); if (R !== hit[0].band) return bad(`${n} groups is ${hit[0].band} on the sheet, not ${R}`);
    if (o.some(x => !SCALE.find(s => s.band === x))) return bad('a scale answer that is not on the sheet');
    return good(['scale:' + n]);
  }
  if ((m = /^What does “(.+)” mean\?$/.exec(p))) {
    const w = WORDS.find(x => eqN(x.word, m[1])); if (!w) return bad(`“${m[1]}” is not a first aid word on the sheet`);
    if (!eqN(R, w.meaning)) return bad(`“${m[1]}” means ${w.meaning}, not ${R}`);
    if (wrong.some(x => !WORDS.find(y => eqN(y.meaning, x)))) return bad('a meaning that is not on the sheet');
    return good(['word:' + w.word]);
  }
  if (p === 'Which of these is NOT kept in a first aid box?') {
    if (R !== MED) return bad(`“${R}” is marked as NOT in the box`);
    const w = wrong.find(x => !BOX.map(SHOW).some(b => eqN(b, x))); if (w) return bad(`“${w}” is offered as in the box but is not on the box list`);
    if (wrong.some(x => /Solutions/.test(x))) return bad('“Solutions or powder” offered in a box question');
    return good(['box:medicine'], wrong.map(x => 'box:' + x));
  }
  if (p === 'Which of these is kept in a first aid box?') {
    if (!BOX.map(SHOW).some(b => eqN(b, R))) return bad(`“${R}” is not on the box list`);
    if (/Solutions/.test(R)) return bad('“Solutions or powder” asked in a box question');
    const w = wrong.find(x => x !== MED && !eqByName(x)); if (w) return bad(`the wrong answer “${w}” is not medicine or equipment`);
    if (wrong.some(x => BOX.map(SHOW).some(b => eqN(b, x)))) return bad('a wrong answer is on the box list');
    return good(['box:' + R], wrong.indexOf(MED) >= 0 ? ['box:medicine'] : []);
  }
  if ((m = /^How do you prevent (.+) caused by (.+)\?$/.exec(p))) {
    const c = accOf(cap(m[2])); if (!c) return bad(`“${m[2]}” is not a cause on the sheet`);
    if (!eqN(c.acc, m[1])) return bad(`${m[2]} causes ${c.acc} on the sheet, not ${m[1]}`);
    if (!eqN(R, SHOW(c.prev))) return bad(`${m[2]} is prevented by “${c.prev}” on the sheet, not “${R}”`);
    const rows = o.map(prevRow); if (rows.some(x => !x)) return bad('a prevention that is not on the sheet');
    const w = wrong.find(x => prevRow(x).acc === c.acc); if (w) return bad(`the wrong answer “${w}” is a prevention for the same accident`);
    const nv = neverIn(P.PREVENT_NEVER, o.map(x => rows[o.indexOf(x)].prev)); if (nv) return bad(`PREVENT_NEVER broken: ${o.join(' / ')}`);
    return good(['prev:' + c.cause], ['acc:' + c.cause]);
  }
  if ((m = /^(.+) can cause which accident\?$/.exec(p))) {
    const c = accOf(m[1]); if (!c) return bad(`“${m[1]}” is not a cause on the sheet`);
    if (R !== c.acc) return bad(`${m[1]} causes ${c.acc} on the sheet, not ${R}`);
    if (o.some(x => !ACC.find(a => a.name === x))) return bad('an answer that is not an accident on the sheet');
    const nv = P.CAUSE_NEVER.find(([cc, a]) => cc === c.cause && wrong.indexOf(a) >= 0); if (nv) return bad(`CAUSE_NEVER broken: ${nv[1]} offered for ${nv[0]}`);
    return good(['acc:' + c.cause]);
  }
  if ((m = /^Which accident is caused by (dry|moist) heat\?$/.exec(p))) {
    const a = ACC.find(x => x.note && eqN(x.note, m[1] + ' heat')); if (!a) return bad('the sheet has no accident for ' + m[1] + ' heat');
    if (R !== a.name) return bad(`${m[1]} heat causes ${a.name} on the sheet, not ${R}`);
    if (o.length < 3 || ACC.filter(y => y.note).some(y => o.indexOf(y.name) < 0) || o.some(x => !ACC.find(y => y.name === x))) return bad('a heat question without Burns and Scalds, or with an answer that is not an accident on the sheet');
    return good(['heat'], [], 'heat');
  }
  if ((m = /^“(.+)” is first aid for which injury\?$/.exec(p))) {
    if (/seek medical|reassure/i.test(m[1])) return bad(`FA_NEVER broken: “${m[1]}” asked as which injury`);
    const s = stepOf(m[1]); if (!s) return bad(`“${m[1]}” is not one first aid step on the sheet`);
    if (/seek medical|reassure/i.test(s.step)) return bad(`FA_NEVER broken: “${s.step}” asked as which injury`);
    if (/10 min/.test(s.step) && !/10/.test(m[1])) return bad('a cold water step without its time');
    if (o.some(x => !INJ[x])) return bad('an answer that is not an injury'); if (INJ[R] !== s.injury) return bad(`“${m[1]}” is for ${s.injury} on the sheet, not ${R}`);
    return good(['fa:' + s.step]);
  }
  return bad(`a question the checker does not know: “${p}”`);
}

/* ================= a See it card: the right back by the sheet ================= */
function cardFacts(L, c) {
  const q = c.q, a = noStop(c.a || ''), out = [], bad = msg => ({ ok: false, msg, facts: [] }), good = facts => ({ ok: true, facts });
  let m, e;
  const pm = PIC.exec(c.qpic || '');
  if (pm && q === 'What is this called? What is it for?') {
    e = eqByKey(pm[1]); if (!e) return bad(`he:${pm[1]} is not equipment on the sheet`);
    if (P.NO_PICTURE.indexOf(e.key) >= 0) return bad(`${e.name} has a picture card`);
    if (c.pic !== c.qpic) return bad(`the ${e.name} card shows a different picture on its back`);
    const want = `${e.name === 'Egg whisk' || e.name === 'Electric whisk' ? 'An' : 'A'} ${lc1(e.name)}. ${e.use}`;
    if (!eqN(c.a, want) || !String(c.a).includes(e.use)) return bad(`the ${e.name} card says “${c.a}”, not “${want}”`);
    return good(['name:' + e.key, 'use:' + e.key]);
  }
  if ((m = /^What is (?:a|an) (.+) for\?$/.exec(q))) {
    e = eqByName(m[1]); if (!e) return bad(`${m[1]} is not equipment on the sheet`);
    if (P.NO_PICTURE.indexOf(e.key) < 0) return bad(`${e.name} has a picture but its card has none`);
    if (!eqN(c.a, e.use + ' ' + P.NO_PICTURE_LINE) || !String(c.a).startsWith(e.use)) return bad(`the ${e.name} card says “${c.a}”`);
    return good(['name:' + e.key, 'use:' + e.key]);
  }
  if ((m = /^(Personal hygiene|Kitchen hygiene|Safety): (.+)$/.exec(q))) {
    const kind = m[1].split(' ')[0].toLowerCase(), r = ruleShown(a); if (!r) return bad(`“${c.a}” is not a rule on the sheet (card “${q}”)`);
    if (r.kind !== kind) return bad(`“${a}” is a ${r.kind} rule, on a ${kind} card`);
    const best = bestOf(m[2], RULES.filter(x => x.kind === kind).map(x => x.text)); if (best !== r.text) return bad(`the card “${q}” is answered “${a}”`);
    return good(['rule:' + r.text]);
  }
  if ((m = /^What does “(personal hygiene|kitchen hygiene)” mean\?$/.exec(q)) || q === 'What does a safety rule do?') {
    const k = m ? m[1].split(' ')[0] : 'safety'; if (!eqN(c.a, DEF[k].map(SHOW).join('. '))) return bad(`the ${k} definition card says “${c.a}”`);
    return good(DEF[k].map(d => 'def:' + d));
  }
  if ((m = /^Which kind of rule is this\? “(.+)”$/.exec(q))) {
    const r = ruleShown(m[1]); if (!r) return bad(`“${m[1]}” is not a rule on the sheet`);
    const want = { personal: 'A personal hygiene rule', kitchen: 'A kitchen hygiene rule', safety: 'A safety rule' }[r.kind]; if (a !== want) return bad(`“${m[1]}” is ${want.toLowerCase()}, not “${a}”`);
    return good([]);
  }
  if (COOKQ[q]) {
    const k = COOKQ[q]; if (!k.part || !k.src.every(s => partLines(k.part).indexOf(s) >= 0)) return bad(`the cooker card “${q}” is not from its part on the sheet`);
    const l = uniqueSub(a, ALLPARTLINES); if (!l || partOfLine(l) !== k.part || !eqN(a, k.back)) return bad(`the cooker card “${q}” says “${c.a}”`);
    return good(['ck:' + l]);
  }
  if ((m = /^(Hob|Grill|Oven) safety: (.+)$/.exec(q))) {
    const part = m[1].toLowerCase(), body = a.replace(/ \(It depends on the type of cooker\.?\)$/, '').replace(/\.$/, '');
    const l = CSAFE[part].find(s => eqN(SHOW(s), body)); if (!l) return bad(`“${c.a}” is not ${m[1].toLowerCase()} safety on the sheet`);
    if (bestOf(m[2], CSAFE[part]) !== l && bestOf(m[2] + ' ' + body, CSAFE[part]) !== l) return bad(`the card “${q}” is answered “${c.a}”`);
    if (/depending/.test(l) !== /It depends/.test(c.a)) return bad(`the grill door card must keep the sheet's note: (It depends on the type of cooker.)`);
    return good(['cs:' + l]);
  }
  if ((m = /^HATTIE: what is the (H|A|first T|second T|I|E) for\?$/.exec(q))) {
    const idx = { H: 0, A: 1, 'first T': 2, 'second T': 3, I: 4, E: 5 }[m[1]];
    if (bestOf(a, HAT.map(h => h.line)) !== HAT[idx].line || HAT[idx].letter !== m[1].slice(-1)) return bad(`HATTIE ${m[1]} card says “${c.a}”`);
    return good(['hat:' + idx]);
  }
  if (q === 'Why do you collect a tray?') { if (!sub(a, HAT[3].line) || !/keep ingredients together/.test(a)) return bad(`the tray card says “${c.a}”`); return good(['hat:3']); }
  if ((m = /^Why do we need food\? Give reason (\d) of 5\.$/.exec(q))) { if (!eqN(a, SHOW(WHY[+m[1] - 1]))) return bad(`reason ${m[1]} is “${SHOW(WHY[+m[1] - 1])}”, not “${a}”`); return good(['why:' + (+m[1] - 1)]); }
  if ((m = /^What is the Eatwell Guide for\? Give reason (\d) of 4\.$/.exec(q))) { if (!eqN(a, SHOW(GUIDE[+m[1] - 1]))) return bad(`guide use ${m[1]} is “${SHOW(GUIDE[+m[1] - 1])}”, not “${a}”`); return good(['for:' + (+m[1] - 1)]); }
  if ((m = /^How many (portions of fruit and veg a day|cups or glasses of fluid a day|portions of fish a week)\?$/.exec(q))) {
    const msg = MSG.find(x => x.what === bestOf(m[1], MSG.map(y => y.what))); const want = msg.count + (/oily/.test(msg.what) ? '. ' + SHOW(msg.what).replace(/^Fish portions, /, '').replace(/^./, x => x.toUpperCase()) : '');
    if (!eqN(a, want)) return bad(`“${q}” says “${c.a}”, the sheet says ${msg.count}`); return good(['msg:' + msg.count]);
  }
  if (q === 'Which drinks count as fluid?') { if (!eqN(a, MSG[1].drinks)) return bad(`the fluid card says “${c.a}”`); return good(['drinks']); }
  if (q === 'Name the five food groups.') { if (c.pic !== 'he:pie') return bad('the five groups card has no pie'); const gs = a.split('; ').map(groupOf); if (gs.length !== 5 || gs.some((g, i) => g !== GROUPS[i])) return bad(`the five groups card says “${c.a}”`); return good(['groups']); }
  if (q === 'Which groups should we eat most from?') { if (!eqN(c.a, TWO) || c.a !== TWO) return bad(`the two largest card says “${c.a}”`); return good(['two']); }
  if ((m = /^(.+): give some examples\.$/.exec(q))) { const g = groupOf(m[1]); if (!g || SHORTNAME[gi(g)] !== m[1]) return bad(`“${m[1]}” is not one food group`); if (!eqN(a, g.examples)) return bad(`${m[1]} examples card says “${c.a}”`); return good(['ex:' + gi(g)]); }
  if ((m = /^(.+): what is the advice\?$/.exec(q))) { const g = groupOf(m[1]); if (!g || SHORTNAME[gi(g)] !== m[1]) return bad(`“${m[1]}” is not one food group`); if (!eqN(a, SHOW(g.advice))) return bad(`${m[1]} advice card says “${c.a}”`); return good(['adv:' + gi(g)]); }
  if (q === 'How balanced is a meal? Count the food groups in it.') { const want = SCALE.map(s => s.line.replace(' - ', ' ')).join('. '); if (!eqN(a, want)) return bad(`the scale card says “${c.a}”`); return good(['scale']); }
  if ((m = /^What does “(accident|first aid|prevention)” mean\?$/.exec(q))) { const w = WORDS.find(x => eqN(x.word, m[1])); if (!eqN(a, w.meaning)) return bad(`“${m[1]}” card says “${c.a}”`); return good(['word:' + w.word]); }
  if (/^Name (three|three more|the last three) things in a first aid box\.$/.test(q)) {
    const items = a.split(/, /).map(x => x.replace(/^(a|an) /i, '')); const ks = items.map(x => BOX.map(SHOW).findIndex(b => eqN(b, x)));
    if (ks.some(k => k < 0)) return bad(`the box card “${q}” lists something not in the box: “${c.a}”`); return good(ks.map(k => 'box:' + BOX[k]));
  }
  if (q === 'What is NOT kept in a first aid box?') { if (a !== MED) return bad(`the not-in-the-box card says “${c.a}”`); return good(['box:medicine']); }
  if ((m = /^(\w+): how do you prevent one caused by (.+)\?$/.exec(q))) {
    const r = accOf(cap(m[2])); if (!r) return bad(`“${m[2]}” is not a cause on the sheet`); if (r.acc !== m[1]) return bad(`${m[2]} causes ${r.acc} on the sheet, not ${m[1]}`);
    if (!eqN(a, SHOW(r.prev))) return bad(`${m[2]} is prevented by “${r.prev}” on the sheet, not “${a}”`); return good(['row:' + r.cause]);
  }
  if ((m = /^Burns or scalds: which is caused by (dry|moist) heat\?$/.exec(q))) { const ac = ACC.find(x => x.note && eqN(x.note, m[1] + ' heat')); if (a !== ac.name) return bad(`${m[1]} heat causes ${ac.name} on the sheet, not ${a}`); return good(['heat:' + m[1]]); }
  if ((m = /^First aid for (a cut|a burn|poisoning|choking|electrocution): (what is step (\d)\?|what do you do\?)$/.exec(q))) {
    const inj = INJ[cap(m[1])], f = FA.find(x => x.injury === inj), n = m[3] ? +m[3] : 1; if (!m[3] && f.steps.length !== 1) return bad(`“${q}”: ${inj} has more than one step`);
    const s = f.steps[n - 1]; if (!s || !eqN(a, SHOW(s))) return bad(`step ${n} for ${inj} is “${s && SHOW(s)}” on the sheet, not “${a}”`); return good(['step:' + s]);
  }
  return bad(`a card the checker cannot match to the sheet: “${q}” / “${c.a}”`);
}

/* ================= a Try it activity: every pair and box by the sheet ================= */
const splitOK = (l, r) => { const j = norm(l + ' ' + r).split(' ').filter(w => !/^(the|a|an)$/.test(w));
  return ALLSHOWN.concat(Object.values(CSAFE).flat().map(SHOW)).some(src => { const s = norm(src).split(' ').filter(w => !/^(the|a|an)$/.test(w)); let i = 0; s.forEach(w => { if (i < j.length && w === j[i]) i++; }); return i === j.length && j.length >= 3; }); };
const REL = {
  split: splitOK,
  picname: (l, r) => { const pm = PIC.exec(l); const e = pm && eqByKey(pm[1]); return !!(e && eqN(e.name, r) && P.NO_PICTURE.indexOf(e.key) < 0); },
  nameuse: (l, r) => { const e = eqByName(l); return !!(e && eqOfShort(r) === e); },
  letter: (l, r) => { const h = HAT.filter(x => x.letter === l); return h.length === 1 && bestOf(r, HAT.map(x => x.line)) === h[0].line; },
  msg: (l, r) => { const msg = MSG.find(x => eqN(x.count, l)); return !!(msg && sub(r, msg.what)); },
  groupex: (l, r) => { const g = groupOf(l); return !!(g && SHORTNAME[gi(g)] === l && eqN(r, g.examples)); },
  groupadv: (l, r) => { const g = groupOf(l); return !!(g && SHORTNAME[gi(g)] === l && eqN(r, SHOW(g.advice))); },
  word: (l, r) => { const w = WORDS.find(x => eqN(x.word, l)); return !!(w && eqN(r, w.meaning)); },
  causeprev: (l, r) => { const c = accOf(l); return !!(c && eqN(r, SHOW(c.prev))); },
  injstep: (l, r) => { const f = FA.find(x => x.injury === l); return !!(f && f.steps.some(s => eqN(SHOW(s), r))); },
};
const relOf = (l, r) => Object.keys(REL).filter(k => REL[k](l, r));
function binMember(text, bin) {
  const k = { 'Personal hygiene': 'personal', 'Kitchen hygiene': 'kitchen', Safety: 'safety', 'A safety rule': 'safety', 'A kitchen hygiene rule': 'kitchen' }[bin];
  if (k) return !!ruleShown(text) && ruleShown(text).kind === k;
  if (bin === 'Not a safety rule') return !!ruleShown(text) && ruleShown(text).kind !== 'safety';
  const part = nameOfPart(bin);
  if (part) { const all = [].concat(...['hob', 'grill', 'oven'].map(p => partLines(p).concat(CSAFE[p].map(SHOW)).map(l => [l, p]))); const best = bestOf(text, all.map(x => x[0])); return !!best && all.find(x => x[0] === best)[1] === part; }
  if (bin === 'Why we need food') return WHY.map(SHOW).some(x => eqN(x, text));
  if (bin === 'What the guide is for' || bin === 'What the guide does') return GUIDE.map(SHOW).some(x => eqN(x, text));
  if (bin === 'In a first aid box' || bin === 'In the box') return BOX.map(SHOW).some(x => eqN(x, text));
  if (bin === 'Not in a first aid box' || bin === 'Not in the box') return text === MED || !!eqByName(text);
  if (SHORTNAME.indexOf(bin) >= 0) { const g = groupOf(bin); return g.examples.split(/, /).some(x => eqN(x, text)); }
  if (ACC.find(a => a.name === bin)) return ACC.find(a => a.name === bin).rows.some(r => eqN(r.cause, text));
  if (INJ[bin]) { const s = stepOf(text); return !!s && s.injury === INJ[bin] && overlap(text, s.step) >= 2; }
  return null;
}
function tryFaults(L, t, fault) {
  const where = `${L.id} Try it (${t.kind})`;
  if (t.kind === 'order') {
    const lines = HAT.map(h => h.line); if (t.items.length !== 6) return fault('PAIRS', `${where}: the order has ${t.items.length} jobs, not the six HATTIE lines`);
    t.items.forEach((x, i) => { if (bestOf(x, lines) !== lines[i]) fault('PAIRS', `${where}: job ${i + 1} is “${x}”, the sheet's HATTIE line ${i + 1} is “${lines[i]}” (out of order)`); });
    return;
  }
  if (t.kind === 'match') {
    t.pairs.forEach(([l, r], i) => {
      const rel = relOf(l, r); if (!rel.length) return fault('PAIRS', `${where}: “${l}” is joined to “${r}”, which is not a pair on the sheet`);
      t.pairs.forEach(([l2, r2], j) => { if (i !== j && rel.some(k => REL[k](l, r2))) fault('PAIRS', `${where}: “${l}” also fits “${r2}”, so the join-up has two answers`); });
    });
    return;
  }
  if (t.kind === 'sort') {
    t.items.forEach(([text, b]) => {
      const hits = t.bins.map(bin => binMember(text, bin));
      if (hits.some(h => h === null)) return fault('PAIRS', `${where}: a box the checker does not know: ${t.bins.join(' / ')}`);
      if (!hits[b]) fault('PAIRS', `${where}: “${text}” is put in “${t.bins[b]}”, which is wrong by the sheet`);
      else if (hits.filter(Boolean).length > 1) fault('PAIRS', `${where}: “${text}” fits more than one box`);
    });
    return;
  }
  if (t.kind === 'gap') {
    t.items.forEach(([s, opts]) => {
      if (s.indexOf('…') < 0) return fault('SHAPE', `${where}: “${s}” has no gap`);
      const fill = x => s.replace('…', x), srcOK = x => ALLSHOWN.concat(Object.values(CSAFE).flat().map(SHOW)).some(src => eqN(src, fill(x)) || (sub(fill(x), src + ' ' + ACC.map(a => a.name).join(' ') + ' the grill') && norm(fill(x)).split(' ').length - 2 <= norm(src).split(' ').length && overlap(fill(x), src) >= stems(fill(x)).length - 1 && stems(fill(x)).filter(w => !inS(w, stems(src))).every(w => /^(grill|electrocution)$/.test(w))));
      if (!srcOK(opts[0])) fault('PAIRS', `${where}: “${fill(opts[0])}” is not on the sheet`);
      opts.slice(1).forEach(x => { if (srcOK(x)) fault('SHAPE', `${where}: the wrong word “${x}” also makes a line of the sheet`); if (!onSheet(x)) fault('SHAPE', `${where}: the wrong word “${x}” is not on the sheet`); });
      if (new Set(opts).size !== opts.length) fault('SHAPE', `${where}: a word is offered twice`);
    });
  }
}

/* ================= the app ================= */
let HE0 = null;
try { HE0 = require('../../js/he.js'); } catch (e) { HE0 = null; }
const SW = fs.existsSync(path.join(ROOT, 'sw.js')) ? fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8') : '';
const CREDITS = path.join(ROOT, 'img', 'he', 'CREDITS.md');
const ALL_STRINGS = [];

function check(HE, o) {
  o = o || {};
  const F = [], fault = (kind, msg) => F.push({ kind, msg });
  if (!HE || !Array.isArray(HE.TOPICS) || !HE.TOPICS.length || typeof HE.quizSet !== 'function') { fault('COVERAGE', 'js/he.js is missing or has no topics'); return F; }
  const lessons = []; HE.TOPICS.forEach(T => (T.lessons || []).forEach(L => lessons.push([T, L])));
  const texts = [];       // every shown string, for WORDING
  const shown = (s, where) => { if (s != null && s !== '') texts.push([String(s), where]); };
  const pics = new Set();
  /* ---------- cards ---------- */
  const facts = new Set();
  lessons.forEach(([T, L]) => {
    if (L.mix || L.quizOnly) return;
    const n = (L.cards || []).length; if (n < 4 || n > 11) fault('SHAPE', `${L.id}: ${n} cards`);
    (L.cards || []).forEach(c => {
      [c.q, c.a, c.hook].forEach(s => shown(s, `${L.id} card “${c.q}”`)); if (c.qpic) pics.add(c.qpic); if (PIC.test(c.pic || '')) pics.add(c.pic);
      const r = cardFacts(L, c); if (!r.ok) fault('PAIRS', `${L.id}: ${r.msg}`); else r.facts.forEach(f => facts.add(f));
      if (words(c.q) > 12) fault('LENGTH', `${L.id} card “${c.q}” has ${words(c.q)} words (12 at most)`);
      if (words(c.a) + words(c.hook || '') > 20) fault('LENGTH', `${L.id} card back “${c.a} ${c.hook || ''}” has ${words(c.a) + words(c.hook || '')} words (20 at most)`);
      const hookOK = !c.hook || (L.id === 'eq6' && c.hook === HOOK_EQ6) || (/heat\?$/.test(c.q) && c.hook === HOOK_HEAT);
      if (!hookOK) fault('HOOKS', `${L.id} card “${c.q}” has the hook “${c.hook}”, which is not a plan.py hook for it`);
    });
  });
  const need = [].concat(RULES.map(r => 'rule:' + r.text), KINDS.map(k => DEF[k].map(d => 'def:' + d)).flat(), EQUIP.map(e => 'name:' + e.key), EQUIP.map(e => 'use:' + e.key), ALLPARTLINES.map(l => 'ck:' + l),
    Object.values(CSAFE).flat().map(l => 'cs:' + l), HAT.map((h, i) => 'hat:' + i), WHY.map((x, i) => 'why:' + i), GUIDE.map((x, i) => 'for:' + i), MSG.map(m => 'msg:' + m.count), ['drinks', 'groups', 'two', 'scale', 'heat:dry', 'heat:moist', 'box:medicine'],
    GROUPS.map((g, i) => 'ex:' + i), GROUPS.map((g, i) => 'adv:' + i), WORDS.map(w => 'word:' + w.word), BOX.map(b => 'box:' + b), CAUSES.map(c => 'row:' + c.cause), STEPS.map(s => 'step:' + s.step));
  need.forEach(f => { if (!facts.has(f)) fault('COVERAGE', `no See it card teaches ${f}`); });
  /* ---------- Try it ---------- */
  lessons.forEach(([T, L]) => {
    if (L.mix || L.quizOnly) return;
    if (!L.tries || L.tries.length !== 2) fault('SHAPE', `${L.id}: ${(L.tries || []).length} Try it activities, not 2`);
    (L.tries || []).forEach(t => {
      [t.job, t.clue].forEach(s => { shown(s, `${L.id} Try it`); if (words(s || '') > 14) fault('LENGTH', `${L.id} Try it line “${s}” has ${words(s)} words (14 at most)`); });
      const tiles = t.kind === 'match' ? t.pairs.flat() : t.kind === 'sort' ? t.items.map(x => x[0]) : t.kind === 'gap' ? t.items.map(x => x[0]).concat(...t.items.map(x => x[1])) : t.items;
      tiles.forEach(x => { if (PIC.test(x)) pics.add(x); else { shown(x, `${L.id} Try it tile`); if (words(x) > (t.kind === 'gap' ? 14 : 9)) fault('LENGTH', `${L.id} tile “${x}” has ${words(x)} words`); } });
      (t.bins || []).forEach(b => { shown(b, `${L.id} box`); if (words(b) > 4) fault('LENGTH', `${L.id} box name “${b}” has ${words(b)} words (4 at most)`); });
      tryFaults(L, t, fault);
    });
    for (let s = 1; s <= (o.tries || 50); s++) {
      HE.trySet(L, 7000 + s).forEach(a => {
        if (a.kind === 'order' && a.items.every((x, i) => x.k === i)) fault('DRAWS', `${L.id}: an order Try it arrives already in order`);
        if (a.kind === 'match' && a.right.some((x, i) => x.k === i)) fault('DRAWS', `${L.id}: a join-up arrives with a pair already lined up`);
        if (a.kind === 'match' && a.left.length > 6) fault('LENGTH', `${L.id}: a join-up has ${a.left.length} pairs`);
        if (a.kind === 'sort' && a.items.length > 9) fault('LENGTH', `${L.id}: a sort has ${a.items.length} cards`);
      });
    }
  });
  /* ---------- quizzes ---------- */
  const nd = o.draws || MAXS;
  const clash = (a, b) => a.own.some(x => b.own.indexOf(x) >= 0) || a.tells.some(x => b.own.indexOf(x) >= 0) || b.tells.some(x => a.own.indexOf(x) >= 0);
  lessons.forEach(([T, L]) => {
    const want = HE.quizN(L), where0 = `${T.id}/${L.id}`;
    if ((L.mix || L.quizOnly) && want !== 10) fault('DRAWS', `${where0}: a mixed or exam quiz of ${want}`);
    if (!L.mix && !L.quizOnly && (want < 4 || want > 8)) fault('DRAWS', `${where0}: a lesson quiz of ${want}`);
    for (let s = 1; s <= nd; s++) {
      const qs = HE.quizSet(T.id, L, 3000 + s), where = `${where0} quiz ${s}`;
      if (qs.length !== want) fault('DRAWS', `${where}: ${qs.length} questions, not ${want}`);
      const sol = qs.map((q, k) => {
        const w = `${where0}: “${q.prompt}”`;
        if (!Array.isArray(q.options) || q.answer < 0 || q.answer >= q.options.length) { fault('SHAPE', `${w} has no marked answer`); return null; }
        if (new Set(q.options).size !== q.options.length) fault('SHAPE', `${w} offers an answer twice`);
        if (q.options.length < 2 || q.options.length > 4) fault('SHAPE', `${w} has ${q.options.length} answers`);
        [q.prompt, q.why].concat(q.options, q.help || []).forEach(x => shown(x, w));
        if (q.pic) pics.add(q.pic);
        if (words(q.prompt) > 14) fault('LENGTH', `${w} is ${words(q.prompt)} words (14 at most)`);
        if (words(q.prompt) + words(q.why || '') > 22) fault('LENGTH', `${w}: question and why line are ${words(q.prompt) + words(q.why || '')} words (22 at most)`);
        q.options.forEach(x => { if (words(x) > 9) fault('LENGTH', `${w}: the answer “${x}” has ${words(x)} words (9 at most)`); if (q.pic && x.length > 26) fault('LENGTH', `${w}: the picture answer “${x}” has ${x.length} characters (26 at most)`); });
        if (!q.why || norm(q.why).indexOf(norm(q.options[q.answer])) < 0) fault('SHAPE', `${w}: the why line “${q.why}” does not give the marked answer`);
        const r = solve(q);
        if (!r.ok) { fault(/NEVER|picture question for|not a name|picture on a question|asked|scale question|offered/.test(r.msg) ? 'SHAPE' : /not .* on the sheet$|is marked|not the two|, not /.test(r.msg) ? 'PAIRS' : 'SHAPE', `${where0}: ${r.msg}`); return null; }
        const HK = { name: P.HELP.name, pie: P.HELP.pie, kind: P.HELP.kind, cooker: P.HELP.cooker, heat: P.HELP.heat, hattie: P.HELP.hattie }[r.helpKind];
        if (HK ? !(q.help && q.help[0] === HELP_FIRST && q.help[1] === HK && q.help.length === 2) : q.help != null) fault('HOOKS', `${w}: the help is ${JSON.stringify(q.help)}, plan.py gives ${HK ? '“' + HK + '”' : 'the usual help'}`);
        return r;
      });
      qs.forEach((qi, a) => qs.forEach((qj, b) => { if (a < b && sol[a] && sol[b] && clash(sol[a], sol[b])) fault('LEAKS', `${where0}: “${qi.prompt}” (${qi.options[qi.answer]}) and “${qj.prompt}” (${qj.options[qj.answer]}) ask the same fact or one gives the other away`); }));
      const keys = qs.map(q => q.prompt + '|' + q.options[q.answer]); if (new Set(keys).size !== keys.length) fault('DRAWS', `${where}: a question is asked twice`);
      if (L.id === 'hx1' && qs.filter(q => q.pic && /^he:pie/.test(q.pic)).length !== 2) fault('DRAWS', `${where}: Pictures has ${qs.filter(q => /^he:pie/.test(q.pic || '')).length} pie questions, not 2`);
      if (L.id === 'hx1' && qs.some(q => !q.pic)) fault('DRAWS', `${where}: Pictures has a question with no picture`);
      if (o.firstOnly) break;
    }
  });
  /* ---------- pie ---------- */
  if (!Array.isArray(HE.PIE) || HE.PIE.length !== 5) fault('PAIRS', 'HE.PIE is not five slices');
  else HE.PIE.forEach((s, i) => { if (groupOf(s.name) !== GROUPS[i]) fault('PAIRS', `pie slice ${i} is “${s.name}”, the sheet's group ${i + 1} is ${GROUPS[i].full}`); });
  /* ---------- WORDING ---------- */
  texts.forEach(([s, w]) => {
    if (/ \+ |\+/.test(s)) fault('WORDING', `${w}: “${s}” still has “+”`);
    if (/\//.test(s)) fault('WORDING', `${w}: “${s}” still has “/”`);
    if (/make us make/i.test(s)) fault('WORDING', `${w}: “make us make” is shown`);
    if (/'/.test(s)) fault('WORDING', `${w}: a straight apostrophe in “${s}”`);
    if (/\(10 min\)|depending on age/.test(s)) fault('WORDING', `${w}: “${s}” is not shown as plan.py SHOW says`);
  });
  /* ---------- PICTURES ---------- */
  const has = k => !(o.missing && o.missing === k) && fs.existsSync(path.join(ROOT, 'img', 'he', k + '.png'));
  pics.forEach(p => { const m = PIC.exec(p); if (!m) return fault('PICTURES', `“${p}” is not an he: picture`); const k = m[1]; if (/^pie(-[0-4])?$/.test(k)) return;
    if (P.NO_PICTURE.indexOf(k) >= 0) fault('PICTURES', `${k} is shown with a picture`);
    if (!has(k)) fault('PICTURES', `img/he/${k}.png is missing`); if (SW.indexOf(`img/he/${k}.png`) < 0) fault('PICTURES', `img/he/${k}.png is not in sw.js`); });
  P.EQUIPMENT.filter(e => e[5]).forEach(e => { if (!pics.has('he:' + e[0])) fault('PICTURES', `the ${e[1]} picture is never shown`); });
  if (!fs.existsSync(CREDITS) || fs.readFileSync(CREDITS, 'utf8').indexOf(P.ARASAAC_CREDIT) < 0) fault('PICTURES', 'img/he/CREDITS.md does not hold the credit line word for word');
  return F;
}

/* ================= run, then the planted controls ================= */
if (!HE0) { console.log('G1-HE FAILED: js/he.js is missing or does not load.'); process.exit(1); }
const sig = f => f.kind + ' ' + f.msg.replace(/quiz \d+/g, '#');
const base = check(HE0);
const baseSig = new Set(base.map(sig));
const byKind = {}; base.forEach(f => { (byKind[f.kind] = byKind[f.kind] || []).push(f); });
const ORDER = ['COVERAGE', 'WORDING', 'PAIRS', 'SHAPE', 'LENGTH', 'DRAWS', 'LEAKS', 'HOOKS', 'PICTURES'];
ORDER.forEach(k => { const xs = byKind[k] || []; const uniq = [...new Set(xs.map(sig))]; console.log(`${xs.length ? '✗' : '✓'} ${k}${xs.length ? ': ' + xs.length + ' problem(s)' : ''}`); uniq.slice(0, 12).forEach(u => console.log('    ' + u.slice(k.length + 1))); if (uniq.length > 12) console.log(`    … and ${uniq.length - 12} more`); });

const clone = x => JSON.parse(JSON.stringify(x));
const allCards = D => [].concat(...D.topics.map(T => [].concat(...T.lessons.map(L => L.cards || []))));
const cardBy = (D, re) => allCards(D).find(c => re.test(c.q + ' ' + c.a + ' ' + (c.qpic || '')));
const lessonD = (D, id) => [].concat(...D.topics.map(T => T.lessons)).find(L => L.id === id);
const wrapQuiz = (api, fn) => { const o = Object.create(api); o.quizSet = (t, L, sd) => api.quizSet(t, L, sd).map(q => { const c = clone(q); fn(c); return c; }); return o; };
const setWrong = (q, text) => { const i = q.options.findIndex((x, k) => k !== q.answer); if (i >= 0 && q.options.indexOf(text) < 0) q.options[i] = text; };
const PLANTS = [
  ['two uses swapped (sieve and colander cards)', 'PAIRS', D => { const a = cardBy(D, /he:sieve/), b = cardBy(D, /he:colander/); const ua = a.a.replace(/^.*?\. /, ''), ub = b.a.replace(/^.*?\. /, ''); a.a = a.a.replace(ua, ub); b.a = b.a.replace(ub, ua); }],
  ['the sieve picture named colander', 'PAIRS', null, api => wrapQuiz(api, q => { if (q.pic === 'he:sieve') { const c = q.options.indexOf('Colander'); if (c >= 0) q.options[c] = 'Sieve'; q.options[q.answer] = 'Colander'; } })],
  ['a rule moved to another kind', 'PAIRS', D => { const t = lessonD(D, 'hy5').tries[0]; t.items[0][1] = (t.items[0][1] + 1) % 3; }],
  ['a prevention moved to another cause', 'PAIRS', D => { const c = cardBy(D, /caused by wet floors/); c.a = 'Keep wires tidy.'; }],
  ['Burns and Scalds heat swapped', 'PAIRS', D => { const a = cardBy(D, /dry heat\?/), b = cardBy(D, /moist heat\?/); const t = a.a; a.a = b.a; b.a = t; }],
  ['“Vegetable knife” beside the chopping board picture', 'SHAPE', null, api => wrapQuiz(api, q => { if (q.pic === 'he:chopping-board') setWrong(q, 'Vegetable knife'); })],
  ['colander offered against sieve in a use question', 'SHAPE', null, api => wrapQuiz(api, q => { if (q.prompt === 'What is a sieve used for?') setWrong(q, SHORT.colander); })],
  ['“which part stews”', 'SHAPE', null, api => wrapQuiz(api, q => { if (/^Which part of the cooker/.test(q.prompt)) q.prompt = 'Which part of the cooker is used to stew?'; })],
  ['a scale question for 3 groups', 'SHAPE', null, api => wrapQuiz(api, q => { if (/^A meal has/.test(q.prompt)) q.prompt = 'A meal has 3 food groups. How balanced is it?'; })],
  ['a pie slice mapped to the wrong group', 'PAIRS', null, api => wrapQuiz(api, q => { if (q.pic === 'he:pie-0') q.pic = 'he:pie-1'; })],
  ['HATTIE letters out of order', 'PAIRS', D => { const t = lessonD(D, 'eq6').tries.find(x => x.kind === 'order'); const x = t.items[0]; t.items[0] = t.items[1]; t.items[1] = x; }],
  ['“make us make” shown', 'WORDING', D => { const c = cardBy(D, /healthier food choices/); c.a = 'To make us make healthier food choices.'; }],
  ['“+” left in a shown string', 'WORDING', D => { const c = cardBy(D, /short and clean/); c.a = c.a.replace('short and clean', 'short + clean'); }],
  ['a 10-word answer', 'LENGTH', null, api => wrapQuiz(api, q => { if (/^Which of these is a reason/.test(q.prompt)) setWrong(q, 'Keep all foods covered in the fridge and the cupboard'); })],
  ['a 27-character picture answer', 'LENGTH', null, api => wrapQuiz(api, q => { if (q.pic === 'he:sieve') setWrong(q, 'Measuring jug for the milks'); })],
  ['a picture question for the pot stand', 'SHAPE', null, api => wrapQuiz(api, q => { if (q.pic === 'he:grater') { q.pic = 'he:pot-stand'; q.options[q.answer] = 'Pot stand'; q.why = 'This is a pot stand.'; } })],
  ['a card for a fact not in the file', 'PAIRS', D => { lessonD(D, 'eq1').cards.push({ q: 'What is a ladle for?', a: 'For serving soup.', pic: '🥣' }); }],
  ['a row of the file with no card', 'COVERAGE', D => { const L = lessonD(D, 'eq2'); L.cards = L.cards.filter(c => c.qpic !== 'he:sieve'); }],
  ['a changed hook', 'HOOKS', D => { const c = lessonD(D, 'eq6').cards.find(x => x.hook); c.hook = 'HATTIE: Hands, Apron, Table, Tray, Ingredients, Equipment.'; }],
  ['a missing picture file', 'PICTURES', null, null, { missing: 'sieve' }],
  ['“Seek medical attention” asked as which injury', 'SHAPE', null, api => wrapQuiz(api, q => { if (/is first aid for which injury/.test(q.prompt)) q.prompt = '“Seek medical attention” is first aid for which injury?'; })],
  ['medicine listed as in the box', 'PAIRS', D => { const c = cardBy(D, /^Name three things in a first aid box/); c.a = 'Plasters, a thermometer, medicine.'; }],
];
let missed = 0;
if (!HE0.DATA || !HE0.make) { console.log('✗ CONTROLS: js/he.js does not give DATA and make(), so no fault can be planted'); missed = PLANTS.length; }
else PLANTS.forEach(([name, kind, plant, wrap, extra]) => {
  let api;
  try { const D = clone(HE0.DATA); if (plant) plant(D); api = HE0.make(D); if (wrap) api = wrap(api); } catch (e) { console.log(`✗ control not run: ${name} (${e.message})`); missed++; return; }
  const got = check(api, Object.assign({ draws: QUICK ? 15 : 40, tries: 3 }, extra || {})).filter(f => f.kind === kind && !baseSig.has(sig(f)));
  if (got.length) console.log(`  caught: ${name}  (${got[0].msg.slice(0, 110)})`); else { missed++; console.log(`✗ NOT CAUGHT: ${name}`); }
});
console.log(`${missed ? '✗' : '✓'} CONTROLS: ${PLANTS.length - missed} of ${PLANTS.length} caught`);
if (base.length || missed) { console.log(`G1-HE FAILED: ${base.length} problem(s), ${missed} control(s) not caught.`); process.exit(1); }
console.log('G1-HE PASSED.');

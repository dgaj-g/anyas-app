#!/usr/bin/env node
/* Gates G2 (fit) and G3 (walk): a robot pupil goes through the real screens at real sizes.
   First start the test server:   node tools/mock-server.js 8787
   Then:   NODE_PATH=$(npm root -g) node tools/gates/walk.js <out-dir> [390x844 375x667 820x1180 1180x820]
   It fails on: a console error, words spilling out of a button, a work screen that scrolls, a tap target under 44px,
   a job line over 14 words, a help step over 14 words, a wrong answer marked right, a score that did not reach the sheet. */
const puppeteer = require('puppeteer'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8787', API = BASE + '/api';
const OUT = path.resolve(process.argv[2] || 'walk-out');
const SIZES = (process.argv.length > 3 ? process.argv.slice(3) : ['390x844', '375x667', '820x1180', '1180x820']).map(s => s.split('x').map(Number));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fails = [], notes = [];
const S = { page: null, tag: '', dir: '', n: 0, quiet: false, prose: 0 };
const must = (ok, msg) => { if (!ok) { if (S.strict) throw new Error('CAUGHT ' + msg); fails.push(`[${S.tag}] ${msg}`); } return ok; };
const server = async (p, method) => (await fetch(BASE + p, { method: method || 'GET' })).json();

/* every diagram's viewBox width and height and its smallest lettering, read from the files, so the fit check can work out how big the words are on screen */
const DG = Object.fromEntries(fs.readdirSync(path.join(__dirname, '../../img/sci')).filter(f => f.endsWith('.svg')).map(f => { const t = fs.readFileSync(path.join(__dirname, '../../img/sci', f), 'utf8');
  const vb = /viewBox="([^"]*)"/.exec(t)[1].split(/\s+/).map(Number), fs_ = [...t.matchAll(/font-size[=:]\s*"?([0-9.]+)/g)].map(m => +m[1]);
  return [f.slice(0, -4), [vb[2], vb[3], Math.min(...fs_)]]; }));

function fitCheck(o) {            // runs inside the page
  const out = [], vw = Math.min(innerWidth, screen.width), vh = innerHeight, de = document.documentElement, root = o.root || '#app';
  const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.face[aria-hidden="true"]'); };
  const words = t => (t.trim().match(/\S+/g) || []).length;
  const all = sel => [...document.querySelectorAll(sel.split(',').map(s => root + ' ' + s.trim()).join(','))].filter(vis);
  const wide = Math.max(de.scrollWidth, document.body.scrollWidth, ...[...document.querySelectorAll('#app *')].map(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r.right : 0; }));
  if (wide > vw + 2) out.push('the page scrolls sideways by ' + Math.round(wide - vw) + 'px');
  if (o.noScroll && de.scrollHeight > vh + 1) out.push('the page is ' + (de.scrollHeight - vh) + 'px taller than the screen');
  all('button, a, .job, .sub, .verdict, h1, .lead, .score, .savenote, .rq, .ra, .rhook, .rtext, .regroups dd, .redone li').forEach(el => {
    const r = el.getBoundingClientRect(), name = (el.id ? '#' + el.id : '.' + String(el.className).split(' ').join('.')) + ' "' + el.textContent.trim().slice(0, 26) + '"';
    if (el.scrollWidth > el.clientWidth + 1) out.push('words spill sideways: ' + name);
    // a number button in the sum holds one line of big digits: judge it by where its pieces really sit, because the browser counts the font's empty space as overflow
    const down = el.classList.contains('tapnum') ? [...el.children].some(k => { const q = k.getBoundingClientRect(); return q.height > 0 && (q.bottom > r.bottom + 1 || q.top < r.top - 1); }) : el.scrollHeight > el.clientHeight + 1;
    if (el.clientHeight > 0 && down) out.push('words spill down: ' + name);
    if (r.left < -1 || r.right > vw + 1) out.push('off the side of the screen: ' + name);
    if ((el.tagName === 'BUTTON' || el.tagName === 'A') && (r.height < 43.5 || r.width < 43.5)) out.push(`small tap target (${Math.round(r.width)}x${Math.round(r.height)}): ` + name);
  });
  all('.subject span:last-child').forEach(el => { if (el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5) out.push('subject name breaks onto two lines: ' + el.textContent); });
  const pic = all('.pic')[0];
  if (pic && o.noScroll) { const r = pic.getBoundingClientRect(); if (r.height < 148) out.push('the picture is only ' + Math.round(r.height) + 'px tall'); }
  all('.pic .dg-label').forEach(el => { const m = el.getScreenCTM(), px = parseFloat(getComputedStyle(el).fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
    if (px < 11.5) out.push('a number on the picture is only ' + px.toFixed(1) + 'px tall: ' + el.textContent); });
  if (o.dg) all('img').forEach(el => { const m = /img\/(sci|ghs)\/([a-z0-9-]+)\.svg/.exec(el.getAttribute('src') || ''); if (!m) return;
    const r = { width: el.offsetWidth, height: el.offsetHeight };   // its size once still: a card part-way through turning over is not judged by its turning shape
    if (m[1] === 'ghs') { if (Math.min(r.width, r.height) < 40) out.push('a hazard symbol is only ' + Math.round(Math.min(r.width, r.height)) + 'px: ' + m[2]); return; }
    const d = o.dg[m[2]]; if (!d) { out.push('a diagram the gate does not know: ' + m[2]); return; }
    const px = d[2] * Math.min(r.width / d[0], r.height / d[1]); if (px < 11.5) out.push('the words on the diagram ' + m[2] + ' are only ' + px.toFixed(1) + 'px tall'); });
  const job = all('.job')[0]; if (job && words(job.textContent) > 14) out.push('job line over 14 words: ' + job.textContent);
  const steps = all('.help li'); if (steps.length > 3) out.push('more than 3 help steps');
  steps.forEach(li => { const say = li.querySelector('.say') || li; if (words(say.textContent) > 14) out.push('help step over 14 words: ' + say.textContent); });
  all('.help .sum').forEach(el => { const r = el.getBoundingClientRect(), box = el.closest('.help').getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1 || r.right > box.right - 3 || r.height > parseFloat(getComputedStyle(el).fontSize) * 2.6) out.push('a help sum does not fit on one line: ' + el.textContent); });
  if (all('.help').some(h => /object Object|undefined|NaN/.test(h.textContent))) out.push('the help shows broken words');
  all('button, .job, .sub, .verdict, h1, .lead, .rq, .ra, .rhook, .rtext, .redone li, .help li').forEach(el => { const t = el.textContent.replace(/\s+/g, ' ');
    if (/[?!][”’\"]? ?\.|(?<![.…])\.[”’\"]? ?\.(?!\.)/.test(t)) out.push('a doubled full stop: ' + t.trim().slice(-40)); });
  let prose = 0; all('.job, .sub, .lead, .hello, .soon h1, .soon p, .keycard h1, .verdict, .rq, .ra, .rhook, .rtext').forEach(el => { prose += words(el.textContent) - [...el.querySelectorAll('[lang="fr"], [lang="ga"], [lang="es"], .para')].reduce((n, f) => n + words(f.textContent), 0); }); /* the cap is on English words: French quoted on the screen is the thing being read */
  if (!o.long && prose > 25) out.push('over 25 words of reading on one screen: ' + prose);
  return { out, prose };
}

async function stop(name, o) {     // a place where we look: fit check + picture
  o = o || {}; await sleep(o.wait || 260);
  const r = await S.page.evaluate(fitCheck, { noScroll: !!o.noScroll, long: !!o.long, root: o.root, dg: DG });
  r.out.forEach(m => fails.push(`[${S.tag}] ${name}: ${m}`)); S.prose = Math.max(S.prose, o.long ? 0 : r.prose);
  ++S.n; if (o.shot !== false) await S.page.screenshot({ path: path.join(S.dir, String(S.n).padStart(3, '0') + '-' + name + '.png') });
}
async function section(name, fn) {
  try { await fn(); } catch (e) {
    fails.push(`[${S.tag}] ${name}: STOPPED: ${String(e && e.message || e).split('\n')[0]}`);
    try { await S.page.screenshot({ path: path.join(S.dir, 'FAIL-' + name + '.png') }); } catch (x) {}
  }
}
const tap = async sel => { const el = await S.page.waitForSelector(sel, { visible: true, timeout: 5000 }); await el.click(); };
const txt = sel => S.page.$eval(sel, e => e.textContent.trim()).catch(() => '');
const go = async hash => {   // the same screen twice in a row: step out to the lesson list first, so it really opens again
  if ((await S.page.evaluate(() => location.hash)) === hash) { await S.page.evaluate(() => { location.hash = '#/maths/angles'; }); await sleep(200); }
  await S.page.evaluate(h => { location.hash = h; }, hash); await sleep(200);
};
const hash = () => S.page.evaluate(() => location.hash);
const type = async n => { for (const d of String(n)) await tap(`.key[data-k="${d}"]`); };
const other = x => (x + 10 > 359 ? x - 10 : x + 10);

async function open(browser, w, h, url) {
  const ctx = await (browser.createBrowserContext || browser.createIncognitoBrowserContext).call(browser);
  const page = await ctx.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: true, isMobile: true });
  page.on('pageerror', e => fails.push(`[${S.tag}] script error: ${String(e.message || e).split('\n')[0]}`));
  page.on('console', m => { if (m.type() === 'error' && !(S.quiet && /503|Failed to load/.test(m.text()))) fails.push(`[${S.tag}] console error: ${m.text().slice(0, 160)}`); });
  page.on('response', r => { if (r.status() >= 400 && !(S.quiet && r.status() === 503)) fails.push(`[${S.tag}] ${r.status()} for ${r.url().replace(BASE, '')}`); });
  S.page = page; await page.goto(url, { waitUntil: 'load' }); return page;
}
const appUrl = extra => `${BASE}/?fast=1&seed=${S.seed}&api=${encodeURIComponent(API)}${extra || ''}`;

async function seeIt(id) {
  await go(`#/maths/angles/${id}/see`); await S.page.waitForFunction(() => window.__see && window.__see.type !== 'done', { timeout: 5000 });
  const seen = {};
  for (let guard = 0; ; guard++) {
    if (guard > 12) { must(false, `See it ${id}: never finished`); return; }
    const t = await S.page.evaluate(() => window.__see.type); if (t === 'done') break;
    const label = await txt('#count span');
    if (t === 'drag') {
      if (!seen.drag) { seen.drag = 1; await stop(`see${id}-drag`, { noScroll: true });
        await tap('#stuck'); await stop(`see${id}-stuck`, { noScroll: true, wait: 1250 });
        must(await S.page.$eval('#help', e => !e.hidden && e.querySelectorAll('li').length > 0), `See it ${id}: the help did not open`); }
      const [k, g] = await S.page.evaluate(() => [window.__see.knob(), window.__see.target()]);
      await S.page.mouse.move(k[0], k[1]); await S.page.mouse.down();
      await S.page.mouse.move((k[0] + g[0]) / 2, (k[1] + g[1]) / 2, { steps: 5 }); await S.page.mouse.move(g[0], g[1], { steps: 5 }); await sleep(70); await S.page.mouse.up();
    } else if (t === 'sort') {
      const a = await S.page.evaluate(() => window.__see.answer);
      if (!seen.sort) { seen.sort = 1; await tap(`.opt[data-v="${a === '180' ? '360' : '180'}"]`); await stop(`see${id}-sort-wrong`, { noScroll: true });
        must(/Look again/.test(await txt('#say')), `See it ${id}: a wrong sort gave no message`); }
      await tap(`.opt[data-v="${a}"]`);
    } else {
      const i = await S.page.evaluate(() => ({ a: window.__see.answer.map(k => window.__see.at(k)), w: window.__see.wrong.map(k => window.__see.at(k)) }));
      let rest = i.a;
      if (!seen.twins) { seen.twins = 1; await stop(`see${id}-twins`, { noScroll: true });
        await S.page.mouse.click(i.w[0][0], i.w[0][1]); await S.page.mouse.click(i.a[0][0], i.a[0][1]); await tap('#check'); await stop(`see${id}-twins-wrong`, { noScroll: true, wait: 120 });
        must(/match(es)? x/.test(await txt('#say')), `See it ${id}: wrong twins gave no message`); await sleep(1000); rest = (await S.page.evaluate(() => window.__see.answer.map(k => window.__see.at(k)))).slice(1); }
      for (const p of rest) { await S.page.mouse.click(p[0], p[1]); await sleep(40); }
      await tap('#check');
    }
    await S.page.waitForFunction(l => { const s = document.querySelector('#count span'); return window.__see.type === 'done' || (s && s.textContent !== l); }, { timeout: 5000 }, label);
  }
  await stop(`see${id}-end`, { noScroll: true });
  must(await S.page.$('#strip .stage.done'), `See it ${id}: the stage strip shows no tick`);
  await tap('#ctl a.go'); await sleep(200); must(/\/try$/.test(await hash()), `See it ${id}: the end button did not open Try it`);
}

async function tryIt(id, look) {
  await go(`#/maths/angles/${id}/try`); await S.page.waitForSelector('.opt', { visible: true, timeout: 5000 });
  for (let i = 0; i < 3; i++) {
    await S.page.waitForSelector('.opt', { visible: true, timeout: 5000 });
    const a = await S.page.evaluate(() => window.__answer), opts = await S.page.$$eval('.opt', els => els.map(e => e.textContent.trim()));
    must(opts.indexOf(a) >= 0, `Try it ${id}: no button for the right choice "${a}"`);
    if (look && i === 0) { await stop(`try${id}-pick`, { noScroll: true });
      await (await S.page.$$('.opt'))[opts.findIndex(o => o !== a)].click(); await tap('#stuck'); await stop(`try${id}-pick-wrong-help`, { noScroll: true });
      must(/Not that one/.test(await txt('#say')), `Try it ${id}: a wrong choice gave no message`); }
    await (await S.page.$$('.opt'))[opts.indexOf(a)].click(); await S.page.waitForSelector('.pad', { visible: true, timeout: 5000 });
    const x = await S.page.evaluate(() => window.__answer);
    if (look && i === 0) { await stop(`try${id}-find`, { noScroll: true });
      await type(other(x)); await tap('#check'); await type(other(x)); await tap('#check'); await stop(`try${id}-find-wrong-help`, { noScroll: true });
      must(await S.page.$eval('#help', e => !e.hidden), `Try it ${id}: help did not open after two wrong answers`); }
    if (look && i === 1) { for (let k = 0; k < 3; k++) { await type(other(x)); await tap('#check'); }
      await S.page.waitForSelector('#next', { visible: true, timeout: 5000 }); await stop(`try${id}-shown-after-3`, { noScroll: true, wait: 900 });
      must(/^Not this time/.test(await txt('.verdict')), `Try it ${id}: three wrong answers did not show the answer`); await tap('#next'); await sleep(150); continue; }
    await type(x); await tap('#check'); await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
    must(/^Yes!/.test(await txt('.verdict')), `Try it ${id}: the right answer ${x} was not marked right`);
    if (look && i === 0) await stop(`try${id}-right`, { noScroll: true, wait: 900 });
    await tap('#next'); await sleep(150);
  }
  must(/\/quiz$/.test(await hash()), `Try it ${id}: did not go on to the quiz`);
}

async function quiz(id, mode, look, offline) {
  const before = (await server('/__attempts')).length;
  await go(`#/maths/angles/${id}/quiz`); if (!/\/quiz$/.test(await hash())) await go(`#/maths/angles/${id}/quiz`);
  await S.page.waitForSelector('.pad', { visible: true, timeout: 5000 });
  const n = +(await txt('#count span')).split(' of ')[1];
  for (let i = 0; i < n; i++) {
    const x = await S.page.evaluate(() => window.__answer);
    if (look && i === 0) { await stop(`quiz${id}-question`, { noScroll: true }); await tap('#stuck'); await stop(`quiz${id}-help`, { noScroll: true }); }
    await type(mode === 'right' ? x : other(x)); await tap('#check'); await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
    must((mode === 'right' ? /^Yes!/ : /^Not this time/).test(await txt('.verdict')), `Quiz ${id} q${i + 1}: answer ${mode === 'right' ? x : other(x)} was marked the wrong way`);
    if (look && i < 2) await stop(`quiz${id}-q${i + 1}-${mode}`, { noScroll: true, wait: 900 });
    await tap('#next'); await sleep(120);
  }
  await S.page.waitForSelector('.score', { visible: true, timeout: 5000 });
  await S.page.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  const want = mode === 'right' ? n : 0, note = await txt('#save');
  must((await txt('.score')) === `${want} out of ${n}`, `Quiz ${id}: score line says "${await txt('.score')}", wanted ${want} out of ${n}`);
  await stop(`quiz${id}-result-${mode}${offline ? '-offline' : ''}`, { long: true, wait: 700 });
  const list = await server('/__attempts');
  if (offline) { must(/kept on this/.test(note), `Quiz ${id} offline: note says "${note}"`); must(list.length === before, 'offline: a score reached the sheet while it was down'); return; }
  must(note === 'Score saved.', `Quiz ${id}: note says "${note}"`);
  const a = list[list.length - 1];
  must(list.length === before + 1 && a && a.lesson === String(id) && a.score === want && a.total === n && a.detail.length === n, `Quiz ${id}: the sheet did not get the attempt (${JSON.stringify(a || {}).slice(0, 120)})`);
  if (a && look) must(a.detail[0].helped === true && a.detail[1].helped === false, `Quiz ${id}: "helped" was not recorded`);
  if (a && mode === 'wrong') must(a.detail.every(d => d.right === false && d.slip), `Quiz ${id}: wrong answers have no slip tag`);
}

/* "Add or take away?": mode 'right' = every tap right; 'wrong' = one wrong tap at the first step of every round. */
async function plan(mode, look) {
  const before = (await server('/__attempts')).length;
  await go('#/maths/angles/plan/quiz'); await S.page.waitForSelector('.opt', { visible: true, timeout: 5000 });
  const n = +(await txt('#count span')).split(' of ')[1]; must(n === 6, `Add or take away: ${n} rounds, wanted 6`);
  for (let i = 0; i < n; i++) {
    await S.page.waitForFunction(k => window.__plan && window.__plan.round === k && !window.__plan.done, { timeout: 5000 }, i);
    for (let guard = 0; ; guard++) {
      if (guard > 4) { must(false, `Add or take away round ${i + 1}: never finished`); return; }
      const st = await S.page.evaluate(() => window.__plan); if (st.done) break;
      const shot = look && [0, 2, 3, 4].includes(i);
      must((await S.page.$$('.opt')).length === (st.mode === 'working' ? 3 : 2), `Add or take away round ${i + 1}: wrong number of choices`);
      if (shot) await stop(`plan-r${i + 1}-s${st.step + 1}`, { noScroll: true, wait: 700 });
      if (look && mode === 'right' && i === 0 && st.step === 0) { await tap('#stuck'); await stop('plan-r1-help', { noScroll: true, wait: 1250 });
        must(await S.page.$eval('#help', e => !e.hidden && e.querySelectorAll('li').length > 0), 'Add or take away: the help did not open'); }
      if (mode === 'wrong' && st.step === 0) {
        const w = [0, 1, 2].find(k => k !== st.right);
        if (look && i === 3) await tap('#stuck');             // help open, then a wrong tap: the reason must still be seen
        const party = i === 0 && !(await S.page.evaluate(() => FX.reduce));   // party paper must not fall over a wrong choice
        if (party) { await S.page.evaluate(() => { FX.confetti(); }); await sleep(450); must((await S.page.evaluate(() => FX.paper())) > 0, 'the paper check saw no paper to begin with'); }
        await tap(`.opt[data-o="${w}"]`); await sleep(150);
        if (party) { await sleep(500); must((await S.page.evaluate(() => FX.paper())) === 0, 'party paper is still falling over a wrong choice'); }
        must(await S.page.$eval('#say', e => e.textContent.trim().length > 8 && e.getBoundingClientRect().height > 0), `Add or take away round ${i + 1}: a wrong tap showed no reason`);
        must(await S.page.$eval(`.opt[data-o="${w}"]`, b => b.disabled), `Add or take away round ${i + 1}: the wrong choice can be tapped again`);
        if (shot) await stop(`plan-r${i + 1}-wrong`, { noScroll: true, wait: 500 });
      }
      await tap(`.opt[data-o="${st.right}"]`);
      await S.page.waitForFunction((r, t) => window.__plan.done || window.__plan.round !== r || window.__plan.step !== t, { timeout: 5000 }, i, st.step);
    }
    await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
    const v = await txt('.verdict'), x = await S.page.evaluate(() => window.__q.answer);
    must(v.indexOf(`x = ${x}°`) >= 0 && (mode === 'right') === /^Yes!/.test(v), `Add or take away round ${i + 1}: the end line says "${v}"`);
    must(await S.page.$eval('#ctl .ring', e => /✓/.test(e.textContent)), `Add or take away round ${i + 1}: the ring did not close`);
    if (look && (i === 0 || i === 3)) await stop(`plan-r${i + 1}-done-${mode}`, { noScroll: true, wait: 1500 });
    await tap('#next'); await sleep(120);
  }
  await S.page.waitForSelector('.score', { visible: true, timeout: 5000 });
  await S.page.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  const want = mode === 'right' ? n : 0;
  must((await txt('.score')) === `${want} out of ${n}`, `Add or take away: score line says "${await txt('.score')}", wanted ${want} out of ${n}`);
  must((await txt('#save')) === 'Score saved.', `Add or take away: note says "${await txt('#save')}"`);
  must((await S.page.$$('.review li')).length === (mode === 'right' ? 0 : n), 'Add or take away: the score screen does not list the rounds to look at again');
  await stop(`plan-result-${mode}`, { long: true, wait: 700 });
  const list = await server('/__attempts'), a = list[list.length - 1];
  must(list.length === before + 1 && a && a.lesson === 'plan' && a.score === want && a.total === n && a.detail.length === n, `Add or take away: the sheet did not get the attempt (${JSON.stringify(a || {}).slice(0, 120)})`);
  if (!a || a.lesson !== 'plan') return;
  if (mode === 'right') must(a.detail.every(d => d.right === true && d.slip === '' && d.given === d.correct), 'Add or take away: a clean round was not saved as right');
  else must(a.detail.every(d => d.right === false && /^plan-/.test(d.slip) && d.given && d.given !== d.correct), 'Add or take away: a wrong choice was not saved with what she chose');
  if (look && mode === 'right') must(a.detail[0].helped === true && a.detail[1].helped === false, 'Add or take away: "helped" was not recorded');
}

/* Her own slip (take one away, then add the other) and an answer bigger than the whole each get their own words. */
async function slipWords() {
  await go('#/maths/angles/1/quiz'); if (!/\/quiz$/.test(await hash())) await go('#/maths/angles/1/quiz');
  await S.page.waitForSelector('.pad', { visible: true, timeout: 5000 });
  const n = +(await txt('#count span')).split(' of ')[1]; let mixed = 0, big = 0;
  for (let i = 0; i < n; i++) {
    const q = await S.page.evaluate(() => { const q = window.__q, J = v => window.Questions.judge(q, v).slip, out = { answer: q.answer };
      if (q.ring && q.ring.n === 1 && q.ring.pieces.length === 2) { const a = q.ring.pieces[0], b = q.ring.pieces[1]; [q.ring.total - a + b, q.ring.total - b + a].forEach(v => { if (J(v) === 'mixed') out.mixed = v; }); }
      if (q.total) { let v = q.total + 7; while (J(v) !== 'toobig' && v < 990) v++; if (v < 990) out.big = v; }
      return out; });
    let give = q.answer, want = null, name = '';
    if (q.mixed && !mixed) { give = q.mixed; want = /took one away, then added the other/; name = 'mixed'; mixed = 1; }
    else if (q.big && !big) { give = q.big; want = /must be smaller/; name = 'toobig'; big = 1; }
    await type(give); await tap('#check'); await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
    if (want) { must(want.test(await txt('#ctl .sub')), `Quiz 1: answer ${give} (${name}) got the words "${await txt('#ctl .sub')}"`); await stop('quiz1-slip-' + name, { noScroll: true, wait: 900 }); }
    await tap('#next'); await sleep(120);
  }
  must(mixed && big, 'Quiz 1: no question to try her slip on');
  await S.page.waitForSelector('.score', { visible: true, timeout: 5000 });
  await S.page.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  await stop('quiz1-result-slip', { long: true, wait: 700 });
  must(await S.page.$('.result a[href="#/maths/angles/plan/quiz"]'), 'the score screen has no way to the add-or-take-away practice');
  const list = await server('/__attempts'), a = list[list.length - 1];
  must(a && a.detail.some(d => d.slip === 'mixed') && a.detail.some(d => d.slip === 'toobig'), 'her slip was not saved with its own tag');
}

/* ---------- Minus numbers ---------- */
const CHEAT1 = 'Same signs make a plus. Different signs make a minus.', CHEAT2 = 'Same signs: add. Different signs: take away. Bigger wins the sign.';
const MINUS_N = { m1: 6, m2: 6, m3: 6, mmix: 8 };
const mstate = () => S.page.evaluate(() => ({ q: window.__q, a: window.__answer }));
const mgo = async h => { await S.page.evaluate(() => { location.hash = '#/maths/minus'; }); await sleep(180); await S.page.evaluate(x => { location.hash = x; }, h); await sleep(280); };
const mtype = async n => { if (n < 0) await tap('#neg'); for (const d of String(Math.abs(n))) await tap(`.key[data-k="${d}"]`); await tap('#check'); };
const mnum = v => (v < 0 ? '−' + Math.abs(v) : String(v));
/* What the screen must say once a typed answer is in. Used in the walk AND against a planted fault. */
async function minusMarked(q, a, given) {
  const v = await txt('.verdict'), out = [];
  if (!(given === a ? /^Yes!/ : /^Not this time/).test(v)) out.push(`minus ${q.lesson} "${q.text}": the answer ${given} was marked the wrong way ("${v}")`);
  if (v.indexOf('= ' + mnum(a)) < 0) out.push(`minus ${q.lesson} "${q.text}": the answer line does not show ${mnum(a)} ("${v}")`);
  return out;
}
/* Plays one stage of one lesson. mode 'wrong' answers every quiz question wrongly. */
async function minusStage(id, st, mode, look) {
  const before = (await server('/__attempts')).length, seen = {}, name = `minus-${id}-${st}`, bad = mode === 'wrong' && st === 'quiz'; let asked = 0, warm = 0, ended = false;
  await mgo(`#/maths/minus/${id}/${st}`);
  for (let k = 0; k < 90; k++) {
    if (await S.page.$('.score')) break;
    const { q, a } = await mstate();
    if (st === 'try' && q && q.lesson === id && q.stage === 'quiz') { ended = true; break; }   // "Start the quiz" ends Try it
    if (!must(q && q.lesson === id && q.stage === st, `${name}: this is not the screen for this lesson (${JSON.stringify(q || {}).slice(0, 90)})`)) return;
    if (q.mode === 'done') { ended = true; break; }
    const first = !seen[q.mode]; seen[q.mode] = 1;
    if (first && look) await stop(`${name}-${q.mode}`, { noScroll: true });
    if (first && await S.page.$('#stuck:not([hidden])')) {       // open the help once for each kind of step
      await tap('#stuck');
      if (q.mode === 'pad') await S.page.waitForSelector('#drows:not([hidden]) .drow', { timeout: 3000 }).catch(() => {});
      await sleep(280);
      const h = await S.page.evaluate(() => ({ steps: document.querySelectorAll('#help:not([hidden]) li').length, sums: [...document.querySelectorAll('#help:not([hidden]) .sum')].map(e => e.textContent.trim()),
        dots: !!document.querySelector('#drows:not([hidden]) .drow'), chips: document.querySelector('#line').classList.contains('chips'), marks: document.querySelectorAll('#line .mark').length }));
      must(h.steps >= 1, `${name} ${q.mode}: "Stuck? Show me" shows no steps`);
      if (q.mode === 'pad') {
        must(h.dots && h.chips, `${name}: the help did not change the picture to coloured numbers and dots`);
        must(h.sums.length && /= \?$/.test(h.sums[h.sums.length - 1]), `${name}: the help does not leave the last sum for her ("${h.sums[h.sums.length - 1]}")`);
        must(!h.sums.some(s => s.endsWith('= ' + mnum(a))), `${name}: the help gives the answer away`);
      } else must(h.marks > 0, `${name} ${q.mode}: the help did not mark the picture`);
      if (look) await stop(`${name}-${q.mode}-help`, { noScroll: true });
    }
    if (q.mode === 'see') {
      if (a === 'none') await tap('#none'); else for (const b of await S.page.$$('#line button[data-pair]')) await b.click();
      await S.page.waitForSelector('#next', { visible: true, timeout: 6000 });
      if (first && look) await stop(`${name}-see-after`, { noScroll: true }); await tap('#next');
    } else if (q.mode === 'pad') {
      const given = bad ? (a === 0 ? 1 : -a) : a;
      await mtype(given); await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
      (await minusMarked(q, a, given)).forEach(m => must(false, m));
      if (given !== a) must((await txt('#ctl .sub')).length > 8, `${name}: a wrong answer got no reason`);
      must((await S.page.$$('#ctl .work li')).length >= 1, `${name}: no working is shown after the answer`);
      if (look && asked < 1) await stop(`${name}-fb-${mode}`, { noScroll: true, wait: 600 });
      asked++; await tap('#next');
    } else {                                                     // warm, tidy, team, sign: she taps one button
      const opts = await S.page.$$eval('#ctl [data-v]', e => e.map(x => x.dataset.v)), other = opts.find(v => v !== String(a));
      if (q.mode !== 'warm' && st === 'try' && first) {          // a wrong tap in Try it gets its reason, and she goes again
        await tap(`#ctl [data-v="${other}"]`); await sleep(320);
        must((await S.page.evaluate(() => { const s = document.querySelector('#say'); return s && /bad/.test(s.className) ? s.textContent.trim() : ''; })).length > 8, `${name} ${q.mode}: a wrong tap got no reason`);
        if (look) await stop(`${name}-${q.mode}-wrong`, { noScroll: true });
      }
      const scored = st === 'quiz' && q.mode === 'tidy', pick = bad && scored ? other : String(a);
      await tap(`#ctl [data-v="${pick}"]`);
      if (q.mode === 'warm') { warm++; await S.page.waitForFunction((m, i) => { const x = window.__q; return !x || x.mode !== m || x.i !== i; }, { timeout: 6000 }, q.mode, q.i).catch(() => {}); }
      else await sleep(380);
      if (scored) {
        await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
        must((pick === String(a) ? /^Yes!/ : /^Not this time/).test(await txt('.verdict')), `${name} "${q.text}": the tap "${pick}" was marked the wrong way`);
        if (pick !== String(a)) must((await txt('#ctl .sub')).length > 8, `${name}: a wrong tap got no reason`);
        asked++;
      }
      if (await S.page.$('#next')) { if (look && first) await stop(`${name}-${q.mode}-after`, { noScroll: true }); await tap('#next'); }
    }
    await sleep(200);
  }
  if (st !== 'quiz') {
    must(ended, `${name}: the stage never reached its end screen`);
    if (st === 'try') { must(/\/quiz$/.test(await hash()), `${name}: "Start the quiz" did not open the quiz`); return; }
    await stop(`${name}-end`, { noScroll: true, wait: 500 });
    must(await S.page.$(`#app a[href$="/${id}/${st === 'see' ? 'try' : 'quiz'}"]`), `${name}: the end screen has no button to the next stage`);
    return;
  }
  await S.page.waitForSelector('.score', { visible: true, timeout: 5000 });
  await S.page.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  const n = MINUS_N[id], want = bad ? 0 : n;
  must(asked === n, `${name}: ${asked} questions were asked, wanted ${n}`); must(warm === 2, `${name}: ${warm} warm up taps, wanted 2`);
  must((await txt('.score')) === `${want} out of ${n}`, `${name}: score line says "${await txt('.score')}", wanted ${want} out of ${n}`);
  must((await txt('#save')) === 'Score saved.', `${name}: note says "${await txt('#save')}"`);
  must(await S.page.$('.result a[href="#/maths/minus"]'), `${name}: the score screen has no way back to the lessons`);
  await stop(`${name}-result-${mode}`, { long: true, wait: 700 });
  const list = await server('/__attempts'), a = list[list.length - 1];
  must(list.length === before + 1 && a && a.topic === 'minus' && a.lesson === id && a.score === want && a.total === n && a.detail.length === n && a.detail.every(d => d.topic === 'minus'),
    `${name}: the sheet did not get the attempt (${JSON.stringify(a || {}).slice(0, 140)})`);
  if (a && a.detail.length) must(a.detail[0].helped === true && a.detail.slice(1).every(d => d.helped === false), `${name}: "helped" was not recorded`);
  if (a && bad) {
    must(a.detail.every(d => d.right === false && d.slip), `${name}: wrong answers have no slip tag`);
    must((await S.page.$$('.review li')).length === n, `${name}: the "look at these again" list does not have ${n} sums`);
  }
}
async function minus(first) {
  const p = S.page;
  await section('minus-list', async () => {
    await p.evaluate(() => { location.hash = '#/s/maths'; }); await stop('minus-maths', { wait: 900 });
    must((await p.$$eval('a.card', e => e.map(x => x.getAttribute('href')).join(','))) === '#/maths/angles,#/maths/minus,#/maths/times', 'the Maths page does not list Angles, Minus numbers, then Times and divide');
    await tap('a.card[href="#/maths/minus"]'); await stop('minus-lessons', { wait: 1100 });
    must((await p.$$eval('a.card', e => e.length)) === 4, 'Minus numbers does not show four lessons');
    await tap('a.cheatlink'); await stop('minus-cheats', { wait: 700, long: true });
    const body = await p.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '));
    [CHEAT1, CHEAT2].forEach(c => must(body.indexOf(c) >= 0, `the cheats page does not say "${c}"`));
    must(await p.$('#app a[href="#/maths/minus"]'), 'the cheats page has no way back to the lessons');
  });
  for (const [id, stages] of [['m1', ['see', 'try', 'quiz']], ['m2', ['see', 'try', 'quiz']], ['m3', ['try', 'quiz']], ['mmix', ['quiz']]])
    for (const st of stages) await section(`minus-${id}-${st}`, () => minusStage(id, st, 'right', true));
  await section('minus-stars', async () => {
    for (const id of ['m1', 'm2', 'm3', 'mmix']) must((await p.evaluate(k => Store.stars(k), 'maths.minus.' + id)) === 3, `Minus ${id}: a clean quiz did not earn 3 stars`);
    await minusStage('m2', 'quiz', 'wrong', true); await minusStage('m1', 'quiz', 'wrong', first);
    for (const id of ['m1', 'm2']) must((await p.evaluate(k => Store.stars(k), 'maths.minus.' + id)) === 3, `Minus ${id}: stars were taken away by a worse quiz`);
    await p.evaluate(() => { location.hash = '#/maths/minus'; }); await stop('minus-lessons-after', { wait: 1100 });
  });
}

/* ---------- Times and divide ---------- */
const TIMES_N = { t1: 10, t2: 8, t3: 8, t4: 8, t5: 8, tmix: 12 };
const TIMES_SAY = ['Same signs make a plus. Different signs make a minus.', 'Cover the signs. Times the numbers.', 'Cover the signs. Divide the numbers.', 'Pair up the minus signs. A pair makes a plus.',
  'One left over makes a minus.', 'Look at the number after the equals.', 'If it is plus, the box and the other number have the same sign.', 'If it is minus, they have different signs.', 'Change side, change sign.', 'Do the brackets first.'];
const tfam = k => (/^add:/.test(k) ? 'add' : /^xb/.test(k) ? 'xb' : k === 'x0' ? 'x0' : /^x/.test(k) ? 'x' : /^d/.test(k) ? 'd' : /^3/.test(k) ? '3' : /^bt/.test(k) ? 'bt' : /^bd/.test(k) ? 'bd' : /^a[ghqm]$/.test(k) ? 'ba' : k);
/* The walker works every sum out for itself, from the words on the screen. */
const tcalc = t => { try { return Function('"use strict"; return (' + t.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/²/g, '**2').replace(/\(\+/g, '(') + ');')(); } catch (e) { return NaN; } };
function tsolve(text) {
  if (text.indexOf('□') < 0) return tcalc(text);
  const side = text.split('='), hits = [];
  for (let b = -200; b <= 200; b++) { const f = x => tcalc(x.replace(/□/g, '(' + b + ')')); if (Math.abs(f(side[0]) - f(side[1])) < 1e-9) hits.push(b); }
  return hits.length === 1 ? hits[0] : NaN;
}
const tstate = () => S.page.evaluate(() => ({ q: window.__q, a: window.__answer, job: (document.querySelector('#job') || {}).textContent || '', next: !!document.querySelector('#next'), score: !!document.querySelector('.score') }));
const tsig = s => JSON.stringify([s.q, s.job, s.next, s.score]);
const tchange = (s, ms) => S.page.waitForFunction(old => { const j = document.querySelector('#job');
  return JSON.stringify([window.__q, (j || {}).textContent || '', !!document.querySelector('#next'), !!document.querySelector('.score')]) !== old; }, { timeout: ms || 8000 }, tsig(s)).catch(() => {});
const tgo = async h => { await S.page.evaluate(() => { location.hash = '#/maths/times'; }); await sleep(180); await S.page.evaluate(x => { location.hash = x; }, h); await sleep(280); };
const tbad = () => S.page.evaluate(() => { const s = document.querySelector('#say'); return s && /bad/.test(s.className) ? s.textContent.trim() : ''; });
const thelp = () => S.page.evaluate(() => { const h = document.querySelector('#help'); return { open: !!h && !h.hidden, steps: h ? h.querySelectorAll('li').length : 0, sums: h ? [...h.querySelectorAll('.sum')].map(e => e.textContent.trim()) : [] }; });
const tflat = t => String(t || '').replace(/□/g, '').replace(/\s+/g, ' ').trim();
/* What the screen must say once a typed answer is in. Used in the walk AND against a planted fault. */
async function timesMarked(q, a, given) {
  const v = await txt('.verdict'), out = [], head = given === a ? 'Yes! ' : 'Not this time. ';
  if (v.indexOf(head.trim()) !== 0) out.push(`times ${q.lesson} "${q.text}": the answer ${given} was marked the wrong way ("${v}")`);
  if (tflat(v) !== tflat(head + q.full)) out.push(`times ${q.lesson} "${q.text}": the answer line is "${v}", wanted "${head}${q.full}"`);
  if (String(q.full || '').indexOf(mnum(a)) < 0) out.push(`times ${q.lesson} "${q.text}": the whole sum "${q.full}" does not show ${mnum(a)}`);
  return out;
}
/* Plays one stage of one lesson. mode 'wrong' answers every quiz question wrongly. */
async function timesStage(id, st, mode, look) {
  const before = (await server('/__attempts')).length, seen = {}, name = `times-${id}-${st}`, bad = mode === 'wrong' && st === 'quiz', helpedAt = {}; let asked = 0, warm = 0, ended = false, shown3 = false;
  await tgo(`#/maths/times/${id}/${st}`);
  for (let k = 0; k < 300; k++) {
    if (await S.page.$('.score')) break;
    const s = await tstate(), q = s.q, a = s.a;
    if (st === 'try' && q && q.lesson === id && q.stage === 'quiz') { ended = true; break; }   // "Start the quiz" ends Try it
    if (!must(q && q.topic === 'times' && q.lesson === id && q.stage === st, `${name}: this is not the screen for this lesson (${JSON.stringify(q || {}).slice(0, 90)})`)) return;
    if (q.mode === 'done') { ended = true; break; }
    const fam = tfam(q.kind || ''), key = fam + '|' + q.mode + '|' + s.job, first = !seen[key], tag = `${name}-${fam}-${q.mode}`; seen[key] = 1;
    const pic = async (end, o) => { if (look && first) await stop(tag + (end ? '-' + end : '') + '-' + Object.keys(seen).length, Object.assign({ noScroll: true }, o)); };
    const help = async () => {                                   // open "Stuck? Show me" and check it shows something
      if (!(await S.page.$('#stuck:not([hidden])'))) return;
      if (!(await thelp()).open) await tap('#stuck');
      await sleep(260); const h = await thelp();
      must(h.open && h.steps >= 1, `${name} ${fam} ${q.mode}: "Stuck? Show me" shows no steps`);
      if (q.mode === 'pad') must(h.sums.some(x => /\?/.test(x)), `${name} ${fam}: the help does not leave a sum for her (${h.sums.join(' ; ')})`);
      if (q.mode === 'pad' && h.sums.length) { const last = h.sums[h.sums.length - 1];   // "36 ÷ ? = 6" keeps the answer back even when the answer is also 6
        must(/\?/.test(last) || !last.endsWith('= ' + mnum(a)), `${name} ${fam}: the help gives the answer away`); }
      await pic('help');
    };
    if (q.mode === 'watch') { await tchange(s, 25000); continue; }
    if (q.mode === 'next' && st === 'see') {                      // See it: the whole sum, then on
      await S.page.waitForSelector('#next', { visible: true, timeout: 6000 }); await pic('whole', { wait: 500 });
      must(tflat(await txt('.verdict')) === tflat(q.full), `${name} "${q.text}": the whole sum shown is "${await txt('.verdict')}", wanted "${q.full}"`);
      await tap('#next'); await tchange(s); continue;
    }
    if (q.mode === 'next') { await tap('#next'); await tchange(s); continue; }
    if (q.text && q.mode !== 'warm') must(tsolve(q.text) === (q.mode === 'pad' ? a : tsolve(q.text)) && !Number.isNaN(tsolve(q.text)), `${name} "${q.text}": the app's answer is ${a}, the walker makes it ${tsolve(q.text)}`);
    if (q.mode === 'pick' || q.mode === 'warm') {
      const opts = await S.page.$$eval('#ctl [data-v]', e => e.map(x => x.dataset.v)), other = opts.find(v => v !== String(a));
      if (!must(opts.indexOf(String(a)) >= 0, `${name} ${fam}: no button for the right choice "${a}" (${opts.join(',')})`)) return;
      await pic('');
      if (q.mode === 'pick' && st === 'try' && first) {          // a wrong tap in Try it gets its reason, and she goes again
        await tap(`#ctl [data-v="${other}"]`); await sleep(320);
        must((await tbad()).length > 8, `${name} ${fam} pick: a wrong tap got no reason`); await pic('wrong');
      }
      if (q.mode === 'pick' && first) await help();
      await tap(`#ctl [data-v="${a}"]`);
      if (q.mode === 'warm') { warm++; await sleep(200); await pic('after', { wait: 300 }); }
      await tchange(s, 9000);
    } else if (q.mode === 'tap-all' || q.mode === 'tap-one') {
      const all = q.mode === 'tap-all', attr = all ? 'data-i' : 'data-t', want = (all ? a : [a]).map(String);
      const have = await S.page.$$eval('#line button.tapnum', (e, at) => e.map(x => x.getAttribute(at)), attr);
      if (!must(want.every(w => have.indexOf(w) >= 0), `${name} ${fam}: the sum has no number to tap for ${want.join(',')} (${have.join(',')})`)) return;
      await pic('');
      const wrong = have.find(v => want.indexOf(v) < 0);
      if (first && wrong != null) { await tap(`#line button.tapnum[${attr}="${wrong}"]`); await sleep(320); must((await tbad()).length > 8, `${name} ${fam} tap: a wrong tap got no reason`); await pic('wrong'); }
      if (first) await help();
      for (const w of want) { await tap(`#line button.tapnum[${attr}="${w}"]`); await sleep(90); }
      await tchange(s, 9000);
    } else if (q.mode === 'mid') {                                // the brackets: she types what they make
      await pic('');
      if (first) { await mtype(a + 1); await sleep(320); must((await tbad()).length > 8, `${name} ${fam} brackets: a wrong answer got no reason`); await help(); }
      await mtype(a); await tchange(s, 9000);
    } else if (q.mode === 'pad') {
      must(tsolve(q.text) === a, `${name} "${q.text}": the app's answer is ${a}, the walker makes it ${tsolve(q.text)}`);
      const wrongOne = a === 0 ? 1 : -a;
      await pic('');
      if (st === 'try' && first) {                               // two wrong answers: each gets its reason, then the help opens by itself
        await mtype(wrongOne); await sleep(300); must((await tbad()).length > 8, `${name} ${fam}: a wrong answer got no reason`);
        await mtype(wrongOne); await sleep(300); must((await thelp()).open, `${name} ${fam}: help did not open after two wrong answers`); await help();
      } else if (st === 'try' && !shown3) {                      // three wrong answers: she is shown the answer
        shown3 = true; for (let j = 0; j < 3; j++) { await mtype(wrongOne); await sleep(260); }
        await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
        (await timesMarked(q, a, wrongOne)).forEach(m => must(false, m));
        if (look) await stop(`${tag}-shown-after-3`, { noScroll: true, wait: 600 });
        asked++; await tap('#next'); await tchange(await tstate().then(x => Object.assign(x, { next: true }))); await sleep(120); continue;   // wait as the right-answer path does: the last Try it sum leaves by a fade
      } else if (st === 'quiz' && first) { await help(); helpedAt[q.i] = 1; }
      const given = bad ? wrongOne : a;
      await mtype(given); await S.page.waitForSelector('#next', { visible: true, timeout: 5000 });
      (await timesMarked(q, a, given)).forEach(m => must(false, m));
      if (given !== a) must((await txt('#ctl .sub')).length > 8, `${name} "${q.text}": a wrong answer got no reason`);
      must((await S.page.$$('#ctl .work li')).length >= 1, `${name}: no working is shown after the answer`);
      if (look && first) await stop(`${tag}-fb-${mode}-${Object.keys(seen).length}`, { noScroll: true, wait: 600 });
      asked++; await tap('#next'); await tchange(await tstate().then(x => Object.assign(x, { next: true })));
    } else { must(false, `${name}: the walker does not know the step "${q.mode}"`); return; }
    await sleep(120);
  }
  if (st !== 'quiz') {
    must(ended, `${name}: the stage never reached its end screen`);
    if (st === 'try') { must(/\/quiz$/.test(await hash()), `${name}: "Start the quiz" did not open the quiz`); return; }
    await stop(`${name}-end`, { noScroll: true, wait: 500 });
    must(await S.page.$(`#app a[href$="/${id}/try"]`), `${name}: the end screen has no button to Try it`);
    return;
  }
  await S.page.waitForSelector('.score', { visible: true, timeout: 5000 });
  await S.page.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  const n = TIMES_N[id], want = bad ? 0 : n;
  must(asked === n, `${name}: ${asked} questions were asked, wanted ${n}`); must(warm === 2, `${name}: ${warm} warm up taps, wanted 2`);
  must((await txt('.score')) === `${want} out of ${n}`, `${name}: score line says "${await txt('.score')}", wanted ${want} out of ${n}`);
  must((await txt('#save')) === 'Score saved.', `${name}: note says "${await txt('#save')}"`);
  must(await S.page.$('.result a[href="#/maths/times"]'), `${name}: the score screen has no way back to the lessons`);
  await stop(`${name}-result-${mode}`, { long: true, wait: 700 });
  const list = await server('/__attempts'), at = list[list.length - 1];
  must(list.length === before + 1 && at && at.topic === 'times' && at.lesson === id && at.score === want && at.total === n && at.detail.length === n
    && at.detail.every(d => d.topic === 'times' || (id === 'tmix' && d.topic === 'minus')), `${name}: the sheet did not get the attempt (${JSON.stringify(at || {}).slice(0, 140)})`);
  if (at && at.detail.length === n) must(at.detail.every((d, i) => d.helped === !!helpedAt[i]), `${name}: "helped" was not recorded for the right questions`);
  if (at && bad) {
    must(at.detail.every(d => d.right === false && d.slip), `${name}: wrong answers have no slip tag`);
    must((await S.page.$$('.review li')).length === n, `${name}: the "look at these again" list does not have ${n} sums`);
  }
}
async function times(first) {
  const p = S.page;
  await section('times-list', async () => {
    await p.evaluate(() => { location.hash = '#/s/maths'; }); await stop('times-maths', { wait: 900 });
    await tap('a.card[href="#/maths/times"]'); await stop('times-lessons', { wait: 1100 });
    must((await p.$$eval('a.card', e => e.length)) === 6, 'Times and divide does not show six lessons');
    await tap('a.cheatlink'); await stop('times-cheats', { wait: 700, long: true });
    await p.screenshot({ path: path.join(S.dir, 'times-cheats-whole.png'), fullPage: true });
    const body = await p.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '));
    TIMES_SAY.forEach(c => must(body.indexOf(c) >= 0, `the times cheats page does not say "${c}"`));
    must(await p.$('#app a[href="#/maths/times"]'), 'the times cheats page has no way back to the lessons');
  });
  const all = ['t1', 't2', 't3', 't4', 't5'];
  for (const id of all) for (const st of ['see', 'try', 'quiz']) await section(`times-${id}-${st}`, () => timesStage(id, st, 'right', true));
  await section('times-tmix-quiz', () => timesStage('tmix', 'quiz', 'right', true));
  await section('times-stars', async () => {
    for (const id of all.concat('tmix')) must((await p.evaluate(k => Store.stars(k), 'maths.times.' + id)) === 3, `Times ${id}: a clean quiz did not earn 3 stars`);
    await timesStage('t4', 'quiz', 'wrong', true); await timesStage('tmix', 'quiz', 'wrong', first);
    for (const id of ['t4', 'tmix']) must((await p.evaluate(k => Store.stars(k), 'maths.times.' + id)) === 3, `Times ${id}: stars were taken away by a worse quiz`);
    await p.evaluate(() => { location.hash = '#/maths/times'; }); await stop('times-lessons-after', { wait: 1100 });
  });
}

/* ---------- RE: cards, activities, quiz. The lesson list is read from the content, so a new lesson is walked without a new line here. ---------- */
const SUBS = { re: { id: 're', C: require('../../js/re.js'), name: 'RE', pre: 're-', bad: /RE, religion|undefined|\[object/ },
  science: { id: 'science', C: require('../../js/sci.js'), name: 'Science', pre: 'sci-', bad: /Science, science|undefined|\[object/ },
  french: { id: 'french', C: require('../../js/fr.js'), name: 'French', pre: 'fr-', bad: /French, French|undefined|\[object/ },
  he: { id: 'he', C: require('../../js/he.js'), name: 'HE', pre: 'he-', bad: /HE, HE|undefined|\[object/ },
  irish: { id: 'irish', C: require('../../js/ga.js'), name: 'Irish', pre: 'ga-', bad: /Irish, Irish|undefined|\[object/ },
  spanish: { id: 'spanish', C: require('../../js/es.js'), name: 'Spanish', pre: 'es-', bad: /Spanish, Spanish|undefined|\[object/ },
  geography: { id: 'geography', C: require('../../js/geo.js'), name: 'Geography', pre: 'geo-', bad: /Geography, Geography|undefined|\[object/ },
  history: { id: 'history', C: require('../../js/hist.js'), name: 'History', pre: 'hist-', bad: /History, History|undefined|\[object/ },
  english: { id: 'english', C: require('../../js/en.js'), name: 'English', pre: 'en-', bad: /English, English|undefined|\[object|⟦|⟧/ } };
let SB = SUBS.re, REC = SB.C;           // the subject being walked: RE and Science share one player
const useSub = id => { SB = SUBS[id]; REC = SB.C; };
const rstate = () => S.page.evaluate(() => ({ q: window.__q, a: window.__answer }));
const rgo = async h => { await S.page.evaluate(x => { location.hash = x.split('/').slice(0, 3).join('/'); }, h); await sleep(180); await S.page.evaluate(x => { location.hash = x; }, h); await sleep(280); };
const rsay = () => S.page.evaluate(() => { const s = document.querySelector('#say'); return s ? s.textContent.trim() : ''; });
const rgood = () => S.page.evaluate(() => { const v = document.querySelector('.verdict'); return v ? (v.classList.contains('good') ? 'good' : 'bad') : ''; });
const rhelp = () => S.page.evaluate(() => { const h = document.querySelector('#help'); return h && !h.hidden ? h.querySelectorAll('li').length : 0; });
const rsub = s => `${s === 1 ? 'is' : 'are'}`;
/* French: a hyphenated number (dix-sept) must sit on one line wherever it shows */
const nwCheck = async name => { if (SB.id !== 'french') return; const split = await S.page.evaluate(() => [...document.querySelectorAll('.nw')].filter(e => e.offsetParent && e.getClientRects().length > 1).map(e => e.textContent));
  must(!split.length, `${name}: a number is split at its hyphen: ${split.join(', ')}`); };

async function reSee(T, L, look) {
  const p = S.page, name = `${SB.pre}${L.id}-see`, n = L.cards.length;
  await rgo(`#/${SB.id}/${T.id}/${L.id}/see`); await p.waitForSelector('#card', { visible: true, timeout: 8000 });
  for (let i = 0; i < n; i++) {
    const c = L.cards[i];
    must((await txt('#count span')) === `Card ${i + 1} of ${n}`, `${name}: the count says "${await txt('#count span')}"`);
    must((await txt('#job')) === REC.SAY.front, `${name}: the front job line is "${await txt('#job')}"`);
    must((await txt('.cfront .rq')) === c.q, `${name}: card ${i + 1} does not ask "${c.q}"`);
    must(!(await p.$eval('#next', e => !e.hidden)), `${name}: Next shows before the card is turned`);
    if (i === 0) { await tap('#stuck'); must((await rhelp()) === 2, `${name}: Stuck does not show its two steps`); if (look) await stop(`${name}-help`, { noScroll: true }); }
    if (look && i < 2) await stop(`${name}-front-${i + 1}`, { noScroll: true });
    await tap('#card'); await sleep(look && i < 2 ? 620 : 60);
    must((await txt('#job')) === REC.SAY.back, `${name}: the back job line is "${await txt('#job')}"`);
    must((await txt('.cback .ra')) === c.a.replace(/[⟦⟧]/g, ''), `${name}: card ${i + 1} does not answer "${c.a}"`);
    must(await p.$eval('#next', e => !e.hidden), `${name}: Next does not show after the card is turned`);
    await stop(`${name}-back-${i + 1}`, { noScroll: true, wait: look && i < 2 ? 260 : 30, shot: look && i < 2 }); await nwCheck(`${name} card ${i + 1}`);
    if (i === 0) { await tap('#card'); await sleep(80); must((await txt('#job')) === REC.SAY.front && await p.$eval('#next', e => !e.hidden), `${name}: the card does not turn back, or Next went away`); await tap('#card'); await sleep(80); }
    await tap('#next'); await sleep(40);
  }
  await p.waitForSelector(`#app a[href$="/${L.id}/try"]`, { visible: true, timeout: 5000 });
  must((await txt('#job')) === REC.SAY.seeEnd, `${name}: the end line is "${await txt('#job')}"`);
  must(await p.evaluate(k => Store.isDone(k), `${SB.id}.${T.id}.${L.id}.see`), `${name}: See it was not ticked off`);
  await stop(`${name}-end`, { noScroll: true, wait: 500, shot: look });
  await tap('#again'); await sleep(120); must((await txt('#count span')) === `Card 1 of ${n}`, `${name}: "Do this again" did not start again`);
}

/* how she is asked to play one activity: 'right' = all right first time; 'wrong' = a wrong go first, then put right */
async function reAct(name, k, q, mode, look) {
  const p = S.page, shot = o => stop(`${name}-${k + 1}-${q.kind}${o}`, { noScroll: true, shot: look });
  const good = async () => { await p.waitForSelector('.verdict', { visible: true, timeout: 5000 }); return (await rgood()) === 'good'; };
  must(!!(await txt('#job')), `${name}: activity ${k + 1} has no job line`);
  if (q.kind === 'order') {
    const n = await p.$$eval('.tile', e => e.length);
    must(await p.$eval('#check', e => e.disabled), `${name}: Check is open before anything is placed`);
    await shot('');
    if (mode === 'wrong') {
      for (let go = 0; go < 2; go++) {
        for (let i = n - 1; i >= 0; i--) if (!(await p.$eval(`.tile[data-k="${i}"]`, e => e.disabled))) await tap(`.tile[data-k="${i}"]`);
        if (go === 0) { await tap(`.tile[data-k="0"]`); must(await p.$eval('#check', e => e.disabled), `${name}: a tile's number cannot be taken away again`); await tap(`.tile[data-k="0"]`); }
        await tap('#check'); await sleep(120);
        const r = n % 2;   // back to front, only the middle one of an odd number is in its own place
        must(!(await p.$('.verdict')), `${name}: a wrong order was marked the wrong way (it said Yes)`);
        must((await rsay()) === (r ? `${r} of ${n} ${rsub(r)} right. Tap the others again.` : 'None are right yet. Tap them in order again.'), `${name}: after a wrong order it says "${await rsay()}"`);
        must((await p.$$eval('.tile.yes', e => e.length)) === r, `${name}: the right tiles were not kept`);
        if (go === 0) await shot('-wrong');
      }
      must((await rhelp()) === 3, `${name}: the help did not open after two wrong goes`); await shot('-help');
    } else { await tap('#stuck'); must((await rhelp()) === 3, `${name}: Stuck does not show three steps`); if (look) await shot('-stuck'); }
    for (let i = 0; i < n; i++) if (!(await p.$eval(`.tile[data-k="${i}"]`, e => e.disabled))) await tap(`.tile[data-k="${i}"]`);
    await tap('#check'); must(await good(), `${name}: the right order was marked the wrong way`);
    must((await p.$$eval('.tile', e => e.map(x => x.dataset.k).join(''))) === [...Array(n).keys()].join(''), `${name}: the finished order is not shown in order`);
  } else if (q.kind === 'match') {
    const n = await p.$$eval('.ml', e => e.length);
    await shot('');
    if (mode === 'wrong') {
      for (let i = 0; i < n; i++) { await tap(`.mr[data-k="${(i + 1) % n}"]`); await tap(`.ml[data-k="${i}"]`); }     // every pair one out; picked from the right-hand side first
      await shot('-joined'); await tap('#check'); await sleep(120);
      must(!(await p.$('.verdict')), `${name}: wrong pairs were marked the wrong way (it said Yes)`);
      must((await rsay()) === 'None are right yet. Join them again.', `${name}: after wrong pairs it says "${await rsay()}"`);
      await tap(`.ml[data-k="0"]`); await tap(`.mr[data-k="0"]`); for (let i = 1; i < n; i++) { await tap(`.ml[data-k="${i}"]`); await tap(`.mr[data-k="${i === n - 1 ? 1 : i + 1}"]`); }
      await tap('#check'); await sleep(120);
      must((await rsay()) === `1 of ${n} is right. Join the others again.`, `${name}: with one pair right it says "${await rsay()}"`);
      must(await p.$eval(`.ml[data-k="0"]`, e => e.disabled && e.classList.contains('yes')), `${name}: the right pair was not kept`);
      must((await rhelp()) === 3, `${name}: the help did not open after two wrong goes`); await shot('-help');
      for (let i = 1; i < n; i++) { await tap(`.ml[data-k="${i}"]`); await tap(`.mr[data-k="${i}"]`); }
    } else {
      await tap(`.ml[data-k="0"]`); await tap(`.mr[data-k="0"]`); must(await p.$eval('#check', e => e.disabled), `${name}: Check is open before every pair is joined`);
      await tap(`.mr[data-k="0"]`); must(!(await p.$('.ml.on')), `${name}: a pair cannot be broken again`);
      for (let i = 0; i < n; i++) { await tap(`.ml[data-k="${i}"]`); await tap(`.mr[data-k="${i}"]`); }
      if (look) await shot('-joined');
    }
    await tap('#check'); must(await good(), `${name}: the right pairs were marked the wrong way`);
  } else if (q.kind === 'spell') {
    /* Irish and Spanish Spell it: typed for real, one accent (or ñ) put in with its button, Enter used once, Go back one, Stuck shows the start, a wrong one comes back crossed out */
    const n = q.items, wrongAt = mode === 'wrong' ? 0 : -1, bad = a => (REC.WRITE ? 'zzz' : a + 'x');   /* History forgives one slipped letter in a long word, so its wrong answer is plainly wrong */
    const typeIn = async (v, fadaBtn) => { await p.$eval('#spellin', e => { e.value = ''; e.dispatchEvent(new Event('input')); }); await p.focus('#spellin');
      const f = fadaBtn ? [...v].findIndex(ch => /[áéíóúñ]/.test(ch)) : -1;
      if (f < 0) await p.keyboard.type(v); else { await p.keyboard.type(v.slice(0, f)); await tap(`.fada[data-f="${v[f]}"]`); await p.keyboard.type(v.slice(f + 1)); }
      must((await p.$eval('#spellin', e => e.value)) === v, `${name}: the box shows "${await p.$eval('#spellin', e => e.value)}", not "${v}"`); };
    let usedFada = false;
    for (let i = 0; i < n; i++) {
      must((await txt('.rn')) === `${i + 1} of ${n}`, `${name}: the item count says "${await txt('.rn')}"`);
      const box = await p.$eval('#spellin', e => ({ size: parseFloat(getComputedStyle(e).fontSize), ac: e.getAttribute('autocapitalize'), sc: e.getAttribute('spellcheck') }));
      must(box.size >= 16 && box.ac === 'off' && box.sc === 'false', `${name}: the box would zoom or correct her spelling (${JSON.stringify(box)})`);
      const keys = await p.$$eval('.fada', e => e.map(x => x.dataset.f).join('')); must(keys === (REC.KEYS || ['á', 'é', 'í', 'ó', 'ú']).join(''), `${name}: the accent buttons are "${keys}"`);
      if (REC.WRITE) must(!(await p.$('#fadas')) && (await txt('#ok')) === (i + 1 < n ? 'Next' : 'Check my answers'), `${name}: a History typed answer shows accent buttons or says "${await txt('#ok')}"`);
      if (i === 0) { must(!(await p.$eval('#undo', e => !e.hidden)), `${name}: "Go back one" shows on the first one`); must(await p.$eval('#ok', e => e.disabled), `${name}: Next is open with nothing typed`); await shot(''); }
      if (i === 1 && mode !== 'wrong') { const st0 = await rstate(); await tap('#stuck'); must((await rhelp()) === 3, `${name}: Stuck does not show three steps`);
        const want0 = REC.hint(st0.a).split('_')[0]; must((await p.$eval('#spellin', e => e.value)) === want0, `${name}: Stuck did not put "${want0}" in the box`); await shot('-stuck'); }
      if (i === 1) { await tap('#undo'); await sleep(60); must((await txt('.rn')) === `1 of ${n}`, `${name}: "Go back one" did not go back`); const s0 = await rstate(); await typeIn(wrongAt === 0 ? bad(s0.a) : s0.a); await tap('#ok'); await sleep(40); }
      const now = await rstate(), fada = !usedFada && i !== wrongAt && /[áéíóúñ]/.test(now.a);
      await typeIn(i === wrongAt ? bad(now.a) : now.a, fada); if (fada) usedFada = true;
      if (i === n - 1) await p.keyboard.press('Enter'); else await tap('#ok'); await sleep(30);
    }
    if (mode === 'wrong') {
      await p.waitForSelector('.verdict', { visible: true, timeout: 5000 });
      must((await rgood()) === 'bad', `${name}: a wrong spelling was marked the wrong way (it said Yes)`);
      must((await txt('.verdict')) === (n === 1 ? 'None are right yet.' : `${n - 1} of ${n} ${n === 2 ? 'is' : 'are'} right.`), `${name}: the tally says "${await txt('.verdict')}"`);
      await shot('-tally'); await tap('#next'); await sleep(80);
      const st = await rstate();
      must((await txt('.rn')) === '1 of 1' && (await txt('.reitem s')) === bad(st.a), `${name}: the wrong one did not come back with what she typed crossed out`);
      await shot('-again'); await typeIn(st.a); await tap('#ok');
    }
    must(await good(), `${name}: the right spellings were marked the wrong way`);
  } else if (q.kind === 'tap') {
    const n = q.items, wrongAt = mode === 'wrong' ? 0 : -1;
    /* a real tap at the middle of the place: it must land on that place, and a dot must be big enough for a finger */
    const hit = async k => { const o = await p.evaluate(k => { const M = GEO.MAPS[window.__q.map], g = M.regs[k], svg = document.querySelector('#tapmap'), m = svg.getScreenCTM(), pt = svg.createSVGPoint();
        pt.x = (g.dot || g.c)[0]; pt.y = (g.dot || g.c)[1]; const s = pt.matrixTransform(m), el = document.elementFromPoint(s.x, s.y), r = el && el.closest('[data-b]');
        return { x: s.x, y: s.y, ok: !!r && +r.dataset.b === k, name: g.n, size: g.dot ? 2 * +svg.querySelector('[data-b="' + k + '"] .hit').getAttribute('r') * m.a : 99, inView: s.y > 0 && s.y < innerHeight && s.x > 0 && s.x < innerWidth, regs: M.regs.length }; }, k);
      must(o.ok && o.inView, `${name}: a tap on the middle of ${o.name} does not land on it`); must(o.size >= 30, `${name}: the dot for ${o.name} is only ${Math.round(o.size)} px across`);
      await p.mouse.click(o.x, o.y); return o; };
    const regsN = await p.evaluate(() => GEO.MAPS[window.__q.map].regs.length);
    for (let i = 0; i < n; i++) {
      must((await txt('.rn')) === `${i + 1} of ${n}`, `${name}: the item count says "${await txt('.rn')}"`);
      must(/^\d+ of \d+ Tap \S/.test((await txt('.tapask')).replace(/\s+/g, ' ')), `${name}: the line says "${await txt('.tapask')}"`);
      if (i === 0) { must(!(await p.$eval('#undo', e => !e.hidden)), `${name}: "Go back one" shows on the first one`); await shot(''); }
      if (i === 1 && mode !== 'wrong') { await tap('#stuck'); must((await rhelp()) === 3, `${name}: Stuck does not show three steps`); await shot('-stuck'); }
      if (i === 1) { await tap('#undo'); await sleep(60); must((await txt('.rn')) === `1 of ${n}`, `${name}: "Go back one" did not go back`); const s0 = await rstate(); await hit(wrongAt === 0 ? (s0.a + 1) % regsN : s0.a); await sleep(40); }
      const now = await rstate(); await hit(i === wrongAt ? (now.a + 1) % regsN : now.a); await sleep(30);
    }
    if (mode === 'wrong') {
      await p.waitForSelector('.verdict', { visible: true, timeout: 5000 });
      must((await rgood()) === 'bad', `${name}: a wrong place was marked the wrong way (it said Yes)`);
      must((await txt('.verdict')) === `${n - 1} of ${n} are right.`, `${name}: the tally says "${await txt('.verdict')}"`);
      must((await p.$$eval('.tapmap .tlab', e => e.length)) === n - 1, `${name}: the right places are not named on the map`);
      await shot('-tally'); await tap('#next'); await sleep(80);
      must((await txt('.rn')) === '1 of 1', `${name}: the wrong one did not come back`);
      await shot('-again'); const st = await rstate(); await hit(st.a);
    }
    must(await good(), `${name}: the right places were marked the wrong way`);
    must((await p.$$eval('.tapmap .tlab', e => e.length)) === n, `${name}: the finished map does not name every place`);
    must(await p.evaluate(() => { const b = [...document.querySelectorAll('.tapmap .tlab')].map(e => e.getBoundingClientRect()), v = document.querySelector('.tapmap').getBoundingClientRect();
      return b.every((r, i) => r.left >= v.left - 1 && r.right <= v.right + 1 && b.every((s, j) => j <= i || r.right < s.left || s.right < r.left || r.bottom < s.top || s.bottom < r.top)); }), `${name}: names on the finished map overlap or run off it`);
  } else {
    const n = q.items; let wrongAt = mode === 'wrong' ? 0 : -1;
    for (let i = 0; i < n; i++) {
      const st = await rstate(), bins = await p.$$eval('.bin', e => e.length);
      must((await txt('.rn')) === `${i + 1} of ${n}`, `${name}: the item count says "${await txt('.rn')}"`);
      if (i === 0) { must(!(await p.$eval('#undo', e => !e.hidden)), `${name}: "Go back one" shows on the first one`); await shot(''); }
      if (i === 1 && mode !== 'wrong') { await tap('#stuck'); must((await rhelp()) === 3, `${name}: Stuck does not show three steps`); await shot('-stuck'); }
      if (i === 1) { await tap('#undo'); await sleep(60); must((await txt('.rn')) === `1 of ${n}`, `${name}: "Go back one" did not go back`); const s0 = await rstate(); await tap(`.bin[data-b="${wrongAt === 0 ? (s0.a + 1) % bins : s0.a}"]`); await sleep(40); }
      const now = await rstate(); await tap(`.bin[data-b="${i === wrongAt ? (now.a + 1) % bins : now.a}"]`); await sleep(30);
    }
    if (mode === 'wrong') {
      await p.waitForSelector('.verdict', { visible: true, timeout: 5000 });
      must((await rgood()) === 'bad', `${name}: a wrong box was marked the wrong way (it said Yes)`);
      must((await txt('.verdict')) === (n === 1 ? 'None are right yet.' : `${n - 1} of ${n} ${n === 2 ? 'is' : 'are'} right.`), `${name}: the tally says "${await txt('.verdict')}"`);
      must((await txt('#next')) === (n === 1 ? 'Try it again' : 'Try the other one again'), `${name}: the button says "${await txt('#next')}"`);
      await shot('-tally'); await tap('#next'); await sleep(80);
      must((await txt('.rn')) === '1 of 1' && (await p.$$eval('.bin.no[disabled]', e => e.length)) === 1, `${name}: the wrong one did not come back with her box crossed out`);
      await shot('-again'); const st = await rstate(); await tap(`.bin[data-b="${st.a}"]`);
    }
    must(await good(), `${name}: the right boxes were marked the wrong way`);
  }
  must(/^Yes! /.test(await txt('.verdict')), `${name}: the verdict says "${await txt('.verdict')}"`);
  await shot('-done');
}
async function reTry(T, L, mode, look) {
  const p = S.page, name = `${SB.pre}${L.id}-try`, m = L.tries.length;
  await rgo(`#/${SB.id}/${T.id}/${L.id}/try`); await p.waitForFunction(() => window.__q && window.__q.stage === 'try', { timeout: 8000 });
  for (let k = 0; k < m; k++) {
    const { q } = await rstate();
    must(q.i === k && q.n === m && (await txt('#count span')) === `Activity ${k + 1} of ${m}`, `${name}: the count says "${await txt('#count span')}"`);
    await reAct(name, k, q, mode, look);
    must((await txt('#next')) === (k + 1 < m ? 'Next one' : 'Start the quiz'), `${name}: the button says "${await txt('#next')}"`);
    await tap('#next'); await sleep(120);
  }
  must(/\/quiz$/.test(await hash()), `${name}: "Start the quiz" did not open the quiz`);
  must(await p.evaluate(k => Store.isDone(k), `${SB.id}.${T.id}.${L.id}.try`), `${name}: Try it was not ticked off`);
}
async function reQuiz(T, L, mode, look) {
  const p = S.page, name = `${SB.pre}${L.id}-quiz`, n = REC.quizN(L), before = (await server('/__attempts')).length; let score = 0;
  await rgo(`#/${SB.id}/${T.id}/${L.id}/quiz`); await p.waitForSelector('#opts .opt', { visible: true, timeout: 8000 });
  for (let i = 0; i < n; i++) {
    const { q, a } = await rstate(), opts = await p.$$eval('#opts .opt', e => e.map(x => x.textContent.trim()));
    must(q.i === i && (await txt('#count span')) === `Question ${i + 1} of ${n}`, `${name}: the count says "${await txt('#count span')}"`);
    must(opts.length >= 3 && opts.length <= 4 && new Set(opts).size === opts.length, `${name}: question ${i + 1} has ${opts.length} answers, or two the same`);
    if (i < 2 || opts.some(o => o.length > 34) || SB.id === 'french') await stop(`${name}-q${i + 1}`, { noScroll: true, shot: look && i < 2 });
    await nwCheck(`${name} question ${i + 1}`);
    let pick = a;
    if ((mode === 'helped' && i === 0) || mode === 'helpall') {
      await tap('#stuck'); await sleep(60);
      const gone = await p.$$eval('#opts .opt.no[disabled]', e => e.map(x => +x.dataset.v));
      must(gone.length === 1 && gone[0] !== a && (await rhelp()) === 2, `${name}: Stuck did not cross out one wrong answer and show two steps`);
      if (mode === 'helpall') { const kind = /^read:/.test(q.f || '') ? q.f : SB.id === 'he' ? 'he:' + (await p.$$eval('#help li', e => (e[1] || {}).textContent || '')) : 'card'; if (!S.helpSeen.has(kind)) { S.helpSeen.add(kind); await stop(`${name}-stuck-${kind.replace(':', '-')}`, { noScroll: true, shot: look }); } else await stop(`${name}-stuck-q${i + 1}`, { noScroll: true, shot: false }); }
      else await stop(`${name}-stuck`, { noScroll: true, shot: look });
    }
    if (mode === 'wrong' && i % 2 === 0) pick = (a + 1) % opts.length;
    await tap(`#opts .opt[data-v="${pick}"]`); await p.waitForSelector('.verdict', { visible: true, timeout: 5000 });
    const right = pick === a; if (right) score++;
    must((await rgood()) === (right ? 'good' : 'bad'), `${name}: question ${i + 1} was marked the wrong way`);
    must((await txt('#opts .opt.yes')) === opts[a], `${name}: question ${i + 1} does not show the right answer in green`);
    if (!right) must((await txt('#opts .opt.no')) === opts[pick], `${name}: question ${i + 1} does not cross out her answer`);
    must((await p.$$eval('#opts .opt', e => e.filter(x => !x.hidden).length)) === (right ? 1 : 2), `${name}: answers that were not picked are still showing`);
    if (i < 2 || !right) await stop(`${name}-q${i + 1}-${right ? 'right' : 'wrong'}`, { noScroll: true, shot: look && i < 3 });
    must((await txt('#next')) === (i + 1 < n ? 'Next question' : 'See my score'), `${name}: the button says "${await txt('#next')}"`);
    await tap('#next'); await sleep(40);
  }
  await p.waitForSelector('.score', { visible: true, timeout: 5000 });
  await p.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  must((await txt('.score')) === `${score} out of ${n}`, `${name}: score line says "${await txt('.score')}", wanted ${score} out of ${n}`);
  must((await txt('#save')) === 'Score saved.', `${name}: note says "${await txt('#save')}"`);
  must(await p.$(`.result a[href="#/${SB.id}/${T.id}"]`), `${name}: the score screen has no way back to the lessons`);
  await stop(`${name}-result-${mode}`, { long: true, wait: 700, shot: look });
  const list = await server('/__attempts'), at = list[list.length - 1];
  must(list.length === before + 1 && at && at.subject === SB.id && at.topic === T.id && at.lesson === L.id && at.lessonTitle === L.title && at.score === score && at.total === n && at.detail.length === n
    && at.detail.every(d => d.kind === SB.id && d.prompt && d.given && d.correct && (d.right ? d.given === d.correct && !d.slip : d.given !== d.correct && d.slip === SB.id)),
    `${name}: the sheet did not get the attempt (${JSON.stringify(at || {}).slice(0, 160)})`);
  if (at && mode === 'helped') must(at.detail[0].helped === true && at.detail.slice(1).every(d => d.helped === false), `${name}: "helped" was not recorded`);
  if (at && mode === 'helpall') must(at.detail.every(d => d.helped === true), `${name}: "helped" was not recorded on every question`);
  if (mode === 'wrong') must((await p.$$('.review li')).length === n - score, `${name}: the "look at these again" list does not have ${n - score} questions`);
  return score;
}
async function re(first) {
  const p = S.page;
  await section(SB.pre + 'list', async () => {
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(500); await tap(`.subject[href="#/s/${SB.id}"]`); await stop(SB.pre + 'topics', { wait: 900 });
    must((await p.$$eval('a.card', e => e.map(x => x.getAttribute('href')).join(','))) === REC.TOPICS.map(T => `#/${SB.id}/` + T.id).join(','), `the ${SB.name} page does not list its ${REC.TOPICS.length} topics`);
    for (const T of REC.TOPICS) {
      await p.evaluate(h => { location.hash = h; }, `#/${SB.id}/` + T.id); await stop(SB.pre + 'lessons-' + T.id, { wait: 1100 });
      must((await p.$$eval('a.card', e => e.length)) === T.lessons.length, `${SB.name} ${T.title} does not show ${T.lessons.length} lessons`);
      must(await p.$(`#app a.back[href="#/s/${SB.id}"]`), `${SB.name} ${T.title} has no way back to ${SB.name}`);
    }
  });
  let k = 0;
  for (const T of REC.TOPICS) for (const L of T.lessons) {
    const look = true, mode = L.mix ? 'right' : ['right', 'wrong'][k % 2], qmode = ['right', 'helped'][k % 2]; k++;
    if (!L.mix && L.stages.indexOf('see') >= 0) {
      await section(`${SB.pre}${L.id}-see`, () => reSee(T, L, look));
      await section(`${SB.pre}${L.id}-try`, () => reTry(T, L, mode, look));
      if (mode === 'wrong' && (first || ((SB.id === 'french' || SB.id === 'he' || SB.id === 'geography' || SB.id === 'history' || SB.id === 'irish' || SB.id === 'spanish' || SB.id === 'english') && S.tag === '375x667'))) await section(`${SB.pre}${L.id}-try-right`, () => reTry(T, L, 'right', S.tag === '375x667'));   // French: Stuck opened on every activity on the small phone
    }
    await section(`${SB.pre}${L.id}-quiz`, async () => {
      must((await reQuiz(T, L, qmode, look)) === REC.quizN(L), `${SB.name} ${L.id}: a clean quiz did not score full marks`);
      must((await p.evaluate(x => Store.stars(x), `${SB.id}.${T.id}.${L.id}`)) === 3, `${SB.name} ${L.id}: a clean quiz did not earn 3 stars`);
    });
  }
  if (SB.id === 'french') await section('fr-read-help', async () => {   // Stuck opened on every kind of reading question: the Messages test takes the six kinds in turn
    S.helpSeen = new Set(); const T = REC.TOPICS.find(x => x.id === 'exam'), L = T.lessons.find(x => x.id === 'x3');
    await reQuiz(T, L, 'helpall', true);
    const kinds = ['date', 'name', 'birthday', 'age', 'bag', 'pets'].filter(k => !S.helpSeen.has('read:' + k));
    must(!kinds.length, `the Messages test did not show every kind of reading question with its help (missing: ${kinds.join(', ')})`);
  });
  if (SB.id === 'he' && S.tag === '375x667') await section('he-quiz-help', async () => {   // HE: Stuck opened on every kind of question on the small phone
    S.helpSeen = new Set(); const want = [REC.HELP.quiz[1]].concat(Object.values(REC.DATA.qhelp)).map(x => 'he:' + x);
    for (const T of REC.TOPICS) for (const L of T.lessons.filter(x => x.mix || x.quizOnly).concat(T.lessons.filter(x => !x.mix && !x.quizOnly))) {   // the mixed quizzes first, then each lesson quiz until every kind has been seen
      if (want.every(k => S.helpSeen.has(k))) break; await reQuiz(T, L, 'helpall', true); }
    const miss = want.filter(k => !S.helpSeen.has(k));
    must(!miss.length, `HE: Stuck was not seen on every kind of question (missing: ${miss.join(' | ')})`);
  });
  await section(SB.pre + 'stars', async () => {
    const T = REC.TOPICS[0], L = T.lessons[1], M = T.lessons[T.lessons.length - 1];
    await reQuiz(T, L, 'wrong', true); await reQuiz(T, M, 'wrong', first);
    for (const x of [L, M]) must((await p.evaluate(key => Store.stars(key), `${SB.id}.${T.id}.${x.id}`)) === 3, `${SB.name} ${x.id}: stars were taken away by a worse quiz`);
    await p.evaluate(h => { location.hash = h; }, `#/${SB.id}/` + T.id); await stop(SB.pre + 'lessons-after', { wait: 1100 });
    await p.evaluate(h => { location.hash = h; }, '#/s/' + SB.id); await stop(SB.pre + 'topics-after', { wait: 900 });
  });
}

async function keys(browser, w, h) {
  await section('key-screen', async () => {
    const p = await open(browser, w, h, appUrl()); await p.waitForSelector('.keycard', { visible: true, timeout: 8000 }); await stop('key', {});
    await p.type('#k', 'not-the-key'); await tap('#go'); await p.waitForFunction(() => document.querySelector('#err').textContent, { timeout: 8000 }); await stop('key-wrong', {});
    must(/did not work/.test(await txt('#err')), 'key screen: a wrong key gave no message');
    await p.click('#k', { clickCount: 3 }); await p.type('#k', 'TEST anya'); await tap('#go'); await p.waitForSelector('.subjects', { visible: true, timeout: 8000 });
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.subjects', { visible: true, timeout: 8000 }); must(!(await p.$('.keycard')), 'the key was asked for a second time');
    await p.close();
  });
  await section('key-link', async () => {
    const p = await open(browser, w, h, appUrl('#k=test-anya')); await p.waitForSelector('.subjects', { visible: true, timeout: 8000 });
    must((await hash()) === '' && !/test-anya/.test(p.url()), 'the key stayed in the address bar'); await p.close();
  });
}
async function dad(browser, w, h, name) {
  await section('dad-' + name, async () => {
    const p = await open(browser, w, h, appUrl('#k=test-dad')); await p.waitForFunction(() => /\/admin\//.test(location.pathname), { timeout: 8000 });
    await sleep(1500); await stop('admin-' + name, { root: 'body', long: true });
    const body = await p.evaluate(() => document.body.textContent);
    ['Took one angle away, then added the other', 'Chose to take one angle from the other', 'Add or take away?',
      'Minus numbers: Signs that touch', 'Minus numbers: Mixed quiz', 'Angles: Mixed quiz', 'Right number, wrong sign'].forEach(t => must(body.indexOf(t) >= 0, `Dad's page does not say "${t}"`));
    await p.evaluate(() => { const b = [...document.querySelectorAll('.row-btn')].find(x => /Minus numbers: Same or different/.test(x.textContent) && /0 \/ 6/.test(x.textContent)); if (b) b.click(); }); await sleep(300);
    const shown = await p.evaluate(() => { const d = document.querySelector('.quiz div:not([hidden]) .qs'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    must(/−\d/.test(shown) && /Right number, wrong sign/.test(shown) && !/the angles/.test(shown), `Dad's page: the wrong minus quiz does not show its sums and slips (${shown.slice(0, 160)})`);
    await stop('admin-minus-open-' + name, { root: 'body', long: true });
    notes.push(`[${S.tag}] admin text starts: ` + (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 260))));
    await p.close();
  });
}

async function dadRE(browser, w, h, name) {
  await section('dad-' + SB.pre + name, async () => {
    const T = REC.TOPICS[0], L = T.lessons[1], M = T.lessons[T.lessons.length - 1], n = REC.quizN(L), got = n - Math.ceil(n / 2);
    const p = await open(browser, w, h, appUrl('#k=test-dad')); await p.waitForFunction(() => /\/admin\//.test(location.pathname), { timeout: 8000 });
    await sleep(1500); const body = await p.evaluate(() => document.body.textContent);
    [`${SB.name}, ${T.title}: ${T.lessons[0].title}`, `${SB.name}, ${T.title}: ${L.title}`, `${SB.name}, ${T.title}: ${M.title}`, ...REC.TOPICS.slice(1, 3).map(X => `${SB.name}, ${X.title}: ${X.lessons[0].title}`), `${SB.name}: ${L.title}`].concat(REC.TOPICS.length < 3 ? [`${SB.name}, ${T.title}: ${T.lessons[2].title}`] : []).forEach(t => must(body.indexOf(t) >= 0, `Dad's page does not say "${t}"`));
    must(!SB.bad.test(body), `Dad's page shows a broken ${SB.name} name`);
    await p.evaluate((t, sc) => { const b = [...document.querySelectorAll('.row-btn')].find(x => x.textContent.indexOf(t) >= 0 && x.textContent.indexOf(sc) >= 0); if (b) b.click(); }, `${SB.name}, ${T.title}: ${L.title}`, `${got} / ${n}`); await sleep(300);
    const shown = await p.evaluate(() => { const d = document.querySelector('.quiz div:not([hidden]) .qs'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    must(/Anya: [A-Za-z]/.test(shown) && /Answer: [A-Za-z]/.test(shown) && shown.indexOf(SB.name + ': ' + L.title) >= 0, `Dad's page: the wrong ${SB.name} quiz does not show her answers in words (${shown.slice(0, 160)})`);
    await stop('admin-' + SB.pre + 'open-' + name, { root: 'body', long: true });
    await p.close();
  });
}

/* ---------- English: Learn it by heart. Every game of each paragraph is played the way she would, with slips on purpose; then the four memory tests.
   Everything is checked against en.js, which is made from her teacher's words, so a changed word fails here. ---------- */
const EN_C = SUBS.english.C, EN_B = '#/english/learn', EN_LABEL = EN_C.TOPICS[0].labels;
const EN_NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const enCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const enFirst = x => x === 0 ? 'None were' : x === 1 ? '1 was' : `${x} were`;
const qs = () => S.page.evaluate(() => JSON.stringify(window.__q || null));
const after = async (prev, what) => { try { await S.page.waitForFunction(pv => JSON.stringify(window.__q || null) !== pv, { timeout: 6000, polling: 25 }, prev); } catch (e) { throw new Error(`${what}: the screen did not move on`); } return rstate(); };
const act = async (sel, what) => { const pv = await qs(); await tap(sel); return after(pv, what); };
const enLook = () => S.page.evaluate(() => {
  const g = s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, h = document.querySelector('#help'), st = document.querySelector('#stuck');
  return { job: g('#job'), count: g('#count span'), say: g('#say'), chip: g('.enpart'), help: h && !h.hidden ? [...h.querySelectorAll('li')].map(l => l.textContent.replace(/\s+/g, ' ').trim()) : [], stuck: !!(st && !st.hidden && st.offsetParent) };
});
const enStrip = () => S.page.$$eval('#strip a.stage', e => e.map(a => ({ href: a.getAttribute('href'), on: a.classList.contains('on'), done: a.classList.contains('done'), t: a.textContent.trim() })));
const enGlow = sel => S.page.$eval(sel, e => e.classList.contains('glow')).catch(() => false);
const enChip = s => `${s.ic} ${enCap(s.part)}`;

async function enOpen(L, stage, ready) {
  await rgo(`${EN_B}/${L.id}/${stage}`); await S.page.waitForSelector(ready, { visible: true, timeout: 8000 });
  const st = await enStrip(), want = L.stages.length > 1 ? L.stages : [];
  must(st.length === want.length && st.every((x, i) => x.href === `${EN_B}/${L.id}/${want[i]}` && x.on === (want[i] === stage) && x.t === `${x.done ? '✓' : i + 1}${EN_LABEL[want[i]]}`),
    `en-${L.id}-${stage}: the stage strip is wrong (${st.map(x => x.t + (x.on ? '*' : '')).join(' ')})`);
  must((await txt('.bar h1')) === L.title && await S.page.$(`.bar a.back[href="${EN_B}"]`), `en-${L.id}-${stage}: the top bar is wrong`);
}
async function enEnd(name, L, stage, title, stats, look) {
  const p = S.page, nx = { read: 'order', order: 'build', build: 'gaps', gaps: 'fade', fade: 'quiz' }[stage], { q } = await rstate();
  must(q && q.done === true && q.stage === stage && q.lesson === L.id, `${name}: the end card did not come up`);
  must((await txt('#job')) === title, `${name}: the end card title is "${await txt('#job')}"`);
  must((await txt('.enend > p.sub')) === stats, `${name}: the end card says "${await txt('.enend > p.sub')}", wanted "${stats}"`);
  must((await p.$eval('.enend a.btn.go', a => a.getAttribute('href') + '|' + a.textContent.trim()).catch(() => '')) === `${EN_B}/${L.id}/${nx}|Next: ${EN_LABEL[nx]}`, `${name}: the Next button is wrong`);
  must(await p.$(`.enend a.btn.soft[href="${EN_B}"]`), `${name}: the end card has no way back to the lessons`);
  must(await p.evaluate(k => Store.isDone(k), `english.learn.${L.id}.${stage}`), `${name}: ${stage} was not ticked off`);
  must((await enStrip()).find(x => x.href.endsWith('/' + stage)).done, `${name}: the strip does not tick ${stage}`);
  await stop(name + '-end', { long: true, wait: 500, shot: look });
}

async function enRead(L, look) {
  const p = S.page, name = `en-${L.id}-read`, n = L.sents.length, longest = L.sents.reduce((m, s, k) => s.toks.length > L.sents[m].toks.length ? k : m, 0);
  const JOBS = { listen: 'Read it out loud as the words light up.', hide: 'Now say it from memory. Then tap Show me.', check: 'Did you get it all? If not, say it once more.' };
  const HELPS = ['Read the words out loud as they light up.', 'Tap Hide it and say the sentence without looking.', 'Tap Show me to check. Say it again if you missed a bit.'];
  await enOpen(L, 'read', '#para');
  for (let k = 0; k < n; k++) {
    const s = L.sents[k], shot = look && (k === 0 || k === longest);
    let { q } = await rstate(), v = await enLook();
    must(q.phase === 'listen' && q.k === k, `${name}: sentence ${k + 1} did not open on Read`);
    must(v.count === `Sentence ${k + 1} of ${n}` && v.job === JOBS.listen && v.chip === enChip(s), `${name}: sentence ${k + 1} shows "${v.count}" / "${v.job}" / "${v.chip}"`);
    must((await txt('#para')) === s.t && s.toks.join(' ') === s.t, `${name}: sentence ${k + 1} is not her teacher's words`);
    must((await txt('#hide')) === 'Hide it' && (await txt('#again')) === 'Play again' && v.stuck, `${name}: sentence ${k + 1} buttons are wrong`);
    await stop(`${name}-${k + 1}-listen`, { noScroll: true, shot, wait: 900 });
    if (k === 0) {
      await tap('#stuck'); await sleep(80); v = await enLook();
      must(v.help.join('|') === HELPS.join('|') && !v.stuck, `${name}: Stuck on Read did not show the three steps (${v.help.join(' / ')})`);
      await stop(name + '-stuck', { noScroll: true, shot: look });
    }
    q = (await act('#hide', `${name} Hide it`)).q; v = await enLook();
    must(q.phase === 'hide' && q.k === k && v.job === JOBS.hide && !v.help.length, `${name}: sentence ${k + 1}: Hide it went to "${v.job}"`);
    must(await p.$$eval('#para .w', e => e.length && e.every(x => x.classList.contains('hid'))), `${name}: sentence ${k + 1}: Hide it did not hide every word`);
    if (k === 0) await stop(name + '-hide', { noScroll: true, shot: look });
    if (k === 1) {
      q = (await act('#stuck', `${name} Stuck on Hide`)).q; v = await enLook();
      must(q.phase === 'listen' && q.k === 1 && v.help.length === 3 && !v.stuck, `${name}: Stuck after Hide it did not go back to Read with the steps`);
      q = (await act('#hide', `${name} Hide it again`)).q;
    }
    q = (await act('#show', `${name} Show me`)).q; v = await enLook();
    must(q.phase === 'check' && q.k === k && v.job === JOBS.check, `${name}: sentence ${k + 1}: Show me went to "${v.job}"`);
    must(await p.$$eval('#para .w', e => e.every(x => x.classList.contains('lit') && !x.classList.contains('hid'))), `${name}: sentence ${k + 1}: Show me did not show every word`);
    must((await txt('#next')) === (k === n - 1 ? 'Finish' : 'Next sentence'), `${name}: sentence ${k + 1}: the button says "${await txt('#next')}"`);
    await stop(`${name}-${k + 1}-check`, { noScroll: true, shot: shot && k === 0 });
    if (k === 2) {
      q = (await act('#again', `${name} Play again`)).q;
      must(q.phase === 'listen' && q.k === 2, `${name}: Play again after Show me did not go back to Read`);
      await act('#hide', `${name} Hide it`); await act('#show', `${name} Show me`);
    }
    await act('#next', `${name} Next sentence`);
  }
  const { q } = await rstate();
  must(q.done === true && q.stage === 'read', `${name}: the recap did not come up`);
  must((await txt('#job')) === `Your paragraph has ${EN_NUM[n]} parts. Say how each one starts.`, `${name}: the recap job line is "${await txt('#job')}"`);
  must((await txt('#count span')) === `All ${n} sentences read`, `${name}: the recap count is "${await txt('#count span')}"`);
  const rec = await p.$$eval('.enrecap li', e => e.map(li => [li.querySelector('.ic').textContent, li.querySelector('b').textContent, li.querySelector('.para').textContent]));
  must(rec.length === n && rec.every(([ic, b, st], k) => ic === L.sents[k].ic && b === enCap(L.sents[k].part) && st === L.sents[k].start), `${name}: the recap list is wrong`);
  must((await p.$eval('.stack a.btn.go', a => a.getAttribute('href') + '|' + a.textContent.trim()).catch(() => '')) === `${EN_B}/${L.id}/order|Next: Order`, `${name}: the recap Next button is wrong`);
  must(await p.$(`.stack a.btn.soft[href="${EN_B}"]`) && (await enStrip())[0].done, `${name}: the recap has no Back, or Read is not ticked`);
  await stop(name + '-recap', { long: true, shot: look, wait: 500 });
}

async function enOrder(L, look) {
  const p = S.page, name = `en-${L.id}-order`, n = L.sents.length;
  await enOpen(L, 'order', '#deck .encard');
  for (let k = 0; k < n; k++) {
    const s = L.sents[k], { q, a } = await rstate();
    const deck = await p.$$eval('#deck .encard', e => e.map(x => [+x.dataset.k, x.textContent.trim()]));
    must(q.k === k && a === `.encard[data-k="${k}"]`, `${name}: card ${k + 1}: the game is on the wrong card`);
    must(deck.length === n - k && new Set(deck.map(d => d[0])).size === n - k && deck.every(([j, t]) => j >= k && t === L.sents[j].start), `${name}: card ${k + 1}: the deck is wrong (${deck.map(d => d[0]).join(',')})`);
    must((await p.$$eval('#chain li:not(.slot)', e => e.map(x => x.querySelector('.para').textContent))).join('|') === L.sents.slice(0, k).map(x => x.start).join('|'), `${name}: card ${k + 1}: the chain is wrong`);
    const v = await enLook();
    must(v.job === 'Tap the sentence that comes next.' && v.count === `Sentence ${k + 1} of ${n}` && v.stuck, `${name}: card ${k + 1} shows "${v.job}" / "${v.count}"`);
    await stop(`${name}-${k + 1}`, { noScroll: true, shot: look && (k === 0 || k === n - 1) });
    if (k === 0) {
      await tap(q.wrong); await sleep(80);
      must((await rsay()) === `Not that one. Next comes ${s.ic} ${s.part}.`, `${name}: first wrong card says "${await rsay()}"`);
      await tap(q.wrong); await sleep(80);
      must((await rsay()) === `This card is ${s.ic} ${s.part}. Tap it.` && await enGlow(a), `${name}: second wrong card says "${await rsay()}", or the right card does not glow`);
      await stop(name + '-wrong', { noScroll: true, shot: look });
    }
    if (k === 1) {
      await tap('#stuck'); await sleep(80); const h = await enLook();
      must(h.help.join('|') === 'Say the paragraph in your head from the start.|The glowing card comes next. Tap it.' && !h.stuck && await enGlow(a), `${name}: Stuck did not show the steps and make the card glow`);
      await stop(name + '-stuck', { noScroll: true, shot: look });
    }
    await act(a, `${name} card ${k + 1}`);
  }
  await enEnd(name, L, 'order', 'All in order!', `You put ${n} sentences in order. ${enFirst(n - 2)} right first time.`, look);
  must((await p.$$('.enend .enrecap li')).length === n, `${name}: the end card does not list the ${n} parts`);
}

/* Build (v17): every bubble on screen is one of this sentence's own pieces, still to place. Nothing wrong is ever shown. */
async function enBuild(L, look) {
  const p = S.page, name = `en-${L.id}-build`, n = L.sents.length; let streak = 0, best = 0;
  await enOpen(L, 'build', '#bubs .enbub');
  for (let k = 0; k < n; k++) {
    const s = L.sents[k], cs = s.chunks;
    for (let ci = 0; ci < cs.length; ci++) {
      const { q, a } = await rstate();
      const b = await p.evaluate(() => ({ build: [...document.querySelectorAll('#build .enchunk')].map(e => e.textContent), opts: [...document.querySelectorAll('#bubs .enbub')].map(e => [+e.dataset.c, e.textContent.trim()]),
        streak: document.querySelector('#streak b').textContent, pill: document.querySelector('#streak').textContent.trim(), help: !document.querySelector('#help').hidden }));
      must(q.k === k && q.ci === ci && a === `.enbub[data-c="${ci}"]`, `${name}: sentence ${k + 1} piece ${ci + 1}: the game is in the wrong place`);
      must(b.build.join(' ') === cs.slice(0, ci).join(' '), `${name}: sentence ${k + 1}: the sentence so far is wrong`);
      must(b.opts.length === cs.length - ci && b.opts.every(([j, t]) => j >= ci && cs[j] === t) && new Set(b.opts.map(o => o[0])).size === b.opts.length,
        `${name}: sentence ${k + 1} piece ${ci + 1}: the bubbles are not exactly the pieces still to place (${b.opts.map(o => o[1]).join(' / ')})`);
      if (ci === 0) must(b.opts.some(([j], x) => j !== x), `${name}: sentence ${k + 1}: the bubbles are already in order`);
      must(+b.streak === streak && b.pill === `🔥 ${streak} ${streak === 1 ? 'piece' : 'pieces'} in a row`, `${name}: the streak pill says "${b.pill}", wanted ${streak} in a row`);
      must(!b.help, `${name}: sentence ${k + 1} piece ${ci + 1}: the help from the last piece is still open`);
      const v = await enLook();
      must(v.job === 'Tap the piece that comes next.' && v.count === `Sentence ${k + 1} of ${n}` && v.chip === enChip(s) && v.stuck, `${name}: sentence ${k + 1} shows "${v.job}" / "${v.count}"`);
      if (ci === 0 || ci === cs.length - 1) await stop(`${name}-${k + 1}-${ci + 1}`, { noScroll: true, shot: look && (k === 0 || k === 3) });
      let clean = true;
      if (k === 0 && ci === 1) {
        await tap(q.wrong); await sleep(80);
        must((await rsay()) === 'That piece comes later. Read your sentence so far.' && (await txt('#streak b')) === '0', `${name}: a piece tapped too early says "${await rsay()}", or the streak did not drop`);
        must((await p.$$('#bubs .enbub')).length === cs.length - ci, `${name}: a piece tapped too early was taken away`);
        await tap(q.wrong); await sleep(80);
        must((await rsay()) === 'This piece comes next. Tap it.' && await enGlow(a), `${name}: the second early tap says "${await rsay()}", or the right piece does not glow`);
        await stop(name + '-early', { noScroll: true, shot: look }); clean = false;
      }
      if (k === 0 && ci === 0) {
        await tap(q.wrong); await sleep(80);
        must((await rsay()) === 'That piece comes later. How does this sentence start?', `${name}: an early first piece says "${await rsay()}"`);
        clean = false;
      }
      if (k === 1 && ci === 0) {
        await tap('#stuck'); await sleep(80); const h = await enLook();
        must(h.help.join('|') === 'Think how this sentence starts.|The glowing piece comes next. Tap it.' && !h.stuck && await enGlow(a), `${name}: Stuck did not show the steps and make the next piece glow`);
        await stop(name + '-stuck', { noScroll: true, shot: look }); clean = false;
      }
      if (clean) { streak++; best = Math.max(best, streak); } else streak = 0;
      await act(a, `${name} sentence ${k + 1} piece ${ci + 1}`);
    }
    const { q } = await rstate(), v = await enLook();
    must(q.whole === true && q.k === k, `${name}: sentence ${k + 1}: Say the whole sentence did not come up`);
    must(v.job === 'Say the whole sentence out loud.' && !v.help.length && (await txt('#build')).replace(/\s+/g, ' ') === s.t, `${name}: sentence ${k + 1}: the whole sentence is not her teacher's words`);
    must((await txt('#next')) === (k === n - 1 ? 'Finish' : 'Next sentence') && !(await p.$$('#bubs .enbub')).length, `${name}: sentence ${k + 1}: the button says "${await txt('#next')}"`);
    await stop(`${name}-${k + 1}-whole`, { noScroll: true, shot: look && (k === 0 || k === 3) });
    await act('#next', `${name} Next sentence`);
  }
  await enEnd(name, L, 'build', 'Sentence builder!', `You built all ${n} sentences.${best ? ` Your best streak was 🔥 ${best} ${best === 1 ? 'piece' : 'pieces'} in a row.` : ''}`, look);
}

/* Gaps (v17): a few of her words leave the sentence; the tray holds exactly those words, so every word on screen is right */
async function enGaps(L, look) {
  const p = S.page, name = `en-${L.id}-gaps`, n = L.sents.length;
  await enOpen(L, 'gaps', '#tray .entile');
  for (let k = 0; k < n; k++) {
    const s = L.sents[k], word = i => EN_C.split(s.toks[i]).word;
    const read = () => p.evaluate(k => ({ hid: [...document.querySelectorAll('#line .w.hid')].map(e => +e.dataset.w.split(':')[1]), now: [...document.querySelectorAll('#line .w.now')].map(e => +e.dataset.w.split(':')[1]),
      ok: [...document.querySelectorAll('#line .w.shown.ok')].map(e => +e.dataset.w.split(':')[1]), keys: [...document.querySelectorAll('#line .w')].map(e => e.dataset.w), tray: [...document.querySelectorAll('#tray .entile')].map(e => [+e.dataset.i, e.textContent.trim()]),
      help: !document.querySelector('#help').hidden }), k);
    const g0 = await read(), gaps = g0.hid.slice();
    must(g0.keys.length === s.toks.length && g0.keys.every((x, i) => x === `${k}:${i}`), `${name}: sentence ${k + 1}: the line is not her sentence, word by word`);
    must(gaps.length >= 2 && gaps.length <= Math.max(4, s.gold.length) && s.gold.every(i => gaps.indexOf(i) >= 0), `${name}: sentence ${k + 1}: ${gaps.length} gaps, or a golden word is not a gap`);
    for (let g = 0; g < gaps.length; g++) {
      const { q, a } = await rstate(), x = await read(), left = gaps.slice(g);
      must(q.k === k && q.g === g && a === `.entile[data-i="${gaps[g]}"]` && x.now.join() === String(gaps[g]), `${name}: sentence ${k + 1} gap ${g + 1}: the glowing gap is in the wrong place`);
      must(x.hid.join() === left.join() && x.ok.join() === gaps.slice(0, g).join(), `${name}: sentence ${k + 1} gap ${g + 1}: the filled and empty gaps are wrong`);
      must(x.tray.length === left.length && x.tray.map(t => t[0]).sort((a, b) => a - b).join() === left.join() && x.tray.every(([i, t]) => t === word(i)),
        `${name}: sentence ${k + 1} gap ${g + 1}: the tray is not exactly her missing words (${x.tray.map(t => t[1]).join(', ')})`);
      if (g === 0 && gaps.length > 1) must(x.tray.some(([i], j) => i !== gaps[j]), `${name}: sentence ${k + 1}: the tray is in sentence order`);
      must(!x.help, `${name}: sentence ${k + 1} gap ${g + 1}: the help from the last gap is still open`);
      const v = await enLook();
      must(v.job === 'Tap the word that fits the glowing gap.' && v.count === `Sentence ${k + 1} of ${n}` && v.chip === enChip(s) && v.stuck, `${name}: sentence ${k + 1} shows "${v.job}" / "${v.count}"`);
      if (g === 0) await stop(`${name}-${k + 1}`, { noScroll: true, shot: look && (k < 2 || s.toks.length > 20) });
      if (k === 0 && g === 0) {
        await tap(q.wrong); await sleep(80);
        must((await rsay()) === 'That word goes in another gap. Read the words around the glowing gap.' && (await p.$$('#tray .entile')).length === left.length, `${name}: a word for another gap says "${await rsay()}", or it was taken away`);
        await tap(q.wrong); await sleep(80);
        must((await rsay()) === 'This word goes in the glowing gap. Tap it.' && await enGlow(a), `${name}: the second miss says "${await rsay()}", or the right word does not glow`);
        await stop(name + '-missed', { noScroll: true, shot: look });
      }
      if (k === 1 && g === 0) {
        await tap('#stuck'); await sleep(80); const h = await enLook();
        must(h.help.join('|') === 'Read the sentence up to the glowing gap.|The glowing word goes there. Tap it.' && !h.stuck && await enGlow(a), `${name}: Stuck did not show the steps and make the word glow`);
        await stop(name + '-stuck', { noScroll: true, shot: look });
      }
      await act(a, `${name} sentence ${k + 1} gap ${g + 1}`); await sleep(60);
    }
    const { q } = await rstate(), v = await enLook(), x = await read();
    must(q.over === true && q.k === k && !x.hid.length && x.ok.join() === gaps.join() && !x.tray.length, `${name}: sentence ${k + 1}: the gaps are not all filled`);
    must(v.job === 'Say the whole sentence out loud.' && !v.help.length && (await txt('#line')).replace(/\s+/g, ' ') === s.t, `${name}: sentence ${k + 1}: the whole sentence is not her teacher's words`);
    must((await txt('#next')) === (k === n - 1 ? 'Finish' : 'Next sentence'), `${name}: sentence ${k + 1}: the button says "${await txt('#next')}"`);
    if (k < 2) await stop(`${name}-${k + 1}-over`, { noScroll: true, shot: look && k === 0 });
    await act('#next', `${name} Next sentence`);
  }
  await enEnd(name, L, 'gaps', 'Gaps filled!', `You filled the gaps in all ${n} sentences. ${n - 2} sentences were right first time.`, look);
}

/* types every hidden word of one round; slips at the planned word numbers: wrong1 = one wrong letter then right, wrong2 = two wrong letters, stuck = Stuck? Show me */
async function enType(name, b, countText, slips, look) {
  const p = S.page; let total = 0, ok = 0, padGold = false, helpWait = 0; const missed = [], helped = new Set();
  for (;;) {
    const st = await p.evaluate(() => { const h = document.querySelector('#help'), s = document.querySelector('#stuck');
      return { q: window.__q, a: window.__answer, job: (document.querySelector('#job') || {}).textContent, count: ((document.querySelector('#count span') || {}).textContent || '').trim(),
        now: [...document.querySelectorAll('#para .w.now')].map(e => e.dataset.w), help: h && !h.hidden ? [...h.querySelectorAll('li')].map(l => l.textContent.trim()) : [], stuck: !!(s && !s.hidden) }; });
    const q = st.q;
    if (helpWait === 1) { must(!st.help.length, `${name}: the help stayed open after a word she got right`); helpWait = 0; }
    if (helpWait === 2) helpWait = 1;
    if (!q || !q.typing) return { ok, total, missed, helped, q };
    total++;
    const [k, i] = q.key.split(':').map(Number), s = b.sents[k], tok = s.toks[i], word = EN_C.split(tok).word, letters = EN_C.letters(tok), gold = s.gold.indexOf(i) >= 0;
    must(q.block === b.id && letters.length > 0, `${name}: word ${total} is in the wrong paragraph, or has no letters`);
    must(q.gold === gold && st.now.length === 1 && st.now[0] === q.key, `${name}: word ${total}: the glowing word is wrong (${st.now.join(',')} vs ${q.key})`);
    must(st.a === (gold ? letters : letters.charAt(0)), `${name}: word ${total}: the game wants "${st.a}" for "${tok}"`);
    must(st.job === (gold ? '⭐ Spell the whole golden word.' : 'Type the first letter of the glowing word.'), `${name}: word ${total}: the job line is "${st.job}"`);
    must(st.count === countText(k), `${name}: word ${total}: the count says "${st.count}", wanted "${countText(k)}"`);
    must(st.stuck, `${name}: word ${total}: the Stuck key is missing`);
    if (total === 1) await stop(name + '-start', { shot: look });
    if (gold && !padGold) await stop(name + '-gold', { shot: look });
    const pad = total <= 3 || (gold && !padGold); if (gold && pad) padGold = true;
    const press = async str => { if (pad) { for (const c of str) await tap(`.enkey[data-c="${c}"]`); } else await p.keyboard.type(str); };
    const slip = slips[total]; let right = true;
    const pv = JSON.stringify(q);
    if (slip === 'wrong1') {
      await press(q.wrong); await sleep(60);
      must((await rsay()) === 'Not that letter. Try again.' && (await qs()) === pv, `${name}: one wrong letter says "${await rsay()}"`);
      await press(st.a); await after(pv, `${name} word ${total}`); right = false;
    } else if (slip === 'wrong2') {
      await press(q.wrong); await sleep(40); await press(q.wrong); await after(pv, `${name} word ${total}`);
      must((await rsay()) === `It was “${word}”. Keep going.`, `${name}: two wrong letters say "${await rsay()}"`);
      await stop(name + '-two-wrong', { shot: look }); right = false;
    } else if (slip === 'stuck') {
      await tap('#stuck'); const r = await after(pv, `${name} Stuck`), nx = r.q && r.q.typing ? r.q : null, h = await enLook();
      must((await rsay()) === `It was “${word}”.`, `${name}: Stuck says "${await rsay()}"`);
      if (nx) {
        must(h.help.join('|') === ['Say the sentence from its start in your head.', nx.gold ? 'Spell the golden word one letter at a time.' : 'Type the first letter of the next word.', 'We showed you this word, so it does not count as right first time.'].join('|') && h.stuck,
          `${name}: Stuck did not show the three steps with the Stuck key still there (${h.help.join(' / ')})`);
        await stop(name + '-stuck', { shot: look }); helpWait = 2;
      }
      right = false; helped.add(k);
    } else await press(st.a).then(() => after(pv, `${name} word ${total}`));
    // After the last word the screen moves on to a pause, an end card or the result, so the word may no longer be on the screen.
    const seen = await p.$eval(`#para .w[data-w="${q.key}"]`, (e, r) => e.classList.contains('shown') && e.classList.contains(r) && !e.classList.contains('hid') && e.textContent.trim().length > 0, right ? 'ok' : 'miss').catch(() => 'gone');
    const moved = !((await rstate()).q || {}).typing;
    must(seen === true || (seen === 'gone' && moved), `${name}: word ${total} ("${tok}") is not shown as ${right ? 'right' : 'one to learn'}`);
    if (right) ok++; else missed.push([k, i]);
    if (helpWait === 1 && !right) helpWait = 2;
    if (total % 12 === 0) await stop(`${name}-w${total}`, { shot: false });
  }
}

async function enFade(L, look) {
  const p = S.page, name = `en-${L.id}-fade`, n = L.sents.length, ct = j => k => `Round ${j} of 2: sentence ${k + 1} of ${n}`;
  await enOpen(L, 'fade', '#pad .enkey');
  const r1 = await enType(name + '-r1', L.blocks[0], ct(1), { 1: 'wrong1', 3: 'wrong2', 5: 'stuck' }, look);
  must(r1.q && r1.q.pause === true && r1.ok === r1.total - 3, `${name}: round 1 did not end on the pause (${r1.ok} of ${r1.total})`);
  must((await txt('#job')) === 'Round 1 done! Round 2 hides even more.' && (await txt('#ctl p.sub')) === `${r1.ok} of ${r1.total} words right first time.` && (await txt('#go')) === 'Start round 2',
    `${name}: the pause says "${await txt('#job')}" / "${await txt('#ctl p.sub')}"`);
  await stop(name + '-pause', { shot: look });
  await act('#go', `${name} Start round 2`);
  const r2 = await enType(name + '-r2', L.blocks[0], ct(2), {}, look && false);
  must(r2.q && r2.q.done === true && r2.total > r1.total, `${name}: round 2 did not hide more words than round 1 (${r2.total} vs ${r1.total})`);
  must((await txt('.enbig')) === '✨', `${name}: a clean round 2 does not show the sparkles`);
  await enEnd(name, L, 'fade', 'Fading fast!', `Round 2: ${r2.total} of ${r2.total} words right first time.`, look);
}

/* the Memory test. mode: clean, slips (three slips in the first paragraph), stuck (one Stuck in Edmund's paragraph) */
async function enQuiz(L, mode, look) {
  const p = S.page, name = `en-${L.id}-quiz-${mode}`, B = L.blocks, all = B.length > 1, before = (await server('/__attempts')).length;
  await enOpen(L, 'quiz', '#pad .enkey');
  let ok = 0, total = 0; const rows = [];
  for (let j = 0; j < B.length; j++) {
    const b = B[j], slips = mode === 'slips' && j === 0 ? { 1: 'wrong1', 3: 'wrong2', 5: 'stuck' } : mode === 'stuck' && b.id === 'edmund' ? { 4: 'stuck' } : {};
    const r = await enType(`${name}-${b.id}`, b, k => all ? `${b.name}: sentence ${k + 1} of ${b.sents.length}` : `Sentence ${k + 1} of ${b.sents.length}`, slips, look && j < 2);
    must(r.total === EN_C.testSet(b).length, `${name}: ${b.name} hid ${r.total} words, wanted ${EN_C.testSet(b).length}`);
    ok += r.ok; total += r.total;
    b.sents.forEach((s, k) => {
      const mine = EN_C.testSet(b).filter(x => +x.split(':')[0] === k), gone = r.missed.filter(([a]) => a === k).map(([, i]) => EN_C.split(s.toks[i]).word);
      rows.push({ lesson: b.id, lessonTitle: b.title, prompt: `${b.name}, sentence ${k + 1} (${s.ic} ${s.part})`, correct: s.t, right: !gone.length, helped: r.helped.has(k),
        given: gone.length ? `${mine.length - gone.length} of ${mine.length} right first time; missed: ${gone.join(', ')}` : `${mine.length} of ${mine.length} right first time` });
    });
    if (j < B.length - 1) {
      must(r.q && r.q.pause === true, `${name}: ${b.name}'s paragraph did not end on a pause`);
      must((await txt('#job')) === `${b.name} done! Next: ${B[j + 1].name}.` && (await txt('#ctl p.sub')) === `${r.ok} of ${r.total} words right first time.` && (await txt('#go')) === 'Next paragraph',
        `${name}: the pause says "${await txt('#job')}" / "${await txt('#ctl p.sub')}"`);
      await stop(`${name}-pause-${j + 1}`, { shot: look });
      await act('#go', `${name} Next paragraph`);
    } else must(r.q && r.q.done === true, `${name}: the score screen did not come up`);
  }
  await p.waitForSelector('.score', { visible: true, timeout: 5000 });
  await p.waitForFunction(() => { const e = document.querySelector('#save'); return e && !/Saving/.test(e.textContent); }, { timeout: 15000 });
  const stars = EN_C.stars(ok, total), lost = rows.filter(r => !r.right);
  must((await txt('.score')) === `${ok} of ${total} words right first time`, `${name}: the score says "${await txt('.score')}", wanted ${ok} of ${total}`);
  must((await p.$eval('.bigstars', e => e.getAttribute('aria-label')).catch(() => '')) === `${stars} of 3 stars` && (await p.$$('.bigstars b')).length === stars, `${name}: the stars are wrong, wanted ${stars}`);
  must(/^Time: (\d+ min \d\d s|\d+ s)$/.test(await txt('.entime')), `${name}: the time line says "${await txt('.entime')}"`);
  must((await txt('#save')) === 'Score saved.', `${name}: the note says "${await txt('#save')}"`);
  if (lost.length) {
    must((await txt('.result > p.sub')) === `Look at ${lost.length === 1 ? 'this one' : 'these'} again.` && (await p.$$('.review li')).length === lost.length && (await p.$$('.review mark')).length === total - ok, `${name}: the "look at these again" list is wrong`);
  } else must((await txt('.result > p.sub')) === 'Every word right first time!', `${name}: a clean test does not say "Every word right first time!"`);
  const ls = EN_C.TOPICS[0].lessons, nx = ls[ls.findIndex(l => l.id === L.id) + 1];
  const nextLink = await p.$eval('.stack a.btn.go', a => a.getAttribute('href') + '|' + a.textContent.trim()).catch(() => '');
  must(nextLink === (nx ? `${EN_B}/${nx.id}/${nx.parts ? 'quiz' : 'read'}|Next: ${nx.title}` : ''), `${name}: the Next button is "${nextLink}"`);
  must((await txt('#again')) === 'Try again' && await p.$(`.stack a.btn.soft[href="${EN_B}"]`), `${name}: Try again or Back to lessons is missing`);
  await stop(name + '-result', { long: true, wait: 900, shot: look });
  const list = await server('/__attempts'), at = list[list.length - 1];
  must(list.length === before + 1 && at && at.subject === 'english' && at.topic === 'learn' && at.lesson === L.id && at.lessonTitle === L.title && at.score === ok && at.total === total && at.detail.length === rows.length,
    `${name}: the sheet did not get the attempt (${JSON.stringify(at || {}).slice(0, 160)})`);
  if (at) rows.forEach((r, x) => { const d = at.detail[x] || {};
    must(d.kind === 'english' && d.topic === 'learn' && d.slip === 'english' && Object.keys(r).every(f => d[f] === r[f]), `${name}: Dad's row ${x + 1} is wrong (${JSON.stringify(d).slice(0, 200)})`); });
  return at;
}

async function english(first) {
  const p = S.page, ls = EN_C.TOPICS[0].lessons, look = id => id === 'lucy' || id === 'all';
  await section('en-list', async () => {
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(500); await tap('.subject[href="#/s/english"]'); await stop('en-topics', { wait: 900 });
    must((await p.$$eval('a.card', e => e.map(x => x.getAttribute('href')))).join(',') === `${EN_B}`, 'English: the subject page does not have the one "Learn your three paragraphs" card');
    must(/Learn your three paragraphs/.test(await txt('a.card')), 'English: the card is not called "Learn your three paragraphs"');
    await tap(`a.card[href="${EN_B}"]`); await stop('en-lessons', { wait: 1100 });
    const cards = await p.$$eval('a.card', e => e.map(x => [x.getAttribute('href'), x.querySelector('.t').textContent, !!x.querySelector('.here')]));
    must(!first || cards.map(c => c[0]).join(',') === ls.map(l => `${EN_B}/${l.id}/${l.parts ? 'quiz' : 'read'}`).join(','), `English: the lesson cards go to the wrong places (${cards.map(c => c[0]).join(', ')})`);
    must(cards.map(c => c[1]).join('|') === ls.map(l => l.title).join('|'), 'English: the lesson card titles are wrong');
    if (first) must(cards[0][2] && cards.filter(c => c[2]).length === 1, 'English: "Start here" is not on Lucy');
    must(await p.$('.bar a.back[href="#/s/english"]'), 'English: the lessons page has no way back');
  });
  for (const id of ['lucy', 'edmund', 'peter']) {
    const L = EN_C.lesson('learn', id), lk = look(id);
    await section(`en-${id}-read`, () => enRead(L, lk));
    if (id === 'lucy' && first) await section('en-lucy-map', async () => {
      await rgo(EN_B); await p.waitForSelector('a.card', { visible: true, timeout: 5000 });
      must((await p.$eval(`a.card[href^="${EN_B}/lucy/"]`, a => a.getAttribute('href')).catch(() => '')) === `${EN_B}/lucy/order`, 'English: after Read, the Lucy card does not go on to Order');
    });
    await section(`en-${id}-order`, () => enOrder(L, lk));
    await section(`en-${id}-build`, () => enBuild(L, lk));
    await section(`en-${id}-gaps`, () => enGaps(L, lk));
    await section(`en-${id}-fade`, () => enFade(L, lk));
    await section(`en-${id}-quiz`, async () => { const at = await enQuiz(L, id === 'edmund' ? 'slips' : 'clean', lk); if (id === 'edmund' && at) S.enWrong = at; });
  }
  await section('en-all-quiz', () => enQuiz(EN_C.lesson('learn', 'all'), 'stuck', true));
  await section('en-map-after', async () => {
    await rgo(EN_B); await p.waitForSelector('a.card', { visible: true, timeout: 5000 });
    const cards = await p.$$eval('a.card', e => e.map(x => [x.getAttribute('href'), x.querySelectorAll('.stars b, .on').length, !!x.querySelector('.here')]));
    must(cards.every(c => c[0].endsWith('/quiz')) && !cards.some(c => c[2]), `English: after everything, the cards do not go to the Memory test, or "Start here" stayed (${cards.map(c => c[0]).join(', ')})`);
    if (first) must(await p.evaluate(() => [Store.stars('english.learn.lucy'), Store.stars('english.learn.peter')].join(',')) === '3,3', 'English: Lucy or Peter did not keep three stars');
    await stop('en-lessons-after', { wait: 900, shot: true });
  });
  if (first) await section('en-stars-kept', async () => {
    await enQuiz(EN_C.lesson('learn', 'lucy'), 'slips', false);
    must(await p.evaluate(() => Store.stars('english.learn.lucy')) === 3, 'English: a worse Lucy test took away her three stars');
  });
}

async function dadEN(browser, w, h, name) {
  await section('dad-en-' + name, async () => {
    const p = await open(browser, w, h, appUrl('#k=test-dad')); await p.waitForFunction(() => /\/admin\//.test(location.pathname), { timeout: 8000 });
    await sleep(1500); const body = await p.evaluate(() => document.body.textContent);
    EN_C.TOPICS[0].lessons.forEach(l => must(body.indexOf(`English, Learn your three paragraphs: ${l.title}`) >= 0, `Dad's page does not say "English, Learn your three paragraphs: ${l.title}"`));
    must(!SB.bad.test(body), "Dad's page shows a broken English name");
    must(S.enWrong, "Dad's page: there is no Edmund test with slips to open");
    if (!S.enWrong) return;
    await p.evaluate((t, sc) => { const b = [...document.querySelectorAll('.row-btn')].find(x => x.textContent.indexOf(t) >= 0 && x.textContent.indexOf(sc) >= 0); if (b) b.click(); }, 'English, Learn your three paragraphs: Edmund – Cheeky', `${S.enWrong.score} / ${S.enWrong.total}`); await sleep(300);
    const shown = await p.evaluate(() => { const d = document.querySelector('.quiz div:not([hidden]) .qs'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    must(/Anya: \d+ of \d+ right first time; missed: [A-Za-z]/.test(shown) && /Answer: [A-Z]/.test(shown) && shown.indexOf('English: Edmund – Cheeky') >= 0 && /used help/.test(shown),
      `Dad's page: the Edmund test with slips does not show her missed words (${shown.slice(0, 200)})`);
    await stop('admin-en-open-' + name, { root: 'body', long: true });
    await p.close();
  });
}

async function walk(browser, w, h, first) {
  S.tag = `${w}x${h}`; S.dir = path.join(OUT, S.tag); S.n = 0; S.prose = 0; S.seed = 20 + w; fs.mkdirSync(S.dir, { recursive: true });
  if (process.env.ONLY === 're') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'science') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('science'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'french') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('french'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'he') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('he'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'irish') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('irish'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'spanish') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('spanish'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'geo') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('geography'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'hist') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('history'); await re(first); await t.close(); if (first || w > 1000) await dadRE(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'english') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    useSub('english'); await english(first); await t.close(); if (first || w > 1000) await dadEN(browser, w, h, S.tag); useSub('re'); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (process.env.ONLY === 'times') {
    const t = await open(browser, w, h, appUrl('#k=test-anya')); await t.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(700);
    await times(first); await t.close(); notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`); return;
  }
  if (first) await keys(browser, w, h);
  const p = await open(browser, w, h, appUrl('#k=test-anya'));
  await section('home', async () => {
    await p.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await stop('home', { wait: 1600, long: true });
    must((await txt('.hello')).replace(/\s+/g, ' ') === 'Hi Anya,what would you like help with today?' || /Hi Anya,\s*what would you like help with today\?/.test(await txt('.hello')), 'home greeting is wrong: ' + await txt('.hello'));
    must((await p.$$eval('.subject span:last-child', e => e.map(x => x.textContent.trim()).join(','))) === 'Maths,English,Science,Geography,History,French,HE,RE,Irish,Spanish', 'home subjects are wrong');
    /* every subject is open now, so there is no "on its way" page left to visit */
    await tap('.subject[href="#/s/maths"]'); await stop('maths', { wait: 900 }); await tap('a.card'); await stop('lessons', { wait: 1100 });
  });
  for (const id of [1, 2, 3, 4]) {
    await section('see' + id, () => seeIt(id));
    await section('try' + id, () => tryIt(id, id === 1 || id === 4));
    await section('quiz' + id, () => quiz(id, 'right', id === 1 || id === 3));
  }
  await section('plan', async () => {
    await go('#/maths/angles'); await stop('lessons-plan-next', { wait: 1100 });
    const fresh = !(await p.evaluate(() => Store.best('maths.angles.plan')));   // later sizes pull her earlier score from the server
    must(!first || fresh, 'the first walk did not start with Add or take away? still to do');
    if (fresh) must(await p.$('a.card[href="#/maths/angles/plan/quiz"] .here'), 'with lessons 1 to 4 done, "Start here" is not on Add or take away?');
    await plan('right', true);
    must((await p.evaluate(() => Store.stars('maths.angles.plan'))) === 3, 'Add or take away: six clean rounds did not earn 3 stars');
  });
  await section('plan-wrong', async () => {
    await plan('wrong', true);
    must((await p.evaluate(() => Store.stars('maths.angles.plan'))) === 3, 'Add or take away: stars were taken away by a worse go');
  });
  await section('her-slip', slipWords);
  await section('once-earned', async () => {
    await quiz(1, 'wrong', true);
    must(await p.$('.result a[href$="/1/try"]'), 'a 0-star result has no way back to Try it');
    must((await p.evaluate(() => Store.stars('maths.angles.1'))) === 3, 'stars were taken away by a worse quiz');
    await go('#/maths/angles'); await stop('lessons-after', { wait: 1100 });
  });
  if (first) {
    await section('offline', async () => {
      S.quiet = true; await server('/__down?on=1', 'POST'); await quiz('mixed', 'right', true, true);
      const before = (await server('/__attempts')).length; await server('/__down?on=0', 'POST');
      await p.evaluate(() => Store.flush()); await sleep(300); S.quiet = false;
      must((await server('/__attempts')).length === before + 1 && (await p.evaluate(() => Store.waiting())) === 0, 'the kept score did not send itself once the internet came back');
    });
    await server('/__down?on=0', 'POST'); S.quiet = false;
    await section('new-device', async () => {
      const q = await open(browser, w, h, appUrl('#k=test-anya')); await q.waitForSelector('.subjects', { visible: true, timeout: 8000 }); await sleep(900);
      must((await q.evaluate(() => Store.stars('maths.angles.1'))) === 3, 'a new device did not get her stars from the sheet'); await q.close(); S.page = p;
    });
  } else await section('mixed', () => quiz('mixed', 'right', true));
  S.page = p; await minus(first); await times(first); useSub('re'); await re(first); useSub('science'); await re(first); useSub('french'); await re(first); useSub('re');
  await p.close();
  if (first || w > 1000) { await dad(browser, w, h, S.tag); await dadRE(browser, w, h, S.tag); useSub('science'); await dadRE(browser, w, h, S.tag); useSub('french'); await dadRE(browser, w, h, S.tag); useSub('re'); }
  notes.push(`[${S.tag}] ${S.n} screens looked at; most reading on one work screen: ${S.prose} words`);
}

async function controls(browser) {   // the checker must catch planted faults, or the gate itself is broken
  S.tag = 'controls'; const p = await open(browser, 390, 844, `${BASE}/?fast=1#/maths/angles/1/quiz`); await p.waitForSelector('.pad', { visible: true, timeout: 8000 });
  const plant = [
    ['words spill sideways', () => { const b = document.querySelector('#stuck'); b.style.cssText = 'width:70px;white-space:nowrap;overflow:hidden'; }],
    ['small tap target', () => { document.querySelector('#del').style.cssText = 'width:20px;height:20px;min-width:0;min-height:0;padding:0'; }],
    ['job line over 14 words', () => { document.querySelector('#job').textContent = 'Find the size of the angle marked x in this picture and then type it in below now.'; }],
    ['taller than the screen', () => { const d = document.createElement('div'); d.style.height = '1500px'; document.querySelector('#app').appendChild(d); }],
    ['scrolls sideways', () => { const d = document.createElement('div'); d.style.cssText = 'width:900px;height:4px'; document.querySelector('#app').appendChild(d); }],
    ['number on the picture is only', () => { document.querySelectorAll('.pic .dg-label').forEach(t => { t.style.fontSize = '5px'; }); }],
    ['help step over 14 words', () => { const h = document.querySelector('#help'); h.hidden = false; h.innerHTML = '<ol><li><span class="say">Add the two angles you can see together and then take that total away from 180 degrees.</span><b class="sum">65 + 40 = 105</b></li></ol>'; }],
    ['a help sum does not fit on one line', () => { const h = document.querySelector('#help'); h.hidden = false; h.innerHTML = '<ol><li><span class="say">Add the two angles.</span><b class="sum">65 + 40 + 65 + 40 + 65 + 40 + 65 + 40 + 65 + 40 + 65 + 40 = 630</b></li></ol>'; }],
    ['the help shows broken words', () => { const h = document.querySelector('#help'); h.hidden = false; h.innerHTML = '<ol><li>[object Object]</li></ol>'; }],
    ['a doubled full stop', () => { document.querySelector('#job').textContent = 'Find the angle marked x.<b></b>.'.replace('<b></b>', ''); }],
  ];
  let caught = 0;
  for (const [want, fn] of plant) {
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.pad', { visible: true, timeout: 8000 }); await p.evaluate(fn);
    const r = await p.evaluate(fitCheck, { noScroll: true });
    if (r.out.some(m => m.indexOf(want) >= 0)) caught++; else fails.push(`CONTROL NOT CAUGHT: ${want}`);
  }
  // Minus numbers: a long help step on a minus screen, and a wrong answer that the app marks right
  const total = plant.length + 5;
  await p.goto(`${BASE}/?fast=1&seed=7#/maths/minus/m2/try`, { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await p.waitForSelector('#ctl [data-v]', { visible: true, timeout: 8000 });
  await p.evaluate(() => { const h = document.querySelector('#help'); h.hidden = false; h.innerHTML = '<ol><li><span class="say">Look at both of the numbers and decide if their signs are the same or not.</span></li></ol>'; });
  if ((await p.evaluate(fitCheck, { noScroll: true })).out.some(m => m.indexOf('help step over 14 words') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a long help step on a minus screen');
  await p.goto(`${BASE}/?fast=1&seed=7#/maths/minus`, { waitUntil: 'load' }); await p.evaluate(() => { Minus.judge = () => ({ right: true }); });
  await p.evaluate(() => { location.hash = '#/maths/minus/m2/quiz'; }); await sleep(300);
  let hit = false;
  for (let k = 0; k < 12 && !hit; k++) {
    const { q, a } = await mstate(); if (!q) break;
    if (q.mode === 'warm') { await tap(`#ctl [data-v="${a}"]`); await p.waitForFunction((m, i) => { const x = window.__q; return !x || x.mode !== m || x.i !== i; }, { timeout: 6000 }, q.mode, q.i).catch(() => {}); continue; }
    if (q.mode === 'pad') { await mtype(-a); await p.waitForSelector('#next', { visible: true, timeout: 5000 }); hit = (await minusMarked(q, a, -a)).some(m => /marked the wrong way/.test(m)); break; }
    break;
  }
  if (hit) caught++; else fails.push('CONTROL NOT CAUGHT: a wrong minus answer marked right');
  // Times and divide: a long help step, and a wrong answer that the app marks right
  await p.goto(`${BASE}/?fast=1&seed=7#/maths/times`, { waitUntil: 'load' }); await p.evaluate(() => { location.hash = '#/maths/times/t1/try'; }); await p.waitForSelector('#ctl [data-v]', { visible: true, timeout: 8000 });
  await p.evaluate(() => { const h = document.querySelector('#help'); h.hidden = false; h.innerHTML = '<ol><li><span class="say">Look at both of the numbers and decide if their signs are the same or not.</span></li></ol>'; });
  if ((await p.evaluate(fitCheck, { noScroll: true })).out.some(m => m.indexOf('help step over 14 words') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a long help step on a times screen');
  await p.evaluate(() => { location.hash = '#/maths/times/t3/see'; }); await p.waitForSelector('#line button.tapnum', { visible: true, timeout: 8000 });
  await p.evaluate(() => { const b = document.querySelector('#line button.tapnum'); b.style.cssText = 'height:30px;min-height:0'; });
  if ((await p.evaluate(fitCheck, { noScroll: true })).out.some(m => m.indexOf('words spill down') >= 0 && m.indexOf('tapnum') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a number button too short for its digits');
  await p.evaluate(() => { location.hash = '#/maths/times'; }); await sleep(200); await p.evaluate(() => { Times.judge = () => ({ right: true, slip: '', say: '' }); });
  await p.evaluate(() => { location.hash = '#/maths/times/t1/quiz'; }); await sleep(300);
  let thit = false;
  for (let k = 0; k < 12 && !thit; k++) {
    const st = await tstate(), q = st.q, a = st.a; if (!q) break;
    if (q.mode === 'warm') { await tap(`#ctl [data-v="${a}"]`); await tchange(st, 6000); continue; }
    if (q.mode === 'pad') { const g = a === 0 ? 1 : -a; await mtype(g); await p.waitForSelector('#next', { visible: true, timeout: 5000 }); thit = (await timesMarked(q, a, g)).some(m => /marked the wrong way/.test(m)); break; }
    break;
  }
  if (thit) caught++; else fails.push('CONTROL NOT CAUGHT: a wrong times answer marked right');
  // RE: a wrong order, wrong pairs and a wrong box that the app marks right; a quiz that marks against the engine; a long job line; a long card
  const kindOf = k => { for (const T of REC.TOPICS) for (const L of T.lessons) if (!L.mix && REC.trySet(L, 7)[0].kind === k) return [T, L]; };
  for (const k of ['order', 'match', 'sort']) {
    const [T, L] = kindOf(k); let got = '';
    await p.goto(`${BASE}/?fast=1&seed=7#/re/${T.id}`, { waitUntil: 'load' }); await sleep(300); await p.evaluate(() => { RE.mark = (act, given) => (act.items || act.left).map(() => true); });
    S.strict = true; try { await reTry(T, L, 'wrong', false); } catch (e) { got = String(e.message); } S.strict = false;
    if (/^CAUGHT .*marked the wrong way/.test(got)) caught++; else fails.push(`CONTROL NOT CAUGHT: a wrong RE ${k} marked right (${got.slice(0, 120)})`);
  }
  { const T = REC.TOPICS[0], L = T.lessons[0]; let got = '';
    await p.goto(`${BASE}/?fast=1&seed=7#/re/${T.id}`, { waitUntil: 'load' }); await sleep(300);
    await p.evaluate(() => { let real; Object.defineProperty(window, '__answer', { configurable: true, get: () => typeof real === 'number' ? (real + 1) % 3 : real, set: v => { real = v; } }); });
    S.strict = true; try { await reQuiz(T, L, 'right', false); } catch (e) { got = String(e.message); } S.strict = false;
    if (/^CAUGHT .*was marked the wrong way/.test(got)) caught++; else fails.push(`CONTROL NOT CAUGHT: an RE quiz that marks against its own answer (${got.slice(0, 120)})`);
    await p.goto(`${BASE}/?fast=1&seed=7#/re/${T.id}`, { waitUntil: 'load' }); await sleep(300); await p.evaluate(h => { location.hash = h; }, `#/re/${T.id}/${L.id}/try`); await p.waitForSelector('#check', { visible: true, timeout: 8000 });
    await p.evaluate(() => { document.querySelector('#job').textContent = 'Tap every one of these four things in the order that they were first used, oldest first.'; });
    if ((await p.evaluate(fitCheck, { noScroll: true })).out.some(m => m.indexOf('job line over 14 words') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a long job line on an RE screen');
    await p.evaluate(h => { location.hash = h; }, `#/re/${T.id}/${L.id}/see`); await p.waitForSelector('#card', { visible: true, timeout: 8000 });
    await p.evaluate(() => { document.querySelector('.cfront .rq').textContent = 'What were the very first Bible stories written on, a long time ago, before there was any paper or any books at all, and who do you think wrote them down?'; });
    if ((await p.evaluate(fitCheck, { noScroll: true })).out.some(m => m.indexOf('over 25 words') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a card with too much to read');
    const seen = (await p.evaluate(fitCheck, { noScroll: true })).prose;
    await p.evaluate(() => { document.querySelector('.cback .ra').textContent = 'word '.repeat(60); });
    const hid = (await p.evaluate(fitCheck, { noScroll: true })).prose; await p.evaluate(() => { document.querySelector('#card').click(); }); await sleep(700);
    const turned = (await p.evaluate(fitCheck, { noScroll: true })).prose;
    if (seen > 25 && hid === seen && turned >= 60) caught++; else fails.push(`CONTROL NOT CAUGHT: only the side of the card she can see is counted (${seen}, ${hid}, ${turned})`);
  }
  // Science: the same player with its own engine, so the same faults are planted against window.SCI; and a diagram shrunk until its words are too small
  useSub('science'); let sk = 0;
  for (const k of ['order', 'match', 'sort']) {
    const f = kindOf(k); if (!f) continue; const [T, L] = f; let got = ''; sk++;
    await p.goto('about:blank');   // a real reload: a goto that only changes the #part keeps the last control's planted __answer
    await p.goto(`${BASE}/?fast=1&seed=7#/science/${T.id}`, { waitUntil: 'load' }); await sleep(300); await p.evaluate(() => { SCI.mark = (act, given) => (act.items || act.left).map(() => true); });
    S.strict = true; try { await reTry(T, L, 'wrong', false); } catch (e) { got = String(e.message); } S.strict = false;
    if (/^CAUGHT .*marked the wrong way/.test(got)) caught++; else fails.push(`CONTROL NOT CAUGHT: a wrong Science ${k} marked right (${got.slice(0, 120)})`);
  }
  { let T, L; for (const t of REC.TOPICS) for (const l of t.lessons) if (!T && !l.mix && l.cards.some(c => /^dg:/.test(c.qpic || ''))) { T = t; L = l; }
    await p.goto('about:blank'); await p.goto(`${BASE}/?fast=1&seed=7#/science/${T.id}`, { waitUntil: 'load' }); await sleep(300); await p.evaluate(h => { location.hash = h; }, `#/science/${T.id}/${L.id}/see`); await p.waitForSelector('#card', { visible: true, timeout: 8000 });
    for (let i = 0; i < L.cards.length && !(await p.$('.cfront img.sfig:not(.ghs)')); i++) { await p.evaluate(() => { document.querySelector('#card').click(); }); await sleep(500); await p.evaluate(() => { const n = document.querySelector('#next'); if (n && !n.hidden) n.click(); }); await sleep(500); }
    await p.evaluate(() => { const i = document.querySelector('.cfront img.sfig:not(.ghs)'); if (i) i.style.cssText = 'width:48px !important;height:48px !important'; });   // a box far too small for any diagram's words
    if ((await p.evaluate(fitCheck, { noScroll: true, dg: DG })).out.some(m => m.indexOf('the words on the diagram') >= 0)) caught++; else fails.push('CONTROL NOT CAUGHT: a diagram drawn too small to read'); sk++;
  }
  useSub('re');
  await p.close(); await server('/__reset', 'POST'); notes.push(`controls caught: ${caught} of ${total + 7 + sk}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await server('/__reset', 'POST');
  const browser = await puppeteer.launch({ headless: 'shell' });
  try {
    if (!process.env.ONLY || process.env.ONLY === 'controls') await controls(browser);
    if (process.env.ONLY === 'controls') SIZES.length = 0;
    for (let i = 0; i < SIZES.length; i++) await walk(browser, SIZES[i][0], SIZES[i][1], i === 0);
  } finally { await browser.close(); }
  const uniq = [...new Set(fails)], text = [`WALK ${uniq.length ? 'FAILED' : 'PASSED'}: ${uniq.length} faults`, ...uniq, '', ...notes].join('\n');
  fs.writeFileSync(path.join(OUT, 'report.txt'), text + '\n'); console.log(text.split('\n').slice(0, 110).join('\n'));
  process.exit(uniq.length ? 1 : 0);
})().catch(e => { console.error('walker crashed:', e); process.exit(2); });

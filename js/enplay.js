/* English: six games for learning a paragraph by heart, and the Memory test. window.ENPlay
   Read (the words light up), Order (build the chain of sentences), Bubbles (build each sentence), Spot it (find the wrong word),
   Fade and the Memory test (the words are hidden; she types the first letter of each, and spells the golden words).
   The words and the rules for each game are in js/en.js. Only the Memory test is saved. */
window.ENPlay = (function () {
  'use strict';
  const CONFIG = window.CONFIG, kit = window.Player.kit;
  const { esc, newSeed, reshake, dots, helpHtml } = kit;
  const SUBJECT = 'english';
  const reduce = () => !!FX.reduce;
  const NEXT = { read: 'order', order: 'bubbles', bubbles: 'spot', spot: 'fade', fade: 'quiz' };
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const STUCK = '<button class="btn soft small" id="stuck" type="button">Stuck? Show me</button>';
  const HELP = '<div class="help" id="help" hidden></div>';
  const ABC = 'abcdefghijklmnopqrstuvwxyz'.split('');

  function runner() { const me = kit.begin(); return { me, live: () => kit.live(me), stop: kit.stopAll }; }
  /* test hooks for the walk (local only) */
  const hook = (ctx, L, stage, o) => { if (CONFIG.local) window.__q = Object.assign({ subject: SUBJECT, topic: ctx.topic, lesson: L.id, stage }, o); };
  const want = v => { if (CONFIG.local) window.__answer = v; };

  const label = (ctx, s) => { const T = EN.TOPICS.find(t => t.id === ctx.topic); return (T && T.labels[s]) || s; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const firstTime = x => x === 0 ? 'None were' : x === 1 ? '1 was' : `${x} were`;
  const chip = s => `<p class="enpart"><span class="ic" aria-hidden="true">${s.ic}</span> ${esc(cap(s.part))}</p>`;
  const countHtml = (k, n, marks, text) => `<span>${text || `Sentence ${k + 1} of ${n}`}</span>${dots(marks, k, n)}`;

  /* one word of her paragraph; the letters sit in a bar so they can be hidden while the quotes and stops still show */
  function word(t, key, cls, typed) {
    const p = EN.split(t);
    if (!p.word) return `<span class="w${cls || ''}" data-w="${key}">${esc(t)}</span>`;
    const inner = typed ? `<i>${esc(p.word.slice(0, typed))}</i>${esc(p.word.slice(typed))}` : esc(p.word);
    return `<span class="w${cls || ''}" data-w="${key}">${esc(p.pre)}<b class="wb">${inner}</b>${esc(p.post)}</span>`;
  }

  function frame(host, theme, job, count, body, ctl) {
    host.className = 'sheet en ' + theme;
    host.innerHTML = `<div class="qhead long"><p class="job" id="job">${job}</p><div class="count" id="count">${count}</div></div>${body}<div class="enctl" id="ctl">${ctl}</div>`;
    window.scrollTo(0, 0);
    const $ = id => host.querySelector('#' + id);
    return { $, job: $('job'), count: $('count'), ctl: $('ctl') };
  }
  function openHelp(ui, steps, keepStuck) {
    const h = ui.$('help'), s = ui.$('stuck');
    if (h) { h.innerHTML = helpHtml(steps); h.hidden = false; }
    if (s && !keepStuck) s.hidden = true;
  }
  function closeHelp(ui) { const h = ui.$('help'), s = ui.$('stuck'); if (h) h.hidden = true; if (s) s.hidden = false; }
  const say = (ui, text, good) => { const s = ui.$('say'); if (s) { s.textContent = text; s.className = 'sub ' + (good ? 'good' : 'bad'); } };

  /* the six parts of the paragraph, with how each sentence starts */
  const recapList = L => `<ol class="enrecap">${L.sents.map(s => `<li><span class="ic" aria-hidden="true">${s.ic}</span><div><b>${esc(cap(s.part))}</b><span class="para">${esc(s.start)}</span></div></li>`).join('')}</ol>`;

  /* the card at the end of each game: what she did, then the next game */
  function endCard(host, L, ctx, stage, emoji, title, stats, extra) {
    const nx = NEXT[stage];
    host.className = 'sheet en ' + L.theme;
    host.innerHTML = `<div class="enend"><div class="enbig" aria-hidden="true">${emoji}</div><h2 class="job entitle" id="job">${title}</h2><p class="sub">${stats}</p>${extra || ''}
      <div class="stack"><a class="btn go" href="${ctx.base}/${nx}">Next: ${label(ctx, nx)}</a><a class="btn soft" href="${ctx.back}">Back to lessons</a></div></div>`;
    window.scrollTo(0, 0); ctx.done(stage); FX.chime('win'); FX.confetti();
    hook(ctx, L, stage, { done: true }); want(null);
  }

  /* ---------- Read: each sentence lights up word by word while she reads it out loud; then it hides and she says it from memory ---------- */
  function read(host, L, ctx) {
    const R = runner(), S = L.sents, n = S.length; let k = 0, timer = 0, tok = 0;
    const clear = () => { clearTimeout(timer); tok++; };
    const HELPS = ['Read the words out loud as they light up.', 'Tap Hide it and say the sentence without looking.', 'Tap Show me to check. Say it again if you missed a bit.'];
    const JOBS = { listen: 'Read it out loud as the words light up.', hide: 'Now say it from memory. Then tap Show me.', check: 'Did you get it all? If not, say it once more.' };
    function light(ui) {
      clear(); const my = tok, ws = [...ui.$('para').querySelectorAll('.w')];
      ws.forEach(w => w.classList.remove('lit', 'cur'));
      if (reduce()) { ws.forEach(w => w.classList.add('lit')); return; }
      let j = 0;
      const step = () => {
        if (!R.live() || my !== tok) return;
        if (j > 0) ws[j - 1].classList.remove('cur');
        if (j >= ws.length) return;
        const w = ws[j++]; w.classList.add('lit', 'cur');
        timer = setTimeout(step, 260 + 45 * w.textContent.length);
      };
      timer = setTimeout(step, 350);
    }
    function sentence(phase, helpOpen) {
      clear();
      const s = S[k], last = k === n - 1, cls = phase === 'hide' ? ' hid' : phase === 'check' ? ' lit' : '';
      const btns = phase === 'listen' ? '<div class="duo"><button class="btn soft" id="again" type="button">Play again</button><button class="btn go" id="hide" type="button">Hide it</button></div>'
        : phase === 'hide' ? '<button class="btn go" id="show" type="button">Show me</button>'
          : `<div class="duo"><button class="btn soft" id="again" type="button">Play again</button><button class="btn go" id="next" type="button">${last ? 'Finish' : 'Next sentence'}</button></div>`;
      const ui = frame(host, L.theme, JOBS[phase], countHtml(k, n, S.slice(0, k).map(() => true)),
        `${chip(s)}<p class="para enread" id="para">${s.toks.map((t, i) => word(t, k + ':' + i, cls)).join(' ')}</p>`,
        `${HELP}<div class="stack">${btns}${STUCK}</div>`);
      if (phase === 'listen') light(ui);
      if (helpOpen) openHelp(ui, HELPS);
      ui.ctl.onclick = e => {
        const b = e.target.closest('button'); if (!b || !R.live()) return;
        if (b.id === 'again') { FX.chime('tap'); if (phase === 'listen') light(ui); else sentence('listen'); }
        else if (b.id === 'hide') { FX.chime('tap'); sentence('hide'); }
        else if (b.id === 'show') { FX.chime('right'); sentence('check'); }
        else if (b.id === 'next') { FX.chime('place'); k++; if (k < n) sentence('listen'); else recap(); }
        else if (b.id === 'stuck') { if (phase === 'listen') { openHelp(ui, HELPS); light(ui); } else sentence('listen', true); }
      };
      hook(ctx, L, 'read', { phase, k }); want(phase === 'listen' ? '#hide' : phase === 'hide' ? '#show' : '#next');
    }
    function recap() {
      clear();
      frame(host, L.theme, `Your paragraph has ${NUM[n]} parts. Say how each one starts.`, `<span>All ${n} sentences read</span>`, recapList(L),
        `<div class="stack"><a class="btn go" href="${ctx.base}/order">Next: ${label(ctx, 'order')}</a><a class="btn soft" href="${ctx.back}">Back to lessons</a></div>`);
      ctx.done('read'); FX.chime('win'); FX.confetti();
      hook(ctx, L, 'read', { done: true }); want(null);
    }
    sentence('listen');
    return () => { clear(); kit.stopAll(); };
  }

  /* a card flies from the deck into its place in the chain */
  function fly(from, to, then) {
    if (reduce() || !to) return then();
    const a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), c = from.cloneNode(true);
    c.classList.add('enfly'); c.removeAttribute('data-k');
    Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(c); from.style.visibility = 'hidden'; void c.offsetWidth;
    c.style.transform = `translate(${z.left - a.left}px, ${z.top - a.top}px) scale(${Math.min(1, z.width / a.width)}, ${Math.min(1, z.height / a.height)})`;
    setTimeout(() => { c.remove(); then(); }, 430);
  }

  /* ---------- Order: the sentences are shuffled cards; she taps the one that comes next and it joins the chain ---------- */
  function order(host, L, ctx) {
    const R = runner(), S = L.sents, n = S.length, deal = EN.orderDeal(L, newSeed()), marks = []; let k = 0, miss = 0, helped = false, busy = false;
    function draw() {
      const placed = S.slice(0, k).map(s => `<li><span class="ic" aria-hidden="true">${s.ic}</span><div><span class="para">${esc(s.start)}</span><small>${esc(cap(s.part))}</small></div></li>`).join('');
      const deck = deal.filter(j => j >= k).map(j => `<button class="encard" data-k="${j}" type="button"><span class="para">${esc(S[j].start)}</span></button>`).join('');
      const ui = frame(host, L.theme, 'Tap the sentence that comes next.', countHtml(k, n, marks),
        `<ol class="enchain" id="chain">${placed}<li class="slot" id="slot"><span>${k + 1}</span><p class="sub bad" id="say" aria-live="polite"></p></li></ol><div class="endeck" id="deck">${deck}</div>`,
        `${HELP}${STUCK}`);
      const glow = () => { const c = ui.$('deck').querySelector(`[data-k="${k}"]`); if (c) { c.classList.remove('glow'); void c.offsetWidth; c.classList.add('glow'); } };
      ui.$('deck').onclick = e => {
        const b = e.target.closest('.encard'); if (!b || busy || !R.live()) return;
        if (+b.dataset.k === k) {
          marks.push(miss === 0 && !helped); FX.chime('right'); busy = true;
          fly(b, ui.$('slot'), () => { busy = false; if (!R.live()) return; k++; miss = 0; helped = false; if (k < n) draw(); else end(); });
          return;
        }
        miss++; reshake(b); FX.chime('wrong');
        if (miss === 1) say(ui, `Not that one. Next comes ${S[k].ic} ${S[k].part}.`);
        else { glow(); say(ui, `This card is ${S[k].ic} ${S[k].part}. Tap it.`); }
      };
      ui.$('stuck').onclick = () => { if (!R.live()) return; helped = true; glow(); openHelp(ui, ['Say the paragraph in your head from the start.', 'The glowing card comes next. Tap it.']); };
      const other = deal.find(j => j > k);
      hook(ctx, L, 'order', { k, wrong: other === undefined ? null : `.encard[data-k="${other}"]` }); want(`.encard[data-k="${k}"]`);
    }
    function end() {
      const x = marks.filter(Boolean).length;
      endCard(host, L, ctx, 'order', '🧩', 'All in order!', `You put ${n} sentences in order. ${firstTime(x)} right first time.`, recapList(L));
    }
    draw();
    return kit.stopAll;
  }

  /* ---------- Bubbles: she builds each sentence from three bubbles; only one of them can come next ---------- */
  function bubbles(host, L, ctx) {
    const R = runner(), S = L.sents, n = S.length, r = EN.rng(newSeed()), marks = []; let k = 0, streak = 0, best = 0;
    function sentence() {
      const s = S[k], cs = s.chunks; let ci = 0, miss = 0, helped = false, clean = true;
      const ui = frame(host, L.theme, 'Tap the bubble that comes next.', countHtml(k, n, marks),
        `<div class="enrow">${chip(s)}<span class="enstreak" id="streak" aria-label="Bubbles in a row">🔥 <b>${streak}</b> in a row</span></div>
        <p class="para enbuild" id="build"><span class="enslot" id="slot"></span></p><p class="sub bad" id="say" aria-live="polite"></p><div class="enbubs" id="bubs"></div>`,
        `${HELP}<div class="stack" id="btns">${STUCK}</div>`);
      const paintStreak = hot => {
        const el = ui.$('streak'); el.querySelector('b').textContent = streak;
        if (hot) { el.classList.remove('hot'); void el.offsetWidth; el.classList.add('hot'); FX.chime('hit'); FX.at(el, 26); }
      };
      const left = () => [...ui.$('bubs').querySelectorAll('.enbub:not(.out)')];
      const glowRight = () => { const b = ui.$('bubs').querySelector('[data-o="right"]'); if (b) { b.classList.remove('glow'); void b.offsetWidth; b.classList.add('glow'); } };
      function deal() {
        if (ci >= cs.length) return whole();
        closeHelp(ui);   // the help spoke about the last set of bubbles
        const B = EN.bubble(r, L, k, ci); miss = 0; helped = false;
        ui.$('bubs').innerHTML = B.opts.map((o, j) => `<button class="enbub" data-o="${j === B.right ? 'right' : j}" style="--d:${j}" type="button">${esc(o)}</button>`).join('');
        const w = ui.$('bubs').querySelector('.enbub:not([data-o="right"])');
        hook(ctx, L, 'bubbles', { k, ci, wrong: w ? `.enbub[data-o="${w.dataset.o}"]` : null }); want('.enbub[data-o="right"]');
      }
      function whole() {
        marks.push(clean);
        ui.job.textContent = 'Say the whole sentence out loud.';
        ui.count.innerHTML = countHtml(k, n, marks);
        ui.$('slot').remove(); ui.$('build').classList.add('whole'); ui.$('bubs').innerHTML = ''; say(ui, '');
        closeHelp(ui);
        ui.$('btns').innerHTML = `<button class="btn go" id="next" type="button">${k === n - 1 ? 'Finish' : 'Next sentence'}</button>`;
        ui.$('next').onclick = () => { if (!R.live()) return; FX.chime('place'); k++; if (k < n) sentence(); else end(); };
        hook(ctx, L, 'bubbles', { k, whole: true }); want('#next');
      }
      ui.$('bubs').onclick = e => {
        const b = e.target.closest('.enbub'); if (!b || b.disabled || !R.live()) return;
        if (b.dataset.o === 'right') {
          const piece = document.createElement('span'); piece.className = 'enchunk'; piece.textContent = cs[ci];
          const slot = ui.$('slot'); slot.parentNode.insertBefore(piece, slot); slot.parentNode.insertBefore(document.createTextNode(' '), slot);
          let hot = false;
          if (!miss && !helped) { streak++; best = Math.max(best, streak); hot = streak % 5 === 0; } FX.chime('place');
          paintStreak(hot); say(ui, ''); ci++; deal();
          return;
        }
        miss++; clean = false; streak = 0; paintStreak(false); reshake(b); b.classList.add('out'); b.disabled = true; FX.chime('wrong');
        if (left().length === 1) { glowRight(); say(ui, 'This one comes next. Tap it.'); } else say(ui, 'Not that one. Read your sentence so far.');
      };
      ui.$('stuck').onclick = () => {
        if (!R.live()) return;
        helped = true; clean = false; streak = 0; paintStreak(false);
        const w = left().find(x => x.dataset.o !== 'right');
        if (w) { w.classList.add('out'); w.disabled = true; } else glowRight();
        if (left().length === 1) glowRight();
        openHelp(ui, ['Read the sentence so far out loud.', 'One wrong bubble is crossed out. Which one fits next?']);
      };
      deal();
    }
    function end() {
      endCard(host, L, ctx, 'bubbles', '🫧', 'Sentence builder!', `You built all ${n} sentences.${best ? ` Your best streak was 🔥 ${best} ${best === 1 ? 'bubble' : 'bubbles'} in a row.` : ''}`);
    }
    sentence();
    return kit.stopAll;
  }

  /* ---------- Spot it: one sentence at a time as word tiles; most have one wrong word, some have none ---------- */
  function spot(host, L, ctx) {
    const R = runner(), S = L.sents, n = S.length, deal = EN.spotDeal(L, newSeed()), marks = []; let k = 0;
    function sentence() {
      const s = S[k], d = deal[k], real = d ? s.toks[d.i] : ''; let miss = 0, helped = false, over = false;
      const tiles = s.toks.map((t, i) => `<button class="entile" data-i="${i}" type="button">${esc(d && d.i === i ? d.fake : t)}</button>`).join('');
      const ui = frame(host, L.theme, 'One word might be wrong. Tap it, or tap Every word is right.', countHtml(k, n, marks),
        `${chip(s)}<div class="entiles" id="tiles">${tiles}</div><p class="sub bad" id="say" aria-live="polite"></p>`,
        `${HELP}<div class="stack" id="btns"><button class="btn soft" id="ok" type="button">Every word is right</button>${STUCK}</div>`);
      const fake = d ? ui.$('tiles').querySelector(`[data-i="${d.i}"]`) : null, realWord = d ? EN.split(real).word : '';
      const flip = (el, cls) => { el.classList.add('flip', cls); setTimeout(() => { el.textContent = real; }, reduce() ? 0 : 200); };
      const glow = el => { el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow'); };
      function finish(right) {
        over = true; marks.push(right);
        ui.$('tiles').querySelectorAll('.entile').forEach(b => { b.disabled = true; });
        ui.count.innerHTML = countHtml(k, n, marks); closeHelp(ui);
        ui.$('btns').innerHTML = `<button class="btn go" id="next" type="button">${k === n - 1 ? 'Finish' : 'Next sentence'}</button>`;
        ui.$('next').onclick = () => { if (!R.live()) return; FX.chime('place'); k++; if (k < n) sentence(); else end(); };
        hook(ctx, L, 'spot', { k, over: true }); want('#next');
      }
      function reveal() {
        if (d) { flip(fake, 'miss'); say(ui, `This word was wrong. It should say “${realWord}”.`); }
        else say(ui, 'Every word in this one is right.');
        finish(false);
      }
      ui.$('tiles').onclick = e => {
        const b = e.target.closest('.entile'); if (!b || over || !R.live()) return;
        if (d && +b.dataset.i === d.i) { flip(b, 'ok'); FX.chime('right'); FX.at(b, 16); say(ui, `Yes! It should say “${realWord}”.`, true); finish(!miss && !helped); return; }
        miss++; reshake(b); FX.chime('wrong');
        if (miss >= 2) reveal(); else say(ui, 'That word is right. Look again.');
      };
      ui.$('ok').onclick = () => {
        if (over || !R.live()) return;
        if (!d) { FX.chime('right'); say(ui, 'Yes! Every word is right.', true); finish(!miss && !helped); return; }
        miss++; reshake(ui.$('ok')); FX.chime('wrong');
        if (miss >= 2) reveal(); else say(ui, 'One word is wrong. Find it.');
      };
      ui.$('stuck').onclick = () => {
        if (over || !R.live()) return;
        helped = true; glow(d ? fake : ui.$('ok'));
        openHelp(ui, ['Say this sentence in your head the way you learned it.', d ? 'The glowing word is wrong. Tap it.' : 'Every word is right here. Tap the glowing button.']);
      };
      const goodTile = d ? s.toks.findIndex((t, i) => i !== d.i) : 0;
      hook(ctx, L, 'spot', { k, fake: !!d, wrong: d ? '#ok' : '.entile[data-i="0"]', wrong2: `.entile[data-i="${goodTile}"]` });
      want(d ? `.entile[data-i="${d.i}"]` : '#ok');
    }
    function end() {
      const x = marks.filter(Boolean).length;
      endCard(host, L, ctx, 'spot', '🔎', 'Sharp eyes!', `You checked all ${n} sentences. ${firstTime(x)} right first time.`);
    }
    sentence();
    return kit.stopAll;
  }

  /* ---------- Fade and the Memory test: the paragraph with words hidden as bars ----------
     She types the first letter of the glowing word on the pad or a keyboard. A golden word is spelled in full.
     Two wrong letters, or Stuck, shows the word in orange: it does not count as right first time. */
  function typer(host, R, ctx, L, stage, b, hide, countText, onDone) {
    const S = b.sents, n = S.length, order = [], res = {}, helpedAt = {}, firstAt = {}, lastAt = {};
    S.forEach((s, k) => s.toks.forEach((t, i) => { if (hide.has(k + ':' + i)) order.push([k, i]); }));
    let p = 0, typed = 0, misses = 0, helped = false, off = false, helpOpen = false;
    const isGold = (k, i) => S[k].gold.indexOf(i) >= 0;
    const cls = (k, i) => {
      const key = k + ':' + i; if (!hide.has(key)) return '';
      const g = isGold(k, i) ? ' gold' : '';
      if (res[key]) return ' shown ' + res[key] + g;
      return ' hid' + g + (order[p] && order[p][0] === k && order[p][1] === i ? ' now' : '');
    };
    host.className = 'sheet en ' + b.theme;
    host.innerHTML = `<div class="qhead long"><div class="count" id="count"></div></div><div class="enprog" aria-hidden="true"><i id="prog"></i></div>
      <div class="para enfull" id="para">${S.map((s, k) => `<p class="ensent" data-k="${k}"><span class="ic" aria-hidden="true">${s.ic}</span> ${s.toks.map((t, i) => word(t, k + ':' + i, cls(k, i))).join(' ')}</p>`).join('')}</div>
      <div class="endock" id="ctl"><p class="job" id="job"></p><p class="sub bad" id="say" aria-live="polite"></p>${HELP}
        <div class="enpad" id="pad">${ABC.map(c => `<button class="key enkey" data-c="${c}" type="button">${c.toUpperCase()}</button>`).join('')}<button class="key enkey enstuck" id="stuck" type="button">Stuck? <span class="nw">Show me</span></button></div></div>`;
    window.scrollTo(0, 0);
    const $ = id => host.querySelector('#' + id), ui = { $, ctl: $('ctl'), job: $('job'), count: $('count') };
    const el = (k, i) => $('para').querySelector(`[data-w="${k}:${i}"]`);
    const paint = (k, i) => { const e = el(k, i); if (e) e.outerHTML = word(S[k].toks[i], k + ':' + i, cls(k, i), order[p] && order[p][0] === k && order[p][1] === i ? typed : 0); };
    const sentOk = k => order.every(([a, i]) => a !== k || res[a + ':' + i] === 'ok');
    const sentDone = k => order.every(([a, i]) => a !== k || res[a + ':' + i]);
    const marks = () => { const m = []; for (let j = 0; j < n; j++) { if (!sentDone(j)) break; m.push(sentOk(j)); } return m; };

    function keepInView(e) {
      if (!e) return;
      const r = e.getBoundingClientRect(), dock = ui.ctl.getBoundingClientRect(), room = Math.min(window.innerHeight, dock.top);
      if (r.top < 70 || r.bottom > room - 10) window.scrollBy({ top: r.top - Math.max(60, room / 2 - r.height / 2), behavior: reduce() ? 'auto' : 'smooth' });
    }
    function focus() {
      $('prog').style.width = (order.length ? 100 * p / order.length : 100) + '%';
      if (p >= order.length) return finish();
      const [k, i] = order[p], g = isGold(k, i), key = k + ':' + i, need = EN.letters(S[k].toks[i]);
      if (!firstAt[k]) firstAt[k] = Date.now();
      paint(k, i);
      ui.job.textContent = g ? '⭐ Spell the whole golden word.' : 'Type the first letter of the glowing word.';
      ui.count.innerHTML = countHtml(k, n, marks(), countText(k));
      keepInView(el(k, i));
      const rest = g ? need.slice(typed) : need.charAt(0), nx = rest.charAt(0);
      hook(ctx, L, stage, { typing: true, key, block: b.id, gold: g, wrong: 'qzxjkvw'.split('').find(c => c !== nx) });
      want(rest);
    }
    function resolve(r, byHelp) {
      const [k, i] = order[p], key = k + ':' + i;
      res[key] = r; if (byHelp) helpedAt[k] = true; lastAt[k] = Date.now();
      p++; typed = 0; misses = 0; helped = false;
      paint(k, i);
      const e = el(k, i);
      if (r === 'ok' && isGold(k, i)) { FX.chime('right'); FX.at(e, 22); } else FX.chime(r === 'ok' ? 'place' : 'wrong');
      if (helpOpen && !byHelp && r === 'ok') { $('help').hidden = true; helpOpen = false; }
      focus();
    }
    function press(c) {
      if (off || p >= order.length || !R.live()) return;
      const [k, i] = order[p], t = S[k].toks[i], g = isGold(k, i), need = EN.letters(t), nx = g ? need.charAt(typed) : need.charAt(0);
      const key = $('pad').querySelector(`[data-c="${c}"]`);
      if (key) { key.classList.remove('hit'); void key.offsetWidth; key.classList.add('hit'); }
      if (c === nx) {
        say(ui, '');
        if (g && typed + 1 < need.length) { typed++; FX.chime('tap'); paint(k, i); want(need.slice(typed)); return; }
        resolve(misses === 0 && !helped ? 'ok' : 'miss');
        return;
      }
      misses++; FX.chime('wrong'); reshake(el(k, i) || $('para'));
      if (misses >= 2) { say(ui, `It was “${EN.split(t).word}”. Keep going.`); resolve('miss'); }
      else say(ui, 'Not that letter. Try again.');
    }
    function stuck() {
      if (off || p >= order.length || !R.live()) return;
      const [k, i] = order[p];
      say(ui, `It was “${EN.split(S[k].toks[i]).word}”.`);
      resolve('miss', true);
      const nx = order[p], g = nx && isGold(nx[0], nx[1]);
      openHelp(ui, ['Say the sentence from its start in your head.', g ? 'Spell the golden word one letter at a time.' : 'Type the first letter of the next word.', 'We showed you this word, so it does not count as right first time.'], true);
      helpOpen = true;
    }
    $('pad').onclick = e => { const k = e.target.closest('button'); if (!k) return; if (k.id === 'stuck') stuck(); else if (k.dataset.c) press(k.dataset.c); };
    const onKey = e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const c = (e.key || '').toLowerCase();
      if (/^[a-z]$/.test(c)) { e.preventDefault(); press(c); }
    };
    document.addEventListener('keydown', onKey);
    const stopKeys = () => { off = true; document.removeEventListener('keydown', onKey); kit.drop(stopKeys); };
    kit.hold(stopKeys);

    function finish() {
      stopKeys();
      const sents = S.map((s, k) => {
        const mine = order.filter(([a]) => a === k), missed = mine.filter(([a, i]) => res[a + ':' + i] !== 'ok').map(([a, i]) => i);
        return { k, total: mine.length, ok: mine.length - missed.length, missed, helped: !!helpedAt[k], ms: firstAt[k] ? (lastAt[k] || Date.now()) - firstAt[k] : 0 };
      });
      const words = order.map(([k, i]) => res[k + ':' + i] === 'ok');
      ui.count.innerHTML = countHtml(n, n, marks(), countText(n - 1));
      onDone({ ui, sents, words, ok: words.filter(Boolean).length, total: words.length });
    }
    focus();
  }
  /* between rounds, and between paragraphs in All three: the dock shows how it went and one button */
  function pause(ui, ctx, L, stage, job, sub, btn, go) {
    ui.ctl.innerHTML = `<p class="job" id="job">${job}</p><p class="sub">${sub}</p><button class="btn go" id="go" type="button">${btn}</button>`;
    ui.ctl.querySelector('#go').onclick = go;
    FX.chime('win'); FX.at(ui.ctl.querySelector('#go'), 30);
    hook(ctx, L, stage, { pause: true }); want('#go');
  }

  function fade(host, L, ctx) {
    const R = runner(), sets = EN.fadeSets(L, newSeed()), b = L.blocks[0];
    function round(j) {
      typer(host, R, ctx, L, 'fade', b, new Set(sets[j]), k => `Round ${j + 1} of 2: sentence ${k + 1} of ${b.sents.length}`, st => {
        if (!R.live()) return;
        if (j === 0) pause(st.ui, ctx, L, 'fade', 'Round 1 done! Round 2 hides even more.', `${st.ok} of ${st.total} words right first time.`, 'Start round 2', () => { if (R.live()) round(1); });
        else endCard(host, L, ctx, 'fade', st.ok === st.total ? '✨' : '🌫️', 'Fading fast!', `Round 2: ${st.ok} of ${st.total} words right first time.`);
      });
    }
    round(0);
    return kit.stopAll;
  }

  /* ---------- Memory test: every word hidden. Saved, with one line per sentence for Dad ---------- */
  function quiz(host, L, ctx) {
    const R = runner(), B = L.blocks, all = B.length > 1, startedAt = Date.now(), marks = [], detail = [], review = [];
    const T = EN.TOPICS.find(t => t.id === ctx.topic), ls = T.lessons, at = ls.findIndex(l => l.id === L.id), nextL = ls[at + 1];
    function block(j) {
      const b = B[j];
      typer(host, R, ctx, L, 'quiz', b, new Set(EN.testSet(b)), k => all ? `${b.name}: sentence ${k + 1} of ${b.sents.length}` : `Sentence ${k + 1} of ${b.sents.length}`, st => {
        if (!R.live()) return;
        st.words.forEach(m => marks.push(m));
        st.sents.forEach(x => {
          const s = b.sents[x.k], where = `${b.name}, sentence ${x.k + 1} (${s.ic} ${s.part})`, gone = x.missed.map(i => EN.split(s.toks[i]).word);
          detail.push({ n: detail.length + 1, kind: 'english', topic: ctx.topic, lesson: b.id, lessonTitle: b.title, prompt: where,
            given: gone.length ? `${x.ok} of ${x.total} right first time; missed: ${gone.join(', ')}` : `${x.total} of ${x.total} right first time`,
            correct: s.t, right: !gone.length, slip: 'english', ms: x.ms, helped: x.helped });
          if (gone.length) review.push(`<li class="n"><span class="m">${x.k + 1}</span><div><span class="para">${s.toks.map((t, i) => x.missed.indexOf(i) >= 0 ? `<mark>${esc(t)}</mark>` : esc(t)).join(' ')}</span><small>${esc(where)}</small></div></li>`);
        });
        if (j < B.length - 1) pause(st.ui, ctx, L, 'quiz', `${b.name} done! Next: ${B[j + 1].name}.`, `${st.ok} of ${st.total} words right first time.`, 'Next paragraph', () => { if (R.live()) block(j + 1); });
        else result();
      });
    }
    function result() {
      const nextLink = !nextL ? '' : nextL.parts ? `<a class="btn go" href="${ctx.back}/${nextL.id}/quiz">Next: ${esc(nextL.title)}</a>` : `<a class="btn go" href="${ctx.back}/${nextL.id}/read">Next: ${esc(nextL.title)}</a>`;
      kit.result(host, L, ctx, R.me, { subject: SUBJECT, topic: ctx.topic, back: ctx.back, marks, detail, startedAt, review,
        allRight: 'Every word right first time!', againLabel: 'Try again', again: () => quiz(host, L, ctx), extra: () => nextLink });
      host.classList.add('en', L.theme);
      const sc = host.querySelector('.score'), secs = Math.round((Date.now() - startedAt) / 1000), m = Math.floor(secs / 60), s = secs % 60;
      if (sc) {
        sc.textContent = `${marks.filter(Boolean).length} of ${marks.length} words right first time`; sc.classList.add('enscore');
        sc.insertAdjacentHTML('afterend', `<p class="entime">Time: ${m ? `${m} min ${String(s).padStart(2, '0')} s` : `${s} s`}</p>`);
      }
      hook(ctx, L, 'quiz', { done: true }); want(null);
    }
    block(0);
    return kit.stopAll;
  }

  return { read, order, bubbles, spot, fade, quiz };
})();

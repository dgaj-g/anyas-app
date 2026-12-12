/* RE and Science screens. See it = cards she turns over. Try it = put in order, match, sort into boxes, missing word.
   Quiz = pick an answer; the first tap counts, and the score is saved. window.REPlay, window.SCIPlay and window.FRPlay
   The facts and the marking live in js/re.js and js/sci.js (the same shape). Nothing on these screens is marked until she has placed everything. */
(function () {
 function makePlay(RE, SUBJECT) {
  const CONFIG = window.CONFIG, FX = window.FX, kit = window.Player.kit;
  const { esc, newSeed, reshake, dots, helpHtml } = kit;
  const STUCK = '<button class="btn soft small" id="stuck" type="button">Stuck? Show me</button>';
  const LETTERS = 'ABCDEFGH';
  /* A picture: 'ghs:<name>' is a hazard symbol, 'dg:<name>' a science diagram, anything else an emoji. alt is empty so a picture never says its own answer. */
  const PIC = /^(ghs|dg|he|geo):([a-z0-9-]+)$/;   // 'geo:<name>' is a Geography map
  /* HE: 'he:pie' is the Eatwell pie drawn here from HE.PIE (no slice size is ever shown as a number); 'he:pie-N' greys every slice but N and marks it "?". Other he: pictures are ARASAAC pictograms. */
  const pieSrc = ask => { const G = (window.HE && window.HE.PIE) || [], cx = 300, cy = 215, R = 150; let a = -90 - (G.length ? G[0].share : 0) * 3.6, out = '';
    const pt = (deg, r) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];
    /* drawn clockwise in her sheet's order: fruit and veg (ending at the top), starchy, oils, dairy, proteins */
    [0, 1, 4, 3, 2].filter(i => G[i]).forEach(i => { const g = G[i], b = a + g.share * 3.6, [x1, y1] = pt(a, R), [x2, y2] = pt(b, R), mid = (a + b) / 2;
      out += `<path d="M${cx} ${cy}L${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 ${g.share > 50 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z" fill="${ask < 0 || ask === i ? g.colour : '#e3e0ea'}" stroke="#fff" stroke-width="4"/>`;
      if (ask === i) { const big = g.share > 20, [tx2, ty2] = pt(mid, big ? R * .58 : R + 40), [lx, ly] = pt(mid, R * .8);
        if (!big) out += `<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${tx2.toFixed(1)}" y2="${ty2.toFixed(1)}" stroke="#2a1150" stroke-width="3"/>`;
        out += `<circle cx="${tx2.toFixed(1)}" cy="${ty2.toFixed(1)}" r="26" fill="#2a1150"/><text x="${tx2.toFixed(1)}" y="${(ty2 + 11).toFixed(1)}" text-anchor="middle" font-family="Quicksand,sans-serif" font-weight="700" font-size="32" fill="#fff">?</text>`; }
      a = b; });
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 430">${out}</svg>`); };
  const picSrc = m => m[1] === 'geo' ? `img/geo/${m[2]}.svg` : m[1] === 'he' ? (/^pie(-[0-4])?$/.test(m[2]) ? pieSrc(m[2] === 'pie' ? -1 : +m[2].slice(4)) : `img/he/${m[2]}.png`) : `img/${m[1] === 'ghs' ? 'ghs' : 'sci'}/${m[2]}.svg`;
  /* French, Irish and Spanish: words in “…” are marked as that language, and a hyphenated word (dix-sept, t-ainm) never breaks at its hyphen. RE and Science text is only escaped. */
  const LANG = { french: 'fr', irish: 'ga', spanish: 'es' }[SUBJECT] || '';
  const KEYS = RE.KEYS || ['á', 'é', 'í', 'ó', 'ú'], TONGUE = RE.NAME || 'Irish';   // the accent buttons and the language's name for Spell it
  const tx = s => LANG ? esc(s || '').replace(/“([^”]+)”/g, `“<span lang="${LANG}">$1</span>”`).replace(/([^\s“”<>?.,!]+-[^\s“”<>?.,!]+)/g, '<span class="nw">$1</span>') : esc(s || '');
  const art = (p, cls) => { const m = PIC.exec(p || ''); return m ? `<img class="${cls}${m[1] === 'ghs' ? ' ghs' : ''}" src="${picSrc(m)}" alt="" draggable="false">` : tx(p || ''); };
  const isArt = p => PIC.test(p || '');
  /* a picture on its white plate: a hazard symbol keeps its size; a diagram's plate takes the room the screen has free */
  const plate = p => `<span class="splate ${/^ghs:/.test(p) || (/^he:/.test(p) && !/^he:pie/.test(p)) ? 'gh' : 'dg'}">${art(p, 'sfig')}</span>`;

  function runner() { const me = kit.begin(); return { me, live: () => kit.live(me), stop: kit.stopAll }; }
  /* for the walk gate: what is on the screen, and what the right move is */
  const hook = (ctx, L, stage, o) => { if (CONFIG.local) window.__q = Object.assign({ subject: SUBJECT, topic: ctx.topic, lesson: L.id, stage }, o); };
  const want = v => { if (CONFIG.local) window.__answer = v; };

  function frame(host, job, label, dotHtml, left) {
    host.className = 'sheet';
    host.innerHTML = `<div class="qhead long"><p class="job" id="job">${esc(job)}</p><div class="count" id="count"><span>${label}</span>${dotHtml}</div></div>
      <div class="split resplit"><div id="pic">${left}</div><div id="ctl"></div></div>`;
    window.scrollTo(0, 0);
    const $ = id => host.querySelector('#' + id);
    return { ctl: $('ctl'), pic: $('pic'), job: $('job'), count: $('count') };
  }
  function openHelp(ui, steps) {
    const h = ui.ctl.querySelector('#help'), s = ui.ctl.querySelector('#stuck'); if (!h || !h.hidden) return;
    h.innerHTML = helpHtml(steps); h.hidden = false; if (s) s.hidden = true;
  }
  const say = (ui, text) => { const s = ui.ctl.querySelector('#say'); if (s) { s.textContent = text; s.className = 'sub bad'; } };
  const are = n => (n === 1 ? 'is' : 'are');

  /* ---------- See it: one card at a time. The front asks. She turns it over to see the answer. ---------- */
  function see(host, L, ctx) {
    const R = runner(), cards = L.cards, n = cards.length; let i = 0;
    function show() {
      const c = cards[i]; let turned = false;
      const ui = frame(host, RE.SAY.front, `Card ${i + 1} of ${n}`, dots(Array(i).fill(true), i, n),
        `<div class="recard" id="card" role="button" tabindex="0" aria-label="Turn the card over">
          <div class="face cfront">${c.note ? `<p class="frnote" lang="${LANG}">${tx(c.note)}</p>` : c.qpic ? plate(c.qpic) : '<i class="qm" aria-hidden="true">?</i>'}<span class="rq">${tx(c.q)}</span></div>
          <div class="face cback" aria-hidden="true">${isArt(c.pic) ? plate(c.pic) : `<span class="repic" aria-hidden="true">${esc(c.pic || '')}</span>`}<span class="ra">${tx(c.a)}</span>${c.hook ? `<span class="rhook">${tx(c.hook)}</span>` : ''}</div></div>`);
      ui.ctl.innerHTML = `<div class="help" id="help" hidden></div><button class="btn go" id="next" type="button" hidden>Next</button>${STUCK}`;
      const card = ui.pic.querySelector('#card'), next = ui.ctl.querySelector('#next'), stuck = ui.ctl.querySelector('#stuck'), help = ui.ctl.querySelector('#help');
      const turn = () => {
        if (!R.live()) return;
        const on = card.classList.toggle('flip'); FX.chime(on ? 'place' : 'tap');
        ui.job.textContent = on ? RE.SAY.back : RE.SAY.front;
        card.querySelector('.cback').setAttribute('aria-hidden', on ? 'false' : 'true'); card.querySelector('.cfront').setAttribute('aria-hidden', on ? 'true' : 'false');
        if (on && !turned) { turned = true; next.hidden = false; stuck.hidden = true; help.hidden = true; hook(ctx, L, 'see', { i, n, turned: true }); }
      };
      card.onclick = turn;
      card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } };
      stuck.onclick = () => { if (R.live()) openHelp(ui, RE.HELP.see); };
      next.onclick = () => { if (!R.live()) return; i++; if (i < n) show(); else end(); };
      hook(ctx, L, 'see', { i, n, turned: false }); want('card');
    }
    function end() {
      ctx.done('see');
      const ui = frame(host, RE.SAY.seeEnd, `Card ${n} of ${n}`, dots(Array(n).fill(true), -1, n),
        `<div class="repack" aria-hidden="true">${cards.map((c, k) => `<span style="--i:${k}">${/^(dg|he):/.test(c.pic || '') ? esc((RE.topic && RE.topic(ctx.topic) || {}).icon || '') : art(c.pic, '')}</span>`).join('')}</div>`);
      ui.ctl.innerHTML = `<div class="stack"><a class="btn go" href="${ctx.base}/try">Go to Try it</a><button class="btn soft" id="again" type="button">Do this again</button></div>`;
      hook(ctx, L, 'see', { i: n, n, done: true }); want(null);
      FX.chime('win'); FX.at(ui.pic, 34);
      ui.ctl.querySelector('#again').onclick = () => { if (R.live()) { i = 0; show(); } };
    }
    show();
    return R.stop;
  }

  /* ---------- Try it: two or three activities. She places everything, then checks. Wrong ones come back to her. ---------- */
  function tryIt(host, L, ctx) {
    const R = runner(), acts = RE.trySet(L, newSeed()), m = acts.length, done = []; let a = 0;
    const label = () => `Activity ${a + 1} of ${m}`;
    const head = (act, left) => frame(host, act.job, label(), dots(done, a, m), left);
    const helpFor = act => RE.HELP[act.kind].concat(act.clue);
    const tell = (act, o) => hook(ctx, L, 'try', Object.assign({ i: a, n: m, kind: act.kind }, o));
    const CTL = `<div class="help" id="help" hidden></div><p class="sub" id="say" aria-live="polite"></p><div class="duo">${STUCK}<button class="btn" id="check" type="button" disabled>Check</button></div>`;
    function won(ui, act, text) {
      ui.count.innerHTML = `<span>${label()}</span>${dots(done.concat(true), -1, m)}`;
      ui.ctl.innerHTML = `<p class="verdict good">Yes! ${text}</p><button class="btn go" id="next" type="button">${a + 1 < m ? 'Next one' : 'Start the quiz'}</button>`;
      tell(act, { done: true }); want(null);
      FX.chime('right'); FX.at(ui.pic, 26);
      ui.ctl.querySelector('#next').onclick = () => {
        if (!R.live()) return;
        done.push(true); a++;
        if (a < m) play(); else { ctx.done('try'); location.hash = ctx.base + '/quiz'; }
      };
    }

    /* Put in order: each tap gives the next free number. A tap on a numbered one takes its number away. */
    function order(act) {
      const n = act.items.length, pos = Array(n).fill(null), lock = Array(n).fill(false); let fails = 0, over = false;
      const ui = head(act, `<ol class="retiles" id="tiles">${act.items.map(it => `<li><button class="tile" type="button" data-k="${it.k}"><i class="badge"></i><span>${art(it.text, 'mpic')}</span></button></li>`).join('')}</ol>`);
      ui.ctl.innerHTML = CTL;
      const check = ui.ctl.querySelector('#check'), tile = k => ui.pic.querySelector(`.tile[data-k="${k}"]`);
      const paint = () => {
        ui.pic.querySelectorAll('.tile').forEach(b => {
          const i = pos.indexOf(+b.dataset.k), fixed = i >= 0 && lock[i];
          b.className = 'tile' + (i >= 0 ? ' on' : '') + (fixed ? ' yes' : ''); b.disabled = fixed; b.querySelector('.badge').textContent = i >= 0 ? i + 1 : '';
        });
        check.disabled = pos.indexOf(null) >= 0;
      };
      ui.pic.onclick = e => {
        const b = e.target.closest('.tile'); if (!b || over || !R.live()) return;
        const k = +b.dataset.k, i = pos.indexOf(k);
        if (i >= 0) { if (lock[i]) return; pos[i] = null; FX.chime('tap'); } else { pos[pos.indexOf(null)] = k; FX.chime('place'); }
        say(ui, ''); paint();
      };
      ui.ctl.onclick = e => {
        const b = e.target.closest('button'); if (!b || over || !R.live()) return;
        if (b.id === 'stuck') return openHelp(ui, helpFor(act));
        if (b.id !== 'check' || b.disabled) return;
        const res = RE.mark(act, pos), right = res.filter(Boolean).length;
        if (right === n) {
          over = true; lock.fill(true);
          const ol = ui.pic.querySelector('#tiles'); pos.forEach(k => ol.appendChild(tile(k).parentNode));   // shown in the right order, to read back
          paint(); return won(ui, act, 'That is the right order.');
        }
        fails++; FX.chime('wrong');
        res.forEach((ok, i) => { if (ok) lock[i] = true; else { reshake(tile(pos[i])); pos[i] = null; } });
        paint(); say(ui, right ? `${right} of ${n} ${are(right)} right. Tap the others again.` : 'None are right yet. Tap them in order again.');
        if (fails >= 2) openHelp(ui, helpFor(act));
      };
      paint(); tell(act, {}); want(act.items.map((x, i) => i));
    }

    /* Match: tap one, then its partner on the other side. A tap on a joined one breaks the pair. */
    function match(act) {
      const n = act.left.length, join = {}, lock = {}; let sel = null, fails = 0, over = false;
      const ui = head(act, `<div class="rematch" id="pairs">${act.left.map((l, i) => `<button class="ml" type="button" data-k="${l.k}"><i class="badge">${LETTERS[l.k]}</i><span>${art(l.text, 'mpic')}</span></button>
        <button class="mr" type="button" data-k="${act.right[i].k}"><i class="badge"></i><span>${art(act.right[i].text, 'mpic')}</span></button>`).join('')}</div>`);
      ui.ctl.innerHTML = CTL;
      const check = ui.ctl.querySelector('#check'), box = ui.pic.querySelector('#pairs');
      const el = (side, k) => box.querySelector(`.m${side}[data-k="${k}"]`);
      const leftOf = rk => { for (const l in join) if (join[l] === rk) return +l; return null; };
      const paint = () => {
        box.querySelectorAll('.ml, .mr').forEach(b => {
          const side = b.classList.contains('ml') ? 'l' : 'r', k = +b.dataset.k, l = side === 'l' ? (join[k] != null ? k : null) : leftOf(k), fixed = l != null && !!lock[l];
          b.className = 'm' + side + (l != null ? ' on p' + l : '') + (fixed ? ' yes' : '') + (sel && sel.side === side && sel.k === k ? ' sel' : '');
          b.disabled = fixed; if (side === 'r') b.querySelector('.badge').textContent = l != null ? LETTERS[l] : '';
        });
        check.disabled = Object.keys(join).length < n;
      };
      box.onclick = e => {
        const b = e.target.closest('.ml, .mr'); if (!b || b.disabled || over || !R.live()) return;
        const side = b.classList.contains('ml') ? 'l' : 'r', k = +b.dataset.k, l = side === 'l' ? (join[k] != null ? k : null) : leftOf(k);
        if (l != null) { delete join[l]; sel = null; FX.chime('tap'); }
        else if (sel && sel.side !== side) { join[side === 'l' ? k : sel.k] = side === 'l' ? sel.k : k; sel = null; FX.chime('place'); }
        else { sel = sel && sel.side === side && sel.k === k ? null : { side, k }; FX.chime('tap'); }
        say(ui, ''); paint();
      };
      ui.ctl.onclick = e => {
        const b = e.target.closest('button'); if (!b || over || !R.live()) return;
        if (b.id === 'stuck') return openHelp(ui, helpFor(act));
        if (b.id !== 'check' || b.disabled) return;
        const res = RE.mark(act, join), right = res.filter(Boolean).length;
        if (right === n) {
          over = true; sel = null;
          act.left.forEach(l => { lock[l.k] = true; box.appendChild(el('l', l.k)); box.appendChild(el('r', l.k)); });   // partners side by side, to read back
          paint(); return won(ui, act, 'Every pair is right.');
        }
        fails++; sel = null; FX.chime('wrong');
        act.left.forEach((l, i) => { if (res[i]) lock[l.k] = true; else { reshake(el('l', l.k)); reshake(el('r', join[l.k])); delete join[l.k]; } });
        paint(); say(ui, right ? `${right} of ${n} ${are(right)} right. Join the others again.` : 'None are right yet. Join them again.');
        if (fails >= 2) openHelp(ui, helpFor(act));
      };
      paint(); tell(act, {}); want('pairs');
    }

    /* Sort into boxes, and the missing word: one at a time, no marks until the last one is placed. Wrong ones come round again. */
    function place(act) {
      const gap = act.kind === 'gap', n = act.items.length, given = Array(n).fill(null), tried = act.items.map(() => []);
      let queue = act.items.map((x, i) => i), qi = 0, fails = 0, open = false;
      const textOf = (it, word) => gap ? tx(it.text).replace(word != null && /[.?!…]$/.test(word) ? '___.' : '___', word == null ? '<b class="blank"></b>' : `<b class="blank yes">${tx(word)}</b>`) : tx(it.text);   /* a filled answer that ends in its own stop or question mark takes the place of the line's full stop */
      const cols = bins => 'n' + bins.length + (bins.length === 3 && bins.some(b => b.length > 10) ? ' tall' : '');
      function show() {
        const idx = queue[qi], it = act.items[idx];
        const ui = head(act, `<div class="reitem" id="item"><span class="rn">${qi + 1} of ${queue.length}</span><p class="rtext">${textOf(it)}</p></div>`);
        ui.ctl.innerHTML = `<div class="help" id="help" hidden></div>
          <div class="rebins ${cols(it.bins)}" id="bins">${it.bins.map((b, k) => { const x = tried[idx].indexOf(k) >= 0;
            return `<button class="btn soft opt words bin${x ? ' no' : ''}" type="button" data-b="${k}"${x ? ' disabled' : ''}>${tx(b)}</button>`; }).join('')}</div>
          <div class="duo"><button class="btn soft small" id="undo" type="button"${qi ? '' : ' hidden'}>Go back one</button>${STUCK}</div>`;
        if (open || fails >= 2) openHelp(ui, helpFor(act));
        tell(act, { item: qi, items: queue.length }); want(it.right);
        ui.ctl.onclick = e => {
          const b = e.target.closest('button'); if (!b || !R.live()) return;
          if (b.id === 'stuck') { open = true; return openHelp(ui, helpFor(act)); }
          if (b.id === 'undo') { if (qi) { qi--; given[queue[qi]] = null; FX.chime('tap'); show(); } return; }
          if (b.dataset.b == null || b.disabled) return;
          given[idx] = +b.dataset.b; FX.chime('place'); qi++;
          if (qi < queue.length) show(); else marks();
        };
      }
      function marks() {
        const res = RE.mark(act, given), wrong = queue.filter(i => !res[i]), right = n - wrong.length;
        if (!wrong.length) return finish();
        fails++; wrong.forEach(i => { tried[i].push(given[i]); given[i] = null; });   // the box she tried is crossed out when it comes round again
        const ui = head(act, `<div class="reitem" id="item"><p class="rbig">${right} of ${n}</p><div class="retally" role="img" aria-label="${right} right, ${wrong.length} wrong">${res.map(ok => `<i class="${ok ? 'y' : 'n'}">${ok ? '✓' : '✗'}</i>`).join('')}</div></div>`);
        ui.ctl.innerHTML = `<p class="verdict bad">${right ? `${right} of ${n} ${are(right)} right.` : 'None are right yet.'}</p>
          <button class="btn go" id="next" type="button">${wrong.length === 1 ? (right ? 'Try the other one again' : 'Try it again') : right ? `Try the other ${wrong.length} again` : 'Try them again'}</button>`;
        tell(act, { marks: true, wrong: wrong.length }); want(null);
        FX.chime('wrong'); reshake(ui.pic.querySelector('#item'));
        ui.ctl.querySelector('#next').onclick = () => { if (!R.live()) return; queue = wrong; qi = 0; show(); };
      }
      function finish() {
        const left = gap ? `<ul class="redone">${act.items.map(it => `<li>${textOf(it, it.bins[it.right])}</li>`).join('')}</ul>`
          : `<dl class="regroups g${act.bins.length}">${act.bins.map((b, k) => `<div><dt>${esc(b)}</dt>${act.items.filter(it => it.right === k).map(it => `<dd${it.not ? ' class="not"' : ''}>${esc(it.text)}</dd>`).join('')}</div>`).join('')}</dl>`;
        won(head(act, left), act, 'Every one is right.');
      }
      show();
    }
    /* Spell it: she types the Irish or Spanish, one at a time. Accent buttons (á é í ó ú, and ñ for Spanish) put the letter where the cursor is. No marks until the last one is typed.
       A wrong one comes round again with what she typed crossed out. "Stuck? Show me" puts the first letters in the box. */
    function spell(act) {
      const n = act.items.length, given = Array(n).fill(''), last = Array(n).fill('');
      let queue = act.items.map((x, i) => i), qi = 0, fails = 0, open = false;
      function show() {
        const idx = queue[qi], it = act.items[idx], start = it.hint.split('_')[0];
        const ui = head(act, `<div class="reitem" id="item"><span class="rn">${qi + 1} of ${queue.length}</span><p class="rtext">${tx(it.text)}</p>${last[idx] ? `<p class="sub">You typed <s lang="${LANG}">${esc(last[idx])}</s>. Try again.</p>` : ''}</div>`);
        ui.ctl.innerHTML = `<div class="help" id="help" hidden></div>
          <input class="spellin" id="spellin" type="text" lang="${LANG}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="${RE.WRITE ? 'Type your answer here' : `Type the ${TONGUE} here`}" value="${esc(given[idx])}">
          ${KEYS.length ? `<div class="fadas" id="fadas" style="grid-template-columns: repeat(${KEYS.length}, minmax(0, 1fr))">${KEYS.map(f => `<button class="btn soft small fada" type="button" data-f="${f}" aria-label="Put in ${f}">${f}</button>`).join('')}</div>` : ''}
          <button class="btn go" id="ok" type="button" disabled>${qi + 1 < queue.length ? 'Next' : RE.WRITE ? 'Check my answers' : 'Check my spellings'}</button>
          <div class="duo"><button class="btn soft small" id="undo" type="button"${qi ? '' : ' hidden'}>Go back one</button>${STUCK}</div>`;
        const box = ui.ctl.querySelector('#spellin'), ok = ui.ctl.querySelector('#ok');
        const showStart = () => { if (!norm(box.value)) box.value = start; box.focus(); box.setSelectionRange(box.value.length, box.value.length); sync(); };
        const sync = () => { ok.disabled = !box.value.trim(); };
        const go = () => { if (ok.disabled || !R.live()) return; given[idx] = box.value; FX.chime('place'); qi++; if (qi < queue.length) show(); else marks(); };
        if (open || fails >= 2) { openHelp(ui, helpFor(act)); showStart(); }
        tell(act, { item: qi, items: queue.length }); want(it.right);
        box.oninput = sync; box.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
        ui.ctl.onclick = e => {
          const b = e.target.closest('button'); if (!b || !R.live()) return;
          if (b.id === 'stuck') { open = true; openHelp(ui, helpFor(act)); return showStart(); }
          if (b.id === 'undo') { if (qi) { given[idx] = box.value; qi--; FX.chime('tap'); show(); } return; }
          if (b.dataset.f) { const a0 = box.selectionStart == null ? box.value.length : box.selectionStart, a1 = box.selectionEnd == null ? a0 : box.selectionEnd;
            box.value = box.value.slice(0, a0) + b.dataset.f + box.value.slice(a1); box.focus(); box.setSelectionRange(a0 + 1, a0 + 1); FX.chime('tap'); return sync(); }
          if (b.id === 'ok') go();
        };
        sync(); if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) box.focus();
      }
      const norm = v => (v || '').trim();
      function marks() {
        const res = RE.mark(act, given), wrong = queue.filter(i => !res[i]), right = n - wrong.length;
        if (!wrong.length) return finish();
        fails++; wrong.forEach(i => { last[i] = given[i]; given[i] = ''; });
        const ui = head(act, `<div class="reitem" id="item"><p class="rbig">${right} of ${n}</p><div class="retally" role="img" aria-label="${right} right, ${wrong.length} wrong">${res.map(ok => `<i class="${ok ? 'y' : 'n'}">${ok ? '✓' : '✗'}</i>`).join('')}</div></div>`);
        ui.ctl.innerHTML = `<p class="verdict bad">${right ? `${right} of ${n} ${are(right)} right.` : 'None are right yet.'}</p>
          <button class="btn go" id="next" type="button">${wrong.length === 1 ? (right ? 'Try the other one again' : 'Try it again') : right ? `Try the other ${wrong.length} again` : 'Try them again'}</button>`;
        tell(act, { marks: true, wrong: wrong.length }); want(null);
        FX.chime('wrong'); reshake(ui.pic.querySelector('#item'));
        ui.ctl.querySelector('#next').onclick = () => { if (!R.live()) return; queue = wrong; qi = 0; show(); };
      }
      function finish() {
        won(head(act, `<ul class="redone">${act.items.map(it => `<li>${tx(it.text)} <b lang="${LANG}">${esc(it.right)}</b></li>`).join('')}</ul>`), act, RE.WRITE ? 'Every answer is right.' : 'Every spelling is right.');
      }
      show();
    }
    /* Geography: tap the place on the map. One name at a time; no marks until every name has a place; right ones stay, wrong ones come round again. */
    function tapmap(act) {
      const M = RE.MAPS[act.map], n = act.items.length, given = Array(n).fill(null), sure = Array(n).fill(false);
      let queue = act.items.map((x, i) => i), qi = 0, fails = 0, open = false;
      const svg = live => { const used = {}; given.forEach((g, i) => { if (g != null) used[g] = sure[i] ? 'yes' : 'put'; });
        const ds = M.regs.filter(g => g.dot), hitR = Math.max(22, Math.min(32, ...ds.map(p => Math.min(...ds.filter(q => q !== p).map(q => Math.hypot(p.dot[0] - q.dot[0], p.dot[1] - q.dot[1]) / 2)))));   /* a dot's tap area: as big as its nearest neighbour allows */
        const placed = [], hit = (x, y, half) => placed.some(q => Math.abs(q[0] - x) < q[2] + half && Math.abs(q[1] - y) < 15);   /* two names never sit on top of each other */
        const labs = act.items.map((it, i) => { if (!sure[i]) return ''; const g = M.regs[it.right], half = it.text.length * 4.3 + 4;
          const x = Math.max(half, Math.min(M.w - half, g.c[0])), up = g.c[1] - 13, down = g.c[1] + 25;
          const ys = g.dot ? (g.c[1] < 34 ? [down, up] : [up, down]) : [g.c[1] + 5, g.c[1] - 11, g.c[1] + 21];
          const y = ys.find(v => v > 12 && v < M.h - 4 && !hit(x, v, half)) || ys[0]; placed.push([x, y, half]);
          return `<text class="tlab" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(it.text)}</text>`; }).join('');
        return `<svg class="tapmap" id="tapmap" viewBox="0 0 ${M.w} ${M.h}" style="aspect-ratio:${M.w}/${M.h}" role="group" aria-label="Map">${M.back}${M.regs.map((g, k) => { const c = 'treg' + (used[k] ? ' ' + used[k] : '') + (live && used[k] !== 'yes' ? ' live' : '');   /* a place she has used can be tapped again: only the marks settle it */
          return g.dot ? `<g class="${c} tdot" data-b="${k}"><circle class="hit" cx="${g.dot[0]}" cy="${g.dot[1]}" r="${hitR}"/><circle class="pin" cx="${g.dot[0]}" cy="${g.dot[1]}" r="8"/></g>` : `<path class="${c}" data-b="${k}" d="${g.d}"/>`; }).join('')}${M.over || ''}${labs}</svg>`; };
      const fit = () => { const run = () => { const m = document.getElementById('tapmap'); if (!m) return; m.style.maxHeight = '';
        const over = document.documentElement.scrollHeight - innerHeight; if (over > 0) m.style.maxHeight = Math.max(170, m.getBoundingClientRect().height - over - 2) + 'px'; };
        run(); requestAnimationFrame(run); };
      function show() {
        const idx = queue[qi], it = act.items[idx];
        const ui = head(act, `<div class="tapbox" id="item"><p class="tapask"><span class="rn">${qi + 1} of ${queue.length}</span> Tap <b>${esc(it.text)}</b></p>${svg(true)}</div>`);
        ui.ctl.innerHTML = `<div class="help" id="help" hidden></div><div class="duo"><button class="btn soft small" id="undo" type="button"${qi ? '' : ' hidden'}>Go back one</button>${STUCK}</div>`;
        if (open || fails >= 2) openHelp(ui, helpFor(act));
        tell(act, { item: qi, items: queue.length, map: act.map }); want(it.right); fit();
        ui.pic.querySelector('#tapmap').onclick = e => {
          const g = e.target.closest('[data-b]'); if (!g || !R.live() || !g.classList.contains('live')) return;
          given[idx] = +g.dataset.b; FX.chime('place'); qi++;
          if (qi < queue.length) show(); else marks();
        };
        ui.ctl.onclick = e => {
          const b = e.target.closest('button'); if (!b || !R.live()) return;
          if (b.id === 'stuck') { open = true; openHelp(ui, helpFor(act)); return fit(); }
          if (b.id === 'undo' && qi) { qi--; given[queue[qi]] = null; FX.chime('tap'); show(); }
        };
      }
      function marks() {
        const res = RE.mark(act, given), wrong = queue.filter(i => !res[i]), right = n - wrong.length;
        res.forEach((ok, i) => { sure[i] = ok; if (!ok) given[i] = null; });
        if (!wrong.length) { won(head(act, `<div class="tapbox" id="item">${svg(false)}</div>`), act, 'Every place is right.'); return fit(); }
        fails++;
        const ui = head(act, `<div class="tapbox" id="item"><p class="tapask"><b>${right} of ${n}</b></p>${svg(false)}</div>`);
        ui.ctl.innerHTML = `<p class="verdict bad">${right ? `${right} of ${n} ${are(right)} right.` : 'None are right yet.'}</p>
          <button class="btn go" id="next" type="button">${wrong.length === 1 ? (right ? 'Try the other one again' : 'Try it again') : right ? `Try the other ${wrong.length} again` : 'Try them again'}</button>`;
        tell(act, { marks: true, wrong: wrong.length }); want(null); fit();
        FX.chime('wrong'); reshake(ui.pic.querySelector('#item'));
        ui.ctl.querySelector('#next').onclick = () => { if (!R.live()) return; queue = wrong; qi = 0; show(); };
      }
      show();
    }
    function play() { const act = acts[a]; (act.kind === 'tap' ? tapmap : act.kind === 'order' ? order : act.kind === 'match' ? match : act.kind === 'spell' ? spell : place)(act); }
    play();
    return R.stop;
  }

  /* ---------- Quiz: one tap for each question. Then the score, which is saved. ---------- */
  function quiz(host, L, ctx) {
    const R = runner(), qs = RE.quizSet(ctx.topic, L, newSeed()), n = qs.length, marks = [], detail = [], review = [], startedAt = Date.now(); let i = 0;
    function ask() {
      const q = qs[i], t0 = Date.now(), label = `Question ${i + 1} of ${n}`; let helped = false, over = false;
      host.className = 'sheet';
      host.innerHTML = `<div class="qhead"><div class="count" id="count"><span>${label}</span>${dots(marks, i, n)}</div></div>
        <div class="split resplit"><div><div class="reask${q.text ? ' read' : q.pic ? ' haspic' : ''}" id="pic">${q.text ? `<p class="frnote" lang="${LANG}"><b>Read this</b>${tx(q.text)}</p>` : q.pic ? plate(q.pic) : '<i class="qm" aria-hidden="true">?</i>'}<p class="job" id="job">${tx(q.prompt)}</p></div></div>
        <div id="ctl"><div class="stack${q.text || (q.pic && q.options.every(o => o.length <= 26)) ? ' two' : ''}" id="opts">${q.options.map((o, k) => `<button class="btn soft opt words" type="button" data-v="${k}">${tx(o)}</button>`).join('')}</div>
          <div class="help" id="help" hidden></div>${STUCK}</div></div>`;
      window.scrollTo(0, 0);
      const ctl = host.querySelector('#ctl'), pic = host.querySelector('#pic'), ui = { ctl, pic };
      const asked = q.text ? `${q.text} — ${q.prompt}` : q.prompt;   // a reading question is saved as the message, then the question
      hook(ctx, L, 'quiz', { i, n, f: q.f, from: q.lesson, text: asked }); want(q.answer);
      ctl.onclick = e => {
        const b = e.target.closest('button'); if (!b || !R.live()) return;
        if (b.id === 'next') { i++; return i < n ? ask() : finish(); }
        if (over) return;
        if (b.id === 'stuck') {                              // the help takes one wrong answer away
          helped = true;
          const w = [...ctl.querySelectorAll('.opt')].find(o => +o.dataset.v !== q.answer && !o.disabled);
          if (w) { w.classList.add('no'); w.disabled = true; }
          return openHelp(ui, q.help || RE.HELP.quiz);
        }
        if (b.dataset.v == null || b.disabled) return;
        over = true;
        const given = +b.dataset.v, right = given === q.answer; marks.push(right);
        detail.push({ n: i + 1, kind: SUBJECT, topic: ctx.topic, lesson: q.lesson, lessonTitle: q.lessonTitle, prompt: asked, given: q.options[given], correct: q.options[q.answer], right, slip: right ? '' : SUBJECT, ms: Date.now() - t0, helped });
        if (!right) review.push(`<li class="n"><span class="m">${i + 1}</span><div>${q.text ? `<i lang="${LANG}">${tx(q.text)}</i><br>` : ''}${tx(q.prompt)}<small>You said: ${tx(q.options[given])}<br>The answer: ${tx(q.options[q.answer])}</small></div></li>`);
        ctl.querySelectorAll('.opt').forEach(o => {         // her answer and the right answer stay; the rest step aside
          const k = +o.dataset.v; o.disabled = false; o.classList.remove('no');
          if (k === q.answer) o.classList.add('yes'); else if (k === given) o.classList.add('no'); else o.hidden = true;
        });
        ctl.querySelector('#help').remove(); ctl.querySelector('#stuck').remove();
        ctl.insertAdjacentHTML('beforeend', `<p class="verdict ${right ? 'good' : 'bad'}">${right ? 'Yes! ' : 'Not this time. '}${tx(q.why)}</p>
          <button class="btn go" id="next" type="button">${i + 1 < n ? 'Next question' : 'See my score'}</button>`);
        host.querySelector('#count').innerHTML = `<span>${label}</span>${dots(marks, -1, n)}`;
        hook(ctx, L, 'quiz', { i, n, f: q.f, from: q.lesson, text: asked, answered: true, right });
        if (right) { FX.chime('right'); FX.at(pic, 26); } else { FX.settle(); FX.chime('wrong'); reshake(pic); }
      };
    }
    const finish = () => kit.result(host, L, ctx, R.me, { subject: SUBJECT, topic: ctx.topic, back: ctx.back, marks, detail, startedAt, review, allRight: 'Every answer right.',
      againLabel: 'Try a new quiz', again: () => quiz(host, L, ctx),
      extra: stars => stars === 0 && L.stages.indexOf('try') >= 0 ? `<a class="btn soft" href="${ctx.base}/try">Go back to Try it</a>` : '' });
    ask();
    return R.stop;
  }

  return { see, tryIt, quiz };
 }
  window.REPlay = makePlay(window.RE, 're');
  if (window.SCI) window.SCIPlay = makePlay(window.SCI, 'science');
  if (window.FR) window.FRPlay = makePlay(window.FR, 'french');
  if (window.HE) window.HEPlay = makePlay(window.HE, 'he');
  if (window.GEO) window.GEOPlay = makePlay(window.GEO, 'geography');
  if (window.HIST) window.HISTPlay = makePlay(window.HIST, 'history');
  if (window.GA) window.GAPlay = makePlay(window.GA, 'irish');
  if (window.ES) window.ESPlay = makePlay(window.ES, 'spanish');
})();

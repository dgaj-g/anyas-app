(function () {
  'use strict';
  var KEY_NAME = 'anya.dadKey';
  var SLIPS = {
    half: 'Used 180 where it needed 360', full: 'Used 360 where it needed 180',
    square: 'Missed the right angle (90)', share: 'Did not share between the equal angles',
    one: 'Took away only one of the angles', subtract: 'Subtracted the two angles from each other',
    same: 'Copied an angle from the picture', twin: 'Missed an equal angle',
    other: 'Gave the other size of angle', inside: 'Gave the inside angle, not the outside one',
    near: 'Close: an adding or subtracting slip',
    mixed: 'Took one angle away, then added the other', added: 'Added the angles but did not take them from the whole',
    toobig: 'Answer bigger than the whole',
    'plan-gap': 'Chose to take one angle from the other', 'plan-add': 'Chose to add to the whole instead of taking away',
    'plan-mixed': 'Chose the working that takes one away then adds the other'
  };
  // Minus numbers has its own slips: 'added' and 'near' mean something else there.
  var MINUS_SLIPS = {
    notTidied: 'Did not join the two signs that touch first',
    twoMinus: 'Made a plus from two minus signs that do not touch',
    sign: 'Right number, wrong sign',
    tookAway: 'Took away when the signs were the same (should add)',
    added: 'Added when the signs were different (should take away)',
    near: 'Close: an adding or taking away slip',
    notTouching: 'Joined two signs that do not touch',
    oneSign: 'Said signs touch when there was only one sign',
    missedTouch: 'Missed the two signs that touch',
    twins: 'Two minus signs: picked a minus, not a plus',
    oddPair: 'A plus and a minus: picked a plus, not a minus',
    timesed: 'Multiplied in a sum with no × or ÷'
  };
  // Times and divide has its own slips too.
  var TIMES_SLIPS = {
    sign: 'Right number, wrong sign',
    added: 'Added the numbers in a times sum',
    tables: 'Right sign, tables slip',
    zero: 'Forgot that anything times 0 is 0',
    oddMinus: 'Three numbers: wrong sign from the minus signs',
    twoOnly: 'Three numbers: only multiplied two of them',
    squareMinus: 'Square of a minus number: gave a minus answer',
    doubled: 'Square: doubled the number instead',
    boxSign: 'Missing number: right number, wrong sign',
    notUndone: 'Missing number: did the sum forwards instead of finding the box',
    notFlipped: 'Did not change the sign when the number changed side',
    tookAway: 'Took away when the signs were the same (should add)',
    near: 'Right sign, wrong number'
  };
  var BOX_ADD = { ag: 1, ah: 1, aq: 1, am: 1 };
  function isTimes(a) { return !!a && (a.topic === 'times' || /^t(\d+|mix)$/.test(String(a.lesson || ''))); }
  function isMinus(a) { return !!a && (a.topic === 'minus' || /^m(\d+|mix)$/.test(String(a.lesson || ''))); }
  var RE_TOPICS = { bible: 'The Bible', gospels: 'The Gospels', stories: 'Bible stories' };
  function isRE(a) { return !!a && a.subject === 're'; }
  var SCI_TOPICS = { haz: 'Hazard symbols', sol: 'Solubility', sep: 'Separating techniques', acid: 'Acids and bases', 'for': 'Forces', wt: 'Weight and parachutes' };
  function isSCI(a) { return !!a && a.subject === 'science'; }
  /* French lesson ids (m1, a1, s1, p1) are also used by other subjects, so French is grouped under its own key */
  var FR_TOPICS = { sac: 'My school bag', nombres: 'Numbers 1 to 31', mois: 'The 12 months', anniv: 'My birthday', animaux: 'Pets', exam: 'Exam practice' };
  var FR_ORDER = { sac: 1200, nombres: 1300, mois: 1400, anniv: 1500, animaux: 1600, exam: 1700 };
  function isFR(a) { return !!a && a.subject === 'french'; }
  /* HE lesson ids are grouped under their own key too */
  var HE_TOPICS = { hyg: 'Hygiene and safety', equip: 'Equipment and the cooker', eat: 'The Eatwell Guide', aid: 'First aid', hexam: 'Exam practice' };
  var HE_ORDER = { hyg: 1900, equip: 2000, eat: 2100, aid: 2200, hexam: 2300 };
  function isHE(a) { return !!a && a.subject === 'he'; }
  /* Geography lesson ids are grouped under their own key too. Map data: Natural Earth, and © OpenStreetMap contributors. */
  var GEO_TOPICS = { world: 'Our amazing world', uk: 'About the UK', rivers: 'Rivers', gexam: 'Exam practice' };
  function isGEO(a) { return !!a && a.subject === 'geography'; }
  /* History lesson ids are grouped under their own key too */
  var HIST_TOPICS = { hwhat: 'What is History?', hnorm: 'The Normans', h1066: '1066', hwhy: 'Why William won', htest: 'Exam practice' };
  function isHIST(a) { return !!a && a.subject === 'history'; }
  /* Irish lesson ids are grouped under their own key too */
  var GA_TOPICS = { seomra: 'Items in the classroom', orduithe: 'Classroom orders', beannachtai: 'Greetings', frasai: 'Useful Irish for the classroom', uimhreacha: 'Numbers 1 to 100', am: 'Cén t-am é?', litriu: 'Spelling' };
  var GA_ORDER = { seomra: 2500, orduithe: 2600, beannachtai: 2700, frasai: 2800, uimhreacha: 2900, am: 3000, litriu: 3100 };
  function isGA(a) { return !!a && a.subject === 'irish'; }
  /* Spanish lesson ids are grouped under their own key too */
  var ES_TOPICS = { saludos: 'Greetings', persona: 'What sort of person are you?', pasion: 'My passion and my family', numeros: 'Numbers 1 to 31', edad: 'Months, age and birthday', mascotas: 'Pets and colours', alfabeto: 'The alphabet', ortografia: 'Spelling' };
  var ES_ORDER = { saludos: 3300, persona: 3400, pasion: 3500, numeros: 3600, edad: 3700, mascotas: 3800, alfabeto: 3900, ortografia: 4000 };
  function isES(a) { return !!a && a.subject === 'spanish'; }
  /* English: the three paragraphs, grouped under their own key too */
  var EN_TOPICS = { learn: 'Learn your three paragraphs' };
  var EN_ORDER = { lucy: 1, edmund: 2, peter: 3, all: 50 };
  function isEN(a) { return !!a && a.subject === 'english'; }
  function groupKey(a) { return isHIST(a) ? 'hist:' + a.topic + ':' + a.lesson : isGEO(a) ? 'geo:' + a.topic + ':' + a.lesson : isFR(a) ? 'fr:' + a.topic + ':' + a.lesson : isHE(a) ? 'he:' + a.topic + ':' + a.lesson : isGA(a) ? 'ga:' + a.topic + ':' + a.lesson : isES(a) ? 'es:' + a.topic + ':' + a.lesson : isEN(a) ? 'en:' + a.topic + ':' + a.lesson : a.lesson; }
  function slipLabel(d, a) {
    if (isRE(a)) return 'RE: ' + (d.lessonTitle || a.lessonTitle || 'a religion question');
    if (isSCI(a)) return 'Science: ' + (d.lessonTitle || a.lessonTitle || 'a science question');
    if (isFR(a)) return 'French: ' + (d.lessonTitle || a.lessonTitle || 'a French question');
    if (isHE(a)) return 'HE: ' + (d.lessonTitle || a.lessonTitle || 'an HE question');
    if (isGEO(a)) return 'Geography: ' + (d.lessonTitle || a.lessonTitle || 'a Geography question');
    if (isHIST(a)) return 'History: ' + (d.lessonTitle || a.lessonTitle || 'a History question');
    if (isGA(a)) return 'Irish: ' + (d.lessonTitle || a.lessonTitle || 'an Irish question');
    if (isES(a)) return 'Spanish: ' + (d.lessonTitle || a.lessonTitle || 'a Spanish question');
    if (isEN(a)) return 'English: ' + (d.lessonTitle || a.lessonTitle || 'an English question');
    if (d.topic === 'minus' || (!d.topic && isMinus(a))) return MINUS_SLIPS[d.slip] || 'Something else';
    if (d.topic === 'times' || isTimes(a)) {
      if (d.slip === 'added' && BOX_ADD[d.kind]) return MINUS_SLIPS.added;
      return TIMES_SLIPS[d.slip] || 'Something else';
    }
    return SLIPS[d.slip] || 'Something else';
  }
  function lessonName(a) {
    var t = a.lessonTitle || ('Lesson ' + a.lesson);
    if (isRE(a)) return 'RE, ' + (RE_TOPICS[a.topic] || 'religion') + ': ' + t;
    if (isSCI(a)) return 'Science, ' + (SCI_TOPICS[a.topic] || 'science') + ': ' + t;
    if (isFR(a)) return 'French, ' + (FR_TOPICS[a.topic] || 'French') + ': ' + t;
    if (isHE(a)) return 'HE, ' + (HE_TOPICS[a.topic] || 'HE') + ': ' + t;
    if (isGEO(a)) return 'Geography, ' + (GEO_TOPICS[a.topic] || 'Geography') + ': ' + t;
    if (isHIST(a)) return 'History, ' + (HIST_TOPICS[a.topic] || 'History') + ': ' + t;
    if (isGA(a)) return 'Irish, ' + (GA_TOPICS[a.topic] || 'Irish') + ': ' + t;
    if (isES(a)) return 'Spanish, ' + (ES_TOPICS[a.topic] || 'Spanish') + ': ' + t;
    if (isEN(a)) return 'English, ' + (EN_TOPICS[a.topic] || 'English') + ': ' + t;
    return isTimes(a) ? 'Times and divide: ' + t : isMinus(a) ? 'Minus numbers: ' + t : (a.lesson === 'mixed' ? 'Angles: ' + t : t);
  }
  function show(v) { return typeof v === 'number' && v < 0 ? '−' + Math.abs(v) : v; }
  var MSG = {
    'bad-key': 'That key did not work.', locked: 'Too many tries. Wait five minutes.',
    net: 'Could not reach the score sheet. Check the connection.', other: 'Something went wrong. Try again.'
  };
  var app = document.getElementById('app');
  var cfg = window.CONFIG || {};
  var api = cfg.api || '';
  var host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    var q = new URLSearchParams(location.search).get('api');
    if (q) api = q;
  }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    [].concat(kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function clear() { while (app.firstChild) app.removeChild(app.firstChild); }
  function getKey() { try { return localStorage.getItem(KEY_NAME) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_NAME, k); else localStorage.removeItem(KEY_NAME); } catch (e) {} }

  // POST to the score sheet. Resolves {ok,...}; rejects with Error('net') on network failure.
  function call(body) {
    return fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('net'); return r.json(); })
      .catch(function () { throw new Error('net'); });
  }
  // Busy state for a button for at least 300 ms.
  function busy(btn, work) {
    var label = btn.textContent;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.textContent = '';
    btn.appendChild(el('span', { class: 'spin', 'aria-hidden': 'true' }));
    btn.appendChild(document.createTextNode(label));
    var min = new Promise(function (r) { setTimeout(r, 300); });
    return Promise.all([work(), min]).then(function (v) { return v[0]; }, function (e) {
      return min.then(function () { throw e; });
    }).then(function (v) { done(); return v; }, function (e) { done(); throw e; });
    function done() { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = label; }
  }

  // ---- screens ----
  function notConnected() {
    clear();
    app.appendChild(el('section', { class: 'card' }, [el('p', { text: 'The score sheet is not connected yet.' })]));
  }

  function keyScreen(msg) {
    clear();
    var input = el('input', { type: 'text', id: 'key', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
    var err = el('p', { class: 'err', role: 'alert', text: msg || '' });
    var btn = el('button', { class: 'btn', type: 'submit', text: 'Open' });
    var form = el('form', { class: 'card' }, [
      el('h2', { text: "Anya's scores" }),
      el('div', { class: 'form-row' }, [
        el('div', {}, [el('label', { for: 'key', text: "Dad's key" }), input]), btn]),
      err
    ]);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var k = input.value.trim();
      if (!k) { err.textContent = MSG['bad-key']; return; }
      err.textContent = '';
      busy(btn, function () { return load(k); }).catch(function (e) { err.textContent = errText(e); });
    });
    app.appendChild(form);
    input.focus();
  }
  function errText(e) { return MSG[e && e.message] || MSG.other; }

  // Fetch admin data with a key; on success store the key and draw the page.
  function load(k) {
    return call({ action: 'admin', key: k }).then(function (r) {
      if (!r.ok) throw new Error(r.error === 'bad-request' ? 'other' : r.error);
      setKey(k);
      render(r);
    });
  }

  // ---- helpers for the data ----
  function stars(pct) { return pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0; }
  function starEl(n) {
    var s = el('span', { class: 'stars', role: 'img', 'aria-label': n + (n === 1 ? ' star' : ' stars') });
    for (var i = 0; i < 3; i++) s.appendChild(el('span', i < n ? { 'aria-hidden': 'true', text: '★' } : { class: 'off', 'aria-hidden': 'true', text: '★' }));
    return s;
  }
  function pct(a) { return a.total > 0 ? Math.round(a.score / a.total * 100) : 0; }
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function when(iso, withTime) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var s = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONS[d.getMonth()];
    return withTime ? s + ', ' + two(d.getHours()) + ':' + two(d.getMinutes()) : s;
  }
  function dur(sec) {
    sec = Math.round(Number(sec) || 0);
    var m = Math.floor(sec / 60), s = sec % 60;
    return m ? m + ' min ' + s + ' s' : s + ' s';
  }
  function stamp(a) { return a.finishedAt || a.startedAt || ''; }
  function time(a) { var t = new Date(stamp(a)).getTime(); return isNaN(t) ? 0 : t; }
  function lessonOrder(l) {
    var fr = /^fr:([a-z]+):[a-z]*?(\d+|mix)$/.exec(l);
    if (fr) return (FR_ORDER[fr[1]] || 1800) + (fr[2] === 'mix' ? 50 : parseInt(fr[2], 10));
    var he = /^he:([a-z]+):[a-z]*?(\d+|mix)$/.exec(l);
    if (he) return (HE_ORDER[he[1]] || 2400) + (he[2] === 'mix' ? 50 : parseInt(he[2], 10));
    var ga = /^ga:([a-z]+):[a-z]*?(\d+|mix)$/.exec(l);
    if (ga) return (GA_ORDER[ga[1]] || 3200) + (ga[2] === 'mix' ? 50 : parseInt(ga[2], 10));
    var es = /^es:([a-z]+):[a-z]*?(\d+|mix)$/.exec(l);
    if (es) return (ES_ORDER[es[1]] || 4100) + (es[2] === 'mix' ? 50 : parseInt(es[2], 10));
    var en = /^en:([a-z]+):([a-z]+)$/.exec(l);
    if (en) return 4200 + (EN_ORDER[en[2]] || 40);
    if (l === 'plan') return 3.5;
    if (l === 'mixed') return 50;
    if (/^m\d+$/.test(l)) return 100 + parseInt(l.slice(1), 10);
    if (l === 'mmix') return 150;
    if (/^t\d+$/.test(l)) return 200 + parseInt(l.slice(1), 10);
    if (l === 'tmix') return 250;
    var SCI_MIX = { hazmix: 650, solmix: 750, sepmix: 850, acidmix: 950, formix: 1050, wtmix: 1150 };
    if (SCI_MIX[l]) return SCI_MIX[l];
    var sc = /^([hdpafw])(\d+)$/.exec(l);
    if (sc) return { h: 600, d: 700, p: 800, a: 900, f: 1000, w: 1100 }[sc[1]] + parseInt(sc[2], 10);
    var re = /^([bgs])(\d+|mix)$/.exec(l);
    if (re) return { b: 300, g: 400, s: 500 }[re[1]] + (re[2] === 'mix' ? 50 : parseInt(re[2], 10));
    var n = parseInt(l, 10); return isNaN(n) ? 999 : n;
  }

  // ---- main page ----
  function render(data) {
    clear();
    var attempts = (data.attempts || []).slice().sort(function (a, b) { return time(b) - time(a); });
    var upd = new Date(data.now);
    if (isNaN(upd)) upd = new Date();

    var refresh = el('button', { class: 'btn ghost', type: 'button', text: 'Refresh' });
    refresh.addEventListener('click', function () {
      busy(refresh, function () { return load(getKey()); }).catch(function (e) {
        if (e.message === 'bad-key') { setKey(''); keyScreen(errText(e)); } else flash(errText(e));
      });
    });
    var forget = el('button', { class: 'link', type: 'button', text: 'Forget this device' });
    forget.addEventListener('click', function () { setKey(''); keyScreen(''); });
    var note = el('span', { text: 'Updated ' + two(upd.getHours()) + ':' + two(upd.getMinutes()) });
    app.appendChild(el('header', { class: 'top' }, [
      el('h1', { text: "Anya's scores" }),
      el('div', { class: 'tools' }, [note, refresh, forget])
    ]));
    var status = el('p', { class: 'err', role: 'status' });
    function flash(t) { status.textContent = t; status.style.color = '#ffd6ea'; }
    app.appendChild(status);

    if (!attempts.length) {
      app.appendChild(el('section', { class: 'card' }, [el('p', { text: 'No quizzes yet.' })]));
      return;
    }
    app.appendChild(summaries(attempts));
    app.appendChild(slips(attempts));
    app.appendChild(everyQuiz(attempts));
  }

  function summaries(attempts) {
    var by = {};
    attempts.forEach(function (a) { var k = groupKey(a); (by[k] = by[k] || []).push(a); });
    var wrap = el('div', { class: 'cards' });
    Object.keys(by).sort(function (x, y) { return lessonOrder(x) - lessonOrder(y); }).forEach(function (l) {
      var list = by[l];
      var best = list.reduce(function (m, a) { return pct(a) > pct(m) ? a : m; }, list[0]);
      var last = list[0]; // already newest first
      var card = el('section', { class: 'card sum' }, [
        el('h3', { text: lessonName(last) }),
        el('div', {}, [el('span', { class: 'big', text: best.score + ' / ' + best.total }), ' ', starEl(stars(pct(best)))]),
        el('dl', {}, [
          el('dt', { text: 'Best' }), el('dd', { text: pct(best) + '%' }),
          el('dt', { text: 'Last' }), el('dd', { text: last.score + ' / ' + last.total + ' (' + when(stamp(last), false) + ')' }),
          el('dt', { text: 'Quizzes' }), el('dd', { text: String(list.length) })
        ])
      ]);
      wrap.appendChild(card);
    });
    return wrap;
  }

  function slips(attempts) {
    var tally = {};
    attempts.forEach(function (a) {
      (a.detail || []).forEach(function (d) {
        if (d.right === false) {
          var label = slipLabel(d, a);
          tally[label] = (tally[label] || 0) + 1;
        }
      });
    });
    var keys = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; });
    var card = el('section', { class: 'card' }, [el('h2', { text: 'What slips most' })]);
    if (!keys.length) { card.appendChild(el('p', { text: 'No wrong answers yet.' })); return card; }
    var max = tally[keys[0]];
    var ul = el('ul', { class: 'bars' });
    keys.forEach(function (k) {
      var fill = el('i'); fill.style.width = Math.max(4, Math.round(tally[k] / max * 100)) + '%';
      ul.appendChild(el('li', {}, [
        el('div', { class: 'bar-label' }, [el('span', { text: k }), el('b', { text: String(tally[k]) })]),
        el('div', { class: 'bar', 'aria-hidden': 'true' }, [fill])
      ]));
    });
    card.appendChild(ul);
    return card;
  }

  function everyQuiz(attempts) {
    var card = el('section', { class: 'card' }, [el('h2', { text: 'Every quiz' })]);
    attempts.forEach(function (a, i) {
      var id = 'q' + i;
      var btn = el('button', { class: 'row-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': id }, [
        el('span', { class: 'when', text: when(stamp(a), true) }),
        el('span', { class: 'meta', text: lessonName(a) + ' · ' + dur(a.durationSec) }),
        el('span', { class: 'right' }, [el('span', { class: 'score', text: a.score + ' / ' + a.total }), starEl(stars(pct(a)))])
      ]);
      var panel = el('div', { id: id, hidden: '' });
      var built = false;
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (open) panel.setAttribute('hidden', ''); else panel.removeAttribute('hidden');
        if (!open && !built) { built = true; panel.appendChild(questions(a)); }
      });
      card.appendChild(el('div', { class: 'quiz' }, [btn, panel]));
    });
    return card;
  }

  function questions(a) {
    var ul = el('ul', { class: 'qs' });
    var d = a.detail || [];
    if (!d.length) return el('p', { class: 'small', text: 'No question details saved.' });
    d.forEach(function (q) {
      var line = [
        el('span', { class: 'mark ' + (q.right ? 'ok' : 'no'), 'aria-label': q.right ? 'right' : 'wrong', text: q.right ? '✓' : '✗' }),
        'Anya: ' + show(q.given) + ' · Answer: ' + show(q.correct)
      ];
      var extra = [];
      if (!q.right) extra.push(el('span', { class: 'tag note', text: slipLabel(q, a) }));
      if (q.helped) extra.push(el('span', { class: 'tag', text: 'used help' }));
      if (q.ms != null) extra.push(el('span', { class: 'small nw', text: Math.round(q.ms / 1000) + ' s' }));
      var detail = el('div', { class: 'detail' }, [].concat(extra.map(function (x, i) { return i ? [' ', x] : [x]; }).reduce(function (m, x) { return m.concat(x); }, [])));
      ul.appendChild(el('li', {}, [
        el('span', { class: 'n', text: String(q.n) }),
        el('div', {}, [el('div', { text: q.prompt || '' }), el('div', {}, line)]),
        detail
      ]));
    });
    return ul;
  }

  // ---- start ----
  if (!api) { notConnected(); return; }
  var m = /^#k=(.+)$/.exec(location.hash);
  if (m) {
    var hk; try { hk = decodeURIComponent(m[1]); } catch (e) { hk = m[1]; }
    setKey(hk.trim());
    history.replaceState(null, '', location.pathname + location.search);
  }
  var stored = getKey();
  if (!stored) keyScreen('');
  else load(stored).catch(function (e) {
    if (e.message === 'bad-key') { setKey(''); keyScreen(errText(e)); }
    else { keyScreen(errText(e)); }
  });
})();

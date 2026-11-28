(function () {
  'use strict';
  var KEY = 'polishB1Player.v1';
  var data = globalThis.POLISH_B1_DATA;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') n.textContent = v;
      else if (k === 'on') Object.keys(v).forEach(function (e) { n.addEventListener(e, v[e]); });
      else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function say(msg) { $('status').textContent = ''; setTimeout(function () { $('status').textContent = msg; }, 30); }

  // ---------- storage (safe) ----------
  var state = { last: null, group: 'all', done: {}, cards: {}, practice: {}, vocab: {}, tab: 'lesson' };
  var canSave = true;
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') ['last', 'group'].forEach(function (k) { if (typeof o[k] === 'string') state[k] = o[k]; });
        ['done', 'cards', 'practice', 'vocab'].forEach(function (k) { if (o && o[k] && typeof o[k] === 'object') state[k] = o[k]; });
      }
    } catch (e) { canSave = false; }
  }
  function save() {
    if (!canSave) return;
    try { localStorage.setItem(KEY, JSON.stringify({ last: state.last, group: state.group, done: state.done, cards: state.cards, practice: state.practice, vocab: state.vocab })); }
    catch (e) { canSave = false; }
  }

  // ---------- data check ----------
  var missing = $('missing');
  if (!data || !Array.isArray(data.lessons) || !data.lessons.length) {
    missing.hidden = false;
    missing.appendChild(el('div', { 'class': 'card warn' }, [
      el('h2', { text: 'Lesson data not found' }),
      el('p', { text: 'This page needs lesson-data.js in the same folder as index.html. It could not be loaded or it is empty.' }),
      el('p', { text: 'Ask for the lesson data to be regenerated, then reload this page. The guides still work:' }),
      el('p', null, [el('a', { 'class': 'btn alt', href: '../README.md', text: 'Open study plan' }), ' ',
        el('a', { 'class': 'btn alt', href: '../04_egzamin/README.md', text: 'Open exam guide' })])
    ]));
    $('group-select').disabled = true;
    return;
  }
  load();
  var groups = (data.groups || []).slice();
  var lessons = data.lessons;
  var byId = {};
  lessons.forEach(function (l) { byId[l.id] = l; });
  var cur = byId[state.last] || lessons[0];
  var ui = { card: 0, flipped: false, cardFilter: 'all', q: 0, qFilter: 'all', qs: {} };

  function url(p) { return p ? '../' + p : null; }
  function groupLabel(id) { var g = groups.filter(function (x) { return x.id === id; })[0]; return g ? g.label : id; }
  function lessonName(l) { return (l.number !== null && l.number !== undefined ? 'Unit ' + l.number + ' · ' : '') + l.title; }

  // ---------- navigation ----------
  var gsel = $('group-select');
  gsel.appendChild(el('option', { value: 'all', text: 'All lessons' }));
  groups.forEach(function (g) { gsel.appendChild(el('option', { value: g.id, text: g.label })); });
  if (state.group !== 'all' && !groups.some(function (g) { return g.id === state.group; })) state.group = 'all';
  gsel.value = state.group;
  gsel.addEventListener('change', function () { state.group = gsel.value; save(); renderList(); say('Showing ' + gsel.options[gsel.selectedIndex].text); });

  var quick = $('quick');
  [['priority-cases', 'Cases'], ['priority-past', 'Past tense'], ['priority-plural', 'Plural']].forEach(function (q) {
    if (!byId[q[0]]) return;
    quick.appendChild(el('button', { 'class': 'btn small alt', type: 'button', text: 'Priority: ' + q[1], on: { click: function () { open(q[0], true); } } }));
  });
  ['placement', 'checkpoint'].forEach(function (id) {
    if (byId[id]) quick.appendChild(el('button', { 'class': 'btn small alt', type: 'button', text: id === 'placement' ? 'Placement' : 'Checkpoint', on: { click: function () { open(id, true); } } }));
  });

  function renderList() {
    var ul = $('lesson-list');
    ul.textContent = '';
    lessons.filter(function (l) { return state.group === 'all' || l.group === state.group; }).forEach(function (l) {
      var b = el('button', { type: 'button', 'aria-current': l.id === cur.id ? 'true' : null, 'data-id': l.id, on: { click: function () { open(l.id, true); } } }, [
        el('span', { 'class': 'num', text: groupLabel(l.group) + (l.pages ? ' · p. ' + l.pages : '') }),
        el('span', { lang: 'pl', text: lessonName(l) }),
        state.done[l.id] ? el('span', { 'class': 'done', text: ' ✓', 'aria-label': ' (marked done)' }) : null
      ]);
      ul.appendChild(el('li', null, [b]));
    });
    if (!ul.children.length) ul.appendChild(el('li', { text: 'No lessons in this group.' }));
  }

  function open(id, focus) {
    if (!byId[id]) return;
    cur = byId[id]; state.last = id; save();
    ui.card = 0; ui.flipped = false; ui.q = 0; ui.cardFilter = 'all'; ui.qFilter = 'all';
    if (state.group !== 'all' && cur.group !== state.group) { state.group = 'all'; gsel.value = 'all'; }
    renderList(); renderLesson();
    if (focus) { $('main').focus(); }
    say('Opened ' + lessonName(cur));
  }

  var TABS = [['lesson', 'Lesson'], ['cards', 'Flashcards'], ['practice', 'Practice'], ['game', 'Game']];
  function renderLesson() {
    if (!(state.tab === 'practice' && ps && ps.lesson === cur.id)) stopAudio($('panel'));
    $('app').hidden = false;
    $('crumb').textContent = groupLabel(cur.group) + (cur.pages ? ' · pages ' + cur.pages : '');
    $('lesson-title').textContent = lessonName(cur);
    var idx = lessons.indexOf(cur);
    $('lesson-meta').textContent = 'Lesson ' + (idx + 1) + ' of ' + lessons.length + (state.done[cur.id] ? ' · marked done' : '');
    var tabs = $('tabs'); tabs.textContent = '';
    TABS.forEach(function (t) {
      var sel = state.tab === t[0];
      tabs.appendChild(el('button', { role: 'tab', type: 'button', id: 'tab-' + t[0], 'aria-selected': sel ? 'true' : 'false', tabindex: sel ? '0' : '-1', 'aria-controls': 'panel',
        text: t[1], on: { click: function () { state.tab = t[0]; renderLesson(); $('tab-' + t[0]).focus(); }, keydown: tabKey } }));
    });
    $('panel').setAttribute('aria-labelledby', 'tab-' + state.tab);
    if (state.tab === 'cards') renderCards(); else if (state.tab === 'practice') renderPractice(); else if (state.tab === 'game') renderGame(); else renderOverview();
  }
  function tabKey(e) {
    var i = TABS.map(function (t) { return t[0]; }).indexOf(state.tab), n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length; else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = TABS.length - 1;
    if (n === null) return;
    e.preventDefault(); state.tab = TABS[n][0]; renderLesson(); $('tab-' + state.tab).focus();
  }

  // ---------- overview ----------
  function section(panel, title, text, pl) {
    if (!text) return;
    panel.appendChild(el('h3', { text: title }));
    panel.appendChild(el('p', { 'class': 'pre', lang: pl ? 'pl' : null, text: text }));
  }
  function renderOverview() {
    var p = $('panel'); p.textContent = '';
    var l = cur;
    var nav = el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn alt', type: 'button', text: '← Previous lesson', disabled: lessons.indexOf(l) === 0, on: { click: function () { open(lessons[lessons.indexOf(l) - 1].id, false); $('tab-lesson').focus(); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Next lesson →', disabled: lessons.indexOf(l) === lessons.length - 1, on: { click: function () { open(lessons[lessons.indexOf(l) + 1].id, false); $('tab-lesson').focus(); } } }),
      el('button', { 'class': 'btn', type: 'button', 'aria-pressed': state.done[l.id] ? 'true' : 'false', text: state.done[l.id] ? 'Marked done' : 'Mark lesson done', on: { click: function () { if (state.done[l.id]) delete state.done[l.id]; else state.done[l.id] = true; save(); renderList(); renderLesson(); $('panel').querySelector('[aria-pressed]').focus(); } } })
    ]);
    p.appendChild(nav);
    if (!canSave) p.appendChild(el('p', { 'class': 'fb cmp', text: 'Progress cannot be saved in this browser. You can still study; it will reset when you close the page.' }));
    var links = el('div', { 'class': 'row' });
    if (l.textbook) links.appendChild(el('a', { 'class': 'btn alt', href: url(l.textbook), target: '_blank', rel: 'noopener', text: 'Original textbook PDF' }));
    if (l.handout) links.appendChild(el('a', { 'class': 'btn alt', href: url(l.handout), target: '_blank', rel: 'noopener', text: 'Lesson handout' }));
    if (links.children.length) p.appendChild(links);

    section(p, 'Review first', l.review);
    section(p, 'Focus', l.focus);
    if (l.examples && l.examples.length) {
      p.appendChild(el('h3', { text: 'Examples' }));
      p.appendChild(el('ul', { 'class': 'ex' }, l.examples.map(function (x) { return el('li', { lang: 'pl', text: x }); })));
    }
    section(p, 'Reading', l.reading);
    renderAudio(p, l);
    section(p, 'Writing', l.writing);
    section(p, 'Speaking', l.speaking);
    section(p, 'Self-check', l.selfCheck);
    if (!l.review && !l.focus && !l.reading && !(l.examples && l.examples.length)) p.appendChild(el('p', { 'class': 'fb', text: 'This lesson has no summary text yet. Use the handout or textbook links above.' }));
  }
  function renderAudio(p, l, inPractice) {
    var a = l.audio;
    if (!a || (!a.normal && !a.slow)) { if (l.transcript && !inPractice) renderTranscript(p, l); return; }
    p.appendChild(el('h3', { text: 'Listening' }));
    var player = el('audio', { controls: true, preload: 'none', 'aria-label': 'Lesson audio' });
    var label = el('p', { 'class': 'meta', text: 'Choose a tempo, then press play. Audio never starts by itself.' });
    var row = el('div', { 'class': 'row', role: 'group', 'aria-label': 'Audio tempo' });
    var first = a.normal ? 'normal' : 'slow';
    var ctl = player._ctl = { token: 0, abort: null, blobUrl: null, failed: false, names: { normal: 'Normal', slow: 'Slow' } };
    ctl.dispose = function () {
      ctl.token++; if (ctl.abort) { ctl.abort.abort(); ctl.abort = null; }
      if (ctl.blobUrl) { URL.revokeObjectURL(ctl.blobUrl); ctl.blobUrl = null; }
    };
    function loadTempo(key) {
      var tok = ++ctl.token, name = ctl.names[key];
      if (ctl.abort) { ctl.abort.abort(); ctl.abort = null; }
      player.pause(); ctl.failed = false;
      var old = ctl.blobUrl; ctl.blobUrl = null;
      player.removeAttribute('src'); player.load();
      if (old) URL.revokeObjectURL(old);
      var direct = url(a[key]);
      if (!/^https?:$/.test(location.protocol) || typeof fetch !== 'function' || typeof AbortController === 'undefined') {
        player.controls = true; player.src = direct; label.textContent = name + ' speed ready. Press play.'; return;
      }
      player.controls = false; label.textContent = 'Loading ' + name.toLowerCase() + ' audio…';
      var ac = ctl.abort = new AbortController();
      fetch(direct, { cache: 'no-cache', signal: ac.signal }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      }).then(function (blob) {
        if (tok !== ctl.token) return;
        ctl.abort = null; ctl.blobUrl = URL.createObjectURL(blob);
        player.src = ctl.blobUrl; player.controls = true; label.textContent = name + ' speed ready. Press play.';
      }).catch(function () {
        if (tok !== ctl.token) return;
        ctl.abort = null; ctl.failed = true;
        player.src = direct; player.controls = true;
        label.textContent = 'Could not preload the ' + name.toLowerCase() + ' audio, so it plays straight from the server and may stutter. Press its speed button to retry.';
      });
    }
    loadTempo(first);
    [['normal', 'Normal speed'], ['slow', 'Slow speed']].forEach(function (t) {
      if (!a[t[0]]) return;
      row.appendChild(el('button', { 'class': 'btn alt', type: 'button', 'aria-pressed': t[0] === first ? 'true' : 'false', 'data-t': t[0], text: t[1], on: { click: function (e) {
        if (e.currentTarget.getAttribute('aria-pressed') === 'true' && !ctl.failed) return;
        Array.prototype.forEach.call(row.children, function (b) { b.setAttribute('aria-pressed', b === e.currentTarget ? 'true' : 'false'); });
        loadTempo(t[0]);
      } } }));
    });
    p.appendChild(row); p.appendChild(label); p.appendChild(player);
    if (l.transcript && !inPractice) renderTranscript(p, l);
  }
  function renderTranscript(p, l) {
    var box = el('div', { 'class': 'card', hidden: true, id: 'transcript', lang: 'pl' }, [el('p', { 'class': 'pre', text: l.transcript })]);
    var btn = el('button', { 'class': 'btn alt', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'transcript', text: 'Show transcript', on: { click: function () {
      var show = box.hidden; box.hidden = !show; btn.setAttribute('aria-expanded', show ? 'true' : 'false'); btn.textContent = show ? 'Hide transcript' : 'Show transcript';
    } } });
    p.appendChild(el('div', { 'class': 'row' }, [btn])); p.appendChild(box);
  }

  // ---------- flashcards ----------
  function marks(kind, id) { return (state[kind][id] = state[kind][id] || {}); }
  function renderCards() {
    var p = $('panel'); p.textContent = '';
    var all = cur.cards || [];
    if (!all.length) { p.appendChild(el('p', { 'class': 'fb', text: 'No flashcards for this lesson.' })); return; }
    var m = marks('cards', cur.id);
    var list = all.filter(function (c) { return ui.cardFilter === 'all' || m[c.id] !== 'know'; });
    p.appendChild(el('div', { 'class': 'row' }, [
      el('label', { 'for': 'cf', text: 'Cards: ' }),
      (function () {
        var s = el('select', { id: 'cf', style: 'width:auto' }, [el('option', { value: 'all', text: 'All cards' }), el('option', { value: 'review', text: 'Needs review (not marked “I know it”)' })]);
        s.value = ui.cardFilter; s.addEventListener('change', function () { ui.cardFilter = s.value; ui.card = 0; ui.flipped = false; renderCards(); $('cf').focus(); }); return s;
      })()
    ]));
    if (!list.length) { p.appendChild(el('p', { 'class': 'fb ok', text: 'Every card in this lesson is marked “I know it”. Switch to All cards to revisit them.' })); return; }
    if (ui.card >= list.length) ui.card = 0;
    var c = list[ui.card];
    var known = all.filter(function (x) { return m[x.id] === 'know'; }).length;
    p.appendChild(el('p', { 'class': 'meta', id: 'card-count', text: 'Card ' + (ui.card + 1) + ' of ' + list.length + ' · ' + known + ' of ' + all.length + ' marked “I know it”' }));
    var card = el('div', { 'class': 'card' + (ui.flipped ? ' answer' : ''), 'aria-live': 'polite' }, [
      el('p', { 'class': 'meta', text: 'Prompt' }), el('p', { 'class': 'big pre', lang: 'pl', text: c.front })]);
    if (ui.flipped) { card.appendChild(el('p', { 'class': 'meta', text: 'Answer' })); card.appendChild(el('p', { 'class': 'big pre', lang: 'pl', text: c.back })); }
    p.appendChild(card);
    var step = function (d) { ui.card = (ui.card + d + list.length) % list.length; ui.flipped = false; renderCards(); $('card-main').focus(); };
    p.appendChild(el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn alt', type: 'button', text: '← Previous', on: { click: function () { step(-1); } } }),
      el('button', { 'class': 'btn', id: 'card-main', type: 'button', text: ui.flipped ? 'Hide answer' : 'Reveal answer', on: { click: function () { ui.flipped = !ui.flipped; renderCards(); $('card-main').focus(); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Next →', on: { click: function () { step(1); } } })
    ]));
    if (ui.flipped) {
      var g = el('div', { 'class': 'row', role: 'group', 'aria-label': 'How well did you know this card?' });
      [['know', 'I know it'], ['unsure', 'Not sure'], ['again', 'Need to review']].forEach(function (t) {
        g.appendChild(el('button', { 'class': 'btn small alt', type: 'button', 'aria-pressed': m[c.id] === t[0] ? 'true' : 'false', text: t[1], on: { click: function () {
          m[c.id] = t[0]; save(); say('Marked ' + t[1]);
          $('card-count').textContent = 'Card ' + (ui.card + 1) + ' of ' + list.length + ' · ' + all.filter(function (x) { return m[x.id] === 'know'; }).length + ' of ' + all.length + ' marked “I know it”';
          Array.prototype.forEach.call(g.children, function (b) { b.setAttribute('aria-pressed', b.textContent === t[1] ? 'true' : 'false'); });
        } } }));
      });
      p.appendChild(g);
    }
  }

  // ---------- practice ----------
  function norm(s) {
    return String(s || '').normalize('NFC').toLocaleLowerCase('pl').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function qstate(id) { return ui.qs[cur.id + '|' + id] || (ui.qs[cur.id + '|' + id] = { text: '', checked: false, revealed: false }); }
  var ps = null;
  function stopAudio(root) { Array.prototype.forEach.call(root.querySelectorAll('audio'), function (a) { a.pause(); if (a._ctl) a._ctl.dispose(); }); }
  function clearSlot() { if (ps) { stopAudio(ps.slot); ps.slot.textContent = ''; } }
  function renderPractice() {
    var panel = $('panel');
    var all = cur.practice || [];
    if (!ps || ps.lesson !== cur.id || ps.top.parentNode !== panel || ps.slot.parentNode !== panel || ps.bottom.parentNode !== panel) {
      stopAudio(panel); panel.textContent = '';
      ps = { lesson: cur.id, top: el('div'), slot: el('div'), bottom: el('div') };
      panel.appendChild(ps.top); panel.appendChild(ps.slot); panel.appendChild(ps.bottom);
    }
    ps.top.textContent = ''; ps.bottom.textContent = '';
    var p = ps.top;
    if (!all.length) { clearSlot(); p.appendChild(el('p', { 'class': 'fb', text: 'No practice questions for this lesson.' })); return; }
    var m = marks('practice', cur.id);
    var good = all.filter(function (x) { return m[x.id] === 'ok'; }).length;
    var retry = all.filter(function (x) { return m[x.id] === 'retry'; }).length;
    p.appendChild(el('p', { 'class': 'meta', text: good + ' of ' + all.length + ' marked correct · ' + retry + ' to retry. This is your own self-marking, not an exam score.' }));
    p.appendChild(el('div', { 'class': 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(all.length), 'aria-valuenow': String(good), 'aria-label': 'Questions marked correct' }, [el('span', { style: 'width:' + (100 * good / all.length) + '%' })]));
    var list = all.filter(function (x) { return ui.qFilter === 'all' || m[x.id] !== 'ok'; });
    var sel = el('select', { id: 'qf', style: 'width:auto' }, [el('option', { value: 'all', text: 'All questions' }), el('option', { value: 'retry', text: 'Retry: not yet marked correct' })]);
    sel.value = ui.qFilter; sel.addEventListener('change', function () { ui.qFilter = sel.value; ui.q = 0; renderPractice(); $('qf').focus(); });
    var rst = el('button', { 'class': 'btn small alt', type: 'button', text: 'Reset this lesson’s practice', on: { click: function () {
      if (!window.confirm('Clear practice marks and answers for this lesson?')) return;
      state.practice[cur.id] = {}; Object.keys(ui.qs).forEach(function (k) { if (k.indexOf(cur.id + '|') === 0) delete ui.qs[k]; }); ui.q = 0; save(); renderPractice();
    } } });
    p.appendChild(el('div', { 'class': 'row' }, [el('label', { 'for': 'qf', text: 'Show: ' }), sel, rst]));
    if (!list.length) { clearSlot(); p.appendChild(el('p', { 'class': 'fb ok', text: 'Nothing left to retry here. Switch to All questions to go again.' })); return; }
    if (ui.q >= list.length) ui.q = 0;
    var q = list[ui.q], s = qstate(q.id);
    p.appendChild(el('h3', { text: 'Question ' + (ui.q + 1) + ' of ' + list.length + (q.kind ? ' · ' + q.kind : '') }));
    p.appendChild(el('div', { 'class': 'card' }, [el('p', { 'class': 'big pre', lang: 'pl', id: 'qprompt', text: q.prompt })]));
    if (q.kind === 'listening') { if (!ps.slot.firstChild) renderAudio(ps.slot, cur, true); }
    else clearSlot();
    if (q.kind === 'reading' && cur.reading) p.appendChild(el('div', { 'class': 'card' }, [el('h3', { text: 'Reading passage' }), el('p', { 'class': 'pre', lang: 'pl', text: cur.reading })]));
    p = ps.bottom;
    var ta = el('textarea', { id: 'qans', lang: 'pl', 'aria-labelledby': 'qprompt', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    ta.value = s.text; ta.addEventListener('input', function () { s.text = ta.value; });
    p.appendChild(el('label', { 'for': 'qans', 'class': 'meta', text: 'Your answer (optional – you can reveal without typing)' }));
    p.appendChild(ta);
    var fbBox = el('div', { 'aria-live': 'polite' });
    var rerender = function (focusId) { renderPractice(); var f = $(focusId); if (f) f.focus(); };
    p.appendChild(el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn', id: 'qcheck', type: 'button', text: 'Check', on: { click: function () { s.checked = true; if (!norm(s.text)) s.revealed = true; rerender('qfb'); } } }),
      el('button', { 'class': 'btn alt', id: 'qreveal', type: 'button', text: 'Show model answer', on: { click: function () { s.revealed = true; rerender('qfb'); } } })
    ]));
    p.appendChild(fbBox);
    var exact = s.checked && norm(s.text) && norm(s.text) === norm(q.answer);
    if (s.checked || s.revealed) {
      var fb = el('div', { id: 'qfb', tabindex: '-1' });
      if (exact) fb.appendChild(el('p', { 'class': 'fb ok', text: 'Matches the model answer (ignoring capitals, punctuation and spacing).' }));
      else if (s.checked && norm(s.text)) fb.appendChild(el('p', { 'class': 'fb cmp', text: 'Not an exact match. Another answer can still be right – compare it with the model and decide.' }));
      fb.appendChild(el('div', { 'class': 'card answer' }, [el('p', { 'class': 'meta', text: 'Model answer' }), el('p', { 'class': 'big pre', lang: 'pl', text: q.answer })]));
      var g = el('div', { 'class': 'row', role: 'group', 'aria-label': 'Mark this question' });
      [['ok', 'I got it right'], ['retry', 'Retry later']].forEach(function (t) {
        g.appendChild(el('button', { 'class': 'btn small alt', type: 'button', 'aria-pressed': m[q.id] === t[0] ? 'true' : 'false', text: t[1], on: { click: function () { m[q.id] = t[0]; save(); say('Marked: ' + t[1]); renderPractice(); } } }));
      });
      fb.appendChild(g); p.appendChild(fb);
    }
    var step = function (d) { ui.q = (ui.q + d + list.length) % list.length; renderPractice(); $('qans').focus(); };
    p.appendChild(el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn alt', type: 'button', text: '← Previous', on: { click: function () { step(-1); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Next →', on: { click: function () { step(1); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Try again (clear answer)', on: { click: function () { ui.qs[cur.id + '|' + q.id] = { text: '', checked: false, revealed: false }; renderPractice(); $('qans').focus(); } } })
    ]));
  }


  // ---------- game: Polish -> English word list ----------
  var CHUNK = 10;
  var gm = { mode: 'play', filter: 'all', i: 0, at: {} };
  function vstate(id) {
    var v = state.vocab[id];
    if (!v || typeof v !== 'object') v = state.vocab[id] = {};
    if (!v.marks || typeof v.marks !== 'object') v.marks = {};
    if (!Array.isArray(v.custom)) v.custom = [];
    return v;
  }
  function generated(id) {
    var V = globalThis.POLISH_B1_VOCAB;
    return V && V.lessons && Array.isArray(V.lessons[id]) ? V.lessons[id] : null;
  }
  function wordsFor(id) {
    var gen = (generated(id) || []).filter(function (w) { return w && w.id && w.pl && Array.isArray(w.en); });
    var cu = vstate(id).custom.filter(function (w) { return w && w.id && w.pl && Array.isArray(w.en); }).map(function (w) { return Object.assign({ custom: true }, w); });
    return gen.concat(cu).sort(function (a, b) { return a.pl.localeCompare(b.pl, 'pl') || (a.id < b.id ? -1 : 1); });
  }
  function stripTo(x) { return x.replace(/^to /, ''); }
  function enMatch(text, w) {
    var t = norm(text); if (!t) return false;
    return w.en.some(function (g) { var n = norm(g); return n === t || stripTo(n) === stripTo(t); });
  }
  function wattempt(id) { return gm.at[cur.id + '|' + id] || (gm.at[cur.id + '|' + id] = { text: '', checked: false, revealed: false }); }
  function renderGame() {
    var p = $('panel'); p.textContent = '';
    var v = vstate(cur.id), all = wordsFor(cur.id), gen = generated(cur.id);
    var known = all.filter(function (w) { return v.marks[w.id] === 'known'; }).length;
    var retry = all.filter(function (w) { return v.marks[w.id] === 'retry'; }).length;
    p.appendChild(el('p', { 'class': 'meta', text: all.length + ' words · ' + known + ' known · ' + retry + ' to retry · ' + (all.length - known - retry) + ' not yet marked. These are your own marks.' }));
    if (!gen) p.appendChild(el('p', { 'class': 'fb cmp', text: 'The word list is not available for this unit yet. You can still add your own words below and practise them here.' }));
    if (all.length) {
      var seg = el('div', { 'class': 'row', role: 'group', 'aria-label': 'Game view' });
      [['play', 'Play'], ['list', 'Word list']].forEach(function (t) {
        seg.appendChild(el('button', { 'class': 'btn alt small', id: 'gm-' + t[0], type: 'button', 'aria-pressed': gm.mode === t[0] ? 'true' : 'false', text: t[1], on: { click: function () { gm.mode = t[0]; renderGame(); $('gm-' + t[0]).focus(); } } }));
      });
      p.appendChild(seg);
      if (gm.mode === 'list') renderWordList(p, all, v); else renderPlay(p, all, v);
    }
    renderAddWord(p, v);
  }
  function renderWordList(p, all, v) {
    p.appendChild(el('h3', { text: 'All words in this unit (A–Z)' }));
    var ul = el('ul', { 'class': 'words' });
    all.forEach(function (w, n) {
      var st = v.marks[w.id];
      var li = el('li', { 'class': 'word' }, [
        el('div', null, [el('strong', { lang: 'pl', text: w.pl }), ' — ', el('span', { text: w.en.join('; ') }), w.pos ? el('span', { 'class': 'tag', text: w.pos }) : null, w.custom ? el('span', { 'class': 'tag', text: 'mine' }) : null, st ? el('span', { 'class': 'tag', text: st === 'known' ? 'known' : 'retry' }) : null]),
        w.forms && w.forms.length ? el('div', { 'class': 'meta' }, ['Forms: ', el('span', { lang: 'pl', text: w.forms.join(', ') })]) : null,
        w.example ? el('div', { 'class': 'meta', lang: 'pl', text: w.example }) : null,
        el('div', { 'class': 'row' }, [
          el('button', { 'class': 'btn small alt', type: 'button', text: 'Play this word', 'aria-label': 'Play word ' + w.pl, on: { click: function () { gm.mode = 'play'; gm.filter = 'all'; gm.i = n; renderGame(); $('gans').focus(); } } }),
          w.custom ? el('button', { 'class': 'btn small alt', type: 'button', text: 'Remove', 'aria-label': 'Remove my word ' + w.pl, on: { click: function () {
            v.custom = v.custom.filter(function (c) { return c.id !== w.id; }); delete v.marks[w.id]; save(); say('Removed ' + w.pl); renderGame(); if ($('gm-list')) $('gm-list').focus(); else $('add-pl').focus();
          } } }) : null])
      ]);
      ul.appendChild(li);
    });
    p.appendChild(ul);
  }
  function renderPlay(p, all, v) {
    var list = all.filter(function (w) { return gm.filter === 'all' || (gm.filter === 'retry' ? v.marks[w.id] === 'retry' : v.marks[w.id] !== 'known'); });
    var sel = el('select', { id: 'gf', style: 'width:auto' }, [el('option', { value: 'all', text: 'All words' }), el('option', { value: 'new', text: 'Not yet known' }), el('option', { value: 'retry', text: 'Retry only' })]);
    sel.value = gm.filter; sel.addEventListener('change', function () { gm.filter = sel.value; gm.i = 0; renderGame(); $('gf').focus(); });
    var sets = Math.max(1, Math.ceil(list.length / CHUNK));
    var setSel = el('select', { id: 'gs', style: 'width:auto' });
    for (var k = 0; k < sets; k++) setSel.appendChild(el('option', { value: String(k), text: 'Set ' + (k + 1) + ' (words ' + (k * CHUNK + 1) + '–' + Math.min(list.length, (k + 1) * CHUNK) + ')' }));
    if (gm.i >= list.length) gm.i = 0;
    setSel.value = String(Math.floor(gm.i / CHUNK));
    setSel.addEventListener('change', function () { gm.i = +setSel.value * CHUNK; renderGame(); $('gs').focus(); });
    p.appendChild(el('div', { 'class': 'row' }, [el('label', { 'for': 'gf', text: 'Words: ' }), sel, list.length ? el('label', { 'for': 'gs', 'class': 'sr', text: 'Set' }) : null, list.length ? setSel : null]));
    if (!list.length) { p.appendChild(el('p', { 'class': 'fb ok', text: gm.filter === 'retry' ? 'No words to retry. Nice.' : 'Nothing left in this filter.' })); return; }
    var w = list[gm.i], a = wattempt(w.id);
    p.appendChild(el('p', { 'class': 'meta', text: 'Word ' + (gm.i + 1) + ' of ' + list.length + ' · set ' + (Math.floor(gm.i / CHUNK) + 1) + ' of ' + sets }));
    var forms = (w.forms || []).filter(function (f) { return f !== w.pl; });
    p.appendChild(el('div', { 'class': 'card' }, [
      el('p', { 'class': 'meta', text: 'What does this mean in English?' }),
      el('p', { 'class': 'big', lang: 'pl', id: 'gprompt', text: w.pl }),
      forms.length ? el('p', { 'class': 'meta' }, ['Forms in this unit: ', el('span', { lang: 'pl', text: forms.join(', ') })]) : null,
      w.example ? el('p', { 'class': 'meta', lang: 'pl', text: w.example }) : null
    ]));
    var ta = el('input', { type: 'text', id: 'gans', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-labelledby': 'gprompt', style: 'width:100%;font:inherit;padding:.5rem;border:1px solid #58585b;border-radius:4px' });
    ta.value = a.text; ta.addEventListener('input', function () { a.text = ta.value; });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('gcheck').click(); } });
    p.appendChild(el('label', { 'for': 'gans', 'class': 'meta', text: 'Your English answer (optional – you can reveal without typing)' }));
    p.appendChild(ta);
    p.appendChild(el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn', id: 'gcheck', type: 'button', text: 'Check', on: { click: function () { a.checked = true; if (!norm(a.text)) a.revealed = true; renderGame(); $('gfb').focus(); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Show meaning', on: { click: function () { a.revealed = true; renderGame(); $('gfb').focus(); } } })
    ]));
    if (a.checked || a.revealed) {
      var fb = el('div', { id: 'gfb', tabindex: '-1' });
      if (a.checked && norm(a.text)) fb.appendChild(el('p', { 'class': 'fb ' + (enMatch(a.text, w) ? 'ok' : 'cmp'), text: enMatch(a.text, w) ? 'Matches one of the meanings.' : 'Not an exact match. Another answer can still be right – compare and decide.' }));
      fb.appendChild(el('div', { 'class': 'card answer' }, [el('p', { 'class': 'meta', text: 'Meaning' }), el('p', { 'class': 'big', text: w.en.join(' · ') })]));
      var g = el('div', { 'class': 'row', role: 'group', 'aria-label': 'Mark this word' });
      [['known', 'Known'], ['retry', 'Retry later']].forEach(function (t) {
        g.appendChild(el('button', { 'class': 'btn small alt', type: 'button', 'aria-pressed': v.marks[w.id] === t[0] ? 'true' : 'false', text: t[1], on: { click: function () { v.marks[w.id] = t[0]; save(); say('Marked ' + t[1]); renderGame(); ($('gcheck') || $('gf')).focus(); } } }));
      });
      fb.appendChild(g); p.appendChild(fb);
    }
    var step = function (d) { gm.i = (gm.i + d + list.length) % list.length; renderGame(); $('gans').focus(); };
    p.appendChild(el('div', { 'class': 'row' }, [
      el('button', { 'class': 'btn alt', type: 'button', text: '← Previous', on: { click: function () { step(-1); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Next →', on: { click: function () { step(1); } } }),
      el('button', { 'class': 'btn alt', type: 'button', text: 'Try again (clear)', on: { click: function () { delete gm.at[cur.id + '|' + w.id]; renderGame(); $('gans').focus(); } } })
    ]));
  }
  function renderAddWord(p, v) {
    p.appendChild(el('h3', { text: 'Add my word' }));
    var err = el('p', { 'class': 'fb cmp', id: 'add-err', role: 'alert', hidden: true });
    var f = el('form', { 'class': 'addform', novalidate: true }, [
      el('label', { 'for': 'add-pl', text: 'Polish word' }), el('input', { id: 'add-pl', type: 'text', lang: 'pl', autocomplete: 'off', required: true }),
      el('label', { 'for': 'add-en', text: 'English meaning (commas stay part of the meaning)' }), el('input', { id: 'add-en', type: 'text', autocomplete: 'off', required: true }),
      el('label', { 'for': 'add-alt', text: 'Other accepted English answers (optional, separate with semicolons)' }), el('input', { id: 'add-alt', type: 'text', autocomplete: 'off' }),
      err, el('div', { 'class': 'row' }, [el('button', { 'class': 'btn', type: 'submit', text: 'Add word' })])
    ]);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pl = $('add-pl').value.trim().replace(/\s+/g, ' '), en = $('add-en').value.trim();
      var alts = $('add-alt').value.split(';').map(function (x) { return x.trim(); }).filter(Boolean);
      var bad = !pl ? ['add-pl', 'Enter the Polish word.'] : !en ? ['add-en', 'Enter at least one English meaning.'] : null;
      if (!bad && wordsFor(cur.id).some(function (w) { return norm(w.pl) === norm(pl) && w.en.some(function (g) { return norm(g) === norm(en); }); })) bad = ['add-pl', 'That word and meaning are already in this unit.'];
      if (bad) { err.textContent = bad[1]; err.hidden = false; $(bad[0]).focus(); return; }
      var id = 'custom|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      v.custom.push({ id: id, pl: pl, en: [en].concat(alts), forms: [] });
      save(); say('Added ' + pl); gm.mode = 'list'; renderGame(); $('add-pl').focus();
    });
    p.appendChild(f);
    if (v.custom.length) p.appendChild(el('p', { 'class': 'meta', text: v.custom.length + ' of your own word' + (v.custom.length === 1 ? '' : 's') + ' saved for this unit only.' }));
  }

  renderList(); renderLesson();
})();

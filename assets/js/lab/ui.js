/* Fine Tune Performance Lab: the interface. One question at a time, a URL hash per step,
   the results view, share / print / start over, and the booking hand-off.
   All logic lives in engine.js; all words live in rules.js. */
(function () {
  'use strict';

  var Lab = window.FTGLab;
  var root = document.querySelector('[data-lab]');
  if (!Lab || !root) { return; }
  var R = Lab.rules;
  var KEY_ANSWERS = 'ftg-lab-answers';
  var KEY_REPORT = 'ftg-lab-report';
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var ORDER = R.questions.map(function (q) { return q.id; });
  var uid = 0;

  var answers = loadAnswers();
  var current = null;
  var userNavigated = false;
  var flightState = { s: 0, k: 0, drawn: false, raf: 0 };

  /* ---------- Storage ---------- */
  function loadAnswers() {
    try { var s = window.sessionStorage.getItem(KEY_ANSWERS); return s ? Lab.decode(s) : {}; } catch (e) { return {}; }
  }
  function saveAnswers() {
    try { window.sessionStorage.setItem(KEY_ANSWERS, Lab.encode(answers)); } catch (e) { /* private mode: keep going in memory */ }
  }

  /* ---------- Tiny DOM helper (text only, never innerHTML) ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function h(tag, attrs, kids) {
    var svg = /^(svg|path|line|circle|g|text|title|desc|rect|polygon)$/.test(tag);
    var el = svg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { return; }
        if (k === 'text') { el.textContent = v; }
        else if (k.slice(0, 2) === 'on') { el.addEventListener(k.slice(2), v); }
        else { el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v); }
      });
    }
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) { return; }
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }
  function id(prefix) { uid += 1; return 'lab-' + prefix + '-' + uid; }
  function val(fnOrText) { return typeof fnOrText === 'function' ? fnOrText(answers) : fnOrText; }

  /* ---------- Shell ---------- */
  root.textContent = '';
  var progressList = h('ol');
  var progressCount = h('p', { className: 'lab-count' });
  var progress = h('nav', { className: 'lab-progress', 'aria-label': 'Lab progress' }, [progressList, progressCount]);
  var live = h('p', { className: 'visually-hidden', 'aria-live': 'polite', 'aria-atomic': 'true' });
  var stage = h('div', { className: 'lab-stage' });
  root.appendChild(progress);
  root.appendChild(live);
  root.appendChild(stage);

  /* ---------- Flow ---------- */
  function visible() { return Lab.visibleQuestions(answers); }
  function visibleIds() { return visible().map(function (q) { return q.id; }); }
  function firstUnanswered() {
    var vis = visible();
    for (var i = 0; i < vis.length; i++) { if (answers[vis[i].id] === undefined) { return vis[i].id; } }
    return 'results';
  }
  function nextAfter(qid) {
    var vis = visibleIds();
    var i = vis.indexOf(qid);
    return i !== -1 && i + 1 < vis.length ? vis[i + 1] : 'results';
  }
  function prevBefore(qid) {
    var vis = visibleIds();
    if (qid === 'results') { return vis[vis.length - 1]; }
    var i = vis.indexOf(qid);
    return i > 0 ? vis[i - 1] : null;
  }
  /* Name the instrument in green: plain words first, the instrument second */
  var INSTR = /(Mitchell Golf Steelclub|Mitchell DigiFlex 2.0|Rapsodo MLM2 Pro|swingweight scale|face-angle gauge|lie board|ink line)/;
  function instrumentText(s) {
    return String(s).split(INSTR).filter(Boolean).map(function (part) {
      return INSTR.test(part) ? h('span', { className: 'instr', text: part }) : document.createTextNode(part);
    });
  }
  function rank(qid) { return qid === 'results' ? ORDER.length : ORDER.indexOf(qid); }

  function hashFor(target) { return target === 'results' ? 'r=' + Lab.encode(answers) : 'q=' + target; }
  function go(target) {
    userNavigated = true;
    var next = '#' + hashFor(target);
    if (window.location.hash === next) { route(); } else { window.location.hash = next; }
  }

  function route() {
    var hash = window.location.hash.slice(1);
    if (hash.indexOf('r=') === 0) {
      var decoded = Lab.decode(hash.slice(2));
      if (Object.keys(decoded).length) { answers = decoded; saveAnswers(); }
      if (Object.keys(answers).length) { show('results'); return; }
      history.replaceState(null, '', '#q=' + ORDER[0]);
      show(ORDER[0]);
      return;
    }
    var target = hash.indexOf('q=') === 0 ? hash.slice(2) : null;
    if (!target || visibleIds().indexOf(target) === -1) {
      target = firstUnanswered();
      if (target === 'results' && !Object.keys(answers).length) { target = ORDER[0]; }
      history.replaceState(null, '', '#' + hashFor(target));
      if (target === 'results') { show('results'); return; }
    }
    show(target);
  }

  function show(target) {
    var dir = current === null ? 0 : (rank(target) >= rank(current) ? 1 : -1);
    if (target === current) { dir = 0; }
    current = target;
    document.body.classList.toggle('lab-showing-results', target === 'results');
    var view = target === 'results' ? renderResults() : renderQuestion(R.questions[ORDER.indexOf(target)]);
    stage.textContent = '';
    stage.appendChild(view);
    if (!reduceMotion.matches && dir !== 0) {
      view.classList.add(dir > 0 ? 'is-entering-fwd' : 'is-entering-back');
    }
    if (target === 'results' && !reduceMotion.matches && userNavigated) { view.classList.add('is-arriving'); }
    updateProgress(target);
    if (userNavigated) {
      var heading = view.querySelector('[data-focus]');
      if (heading) {
        heading.focus({ preventScroll: true });
        var top = root.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.5) {
          root.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      }
    }
  }

  /* ---------- Progress strip ---------- */
  function updateProgress(target) {
    var vis = visible();
    var secs = [];
    vis.forEach(function (q) { if (secs.indexOf(q.section) === -1) { secs.push(q.section); } });
    var curSec = target === 'results' ? 'report' : R.questions[ORDER.indexOf(target)].section;
    var labels = {};
    R.sections.forEach(function (s) { labels[s.id] = s.label; });
    labels.report = 'Report';
    secs.push('report');
    var curIndex = secs.indexOf(curSec);
    progressList.textContent = '';
    secs.forEach(function (s, i) {
      var state = i < curIndex ? 'done' : (i === curIndex ? 'current' : 'next');
      var li = h('li', { className: 'is-' + state, 'aria-current': state === 'current' ? 'step' : null }, [
        h('span', { className: 'visually-hidden', text: state === 'done' ? 'Done: ' : (state === 'current' ? 'Current: ' : '') }),
        labels[s]
      ]);
      progressList.appendChild(li);
    });
    var text;
    if (target === 'results') {
      text = 'Your report is ready';
      progressCount.textContent = 'All questions done';
    } else {
      var n = vis.map(function (q) { return q.id; }).indexOf(target) + 1;
      progressCount.textContent = 'Question ' + n + ' of about ' + vis.length;
      text = 'Question ' + n + ' of about ' + vis.length + ', ' + labels[curSec];
    }
    live.textContent = text;
  }

  /* ---------- Questions ---------- */
  function renderQuestion(q) {
    var form = h('form', { className: 'lab-step', novalidate: true });
    var main = h('div', { className: 'lab-q' });
    var helpId = id('help');
    var errId = id('err');
    var help = val(q.help);
    var prompt = h('h2', { className: 'lab-prompt', tabindex: '-1', 'data-focus': true, text: q.prompt });
    var helpEl = help ? h('p', { className: 'lab-help', id: helpId, text: help }) : null;
    var error = h('p', { className: 'field-error lab-error', id: errId, 'aria-live': 'polite' });
    var body;
    var read;

    if (q.type === 'single' || q.type === 'multi' || q.type === 'gate') {
      if (q.type === 'gate') {
        body = h('div', { className: 'lab-gate' }, [h('div', { className: 'lab-gate-head' }, [prompt, helpEl])]);
      } else {
        var set = h('fieldset', { className: 'choice-set', 'aria-describedby': help ? helpId + ' ' + errId : errId }, [
          h('legend', null, [prompt]),
          helpEl,
          q.link && q.link.showIf(answers) ? h('a', { className: 'link-arrow lab-link', href: q.link.href, text: q.link.text }) : null
        ]);
        var list = h('div', { className: 'choice-list' });
        var name = 'lab-' + q.id;
        q.options.forEach(function (o) {
          var input = h('input', { className: 'choice-input', type: q.type === 'multi' ? 'checkbox' : 'radio', name: name, value: o.v });
          var cur = answers[q.id];
          if (q.type === 'multi' ? (cur && cur.indexOf && cur.indexOf(o.v) !== -1) : cur === o.v) { input.checked = true; }
          list.appendChild(h('label', { className: 'choice' }, [
            input,
            h('span', { className: 'choice-mark', 'aria-hidden': 'true' }, [
              h('svg', { viewBox: '0 0 16 16', focusable: 'false' }, [h('path', { d: 'M3.2 8.4l3 3 6.4-7' })])
            ]),
            h('span', { className: 'choice-text' }, [o.label, o.hint ? h('small', { text: o.hint }) : null])
          ]));
        });
        set.appendChild(list);
        body = set;
        if (q.type === 'multi') {
          list.addEventListener('change', function (event) {
            var t = event.target;
            if (!t.checked) { return; }
            var exclusive = ['ns', 'none'];
            list.querySelectorAll('input').forEach(function (other) {
              if (other === t) { return; }
              if (exclusive.indexOf(t.value) !== -1 || exclusive.indexOf(other.value) !== -1) { other.checked = false; }
            });
          });
        }
        read = function () {
          var picked = Array.prototype.filter.call(list.querySelectorAll('input'), function (i) { return i.checked; })
            .map(function (i) { return i.value; });
          if (!picked.length) { return { error: q.type === 'multi' ? 'Choose at least one answer, or "Not sure".' : 'Choose an answer to continue.' }; }
          return { value: q.type === 'multi' ? picked : picked[0] };
        };
      }
    } else if (q.type === 'number') {
      var inputId = id('num');
      var cur = typeof answers[q.id] === 'number' ? String(answers[q.id]) : '';
      var num = h('input', { id: inputId, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: cur, 'aria-describedby': (help ? helpId + ' ' : '') + errId, spellcheck: 'false' });
      body = h('div', { className: 'lab-field' }, [
        prompt, helpEl,
        h('label', { className: 'lab-number', 'for': inputId }, [
          h('span', { className: 'lab-number-label', text: q.label + ', in ' + q.unit }),
          h('span', { className: 'lab-input-wrap' }, [num, h('span', { className: 'lab-unit', 'aria-hidden': 'true', text: q.unit })])
        ])
      ]);
      read = function () {
        var raw = num.value.trim();
        var v = Lab.clean(q.id, raw);
        if (v === undefined) {
          num.setAttribute('aria-invalid', 'true');
          return { error: 'Enter a number between ' + q.min + ' and ' + q.max + ' ' + q.unit + '.' };
        }
        num.removeAttribute('aria-invalid');
        return { value: v };
      };
    } else if (q.type === 'measure') {
      var m = answers[q.id] && typeof answers[q.id] === 'object' ? answers[q.id] : null;
      var unitName = 'lab-' + q.id + '-unit';
      var srcName = 'lab-' + q.id + '-src';
      var unitWrap = h('div', { className: 'lab-toggle', role: 'radiogroup', 'aria-label': 'Units' });
      q.units.forEach(function (u, i) {
        var r = h('input', { type: 'radio', name: unitName, value: u.v, className: 'choice-input' });
        if ((m && m.u === u.v) || (!m && i === 0)) { r.checked = true; }
        unitWrap.appendChild(h('label', { className: 'lab-toggle-opt' }, [r, h('span', { text: u.label })]));
      });
      var fieldsWrap = h('div', { className: 'lab-measure-fields' });
      var instr = val(q.instructions);
      var srcWrap = h('div', { className: 'lab-toggle', role: 'radiogroup', 'aria-label': 'How you got this number' });
      [{ v: 'm', label: 'I measured just now' }, { v: 'r', label: 'From memory' }].forEach(function (o) {
        var r = h('input', { type: 'radio', name: srcName, value: o.v, className: 'choice-input' });
        if ((m && m.s === o.v) || (!m && o.v === 'r')) { r.checked = true; }
        srcWrap.appendChild(h('label', { className: 'lab-toggle-opt' }, [r, h('span', { text: o.label })]));
      });
      var unitNow = function () { var c = unitWrap.querySelector('input:checked'); return c ? c.value : q.units[0].v; };
      var inputs = {};
      var drawFields = function () {
        var u = unitNow();
        fieldsWrap.textContent = '';
        inputs = {};
        var describe = (instr ? helpId + '-i ' : '') + errId;
        var mk = function (key, label, unit, value) {
          var fid = id('m');
          inputs[key] = h('input', { id: fid, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: value, 'aria-describedby': describe, spellcheck: 'false' });
          fieldsWrap.appendChild(h('label', { className: 'lab-number', 'for': fid }, [
            h('span', { className: 'lab-number-label', text: label }),
            h('span', { className: 'lab-input-wrap' }, [inputs[key], h('span', { className: 'lab-unit', 'aria-hidden': 'true', text: unit })])
          ]));
        };
        var keep = m && m.u === u ? m.v : null;
        if (u === 'ftin') {
          mk('ft', q.label + ', feet', 'ft', keep !== null ? String(Math.floor(keep / 12)) : '');
          mk('in', q.label + ', inches', 'in', keep !== null ? String(Math.round((keep - Math.floor(keep / 12) * 12) * 10) / 10) : '');
        } else {
          mk('v', q.label + ', in ' + (u === 'cm' ? 'centimetres' : 'inches'), u === 'cm' ? 'cm' : 'in', keep !== null ? String(keep) : '');
        }
      };
      unitWrap.addEventListener('change', drawFields);
      drawFields();
      body = h('fieldset', { className: 'lab-field lab-measure', 'aria-describedby': (help ? helpId + ' ' : '') + errId }, [
        h('legend', null, [prompt]), helpEl,
        instr ? h('p', { className: 'lab-instructions', id: helpId + '-i', text: instr }) : null,
        unitWrap, fieldsWrap, srcWrap
      ]);
      read = function () {
        var u = unitNow();
        var v;
        if (u === 'ftin') {
          var ft = parseFloat(inputs.ft.value);
          var inch = inputs['in'].value.trim() === '' ? 0 : parseFloat(inputs['in'].value);
          v = isFinite(ft) && isFinite(inch) && inch >= 0 && inch < 12 ? ft * 12 + inch : NaN;
        } else {
          v = inputs.v.value.trim();
        }
        var src = srcWrap.querySelector('input:checked');
        var clean = Lab.clean(q.id, { v: v, u: u, s: src ? src.value : 'r' });
        var unit = null;
        q.units.forEach(function (x) { if (x.v === u) { unit = x; } });
        if (clean === undefined) {
          return { error: u === 'ftin'
            ? 'Enter feet and inches between ' + Math.floor(unit.min / 12) + ' ft and ' + Math.floor(unit.max / 12) + ' ft ' + (unit.max % 12) + ' in, or skip this question.'
            : 'Enter a number between ' + unit.min + ' and ' + unit.max + ' ' + (u === 'cm' ? 'cm' : 'inches') + ', or skip this question.' };
        }
        return { value: clean };
      };
    } else if (q.type === 'lofts') {
      var cur2 = Array.isArray(answers[q.id]) ? answers[q.id] : [];
      var lofts = [];
      var grid = h('div', { className: 'lab-lofts' });
      q.fields.forEach(function (label, i) {
        var fid = id('loft');
        var inp = h('input', { id: fid, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: cur2[i] !== null && cur2[i] !== undefined ? String(cur2[i]) : '', 'aria-describedby': (help ? helpId + ' ' : '') + errId });
        lofts.push(inp);
        grid.appendChild(h('label', { className: 'lab-number', 'for': fid }, [
          h('span', { className: 'lab-number-label', text: label }),
          h('span', { className: 'lab-input-wrap' }, [inp, h('span', { className: 'lab-unit', 'aria-hidden': 'true', text: 'deg' })])
        ]));
      });
      body = h('fieldset', { className: 'lab-field' }, [h('legend', null, [prompt]), helpEl, grid]);
      read = function () {
        var v = Lab.clean(q.id, lofts.map(function (i) { return i.value.trim() === '' ? null : i.value.trim(); }));
        if (v === undefined) { return { error: 'Enter lofts between ' + q.min + ' and ' + q.max + ' degrees, or skip this question.' }; }
        return { value: v };
      };
    }

    main.appendChild(body);
    main.appendChild(error);

    /* Actions */
    var back = prevBefore(q.id);
    var nav = h('div', { className: 'lab-nav' });
    nav.appendChild(h('button', { type: 'button', className: 'btn btn-outline lab-back', disabled: back ? null : true, text: 'Back', onclick: function () { if (back) { go(back); } } }));
    if (q.type === 'gate') {
      q.options.forEach(function (o, i) {
        nav.appendChild(h('button', { type: 'button', className: 'btn ' + (i === 0 ? 'btn-gold' : 'btn-outline'), text: o.label, onclick: function () { commit(q, o.v); } }));
      });
    } else {
      nav.appendChild(h('button', { type: 'submit', className: 'btn btn-gold', text: 'Continue' }));
      if (q.optional) {
        nav.appendChild(h('button', { type: 'button', className: 'lab-skip', text: 'Skip this question', onclick: function () { commit(q, 'skip'); } }));
      }
      if (q.id === 'spdx') {
        nav.appendChild(h('button', { type: 'button', className: 'lab-skip', text: 'I don\'t know the number', onclick: function () {
          answers.spd = 'unk'; delete answers.spdx; answers = Lab.prune(answers); saveAnswers(); go(nextAfter('spd'));
        } }));
      }
    }
    main.appendChild(nav);
    form.appendChild(main);

    /* The live ball-flight drawing beside the direction questions */
    var fig = null;
    if (q.flight) {
      form.classList.add('has-aside');
      fig = flightFigure();
      form.appendChild(h('div', { className: 'lab-aside' }, [fig.el]));
      drawFlight(fig, Lab.flight(answers), false);
      form.addEventListener('change', function () {
        var r = read ? read() : null;
        if (!r || r.error) { return; }
        var tentative = Object.assign({}, answers);
        tentative[q.id] = r.value;
        drawFlight(fig, Lab.flight(tentative), true);
      });
    }

    form.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && event.target.type && /radio|checkbox/.test(event.target.type)) {
        event.preventDefault();
        submit();
      }
    });
    form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
    form.addEventListener('input', function () { if (error.textContent) { error.textContent = ''; } });

    function submit() {
      if (!read) { return; }
      var r = read();
      if (r.error) {
        error.textContent = r.error;
        var bad = form.querySelector('[aria-invalid="true"]') || form.querySelector('input');
        if (bad) { bad.focus(); }
        return;
      }
      commit(q, r.value);
    }
    return form;
  }

  function commit(q, value) {
    answers[q.id] = value;
    answers = Lab.prune(answers);
    saveAnswers();
    go(nextAfter(q.id));
  }

  /* ---------- Ball-flight drawing ---------- */
  function flightFigure() {
    var tid = id('ft');
    var did = id('fd');
    var title = h('title', { id: tid, text: 'Ball flight seen from behind the ball, with the target straight ahead' });
    var desc = h('desc', { id: did });
    var main = h('path', { className: 'flight-path', d: '' });
    var ghostA = h('path', { className: 'flight-ghost', d: '' });
    var ghostB = h('path', { className: 'flight-ghost', d: '' });
    var golfer = h('g', { className: 'flight-golfer' }, [
      h('rect', { x: '-5', y: '-12', width: '7', height: '10', rx: '1' }),
      h('rect', { x: '-5', y: '4', width: '7', height: '10', rx: '1' })
    ]);
    var leftNote = h('text', { className: 'flight-side-note', x: '14', y: '300' });
    var rightNote = h('text', { className: 'flight-side-note', x: '226', y: '300', 'text-anchor': 'end' });
    var svg = h('svg', { className: 'flight-svg', viewBox: '0 0 240 310', role: 'img', 'aria-labelledby': tid + ' ' + did, focusable: 'false' }, [
      title, desc,
      h('line', { className: 'flight-ref', x1: '20', y1: '262', x2: '220', y2: '262' }),
      h('line', { className: 'flight-target', x1: '120', y1: '262', x2: '120', y2: '34' }),
      h('line', { className: 'flight-pole', x1: '120', y1: '34', x2: '120', y2: '12' }),
      h('path', { className: 'flight-flag', d: 'M120 12 l16 5 -16 5z' }),
      ghostA, ghostB, main,
      h('circle', { className: 'flight-ball', cx: '120', cy: '262', r: '5' }),
      golfer,
      h('text', { className: 'flight-side', x: '14', y: '286', text: 'Left' }),
      h('text', { className: 'flight-side', x: '226', y: '286', 'text-anchor': 'end', text: 'Right' }),
      leftNote, rightNote
    ]);
    var caption = h('figcaption', { className: 'flight-caption' });
    var note = h('p', { className: 'flight-note' });
    var el = h('figure', { className: 'flight' }, [svg, caption, note]);
    return { el: el, main: main, ghostA: ghostA, ghostB: ghostB, golfer: golfer, desc: desc, caption: caption, note: note, leftNote: leftNote, rightNote: rightNote, s: 0, k: 0, raf: 0 };
  }
  function pathFor(s, k) {
    var sx = s * 40;
    var kx = k * 50;
    return 'M120 262 Q' + (120 + sx * 0.55).toFixed(1) + ' 150 ' + (120 + sx + kx).toFixed(1) + ' 46';
  }
  function drawFlight(fig, fl, animate) {
    var known = fl.start !== null || fl.curve !== null;
    var s = fl.start !== null ? fl.start : 0;
    var k = fl.curve !== null ? fl.curve : 0;
    fig.golfer.setAttribute('transform', 'translate(' + (fl.golferSide === 'right' ? 140 : 100) + ' 262)');
    fig.leftNote.textContent = fl.awaySide === 'left' ? 'away from you' : 'toward you';
    fig.rightNote.textContent = fl.awaySide === 'right' ? 'away from you' : 'toward you';
    fig.note.textContent = 'Seen from behind the ball. Drawn for a ' + (fl.mirrored ? 'left' : 'right') + '-handed golfer.';
    fig.caption.textContent = fl.description;
    fig.desc.textContent = fl.description;
    var varies = fl.startVaries || fl.curveVaries;
    fig.el.classList.toggle('is-empty', !known && !varies);
    fig.el.classList.toggle('is-varies', varies);
    if (varies) {
      var ga = fl.startVaries ? [-1, fl.curveVaries ? 1 : k] : [s, -1];
      var gb = fl.startVaries ? [1, fl.curveVaries ? -1 : k] : [s, 1];
      fig.ghostA.setAttribute('d', pathFor(ga[0], ga[1]));
      fig.ghostB.setAttribute('d', pathFor(gb[0], gb[1]));
    }
    var from = { s: fig.s, k: fig.k };
    fig.s = s; fig.k = k;
    window.cancelAnimationFrame(fig.raf);
    if (!animate || reduceMotion.matches) { fig.main.setAttribute('d', pathFor(s, k)); return; }
    var t0 = null;
    var dur = 260;
    var step = function (t) {
      if (t0 === null) { t0 = t; }
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      fig.main.setAttribute('d', pathFor(from.s + (s - from.s) * e, from.k + (k - from.k) * e));
      if (p < 1) { fig.raf = window.requestAnimationFrame(step); }
    };
    fig.raf = window.requestAnimationFrame(step);
  }

  /* ---------- Results ---------- */
  function renderResults() {
    var res = Lab.assess(answers);
    var wrap = h('div', { className: 'lab-results' });
    wrap.appendChild(h('div', { className: 'lab-results-head' }, [
      h('h2', { tabindex: '-1', 'data-focus': true, text: 'Your pre-fitting report' }),
      h('p', { className: 'lab-note', text: res.note })
    ]));

    /* Profile strip: reported values, kept apart from the considerations */
    var dl = h('dl', { className: 'readout-grid' });
    var cells = [{ label: 'Handedness', value: res.profile.handLabel, source: 'you reported' }].concat(res.profile.items, res.profile.measurements);
    cells.forEach(function (c) {
      dl.appendChild(h('div', { className: 'readout-cell' }, [
        h('dt', { text: c.label }),
        h('dd', null, c.source === 'you reported' ? [h('b', { text: c.value })] : [h('b', { text: c.value }), h('span', { className: 'readout-src', text: c.source })])
      ]));
    });
    wrap.appendChild(h('section', { className: 'readout', 'aria-label': 'Your answers' }, [h('p', { className: 'readout-cap', text: 'Your answers, as you reported them. Anything measured or unknown is marked.' }), dl]));

    var body = h('div', { className: 'lab-results-body' });
    var groupsEl = h('div', { className: 'lab-groups' });
    ['primary', 'additional', 'further'].forEach(function (g) {
      var list = res.groups[g];
      if (!list.length) { return; }
      var hid = id('g');
      var sec = h('section', { className: 'lab-group', 'aria-labelledby': hid }, [h('h3', { id: hid, text: R.groupLabels[g] })]);
      list.forEach(function (it) { sec.appendChild(consideration(it)); });
      groupsEl.appendChild(sec);
    });
    if (!res.groups.primary.length && !res.groups.additional.length && !res.groups.further.length) {
      groupsEl.appendChild(h('p', { className: 'lab-help', text: 'Your answers didn\'t point to anything specific. A fitting starts from what\'s actually happening, so that\'s where we\'d begin.' }));
    }
    if (res.uncertainties.unknowns.length) {
      var uid2 = id('g');
      groupsEl.appendChild(h('section', { className: 'lab-group lab-unknowns', 'aria-labelledby': uid2 }, [
        h('h3', { id: uid2, text: 'What a fitting would answer' }),
        h('ul', { className: 'lab-list' }, res.uncertainties.unknowns.map(function (u) { return h('li', { text: u.item }); }))
      ]));
    }
    var sid = id('g');
    var svcList = h('ul', { className: 'board-list lab-services' });
    res.services.forEach(function (s) {
      svcList.appendChild(h('li', null, [
        h('span', { className: 'name' }, [h('a', { href: s.href, text: s.name }), s.note ? h('small', { text: s.note }) : null]),
        h('span', { className: 'amt' + (/^\$/.test(s.price) ? '' : ' amt-text'), text: s.price })
      ]));
    });
    groupsEl.appendChild(h('section', { className: 'lab-group', 'aria-labelledby': sid }, [
      h('h3', { id: sid, text: 'Services that may apply' }),
      svcList,
      res.turnaround ? h('p', { className: 'lab-turnaround', text: res.turnaround }) : null
    ]));
    body.appendChild(groupsEl);

    var fig = flightFigure();
    drawFlight(fig, res.flight, false);
    body.appendChild(h('aside', { className: 'lab-results-aside', 'aria-label': 'Your ball flight' }, [fig.el]));
    wrap.appendChild(body);

    /* Actions */
    var status = h('p', { className: 'lab-status', role: 'status', 'aria-live': 'polite' });
    var shareUrl = window.location.href.split('#')[0] + '#r=' + Lab.encode(answers);
    var actions = h('div', { className: 'lab-actions' }, [
      h('div', { className: 'btn-row' }, [
        h('a', { className: 'btn btn-gold', href: 'contact.html?service=custom-fitting&lab=1#booking', text: 'Request a fitting', onclick: function () {
          try {
            window.sessionStorage.setItem(KEY_REPORT, JSON.stringify({ v: 1, customer: Lab.customerReport(res), fitter: Lab.fitterReport(res) }));
          } catch (e) { /* booking still works without the report */ }
        } }),
        h('button', { type: 'button', className: 'btn btn-outline', text: 'Copy share link', onclick: function () { copyLink(shareUrl, status, actions); } }),
        h('button', { type: 'button', className: 'btn btn-outline', text: 'Print or save as PDF', onclick: function () { window.print(); } }),
        h('button', { type: 'button', className: 'btn btn-outline', text: 'Start over', onclick: startOver })
      ]),
      h('p', { className: 'lab-share-note', text: 'Anyone with this link can see your answers. It holds your answers only, never your name or contact details.' }),
      status
    ]);
    wrap.appendChild(actions);
    var edits = h('p', { className: 'lab-edit' }, [
      h('button', { type: 'button', className: 'lab-skip', text: 'Change my answers', onclick: function () { go(prevBefore('results')); } })
    ]);
    if (answers.more !== 'y' && Lab.visibleQuestions(Object.assign({}, answers, { more: 'y' })).some(function (q) { return q.advanced; })) {
      edits.appendChild(h('button', { type: 'button', className: 'lab-skip', text: 'Add more detail', onclick: function () {
        answers.more = 'y'; saveAnswers(); go(nextAfter('more'));
      } }));
    }
    wrap.appendChild(edits);
    return wrap;
  }

  function consideration(it) {
    var art = h('article', { className: 'consideration' });
    art.appendChild(h('dl', null, [
      h('div', { className: 'c-what' }, [h('dt', { text: 'What we\'d evaluate' }), h('dd', { text: it.what })]),
      h('div', null, [h('dt', { text: 'Why it matters' }), h('dd', { text: it.why })])
    ]));
    art.appendChild(h('details', { className: 'c-tech' }, [
      h('summary', { text: 'Technical details' }),
      h('div', { className: 'c-tech-body' }, [h('p', { text: it.technical })])
    ]));
    art.appendChild(h('dl', null, [
      h('div', null, [h('dt', { text: 'How we\'d verify it' }), h('dd', null, instrumentText(it.verify))])
    ]));
    return art;
  }

  function copyLink(url, status, actions) {
    var done = function () { status.textContent = 'Link copied.'; };
    var fallback = function () {
      var old = actions.querySelector('.lab-share-field');
      if (old) { old.parentNode.removeChild(old); }
      var fid = id('share');
      var input = h('input', { id: fid, type: 'text', readonly: true, value: url });
      actions.insertBefore(h('label', { className: 'lab-share-field', 'for': fid }, [h('span', { text: 'Your share link' }), input]), status);
      input.focus();
      input.select();
      status.textContent = 'Copy the link from the box above.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }
  }

  function startOver() {
    try {
      window.sessionStorage.removeItem(KEY_ANSWERS);
      window.sessionStorage.removeItem(KEY_REPORT);
    } catch (e) { /* nothing stored */ }
    answers = {};
    current = null;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    go(ORDER[0]);
  }

  /* Print: open every technical-detail disclosure, then put them back */
  var openedForPrint = [];
  window.addEventListener('beforeprint', function () {
    openedForPrint = Array.prototype.filter.call(root.querySelectorAll('details:not([open])'), function (d) { d.open = true; return true; });
  });
  window.addEventListener('afterprint', function () {
    openedForPrint.forEach(function (d) { d.open = false; });
    openedForPrint = [];
  });

  window.addEventListener('hashchange', route);
  route();
})();

/* Fine Tune Service Estimator: the interface. Service picker, club groups, the live estimate panel,
   copy / print / reset, share-link restore and the booking hand-off.
   All arithmetic lives in calc.js; all prices and words live in pricing.js. */
(function () {
  'use strict';

  var E = window.FTGEstimate;
  var root = document.querySelector('[data-estimator]');
  if (!E || !root) { return; }
  var P = E.pricing;
  var T = P.text;
  var KEY = 'ftg-estimate';
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var TYPES = {};
  P.clubTypes.forEach(function (t) { TYPES[t.v] = t; });
  var GRIP_LABEL = { shop: 'New grip from us', own: 'My own new grip', reuse: 'Reuse my current grip' };
  var TIP_OPTS = [{ v: 'parallel', label: 'Parallel tip (0.370-inch, standard)' }, { v: 'taper', label: 'Taper tip' }, { v: 'unsure', label: 'Not sure, check for me' }];
  var PER_CLUB_TYPED = ['loftLie', 'calibration', 'ironSet', 'blueprint', 'regrip', 'gripSave', 'reshaft', 'adapter', 'shaftRemoval', 'shorten', 'assembly', 'swingWeight', 'repair', 'frequency'];

  var state = fresh();

  /* ---------- Tiny DOM helper (text only, never innerHTML) ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function h(tag, attrs, kids) {
    var svg = /^(svg|path)$/.test(tag);
    var el = svg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { return; }
        if (k === 'text') { el.textContent = v; }
        else if (k.slice(0, 2) === 'on') { el.addEventListener(k.slice(2), v); }
        else if (k === 'checked' || k === 'value') { el[k] = v; }
        else { el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v); }
      });
    }
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) { return; }
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }
  var money = E.money;
  function plural(n, one, many) { return n === 1 ? one : many; }
  /* Move focus without letting the browser scroll on its own, then bring the control (or its label, for a
     visually hidden radio or checkbox) into view. scrollIntoView honours html scroll-padding, so the
     control never ends up under the site header or the phone call/text bar (WCAG 2.2 2.4.11). */
  /* What the eye sees for a control: a visually hidden checkbox or radio is drawn by its label. */
  function boxOf(el) { return /^(checkbox|radio)$/.test(el.type) ? ((el.labels && el.labels[0]) || el.closest('label') || el) : el; }
  function reveal(el) {
    if (!el) { return; }
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    var t = boxOf(el);
    if (t.scrollIntoView) { t.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); }
  }
  var PICK = 'Pick a service to start.';
  var FINISH = 'Finish the choices below to see a price.';
  /* Plain words for "Are these the same clubs you're …?" (the first service of an overlap pair). */
  var SAME_AS = {
    regrip: 'regripping',
    reshaft: 'reshafting',
    assembly: 'having built (custom club assembly)',
    ironSet: 'having built as a custom iron set',
    calibration: 'having calibrated',
    loftLie: 'having loft & lie adjusted',
    gripSave: 'having grips removed or reinstalled'
  };
  /* Choice prompts stay neutral until the customer tries to copy, print or request with choices missing. */
  var tried = false;
  function isQtyError(e) { return e.field === 'qty' || e.field === 'count'; }

  /* ---------- State ---------- */
  function fresh() { return { split: false, groups: [{ name: '', services: {}, same: {} }] }; }
  function hasAny() { return state.groups.some(function (g) { return Object.keys(g.services).length > 0; }); }
  function defaultsFor(id) {
    if (id === 'calibration') { return { qty: '8', type: 'irons' }; }
    if (id === 'ironSet') { return { qty: '8', type: 'irons' }; }
    if (id === 'spotCheck' || id === 'fitting') { return {}; }
    if (id === 'repair' || id === 'frequency') { return { qty: '' }; }
    return { qty: '1' };
  }
  /* A selection from a link or storage: quantities become text in the fields again. */
  function fromSelection(sel) {
    var s = { split: !!sel.split, groups: [] };
    sel.groups.forEach(function (g) {
      var o = { name: g.name || '', services: {}, same: g.same ? JSON.parse(JSON.stringify(g.same)) : {} };
      ['type', 'shaft', 'tip', 'grip'].forEach(function (k) { if (g[k]) { o[k] = g[k]; } });
      if (g.count) { o.count = String(g.count); }
      Object.keys(g.services).forEach(function (id) {
        var t = JSON.parse(JSON.stringify(g.services[id]));
        if (t.qty !== undefined) { t.qty = String(t.qty); }
        o.services[id] = t;
      });
      s.groups.push(o);
    });
    if (!s.groups.length) { return fresh(); }
    if (s.groups.length > 1) { s.split = true; }
    return s;
  }

  /* One list -> groups: carry the single list's choices up to the group. */
  function toSplit() {
    var g = state.groups[0];
    var max = 0, types = [];
    Object.keys(g.services).forEach(function (id) {
      var s = g.services[id];
      var q = E.parseQty(s.qty);
      if (q.ok && q.value > max) { max = q.value; }
      if (s.type && types.indexOf(s.type) === -1) { types.push(s.type); }
      ['grip', 'shaft', 'tip'].forEach(function (k) {
        if (s[k] && !g[k] && !(k === 'grip' && s[k] === 'reuse' && id !== 'reshaft')) { g[k] = s[k]; }
        delete s[k];
      });
      delete s.type;
    });
    g.type = types.length === 1 ? types[0] : 'mixed';
    g.count = max ? String(max) : '';
    Object.keys(g.services).forEach(function (id) { if (g.services[id].qty === g.count) { g.services[id].qty = ''; } });
    state.split = true;
  }
  function toSingle() {
    var g = state.groups[0];
    Object.keys(g.services).forEach(function (id) {
      var s = g.services[id];
      if ((s.qty === '' || s.qty === undefined) && g.count && id !== 'fitting' && id !== 'spotCheck') { s.qty = g.count; }
      if (g.type && PER_CLUB_TYPED.indexOf(id) !== -1) { s.type = (id === 'calibration' || id === 'ironSet') && !(TYPES[g.type] && TYPES[g.type].eligible) ? 'irons' : g.type; }
      if (g.grip && P.services[id].gripOptions && P.services[id].gripOptions.indexOf(g.grip) !== -1) { s.grip = g.grip; }
      if (g.shaft && id === 'reshaft') { s.shaft = g.shaft; }
      if (g.tip && id === 'ironSet') { s.tip = g.tip; }
    });
    state.groups = [{ name: '', services: g.services, same: g.same || {} }];
    state.split = false;
  }

  /* ---------- Shell ---------- */
  root.textContent = '';
  var msg = h('p', { className: 'est-msg', role: 'status' });
  /* Phones: a slim in-flow link to the summary after the form. It never floats over the form. */
  var jump = h('button', { type: 'button', className: 'lab-skip est-jump', text: 'View estimate', onclick: function () {
    panel.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    panel.focus({ preventScroll: true });
  } });
  var formEl = h('div', { className: 'est-form' });
  var live = h('p', { className: 'visually-hidden', 'aria-live': 'polite', 'aria-atomic': 'true' });
  var fig = h('p', { className: 'est-fig' });
  var sum = h('dl', { className: 'readout-grid est-sum' });
  var linesEl = h('div', { className: 'est-lines' });
  var blocksEl = h('div', { className: 'est-blocks' });
  var status = h('p', { className: 'lab-status', role: 'status', 'aria-live': 'polite' });
  var request = h('a', { className: 'btn btn-gold', href: 'contact.html#booking', text: 'Send this estimate', onclick: function (e) { if (missing()) { e.preventDefault(); return; } handOff(); } });
  var actions = h('div', { className: 'lab-actions est-actions' }, [
    h('div', { className: 'btn-row' }, [
      request,
      h('a', { className: 'btn btn-outline', href: 'tel:' + T.tel, 'aria-label': 'Arrange a drop-off: call or text ' + T.phone, text: 'Call or text to drop off' })
    ]),
    h('p', { className: 'lab-edit' }, [
      h('button', { type: 'button', className: 'lab-skip', text: 'Copy estimate', onclick: copyText }),
      h('button', { type: 'button', className: 'lab-skip', text: 'Print or save as PDF', onclick: printIt }),
      h('button', { type: 'button', className: 'lab-skip', text: 'Reset', onclick: reset })
    ]),
    h('p', { className: 'lab-share-note', text: 'The page address holds your selections only, never prices, your name or contact details.' }),
    status
  ]);
  var panel = h('aside', { className: 'est-panel', id: 'est-panel', 'aria-labelledby': 'est-panel-title', tabindex: '-1' }, [
    h('h3', { id: 'est-panel-title', text: 'Your estimate' }),
    fig, sum, linesEl, blocksEl, actions
  ]);
  var printPre = h('pre', { className: 'est-print', 'aria-hidden': 'true' });
  root.appendChild(h('div', { className: 'est-grid' }, [h('div', { className: 'est-main' }, [msg, jump, formEl]), panel]));
  root.appendChild(live);
  root.appendChild(printPre);

  /* ---------- Form ---------- */
  function svcHint(id) {
    var s = P.services[id];
    switch (id) {
      case 'calibration': return money(s.price.cents) + ' up to ' + s.price.upTo + ' irons or wedges, ' + money(s.price.extraCents) + ' each after';
      case 'regrip': return money(s.prices.shop.cents) + ' per club, plus the grip you choose, or ' + money(s.prices.own.cents) + ' per club with your own grips';
      case 'putterGrip': return money(s.price.cents) + ' labor, whoever supplies the grip';
      case 'gripSave': return money(s.modes.remove.cents) + ' to remove intact, ' + money(s.modes.reinstall.cents) + ' to reinstall';
      case 'reshaft': return money(s.prices.steel.cents) + ' steel or ' + money(s.prices.graphite.cents) + ' graphite, per club; grip work extra';
      case 'adapter': case 'shaftRemoval': return money(s.price.cents) + ' per operation (each adapter or removal), when it is not part of a reshaft';
      case 'shorten': return money(s.price.cents) + ' per club. Regrip is extra.';
      case 'ironSet': return money(s.price.cents) + ' for 8 irons with standard parallel-tip (0.370-inch) shafts; otherwise ' + money(s.price.perClubCents) + ' per club';
      case 'swingWeight': return 'Lead tape ' + money(s.methods.lead.cents) + ', tip weight ' + money(s.methods.tip.cents) + ', per club';
      case 'repair': return 'Quoted per job';
      case 'frequency': return 'Custom quote';
      case 'fitting': return 'By appointment, custom quote';
      case 'spotCheck': return 'Free, one club per visit';
      default: return money(s.price.cents) + ' per club';
    }
  }

  function toggle(name, legend, opts, current, onpick, errId) {
    var lid = name + '-l';
    var wrap = h('div', { className: 'lab-toggle', role: 'radiogroup', id: name, 'aria-labelledby': lid, 'aria-describedby': errId || null });
    opts.forEach(function (o) {
      wrap.appendChild(h('label', { className: 'lab-toggle-opt' }, [
        h('input', { type: 'radio', className: 'choice-input', name: name, id: name + '-' + o.v, value: o.v, checked: current === o.v, onchange: function () { onpick(o.v); } }),
        h('span', { text: o.label })
      ]));
    });
    return h('div', { className: 'est-field' }, [h('p', { className: 'est-label', id: lid, text: legend }), wrap]);
  }
  function check(idv, label, on, onchange) {
    return h('div', { className: 'checkbox-row est-check' }, [
      h('input', { type: 'checkbox', id: idv, checked: !!on, onchange: function (e) { onchange(e.target.checked); } }),
      h('label', { 'for': idv, text: label })
    ]);
  }
  /* unit: [one, many]; fallback: the count the field stands for while it is empty (a group's "All 8"). */
  function numberField(idv, label, value, placeholder, oninput, unit, fallback) {
    var unitFor = function (v) { var q = E.parseQty(v); var n = q.ok ? q.value : fallback; return plural(n, unit[0], unit[1]); };
    var unitEl = unit ? h('span', { className: 'lab-unit', text: unitFor(value) }) : null;
    return h('div', { className: 'est-field est-num' }, [
      h('label', { className: 'est-label', 'for': idv, text: label }),
      h('span', { className: 'lab-input-wrap' }, [
        h('input', { id: idv, type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', maxlength: '3', value: value || '', placeholder: placeholder || null,
          'aria-describedby': idv + '-err', oninput: function (e) { if (unitEl) { unitEl.textContent = unitFor(e.target.value); } oninput(e.target.value); }, onchange: later }),
        unitEl
      ]),
      h('p', { className: 'field-error', id: idv + '-err', 'aria-live': 'polite' })
    ]);
  }
  function typeSelect(idv, value, onlyEligible, onchange) {
    var sel = h('select', { id: idv, onchange: function (e) { onchange(e.target.value); } });
    P.clubTypes.forEach(function (t) {
      if (onlyEligible && !t.eligible) { return; }
      sel.appendChild(h('option', { value: t.v, text: t.label }));
    });
    sel.value = value;
    return h('div', { className: 'field est-field est-type' }, [h('label', { 'for': idv, className: 'est-label', text: 'Club type' }), sel]);
  }

  function serviceRow(gi, g, id, pairs) {
    var def = P.services[id];
    var base = 'est-g' + gi + '-' + id;
    var s = g.services[id];
    var row = h('div', { className: 'est-svc' + (s ? ' is-on' : '') });
    row.appendChild(h('label', { className: 'choice' }, [
      h('input', { className: 'choice-input', type: 'checkbox', id: base, checked: !!s, 'aria-describedby': base + '-err', onchange: function (e) {
        if (e.target.checked) { g.services[id] = defaultsFor(id); } else { delete g.services[id]; }
        later();
      } }),
      h('span', { className: 'choice-mark', 'aria-hidden': 'true' }, [h('svg', { viewBox: '0 0 16 16', focusable: 'false' }, [h('path', { d: 'M3.2 8.4l3 3 6.4-7' })])]),
      h('span', { className: 'choice-text' }, [def.label, h('small', { text: svcHint(id) })])
    ]));
    if (!s) { return row; }

    var d = h('div', { className: 'est-detail' });
    /* The line amount, right where the choice is made (filled by update()). */
    d.appendChild(h('p', { className: 'est-inline instr', id: base + '-amt' }));
    var n = state.split ? E.parseQty(g.count) : { ok: false };
    if (id !== 'spotCheck' && id !== 'fitting') {
      var unitWords = id === 'putterGrip' ? ['putter', 'putters'] : (id === 'adapter' || id === 'shaftRemoval') ? ['operation', 'operations'] : ['club', 'clubs'];
      var optional = id === 'repair' || id === 'frequency';
      var lbl = 'How many ' + unitWords[1] + '?' + (optional ? ' (optional)' : '');
      var ph = state.split && n.ok ? 'All ' + n.value : '';
      d.appendChild(numberField(base + '-qty', state.split && n.ok ? 'How many of the ' + n.value + ' ' + plural(n.value, 'club', 'clubs') + '?' : lbl, s.qty, ph, function (v) { s.qty = v; update(); }, unitWords, n.ok ? n.value : null));
    }
    if (!state.split && PER_CLUB_TYPED.indexOf(id) !== -1) {
      var eligibleOnly = id === 'calibration' || id === 'ironSet';
      d.appendChild(typeSelect(base + '-type', s.type || (eligibleOnly ? 'irons' : 'mixed'), eligibleOnly, function (v) { s.type = v; later(); }));
    }
    if (!state.split && def.gripOptions) {
      d.appendChild(toggle(base + '-grip', id === 'reshaft' ? 'Grip for the new shaft' : 'Grips', def.gripOptions.map(function (v) { return { v: v, label: GRIP_LABEL[v] }; }), s.grip, function (v) { s.grip = v; later(); }, base + '-err'));
    }
    if (!state.split && id === 'reshaft') {
      d.appendChild(toggle(base + '-shaft', 'Shaft', [{ v: 'steel', label: 'Steel' }, { v: 'graphite', label: 'Graphite' }], s.shaft, function (v) { s.shaft = v; later(); }, base + '-err'));
    }
    if (!state.split && id === 'ironSet') {
      d.appendChild(toggle(base + '-tip', 'Shaft tip type', TIP_OPTS, s.tip, function (v) { s.tip = v; later(); }, base + '-err'));
    }
    if (def.methods) {
      d.appendChild(toggle(base + '-method', 'Method', Object.keys(def.methods).map(function (k) { return { v: k, label: def.methods[k].label }; }), s.method, function (v) { s.method = v; later(); }, base + '-err'));
    }
    if (def.modes) {
      d.appendChild(toggle(base + '-mode', 'What do you need?', [{ v: 'remove', label: 'Remove intact' }, { v: 'reinstall', label: 'Reinstall' }, { v: 'both', label: 'Both' }], s.mode, function (v) { s.mode = v; later(); }, base + '-err'));
    }
    if (id === 'reshaft') { d.appendChild(check(base + '-adapter', 'A standard adapter is needed (for example, an adjustable driver)', s.adapter, function (v) { if (v) { s.adapter = true; } else { delete s.adapter; } later(); })); }
    if (id === 'reshaft' || id === 'adapter' || id === 'shaftRemoval') { d.appendChild(check(base + '-complex', 'Something unusual or complex (we quote that part)', s.complex, function (v) { if (v) { s.complex = true; } else { delete s.complex; } later(); })); }
    if (id === 'reshaft' || id === 'assembly' || id === 'ironSet' || id === 'adapter') {
      d.appendChild(check(base + '-own', id === 'reshaft' ? 'I\'m supplying the shafts' : id === 'adapter' ? 'I\'m supplying the adapters' : 'I\'m supplying the heads, shafts and grips', s.own, function (v) { if (v) { s.own = true; } else { delete s.own; } later(); }));
    }
    pairs.filter(function (p) { return p.group === gi && p.b === id; }).forEach(function (p) {
      d.appendChild(toggle('est-g' + gi + '-pair-' + p.a + '-' + p.b, SAME_AS[p.a] ? 'Are these the same clubs you\'re ' + SAME_AS[p.a] + '?' : 'Are these the same clubs as your ' + p.labelA.toLowerCase() + '?',
        [{ v: 'same', label: 'Same clubs' }, { v: 'diff', label: 'Different clubs' }, { v: 'unsure', label: 'Not sure' }], p.value,
        function (v) { g.same = g.same || {}; g.same[p.key] = v; later(); }));
    });
    d.appendChild(h('p', { className: 'field-error', id: base + '-err', 'aria-live': 'polite' }));
    d.appendChild(h('details', { className: 'c-tech' }, [
      h('summary', { text: 'What it involves and why it helps' }),
      h('div', { className: 'c-tech-body' }, [h('p', { text: def.explain.involves }), h('p', { text: def.explain.helps })])
    ]));
    row.appendChild(d);
    return row;
  }

  function groupBlock(g, gi, pairs) {
    var base = 'est-g' + gi;
    var set = h('fieldset', { className: 'est-group' });
    var title = state.split ? (g.name || 'Group ' + (gi + 1)) : 'My clubs';
    set.appendChild(h('legend', { className: 'est-legend', text: title }));
    if (state.split) {
      var f = h('div', { className: 'est-gfields' });
      f.appendChild(h('div', { className: 'field est-field' }, [
        h('label', { 'for': base + '-name', className: 'est-label', text: 'Group name' }),
        h('input', { id: base + '-name', type: 'text', maxlength: String(P.limits.maxNameLength), autocomplete: 'off', value: g.name, placeholder: 'For example: Irons 5–PW',
          oninput: function (e) { g.name = e.target.value; update(); }, onchange: later })
      ]));
      f.appendChild(typeSelect(base + '-type', g.type || 'mixed', null, function (v) { g.type = v; later(); }));
      f.appendChild(numberField(base + '-count', 'Number of clubs', g.count, '', function (v) { g.count = v; update(); }, ['club', 'clubs'], null));
      var sv = g.services;
      if (sv.reshaft) { f.appendChild(toggle(base + '-shaft', 'Shaft', [{ v: 'steel', label: 'Steel' }, { v: 'graphite', label: 'Graphite' }], g.shaft, function (v) { g.shaft = v; later(); })); }
      if (sv.ironSet) { f.appendChild(toggle(base + '-tip', 'Shaft tip type', TIP_OPTS, g.tip, function (v) { g.tip = v; later(); })); }
      if (sv.regrip || sv.putterGrip || sv.reshaft) {
        var gopts = sv.reshaft ? ['shop', 'own', 'reuse'] : ['shop', 'own'];
        f.appendChild(toggle(base + '-grip', 'Grips', gopts.map(function (v) { return { v: v, label: GRIP_LABEL[v] }; }), g.grip, function (v) { g.grip = v; later(); }));
      }
      set.appendChild(f);
    }
    P.categories.forEach(function (c) {
      var list = h('div', { className: 'choice-list est-list-svc' });
      c.services.forEach(function (id) { list.appendChild(serviceRow(gi, g, id, pairs)); });
      set.appendChild(h('div', { className: 'est-cat' }, [h('p', { className: 'est-cat-title', text: c.label }), list]));
    });
    if (state.split && state.groups.length > 1) {
      set.appendChild(h('p', { className: 'lab-edit' }, [h('button', { type: 'button', className: 'lab-skip', id: base + '-remove', text: 'Remove ' + title, onclick: function () {
        state.groups.splice(gi, 1);
        say('Group removed.');
        later('est-add');
      } })]));
    }
    return set;
  }

  function renderForm() {
    var pairs = E.pairsToAsk(state);
    formEl.textContent = '';
    state.groups.forEach(function (g, gi) { formEl.appendChild(groupBlock(g, gi, pairs)); });
    var foot = h('p', { className: 'lab-edit est-foot' });
    if (!state.split) {
      foot.appendChild(h('button', { type: 'button', className: 'lab-skip', id: 'est-split', text: 'Split into groups', onclick: function () { toSplit(); later('est-g0-name'); } }));
      foot.appendChild(h('span', { className: 'est-foot-note', text: 'For different work on different clubs, such as irons, a driver and a putter.' }));
    } else {
      if (state.groups.length < P.limits.maxGroups) {
        foot.appendChild(h('button', { type: 'button', className: 'lab-skip', id: 'est-add', text: 'Add a group', onclick: function () {
          state.groups.push({ name: '', services: {}, same: {} });
          later('est-g' + (state.groups.length - 1) + '-name');
        } }));
      } else {
        foot.appendChild(h('span', { className: 'est-foot-note', text: 'Up to ' + P.limits.maxGroups + ' groups. ' + T.qtyLarge }));
      }
      if (state.groups.length === 1) {
        foot.appendChild(h('button', { type: 'button', className: 'lab-skip', id: 'est-unsplit', text: 'Back to one list', onclick: function () { toSingle(); later('est-split'); } }));
      }
    }
    formEl.appendChild(foot);
  }

  /* Re-render after the event settles, then put focus back where it was (by id). */
  var pending = 0;
  function later(focusId) {
    window.clearTimeout(pending);
    pending = window.setTimeout(function () {
      var a = document.activeElement;
      var fid = typeof focusId === 'string' ? focusId : (a && a.id && formEl.contains(a) ? a.id : null);
      var caret = a && a.selectionStart !== undefined && a.type === 'text' ? a.selectionStart : null;
      renderForm();
      update();
      var el = fid ? document.getElementById(fid) : null;
      if (!el && typeof focusId === 'string') { el = document.getElementById('est-add') || document.getElementById('est-split'); }
      if (el && (typeof focusId === 'string' || formEl.contains(el))) {
        if (typeof focusId === 'string') { reveal(el); } else { el.focus({ preventScroll: true }); }
        if (caret !== null && el.setSelectionRange && el.type === 'text') { try { el.setSelectionRange(caret, caret); } catch (e) { /* not a text field */ } }
      }
    }, 0);
  }

  /* ---------- Panel ---------- */
  var rows = {};
  var lastHeadline = '';
  var liveTimer = 0;
  function update() {
    var est = E.estimate(state);
    if (!est.errors.length) { tried = false; }
    showErrors(est);
    /* No service ticked: pick one. Services ticked but choices missing: finish them (the list is in the panel). */
    var finishing = est.isEmpty && hasAny() && est.errors.length > 0;
    fig.textContent = est.isEmpty ? (finishing ? FINISH : PICK) : est.headline;
    fig.classList.toggle('is-empty', est.isEmpty);
    jump.textContent = est.isEmpty ? 'View estimate' : 'View estimate: ' + est.headline;
    drawInline(est);

    sum.textContent = '';
    var priced = est.lines.some(function (l) { return l.kind === 'fixed' || l.kind === 'variable'; });
    if (priced && (est.variableItems.length || est.conditional.length || est.customQuote.length)) {
      cell('Labor at published prices', money(est.fixedLabor));
      if (est.variableItems.length) {
        cell('Variable labor', money(est.variableMin) + '–' + money(est.variableMax), 'a range until confirmed');
        cell('Estimated labor range', money(est.laborRange.min) + '–' + money(est.laborRange.max));
      }
    }
    sum.hidden = !sum.childNodes.length;

    drawLines(est);
    drawBlocks(est);
    request.setAttribute('href', est.isEmpty ? 'contact.html#booking' : 'contact.html?service=' + E.contactService(state) + '&estimate=1#booking');
    syncHash();
    var said = est.isEmpty ? (finishing ? FINISH : '') : est.headline;
    if (said !== lastHeadline) {
      lastHeadline = said;
      window.clearTimeout(liveTimer);
      liveTimer = window.setTimeout(function () { live.textContent = est.isEmpty ? (finishing ? FINISH : 'Estimate cleared.') : 'Estimate: ' + est.headline.replace(/–/g, ' to '); }, 700);
    }
    return est;
  }
  /* Under each ticked service: its own line amount, e.g. "8 × $7 = $56", "Custom quote required". */
  function inlineText(l) {
    var g = l.shopGrips ? (l.shopGrips === 1 ? ' + grip' : ' + grips') : '';
    if (l.kind === 'fixed') { return l.calc === 'package' ? l.amount + ' package' : (l.calc && l.calc.indexOf('×') !== -1 ? l.calc + ' = ' : '') + l.amount + g; }
    if (l.kind === 'variable') { return l.amount + g + ', a range until confirmed'; }
    if (l.kind === 'included') { return 'Included'; }
    if (l.kind === 'free') { return '$0, free'; }
    return l.amount;
  }
  function drawInline(est) {
    state.groups.forEach(function (g, gi) {
      Object.keys(g.services).forEach(function (id) {
        var el = document.getElementById('est-g' + gi + '-' + id + '-amt');
        if (!el) { return; }
        var mine = est.lines.filter(function (l) { return l.group === gi && l.service === id; });
        el.textContent = '';
        mine.forEach(function (l) { el.appendChild(h('span', { text: (mine.length > 1 ? l.label + ': ' : '') + inlineText(l) })); });
      });
    });
  }
  function cell(label, value, src) {
    sum.appendChild(h('div', { className: 'readout-cell' }, [h('dt', { text: label }), h('dd', null, [h('b', { text: value }), src ? h('span', { className: 'readout-src', text: src }) : null])]));
  }

  function rowFor(l) {
    var amt = l.kind === 'fixed' || l.kind === 'variable' || l.kind === 'free' ? l.amount + (l.shopGrips ? (l.shopGrips === 1 ? ' + grip' : ' + grips') : '') : l.amount;
    var sub = [l.clubs, l.kind === 'fixed' && l.calc && l.calc.indexOf('×') !== -1 ? l.calc : (l.kind === 'fixed' && l.calc && l.calc !== 'package' ? l.calc : null)].filter(Boolean).join(' · ');
    var notes = l.detail.concat(l.flags);
    return h('li', { 'data-key': l.key }, [h('div', null, [
      h('span', { className: 'est-name' }, [l.label, sub ? h('small', { text: sub }) : null].concat(notes.map(function (n) { return h('small', { className: 'est-note', text: n }); }))),
      h('span', { className: 'est-amt' + (/^\$/.test(amt) ? '' : ' is-text'), text: amt })
    ])]);
  }
  function drawLines(est) {
    var animate = !reduceMotion.matches;
    var old = rows;
    var oldOrder = Array.prototype.map.call(linesEl.querySelectorAll('li[data-key]'), function (li) { return li.getAttribute('data-key'); });
    rows = {};
    linesEl.textContent = '';
    est.groups.forEach(function (G) {
      if (!G.lines.length) { return; }
      var ul = h('ul', { className: 'est-list', 'aria-label': G.name });
      G.lines.forEach(function (l) {
        var li = rowFor(l);
        if (animate && !old[l.key]) { li.className = 'is-in'; }
        rows[l.key] = li;
        ul.appendChild(li);
      });
      if (est.groups.filter(function (x) { return x.lines.length; }).length > 1 || state.split) { linesEl.appendChild(h('p', { className: 'est-gname', text: G.name })); }
      linesEl.appendChild(ul);
    });
    if (!animate) { return; }
    /* Leaving lines fade and close where they were (140ms), then go. */
    oldOrder.forEach(function (key, i) {
      if (rows[key] || !old[key]) { return; }
      var ghost = old[key];
      ghost.className = 'is-out';
      ghost.setAttribute('aria-hidden', 'true');
      var prevKey = oldOrder.slice(0, i).reverse().filter(function (k) { return rows[k]; })[0];
      var anchor = prevKey ? rows[prevKey] : null;
      if (anchor && anchor.parentNode) { anchor.parentNode.insertBefore(ghost, anchor.nextSibling); }
      else { var ul = linesEl.querySelector('ul'); if (ul) { ul.insertBefore(ghost, ul.firstChild); } else { return; } }
      window.setTimeout(function () { if (ghost.parentNode) { ghost.parentNode.removeChild(ghost); } }, 140);
    });
  }
  function block(title, items, cls) {
    if (!items.length) { return; }
    blocksEl.appendChild(h('div', { className: 'est-block' + (cls ? ' ' + cls : '') }, [
      h('p', { className: 'est-block-title', text: title }),
      h('ul', null, items.map(function (t) { return h('li', { text: t }); }))
    ]));
  }
  function partText(p) { return p.part + ' for ' + p.clubs + (p.clubs === 1 ? ' club' : ' clubs') + (state.split ? ' (' + p.group + ')' : ''); }
  function drawBlocks(est) {
    blocksEl.textContent = '';
    var todo = est.errors.map(function (e) {
      var g = state.groups[e.group];
      var where = e.service ? P.services[e.service].label : 'Number of clubs';
      return (state.split ? (g && g.name ? g.name : 'Group ' + (e.group + 1)) + ', ' : '') + where + ': ' + e.message;
    });
    block('Still to choose', todo, 'is-todo' + (tried ? ' is-err' : ''));
    est.conditional.forEach(function (c) { block('Depends on tip type', [c.label + ': ' + c.text]); });
    block('Parts not yet priced', est.partsNotPriced.filter(function (p) { return !p.supplying; }).map(partText));
    block(T.supplying, est.partsNotPriced.filter(function (p) { return p.supplying; }).map(partText));
    block(T.customQuote, est.customQuote.map(function (q) { return q.label + (state.split ? ' (' + q.group + ')' : ''); }));
    block('Worth knowing', est.comparisons.concat(est.notes).map(strip));
    block(T.ownerConfirm, est.flags.map(strip), 'is-flag');
    var fine = [];
    if (est.turnaround48) { fine.push(h('p', { className: 'est-48', text: T.turnaround48 })); }
    fine.push(h('p', { text: T.taxParts }));
    fine.push(h('p', { text: T.preliminary }));
    fine.push(h('p', { className: 'est-ver', text: 'Pricing version ' + P.PRICING_VERSION + '. Prices from the board below.' }));
    blocksEl.appendChild(h('div', { className: 'est-fine' }, fine));
  }
  function strip(s) { return state.split ? s : s.replace(/^My clubs: /, ''); }

  /* The control a message belongs to: the field itself, or (in groups) the group's own choice. */
  function controlFor(e) {
    var base = 'est-g' + e.group + (e.service ? '-' + e.service : '');
    return document.getElementById(base + '-' + e.field) || (state.split ? document.getElementById('est-g' + e.group + '-' + e.field) : null);
  }
  function showErrors(est) {
    Array.prototype.forEach.call(formEl.querySelectorAll('.field-error'), function (p) { p.textContent = ''; p.classList.remove('is-todo'); });
    Array.prototype.forEach.call(formEl.querySelectorAll('[aria-invalid]'), function (i) { i.removeAttribute('aria-invalid'); });
    est.errors.forEach(function (e) {
      var base = 'est-g' + e.group + (e.service ? '-' + e.service : '');
      var target = document.getElementById(base + '-' + (isQtyError(e) ? e.field : 'x') + '-err') || document.getElementById(base + '-err');
      var input = controlFor(e);
      var neutral = !isQtyError(e) && !tried;
      if (target) {
        target.textContent = e.message;
        if (neutral) { target.classList.add('is-todo'); }
      }
      if (input && !neutral) { input.setAttribute('aria-invalid', 'true'); }
    });
  }
  /* Copy, Print or Request with something still to choose: mark what is missing (now in red), say so, and
     take focus to the first one. Returns true when the action should not go ahead. */
  function missing() {
    var est = E.estimate(state);
    if (!est.errors.length) { return false; }
    tried = true;
    update();
    say(est.errors.length === 1 ? 'One choice is still missing. It is marked in the form.' : est.errors.length + ' choices are still missing. They are marked in the form.');
    var c = controlFor(est.errors[0]);
    if (c && c.getAttribute('role') === 'radiogroup') { c = c.querySelector('input'); }
    if (!c && est.errors[0].service) { c = document.getElementById('est-g' + est.errors[0].group + '-' + est.errors[0].service); }
    reveal(c);
    return true;
  }

  /* ---------- Share link, storage and actions ---------- */
  function syncHash() {
    var url = window.location.pathname + window.location.search;
    try {
      if (hasAny()) { history.replaceState(null, '', url + '#est=' + E.encode(state)); }
      else if (/^#est=/.test(window.location.hash)) { history.replaceState(null, '', url); }
    } catch (e) { /* file:// or a locked-down browser: the estimate still works */ }
  }
  function handOff() {
    if (!hasAny()) { return; }
    var est = E.estimate(state);
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ version: P.PRICING_VERSION, selections: E.clean(state), text: E.toText(est) }));
    } catch (e) { /* booking still works without the estimate */ }
  }
  function say(t) { status.textContent = t; }
  function copyText() {
    if (missing()) { return; }
    var text = E.toText(E.estimate(state));
    var done = function () { say('Estimate copied.'); };
    var fallback = function () {
      var old = actions.querySelector('.lab-share-field');
      if (old) { old.parentNode.removeChild(old); }
      var ta = h('textarea', { id: 'est-copy', readonly: true, rows: '8' });
      ta.value = text;
      actions.insertBefore(h('label', { className: 'lab-share-field', 'for': 'est-copy' }, [h('span', { text: 'Your estimate' }), ta]), status);
      reveal(ta); ta.select();
      say('Copy the estimate from the box above.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); }
    else { fallback(); }
  }
  function printIt() {
    if (missing()) { return; }
    printPre.textContent = E.toText(E.estimate(state));
    document.body.classList.add('est-printing');
    window.print();
  }
  window.addEventListener('beforeprint', function () { printPre.textContent = E.toText(E.estimate(state)); });
  window.addEventListener('afterprint', function () { document.body.classList.remove('est-printing'); });
  function reset() {
    state = fresh();
    tried = false;
    try { window.sessionStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    var old = actions.querySelector('.lab-share-field');
    if (old) { old.parentNode.removeChild(old); }
    msg.textContent = '';
    renderForm();
    update();
    say('Estimate cleared.');
  }

  /* A status line ("Estimate cleared.", "Estimate copied.") describes the last action only: the next change
     to the form clears it. Capture phase, so an action that says something new (Remove group) still can. */
  ['input', 'change', 'click'].forEach(function (type) {
    formEl.addEventListener(type, function (e) {
      if (type === 'click' && !(e.target.closest && e.target.closest('button'))) { return; }
      if (status.textContent) { say(''); }
    }, true);
  });

  /* Focus that lands under the site header or the phone call/text bar (Tab, or a re-render) is brought clear
     of it. Chrome does not apply scroll-padding to a control that is inside the viewport but under a fixed bar. */
  root.addEventListener('focusin', function (e) {
    var t = e.target;
    var box = boxOf(t);
    if (!box.getBoundingClientRect || panel.contains(t) && window.getComputedStyle(panel).position === 'sticky') { return; }
    var cs = window.getComputedStyle(document.documentElement);
    var top = parseFloat(cs.scrollPaddingTop) || 0, bottom = parseFloat(cs.scrollPaddingBottom) || 0;
    var r = box.getBoundingClientRect();
    if (r.top < top || r.bottom > window.innerHeight - bottom) { box.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); }
  });

  /* ---------- Restore from a share link ---------- */
  /* onLoad: on page load an unreadable link starts the estimator fresh; while the page is open
     (a link pasted into the address bar) the current estimate is kept. */
  function restore(code, onLoad) {
    var d = E.decode(code);
    if (d.ok) {
      state = fromSelection(d.selection);
      msg.textContent = d.stale ? T.stale : '';
      return true;
    }
    msg.textContent = T.unreadable + (onLoad ? ' The estimator starts fresh.' : ' Your current estimate is unchanged.');
    if (onLoad) { try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ } }
    return false;
  }
  var m = /^#est=(.*)$/.exec(window.location.hash);
  if (m) { restore(m[1], true); }
  /* A share link opened while services.html is already open only changes the hash: read it then too. */
  window.addEventListener('hashchange', function () {
    var link = /^#est=(.*)$/.exec(window.location.hash);
    if (!link || (hasAny() && link[1] === E.encode(state))) { return; }
    tried = false;
    say('');
    var old = actions.querySelector('.lab-share-field');
    if (old) { old.parentNode.removeChild(old); }
    restore(link[1], false);
    renderForm();
    update();
  });
  renderForm();
  update();
  lastHeadline = '';
})();

/* Build Your Set: the interface. Steps rendered from the catalog, a live build sheet, share links,
   copy / print / reset and the booking hand-off. All rules live in compat.js, all money in price.js,
   all products in catalog.js. Text only (never innerHTML). */
(function () {
  'use strict';

  var CAT = window.FTGCatalog;
  var C = window.FTGCompat;
  var B = window.FTGBuild;
  var root = document.querySelector('[data-cfg]');
  if (!CAT || !C || !B || !root || !CAT.heads.length) { return; }
  var stepsEl = root.querySelector('[data-cfg-steps]');
  var panel = root.querySelector('[data-cfg-panel]');
  var head = CAT.heads[0];
  var D = C.DISCUSS;
  var KEY = 'ftg-build';
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var state = C.blank(CAT);
  var touched = false;

  /* ---------- DOM helper ---------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) { return; }
      if (k === 'text') { el.textContent = v; }
      else if (k.slice(0, 2) === 'on') { el.addEventListener(k.slice(2), v); }
      else if (k === 'checked' || k === 'value' || k === 'selected') { el[k] = v; }
      else { el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v); }
    });
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined && c !== false) { el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); } });
    return el;
  }
  function clear(el) { while (el.firstChild) { el.removeChild(el.firstChild); } }
  var uid = 0;
  function id(p) { uid += 1; return 'cfg-' + p + '-' + uid; }
  function money(c) { return B.money(c); }
  /* A part's price as shown: an approved price, the catalog's own wording ("Contact us for pricing"), or a quote. */
  function priceOf(x) { return x.priceText || (typeof x.priceCents === 'number' ? money(x.priceCents) : B.QUOTE); }
  var COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  function countWord(n) { return COUNT[n] || String(n); }
  function range(list) { var lo = Math.min.apply(null, list); var hi = Math.max.apply(null, list); return lo === hi ? lo + ' g' : lo + '–' + hi + ' g'; }
  function uniq(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }); }

  /* A ruled radio row (the Lab's answer row). */
  function choice(name, value, label, note, onPick) {
    var input = h('input', { className: 'choice-input', type: 'radio', name: name, value: String(value), onchange: function () { onPick(value); } });
    return h('label', { className: 'choice' }, [input, h('span', { className: 'choice-mark', 'aria-hidden': 'true' }), h('span', { className: 'choice-text' }, [label, note ? h('small', { text: note }) : null])]);
  }
  function group(legend, rows, extra) {
    return h('fieldset', { className: 'cfg-field' }, [h('legend', { className: 'cfg-legend', text: legend }), extra || null, h('div', { className: 'choice-list' }, rows)]);
  }
  function details(summary, body) {
    return h('details', { className: 'c-tech cfg-tech' }, [h('summary', { text: summary }), h('div', { className: 'c-tech-body' }, body)]);
  }
  function setRadio(name, value) {
    Array.prototype.forEach.call(root.querySelectorAll('input[name="' + name + '"]'), function (i) { i.checked = value !== null && value !== undefined && i.value === String(value); });
  }

  /* ---------- Step 1: head ---------- */
  var headMsg = h('div', { className: 'cfg-msgs', 'aria-live': 'polite' });
  function stepHead() {
    var lofts = head.lofts.map(function (l) {
      var note = l.hands.length === 2 ? 'Right- and left-handed' : (l.hands[0] === 'right' ? 'Right-handed only' : 'Left-handed only');
      return choice('cfg-loft', l.id, C.fmtLoft(l.loft), note, function (v) { state.loft = v; changed('head'); });
    });
    lofts.push(choice('cfg-loft', D, 'Discuss at my fitting', 'We’ll choose it with you on the launch monitor', function () { state.loft = D; changed('head'); }));
    var specs = h('dl', { className: 'readout-grid cfg-specs' }, head.specs.map(function (s) {
      return h('div', { className: 'readout-cell' }, [h('dt', { text: s.label }), h('dd', null, [h('b', { text: s.value }), s.note ? h('span', { className: 'readout-src', text: s.note }) : null])]);
    }));
    var priceLine = typeof head.priceCents === 'number' ? money(head.priceCents) : B.QUOTE;
    return h('section', { className: 'cfg-step', id: 'cfg-step-head', 'aria-labelledby': 'cfg-h-head' }, [
      h('h3', { className: 'cfg-step-title', id: 'cfg-h-head' }, [h('span', { className: 'cfg-n', 'aria-hidden': 'true', text: '1' }), 'Head: ' + head.manufacturer + ' ' + head.model]),
      h('p', { className: 'cfg-lead', text: head.description }),
      group('Which hand do you play?', [
        choice('cfg-hand', 'right', 'Right-handed', null, function (v) { state.hand = v; changed('head'); }),
        choice('cfg-hand', 'left', 'Left-handed', 'Made in 10.5°', function (v) { state.hand = v; changed('head'); })
      ]),
      group('Loft', lofts, h('p', { className: 'cfg-hint', text: 'Nominal head loft. The adjustable hosel fine-tunes it at your fitting.' })),
      headMsg,
      h('p', { className: 'cfg-facts' }, [h('span', null, ['Head: ', h('b', { text: priceLine })]), h('span', { text: head.availability.label }), head.sleeve.included ? h('span', { text: 'Adapter sleeve included' }) : null]),
      details('Specifications, as published by KZG', [specs, h('p', { text: head.detail }), h('p', { className: 'cfg-small', text: 'Nominal specs at the standard hosel setting. Adjusted loft, lie and face angle are set and measured at your fitting; we don’t calculate them online.' })])
    ]);
  }

  /* ---------- Step 2 and 3: shafts and grips with tier filters ---------- */
  function tierFilter(kind, list) {
    var tiers = CAT.tiers.order.filter(function (t) { return list.some(function (x) { return x.tier === t; }); });
    var name = 'cfg-tier-' + kind;
    var opts = ['All'].concat(tiers).map(function (t, i) {
      var input = h('input', { className: 'choice-input', type: 'radio', name: name, value: t, checked: i === 0, onchange: function () {
        Array.prototype.forEach.call(root.querySelectorAll('[data-' + kind + '-tier]'), function (row) { row.hidden = t !== 'All' && row.getAttribute('data-' + kind + '-tier') !== t; });
      } });
      return h('label', { className: 'lab-toggle-opt' }, [input, h('span', { text: t })]);
    });
    return h('div', { className: 'cfg-tiers' }, [
      h('div', { className: 'lab-toggle', role: 'radiogroup', 'aria-label': 'Show ' + kind + 's by tier' }, opts),
      h('p', { className: 'cfg-hint', text: CAT.tiers.note })
    ]);
  }

  var shaftDetail = h('div', { className: 'cfg-detail', 'aria-live': 'polite' });
  var shaftMsg = h('div', { className: 'cfg-msgs', 'aria-live': 'polite' });
  function stepShaft() {
    var rows = CAT.shafts.map(function (s) {
      var flexes = uniq(s.options.map(function (o) { return o.flex; }));
      var note = [s.tier, range(s.options.map(function (o) { return o.weightGrams; })), flexes[0] + (flexes.length > 1 ? ' to ' + flexes[flexes.length - 1] : ''), priceOf(s)].filter(Boolean).join(' · ');
      var row = choice('cfg-shaft', s.id, s.manufacturer + ' ' + s.model, note, function (v) { state.shaft = v; state.shaftOpt = null; changed('shaft'); });
      row.setAttribute('data-shaft-tier', s.tier || '');
      return row;
    });
    rows.push(choice('cfg-shaft', D, 'Discuss at my fitting', 'We’ll compare shafts with you on the launch monitor', function () { state.shaft = D; state.shaftOpt = null; changed('shaft'); }));
    var sleeveNote = typeof head.sleeve.shaftTip === 'number' ? null
      : h('p', { className: 'cfg-hint cfg-verify', text: 'We’re confirming the TiC6 adapter sleeve’s shaft size with KZG. Until then each shaft shows “We’ll confirm the sleeve fit”, and you can still send your build as a question.' });
    return h('section', { className: 'cfg-step', id: 'cfg-step-shaft', 'aria-labelledby': 'cfg-h-shaft' }, [
      h('h3', { className: 'cfg-step-title', id: 'cfg-h-shaft' }, [h('span', { className: 'cfg-n', 'aria-hidden': 'true', text: '2' }), 'Shaft']),
      h('p', { className: 'cfg-lead', text: countWord(CAT.shafts.length) + ' graphite driver shafts. Each shows the weights and labeled flexes its maker publishes.' }),
      sleeveNote,
      tierFilter('shaft', CAT.shafts),
      group('Choose a shaft', rows),
      shaftMsg,
      shaftDetail
    ]);
  }
  function renderShaftDetail() {
    clear(shaftDetail);
    var s = state.shaft && state.shaft !== D ? C.byId(CAT.shafts, state.shaft) : null;
    if (!s) { return; }
    var selId = id('opt');
    var select = h('select', { id: selId, onchange: function () { state.shaftOpt = this.value === D ? D : (this.value === '' ? null : Number(this.value)); changed('shaftOpt'); } }, [
      h('option', { value: '', text: 'Choose weight and flex' }),
      h('option', { value: D, text: 'Discuss at my fitting' })
    ].concat(s.options.map(function (o, i) { return h('option', { value: String(i), text: C.shaftOptionLabel(s, i) }); })));
    select.value = state.shaftOpt === null || state.shaftOpt === undefined ? '' : String(state.shaftOpt);
    var cols = [['variant', 'Profile'], ['flex', 'Flex'], ['weightGrams', 'Weight (g)'], ['parallelTip', 'Parallel tip'], ['cpm', 'CPM'], ['torque', 'Torque'], ['trajectory', 'Trajectory'], ['launch', 'Launch'], ['spin', 'Spin'], ['bendPoint', 'Bend point']]
      .filter(function (c) { return s.options.some(function (o) { return o[c[0]] !== undefined; }); });
    var table = h('div', { className: 'table-wrap cfg-table', tabindex: '0', role: 'region', 'aria-label': s.model + ' options table, scrollable' }, [h('table', null, [
      h('caption', { className: 'visually-hidden', text: s.model + ' options as published by ' + s.manufacturer }),
      h('thead', null, [h('tr', null, cols.map(function (c) { return h('th', { scope: 'col', text: c[1] }); }))]),
      h('tbody', null, s.options.map(function (o) { return h('tr', null, cols.map(function (c) { return h('td', { text: o[c[0]] === undefined ? '' : String(o[c[0]]) }); })); }))
    ])]);
    var tech = [
      h('p', { text: 'Tip ' + (typeof s.tip === 'number' ? s.tip + ' in' : 'not published') + (s.rawLength ? ' · raw length ' + s.rawLength + ' in' : '') + ' · ' + s.material + '.' }),
      table,
      s.techNote ? h('p', { className: 'cfg-small', text: s.techNote + ' Labeled flex isn’t standard between brands; we measure each shaft’s real frequency on our DigiFlex.' }) : h('p', { className: 'cfg-small', text: 'Labeled flex isn’t standard between brands; we measure each shaft’s real frequency on our DigiFlex.' })
    ];
    if (s.speedGuide) {
      tech.push(h('p', { className: 'cfg-small', text: s.speedGuide.label + ': ' + s.speedGuide.rows.map(function (r) { return r[0] + ', ' + r[1]; }).join('; ') + '. ' + s.speedGuide.note }));
    }
    shaftDetail.appendChild(h('div', { className: 'cfg-detail-body' }, [
      h('p', { className: 'cfg-summary', text: s.summary }),
      h('div', { className: 'field cfg-select' }, [h('label', { 'for': selId, text: 'Weight and flex' }), select]),
      details('Technical details, as published by ' + s.manufacturer, tech)
    ]));
  }

  var gripDetail = h('div', { className: 'cfg-detail', 'aria-live': 'polite' });
  var gripMsg = h('div', { className: 'cfg-msgs', 'aria-live': 'polite' });
  function stepGrip() {
    var rows = CAT.grips.map(function (g) {
      var note = [g.tier, priceOf(g), g.sizes.map(function (z) { return z.size.toLowerCase(); }).join(', ')].join(' · ');
      var row = choice('cfg-grip', g.id, g.manufacturer + ' ' + g.model, note, function (v) { state.grip = v; state.gripSize = 'measure'; changed('grip'); });
      row.setAttribute('data-grip-tier', g.tier || '');
      return row;
    });
    rows.push(choice('cfg-grip', D, 'Discuss at my fitting', 'Try them in your hands at the shop', function () { state.grip = D; state.gripSize = null; changed('grip'); }));
    return h('section', { className: 'cfg-step', id: 'cfg-step-grip', 'aria-labelledby': 'cfg-h-grip' }, [
      h('h3', { className: 'cfg-step-title', id: 'cfg-h-grip' }, [h('span', { className: 'cfg-n', 'aria-hidden': 'true', text: '3' }), 'Grip']),
      h('p', { className: 'cfg-lead', text: 'Grip installation is part of assembly. You only pay for the grip itself.' }),
      tierFilter('grip', CAT.grips),
      group('Choose a grip', rows),
      gripMsg,
      gripDetail
    ]);
  }
  function renderGripDetail() {
    clear(gripDetail);
    var g = state.grip && state.grip !== D ? C.byId(CAT.grips, state.grip) : null;
    if (!g) { return; }
    var selId = id('size');
    var select = h('select', { id: selId, onchange: function () { state.gripSize = this.value; changed('gripSize'); } }, [
      h('option', { value: 'measure', text: 'Measure my hands at the fitting' })
    ].concat(g.sizes.map(function (z) { return h('option', { value: z.size, text: z.size + (z.weightGrams ? ' · ' + z.weightGrams + ' g' : '') }); })));
    select.value = state.gripSize || 'measure';
    gripDetail.appendChild(h('div', { className: 'cfg-detail-body' }, [
      h('p', { className: 'cfg-summary', text: g.summary + (g.colors.length ? ' Colors: ' + g.colors.join(', ') + '.' : '') }),
      h('div', { className: 'field cfg-select' }, [h('label', { 'for': selId, text: 'Size' }), select])
    ]));
  }

  /* ---------- Step 4: advanced (folded, every default is "at your fitting") ---------- */
  var advMsg = h('div', { className: 'cfg-msgs', 'aria-live': 'polite' });
  var lengthIn;
  function weightSelect(port, label) {
    var sid = id(port);
    var sel = h('select', { id: sid, onchange: function () { state.adv[port] = this.value === D ? D : Number(this.value); changed('adv'); } }, [h('option', { value: D, text: 'Discuss at my fitting' })]
      .concat(head.adjustability.weightOptions.map(function (w) { return h('option', { value: String(w), text: w + ' g' }); })));
    sel.setAttribute('data-port', port);
    return h('div', { className: 'field cfg-select' }, [h('label', { 'for': sid, text: label }), sel]);
  }
  function stepAdvanced() {
    var hosel = Object.keys(B.HOSEL).map(function (k) { return choice('cfg-hosel', k, B.HOSEL[k], null, function (v) { state.adv.hosel = v; changed('adv'); }); });
    var lengths = [['discuss', 'Discuss at my fitting'], ['standard', 'Standard for the shaft'], ['longer', 'A little longer'], ['shorter', 'A little shorter'], ['measured', 'I know my playing length']]
      .map(function (p) { return choice('cfg-length', p[0], p[1], null, function (v) { state.adv.length = v; changed('adv'); if (v === 'measured') { lengthIn.focus(); } }); });
    var lid = id('len');
    lengthIn = h('input', { id: lid, type: 'number', inputmode: 'decimal', min: '40', max: '48', step: '0.25', placeholder: '45.5', onchange: function () {
      var n = parseFloat(this.value); state.adv.lengthIn = isFinite(n) ? Math.round(n * 4) / 4 : null; if (state.adv.length !== 'measured') { state.adv.length = 'measured'; } changed('adv');
    } });
    var nid = id('notes');
    var notes = h('textarea', { id: nid, maxlength: '600', rows: '4', oninput: function () { state.notes = this.value; saveQuiet(); } });
    var stdNote = head.adjustability.standardWeights ? 'Standard weights: front ' + head.adjustability.standardWeights.front + ' g, rear ' + head.adjustability.standardWeights.rear + ' g.' : 'We’re confirming with KZG which weights come with the head.';
    return h('section', { className: 'cfg-step', id: 'cfg-step-adv', 'aria-labelledby': 'cfg-h-adv' }, [
      h('h3', { className: 'cfg-step-title', id: 'cfg-h-adv' }, [h('span', { className: 'cfg-n', 'aria-hidden': 'true', text: '4' }), 'Advanced customization']),
      h('p', { className: 'cfg-lead', text: 'Optional. If you’re not sure, leave these for your fitting; that’s what it’s for.' }),
      h('details', { className: 'cfg-adv' }, [
        h('summary', { text: 'Show advanced options' }),
        h('div', { className: 'cfg-adv-body' }, [
          group('Hosel setting', hosel, h('p', { className: 'cfg-hint', text: 'The hosel has ' + head.adjustability.hoselPositions + ' positions. We set it with you at your fitting and don’t show adjusted lofts online.' })),
          h('fieldset', { className: 'cfg-field' }, [h('legend', { className: 'cfg-legend', text: 'Weights' }), h('p', { className: 'cfg-hint', text: 'KZG makes weights in ' + head.adjustability.weightOptions.join(', ') + ' g. ' + stdNote + ' Any extra weights are priced at your fitting.' }),
            h('div', { className: 'cfg-pair' }, [weightSelect('front', 'Front port'), weightSelect('rear', 'Rear port')])]),
          group('Playing length', lengths, null),
          h('div', { className: 'field cfg-select cfg-len' }, [h('label', { 'for': lid, text: 'Your playing length, in inches (optional)' }), lengthIn]),
          h('div', { className: 'field' }, [h('label', { 'for': nid, text: 'Anything else we should know? (optional)' }), notes, h('p', { className: 'cfg-small', text: 'Kept with your build when you send it to us. Never part of a share link.' })]),
          advMsg
        ])
      ])
    ]);
  }

  /* ---------- The build sheet (panel) ---------- */
  var statusEl = h('p', { className: 'cfg-status', role: 'status', 'aria-live': 'polite' });
  var sumList = h('dl', { className: 'readout-grid cfg-sum' });
  var priceList = h('ul', { className: 'est-list cfg-lines' });
  var figEl = h('p', { className: 'est-fig' });
  var figNote = h('p', { className: 'cfg-small' });
  var checkEl = h('div', { className: 'cfg-check' });
  var msgEl = h('p', { className: 'lab-status', role: 'status', 'aria-live': 'polite' });
  var sendBtn = h('a', { className: 'btn btn-gold', href: 'contact.html?service=custom-build&build=1#booking', text: 'Request a build consultation', onclick: function (e) { handOff(e); } });
  function buildPanel() {
    panel.appendChild(h('h2', { className: 'cfg-sum-title', id: 'cfg-sum-title', text: 'Your build sheet' }));
    panel.appendChild(statusEl);
    panel.appendChild(sumList);
    panel.appendChild(priceList);
    panel.appendChild(figEl);
    panel.appendChild(figNote);
    panel.appendChild(checkEl);
    panel.appendChild(h('p', { className: 'cfg-small cfg-disclaimer', text: B.DISCLAIMER + ' Compatible means the parts go together; whether they suit your swing is what your fitting decides.' }));
    panel.appendChild(h('div', { className: 'lab-actions cfg-actions' }, [
      h('div', { className: 'btn-row' }, [sendBtn, h('a', { className: 'btn btn-outline', href: 'contact.html?service=custom-fitting#booking', text: 'Book a fitting' })]),
      h('p', { className: 'lab-edit' }, [
        h('button', { type: 'button', className: 'lab-skip', text: 'Copy summary', onclick: copySummary }),
        h('button', { type: 'button', className: 'lab-skip', text: 'Copy link', onclick: copyLink }),
        h('button', { type: 'button', className: 'lab-skip', text: 'Print or save as PDF', onclick: printIt }),
        h('button', { type: 'button', className: 'lab-skip', text: 'Reset', onclick: reset })
      ]),
      msgEl
    ]));
  }
  function cell(label, value, sub) { return h('div', { className: 'readout-cell' }, [h('dt', { text: label }), h('dd', null, [h('b', { text: value }), sub ? h('span', { className: 'readout-src', text: sub }) : null])]); }
  var OPEN_WORDS = { hand: 'hand', loft: 'loft', shaft: 'shaft', shaftOpt: 'shaft weight and flex', grip: 'grip' };

  function renderPanel(r) {
    var shaft = state.shaft && state.shaft !== D ? C.byId(CAT.shafts, state.shaft) : null;
    var grip = state.grip && state.grip !== D ? C.byId(CAT.grips, state.grip) : null;
    var loft = state.loft && state.loft !== D ? C.byId(head.lofts, state.loft) : null;
    clear(sumList);
    sumList.appendChild(cell('Head', head.model + (loft ? ' ' + C.fmtLoft(loft.loft) : ''), (state.hand ? (state.hand === 'right' ? 'Right-handed' : 'Left-handed') : 'Hand not chosen') + (state.loft === D ? ', loft at your fitting' : (loft ? ', nominal' : ''))));
    sumList.appendChild(cell('Shaft', state.shaft === D ? 'At your fitting' : (shaft ? shaft.model : 'Not chosen'), shaft ? (state.shaftOpt === D ? 'Weight and flex at your fitting' : (state.shaftOpt !== null && state.shaftOpt !== undefined ? C.shaftOptionLabel(shaft, state.shaftOpt) : 'Weight and flex not chosen')) : null));
    sumList.appendChild(cell('Grip', state.grip === D ? 'At your fitting' : (grip ? grip.model : 'Not chosen'), grip ? (state.gripSize && state.gripSize !== 'measure' ? state.gripSize : 'Size measured at your fitting') : null));
    sumList.appendChild(cell('Advanced', B.advText(state)[0], B.advText(state).slice(1).join(' · ')));

    clear(priceList);
    r.lines.forEach(function (l) {
      var amt = l.included ? l.text : (typeof l.cents === 'number' ? money(l.cents) : l.text);
      var isText = l.included || typeof l.cents !== 'number';
      priceList.appendChild(h('li', null, [h('div', null, [
        h('span', { className: 'est-name' }, [l.part === 'labor' ? 'Custom club assembly' : l.label, l.part === 'labor' && l.note ? h('small', { text: 'Includes ' + l.note.charAt(0).toLowerCase() + l.note.slice(1) }) : null]),
        h('span', { className: 'est-amt' + (isText ? ' is-text' : ''), text: amt })
      ])]));
    });

    var fig = r.total !== null ? money(r.total) : money(r.pricedCents);
    var label = r.total !== null ? 'Preliminary estimate' : (r.contact ? 'Known component prices' : 'Priced items so far');
    if (figEl.getAttribute('data-v') !== label + fig) {
      figEl.setAttribute('data-v', label + fig);
      clear(figEl);
      figEl.appendChild(h('span', { className: 'cfg-fig-label', text: label }));
      figEl.appendChild(document.createTextNode(fig));
      if (!reduce.matches) { figEl.classList.remove('is-new'); void figEl.offsetWidth; figEl.classList.add('is-new'); }
    }
    figNote.textContent = r.total !== null ? 'Everything is priced. Final pricing is confirmed with you.'
      : r.contact ? 'Not a build total. ' + B.PERSONAL + (shaft ? ' Contact us for the ' + shaft.manufacturer + ' ' + shaft.model + ' price.' : '')
      : (r.quote.length ? r.quote.length + (r.quote.length === 1 ? ' part is' : ' parts are') + ' to quote or confirm at your fitting, so there’s no total yet.' : 'Finish your choices to see a preliminary estimate.');

    clear(checkEl);
    var bad = r.check.items.filter(function (i) { return i.level === 'incompatible'; });
    var ver = r.check.items.filter(function (i) { return i.level === 'verify'; });
    if (bad.length) { checkEl.appendChild(h('div', { className: 'est-block is-flag cfg-bad' }, [h('span', { className: 'est-block-title', text: 'Not compatible as chosen' }), h('ul', null, bad.map(function (i) { return h('li', { text: i.text }); }))])); }
    if (ver.length) { checkEl.appendChild(h('div', { className: 'est-block cfg-ver' }, [h('span', { className: 'est-block-title', text: 'We’ll confirm with you' }), h('ul', null, ver.map(function (i) { return h('li', { text: i.text }); }))])); }

    var openWords = r.check.open.map(function (o) { return OPEN_WORDS[o]; }).filter(Boolean);
    statusEl.textContent = bad.length ? 'Resolve ' + bad.length + (bad.length === 1 ? ' item' : ' items') + ' to send this build.'
      : openWords.length ? 'Still to choose: ' + openWords.join(', ') + '.' : 'Ready to send. Nothing is ordered until we talk.';
    sendBtn.setAttribute('aria-disabled', bad.length ? 'true' : 'false');
    sendBtn.classList.toggle('is-disabled', !!bad.length);

    updateCalls(shaft, loft);
    updateBar(r, bad.length);
  }

  /* Leader-line callouts on the photo follow the build. */
  function setCall(key, text) { var el = document.querySelector('[data-cfg-call="' + key + '"]'); if (el && el.textContent !== text) { el.textContent = text; } }
  function updateCalls(shaft, loft) {
    setCall('head', head.manufacturer + ' ' + head.model + (loft ? ' · ' + C.fmtLoft(loft.loft) : ''));
    setCall('head-sub', loft ? 'Nominal loft' + (state.hand ? ', ' + (state.hand === 'right' ? 'right-handed' : 'left-handed') : '') : (state.loft === D ? 'Loft at your fitting' : 'Loft chosen in your build'));
    setCall('shaft', shaft ? shaft.manufacturer + ' ' + shaft.model : (state.shaft === D ? 'Shaft at your fitting' : 'Shaft'));
    setCall('shaft-sub', shaft && state.shaftOpt !== null && state.shaftOpt !== undefined && state.shaftOpt !== D ? C.shaftOptionLabel(shaft, state.shaftOpt) : (shaft ? 'Weight and flex to choose' : countWord(CAT.shafts.length) + ' to explore'));
  }

  /* Phone bar: a one-line summary while the build sheet is out of view. */
  var bar = document.querySelector('[data-cfg-bar]');
  var barFig = document.querySelector('[data-cfg-bar-fig]');
  function updateBar(r, bad) {
    if (!bar || !barFig) { return; }
    barFig.textContent = bad ? 'Resolve ' + bad + (bad === 1 ? ' item' : ' items')
      : r.total !== null ? 'Estimate ' + money(r.total) : r.contact ? money(r.pricedCents) + ' + quote'
      : (r.pricedCents ? 'Priced ' + money(r.pricedCents) + (r.quote.length ? ' + ' + r.quote.length + ' to quote' : '') : 'Start your build');
  }
  if (bar && 'IntersectionObserver' in window) {
    bar.hidden = false;
    var seen = { panel: false, hero: true };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[e.target === panel ? 'panel' : 'hero'] = e.isIntersecting; });
      bar.classList.toggle('is-shown', !seen.panel && !seen.hero);
    }, { threshold: 0 });
    io.observe(panel);
    var hero = document.querySelector('.cfg-hero');
    if (hero) { io.observe(hero); }
    bar.querySelector('a').addEventListener('click', function (e) { e.preventDefault(); panel.focus({ preventScroll: true }); panel.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' }); });
  }

  /* ---------- Messages under each step ---------- */
  function renderMsgs(r) {
    [[headMsg, ['head']], [shaftMsg, ['shaft']], [gripMsg, ['grip']], [advMsg, ['weights', 'length']]].forEach(function (pair) {
      clear(pair[0]);
      r.check.items.filter(function (i) { return pair[1].indexOf(i.part) !== -1; }).forEach(function (i) {
        pair[0].appendChild(h('p', { className: 'cfg-msg ' + (i.level === 'incompatible' ? 'is-bad' : 'is-ver'), text: (i.level === 'incompatible' ? 'Not compatible: ' : '') + i.text }));
      });
    });
  }

  /* ---------- State changes ---------- */
  function changed(part) {
    touched = true;
    if (part === 'shaft') { renderShaftDetail(); }
    if (part === 'grip') { renderGripDetail(); }
    update();
    writeHash();
    saveQuiet();
  }
  function update() {
    var r = B.compute(state, CAT);
    renderMsgs(r);
    renderPanel(r);
    return r;
  }
  function syncControls() {
    setRadio('cfg-hand', state.hand); setRadio('cfg-loft', state.loft); setRadio('cfg-shaft', state.shaft); setRadio('cfg-grip', state.grip);
    setRadio('cfg-hosel', state.adv.hosel); setRadio('cfg-length', state.adv.length);
    renderShaftDetail(); renderGripDetail();
    Array.prototype.forEach.call(root.querySelectorAll('select[data-port]'), function (s) { s.value = String(state.adv[s.getAttribute('data-port')]); });
    if (lengthIn) { lengthIn.value = state.adv.lengthIn === null ? '' : String(state.adv.lengthIn); }
    var ta = root.querySelector('.cfg-adv textarea'); if (ta) { ta.value = state.notes || ''; }
    var adv = root.querySelector('.cfg-adv');
    if (adv && (state.adv.hosel !== 'fitting' || state.adv.front !== D || state.adv.rear !== D || state.adv.length !== D || state.notes)) { adv.open = true; }
  }

  /* ---------- Share link (selections only, never notes) ---------- */
  function writeHash() {
    if (!touched || !window.history || !history.replaceState) { return; }
    try { history.replaceState(null, '', location.pathname + location.search + '#b=' + B.encode(state, CAT)); } catch (e) { /* ignore */ }
  }
  function readHash(announce) {
    var m = location.hash.match(/^#b=([A-Za-z0-9_-]+)$/);
    if (!m) { return false; }
    var d = B.decode(m[1], CAT);
    if (d.error) { say(d.error + ' Starting a fresh build.'); return false; }
    var notes = state.notes;
    state = d.sel; state.notes = notes || '';
    syncControls(); update();
    if (announce !== false) { say(d.stale ? 'Products or prices were updated since this build was made. It’s shown at current prices.' : 'Build restored from the link.'); }
    return true;
  }
  window.addEventListener('hashchange', function () { readHash(true); });

  /* ---------- Actions ---------- */
  function say(text) { msgEl.textContent = ''; setTimeout(function () { msgEl.textContent = text; }, 30); }
  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { say(done); }, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = h('textarea', { className: 'visually-hidden', readonly: true }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); say(done); } catch (e) { say('Copy didn’t work here. Select the text in the printed sheet instead.'); }
      document.body.removeChild(ta);
    }
  }
  function copySummary() { copyText(B.toText(state, CAT), 'Build summary copied.'); }
  function copyLink() { copyText(location.origin + location.pathname + '#b=' + B.encode(state, CAT), 'Link copied. It holds your choices only, never your notes.'); }
  function printIt() {
    var pre = document.querySelector('[data-cfg-print]');
    if (!pre) { return; }
    pre.textContent = B.toText(state, CAT) + '\n\n' + location.origin + location.pathname;
    document.body.classList.add('cfg-printing');
    var done = function () { document.body.classList.remove('cfg-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1500);
  }
  function reset() {
    state = C.blank(CAT); touched = false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    try { window.sessionStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    syncControls(); update();
    var first = root.querySelector('input[name="cfg-hand"]');
    if (first) { first.focus({ preventScroll: true }); first.closest('.cfg-step').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' }); }
    say('Build cleared.');
  }
  function saveQuiet() {
    try { window.sessionStorage.setItem(KEY, JSON.stringify({ catalogVersion: CAT.catalogVersion, link: B.encode(state, CAT), notes: String(state.notes || '').slice(0, 600) })); } catch (e) { /* storage blocked */ }
  }
  function handOff(e) {
    var r = B.compute(state, CAT);
    if (r.check.items.some(function (i) { return i.level === 'incompatible'; })) {
      e.preventDefault();
      say('Change the item marked “Not compatible” first, or book a fitting and we’ll sort it out together.');
      return;
    }
    saveQuiet();
  }

  /* ---------- Start ---------- */
  stepsEl.appendChild(stepHead());
  stepsEl.appendChild(stepShaft());
  stepsEl.appendChild(stepGrip());
  stepsEl.appendChild(stepAdvanced());
  buildPanel();
  setRadio('cfg-hosel', 'fitting'); setRadio('cfg-length', 'discuss');
  if (!readHash(true)) { update(); }
}());

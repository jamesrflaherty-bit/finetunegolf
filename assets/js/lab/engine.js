/* Fine Tune Performance Lab: the engine. Pure functions, no DOM.
   Browser: window.FTGLab (needs rules.js loaded first). Node: module.exports.
   Only rules with status 'approved' run. Speed is measured, self-reported or unknown; it is never
   estimated, and carry distance is never converted into speed. No scores or percentages anywhere. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./rules.js')); }
  else { root.FTGLab = factory(root.FTGLabRules); }
})(typeof self !== 'undefined' ? self : this, function (defaultRules) {
  'use strict';

  function create(R) {
    var Q = {};
    R.questions.forEach(function (q) { Q[q.id] = q; });
    var NS_CODES = ['ns', 'unk'];

    function isArr(v) { return Object.prototype.toString.call(v) === '[object Array]'; }
    function flat(args, from) {
      var out = [];
      for (var i = from; i < args.length; i++) { out = out.concat(isArr(args[i]) ? args[i] : [args[i]]); }
      return out;
    }
    function optionValues(q) { return (q.options || []).map(function (o) { return o.v; }); }
    function round(n, step) { var f = 1 / (step || 1); return Math.round(n * f) / f; }
    function fmtNum(n) { return String(Math.round(n * 100) / 100); }

    /* ---------- Validation ---------- */
    function toNumber(v) {
      if (typeof v === 'number') { return isFinite(v) ? v : null; }
      if (typeof v === 'string' && /^\s*\d{1,4}(\.\d{1,2})?\s*$/.test(v)) { return parseFloat(v); }
      return null;
    }
    function inRange(n, min, max) { return n !== null && n >= min && n <= max; }

    function validateSpeed(v) {
      var n = toNumber(v);
      return inRange(n, 40, 160) ? n : null;
    }

    function speedBand(n) {
      if (typeof n !== 'number' || !isFinite(n)) { return null; }
      for (var i = 0; i < R.speedBands.length; i++) {
        var b = R.speedBands[i];
        if (n >= b.min && n < b.max) { return b.v; }
      }
      return null;
    }
    function bandLabel(v) {
      for (var i = 0; i < R.speedBands.length; i++) { if (R.speedBands[i].v === v) { return R.speedBands[i].label; } }
      return null;
    }

    function unitFor(q, u) {
      for (var i = 0; i < q.units.length; i++) { if (q.units[i].v === u) { return q.units[i]; } }
      return null;
    }

    /* Returns a clean value or undefined when the value is not valid for the question. */
    function clean(q, v) {
      if (v === undefined || v === null) { return undefined; }
      if (v === 'skip') { return q.optional ? 'skip' : undefined; }
      var opts;
      switch (q.type) {
        case 'single':
        case 'gate':
          return optionValues(q).indexOf(v) !== -1 ? v : undefined;
        case 'multi':
          if (!isArr(v)) { v = [v]; }
          opts = optionValues(q);
          var picked = opts.filter(function (o) { return v.indexOf(o) !== -1; });
          if (!picked.length) { return undefined; }
          ['ns', 'none'].forEach(function (excl) {
            if (picked.length > 1 && picked.indexOf(excl) !== -1) {
              picked = picked.filter(function (o) { return o !== excl; });
            }
          });
          return picked;
        case 'number':
          var n = toNumber(v);
          return inRange(n, q.min, q.max) ? round(n, q.step) : undefined;
        case 'measure':
          if (!v || typeof v !== 'object') { return undefined; }
          var unit = unitFor(q, v.u);
          var mv = toNumber(v.v);
          if (!unit || !inRange(mv, unit.min, unit.max)) { return undefined; }
          return { v: round(mv, 0.1), u: unit.v, s: v.s === 'm' ? 'm' : 'r' };
        case 'lofts':
          if (!isArr(v)) { return undefined; }
          var list = [];
          var any = false;
          for (var i = 0; i < q.fields.length; i++) {
            var ln = v[i] === null || v[i] === undefined || v[i] === '' ? null : toNumber(v[i]);
            if (ln !== null && !inRange(ln, q.min, q.max)) { return undefined; }
            if (ln !== null) { any = true; ln = round(ln, q.step); }
            list.push(ln);
          }
          return any ? list : undefined;
      }
      return undefined;
    }

    /* ---------- Visibility and pruning ---------- */
    function walk(answers) {
      answers = answers || {};
      var eff = {};
      var visible = [];
      R.questions.forEach(function (q) {
        if (q.showIf && !q.showIf(eff)) { return; }
        visible.push(q);
        var v = clean(q, answers[q.id]);
        if (v !== undefined) { eff[q.id] = v; }
      });
      return { visible: visible, answers: eff };
    }
    function visibleQuestions(answers) { return walk(answers).visible; }
    function prune(answers) { return walk(answers).answers; }

    /* ---------- Labels ---------- */
    function optionLabel(q, v) {
      for (var i = 0; i < (q.options || []).length; i++) { if (q.options[i].v === v) { return q.options[i].label; } }
      return null;
    }
    function measureText(q, m) {
      if (m.u === 'ftin') {
        var ft = Math.floor(m.v / 12);
        var inch = Math.round((m.v - ft * 12) * 10) / 10;
        return ft + ' ft ' + fmtNum(inch) + ' in';
      }
      return fmtNum(m.v) + ' ' + (m.u === 'cm' ? 'cm' : 'in');
    }
    function describeStart(v) {
      return {
        left: 'Starts left of target', online: 'Starts on line', right: 'Starts right of target',
        varies: 'Start direction varies', ns: 'Not sure'
      }[v] || null;
    }
    function describeCurve(hand, v) {
      if (v === 'left') { return hand === 'l' ? 'Curves left (away from you)' : 'Curves left (toward you)'; }
      if (v === 'right') { return hand === 'l' ? 'Curves right (toward you)' : 'Curves right (away from you)'; }
      return { straight: 'Fairly straight', varies: 'Curve varies', ns: 'Not sure' }[v] || null;
    }
    function lofts(list) { return (list || []).filter(function (n) { return n !== null; }).sort(function (x, y) { return x - y; }); }
    function loftGaps(list) {
      var s = lofts(list);
      var g = [];
      for (var i = 1; i < s.length; i++) { g.push(Math.round((s[i] - s[i - 1]) * 10) / 10); }
      return g;
    }
    function valueLabel(id, v, a) {
      var q = Q[id];
      if (!q || v === undefined || v === null || v === 'skip') { return null; }
      if (id === 'curve') { return describeCurve(a && a.hand === 'l' ? 'l' : 'r', v); }
      if (id === 'start') { return describeStart(v); }
      switch (q.type) {
        case 'single': case 'gate': return optionLabel(q, v);
        case 'multi': return v.map(function (x) { return optionLabel(q, x); }).join(', ');
        case 'number': return fmtNum(v) + ' ' + q.unit;
        case 'measure': return measureText(q, v);
        case 'lofts':
          var gaps = loftGaps(v);
          return lofts(v).map(fmtNum).join(', ') + ' degrees' + (gaps.length ? ' (gaps ' + gaps.map(fmtNum).join(', ') + ')' : '');
      }
      return null;
    }

    /* ---------- Speed: measured, self-reported or unknown. Never estimated. ---------- */
    function speedInfo(a) {
      if (a.spd === 'exact') {
        var n = validateSpeed(a.spdx);
        if (n !== null) {
          return { known: true, status: 'measured', sourceLabel: 'measured', mph: n, band: speedBand(n), text: fmtNum(n) + ' mph' };
        }
      } else if (bandLabel(a.spd)) {
        return { known: true, status: 'self-reported', sourceLabel: 'you reported', mph: null, band: a.spd, text: bandLabel(a.spd) };
      }
      return { known: false, status: 'unknown', sourceLabel: 'unknown', mph: null, band: null, text: 'Unknown' };
    }

    /* ---------- Rule context ---------- */
    function context(a) {
      var c = { a: a, focus: a.foc || 'ns', hand: a.hand === 'l' ? 'l' : 'r', speed: speedInfo(a) };
      c.is = function (q) {
        var vals = flat(arguments, 1);
        var v = a[q];
        if (v === undefined || v === null) { return false; }
        if (isArr(v)) { return v.some(function (x) { return vals.indexOf(x) !== -1; }); }
        return vals.indexOf(v) !== -1;
      };
      c.answered = function (q) { return a[q] !== undefined && a[q] !== 'skip'; };
      c.ns = function (q) {
        var v = a[q];
        if (isArr(v)) { return v.indexOf('ns') !== -1; }
        return NS_CODES.indexOf(v) !== -1;
      };
      c.known = function (q) { return c.answered(q) && !c.ns(q); };
      c.offCentre = c.is('impact', 'heel', 'toe', 'high', 'low', 'all');
      c.label = function (q) { return valueLabel(q, a[q], a) || 'not given'; };
      c.lower = function (q) { var t = c.label(q); return t.charAt(0).toLowerCase() + t.slice(1); };
      c.maxLoftGap = function () { var g = loftGaps(a.wlofts); return g.length ? Math.max.apply(null, g) : 0; };
      c.unknownQuestions = function () {
        return visibleQuestions(a).filter(function (q) { return q.technical && c.ns(q.id); });
      };
      return c;
    }

    function focusOk(rule, c) {
      if (rule.focus === 'all') { return true; }
      if (rule.focus.indexOf(c.focus) !== -1) { return true; }
      return c.focus === 'ns' && !rule.strictFocus;
    }
    function text(part, c) { return typeof part === 'function' ? part(c) : part; }

    function supporting(rule, a) {
      var out = [];
      rule.inputs.forEach(function (id) {
        if (a[id] === undefined || a[id] === 'skip') { return; }
        out.push({ id: id, label: R.shortLabels[id] || id, value: valueLabel(id, a[id], a) });
      });
      return out;
    }

    function speedRefs(rule, c) {
      if (!rule.fitter.speedRefs) { return []; }
      return rule.fitter.speedRefs.map(function (ref) {
        return { text: ref.text, golfersBand: Boolean(c.speed.band && ref.bands.indexOf(c.speed.band) !== -1) };
      });
    }

    /* ---------- Assessment ---------- */
    function assess(raw) {
      var a = prune(raw);
      var c = context(a);
      var groups = { primary: [], additional: [], further: [] };
      var trace = [];
      var unknowns = [];
      var conflicts = [];
      var serviceIds = { fitting: true };

      R.rules.forEach(function (rule) {
        if (rule.status !== 'approved') { return; }
        if (!focusOk(rule, c)) { return; }
        if (!rule.when(c)) { return; }
        if (rule.unknownsRule) {
          var seen = {};
          c.unknownQuestions().forEach(function (q) {
            if (seen[q.unknownItem]) { return; }
            seen[q.unknownItem] = true;
            unknowns.push({ question: q.id, label: R.shortLabels[q.id] || q.id, item: q.unknownItem });
          });
          trace.push({ ruleId: rule.id, group: 'further', answers: c.unknownQuestions().map(function (q) {
            return { id: q.id, label: R.shortLabels[q.id] || q.id, value: valueLabel(q.id, a[q.id], a) };
          }) });
          return;
        }
        var group = rule.priority(c);
        var support = supporting(rule, a);
        var item = {
          ruleId: rule.id,
          category: rule.category,
          group: group,
          what: text(rule.customer.what, c),
          why: text(rule.customer.why, c),
          technical: text(rule.customer.technical, c),
          verify: text(rule.customer.verify, c),
          services: rule.services.slice(),
          supporting: support,
          fitter: {
            rationale: rule.fitter.rationale,
            evidence: rule.fitter.evidence,
            sources: rule.fitter.sources.map(function (k) { return R.sources[k] || k; }),
            speedRefs: speedRefs(rule, c),
            compare: rule.fitter.compare.slice(),
            limits: rule.fitter.limits,
            exclusions: rule.exclusions || null
          }
        };
        groups[group].push(item);
        trace.push({ ruleId: rule.id, group: group, answers: support });
        rule.services.forEach(function (s) { serviceIds[s] = true; });
        if (rule.conflictRule || (rule.conflict && rule.conflict(c))) {
          conflicts.push({ ruleId: rule.id, text: item.what });
        }
      });

      var order = (a.budget === 'tune' || a.keep === 'keep') ? R.tuneOrder : R.serviceOrder;
      var services = order.filter(function (id) { return serviceIds[id]; }).map(function (id) {
        var s = R.services[id];
        return { id: id, name: s.name, price: s.price, note: s.note || null, href: s.href };
      });
      var turnaround = services.some(function (s) { return R.turnaroundFor.indexOf(s.id) !== -1; }) ? R.turnaround : null;

      return {
        version: R.version,
        answers: a,
        profile: profile(a, c),
        flight: flight(a),
        groups: groups,
        uncertainties: { unknowns: unknowns, conflicts: conflicts },
        services: services,
        turnaround: turnaround,
        note: R.note,
        trace: trace
      };
    }

    /* ---------- Profile (reported values, kept apart from considerations) ---------- */
    function profile(a, c) {
      var items = [];
      function add(id, label, source) {
        var v = valueLabel(id, a[id], a);
        if (v === null) { return; }
        var ns = c.ns(id);
        items.push({ id: id, label: label || R.shortLabels[id], value: ns ? 'Not sure' : v, source: ns ? 'unknown' : (source || 'you reported') });
      }
      add('foc', 'Focus');
      add('exp', 'Experience');
      items.push({ id: 'speed', label: 'Driver speed', value: c.speed.text, source: c.speed.sourceLabel });
      add('carry', 'Driver carry');
      add('i7', '7-iron speed', 'measured');
      add('tempo'); add('trans'); add('rel');
      add('flight'); add('start'); add('curve');
      add('impact'); add('contact'); add('consist');
      add('age', 'Current clubs'); add('fitted');
      add('flex');
      add('goal');
      var measurements = [];
      ['height', 'wtf', 'handlen', 'finger'].forEach(function (id) {
        var m = a[id];
        if (!m || m === 'skip') { return; }
        measurements.push({ id: id, label: R.shortLabels[id], value: measureText(Q[id], m), source: m.s === 'm' ? 'measured' : 'you reported', fitterSource: m.s === 'm' ? 'measured' : 'self-reported' });
      });
      return {
        hand: c.hand,
        handLabel: c.hand === 'l' ? 'Left-handed' : 'Right-handed',
        speed: { status: c.speed.status, known: c.speed.known, text: c.speed.text, band: c.speed.band, bandLabel: bandLabel(c.speed.band), mph: c.speed.mph },
        carry: (typeof a.carry === 'number') ? { text: fmtNum(a.carry) + ' yards', source: 'you reported' } : null,
        iron7: (typeof a.i7 === 'number') ? { text: fmtNum(a.i7) + ' mph', source: 'measured' } : null,
        items: items,
        measurements: measurements
      };
    }

    /* ---------- Ball-flight geometry (target line up; mirrored stance for left-handers) ---------- */
    function flight(a) {
      var hand = a.hand === 'l' ? 'l' : 'r';
      var s = { left: -1, online: 0, right: 1 }[a.start];
      var k = { left: -1, straight: 0, right: 1 }[a.curve];
      var startText = describeStart(a.start);
      var curveText = describeCurve(hand, a.curve);
      var parts = [];
      if (a.start && a.start !== 'ns') { parts.push(startText); }
      if (a.curve && a.curve !== 'ns') { parts.push(curveText.charAt(0).toLowerCase() + curveText.slice(1)); }
      return {
        hand: hand,
        mirrored: hand === 'l',
        golferSide: hand === 'l' ? 'right' : 'left',
        awaySide: hand === 'l' ? 'left' : 'right',
        start: s === undefined ? null : s,
        curve: k === undefined ? null : k,
        startVaries: a.start === 'varies',
        curveVaries: a.curve === 'varies',
        height: a.flight || null,
        description: parts.length ? parts.join(', ') + '.' : 'No start direction or curve given yet.'
      };
    }

    /* ---------- Reports (plain text, same assessment) ---------- */
    var ORDER = ['primary', 'additional', 'further'];

    function customerReport(res) {
      var L = [];
      L.push('Your pre-fitting report');
      L.push('Fine Tune Performance Lab, finetunegolf.net/performance-lab.html');
      L.push('');
      L.push(res.note);
      L.push('');
      L.push('Your answers');
      L.push('- Handedness: ' + res.profile.handLabel);
      res.profile.items.forEach(function (it) {
        var tag = '';
        if (it.source === 'measured') { tag = ' (measured)'; }
        else if (it.source === 'you reported' && (it.id === 'speed' || it.id === 'carry')) { tag = ' (you reported)'; }
        L.push('- ' + it.label + ': ' + it.value + tag);
      });
      res.profile.measurements.forEach(function (m) {
        L.push('- ' + m.label + ': ' + m.value + ' (' + m.source + ')');
      });
      L.push('- Ball flight: ' + res.flight.description);
      ORDER.forEach(function (g) {
        var list = res.groups[g];
        if (!list.length) { return; }
        L.push('');
        L.push(R.groupLabels[g]);
        list.forEach(function (it, i) {
          L.push((i + 1) + '. What we\'d evaluate: ' + it.what);
          L.push('   Why it matters: ' + it.why);
          L.push('   Technical details: ' + it.technical);
          L.push('   How we\'d verify it: ' + it.verify);
        });
      });
      if (res.uncertainties.unknowns.length) {
        L.push('');
        L.push('What a fitting would answer');
        res.uncertainties.unknowns.forEach(function (u) { L.push('- ' + u.item); });
      }
      L.push('');
      L.push('Services that may apply');
      res.services.forEach(function (s) {
        L.push('- ' + s.name + ': ' + s.price + (s.note ? '. ' + s.note : ''));
      });
      if (res.turnaround) { L.push(res.turnaround); }
      return L.join('\n');
    }

    function fitterReport(res) {
      var a = res.answers;
      var L = [];
      function line(id, extra) {
        var v = valueLabel(id, a[id], a);
        if (v !== null) { L.push('- ' + (R.shortLabels[id] || id) + ': ' + v + (extra || '')); }
      }
      L.push('Fine Tune Performance Lab: fitter summary');
      L.push('Rules version ' + res.version + '. Built from the golfer\'s own answers to prepare the appointment. It never finalises a build, and nothing below is a prescription.');
      L.push('');
      L.push('Golfer');
      L.push('- Handedness: ' + res.profile.handLabel);
      line('exp'); line('foc'); line('goal'); line('budget'); line('keep');
      L.push('');
      L.push('Current equipment');
      line('age'); line('fitted'); line('shaftmat');
      line('flex', ' (flex labels aren\'t standardised between brands)');
      line('grips'); line('setmake'); line('longiron'); line('dlen'); line('wlofts');
      line('damage'); line('lastll'); line('used'); line('feeldiff');
      L.push('');
      L.push('Reported swing and ball flight');
      var sp = res.profile.speed;
      L.push('- Driver speed: ' + (sp.known ? sp.text + ' (' + (sp.status === 'measured' ? 'measured, entered by the golfer; band ' + sp.bandLabel : 'self-reported band') + ')' : 'unknown (not estimated)'));
      if (res.profile.carry) { L.push('- Driver carry: ' + res.profile.carry.text + ' (self-reported context only; not converted into speed)'); }
      if (res.profile.iron7) { L.push('- 7-iron speed: ' + res.profile.iron7.text + ' (measured, entered by the golfer; no driver-to-iron conversion assumed)'); }
      line('tempo'); line('trans'); line('rel');
      line('flight'); line('start'); line('curve');
      line('impact'); line('contact'); line('consist');
      line('airborne'); line('teeturf'); line('fwgaps'); line('dctrl'); line('gaps'); line('liemiss');
      line('turf'); line('sand'); line('divot'); line('shots'); line('wgaps');
      if (a.ls === 'yes') {
        L.push('- Launch and spin: golfer-reported, measured ' + (valueLabel('lswhere', a.lswhere, a) || 'at an unstated place').toLowerCase());
        line('lsla'); line('lssp');
      }
      line('gripfeel'); line('wtpref'); line('timing'); line('glove');
      L.push('');
      L.push('Physical measurements (preliminary static inputs, never final specifications)');
      if (res.profile.measurements.length) {
        res.profile.measurements.forEach(function (m) { L.push('- ' + m.label + ': ' + m.value + ' (' + m.fitterSource + ')'); });
      } else {
        L.push('- None given');
      }
      L.push('');
      L.push('Triggered rules');
      var any = false;
      ORDER.forEach(function (g) {
        res.groups[g].forEach(function (it) {
          any = true;
          L.push('[' + it.ruleId + '] ' + it.category + '. Group: ' + R.groupLabels[g]);
          L.push('  Evaluate: ' + it.what);
          L.push('  Supporting answers: ' + (it.supporting.length ? it.supporting.map(function (s) { return s.label + ' = ' + s.value; }).join('; ') : 'none'));
          L.push('  Rationale: ' + it.fitter.rationale);
          L.push('  Evidence: ' + it.fitter.evidence);
          if (it.fitter.sources.length) { L.push('  Sources: ' + it.fitter.sources.join(' | ')); }
          if (it.fitter.speedRefs.length) {
            L.push('  Speed references (for comparison only; golfer\'s speed: ' + (sp.known ? sp.text : 'unknown') + '):');
            it.fitter.speedRefs.forEach(function (r) { L.push('    - ' + r.text + (r.golfersBand ? ' [golfer\'s band]' : '')); });
          }
          L.push('  Variables to compare: ' + it.fitter.compare.join('; '));
          L.push('  Verify: ' + it.verify);
          L.push('  Limitations: ' + it.fitter.limits);
        });
      });
      if (!any) { L.push('- None'); }
      L.push('');
      L.push('Missing or conflicting information');
      var unk = res.uncertainties.unknowns;
      var con = res.uncertainties.conflicts;
      if (!unk.length && !con.length && sp.known) { L.push('- None reported'); }
      if (!sp.known) { L.push('- Driver speed unknown. Suggested check: measure on the Rapsodo MLM2 Pro during a range fitting.'); }
      con.forEach(function (x) { L.push('- Conflict [' + x.ruleId + ']: ' + x.text); });
      unk.forEach(function (u) { L.push('- Not sure: ' + u.label + '. Suggested check: ' + u.item); });
      L.push('');
      L.push('Rule trace');
      res.trace.forEach(function (t) {
        L.push('- ' + t.ruleId + ' (' + R.groupLabels[t.group] + '): ' + (t.answers.length ? t.answers.map(function (s) { return s.label + ' = ' + s.value; }).join('; ') : 'no answers'));
      });
      L.push('');
      L.push('Services that may apply');
      res.services.forEach(function (s) { L.push('- ' + s.name + ': ' + s.price + (s.note ? '. ' + s.note : '')); });
      if (res.turnaround) { L.push(res.turnaround); }
      return L.join('\n');
    }

    /* ---------- Share links: answer codes only ---------- */
    function encode(answers) {
      var a = prune(answers);
      var parts = [];
      R.questions.forEach(function (q) {
        var v = a[q.id];
        if (v === undefined) { return; }
        var s;
        if (v === 'skip') { s = 'skip'; }
        else if (q.type === 'multi') { s = v.join('_'); }
        else if (q.type === 'number') { s = fmtNum(v); }
        else if (q.type === 'measure') { s = fmtNum(v.v) + '_' + v.u + '_' + v.s; }
        else if (q.type === 'lofts') { s = v.map(function (n) { return n === null ? '' : fmtNum(n); }).join('_'); }
        else { s = v; }
        parts.push(q.id + ':' + s);
      });
      return '1~' + parts.join('~');
    }

    function decode(str) {
      var out = {};
      if (typeof str !== 'string') { return out; }
      try { str = decodeURIComponent(str); } catch (e) { return out; }
      if (str.length > 2000 || str.slice(0, 2) !== '1~') { return out; }
      str.slice(2).split('~').forEach(function (pair) {
        var i = pair.indexOf(':');
        if (i < 1) { return; }
        var id = pair.slice(0, i);
        var raw = pair.slice(i + 1);
        var q = Object.prototype.hasOwnProperty.call(Q, id) ? Q[id] : null;
        if (!q) { return; }
        var v;
        if (raw === 'skip') { v = 'skip'; }
        else if (q.type === 'multi') { v = raw.split('_'); }
        else if (q.type === 'number') { v = raw; }
        else if (q.type === 'measure') { var m = raw.split('_'); v = { v: m[0], u: m[1], s: m[2] }; }
        else if (q.type === 'lofts') { v = raw.split('_').map(function (x) { return x === '' ? null : x; }); }
        else { v = raw; }
        var cv = clean(q, v);
        if (cv !== undefined) { out[id] = cv; }
      });
      return prune(out);
    }

    return {
      rules: R,
      create: create,
      visibleQuestions: visibleQuestions,
      prune: prune,
      clean: function (id, v) { return Q[id] ? clean(Q[id], v) : undefined; },
      assess: assess,
      customerReport: customerReport,
      fitterReport: fitterReport,
      encode: encode,
      decode: decode,
      validateSpeed: validateSpeed,
      speedBand: speedBand,
      speedInfo: function (answers) { return speedInfo(prune(answers)); },
      describeCurve: describeCurve,
      describeStart: describeStart,
      flight: function (answers) { return flight(prune(answers)); },
      valueLabel: valueLabel,
      question: function (id) { return Q[id] || null; }
    };
  }

  return create(defaultRules);
});

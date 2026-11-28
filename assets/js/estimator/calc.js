/* Fine Tune Service Estimator: the calculator. Pure functions, no DOM, no storage.
   Browser: window.FTGEstimate (needs pricing.js loaded first). Node: module.exports.
   Money is whole cents throughout. Only rules with status 'approved' run; a service whose rule is not
   approved is shown as "Custom quote required". Overlap is judged within one club group only (P13).
   Share data holds the selections and the pricing version, never totals. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./pricing.js')); }
  else { root.FTGEstimate = factory(root.FTGEstimatePricing); }
})(typeof self !== 'undefined' ? self : this, function (defaultPricing) {
  'use strict';

  var SVC_KEYS = ['qty', 'type', 'grip', 'shaft', 'tip', 'method', 'mode', 'adapter', 'complex', 'own'];
  var GROUP_KEYS = ['name', 'type', 'count', 'shaft', 'tip', 'grip', 'same', 'services'];
  var SHAFTS = ['steel', 'graphite'];
  var TIPS = ['parallel', 'taper', 'unsure'];
  var GRIPS = ['shop', 'own', 'reuse'];
  var PAIR = ['same', 'diff', 'unsure'];
  var TIP_TEXT = { parallel: 'parallel 0.370-inch tip', taper: 'taper tip', unsure: 'tip not sure' };

  function create(P) {
    var T = P.text;
    var L = P.limits;
    var TYPES = {};
    P.clubTypes.forEach(function (t) { TYPES[t.v] = t; });
    var ORDER = [];
    P.categories.forEach(function (c) { ORDER = ORDER.concat(c.services); });
    Object.keys(P.services).forEach(function (id) { if (ORDER.indexOf(id) === -1) { ORDER.push(id); } });
    var PAIR_KEYS = P.overlaps.map(function (o) { return o.a + '+' + o.b; });

    /* ---------- Small helpers ---------- */
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function isObj(v) { return v !== null && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]'; }
    function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }
    function money(c) {
      var neg = c < 0; c = Math.abs(Math.round(c));
      var d = Math.floor(c / 100), r = c % 100;
      return (neg ? '-' : '') + '$' + d + (r ? '.' + (r < 10 ? '0' : '') + r : '');
    }
    function range(a, b) { return a === b ? money(a) : money(a) + '–' + money(b); }
    function clubs(n, type) {
      var t = TYPES[type] || TYPES.mixed;
      return n + ' ' + (n === 1 ? t.one : t.many);
    }
    function rulesOk(ids) {
      return (ids || []).every(function (r) { return P.rules[r] && P.rules[r].status === 'approved'; });
    }
    function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }
    function cleanName(s) {
      return String(s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, L.maxNameLength);
    }

    /* Whole numbers 1-14 only. Anything else is refused with the published wording. */
    function parseQty(v) {
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) { return { ok: false, empty: true, message: T.qtyInvalid }; }
      var n = null;
      if (typeof v === 'number') { n = isInt(v) ? v : null; }
      else if (typeof v === 'string' && /^\s*\d{1,3}\s*$/.test(v)) { n = parseInt(v, 10); }
      if (n === null || n < L.minClubs) { return { ok: false, message: T.qtyInvalid }; }
      if (n > L.maxClubs) { return { ok: false, large: true, message: T.qtyLarge }; }
      return { ok: true, value: n };
    }

    /* ---------- Strict validation (share links and stored estimates) ---------- */
    function validate(sel) {
      var errs = [];
      function bad(m) { errs.push(m); }
      if (!isObj(sel)) { return { ok: false, errors: ['not an object'] }; }
      Object.keys(sel).forEach(function (k) { if (['split', 'groups'].indexOf(k) === -1) { bad('unknown key ' + k); } });
      if (has(sel, 'split') && typeof sel.split !== 'boolean') { bad('split'); }
      var gs = sel.groups;
      if (!Array.isArray(gs) || gs.length < 1 || gs.length > L.maxGroups) { return { ok: false, errors: errs.concat(['groups']) }; }
      gs.forEach(function (g, gi) {
        var at = 'group ' + (gi + 1) + ': ';
        if (!isObj(g)) { bad(at + 'not an object'); return; }
        Object.keys(g).forEach(function (k) { if (GROUP_KEYS.indexOf(k) === -1) { bad(at + 'unknown key ' + k); } });
        if (has(g, 'name') && (typeof g.name !== 'string' || g.name.length > L.maxNameLength)) { bad(at + 'name'); }
        if (has(g, 'type') && !TYPES[g.type]) { bad(at + 'type'); }
        if (has(g, 'count') && !(isInt(g.count) && g.count >= L.minClubs && g.count <= L.maxClubs)) { bad(at + 'count'); }
        if (has(g, 'shaft') && SHAFTS.indexOf(g.shaft) === -1) { bad(at + 'shaft'); }
        if (has(g, 'tip') && TIPS.indexOf(g.tip) === -1) { bad(at + 'tip'); }
        if (has(g, 'grip') && GRIPS.indexOf(g.grip) === -1) { bad(at + 'grip'); }
        if (has(g, 'same')) {
          if (!isObj(g.same)) { bad(at + 'same'); }
          else { Object.keys(g.same).forEach(function (k) { if (PAIR_KEYS.indexOf(k) === -1 || PAIR.indexOf(g.same[k]) === -1) { bad(at + 'same ' + k); } }); }
        }
        if (!isObj(g.services)) { bad(at + 'services'); return; }
        Object.keys(g.services).forEach(function (id) {
          var def = P.services[id], s = g.services[id], sat = at + id + ' ';
          if (!def) { bad(at + 'unknown service ' + id); return; }
          if (!isObj(s)) { bad(sat + 'not an object'); return; }
          Object.keys(s).forEach(function (k) { if (SVC_KEYS.indexOf(k) === -1) { bad(sat + 'unknown key ' + k); } });
          if (has(s, 'qty') && !(isInt(s.qty) && s.qty >= L.minClubs && s.qty <= L.maxClubs)) { bad(sat + 'qty'); }
          if (has(s, 'type') && !TYPES[s.type]) { bad(sat + 'type'); }
          if (has(s, 'grip') && (def.gripOptions || []).indexOf(s.grip) === -1) { bad(sat + 'grip'); }
          if (has(s, 'shaft') && SHAFTS.indexOf(s.shaft) === -1) { bad(sat + 'shaft'); }
          if (has(s, 'tip') && TIPS.indexOf(s.tip) === -1) { bad(sat + 'tip'); }
          if (has(s, 'method') && !(def.methods && has(def.methods, s.method))) { bad(sat + 'method'); }
          if (has(s, 'mode') && !(def.modes && has(def.modes, s.mode))) { bad(sat + 'mode'); }
          ['adapter', 'complex', 'own'].forEach(function (k) { if (has(s, k) && typeof s[k] !== 'boolean') { bad(sat + k); } });
        });
      });
      return { ok: errs.length === 0, errors: errs };
    }

    /* Keep only well-formed fields, so what is shared is exactly what can be read back. */
    function clean(sel) {
      var out = { split: !!(sel && sel.split), groups: [] };
      ((sel && sel.groups) || []).slice(0, L.maxGroups).forEach(function (g) {
        if (!isObj(g)) { return; }
        var o = { services: {} };
        if (typeof g.name === 'string' && cleanName(g.name)) { o.name = cleanName(g.name); }
        if (TYPES[g.type]) { o.type = g.type; }
        var c = parseQty(g.count); if (c.ok) { o.count = c.value; }
        if (SHAFTS.indexOf(g.shaft) !== -1) { o.shaft = g.shaft; }
        if (TIPS.indexOf(g.tip) !== -1) { o.tip = g.tip; }
        if (GRIPS.indexOf(g.grip) !== -1) { o.grip = g.grip; }
        if (isObj(g.same)) {
          Object.keys(g.same).forEach(function (k) {
            if (PAIR_KEYS.indexOf(k) !== -1 && PAIR.indexOf(g.same[k]) !== -1) { o.same = o.same || {}; o.same[k] = g.same[k]; }
          });
        }
        Object.keys(isObj(g.services) ? g.services : {}).forEach(function (id) {
          var def = P.services[id], s = g.services[id];
          if (!def || !isObj(s)) { return; }
          var t = {};
          if (has(s, 'qty')) { var q = parseQty(s.qty); if (!q.ok) { return; } t.qty = q.value; }
          if (TYPES[s.type]) { t.type = s.type; }
          if ((def.gripOptions || []).indexOf(s.grip) !== -1) { t.grip = s.grip; }
          if (SHAFTS.indexOf(s.shaft) !== -1) { t.shaft = s.shaft; }
          if (TIPS.indexOf(s.tip) !== -1) { t.tip = s.tip; }
          if (def.methods && has(def.methods, s.method)) { t.method = s.method; }
          if (def.modes && has(def.modes, s.mode)) { t.mode = s.mode; }
          ['adapter', 'complex', 'own'].forEach(function (k) { if (s[k] === true) { t[k] = true; } });
          o.services[id] = t;
        });
        out.groups.push(o);
      });
      if (!out.groups.length) { out.groups.push({ services: {} }); }
      return out;
    }

    /* ---------- Share encoding: selections + pricing version only ---------- */
    function b64enc(s) {
      var b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64');
      return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function b64dec(s) {
      var b = s.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) { b += '='; }
      return typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8');
    }
    function encode(sel) {
      var c = clean(sel);
      return b64enc(JSON.stringify({ v: P.PRICING_VERSION, split: c.split, groups: c.groups }));
    }
    function decode(str) {
      var fail = { ok: false, error: T.unreadable };
      if (typeof str !== 'string' || !str || str.length > 6000 || !/^[A-Za-z0-9_-]+$/.test(str)) { return fail; }
      var data;
      try { data = JSON.parse(b64dec(str)); } catch (e) { return fail; }
      if (!isObj(data) || typeof data.v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.v)) { return fail; }
      var sel = { split: data.split, groups: data.groups };
      if (!has(data, 'split')) { delete sel.split; }
      Object.keys(data).forEach(function (k) { if (['v', 'split', 'groups'].indexOf(k) === -1) { sel.bogus = true; } });
      if (!validate(sel).ok) { return fail; }
      return { ok: true, selection: clean(sel), version: data.v, stale: data.v !== P.PRICING_VERSION };
    }

    /* ---------- Overlap: same clubs or different clubs? ---------- */
    function groupCount(g) { var c = parseQty(g.count); return c.ok ? c.value : null; }
    function pairState(g, o, qa, qb) {
      var n = groupCount(g);
      if (n !== null && qa === n && qb === n) { return 'same'; }
      var ans = g.same && g.same[o.a + '+' + o.b];
      if (ans === 'diff' && n !== null && qa + qb > n) { return 'unsure'; }
      return PAIR.indexOf(ans) !== -1 ? ans : 'unsure';
    }
    function overlapActive(o) { return o.status === 'approved' && rulesOk([o.rule]); }
    /* Some overlap rules apply only to certain options, e.g. a grip removed intact vs reinstalled. */
    function whenOk(o, sa, sb, g) {
      if (!o.when) { return true; }
      return [['a', sa], ['b', sb]].every(function (pair) {
        var cond = o.when[pair[0]];
        if (!cond) { return true; }
        return Object.keys(cond).every(function (k) { var v = (pair[1] && pair[1][k]) || g[k]; return cond[k].indexOf(v) !== -1; });
      });
    }

    /* Which "Same clubs or different clubs?" questions the interface should ask. */
    function pairsToAsk(sel) {
      var out = [];
      ((sel && sel.groups) || []).forEach(function (g, gi) {
        var svc = isObj(g.services) ? g.services : {};
        P.overlaps.forEach(function (o) {
          if (!overlapActive(o) || !svc[o.a] || !svc[o.b] || !whenOk(o, svc[o.a], svc[o.b], g)) { return; }
          var n = groupCount(g);
          var qa = resolveQty(g, o.a, svc[o.a]).value, qb = resolveQty(g, o.b, svc[o.b]).value;
          if (n !== null && qa === n && qb === n) { return; }
          var key = o.a + '+' + o.b;
          if (out.some(function (p) { return p.group === gi && p.b === o.b && p.a === o.a; })) { return; }
          out.push({ group: gi, key: key, a: o.a, b: o.b, labelA: P.services[o.a].label, labelB: P.services[o.b].label, value: (g.same && g.same[key]) || '' });
        });
      });
      return out;
    }

    function resolveQty(g, id, s) {
      var def = P.services[id];
      if (def.unit === 'free') { return { ok: true, value: 1 }; }
      if (has(s, 'qty') && !(s.qty === '' || s.qty === null || s.qty === undefined)) { return parseQty(s.qty); }
      var n = groupCount(g);
      if (n !== null) { return { ok: true, value: n }; }
      if (def.unit === 'quote') { return { ok: true, value: null }; }
      return parseQty(undefined);
    }

    /* ---------- The estimate ---------- */
    function estimate(sel) {
      var est = {
        version: P.PRICING_VERSION,
        groups: [], lines: [],
        fixedLabor: 0,
        variableItems: [], variableMin: 0, variableMax: 0,
        laborRange: null,
        conditional: [],
        partsNotPriced: [],
        customQuote: [],
        comparisons: [], notes: [], flags: [],
        errors: [],
        turnaround48: false,
        shopGrips: 0,
        hasSpotCheck: false,
        headline: '', isEmpty: true
      };
      var groups = (sel && Array.isArray(sel.groups)) ? sel.groups.slice(0, L.maxGroups) : [];
      var many = groups.length > 1;
      var spotUsed = false;

      groups.forEach(function (g, gi) {
        if (!isObj(g)) { return; }
        var gname = (typeof g.name === 'string' && cleanName(g.name)) || (many ? 'Group ' + (gi + 1) : 'My clubs');
        var G = { index: gi, name: gname, lines: [] };
        est.groups.push(G);
        var svcIn = isObj(g.services) ? g.services : {};
        if (has(g, 'count') && g.count !== '' && g.count !== undefined && g.count !== null) {
          var gc = parseQty(g.count);
          if (!gc.ok) { est.errors.push({ group: gi, service: null, field: 'count', message: gc.message }); }
        }
        var n = groupCount(g);

        /* Resolve each selected service: quantity, club type, options. */
        var R = {};
        ORDER.forEach(function (id) {
          if (!has(svcIn, id) || !isObj(svcIn[id]) || !P.services[id]) { return; }
          var def = P.services[id], s = svcIn[id];
          var q = resolveQty(g, id, s);
          if (!q.ok) { est.errors.push({ group: gi, service: id, field: 'qty', message: q.message }); return; }
          if (n !== null && q.value !== null && q.value > n) {
            est.errors.push({ group: gi, service: id, field: 'qty', message: 'That is more than the ' + n + (n === 1 ? ' club' : ' clubs') + ' in this group.' });
            return;
          }
          var type = def.type || (TYPES[s.type] ? s.type : null) || (TYPES[g.type] ? g.type : 'mixed');
          if (id === 'ironSet' && !TYPES[type].eligible) { type = 'irons'; } /* an iron set is irons, or irons with wedges */
          R[id] = { id: id, def: def, s: s, qty: q.value, type: type,
            lo: 0, hi: 0, gLo: 0, gHi: 0, aLo: 0, aHi: 0, qq: 0, qNotes: [], qFlags: [], notes: [], flags: [] };
        });

        /* Overlap within this group (P13). lo/hi: how many clubs are covered for certain / at most. */
        P.overlaps.forEach(function (o) {
          var A = R[o.a], B = R[o.b];
          if (!A || !B || !overlapActive(o) || !rulesOk(A.def.rules) || !rulesOk(B.def.rules) || !whenOk(o, A.s, B.s, g)) { return; }
          if (A.qty === null || B.qty === null) { return; }
          var st = pairState(g, o, A.qty, B.qty);
          var ov = Math.min(A.qty, B.qty);
          var lo = st === 'same' ? ov : 0, hi = st === 'diff' ? 0 : ov;
          var ask = 'Same clubs as ' + A.def.label.toLowerCase() + '? ' + T.ownerConfirm + '.';
          if (o.effect === 'confirm') {
            /* Not covered by the published rules: the uncertain part becomes a custom quote, owner to confirm. */
            if (hi > 0) { B.qq += hi; B.qNotes.push(o.note); B.qFlags.push(st === 'unsure' ? ask : T.ownerConfirm + '.'); }
            return;
          }
          if (o.effect === 'gripLine') { B.gLo += lo; B.gHi += hi; }
          else if (o.effect === 'addOn') { B.aLo += lo; B.aHi += hi; }
          else { B.lo += lo; B.hi += hi; }
          if (st === 'same') { B.notes.push(o.note); if (o.confirm) { B.flags.push(o.confirm); } }
          if (st === 'unsure') { B.flags.push(ask); }
        });

        /* P3 with a build: assembly + calibration + blueprint on the same clubs has no published rate. */
        if (R.blueprint && R.calibration && R.calibration.hi > 0 && R.blueprint.aHi > 0) {
          R.blueprint.qq += Math.min(R.blueprint.qty, R.blueprint.aHi);
          R.blueprint.aLo = 0; R.blueprint.aHi = 0;
          R.blueprint.qNotes.push('With custom assembly and calibration on the same clubs, which blueprint rate applies is not set by our published prices.');
          R.blueprint.qFlags.push(T.ownerConfirm + '.');
        }

        function charged(r) {
          var hi = Math.min(r.qty, r.hi + (r.qq || 0)), lo = Math.min(r.qty, r.lo + (r.qq || 0));
          return { min: r.qty - hi, max: r.qty - lo };
        }
        function push(line) {
          if (!line) { return; }
          line.group = gi; line.groupName = gname;
          line.key = gi + ':' + line.service + (line.sub ? ':' + line.sub : '');
          line.flags = (line.flags || []);
          line.detail = (line.detail || []);
          G.lines.push(line); est.lines.push(line);
          if (line.kind === 'fixed') { est.fixedLabor += line.laborCents; }
          if (line.kind === 'variable') {
            est.variableItems.push({ key: line.key, label: line.label, group: gname, min: line.min, max: line.max });
            est.variableMin += line.min; est.variableMax += line.max;
          }
          if (line.kind === 'quote') { est.customQuote.push({ key: line.key, label: line.label, group: gname, clubs: line.clubs || '' }); }
          if (line.kind === 'conditional') { est.conditional.push({ key: line.key, label: line.label, group: gname, options: line.options, text: line.amount }); }
          if ((line.kind === 'fixed' || line.kind === 'variable') && line.turnaround48) { est.turnaround48 = true; }
          if (line.shopGrips && (line.kind === 'fixed' || line.kind === 'variable')) { est.shopGrips += line.shopGrips; }
          line.flags.forEach(function (f) { est.flags.push(gname + ': ' + line.label + ': ' + f); });
        }
        function part(name, count, supplying) {
          if (!count) { return; }
          var ex = est.partsNotPriced.filter(function (p) { return p.part === name && p.group === gname && p.supplying === !!supplying; })[0];
          if (ex) { ex.clubs += count; } else { est.partsNotPriced.push({ part: name, group: gname, clubs: count, supplying: !!supplying, text: supplying ? T.supplying : '' }); }
        }
        function optError(id, field, message) { est.errors.push({ group: gi, service: id, field: field, message: message }); }

        /* A per-club line, with overlap coverage. unit: cents, or {min,max} for a range. */
        function perClub(r, o) {
          var c = charged(r);
          var umin = typeof o.unit === 'number' ? o.unit : o.unit.min;
          var umax = typeof o.unit === 'number' ? o.unit : o.unit.max;
          var line = { service: r.id, sub: o.sub, label: o.label, qty: r.qty, type: r.type, clubs: clubs(r.qty, r.type), unitCents: umin,
            detail: (o.detail || []).concat(r.notes), flags: r.flags.slice(), turnaround48: !!r.def.turnaround48, rule: o.rule };
          if (c.max === 0) {
            if (r.hi === 0 && r.qq > 0) { return null; } /* all of it is a custom quote */
            line.kind = 'included'; line.laborCents = 0; line.amount = 'Included'; line.calc = '';
            return line;
          }
          var min = umin * c.min, max = umax * c.max;
          if (min === max) {
            line.kind = 'fixed'; line.laborCents = min; line.min = min; line.max = min;
            line.calc = c.min + ' × ' + money(umin);
            if (c.min !== r.qty) { line.clubs = c.min + ' of ' + clubs(r.qty, r.type); }
            line.amount = money(min);
          } else {
            line.kind = 'variable'; line.laborCents = 0; line.min = min; line.max = max;
            line.calc = umin === umax ? money(umin) + ' per club' : money(umin) + '–' + money(umax) + ' per club';
            line.amount = range(min, max);
          }
          if (o.shopGrips) { line.shopGrips = c.max; }
          return line;
        }

        /* Pending rule: the service is quote-only until it is approved. */
        ORDER.forEach(function (id) {
          var r = R[id];
          if (!r) { return; }
          var def = r.def, s = r.s;
          if (!rulesOk(def.rules)) {
            push({ service: id, kind: 'quote', label: def.label, qty: r.qty, clubs: r.qty ? clubs(r.qty, r.type) : '', amount: T.customQuote, detail: ['Pending owner approval.'] });
            return;
          }
          var c = charged(r);
          var eligible = !!(TYPES[r.type] && TYPES[r.type].eligible);
          var line;

          switch (id) {
            case 'loftLie':
              push(perClub(r, { label: def.label, unit: def.price.cents, rule: 'P1' }));
              if (eligible && r.qty >= 7 && c.max > 0 && !R.calibration) { est.comparisons.push(gname + ': ' + comparison(r.qty)); }
              break;

            case 'calibration':
              if (!eligible) { optError(id, 'type', 'Full iron set calibration is for irons and wedges only.'); return; }
              var fmin = calPrice(c.min), fmax = calPrice(c.max);
              line = { service: id, label: def.label, qty: r.qty, type: r.type, clubs: clubs(r.qty, r.type), detail: r.notes.slice(), flags: r.flags.slice(), turnaround48: true, rule: 'P2' };
              if (c.max === 0) { line.kind = 'included'; line.laborCents = 0; line.amount = 'Included'; }
              else if (fmin === fmax) {
                line.kind = 'fixed'; line.laborCents = fmin; line.min = fmin; line.max = fmin; line.amount = money(fmin);
                line.calc = calCalc(c.min);
                line.detail.unshift('Includes a written before-and-after spec sheet.');
              } else { line.kind = 'variable'; line.laborCents = 0; line.min = fmin; line.max = fmax; line.amount = range(fmin, fmax); line.calc = calCalc(c.max); }
              push(line);
              if (r.qty >= 7 && c.max > 0) { est.comparisons.push(gname + ': ' + comparison(r.qty)); }
              break;

            case 'blueprint':
              var full = def.price.cents, add = def.addOn.cents;
              var bq = r.qty - Math.min(r.qty, r.qq);
              if (r.aLo === r.aHi) {
                var a = Math.min(bq, r.aLo);
                if (a > 0) {
                  push({ service: id, sub: 'addon', kind: 'fixed', label: def.addOn.label, qty: a, type: r.type, clubs: clubs(a, r.type), unitCents: add,
                    laborCents: a * add, min: a * add, max: a * add, calc: a + ' × ' + money(add), amount: money(a * add), detail: [def.addOn.detail], flags: r.flags.slice(), rule: 'P3' });
                }
                if (bq - a > 0) {
                  var b = bq - a;
                  push({ service: id, kind: 'fixed', label: def.label, qty: b, type: r.type, clubs: clubs(b, r.type), unitCents: full,
                    laborCents: b * full, min: b * full, max: b * full, calc: b + ' × ' + money(full), amount: money(b * full), detail: [], rule: 'P3' });
                }
              } else {
                var aHi = Math.min(bq, r.aHi), aLo = Math.min(bq, r.aLo);
                var bmin = aHi * add + (bq - aHi) * full, bmax = aLo * add + (bq - aLo) * full;
                push({ service: id, kind: 'variable', label: def.label, qty: bq, type: r.type, clubs: clubs(bq, r.type), unitCents: add,
                  laborCents: 0, min: bmin, max: bmax, calc: money(add) + ' per club as the calibration add-on, ' + money(full) + ' per club on its own', amount: range(bmin, bmax),
                  detail: [def.addOn.detail], flags: r.flags.slice(), rule: 'P3' });
              }
              break;

            case 'regrip':
              if (c.max === 0) { push(perClub(r, { label: def.label, unit: 0 })); break; }
              var grip = s.grip || g.grip;
              if (def.gripOptions.indexOf(grip) === -1) { optError(id, 'grip', 'Choose shop grips or your own grips.'); return; }
              var rp = def.prices[grip];
              if (r.type === 'putter') {
                /* P8: putter grip installation is $10 labor whoever supplies the grip. */
                push(perClub(r, { label: P.services.putterGrip.label, unit: P.services.putterGrip.price.cents, shopGrips: grip === 'shop', detail: ['$10 labor whoever supplies the grip.'], rule: 'P8' }));
                part('Putter grip', c.max, grip === 'own');
                break;
              }
              push(perClub(r, { label: rp.label, unit: rp.cents, shopGrips: grip === 'shop', rule: 'P4' }));
              part('Grips', c.max, grip === 'own');
              if (r.type === 'mixed') { est.notes.push(gname + ': A putter grip is ' + money(P.services.putterGrip.price.cents) + ' labor whoever supplies the grip; choose putter grip installation for a putter.'); }
              break;

            case 'putterGrip':
              if (c.max === 0) { push(perClub(r, { label: def.label, unit: 0 })); break; }
              var pg = s.grip || g.grip;
              if (def.gripOptions.indexOf(pg) === -1) { optError(id, 'grip', 'Choose a grip from us or your own grip.'); return; }
              push(perClub(r, { label: def.label, unit: def.price.cents, shopGrips: pg === 'shop', detail: ['$10 labor whoever supplies the grip.'], rule: 'P8' }));
              part('Putter grip', c.max, pg === 'own');
              break;

            case 'gripSave':
              var mode = def.modes[s.mode];
              if (!mode) { optError(id, 'mode', 'Choose remove, reinstall or both.'); return; }
              if (r.type === 'putter' && s.mode !== 'remove') {
                /* Reinstalling a saved putter grip is not covered by the published rules. */
                if (s.mode === 'both') { push(perClub(r, { label: def.modes.remove.label, unit: def.modes.remove.cents, rule: 'P4' })); }
                if (c.max > 0) {
                  push({ service: id, sub: 'putter', kind: 'quote', label: 'Reinstall a putter grip', qty: c.max, type: r.type, clubs: clubs(c.max, r.type), amount: T.customQuote,
                    detail: ['Reinstalling a putter grip that was removed intact is not covered by our published prices.'], flags: [T.ownerConfirm + '.'], rule: 'P8' });
                }
                break;
              }
              push(perClub(r, { label: mode.label, unit: mode.cents, rule: 'P4' }));
              break;

            case 'reshaft':
              var shaft = s.shaft || g.shaft;
              if (SHAFTS.indexOf(shaft) === -1) { optError(id, 'shaft', 'Choose steel or graphite.'); return; }
              var sp = def.prices[shaft];
              var det = [def.included];
              if (s.adapter) { det.push('A standard adapter is needed: included in reshaft labor.'); }
              push(perClub(r, { label: sp.label, unit: sp.cents, detail: det, rule: 'P8' }));
              if (c.max > 0) {
                part('Shafts', c.max, !!s.own);
                if (s.adapter) { part('Adapters', c.max, !!s.own); }
              }
              if (s.complex) {
                push({ service: id, sub: 'complex', kind: 'quote', label: def.complexNote, qty: r.qty, type: r.type, clubs: clubs(r.qty, r.type), amount: T.customQuote, detail: [], rule: 'P8' });
              }
              if (c.max === 0) { break; }
              var rg = s.grip || g.grip;
              if (GRIPS.indexOf(rg) === -1) { optError(id, 'grip', 'Choose a new shop grip, your own grip or your current grip.'); break; }
              /* P4: one grip line per reshafted club; a regrip or grip save on the same clubs is that line. */
              var gr = { id: id, def: def, qty: c.max, type: r.type, lo: r.gLo, hi: r.gHi + (c.max - c.min), notes: [], flags: [] };
              if (r.gHi > 0 && r.gLo === r.gHi) { gr.notes.push('One grip line per reshafted club: the grip work above covers these clubs.'); }
              if (r.gLo !== r.gHi) { gr.flags.push('Same clubs as the grip work in this group? ' + T.ownerConfirm + '.'); }
              var putter = r.type === 'putter', pgc = P.services.putterGrip.price.cents;
              var gopt = {
                shop: [{ sub: 'grip', label: putter ? 'Putter grip installation, new grip from us' : 'Grip installation, new shop grip', cents: putter ? pgc : P.services.regrip.prices.shop.cents, shopGrips: true }],
                own: [{ sub: 'grip', label: putter ? 'Putter grip installation, your own grip' : 'Grip installation, your own grip', cents: putter ? pgc : P.services.regrip.prices.own.cents }],
                reuse: [{ sub: 'gripoff', label: 'Remove grip intact', cents: P.services.gripSave.modes.remove.cents }].concat(putter ? [] :
                  [{ sub: 'gripon', label: 'Reinstall your grip', cents: P.services.gripSave.modes.reinstall.cents }])
              }[rg];
              if (putter && rg === 'reuse' && charged(gr).max > 0) {
                push({ service: id, sub: 'gripon', kind: 'quote', label: 'Reinstall your putter grip', qty: charged(gr).max, type: r.type, clubs: clubs(charged(gr).max, r.type), amount: T.customQuote,
                  detail: ['Reinstalling a putter grip that was removed intact is not covered by our published prices.'], flags: [T.ownerConfirm + '.'], rule: 'P8' });
              }
              gopt.forEach(function (go) {
                var gl = perClub(gr, { sub: go.sub, label: go.label, unit: go.cents, shopGrips: go.shopGrips, rule: 'P4' });
                gl.service = id; gl.turnaround48 = false;
                push(gl);
              });
              var gc2 = charged(gr).max;
              if (rg !== 'reuse') { part('Grips', gc2, rg === 'own'); }
              break;

            case 'adapter':
            case 'shaftRemoval':
              if (s.complex) {
                push({ service: id, kind: 'quote', label: def.label + ', unusual or complex', qty: r.qty, type: r.type, clubs: clubs(r.qty, r.type), amount: T.customQuote, detail: [], rule: 'P8' });
                break;
              }
              line = perClub(r, { label: def.label, unit: def.price.cents, rule: 'P8' });
              if (line && line.calc) { line.calc = line.calc.replace(/^(\d+) /, function (m, k) { return k + (k === '1' ? ' operation ' : ' operations '); }); }
              push(line);
              if (id === 'adapter' && c.max > 0) { part('Adapters', c.max, !!s.own); }
              break;

            case 'shorten':
              var gripWork = R.regrip || R.putterGrip || R.gripSave || (R.reshaft && (R.reshaft.s.grip || g.grip));
              push(perClub(r, { label: def.label, unit: def.price.cents, detail: gripWork ? ['Extension included.'] : ['Extension included. ' + def.regripNote], rule: 'P8' }));
              break;

            case 'assembly':
              push(perClub(r, { label: def.label, unit: def.price.cents, detail: [def.includes], rule: 'P5' }));
              def.parts.forEach(function (p) { part(p, r.qty, !!s.own); });
              break;

            case 'ironSet':
              var tip = s.tip || g.tip;
              if (TIPS.indexOf(tip) === -1) { optError(id, 'tip', 'Choose the tip type, or Not sure.'); return; }
              var pp = def.price, cl = clubs(r.qty, r.type) + ', ' + TIP_TEXT[tip];
              if (r.type !== 'irons' && r.qty === pp.clubs && tip !== 'taper') {
                /* The package is an 8-club iron set; with wedges in it, $35 per club is shown and eligibility is flagged. */
                var tw = r.qty * pp.perClubCents;
                push({ service: id, kind: 'fixed', label: def.label, qty: r.qty, type: r.type, clubs: cl, unitCents: pp.perClubCents, laborCents: tw, min: tw, max: tw,
                  calc: r.qty + ' \u00d7 ' + money(pp.perClubCents), amount: money(tw), detail: [def.includes],
                  flags: ['Package eligibility to confirm: the $270 package is for an 8-club iron set, and this set includes wedges. ' + T.ownerConfirm + '.'], rule: 'P6' });
              } else if (r.qty === pp.clubs && tip === pp.tip) {
                push({ service: id, kind: 'fixed', label: def.label, qty: r.qty, type: r.type, clubs: cl, unitCents: pp.cents, laborCents: pp.cents, min: pp.cents, max: pp.cents,
                  calc: 'package', amount: money(pp.cents), detail: ['"' + def.boardQuote + '"', def.includes], rule: 'P6' });
              } else if (r.qty === pp.clubs && tip === 'unsure') {
                var per = pp.clubs * pp.perClubCents;
                var txt = money(pp.cents) + ' if parallel 0.370-inch tip, ' + money(per) + ' if taper; confirmed at the fitting';
                push({ service: id, kind: 'conditional', label: def.label, qty: r.qty, type: r.type, clubs: cl, laborCents: 0, amount: txt,
                  options: [{ label: 'parallel 0.370-inch tip', cents: pp.cents }, { label: 'taper tip', cents: per }], detail: [def.includes], rule: 'P6' });
                est.notes.push(gname + ': The $270 package is for exactly 8 irons with parallel 0.370-inch tips; taper-tip sets are $35 per club.');
              } else {
                var tot = r.qty * pp.perClubCents;
                push({ service: id, kind: 'fixed', label: def.label, qty: r.qty, type: r.type, clubs: cl, unitCents: pp.perClubCents, laborCents: tot, min: tot, max: tot,
                  calc: r.qty + ' × ' + money(pp.perClubCents), amount: money(tot), detail: [def.includes], rule: 'P6' });
                if (tip === 'taper') { est.notes.push(gname + ': The $270 package is for parallel 0.370-inch tips; taper-tip sets are $35 per club.'); }
                else if (r.qty !== pp.clubs) { est.notes.push(gname + ': The $270 package is for exactly 8 irons with parallel 0.370-inch tips, so ' + r.qty + (r.qty === 1 ? ' iron is' : ' irons are') + ' $35 per club.'); }
              }
              def.parts.forEach(function (p) { part(p, r.qty, !!s.own); });
              break;

            case 'swingWeight':
              if (c.max === 0) { push(perClub(r, { label: def.label, unit: 0 })); break; }
              var m = def.methods[s.method];
              if (!m) { optError(id, 'method', 'Choose lead tape, tip weight or Not sure.'); return; }
              var unit = s.method === 'unsure' ? { min: m.minCents, max: m.maxCents } : m.cents;
              line = perClub(r, { label: def.label + ', ' + m.label.toLowerCase(), unit: unit, rule: 'P9',
                detail: s.method === 'unsure' ? ['Lead tape $5 or tip weight $10 per club, chosen once we see the clubs.'] : [] });
              push(line);
              break;

            case 'spotCheck':
              if (spotUsed) { est.notes.push(gname + ': One free single-club spot check per visit.'); break; }
              spotUsed = true; est.hasSpotCheck = true;
              push({ service: id, kind: 'free', label: def.label, qty: 1, type: 'mixed', clubs: clubs(1, 'mixed'), unitCents: 0, laborCents: 0, amount: '$0', detail: ['One per visit.'], rule: 'P11' });
              break;

            default: /* repair, frequency, fitting: always custom quote (P10) */
              push({ service: id, kind: 'quote', label: def.label, qty: r.qty, type: r.type, clubs: r.qty ? clubs(r.qty, r.type) : '', amount: T.customQuote, detail: [], rule: 'P10' });
          }
          if (r.qq > 0) {
            var qn = Math.min(r.qty, r.qq);
            var ql = id === 'gripSave' && def.modes[s.mode] ? def.modes[s.mode].label : def.label;
            push({ service: id, sub: 'confirm', kind: 'quote', label: ql, qty: qn, type: r.type, clubs: clubs(qn, r.type), amount: T.customQuote, detail: uniq(r.qNotes), flags: uniq(r.qFlags), rule: 'P13' });
          }
        });
      });

      /* Blocks and the one-line summary */
      if (est.variableItems.length) {
        est.laborRange = { min: est.fixedLabor + est.variableMin, max: est.fixedLabor + est.variableMax };
      }
      est.isEmpty = est.lines.length === 0;
      est.headline = headline(est);
      return est;
    }

    function calPrice(k) {
      if (k <= 0) { return 0; }
      var p = P.services.calibration.price;
      return p.cents + Math.max(0, k - p.upTo) * p.extraCents;
    }
    function calCalc(k) {
      var p = P.services.calibration.price;
      return k <= p.upTo ? money(p.cents) + ' up to ' + p.upTo + ' clubs'
        : money(p.cents) + ' up to ' + p.upTo + ' clubs + ' + (k - p.upTo) + ' × ' + money(p.extraCents);
    }
    /* P1: neutral comparison from 7 eligible clubs. States scope, never a saving. */
    function comparison(k) {
      var p = P.services.calibration.price;
      return 'For comparison, loft & lie on these ' + k + ' clubs is ' + money(k * P.services.loftLie.price.cents) +
        ' at ' + money(P.services.loftLie.price.cents) + ' per club. Full iron set calibration covers up to ' + p.upTo + ' irons or wedges for ' + money(p.cents) +
        (k > p.upTo ? ', plus ' + money(p.extraCents) + ' for each one after that (' + money(calPrice(k)) + ' for these ' + k + '),' : '') +
        ' and includes a written before-and-after spec sheet.';
    }

    function gripSuffix(est) { return est.shopGrips > 0 ? (est.shopGrips === 1 ? ' + grip' : ' + grips') : ''; }
    function headline(est) {
      if (est.isEmpty) { return ''; }
      var priced = est.lines.some(function (l) { return l.kind === 'fixed' || l.kind === 'variable'; });
      var cond = est.conditional.map(function (c) { return c.text; }).join('; ');
      if (!priced) {
        if (cond) { return cond; }
        if (est.customQuote.length) { return T.customQuote; }
        if (est.hasSpotCheck) { return T.freeOnly; }
        return 'Included';
      }
      var amt = est.laborRange ? range(est.laborRange.min, est.laborRange.max) : money(est.fixedLabor);
      return amt + gripSuffix(est) + (cond ? ', plus ' + cond : '');
    }

    /* ---------- The exact text for preview, copy, print and hand-off ---------- */
    function lineText(l) {
      var head = l.label + (l.clubs ? ', ' + l.clubs : '');
      var tail;
      var g = l.shopGrips ? (l.shopGrips === 1 ? ' + grip' : ' + grips') : '';
      if (l.kind === 'fixed') { tail = (l.calc && l.calc.indexOf('×') !== -1 ? l.calc + ' = ' : '') + l.amount + g; }
      else if (l.kind === 'variable') { tail = l.amount + g + (l.flags.length ? ' (' + T.ownerConfirm.charAt(0).toLowerCase() + T.ownerConfirm.slice(1) + ')' : ''); }
      else if (l.kind === 'included') { tail = 'included'; }
      else if (l.kind === 'quote') { tail = T.customQuote.toLowerCase(); }
      else if (l.kind === 'free') { tail = '$0'; }
      else { tail = l.amount; }
      return head + ': ' + tail;
    }
    function toText(est, opts) {
      opts = opts || {};
      var out = [T.title, 'Pricing version: ' + est.version];
      if (opts.stale) { out.push(T.stale); }
      out.push('');
      if (est.isEmpty) {
        out.push('No services selected yet.');
      } else {
        out.push('Estimate: ' + est.headline, '');
        est.groups.forEach(function (G) {
          if (!G.lines.length) { return; }
          out.push(G.name);
          G.lines.forEach(function (l) {
            out.push('- ' + lineText(l));
            l.detail.forEach(function (d) { out.push('  ' + d); });
          });
          out.push('');
        });
        var priced = est.lines.some(function (l) { return l.kind === 'fixed' || l.kind === 'variable'; });
        if (priced) { out.push('Labor at published prices: ' + money(est.fixedLabor) + gripSuffix(est)); }
        if (est.variableItems.length) {
          out.push('Variable labor: ' + range(est.variableMin, est.variableMax));
          out.push('Estimated labor range: ' + range(est.laborRange.min, est.laborRange.max) + gripSuffix(est));
        }
        est.conditional.forEach(function (c) { out.push('Depends on tip type: ' + c.label + ', ' + c.text); });
        var notPriced = est.partsNotPriced.filter(function (p) { return !p.supplying; });
        var own = est.partsNotPriced.filter(function (p) { return p.supplying; });
        if (notPriced.length) { out.push('Parts not yet priced: ' + notPriced.map(partText).join('; ')); }
        if (own.length) { out.push(T.supplying + ': ' + own.map(partText).join('; ')); }
        if (est.customQuote.length) { out.push(T.customQuote + ': ' + est.customQuote.map(function (q) { return q.label + ' (' + q.group + ')'; }).join('; ')); }
        var notes = est.comparisons.concat(est.notes);
        if (notes.length) { out.push('', 'Notes:'); notes.forEach(function (n) { out.push('- ' + n); }); }
        if (est.flags.length) { out.push('', T.ownerConfirm + ':'); est.flags.forEach(function (f) { out.push('- ' + f); }); }
        out.push('');
        if (est.turnaround48) { out.push(T.turnaround48); }
      }
      out.push(T.taxParts);
      out.push(T.preliminary);
      return out.join('\n');
    }
    function partText(p) { return p.part + ' for ' + p.clubs + (p.clubs === 1 ? ' club' : ' clubs') + ' (' + p.group + ')'; }

    /* The contact form's service for a hand-off */
    function contactService(sel) {
      var ids = [];
      ((sel && sel.groups) || []).forEach(function (g) { Object.keys(isObj(g.services) ? g.services : {}).forEach(function (id) { if (P.services[id] && ids.indexOf(id) === -1) { ids.push(id); } }); });
      if (!ids.length) { return 'general'; }
      if (ids.indexOf('fitting') !== -1) { return 'custom-fitting'; }
      var map = { loft: 'loft-lie', grips: 'regrip', shafts: 'reshaft', building: 'club-repair', quote: 'club-repair' };
      var vals = ids.map(function (id) { return id === 'frequency' ? 'frequency-inspection' : map[P.services[id].category] || 'club-repair'; });
      var uniq = vals.filter(function (v, i) { return vals.indexOf(v) === i; });
      return uniq.length === 1 ? uniq[0] : 'club-repair';
    }

    return {
      PRICING_VERSION: P.PRICING_VERSION,
      pricing: P,
      order: ORDER,
      money: money,
      parseQty: parseQty,
      validate: validate,
      clean: clean,
      encode: encode,
      decode: decode,
      estimate: estimate,
      toText: toText,
      pairsToAsk: pairsToAsk,
      contactService: contactService,
      comparison: comparison,
      calibrationPrice: calPrice,
      create: create
    };
  }

  return create(defaultPricing);
});

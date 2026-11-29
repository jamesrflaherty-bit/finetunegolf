/* Build Your Set: pricing, summary text and share links. No interface code; testable in Node.
   Browser: window.FTGBuild (needs estimator/pricing.js, estimator/calc.js, catalog.js and compat.js first).
   Node: module.exports.
   Labor comes from the Service Estimator's own engine (custom club assembly), so it can never drift from the
   price board. Component prices come only from the approved catalog. Any part without an approved price, or
   left for the fitting, makes the whole build "to quote": no total is shown. A part priced "contact us" (every KZG
   shaft) is never counted as $0: the known prices are shown on their own and the build needs a personalized quote. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../estimator/calc.js'), require('./compat.js'));
  } else { root.FTGBuild = factory(root.FTGEstimate, root.FTGCompat); }
}(typeof self !== 'undefined' ? self : this, function (E, C) {
  'use strict';

  var DISCUSS = C.DISCUSS;
  var QUOTE = 'Custom quote required';
  var AT_FITTING = 'Confirmed at your fitting';
  var PERSONAL = 'A personalized quote is required to determine the complete build price.';
  var HAND = { right: 'right-handed', left: 'left-handed' };
  var HOSEL = { fitting: 'Set at your fitting', lower: 'Prefers a lower launch', higher: 'Prefers a higher launch' };
  var LENGTH = { discuss: 'Length at your fitting', standard: 'Standard for the shaft', longer: 'Prefers a little longer', shorter: 'Prefers a little shorter' };
  var DISCLAIMER = 'Preliminary. Final pricing depends on the components chosen, availability, our review and your approval. Applicable tax is not included.';

  function money(cents) { return E.money(cents); }

  /* One club of custom assembly, priced by the estimator engine itself. */
  function laborCents() {
    var e = E.estimate({ groups: [{ services: { assembly: { qty: 1 } } }] });
    return e.fixedLabor;
  }

  function headLabel(sel, head) {
    var parts = [head.manufacturer + ' ' + head.model];
    var loft = sel.loft && sel.loft !== DISCUSS ? C.byId(head.lofts, sel.loft) : null;
    parts.push(loft ? C.fmtLoft(loft.loft) + ' nominal loft' : (sel.loft === DISCUSS ? 'loft at your fitting' : 'loft not chosen'));
    if (sel.hand) { parts.push(HAND[sel.hand]); }
    return parts.join(', ');
  }

  /* compute(sel, cat) -> { lines, pricedCents, quote: [labels], total (cents or null), check } */
  function compute(sel, cat) {
    var check = C.check(sel, cat);
    var head = C.byId(cat.heads, sel.head);
    var lines = [];
    if (!head) { return { lines: lines, pricedCents: 0, quote: [], total: null, check: check }; }

    lines.push({ part: 'head', label: headLabel(sel, head), cents: head.priceCents === null || head.priceCents === undefined ? null : head.priceCents, text: QUOTE });
    if (head.sleeve && head.sleeve.included) { lines.push({ part: 'sleeve', label: 'Adapter sleeve', cents: null, text: 'Included with the head', included: true }); }

    if (sel.shaft === DISCUSS) { lines.push({ part: 'shaft', label: 'Shaft', cents: null, text: AT_FITTING }); }
    else if (sel.shaft) {
      var s = C.byId(cat.shafts, sel.shaft);
      if (s) {
        var opt = sel.shaftOpt === DISCUSS ? 'weight and flex at your fitting' : (sel.shaftOpt !== null && sel.shaftOpt !== undefined ? C.shaftOptionLabel(s, sel.shaftOpt) : 'weight and flex not chosen');
        var contact = !!s.priceText;
        lines.push({ part: 'shaft', label: s.manufacturer + ' ' + s.model + ', ' + opt, cents: !contact && typeof s.priceCents === 'number' ? s.priceCents : null, text: contact ? s.priceText : QUOTE, contact: contact });
      }
    }

    if (sel.grip === DISCUSS) { lines.push({ part: 'grip', label: 'Grip', cents: null, text: AT_FITTING }); }
    else if (sel.grip) {
      var g = C.byId(cat.grips, sel.grip);
      if (g) {
        var size = !sel.gripSize || sel.gripSize === 'measure' ? 'size measured at your fitting' : sel.gripSize.toLowerCase();
        lines.push({ part: 'grip', label: g.manufacturer + ' ' + g.model + ', ' + size, cents: typeof g.priceCents === 'number' ? g.priceCents : null, text: QUOTE });
      }
    }

    var adv = sel.adv || {};
    if (adv.front !== DISCUSS || adv.rear !== DISCUSS) {
      lines.push({ part: 'weights', label: 'Weight preference: front ' + (adv.front === DISCUSS ? 'at fitting' : adv.front + ' g') + ', rear ' + (adv.rear === DISCUSS ? 'at fitting' : adv.rear + ' g'), cents: null, text: 'Any extra weights are priced at your fitting' });
    }

    lines.push({ part: 'labor', label: 'Custom club assembly', cents: laborCents(), note: head.assemblyIncludes || '' });

    var priced = 0;
    var quote = [];
    lines.forEach(function (l) {
      if (l.included) { return; }
      if (typeof l.cents === 'number') { priced += l.cents; } else { quote.push(l.part); }
    });
    var contactPriced = lines.some(function (l) { return l.contact; });
    var total = quote.length === 0 && !contactPriced && check.status === 'complete' ? priced : null;
    return { lines: lines, pricedCents: priced, quote: quote, total: total, contact: contactPriced, check: check };
  }

  function advText(sel) {
    var adv = sel.adv || {};
    var out = [HOSEL[adv.hosel] || HOSEL.fitting];
    out.push(adv.front === DISCUSS && adv.rear === DISCUSS ? 'Weights at your fitting' : 'Weights: front ' + (adv.front === DISCUSS ? 'at fitting' : adv.front + ' g') + ', rear ' + (adv.rear === DISCUSS ? 'at fitting' : adv.rear + ' g'));
    out.push(adv.length === 'measured' && typeof adv.lengthIn === 'number' ? 'Playing length ' + adv.lengthIn + ' in (as entered)' : (LENGTH[adv.length] || LENGTH.discuss));
    return out;
  }

  /* Plain-text summary for Copy, print and the booking hand-off. */
  function toText(sel, cat, opts) {
    opts = opts || {};
    var r = compute(sel, cat);
    var out = ['Fine Tune Golf: Build Your Set (preliminary)', 'Catalog ' + cat.catalogVersion, ''];
    if (opts.stale) { out.push('Products or prices were updated since this build was made. Shown at current prices.', ''); }
    r.lines.forEach(function (l) {
      if (l.part === 'labor') { return; }
      var amt = l.included ? l.text : (typeof l.cents === 'number' ? money(l.cents) : l.text);
      out.push('- ' + l.label + ': ' + amt);
    });
    var labor = r.lines.filter(function (l) { return l.part === 'labor'; })[0];
    out.push('- Custom club assembly: ' + money(labor.cents) + (labor.note ? ' (includes ' + labor.note.charAt(0).toLowerCase() + labor.note.slice(1).replace(/\.$/, '') + ')' : ''));
    out.push('', 'Advanced: ' + advText(sel).join('; ') + '.');
    if (r.total !== null) { out.push('', 'Preliminary estimate: ' + money(r.total)); }
    else if (r.contact) { out.push('', 'Known component prices: ' + money(r.pricedCents) + ' (shown separately above; not a build total).', PERSONAL); }
    else { out.push('', 'Priced items: ' + money(r.pricedCents) + (r.quote.length ? '. To quote or confirm at your fitting: ' + r.quote.length + (r.quote.length === 1 ? ' item' : ' items') + '.' : '.')); }
    if (r.check.items.length) {
      out.push('', 'For us to confirm:');
      r.check.items.forEach(function (i) { out.push('- ' + i.text + (i.level === 'incompatible' ? ' (not compatible as chosen)' : '')); });
    }
    if (sel.notes) { out.push('', 'Notes: ' + String(sel.notes).slice(0, 600)); }
    out.push('', DISCLAIMER, 'Compatible means the parts go together; whether they suit your swing is what your fitting decides.');
    return out.join('\n');
  }

  /* ---------- Share links: selections and catalog version only (never notes) ---------- */
  function b64enc(s) {
    var b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64dec(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) { s += '='; }
    return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8');
  }
  function encode(sel, cat) {
    var a = sel.adv || {};
    return b64enc(JSON.stringify({ v: cat.catalogVersion, d: sel.head, h: sel.hand, l: sel.loft, s: sel.shaft, o: sel.shaftOpt, g: sel.grip, z: sel.gripSize,
      a: [a.hosel, a.front, a.rear, a.length, a.lengthIn] }));
  }
  /* decode(str, cat) -> { sel, stale } or { error }. Every value is checked against the catalog; anything
     unknown is dropped (left unchosen) rather than guessed. */
  function decode(str, cat) {
    var raw;
    try { if (!/^[A-Za-z0-9_-]{1,800}$/.test(str)) { throw new Error('bad'); } raw = JSON.parse(b64dec(str)); } catch (e) { return { error: 'This build link couldn’t be read.' }; }
    if (!raw || typeof raw !== 'object') { return { error: 'This build link couldn’t be read.' }; }
    var sel = C.blank(cat);
    var head = C.byId(cat.heads, raw.d) || C.byId(cat.heads, sel.head);
    if (!head) { return { error: 'This build link couldn’t be read.' }; }
    sel.head = head.id;
    if (raw.h === 'right' || raw.h === 'left') { sel.hand = raw.h; }
    if (raw.l === DISCUSS || C.byId(head.lofts, raw.l)) { sel.loft = raw.l; }
    if (raw.s === DISCUSS) { sel.shaft = DISCUSS; }
    else if (C.byId(cat.shafts, raw.s)) {
      sel.shaft = raw.s;
      var sh = C.byId(cat.shafts, raw.s);
      if (raw.o === DISCUSS || (Number.isInteger(raw.o) && raw.o >= 0 && raw.o < sh.options.length)) { sel.shaftOpt = raw.o; }
    }
    if (raw.g === DISCUSS) { sel.grip = DISCUSS; }
    else if (C.byId(cat.grips, raw.g)) {
      sel.grip = raw.g;
      var gr = C.byId(cat.grips, raw.g);
      if (raw.z === 'measure' || gr.sizes.some(function (x) { return x.size === raw.z; })) { sel.gripSize = raw.z; }
    }
    var a = Array.isArray(raw.a) ? raw.a : [];
    var w = (head.adjustability && head.adjustability.weightOptions) || [];
    if (HOSEL[a[0]]) { sel.adv.hosel = a[0]; }
    if (a[1] === DISCUSS || w.indexOf(a[1]) !== -1) { sel.adv.front = a[1]; }
    if (a[2] === DISCUSS || w.indexOf(a[2]) !== -1) { sel.adv.rear = a[2]; }
    if (LENGTH[a[3]] || a[3] === 'measured') { sel.adv.length = a[3]; }
    if (a[3] === 'measured' && typeof a[4] === 'number' && a[4] >= 40 && a[4] <= 48) { sel.adv.lengthIn = Math.round(a[4] * 4) / 4; }
    else if (a[3] === 'measured') { sel.adv.length = DISCUSS; }
    return { sel: sel, stale: raw.v !== cat.catalogVersion };
  }

  return {
    QUOTE: QUOTE, AT_FITTING: AT_FITTING, PERSONAL: PERSONAL, DISCLAIMER: DISCLAIMER, HOSEL: HOSEL, LENGTH: LENGTH,
    money: money, laborCents: laborCents, compute: compute, toText: toText, advText: advText, encode: encode, decode: decode, headLabel: headLabel
  };
}));

/* Build Your Set: compatibility engine. No interface code; testable in Node.
   Browser: window.FTGCompat (needs catalog.js first). Node: module.exports.
   Three outcomes, never two: "ok", "verify" (we confirm it with you) and "incompatible".
   Missing data is never treated as compatible, and a part is never swapped on the customer's behalf.
   Compatible only means the parts go together; whether they suit the golfer is decided at the fitting. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.FTGCompat = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DISCUSS = 'discuss';
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) { if (list[i].id === id) { return list[i]; } } return null; }
  function fmtLoft(l) { return (l % 1 ? l.toFixed(1) : String(l)) + '°'; }

  /* The one selection shape every module shares. Unknown values are dropped, never guessed. */
  function blank(cat) {
    var head = cat.heads[0];
    return {
      head: head ? head.id : null, hand: null, loft: null,
      shaft: null, shaftOpt: null, grip: null, gripSize: null,
      adv: { hosel: 'fitting', front: DISCUSS, rear: DISCUSS, length: DISCUSS, lengthIn: null },
      notes: ''
    };
  }

  function shaftOptionLabel(s, i) {
    var o = s.options[i];
    if (!o) { return ''; }
    return (o.variant ? o.variant + ' · ' : '') + o.flex + ' · ' + o.weightGrams + ' g';
  }

  /* check(sel, cat) -> { items: [{ part, level, code, text }], open: [parts], status }
     status: "blocked" (any incompatible), "verify" (any verify, nothing blocked), "complete", or "incomplete". */
  function check(sel, cat) {
    var items = [];
    var open = [];
    function add(part, level, code, text) { items.push({ part: part, level: level, code: code, text: text }); }
    var head = byId(cat.heads, sel.head);
    if (!head) { add('head', 'incompatible', 'NO_HEAD', 'This head is no longer offered.'); return finish(); }

    /* Head: hand and loft (CR18) */
    if (!sel.hand) { open.push('hand'); }
    var loft = sel.loft && sel.loft !== DISCUSS ? byId(head.lofts, sel.loft) : null;
    if (sel.loft && sel.loft !== DISCUSS && !loft) { add('head', 'incompatible', 'LOFT_UNKNOWN', 'That loft isn’t offered for the ' + head.model + '.'); }
    if (!sel.loft) { open.push('loft'); }
    if (loft && sel.hand && loft.hands.indexOf(sel.hand) === -1) {
      var offered = head.lofts.filter(function (l) { return l.hands.indexOf(sel.hand) !== -1; }).map(function (l) { return fmtLoft(l.loft); });
      add('head', 'incompatible', 'HAND_LOFT', (sel.hand === 'left' ? 'Left' : 'Right') + '-handed ' + head.model + ' is made in ' + (offered.length ? offered.join(' and ') + ' only.' : 'no loft we offer.'));
    }

    /* Shaft (CR5b, CR8, CR10, CR17) */
    if (!sel.shaft) { open.push('shaft'); }
    else if (sel.shaft !== DISCUSS) {
      var shaft = byId(cat.shafts, sel.shaft);
      if (!shaft) { add('shaft', 'incompatible', 'SHAFT_UNKNOWN', 'That shaft is no longer offered.'); }
      else {
        if (shaft.categories.indexOf(head.category) === -1) { add('shaft', 'incompatible', 'SHAFT_CATEGORY', 'The ' + shaft.model + ' isn’t made for a ' + head.category + '.'); }
        var sleeveTip = head.sleeve ? head.sleeve.shaftTip : null;
        if (typeof sleeveTip !== 'number' || typeof shaft.tip !== 'number') {
          add('shaft', 'verify', 'SLEEVE_TIP', 'We’ll confirm the ' + shaft.model + ' fits the ' + head.model + ' adapter sleeve.');
        } else if (Math.abs(sleeveTip - shaft.tip) > 0.0005) {
          add('shaft', 'incompatible', 'TIP_MISMATCH', 'The ' + shaft.model + ' has a ' + shaft.tip + '-inch tip; the ' + head.model + ' sleeve takes ' + sleeveTip + '-inch shafts.');
        }
        if (sel.shaftOpt === null || sel.shaftOpt === undefined) { open.push('shaftOpt'); }
        else if (sel.shaftOpt !== DISCUSS && !shaft.options[sel.shaftOpt]) { add('shaft', 'incompatible', 'OPTION_UNKNOWN', 'That weight and flex isn’t offered for the ' + shaft.model + '.'); }
        if (sel.adv && sel.adv.length === 'measured' && typeof sel.adv.lengthIn === 'number' && shaft.rawLength && sel.adv.lengthIn > shaft.rawLength) {
          add('length', 'verify', 'LENGTH_RAW', 'A ' + sel.adv.lengthIn + '-inch club is longer than the ' + shaft.model + ' raw shaft (' + shaft.rawLength + ' in). We’ll talk it through.');
        }
      }
    }

    /* Grip (CR9) */
    if (!sel.grip) { open.push('grip'); }
    else if (sel.grip !== DISCUSS) {
      var grip = byId(cat.grips, sel.grip);
      if (!grip) { add('grip', 'incompatible', 'GRIP_UNKNOWN', 'That grip is no longer offered.'); }
      else if (sel.gripSize && sel.gripSize !== 'measure' && !grip.sizes.some(function (z) { return z.size === sel.gripSize; })) {
        add('grip', 'incompatible', 'GRIP_SIZE', 'The ' + grip.model + ' isn’t made in ' + sel.gripSize.toLowerCase() + '.');
      }
    }

    /* Advanced (CR16): only KZG's listed weights */
    var opts = (head.adjustability && head.adjustability.weightOptions) || [];
    ['front', 'rear'].forEach(function (port) {
      var v = sel.adv ? sel.adv[port] : DISCUSS;
      if (v !== DISCUSS && opts.indexOf(v) === -1) { add('weights', 'incompatible', 'WEIGHT', 'KZG makes ' + head.model + ' weights in ' + opts.join(', ') + ' g only.'); }
    });
    if (sel.adv && sel.adv.length === 'measured' && !(typeof sel.adv.lengthIn === 'number' && sel.adv.lengthIn >= 40 && sel.adv.lengthIn <= 48)) {
      add('length', 'verify', 'LENGTH_RANGE', 'Enter a playing length between 40 and 48 inches, or leave it for your fitting.');
    }
    return finish();

    function finish() {
      var status = items.some(function (i) { return i.level === 'incompatible'; }) ? 'blocked'
        : open.length ? 'incomplete'
          : items.some(function (i) { return i.level === 'verify'; }) ? 'verify' : 'complete';
      return { items: items, open: open, status: status };
    }
  }

  return { DISCUSS: DISCUSS, blank: blank, check: check, byId: byId, fmtLoft: fmtLoft, shaftOptionLabel: shaftOptionLabel };
}));

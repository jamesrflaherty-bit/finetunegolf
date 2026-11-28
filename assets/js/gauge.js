/* Lie-angle gauge: drag the club (or use the slider and presets) to see what a lie
   that doesn't fit does to the sole and to the ball's start line. Right-handed golfer. */
(function () {
  'use strict';
  var root = document.querySelector('[data-lie-gauge]');
  if (!root) { return; }

  var svg = root.querySelector('[data-lg-svg]');
  var head = root.querySelector('[data-lg-head]');
  var needle = root.querySelector('[data-lg-needle]');
  var arrow = root.querySelector('[data-lg-arrow]');
  var gap = root.querySelector('[data-lg-gap]');
  var gapLine = root.querySelector('[data-lg-gap-line]');
  var gapText = root.querySelector('[data-lg-gap-text]');
  var ticks = root.querySelector('[data-lg-ticks]');
  var range = root.querySelector('.lg-range');
  var valueEl = root.querySelector('[data-lg-value]');
  var labelEl = root.querySelector('[data-lg-label]');
  var readout = root.querySelector('[data-lg-readout]');
  var presets = root.querySelectorAll('[data-lg-set]');

  var EXAGGERATE = 2.5;          // drawn degrees per real degree, so a 2-degree miss is visible
  var START_LINE = 6;            // drawn start-line swing per degree, top-down view
  var HEEL = [300, 300], TOE = [456, 300];
  var SCALE_X0 = 120, SCALE_X1 = 420, MIN = -4, MAX = 4;
  var NS = 'http://www.w3.org/2000/svg';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Graduations: every half degree, longer at whole degrees, numbered every two
  for (var d = MIN; d <= MAX + 0.001; d += 0.5) {
    var x = scaleX(d), whole = Math.abs(d % 1) < 0.001, major = Math.abs(d % 2) < 0.001;
    var t = document.createElementNS(NS, 'line');
    t.setAttribute('x1', x); t.setAttribute('x2', x);
    t.setAttribute('y1', 352); t.setAttribute('y2', major ? 368 : whole ? 362 : 358);
    t.setAttribute('class', major ? 'lg-tick lg-tick-major' : 'lg-tick');
    ticks.appendChild(t);
    if (major && d !== 0 && Math.abs(d) !== 4) {
      var n = document.createElementNS(NS, 'text');
      n.setAttribute('x', x); n.setAttribute('y', 380); n.setAttribute('text-anchor', 'middle');
      n.setAttribute('class', 'lg-num');
      n.textContent = (d > 0 ? '+' : '−') + Math.abs(d);
      ticks.appendChild(n);
    }
  }

  function scaleX(v) { return SCALE_X0 + (v - MIN) / (MAX - MIN) * (SCALE_X1 - SCALE_X0); }
  function rotate(p, c, deg) {
    var r = deg * Math.PI / 180, dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r)];
  }
  function fmt(v) { return Math.abs(v).toFixed(1) + '°'; }

  function words(v) {
    var s = Math.round(v * 2) / 2;
    if (s === 0) { return { label: 'Fitted', text: 'Fitted. The sole sits flat and the face points where you aim.' }; }
    if (s > 0) { return { label: 'Too upright', text: fmt(s) + ' too upright. The toe lifts, the heel touches first, and shots start left.' }; }
    return { label: 'Too flat', text: fmt(s) + ' too flat. The heel lifts, the toe touches first, and shots start right.' };
  }

  var current = 0, lastWords = '';
  function render(v) {
    current = v;
    var deg = -EXAGGERATE * v;                       // negative: counter-clockwise lifts the toe
    var pivot = v >= 0 ? HEEL : TOE;
    // The club is rigid: shaft, hosel and head tilt together around the end of the sole that touches
    head.setAttribute('transform', 'rotate(' + deg.toFixed(3) + ' ' + pivot[0] + ' ' + pivot[1] + ')');

    var nx = scaleX(v);
    needle.setAttribute('points', nx + ',346 ' + (nx - 8) + ',332 ' + (nx + 8) + ',332');
    arrow.setAttribute('transform', 'rotate(' + (-START_LINE * v).toFixed(2) + ' 645 280)');

    // The lifted end and its gap to the ground
    var lifted = rotate(v >= 0 ? TOE : HEEL, pivot, deg);
    var lift = 300 - lifted[1];
    if (lift > 2) {
      gap.style.opacity = 1;
      var gx = lifted[0] + (v >= 0 ? 16 : -16);
      gapLine.setAttribute('x1', gx); gapLine.setAttribute('x2', gx);
      gapLine.setAttribute('y1', lifted[1]); gapLine.setAttribute('y2', 300);
      gapText.setAttribute('x', gx + (v >= 0 ? 6 : -6));
      gapText.setAttribute('y', lifted[1] - 10);
      gapText.setAttribute('text-anchor', v >= 0 ? 'start' : 'end');
      gapText.textContent = v >= 0 ? 'Toe up' : 'Heel up';
    } else {
      gap.style.opacity = 0;
    }

    var w = words(v);
    var sv = Math.round(v * 2) / 2;              // same half-degree rounding as the sentence below
    valueEl.textContent = (sv > 0 ? '+' : sv < 0 ? '−' : '') + fmt(sv);
    labelEl.textContent = w.label;
    if (w.text !== lastWords) { readout.textContent = w.text; lastWords = w.text; }
    range.value = v;
    range.setAttribute('aria-valuetext', w.label === 'Fitted' ? 'Fitted' : fmt(v) + ' ' + w.label.toLowerCase());
    presets.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-lg-set')) === Math.round(v * 2) / 2)); });
  }

  // Interruptible tween with a strong ease-out
  var raf = 0;
  function tweenTo(target, ms, done) {
    cancelAnimationFrame(raf);
    if (calm || ms <= 0) { render(target); if (done) { done(); } return; }
    var from = current, start = performance.now();
    function step(now) {
      var p = Math.min(1, (now - start) / ms);
      var e = 1 - Math.pow(1 - p, 4);
      render(from + (target - from) * e);
      if (p < 1) { raf = requestAnimationFrame(step); } else if (done) { done(); }
    }
    raf = requestAnimationFrame(step);
  }

  var touched = false;
  function userAction() { touched = true; }

  range.addEventListener('input', function () { userAction(); cancelAnimationFrame(raf); render(parseFloat(range.value)); });
  presets.forEach(function (b) {
    b.addEventListener('click', function () { userAction(); tweenTo(Number(b.getAttribute('data-lg-set')), 420); });
  });

  // Drag anywhere on the drawing: left is flat, right is upright
  var dragging = false;
  function valueFromPointer(e) {
    var r = svg.getBoundingClientRect();
    var x = 90 + (e.clientX - r.left) / r.width * 660;    // into viewBox units
    var v = (x - 270) / 50;                                // 50 units per degree around the club
    return Math.max(MIN, Math.min(MAX, Math.round(v * 4) / 4));
  }
  svg.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) { return; }
    dragging = true; userAction(); cancelAnimationFrame(raf);
    svg.setPointerCapture(e.pointerId);
    render(valueFromPointer(e));
  });
  svg.addEventListener('pointermove', function (e) { if (dragging) { render(valueFromPointer(e)); } });
  function endDrag() {
    if (!dragging) { return; }
    dragging = false;
    tweenTo(Math.round(current * 2) / 2, 160);          // settle on the nearest half degree
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  render(0);

  // One demonstration when it first comes into view: upright, flat, back to fitted
  if (!calm && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) { return; }
      io.disconnect();
      setTimeout(function () {
        if (touched) { return; }
        tweenTo(3, 900, function () {
          setTimeout(function () {
            if (touched) { return; }
            tweenTo(-3, 1100, function () {
              setTimeout(function () { if (!touched) { tweenTo(0, 800); } }, 450);
            });
          }, 450);
        });
      }, 300);
    }, { threshold: 0.55 });
    io.observe(root);
  }
})();

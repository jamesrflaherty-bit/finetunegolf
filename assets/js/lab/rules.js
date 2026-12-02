/* Fine Tune Performance Lab: content only.
   Questions, the 29 owner-approved rules and the service map. The engine (engine.js) runs only rules
   whose status is 'approved'. Change a status to 'pending', 'edit' or 'rejected' to switch a rule off.
   Rule IDs, triggers and customer copy follow lab/LAB-RULES-FOR-JEFF.md (approved by James, 2026-11-28).
   Prices are copied verbatim from services.html (and repair.html for "Ask" and "Quote"). */
(function (root, factory) {
  var data = factory();
  if (typeof module === 'object' && module.exports) { module.exports = data; }
  else { root.FTGLabRules = data; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NS = { v: 'ns', label: 'Not sure' };
  var HAS_CLUBS = function (a) { return a.age !== 'none'; };
  var NOT_NEW = function (a) { return a.exp !== 'new'; };
  var FOCUS = function () {
    var list = Array.prototype.slice.call(arguments);
    return function (a) { return list.indexOf(a.foc) !== -1; };
  };
  var MORE = function (a) { return a.more === 'y'; };
  var both = function (f, g) { return function (a) { return f(a) && g(a); }; };

  /* ---------------- Speed bands (inputs only; they never set a flex, weight, length or loft) --------------- */
  var speedBands = [
    { v: 'b1', label: 'Under 75 mph', min: 0, max: 75 },
    { v: 'b2', label: '75 to under 85 mph', min: 75, max: 85 },
    { v: 'b3', label: '85 to under 95 mph', min: 85, max: 95 },
    { v: 'b4', label: '95 to under 105 mph', min: 95, max: 105 },
    { v: 'b5', label: '105 to under 115 mph', min: 105, max: 115 },
    { v: 'b6', label: '115 to under 125 mph', min: 115, max: 125 },
    { v: 'b7', label: '125 mph or more', min: 125, max: Infinity }
  ];

  /* ---------------- Sections (the progress strip) ---------------- */
  var sections = [
    { id: 'you', label: 'You' },
    { id: 'swing', label: 'Swing' },
    { id: 'flight', label: 'Ball flight' },
    { id: 'strike', label: 'Strike' },
    { id: 'clubs', label: 'Your clubs' },
    { id: 'focus', label: 'Your focus' },
    { id: 'goal', label: 'Goal' },
    { id: 'detail', label: 'More detail' }
  ];

  /* ---------------- Questions ----------------
     type: single | multi | number | measure | lofts | gate
     technical: true when "Not sure" / "I don't know" counts as an unknown for "What a fitting would answer".
     focus: which equipment branches the question belongs to ('core' = everyone it is shown to). */
  var questions = [
    { id: 'hand', section: 'you', focus: ['core'], type: 'single',
      prompt: 'Do you play right-handed or left-handed?',
      help: 'This sets which way the ball-flight drawing faces, and the wording for curves.',
      options: [{ v: 'r', label: 'Right-handed' }, { v: 'l', label: 'Left-handed' }] },

    { id: 'exp', section: 'you', focus: ['core'], type: 'single',
      prompt: 'How would you describe your golf?',
      options: [
        { v: 'new', label: 'New to golf' },
        { v: 'casual', label: 'Casual, no handicap' },
        { v: 'h20', label: 'Handicap 20 or more' },
        { v: 'h10', label: 'Handicap 10 to 19' },
        { v: 'h0', label: 'Handicap 0 to 9' },
        { v: 'plus', label: 'Scratch or better' }
      ] },

    { id: 'foc', section: 'you', focus: ['core'], type: 'single',
      prompt: 'Which clubs are you thinking about?',
      help: 'Pick the one that matters most right now. We ask a few extra questions about it.',
      options: [
        { v: 'drv', label: 'Driver' },
        { v: 'fwh', label: 'Fairway woods and hybrids' },
        { v: 'irn', label: 'Irons' },
        { v: 'wdg', label: 'Wedges' },
        { v: 'bag', label: 'My entire bag' },
        { v: 'own', label: 'Getting my existing clubs checked or repaired' },
        { v: 'ns', label: 'Not sure yet' }
      ] },

    { id: 'spd', section: 'swing', focus: ['core'], type: 'single', technical: true, showIf: NOT_NEW,
      prompt: 'Do you know your driver swing speed?',
      help: 'Club speed, not ball speed. If you have never had it measured, choose "I don\'t know". We never guess it from distance.',
      options: speedBands.map(function (b) { return { v: b.v, label: b.label }; }).concat([
        { v: 'exact', label: 'I have an exact measured number', hint: 'From a launch monitor or radar' },
        { v: 'unk', label: 'I don\'t know' }
      ]),
      unknownItem: 'Your driver swing speed, measured with our Rapsodo MLM2 Pro during a range fitting.' },

    { id: 'spdx', section: 'swing', focus: ['core'], type: 'number', showIf: function (a) { return a.spd === 'exact'; },
      prompt: 'What is your measured driver swing speed?',
      help: 'Enter club speed in miles per hour, between 40 and 160.',
      unit: 'mph', min: 40, max: 160, step: 0.1, label: 'Driver club speed' },

    { id: 'carry', section: 'swing', focus: ['drv', 'fwh', 'bag', 'ns'], type: 'number', optional: true,
      showIf: both(NOT_NEW, FOCUS('drv', 'fwh', 'bag', 'ns')),
      prompt: 'About how far do you usually carry your driver?',
      help: 'Optional. Carry is how far the ball flies before it lands. We keep it as its own answer; it is never turned into a swing speed.',
      unit: 'yards', min: 50, max: 400, step: 1, label: 'Typical driver carry' },

    { id: 'tempo', section: 'swing', focus: ['core'], type: 'single', technical: true, showIf: NOT_NEW,
      prompt: 'How would you describe your overall swing tempo?',
      options: [
        { v: 'smooth', label: 'Smooth' },
        { v: 'mid', label: 'In between' },
        { v: 'quick', label: 'Quick' },
        NS
      ],
      unknownItem: 'Your tempo, watched in person as you hit shots.' },

    { id: 'trans', section: 'swing', focus: ['core'], type: 'single', technical: true, showIf: NOT_NEW,
      prompt: 'How forcefully do you change direction at the top of your swing?',
      help: 'A smooth swing can still change direction forcefully at the top.',
      options: [
        { v: 'gentle', label: 'Gentle' },
        { v: 'moderate', label: 'Moderate' },
        { v: 'forceful', label: 'Forceful' },
        NS
      ],
      unknownItem: 'How forcefully you change direction at the top, seen in person and in how you load test shafts.' },

    { id: 'flight', section: 'flight', focus: ['core'], type: 'single', technical: true, flight: true,
      prompt: 'How high does your ball usually fly?',
      options: [
        { v: 'low', label: 'Low' },
        { v: 'mid', label: 'Mid' },
        { v: 'high', label: 'High' },
        { v: 'varies', label: 'It varies a lot' },
        NS
      ],
      unknownItem: 'Your typical ball flight height, watched on our outdoor green.' },

    { id: 'start', section: 'flight', focus: ['core'], type: 'single', technical: true, flight: true,
      prompt: 'Where does the ball usually start, compared with your target?',
      help: 'Think of the first few yards of flight, before it curves.',
      link: { showIf: FOCUS('irn', 'bag', 'own'), href: 'index.html#gauge-title', text: 'See how lie angle can change start direction' },
      options: [
        { v: 'left', label: 'Left of target' },
        { v: 'online', label: 'On line' },
        { v: 'right', label: 'Right of target' },
        { v: 'varies', label: 'It varies' },
        NS
      ],
      unknownItem: 'Where your shots start, watched on our outdoor green.' },

    { id: 'curve', section: 'flight', focus: ['core'], type: 'single', technical: true, flight: true,
      prompt: 'Which way does the ball usually curve?',
      help: function (a) {
        return a.hand === 'l'
          ? 'For a left-handed golfer, a curve to the left (away from you) is usually called a fade or slice, and a curve to the right (toward you) a draw or hook.'
          : 'For a right-handed golfer, a curve to the right (away from you) is usually called a fade or slice, and a curve to the left (toward you) a draw or hook.';
      },
      options: [
        { v: 'left', label: 'Curves left' },
        { v: 'straight', label: 'Fairly straight' },
        { v: 'right', label: 'Curves right' },
        { v: 'varies', label: 'It varies' },
        NS
      ],
      unknownItem: 'How your shots curve, watched on our outdoor green.' },

    { id: 'impact', section: 'strike', focus: ['core'], type: 'single', technical: true, showIf: NOT_NEW,
      prompt: 'Where on the face do you usually hit the ball?',
      help: 'Impact marks or face tape show this. If you have never looked, choose "Not sure".',
      options: [
        { v: 'centre', label: 'Centre' },
        { v: 'heel', label: 'Towards the heel' },
        { v: 'toe', label: 'Towards the toe' },
        { v: 'high', label: 'High on the face' },
        { v: 'low', label: 'Low on the face' },
        { v: 'all', label: 'All over' },
        NS
      ],
      unknownItem: 'Where you strike the face, from impact marks.' },

    { id: 'contact', section: 'strike', focus: ['irn', 'wdg', 'bag', 'own', 'ns'], type: 'single', technical: true,
      showIf: FOCUS('irn', 'wdg', 'bag', 'own', 'ns'),
      prompt: 'With your irons and wedges, how do you usually meet the ground?',
      options: [
        { v: 'clean', label: 'Clean: ball first, then turf' },
        { v: 'thin', label: 'Thin: catching the ball low on the face' },
        { v: 'heavy', label: 'Heavy: hitting the ground first' },
        { v: 'varies', label: 'It varies' },
        NS
      ],
      unknownItem: 'How you meet the ground, from turf contact on our outdoor green.' },

    { id: 'consist', section: 'strike', focus: ['core'], type: 'single', technical: true,
      prompt: 'How often do you strike it the way you meant to?',
      options: [
        { v: 'consistent', label: 'Most of the time' },
        { v: 'sometimes', label: 'Sometimes' },
        { v: 'rarely', label: 'Rarely' },
        NS
      ],
      unknownItem: 'How consistent your strike is across a set of shots.' },

    { id: 'age', section: 'clubs', focus: ['core'], type: 'single', technical: true,
      prompt: 'How old are the clubs you play now?',
      options: [
        { v: 'u3', label: 'Under 3 years' },
        { v: '3to7', label: '3 to 7 years' },
        { v: 'o7', label: 'More than 7 years' },
        { v: 'none', label: 'I don\'t have my own clubs yet' },
        NS
      ],
      unknownItem: 'How old your clubs are, from the models and their condition.' },

    { id: 'fitted', section: 'clubs', focus: ['core'], type: 'single', technical: true, showIf: HAS_CLUBS,
      prompt: 'Have your clubs ever been custom fitted?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'Whether your clubs were built to a fitting, from their measured specs.' },

    { id: 'grips', section: 'clubs', focus: ['core'], type: 'single', technical: true, showIf: HAS_CLUBS,
      prompt: 'How do your grips feel?',
      options: [
        { v: 'good', label: 'Tacky and in good shape' },
        { v: 'worn', label: 'Slick, shiny or worn' },
        NS
      ],
      unknownItem: 'The condition of your grips, by inspection.' },

    /* Fairway woods and hybrids (also asked for the entire bag where relevant) */
    { id: 'longiron', section: 'focus', focus: ['fwh'], type: 'single', technical: true, showIf: FOCUS('fwh'),
      prompt: 'What is the longest iron you hit well?',
      options: [
        { v: '3', label: '3-iron or longer' },
        { v: '4', label: '4-iron' },
        { v: '5', label: '5-iron' },
        { v: '6', label: '6-iron' },
        { v: '7', label: '7-iron or shorter' },
        NS
      ],
      unknownItem: 'Which of your long clubs you launch consistently, from shots on our outdoor green.' },

    { id: 'airborne', section: 'focus', focus: ['fwh', 'bag'], type: 'single', technical: true, showIf: FOCUS('fwh', 'bag'),
      prompt: 'Can you get your long irons and 3-wood airborne consistently?',
      options: [
        { v: 'yes', label: 'Yes, consistently' },
        { v: 'sometimes', label: 'Sometimes' },
        { v: 'struggle', label: 'I struggle to' },
        NS
      ],
      unknownItem: 'Which of your long clubs you launch consistently, from shots on our outdoor green.' },

    { id: 'teeturf', section: 'focus', focus: ['fwh'], type: 'single', technical: true, showIf: FOCUS('fwh'),
      prompt: 'How do your fairway woods and hybrids play off the tee compared with off the turf?',
      options: [
        { v: 'same', label: 'About the same' },
        { v: 'tee', label: 'Better off the tee' },
        { v: 'turf', label: 'Better off the turf' },
        NS
      ],
      unknownItem: 'How your woods and hybrids play from the turf, from shots on our outdoor green.' },

    { id: 'fwgaps', section: 'focus', focus: ['fwh'], type: 'single', technical: true, showIf: FOCUS('fwh'),
      prompt: 'Do you notice a big distance gap between your longest iron and your woods?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'The distance gaps at the top of your bag, from carries on our outdoor green.' },

    /* Irons */
    { id: 'dctrl', section: 'focus', focus: ['irn'], type: 'single', technical: true, showIf: FOCUS('irn'),
      prompt: 'How predictable are your iron distances?',
      options: [
        { v: 'predictable', label: 'Predictable' },
        { v: 'sometimes', label: 'Sometimes predictable' },
        { v: 'unpredictable', label: 'Unpredictable' },
        NS
      ],
      unknownItem: 'Your iron distances, from carries on our outdoor green.' },

    { id: 'setmake', section: 'focus', focus: ['irn'], type: 'single', technical: true, showIf: FOCUS('irn'),
      prompt: 'What does your iron set run from?',
      options: [
        { v: '4pw', label: '4-iron to pitching wedge' },
        { v: '5pw', label: '5-iron to pitching wedge' },
        { v: '6pw', label: '6-iron to pitching wedge' },
        { v: '7pw', label: '7-iron to pitching wedge' },
        { v: 'other', label: 'Something else' },
        NS
      ],
      unknownItem: 'Your set make-up, from the clubs you bring.' },

    { id: 'gaps', section: 'focus', focus: ['irn', 'bag'], type: 'single', technical: true, showIf: FOCUS('irn', 'bag'),
      prompt: 'Do any distance gaps in your set feel uneven?',
      options: [
        { v: 'uneven', label: 'Yes, some gaps feel uneven' },
        { v: 'same', label: 'Two clubs go about the same distance' },
        { v: 'no', label: 'No, they feel even' },
        NS
      ],
      unknownItem: 'Your distance gaps, from carries on our outdoor green and lofts on our Steelclub.' },

    { id: 'feeldiff', section: 'focus', focus: ['irn', 'bag', 'own'], type: 'single', technical: true, showIf: FOCUS('irn', 'bag', 'own'),
      prompt: 'Do some clubs in the set feel different from the others?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'Whether your shafts progress evenly, measured on our DigiFlex 2.0.' },

    { id: 'liemiss', section: 'focus', focus: ['irn'], type: 'single', technical: true, showIf: FOCUS('irn'),
      prompt: 'Is there more wear on the toe or the heel of your iron soles?',
      help: 'Turn an iron over and look at the scuff marks on the sole.',
      options: [
        { v: 'toe', label: 'More on the toe' },
        { v: 'heel', label: 'More on the heel' },
        { v: 'even', label: 'Fairly even' },
        NS
      ],
      unknownItem: 'Your lie angles, measured on our Steelclub and checked with a lie board.' },

    /* Wedges */
    { id: 'turf', section: 'focus', focus: ['wdg'], type: 'single', technical: true, showIf: FOCUS('wdg'),
      prompt: 'What turf do you usually play on?',
      options: [{ v: 'soft', label: 'Soft' }, { v: 'firm', label: 'Firm' }, { v: 'mixed', label: 'Mixed' }, NS],
      unknownItem: 'Your course conditions, talked through at the fitting.' },

    { id: 'sand', section: 'focus', focus: ['wdg'], type: 'single', technical: true, showIf: FOCUS('wdg'),
      prompt: 'What is the bunker sand like where you play?',
      options: [{ v: 'soft', label: 'Soft' }, { v: 'firm', label: 'Firm' }, { v: 'varies', label: 'It varies' }, NS],
      unknownItem: 'The bunker sand where you play, talked through at the fitting.' },

    { id: 'divot', section: 'focus', focus: ['wdg'], type: 'single', technical: true, showIf: FOCUS('wdg'),
      prompt: 'How deep are your wedge divots?',
      options: [{ v: 'shallow', label: 'Shallow' }, { v: 'medium', label: 'Medium' }, { v: 'deep', label: 'Deep' }, NS],
      unknownItem: 'Your divot pattern, from wedge shots on our shop green.' },

    { id: 'shots', section: 'focus', focus: ['wdg'], type: 'multi', technical: true, showIf: FOCUS('wdg'),
      prompt: 'Which wedge shots do you play most?',
      help: 'Choose all that apply.',
      options: [
        { v: 'full', label: 'Full shots' },
        { v: 'pitch', label: 'Pitches' },
        { v: 'chip', label: 'Chips' },
        { v: 'open', label: 'Open-face shots', hint: 'Flops, and splashes from the sand' },
        NS
      ],
      unknownItem: 'The shots you play around the green, tried on our shop green.' },

    { id: 'wlofts', section: 'focus', focus: ['wdg'], type: 'lofts', optional: true, showIf: FOCUS('wdg'),
      prompt: 'Do you know the lofts of your wedges?',
      help: 'Optional. The number stamped on each wedge, in degrees. Leave any you don\'t know empty.',
      fields: ['Pitching wedge', 'Next wedge', 'Next wedge', 'Lob wedge'], min: 40, max: 64, step: 0.5, unit: 'degrees' },

    { id: 'wgaps', section: 'focus', focus: ['wdg', 'bag'], type: 'single', technical: true, showIf: FOCUS('wdg', 'bag'),
      prompt: 'Do the distances between your wedges feel uneven?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'Your wedge lofts, measured on our Steelclub.' },

    /* Entire bag */
    { id: 'keep', section: 'focus', focus: ['bag'], type: 'single', technical: false, showIf: FOCUS('bag'),
      prompt: 'Would you rather keep and improve your clubs, or replace some?',
      options: [
        { v: 'keep', label: 'Keep and improve what I have' },
        { v: 'mix', label: 'A mix of both' },
        { v: 'replace', label: 'Replace some or all of them' },
        NS
      ] },

    /* Existing clubs */
    { id: 'damage', section: 'focus', focus: ['own'], type: 'multi', showIf: FOCUS('own'),
      prompt: 'Is anything damaged?',
      help: 'Choose all that apply.',
      options: [
        { v: 'loose', label: 'A loose head' },
        { v: 'rattle', label: 'A rattle inside a club' },
        { v: 'bent', label: 'A bent or damaged shaft' },
        { v: 'none', label: 'Nothing that I know of' }
      ] },

    { id: 'lastll', section: 'focus', focus: ['own'], type: 'single', technical: true, showIf: FOCUS('own'),
      prompt: 'When were your lofts and lies last checked?',
      options: [
        { v: 'year', label: 'Within the last year' },
        { v: 'older', label: 'More than a year ago' },
        { v: 'never', label: 'Never' },
        NS
      ],
      unknownItem: 'Your clubs\' current lofts and lies, measured on our Steelclub.' },

    { id: 'used', section: 'focus', focus: ['own', 'irn', 'bag'], type: 'single', technical: true,
      showIf: both(HAS_CLUBS, FOCUS('own', 'irn', 'bag')),
      prompt: 'Were your clubs bought used, or recently repaired?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'Your clubs\' current lofts and lies, measured on our Steelclub.' },

    /* Goal and budget */
    { id: 'goal', section: 'goal', focus: ['core'], type: 'single', technical: true,
      prompt: 'What would you most like to improve?',
      options: [
        { v: 'dist', label: 'Distance' },
        { v: 'acc', label: 'Accuracy' },
        { v: 'cons', label: 'Consistency' },
        { v: 'higher', label: 'Launch it higher' },
        { v: 'lower', label: 'Launch it lower' },
        { v: 'dctrl', label: 'Distance control' },
        { v: 'forg', label: 'More forgiveness' },
        { v: 'newset', label: 'A fitted new set' },
        NS
      ],
      unknownItem: 'What you most want to change, talked through at the start of the fitting.' },

    { id: 'budget', section: 'goal', focus: ['core'], type: 'single', optional: true,
      prompt: 'Which sounds closest to what you have in mind?',
      help: 'Optional. This only changes the order of the services we list.',
      options: [
        { v: 'tune', label: 'Tune my current clubs' },
        { v: 'few', label: 'Replace a few clubs' },
        { v: 'full', label: 'A full new set' },
        { v: 'pns', label: 'Rather not say' }
      ] },

    /* The gate to optional detail */
    { id: 'more', section: 'detail', focus: ['core'], type: 'gate',
      prompt: 'Your report is ready.',
      help: 'You can see it now, or add more detail first: release, shaft labels, launch numbers, measurements and grip feel. Every extra question is optional.',
      options: [{ v: 'n', label: 'See my report' }, { v: 'y', label: 'Add more detail' }] },

    /* Advanced, behind "Add more detail" */
    { id: 'rel', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: both(MORE, NOT_NEW),
      prompt: 'Do you know when your wrists release on the way down?',
      help: 'Only answer if a coach or fitter has told you. Otherwise choose "Not sure".',
      options: [
        { v: 'early', label: 'Early', hint: 'The wrists unhinge well before impact' },
        { v: 'late', label: 'Late', hint: 'The wrists hold their angle until close to impact' },
        NS
      ],
      unknownItem: 'When your wrists release, seen in person.' },

    { id: 'i7', section: 'detail', focus: ['irn', 'bag', 'ns'], type: 'number', advanced: true, optional: true,
      showIf: function (a) { return MORE(a) && ['h10', 'h0', 'plus'].indexOf(a.exp) !== -1 && ['irn', 'bag', 'ns'].indexOf(a.foc) !== -1; },
      prompt: 'Do you know your measured 7-iron club speed?',
      help: 'Optional, from a launch monitor or radar. We keep it as its own number; we don\'t convert between clubs.',
      unit: 'mph', min: 40, max: 130, step: 0.1, label: '7-iron club speed' },

    { id: 'shaftmat', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: both(MORE, HAS_CLUBS),
      prompt: 'What are the shafts in your clubs made of?',
      options: [
        { v: 'steel', label: 'Steel' },
        { v: 'graphite', label: 'Graphite' },
        { v: 'mixed', label: 'A mix' },
        NS
      ],
      unknownItem: 'What\'s in your clubs: shaft material, labelled flex and measured frequency on our DigiFlex 2.0.' },

    { id: 'flex', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: both(MORE, HAS_CLUBS),
      prompt: 'What flex is printed on your shafts?',
      help: 'Flex labels aren\'t standardised between brands.',
      options: [
        { v: 'L', label: 'Ladies (L)' },
        { v: 'A', label: 'Senior (A)' },
        { v: 'R', label: 'Regular (R)' },
        { v: 'S', label: 'Stiff (S)' },
        { v: 'X', label: 'Extra stiff (X)' },
        NS
      ],
      unknownItem: 'What\'s in your clubs: shaft material, labelled flex and measured frequency on our DigiFlex 2.0.' },

    { id: 'ls', section: 'detail', focus: ['drv'], type: 'single', advanced: true, showIf: both(MORE, FOCUS('drv')),
      prompt: 'Have you had your driver launch and spin measured?',
      help: 'Only if you have real numbers from a launch monitor.',
      options: [{ v: 'yes', label: 'Yes, I have numbers' }, { v: 'no', label: 'No' }] },

    { id: 'lswhere', section: 'detail', focus: ['drv'], type: 'single', advanced: true, showIf: function (a) { return MORE(a) && a.foc === 'drv' && a.ls === 'yes'; },
      prompt: 'Where were they measured?',
      options: [
        { v: 'fitting', label: 'At a fitting or golf shop' },
        { v: 'personal', label: 'On my own launch monitor' },
        { v: 'sim', label: 'On a simulator' },
        { v: 'other', label: 'Somewhere else' }
      ] },

    { id: 'lsla', section: 'detail', focus: ['drv'], type: 'number', advanced: true, optional: true,
      showIf: function (a) { return MORE(a) && a.foc === 'drv' && a.ls === 'yes'; },
      prompt: 'What was your driver launch angle?',
      help: 'Optional. In degrees, as the launch monitor showed it.',
      unit: 'degrees', min: 0, max: 30, step: 0.1, label: 'Driver launch angle' },

    { id: 'lssp', section: 'detail', focus: ['drv'], type: 'number', advanced: true, optional: true,
      showIf: function (a) { return MORE(a) && a.foc === 'drv' && a.ls === 'yes'; },
      prompt: 'What was your driver spin rate?',
      help: 'Optional. In revolutions per minute, as the launch monitor showed it.',
      unit: 'rpm', min: 500, max: 8000, step: 10, label: 'Driver spin rate' },

    { id: 'dlen', section: 'detail', focus: ['drv'], type: 'number', advanced: true, optional: true, showIf: both(MORE, FOCUS('drv')),
      prompt: 'Do you know the length of your driver?',
      help: 'Optional. In inches, if it was measured or is listed for your model.',
      unit: 'inches', min: 40, max: 48, step: 0.25, label: 'Current driver length' },

    { id: 'height', section: 'detail', focus: ['core'], type: 'measure', advanced: true, optional: true, showIf: MORE,
      prompt: 'How tall are you?',
      help: 'Optional. A starting point only, never a final specification.',
      instructions: 'Stand straight in flat shoes.',
      units: [{ v: 'ftin', label: 'Feet and inches', min: 48, max: 90 }, { v: 'cm', label: 'Centimetres', min: 120, max: 230 }],
      label: 'Height' },

    { id: 'wtf', section: 'detail', focus: ['core'], type: 'measure', advanced: true, optional: true, showIf: MORE,
      prompt: 'What is your wrist-to-floor measurement?',
      help: 'Optional. A starting point only, never a final specification.',
      instructions: 'Stand straight in flat shoes, arms relaxed at your sides. Measure from the crease of your wrist to the floor.',
      units: [{ v: 'in', label: 'Inches', min: 24, max: 44 }, { v: 'cm', label: 'Centimetres', min: 60, max: 112 }],
      label: 'Wrist to floor' },

    { id: 'glove', section: 'detail', focus: ['core'], type: 'single', advanced: true, optional: true, showIf: MORE,
      prompt: 'What size golf glove do you wear?',
      options: [
        { v: 'S', label: 'Small' }, { v: 'M', label: 'Medium' }, { v: 'ML', label: 'Medium/large' },
        { v: 'L', label: 'Large' }, { v: 'XL', label: 'Extra large' }, NS
      ],
      unknownItem: 'Your hand size, measured in the shop.' },

    { id: 'handlen', section: 'detail', focus: ['core'], type: 'measure', advanced: true, optional: true, showIf: MORE,
      prompt: 'How long is your hand?',
      help: 'Optional. A starting point only, never a final specification.',
      instructions: function (a) {
        return 'Use your ' + (a.hand === 'l' ? 'right' : 'left') + ' hand, the one at the top of the grip. Measure from the crease of your wrist to the tip of your longest finger.';
      },
      units: [{ v: 'in', label: 'Inches', min: 5, max: 10 }, { v: 'cm', label: 'Centimetres', min: 12.5, max: 25.5 }],
      label: 'Hand length' },

    { id: 'finger', section: 'detail', focus: ['core'], type: 'measure', advanced: true, optional: true, showIf: MORE,
      prompt: 'How long is your longest finger?',
      help: 'Optional. A starting point only, never a final specification.',
      instructions: 'Same hand. Measure from the crease where the finger meets your palm to its tip.',
      units: [{ v: 'in', label: 'Inches', min: 2, max: 5 }, { v: 'cm', label: 'Centimetres', min: 5, max: 12.7 }],
      label: 'Longest finger' },

    { id: 'gripfeel', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: both(MORE, HAS_CLUBS),
      prompt: 'How do your current grips feel in your hands?',
      options: [
        { v: 'thin', label: 'They feel thin' },
        { v: 'right', label: 'About right' },
        { v: 'thick', label: 'They feel thick' },
        NS
      ],
      unknownItem: 'Your grip size, by trying test grips.' },

    { id: 'wtpref', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: MORE,
      prompt: 'How would you like your clubs to feel?',
      options: [
        { v: 'lighter', label: 'Lighter' },
        { v: 'same', label: 'As they are now' },
        { v: 'heavier', label: 'Heavier' },
        NS
      ],
      unknownItem: 'The weight and balance that suit you, by hit-testing and on our swingweight scale.' },

    { id: 'timing', section: 'detail', focus: ['core'], type: 'single', technical: true, advanced: true, showIf: both(MORE, HAS_CLUBS),
      prompt: 'Does your timing ever feel off with your current clubs?',
      options: [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, NS],
      unknownItem: 'The weight and balance that suit you, by hit-testing and on our swingweight scale.' }
  ];

  /* ---------------- Sources (METHODOLOGY.md section 14; [repost] = read only as a 2015 repost) ---------------- */
  var sources = {
    'wishon-2012': 'Wishon, selecting the shaft (2012): https://wishongolf.com/2012/03/14/golf-shaft-fitting-selecting-the-shaft-so-you-dont-get-the-shaft',
    'wishon-2013': 'Wishon, short powerful backswing (2013): https://wishongolf.com/2013/07/31/short-powerful-backswing-so-whats-the-best-shaft-for-me',
    'wishon-tipsoft': 'Wishon, tip-soft shaft (2013): https://wishongolf.com/2013/07/17/tip-soft-shaft-what-does-it-mean-for-your-swing',
    'wishon-transition': 'Wishon, how transition affects shaft selection: https://wishongolf.com/golf-shaft-fitting-how-does-transition-affect-shaft-selection',
    'wishon-2937': 'Wishon: https://wishongolf.com/?p=2937',
    'wishon-2977': 'Wishon: https://wishongolf.com/?p=2977',
    'wishon-3665': 'Wishon, grip sizing: https://wishongolf.com/?p=3665',
    'wishon-3776': 'Wishon, swingweight: https://wishongolf.com/?p=3776',
    'wishon-flex-repost': 'Wishon, shaft flex article [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-swingweight-repost': 'Wishon, swingweight article [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-head-repost': 'Wishon, choosing a clubhead [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-length-repost': 'Wishon, length article [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-lofts-repost': 'Wishon, lofts article [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-face-repost': 'Wishon, face angle article [repost, bobsailergolf.blogspot.com, 2015]',
    'wishon-setmakeup-repost': 'Wishon, set make-up article [repost, bobsailergolf.blogspot.com, 2015]',
    'gw-shaft': 'GolfWorks, finding the right golf shaft: https://www.golfworks.com/finding-the-right-golf-shaft',
    'gw-freqcharts': 'GolfWorks, frequency flex range charts: https://www.golfworks.com/frequency-flex-range-charts',
    'gw-ironfreq': 'GolfWorks, iron frequency chart: https://www.golfworks.com/iron-frequency-chart',
    'gw-glossary': 'GolfWorks glossary: https://www.golfworks.com/glossary',
    'gw-faq': 'GolfWorks technical FAQ: https://www.golfworks.com/faq-frequent-technical-questions',
    'gw-mpf': 'GolfWorks, what is MPF: https://www.golfworks.com/what-is-mpf',
    'gw-mpf-measured': 'GolfWorks, how the Playability Factor is measured: https://www.golfworks.com/how-playability-factor-is-measured',
    'gw-wedges': 'GolfWorks, fitting a golfer for wedges (effective bounce): https://www.golfworks.com/how-to-properly-fit-a-golfer-for-wedges',
    'gw-lieboard': 'GolfWorks lie angle board: https://www.golfworks.com/the-golfworks-lie-angle-board/p/s1632',
    'gw-triangle': 'GolfWorks Maltby triangle gauge: https://www.golfworks.com/maltby-triangle-gauge-set/p/ma3012',
    'gw-ironloft': 'GolfWorks, how iron head loft affects your game: https://www.golfworks.com/how-iron-head-loft-affects-your-game',
    'gw-launch': 'GolfWorks, launch monitor: https://www.golfworks.com/launch-monitor',
    'gw-face': 'GolfWorks, driver face angle and loft: https://www.golfworks.com/understanding-and-fitting-driver-face-angle-and-loft',
    'ts-2018': 'True Spec, golfers in the wrong shafts (2018): https://truespecgolf.com/blog/2018/10/15/golfers-wrong-golf-shafts',
    'ts-2023': 'True Spec, is it all just clubhead speed (2023): https://truespecgolf.com/blog/2023/04/05/proper-golf-club-fitting-is-it-all-just-clubhead-speed',
    'ts-dynloft': 'True Spec, what is dynamic loft: https://truespecgolf.com/blog/2021/09/06/what-is-dynamic-loft',
    'ts-aoa': 'True Spec, what is angle of attack: https://truespecgolf.com/blog/2021/05/18/what-is-angle-of-attack',
    'mizuno-release': 'Mizuno Shaft Optimizer 3D, release factor (manufacturer-specific): https://mizunogolf.com/us/blog/new-mizuno-shaft-optimizer-3d-at-swing-dna-centres',
    'ping-ccc': 'PING color code chart (manufacturer-specific): https://ping.com/en-us/fitting/color-code-chart',
    'ping-gapping': 'PING Gapping app (manufacturer-specific)',
    'titleist-surefit': 'Titleist SureFit: https://www.titleist.com/fitting/golf-club-fitting/surefit',
    'titleist-fitting': 'Titleist outdoor fitting: https://www.titleist.com/fitting/golf-club-fitting',
    'vokey-bounce': 'Vokey, wedge bounce explained: https://www.vokey.com/explained/wedge-bounce',
    'vokey-grind': 'Vokey blog, find the grind that fits your game',
    'vokey-lbg': 'Vokey blog, wedge loft, bounce and grind',
    'ftg-repair': 'Fine Tune Golf, repair.html ("When should I have my loft and lie checked?")',
    'ftg-regrip': 'Fine Tune Golf, expert-notes.html#regrip',
    'all': 'All authorities (METHODOLOGY.md)'
  };

  /* ---------------- Rules ----------------
     when(c) and priority(c) receive the engine context c: c.a (answers), c.focus, c.hand, c.speed,
     c.is(q, values...), c.known(q) (answered and not "not sure"), c.ns(q), c.offCentre, c.label(q).
     priority returns 'primary' | 'additional' | 'further'. */
  var GOAL_PRF = ['dist', 'higher', 'lower', 'cons', 'newset'];
  var rules = [
    {
      id: 'SHF-PRF-01', category: 'Shaft', status: 'approved',
      focus: ['drv', 'fwh', 'irn', 'wdg', 'bag'],
      inputs: ['spd', 'spdx', 'tempo', 'trans', 'rel', 'goal'],
      exclusions: 'Speed unknown (see SHF-PRF-02).',
      when: function (c) { return c.speed.known && (c.answered('tempo') || c.answered('trans')); },
      priority: function (c) {
        if (!c.known('tempo') && !c.known('trans')) { return 'further'; }
        return (c.is('goal', GOAL_PRF) && ['drv', 'irn', 'fwh', 'bag'].indexOf(c.focus) !== -1) ? 'primary' : 'additional';
      },
      customer: {
        what: function (c) {
          return 'How firm the shaft is and where it bends, matched to your speed and how you move the club. Your answers: speed ' +
            c.speed.text.toLowerCase() + ' (' + c.speed.sourceLabel + '), tempo ' + c.label('tempo').toLowerCase() +
            ', transition ' + c.label('trans').toLowerCase() + '.';
        },
        why: 'Two golfers with the same speed can load a shaft very differently. The right profile helps the club arrive square and launch the way you want.',
        technical: 'Flex letters aren\'t standardised between brands, so we compare shafts by measurement and by how they perform for you, not by the letter.',
        verify: 'We measure the frequency of your current shafts on our Mitchell DigiFlex 2.0, then watch your ball flight with test shafts on our outdoor green. Frequency is one measurement under set conditions, not the full bend profile.'
      },
      fitter: {
        rationale: 'Stiffness and bend profile should suit speed, transition and release together; speed alone is not enough. Flex letters differ by maker. No speed-to-flex mapping is used.',
        evidence: 'Rule of thumb + physical principle',
        sources: ['wishon-2012', 'wishon-flex-repost', 'gw-shaft', 'gw-freqcharts', 'ts-2018', 'ts-2023'],
        compare: ['Frequency of the current shafts against test shafts (DigiFlex 2.0)', 'Bend profiles of test shafts (tip, mid and butt stiffness) as comparisons', 'Shaft weight classes alongside stiffness'],
        limits: 'Frequency is one measurement under defined conditions, not the full bend profile. If tempo and transition are both "not sure", this is held for further evaluation.'
      },
      services: ['fitting', 'freq']
    },
    {
      id: 'SHF-PRF-02', category: 'Shaft', status: 'approved',
      focus: 'all', inputs: ['spd', 'spdx'],
      when: function (c) { return !c.speed.known; },
      priority: function () { return 'further'; },
      customer: {
        what: 'Your swing speed and how you load the shaft, measured in person.',
        why: 'It\'s one of the starting points for shaft choice, but only one.',
        technical: 'We don\'t estimate speed from distance. It stays unknown until it\'s checked.',
        verify: 'Measured with our Rapsodo MLM2 Pro launch monitor during a range fitting. It\'s one session of swings, and the numbers vary from shot to shot.'
      },
      fitter: {
        rationale: 'Speed is a starting input and is never guessed. Any carry distance given is self-reported context only and is not converted into speed.',
        evidence: 'Rule of thumb',
        sources: ['all'],
        compare: ['Driver club speed on the Rapsodo MLM2 Pro across a full session', 'Speed and strike with the golfer\'s own driver against test builds'],
        limits: 'One session of swings; numbers vary shot to shot.'
      },
      services: ['fitting']
    },
    {
      id: 'SHF-WT-01', category: 'Shaft', status: 'approved',
      focus: ['drv', 'irn', 'fwh', 'bag'],
      inputs: ['trans', 'tempo', 'wtpref', 'consist', 'impact', 'goal'],
      when: function (c) {
        return c.is('trans', 'forceful') ||
          (c.is('tempo', 'quick') && (c.is('consist', 'sometimes', 'rarely') || c.offCentre)) ||
          c.is('wtpref', 'lighter', 'heavier');
      },
      priority: function (c) { return c.is('goal', 'cons', 'acc') ? 'primary' : 'additional'; },
      customer: {
        what: 'The overall weight of the club and the shaft, judged against your transition and timing.',
        why: 'Weight affects rhythm and how consistently you find the centre of the face.',
        technical: 'Shaft weight, total weight and swingweight are related but different. A heavier or lighter shaft is not the same as a stiffer or softer one.',
        verify: 'You hit test shafts of different weights on our outdoor green, and we weigh your current clubs. Feel is personal, so you and the fitter decide this together.'
      },
      fitter: {
        rationale: 'A forceful transition loads the shaft harder; fitters link a too-light club in that case with more mishits. Total weight and shaft weight are separate from stiffness. Smooth tempo with a forceful transition is not a conflict.',
        evidence: 'Physical principle (loading) + rule of thumb (the weight response)',
        sources: ['wishon-transition', 'wishon-swingweight-repost', 'gw-shaft'],
        compare: ['Shaft weight classes, hit-tested', 'Total weight of the current clubs against test clubs', 'Swingweight, kept in view whenever weight changes'],
        limits: 'Feel is personal; decided by the golfer and fitter together.'
      },
      services: ['fitting']
    },
    {
      id: 'SHF-REL-01', category: 'Shaft', status: 'approved',
      focus: ['drv', 'irn'], inputs: ['rel', 'spd', 'spdx'],
      when: function (c) { return c.is('rel', 'late'); },
      priority: function (c) { return c.speed.known ? 'additional' : 'further'; },
      customer: {
        what: 'How firm the tip section of the shaft is.',
        why: 'With a late release, the shaft is still flexing at impact, so its tip behaviour has more effect on launch.',
        technical: 'Bend profile describes stiffness along the shaft. Frequency alone doesn\'t capture it.',
        verify: 'We compare test shafts using launch and spin data from our Rapsodo MLM2 Pro during a range fitting. We don\'t measure full bend profiles.'
      },
      fitter: {
        rationale: 'Bend profile changes launch and spin mostly for faster, late-release players. No speed cut-off is used: none of the sources read gives one.',
        evidence: 'Physical principle + rule of thumb; Mizuno release factor is manufacturer-specific',
        sources: ['wishon-tipsoft', 'wishon-2012', 'mizuno-release'],
        speedRefs: [{ text: 'Shaft profile matters more as speed rises with a late release (Wishon 2012 and 2013). No number is given.', bands: [] }],
        compare: ['Tip-firm against tip-soft test shafts, with Rapsodo launch and spin'],
        limits: 'Full bend profiles are not measured in the shop. If release was given but speed is unknown, this is held for further evaluation.'
      },
      services: ['fitting']
    },
    {
      id: 'SHF-REL-02', category: 'Shaft', status: 'approved',
      focus: ['drv', 'irn'], inputs: ['rel'],
      when: function (c) { return c.is('rel', 'early'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'Shaft weight first, then how it feels.',
        why: 'With an early release, the club\'s weight and feel usually matter more than fine differences in shaft design.',
        technical: 'Release is when your wrists unhinge on the way down. For early-release players, fitters find shaft weight tends to matter more than the finer points of stiffness design.',
        verify: 'You hit-test shafts of different weights on our outdoor green.'
      },
      fitter: {
        rationale: 'For early-release players, shaft weight tends to matter more than stiffness design.',
        evidence: 'Rule of thumb',
        sources: ['wishon-2012', 'wishon-2013'],
        compare: ['Shaft weight classes first, then feel'],
        limits: 'Hit-testing is subjective.'
      },
      services: ['fitting']
    },
    {
      id: 'SHF-FLX-01', category: 'Shaft', status: 'approved',
      focus: ['own', 'irn', 'drv'], inputs: ['flex', 'fitted', 'flight', 'consist'],
      exclusions: 'Flex "not sure".',
      when: function (c) { return c.known('flex') && c.is('fitted', 'no') && c.is('flight', 'low', 'high', 'varies'); },
      priority: function () { return 'additional'; },
      customer: {
        what: function (c) { return 'Whether your current shafts, labelled ' + c.lower('flex') + ', actually suit you.'; },
        why: 'One brand\'s "regular" can be another\'s "stiff", so the label alone doesn\'t tell us much.',
        technical: 'Flex labels aren\'t standardised between brands. A frequency reading gives us a comparable number for your shafts, which we then check against your ball flight.',
        verify: 'We measure your shafts\' frequency on our Mitchell DigiFlex 2.0 and watch your ball flight. Frequency is one measurement under set conditions, not the full bend profile.'
      },
      fitter: {
        rationale: 'A mis-fit shaft can affect height and dispersion. Labels vary by brand.',
        evidence: 'Rule of thumb',
        sources: ['ts-2018', 'gw-freqcharts'],
        compare: ['Measured frequency of the current shafts against their label', 'Flight height and dispersion with current against test shafts'],
        limits: 'See SHF-PRF-01: frequency is one measurement, not the full bend profile.'
      },
      services: ['freq', 'fitting']
    },
    {
      id: 'SHF-FRQ-01', category: 'Shaft', status: 'approved',
      focus: ['own', 'bag', 'irn'], inputs: ['feeldiff', 'gaps'],
      when: function (c) { return c.is('feeldiff', 'yes') || c.is('gaps', 'uneven', 'same'); },
      priority: function (c) { return (c.focus === 'own' || c.focus === 'bag') ? 'primary' : 'additional'; },
      customer: {
        what: 'Whether your shafts progress evenly from club to club.',
        why: 'A set that\'s out of step can feel and fly inconsistently.',
        technical: 'Frequency matching aims for an even step in stiffness through the set. Each reading is one measurement per club under set conditions.',
        verify: 'We measure the frequency of each club on our Mitchell DigiFlex 2.0 (Shaft frequency analysis). It\'s one measurement per club.'
      },
      fitter: {
        rationale: 'Frequency matching aims for a consistent feel through the set.',
        evidence: 'Physical principle (definition) + rule of thumb (benefit)',
        sources: ['gw-glossary', 'gw-ironfreq'],
        compare: ['Frequency of each club in the set, plotted club to club'],
        limits: 'One measurement per club.'
      },
      services: ['freq']
    },
    {
      id: 'HED-FRG-01', category: 'Head and length', status: 'approved',
      focus: ['irn', 'drv', 'fwh', 'bag'], inputs: ['impact', 'consist', 'goal'],
      exclusions: 'Experience level alone. Handicap never triggers this rule by itself.',
      when: function (c) { return c.is('impact', 'heel', 'toe', 'all') || c.is('consist', 'rarely') || c.is('goal', 'forg'); },
      priority: function (c) { return c.is('goal', 'forg', 'cons') ? 'primary' : 'additional'; },
      customer: {
        what: 'How forgiving a head design suits your strike pattern, and which look gives you confidence.',
        why: 'More forgiving heads lose less distance and direction when contact is off-centre.',
        technical: 'Forgiveness comes from where the mass sits (CG) and how much the head resists twisting (MOI). It rates the head, not the whole club.',
        verify: 'We watch your strike pattern and ball flight on our outdoor green, using impact marks on the face. We don\'t publish or use a playability score.'
      },
      fitter: {
        rationale: 'Lower and deeper CG and higher MOI make a head more forgiving on off-centre hits. This is the principle behind Maltby\'s Playability Factor, used as a principle only, for the head only.',
        evidence: 'Physical principle; MPF itself is manufacturer-specific',
        sources: ['gw-mpf', 'gw-mpf-measured', 'wishon-head-repost', 'titleist-surefit'],
        compare: ['Head forgiveness levels (CG depth, MOI) across test heads', 'Impact-mark pattern with the current against test heads'],
        limits: 'No MPF score is published or used. Head playability only, never the whole club.'
      },
      services: ['fitting']
    },
    {
      id: 'LEN-DRV-01', category: 'Head and length', status: 'approved', strictFocus: true,
      focus: ['drv'], inputs: ['impact', 'consist', 'goal', 'dlen'],
      when: function (c) { return c.focus === 'drv' && (c.offCentre || c.is('consist', 'sometimes', 'rarely')); },
      priority: function (c) { return c.is('goal', 'dist', 'acc', 'cons') ? 'primary' : 'additional'; },
      customer: {
        what: 'Whether a different playing length would help you hit the centre more often.',
        why: 'A well-struck shot from a slightly shorter club often goes further than a mishit from a longer one, but it depends on your swing.',
        technical: 'Off-centre strikes cost ball speed. The authorities we follow disagree on ideal driver length, so we test lengths rather than recommend one.',
        verify: 'We test different lengths during a range fitting, using face impact marks and data from our Rapsodo MLM2 Pro.'
      },
      fitter: {
        rationale: 'Off-centre strikes cost distance and playing length affects how often the centre is found. The authorities disagree on ideal driver length (Wishon favours shorter; GolfWorks treats length as potential distance), so this is evaluated, never recommended.',
        evidence: 'Physical principle + rule of thumb',
        sources: ['wishon-2937', 'wishon-length-repost', 'gw-faq'],
        compare: ['Current playing length against test lengths', 'Impact-mark spread and Rapsodo ball speed at each length'],
        limits: 'A range-session sample only.'
      },
      services: ['fitting']
    },
    {
      id: 'LEN-STA-01', category: 'Head and length', status: 'approved',
      focus: ['irn', 'bag'], inputs: ['height', 'wtf'],
      when: function (c) { return c.known('height') && c.known('wtf'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'Your measurements as a starting point for iron length and lie.',
        why: 'They\'re a starting point. Your swing has the final say.',
        technical: 'Height and wrist-to-floor give a static starting point. A dynamic check of how the club meets the ground refines it.',
        verify: 'We re-measure you in the shop, then check dynamically with a lie board, sole tape and an ink line on the ball.'
      },
      fitter: {
        rationale: 'A static starting point for iron length and lie, which dynamic fitting then refines. Never produces a length.',
        evidence: 'Rule of thumb / manufacturer-specific',
        sources: ['ping-ccc', 'wishon-length-repost', 'gw-faq'],
        compare: ['Static measurements re-taken in the shop', 'Dynamic lie: lie board, sole tape and ink line'],
        limits: 'Static inputs only; never produces a length.'
      },
      services: ['fitting']
    },
    {
      id: 'HED-SOLE-01', category: 'Head and length', status: 'approved',
      focus: ['irn'], inputs: ['contact'],
      when: function (c) { return c.is('contact', 'heavy', 'varies'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'The sole design of your irons.',
        why: 'A sole that suits how you meet the ground can make slightly heavy shots less costly.',
        technical: 'Sole width and camber change how the club moves through turf.',
        verify: 'We watch your turf contact on our outdoor green.'
      },
      fitter: {
        rationale: 'Sole width and camber affect how the club moves through turf.',
        evidence: 'Physical principle + rule of thumb',
        sources: ['wishon-head-repost', 'gw-wedges'],
        compare: ['Sole width and camber across test heads', 'Turf interaction on the outdoor green'],
        limits: 'Observed contact only.'
      },
      services: ['fitting']
    },
    {
      id: 'LIE-IRN-01', category: 'Loft, lie and gapping', status: 'approved',
      focus: ['irn', 'bag', 'own'], inputs: ['start', 'curve', 'contact', 'hand'],
      exclusions: 'Start direction "varies" (see UNC-DIR-01).',
      when: function (c) { return c.is('start', 'left', 'right') && !c.is('contact', 'varies'); },
      priority: function () { return 'primary'; },
      customer: {
        what: 'Your irons\' lie angles.',
        why: 'If the sole isn\'t flat at impact, the face points off line, which is the effect shown in our lie gauge on the homepage.',
        technical: function (c) {
          return 'Static lie and lie at impact differ because the shaft bends. We measure each club, then check against your shots. ' +
            (c.hand === 'l'
              ? 'For a left-handed golfer it\'s mirrored: a lie that\'s too upright for you tends to point the face right of target, and one that\'s too flat tends to point it left.'
              : 'For a right-handed golfer, a lie that\'s too upright for you tends to point the face left of target, and one that\'s too flat tends to point it right.') +
            ' Path and face angle also change start direction, so this is something we check, not a diagnosis.';
        },
        verify: 'We measure every club on our Mitchell Golf Steelclub, then check against your shots with a lie board, sole tape and an ink line on the ball (Loft & lie adjustment). Static and dynamic lie differ, which is why we use both.'
      },
      fitter: {
        rationale: 'A lie that doesn\'t fit tilts the face and starts the ball off line, more so with loft. Path and face angle also change start direction, so this is evaluated, never diagnosed. Direction wording is mirrored for left-handers.',
        evidence: 'Physical principle',
        sources: ['gw-faq', 'gw-lieboard', 'wishon-2977', 'ping-ccc'],
        compare: ['Static lie of every club (Steelclub)', 'Dynamic lie: lie board, sole tape and ink line', 'Start-direction pattern against the lie readings'],
        limits: 'Static and dynamic lie differ; Steelclub measurement is combined with lie board, sole tape and ink line.'
      },
      services: ['loftlie']
    },
    {
      id: 'LIE-AGE-01', category: 'Loft, lie and gapping', status: 'approved',
      focus: ['own', 'irn', 'bag'], inputs: ['fitted', 'age', 'used', 'lastll'],
      when: function (c) { return c.is('fitted', 'no') || c.is('age', '3to7', 'o7') || c.is('used', 'yes'); },
      priority: function (c) { return c.focus === 'own' ? 'primary' : 'additional'; },
      customer: {
        what: 'Whether your lofts and lies still match their intended specs.',
        why: 'Small changes add up to uneven gaps and shots that start off line.',
        technical: 'Lofts and lies can drift with use, and can differ from the listed spec even when new.',
        verify: 'We measure each club on our Mitchell Golf Steelclub (Loft & lie adjustment, or Full iron set calibration for a set).'
      },
      fitter: {
        rationale: 'Lofts and lies can drift and vary from spec.',
        evidence: 'Rule of thumb',
        sources: ['gw-faq', 'ftg-repair'],
        compare: ['Measured loft and lie of every club against the listed spec'],
        limits: 'Static measurement.'
      },
      services: ['loftlie', 'calib']
    },
    {
      id: 'GAP-SET-01', category: 'Loft, lie and gapping', status: 'approved',
      focus: ['irn', 'bag'], inputs: ['gaps', 'setmake', 'spd', 'spdx'],
      when: function (c) { return c.is('gaps', 'uneven', 'same'); },
      priority: function () { return 'primary'; },
      customer: {
        what: 'The loft gaps through your set.',
        why: 'Even gaps mean a club for every distance.',
        technical: 'Even loft steps give even distance gaps. Modern strong lofts can leave a large gap below the pitching wedge.',
        verify: 'We measure every loft on our Mitchell Golf Steelclub and watch your carries on our outdoor green (Full iron set calibration).'
      },
      fitter: {
        rationale: 'Even loft steps give even distance gaps. Modern strong lofts can leave a large gap below the pitching wedge.',
        evidence: 'Physical principle + rule of thumb',
        sources: ['gw-ironloft', 'ping-gapping', 'wishon-lofts-repost'],
        speedRefs: [
          { text: 'Wishon: loft gaps widen as speed falls, from about 4 degrees for faster players to about 6 degrees for slower ones [repost].', bands: [] },
          { text: 'GolfWorks: 3 to 4 degrees and about half an inch between irons.', bands: [] },
          { text: 'PING: 10 to 15 yards between clubs.', bands: [] },
          { text: 'These are points to compare with the measured gaps, never targets shown to the golfer.', bands: [] }
        ],
        compare: ['Measured loft of every club (Steelclub)', 'Carry gaps observed on the outdoor green'],
        limits: 'Carry observation on the green is by eye unless measured on the Rapsodo at a range fitting.'
      },
      services: ['calib']
    },
    {
      id: 'DRV-LFT-01', category: 'Loft, lie and gapping', status: 'approved', strictFocus: true,
      focus: ['drv'], inputs: ['flight', 'spd', 'spdx', 'goal', 'lsla', 'lssp', 'lswhere'],
      when: function (c) { return c.focus === 'drv' && (c.is('flight', 'low', 'high') || c.is('goal', 'higher', 'lower')); },
      priority: function (c) { return (!c.speed.known && c.is('flight', 'varies')) ? 'further' : 'primary'; },
      customer: {
        what: 'Your driver\'s loft for the flight you want.',
        why: 'Loft is the biggest single control on how high the ball launches.',
        technical: 'Ideal loft depends on speed and how you strike the ball (angle of attack). During a range fitting we measure launch and spin with our Rapsodo MLM2 Pro and watch real ball flight.',
        verify: 'We measure launch and spin with our Rapsodo MLM2 Pro during a range fitting, and watch your ball flight. A launch monitor needs many shots before the averages mean anything.'
      },
      fitter: {
        rationale: 'Driver loft should suit speed and angle of attack.',
        evidence: 'Physical principle + rule of thumb',
        sources: ['wishon-lofts-repost', 'ts-dynloft', 'ts-aoa', 'gw-launch', 'wishon-2937'],
        speedRefs: [
          { text: 'GolfWorks: above roughly 85 to 90 mph driver speed, higher launch with lower spin tends to help; below that, more spin helps carry (https://www.golfworks.com/launch-monitor).', bands: ['b3'] },
          { text: 'Wishon\'s published example: about 12 to 13 degrees or more of loft at 80 to 85 mph (https://wishongolf.com/?p=2937).', bands: ['b2'] },
          { text: 'Wishon\'s published example: about 14 to 15 degrees below 80 mph (https://wishongolf.com/?p=2937). He notes his guidelines change as his research develops.', bands: ['b1', 'b2'] },
          { text: 'No source read gives guidance specific to 115 mph and above; check on the Rapsodo.', bands: ['b6', 'b7'] },
          { text: 'Both are compared with Rapsodo data at the range fitting. Neither is shown to the golfer as their loft.', bands: [] }
        ],
        compare: ['Current driver loft and any adjustable setting against test lofts', 'Launch angle and spin averages across a Rapsodo session'],
        limits: 'A launch monitor needs many shots before the averages mean anything.'
      },
      services: ['fitting']
    },
    {
      id: 'DRV-FACE-01', category: 'Loft, lie and gapping', status: 'approved',
      focus: ['drv', 'fwh'], inputs: ['curve', 'start', 'consist'],
      when: function (c) { return c.is('curve', 'left', 'right') && !c.is('consist', 'rarely'); },
      priority: function () { return 'additional'; },
      customer: {
        what: function (c) { return c.focus === 'fwh' ? 'The face angle of your woods.' : 'The face angle of your driver.'; },
        why: 'How the face sits can reduce a consistent curve, though it won\'t remove it.',
        technical: 'Face angle strongly affects start direction and curve with woods. It changes how the face sits, not how you swing.',
        verify: 'We measure face angle with our face-angle gauge, then watch start direction and curve during a range fitting with our Rapsodo MLM2 Pro.'
      },
      fitter: {
        rationale: 'Face angle strongly affects start direction and curve for woods (Wishon cites TrackMan).',
        evidence: 'Physical principle',
        sources: ['wishon-face-repost', 'gw-face'],
        compare: ['Measured face angle of the current club (face-angle gauge) against test heads', 'Start direction and curve on the Rapsodo'],
        limits: 'Reduces a consistent curve; does not remove it.'
      },
      services: ['fitting']
    },
    {
      id: 'FWH-SET-01', category: 'Woods and hybrids', status: 'approved',
      focus: ['fwh', 'bag'], inputs: ['airborne', 'longiron'],
      when: function (c) { return c.is('airborne', 'struggle'); },
      priority: function () { return 'primary'; },
      customer: {
        what: 'Your longest clubs, and whether hybrids or higher-lofted woods would fill those distances more easily.',
        why: 'A club you can launch is worth more than one you can\'t.',
        technical: 'We look for the lowest lofts you launch consistently, then fill the distances above them with clubs that are easier to get airborne.',
        verify: 'You hit shots with test clubs on our outdoor green.'
      },
      fitter: {
        rationale: 'Find the lowest lofts the golfer launches consistently, and replace hard-to-hit long irons with hybrids or higher-lofted woods.',
        evidence: 'Rule of thumb',
        sources: ['wishon-setmakeup-repost', 'gw-ironloft'],
        compare: ['Launch consistency of the long irons against test hybrids and higher-lofted woods'],
        limits: 'Observed on the green.'
      },
      services: ['fitting']
    },
    {
      id: 'FWH-TURF-01', category: 'Woods and hybrids', status: 'approved',
      focus: ['fwh'], inputs: ['teeturf'],
      when: function (c) { return c.is('teeturf', 'tee', 'turf'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'How your fairway woods or hybrids work off the ground.',
        why: 'A club that suits you off the tee doesn\'t always suit you off the turf, and the reverse.',
        technical: 'Sole design, centre of gravity and loft all affect how a wood or hybrid plays from the turf.',
        verify: 'You hit turf shots on our outdoor green.'
      },
      fitter: {
        rationale: 'Sole design, CG and loft affect play from the turf.',
        evidence: 'Physical principle + rule of thumb',
        sources: ['titleist-fitting', 'wishon-head-repost'],
        compare: ['Sole designs and CG of test woods and hybrids, off the turf and off a tee'],
        limits: 'Observed on the green.'
      },
      services: ['fitting']
    },
    {
      id: 'WDG-BNC-01', category: 'Wedges', status: 'approved',
      focus: ['wdg'], inputs: ['divot', 'turf', 'sand', 'shots'],
      when: function (c) { return ['divot', 'turf', 'sand', 'shots'].filter(function (q) { return c.known(q); }).length >= 2; },
      priority: function (c) {
        return ((c.is('divot', 'deep') && c.is('turf', 'firm')) || (c.is('divot', 'shallow') && c.is('turf', 'soft'))) ? 'further' : 'primary';
      },
      conflict: function (c) {
        return (c.is('divot', 'deep') && c.is('turf', 'firm')) || (c.is('divot', 'shallow') && c.is('turf', 'soft'));
      },
      customer: {
        what: 'How much bounce and what sole shape suits your divots and your course.',
        why: 'The right sole glides through turf and sand instead of digging or bouncing.',
        technical: 'Effective bounce comes from bounce angle, sole width and sole curve together, not just the number stamped on the club.',
        verify: 'You try wedges on our shop green while we watch turf and sand contact.'
      },
      fitter: {
        rationale: 'Deeper divots and soft conditions favour more effective bounce; shallow divots and firm conditions favour less. There is no standard bounce. Deep divots on firm turf, or shallow divots on soft turf, are held for further evaluation.',
        evidence: 'Rule of thumb (shared by all three sources) + physical principle (effective bounce)',
        sources: ['vokey-bounce', 'vokey-grind', 'wishon-2977', 'gw-faq', 'gw-triangle'],
        compare: ['Effective bounce (bounce angle, sole width, camber) across test wedges', 'Turf and sand contact on the shop green'],
        limits: 'The shop green is not the golfer\'s home course.'
      },
      services: ['fitting']
    },
    {
      id: 'WDG-GAP-01', category: 'Wedges', status: 'approved',
      focus: ['wdg', 'bag'], inputs: ['wlofts', 'wgaps'],
      when: function (c) { return c.maxLoftGap() > 6 || c.is('wgaps', 'yes'); },
      priority: function (c) { return c.focus === 'wdg' ? 'primary' : 'additional'; },
      customer: {
        what: 'The loft gaps between your wedges.',
        why: 'Even steps between wedges make the distances between them more predictable.',
        technical: 'The loft stamped on a wedge isn\'t always the loft it has, so we measure each one before looking at the gaps.',
        verify: 'We measure each wedge\'s loft on our Mitchell Golf Steelclub.'
      },
      fitter: {
        rationale: 'Sources suggest wedge gaps of about 4 to 6 degrees (Vokey) or 3 to 6 degrees (Wishon). Flags a reported gap wider than 6 degrees.',
        evidence: 'Rule of thumb',
        sources: ['vokey-lbg', 'wishon-2977'],
        compare: ['Measured loft of each wedge and the pitching wedge (Steelclub)'],
        limits: 'Stamped lofts may differ from measured lofts.'
      },
      services: ['loftlie']
    },
    {
      id: 'WDG-OPEN-01', category: 'Wedges', status: 'approved',
      focus: ['wdg'], inputs: ['shots'],
      when: function (c) { return c.is('shots', 'open'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'A sole grind that lets you open the face without the leading edge rising.',
        why: 'When you open the face, the sole shape decides whether the leading edge stays down or lifts.',
        technical: 'Heel relief and other grinds take material away so the club sits lower when you open it.',
        verify: 'You try different grinds on our shop green.'
      },
      fitter: {
        rationale: 'Heel relief and sole grind help open-face shots.',
        evidence: 'Rule of thumb / manufacturer-specific',
        sources: ['vokey-grind', 'wishon-2977'],
        compare: ['Grind options, tried open-faced on the shop green'],
        limits: 'Feel and look are personal.'
      },
      services: ['fitting']
    },
    {
      id: 'GRP-SIZE-01', category: 'Grip, weight and maintenance', status: 'approved',
      focus: 'all', inputs: ['gripfeel', 'handlen', 'finger', 'glove'],
      when: function (c) { return c.is('gripfeel', 'thin', 'thick') || c.known('handlen') || c.known('finger'); },
      priority: function (c) { return c.is('gripfeel', 'thin', 'thick') ? 'primary' : 'additional'; },
      customer: {
        what: 'Grip size, by feel in your hands.',
        why: 'A grip that fits lets you hold the club securely without squeezing.',
        technical: 'Grip weight changes the club\'s balance, so we account for it. Hand-size charts are only a starting point.',
        verify: 'You try test grips on full-length clubs in the shop (Regripping).'
      },
      fitter: {
        rationale: 'Size for comfort and a secure hold with the least grip pressure; hand charts are a starting point. No ball-flight claim is made, because the authorities disagree.',
        evidence: 'Rule of thumb',
        sources: ['wishon-3665', 'ping-ccc', 'gw-glossary'],
        compare: ['Test grip sizes on full-length clubs', 'Effect of grip weight on balance'],
        limits: 'Comfort is personal.'
      },
      services: ['regrip']
    },
    {
      id: 'GRP-MNT-01', category: 'Grip, weight and maintenance', status: 'approved',
      focus: 'all', inputs: ['grips'],
      when: function (c) { return c.is('grips', 'worn'); },
      priority: function (c) { return ['own', 'bag', 'ns'].indexOf(c.focus) !== -1 ? 'primary' : 'additional'; },
      customer: {
        what: 'New grips.',
        why: 'Worn grips make you hold tighter, which affects tempo and control.',
        technical: 'New grips don\'t decide the size; that\'s a separate check we can do at the same time.',
        verify: 'We inspect your grips in the shop (Regripping).'
      },
      fitter: {
        rationale: 'Maintenance. A directly reported issue is enough on its own. Sets no grip size.',
        evidence: 'Rule of thumb',
        sources: ['ftg-regrip'],
        compare: ['Grip condition, club by club'],
        limits: 'Sets no grip size.'
      },
      services: ['regrip']
    },
    {
      id: 'SWW-01', category: 'Grip, weight and maintenance', status: 'approved',
      focus: ['drv', 'irn', 'bag'], inputs: ['wtpref', 'timing'],
      when: function (c) { return c.is('wtpref', 'lighter', 'heavier') || c.is('timing', 'yes'); },
      priority: function () { return 'additional'; },
      customer: {
        what: 'How heavy the head feels during your swing.',
        why: 'Head feel affects timing, and what feels right is personal.',
        technical: 'Swingweight is a balance ratio, not the club\'s total weight. Its effect is personal, so it\'s found by hit-testing.',
        verify: 'We measure your clubs on our swingweight scale, then hit-test with lead tape.'
      },
      fitter: {
        rationale: 'Swingweight is a balance ratio. Its effect is personal, so it is found by hit-testing.',
        evidence: 'Physical principle (definition) + rule of thumb (method)',
        sources: ['wishon-3776', 'gw-glossary', 'gw-faq'],
        compare: ['Swingweight of the current clubs (scale)', 'Hit-testing with lead tape'],
        limits: 'Personal preference.'
      },
      services: ['fitting']
    },
    {
      id: 'MNT-DMG-01', category: 'Grip, weight and maintenance', status: 'approved',
      focus: ['own'], inputs: ['damage'],
      when: function (c) { return c.is('damage', 'loose', 'rattle', 'bent'); },
      priority: function () { return 'primary'; },
      customer: {
        what: 'The damage you mentioned, before anything else.',
        why: 'A loose head, a rattle or a damaged shaft can change how the club plays and can get worse with use.',
        technical: 'We find the cause first. Some repairs are quick; others mean replacing a part.',
        verify: 'We inspect the club in the shop (Component repairs; Reshafting).'
      },
      fitter: {
        rationale: 'Maintenance.',
        evidence: 'None needed',
        sources: [],
        compare: ['Inspection of the reported damage'],
        limits: 'Repair cost depends on what is found.'
      },
      services: ['repairs', 'reshaft']
    },
    {
      id: 'UNC-DIR-01', category: 'Uncertainty and conflict', status: 'approved', conflictRule: true,
      focus: 'all', inputs: ['start', 'curve'],
      when: function (c) { return c.is('start', 'varies') && c.is('curve', 'varies'); },
      priority: function () { return 'further'; },
      customer: {
        what: 'Your shots go both ways, so we\'d watch you hit before suggesting any direction-related change.',
        why: 'When shots go both ways, no single equipment change explains the pattern.',
        technical: 'Start direction and curve depend on the face, the path, the strike and the equipment together. We see which one is changing before we change anything.',
        verify: 'We watch your shots on our outdoor green, and with our Rapsodo MLM2 Pro during a range fitting.'
      },
      fitter: {
        rationale: 'Start direction and curvature both reported as varying: no direction-related equipment conclusion is drawn.',
        evidence: 'Conflict handling', sources: [],
        compare: ['Start and curve pattern over a full session'],
        limits: 'Only ever produces further evaluation.'
      },
      services: ['fitting']
    },
    {
      id: 'UNC-STRIKE-01', category: 'Uncertainty and conflict', status: 'approved', conflictRule: true,
      focus: 'all', inputs: ['impact', 'consist'],
      when: function (c) { return c.is('impact', 'all') && c.is('consist', 'rarely'); },
      priority: function () { return 'further'; },
      customer: {
        what: 'Strike consistency comes first. We\'d look at forgiveness and length together in person.',
        why: 'When contact varies a lot, it\'s hard to tell from answers alone which change would matter most.',
        technical: 'Head forgiveness and playing length both affect where you strike the face, so we look at them together rather than one at a time.',
        verify: 'We read the impact marks on the face as you hit shots on our outdoor green.'
      },
      fitter: {
        rationale: 'Face impact "all over" with strike "rarely" as intended: forgiveness and length are assessed together in person.',
        evidence: 'Conflict handling', sources: [],
        compare: ['Impact-mark pattern with current and test heads and lengths'],
        limits: 'Only ever produces further evaluation.'
      },
      services: ['fitting']
    },
    {
      id: 'UNC-GOAL-01', category: 'Uncertainty and conflict', status: 'approved', conflictRule: true,
      focus: 'all', inputs: ['goal', 'flight'],
      when: function (c) { return (c.is('goal', 'higher') && c.is('flight', 'high')) || (c.is('goal', 'lower') && c.is('flight', 'low')); },
      priority: function () { return 'further'; },
      customer: {
        what: 'Your answers point both ways here; a fitting would settle it.',
        why: function (c) {
          return c.is('goal', 'higher')
            ? 'You\'d like to launch the ball higher, and you also told us your flight is already high, so we\'d want to see your flight first.'
            : 'You\'d like to launch the ball lower, and you also told us your flight is already low, so we\'d want to see your flight first.';
        },
        technical: 'Launch height depends on loft, strike and shaft together. We look at it before suggesting anything.',
        verify: 'We watch your ball flight on our outdoor green, and measure launch with our Rapsodo MLM2 Pro during a range fitting.'
      },
      fitter: {
        rationale: 'Goal conflicts with the reported flight height.',
        evidence: 'Conflict handling', sources: [],
        compare: ['Observed and measured launch against the stated goal'],
        limits: 'Only ever produces further evaluation.'
      },
      services: ['fitting']
    },
    {
      id: 'UNC-KNOW-01', category: 'Uncertainty and conflict', status: 'approved', unknownsRule: true,
      focus: 'all', inputs: [],
      when: function (c) { return c.unknownQuestions().length > 0; },
      priority: function () { return 'further'; },
      customer: { what: 'What a fitting would answer.' },
      fitter: {
        rationale: 'Each technical question answered "not sure" becomes an item a fitting would check (one item per question).',
        evidence: 'Uncertainty handling', sources: [], compare: [], limits: 'Only ever produces further evaluation.'
      },
      services: []
    }
  ];

  /* ---------------- Services (verbatim prices) ---------------- */
  var services = {
    fitting: { name: 'Custom club fitting', price: 'By appointment', href: 'contact.html?service=custom-fitting#booking' },
    loftlie: { name: 'Loft & lie adjustment', price: '$6 per club', href: 'contact.html?service=loft-lie#booking' },
    calib: { name: 'Full iron set calibration', price: '$40 up to 8 clubs', note: 'With a written before-and-after spec sheet. Additional irons or wedges $5 each.', href: 'contact.html?service=loft-lie#booking' },
    regrip: { name: 'Regripping', price: '$5 per club + grip', href: 'contact.html?service=regrip#booking' },
    freq: { name: 'Shaft frequency analysis', price: 'Ask', href: 'contact.html?service=frequency-inspection#booking' },
    reshaft: { name: 'Reshaft', price: '$35 per club', href: 'contact.html?service=reshaft#booking' },
    repairs: { name: 'Component repairs', price: 'Quote', href: 'contact.html?service=club-repair#booking' }
  };
  var serviceOrder = ['fitting', 'loftlie', 'calib', 'regrip', 'freq', 'reshaft', 'repairs'];
  var tuneOrder = ['loftlie', 'calib', 'regrip', 'freq', 'reshaft', 'repairs', 'fitting'];

  /* Short names used in the profile strip and the fitter report */
  var shortLabels = {
    hand: 'Handedness', exp: 'Experience', foc: 'Focus', spd: 'Driver speed', spdx: 'Measured driver speed',
    carry: 'Driver carry', tempo: 'Tempo', trans: 'Transition', flight: 'Flight height', start: 'Start direction',
    curve: 'Curvature', impact: 'Face impact', contact: 'Ground contact', consist: 'Strike consistency',
    age: 'Club age', fitted: 'Ever fitted', grips: 'Grip condition', longiron: 'Longest iron hit well',
    airborne: 'Long clubs airborne', teeturf: 'Woods off tee and turf', fwgaps: 'Gap below the woods',
    dctrl: 'Iron distance control', setmake: 'Iron set make-up', gaps: 'Distance gaps', feeldiff: 'Clubs feel different',
    liemiss: 'Sole wear', turf: 'Turf', sand: 'Bunker sand', divot: 'Divot depth', shots: 'Wedge shots',
    wlofts: 'Wedge lofts', wgaps: 'Wedge distances uneven', keep: 'Keep or replace', damage: 'Reported damage',
    lastll: 'Last loft and lie check', used: 'Bought used or recently repaired', goal: 'Goal', budget: 'Budget',
    more: 'More detail', rel: 'Release', i7: '7-iron speed', shaftmat: 'Shaft material', flex: 'Labelled flex',
    ls: 'Launch and spin measured', lswhere: 'Where measured', lsla: 'Launch angle', lssp: 'Spin rate',
    dlen: 'Driver length', height: 'Height', wtf: 'Wrist to floor', glove: 'Glove size', handlen: 'Hand length',
    finger: 'Longest finger', gripfeel: 'Grip feel', wtpref: 'Preferred weight', timing: 'Timing feels off'
  };

  return {
    version: '2026-11-28',
    shortLabels: shortLabels,
    sections: sections,
    questions: questions,
    speedBands: speedBands,
    rules: rules,
    sources: sources,
    services: services,
    serviceOrder: serviceOrder,
    tuneOrder: tuneOrder,
    turnaround: 'Regrips and loft & lie sets are usually ready within 48 hours.',
    turnaroundFor: ['regrip', 'loftlie', 'calib'],
    note: 'These are possible equipment considerations based on your answers, not fitting results. Nothing here is a specification or a guarantee; a fitting checks what\'s actually happening.',
    groupLabels: {
      primary: 'Primary fitting priorities',
      additional: 'Additional considerations',
      further: 'Items requiring further evaluation'
    }
  };
});

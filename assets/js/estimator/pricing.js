/* Fine Tune Service Estimator: the pricing configuration. Data only, no logic.
   Browser: window.FTGEstimatePricing. Node: module.exports.
   Every price is in whole cents. `source` quotes the price board in services.html (#pricing) exactly:
   the row name, its small note, the amount and its unit. The parity test fails if the board and this
   file disagree, so change both in the same edit. Owner decisions that are not printed on the board
   carry `source.owner` with the approved rule instead.
   Rule statuses: only 'approved' rules run. A rule set to anything else makes its services quote-only. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.FTGEstimatePricing = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PRICING_VERSION = '2026-11-28';

  /* Owner rulebook: FineTuneGolf-premium-review/estimator/PRICING-RULES-FOR-OWNER.md (approved 2026-11-28) */
  var rules = {
    P1: { status: 'approved', summary: 'Per-club loft & lie and full iron set calibration are alternatives; the customer chooses. Irons and wedges only. Neutral comparison from 7 eligible clubs, no saving wording at 7.' },
    P2: { status: 'approved', summary: 'Calibration is $50 for up to 8 eligible irons or wedges, plus $6 per additional club, within the 14-club limit.' },
    P3: { status: 'approved', summary: 'Blueprint alone $10 per club; with calibration on the same clubs, a $5 per club add-on with additional documentation.' },
    P4: { status: 'approved', summary: 'Grip work is charged separately from reshafting: $5 + grip (shop), $7 (own), remove intact $8, reinstall saved $7, both $15.' },
    P5: { status: 'approved', summary: 'Custom club assembly includes grip installation, spine alignment and swing weighting.' },
    P6: { status: 'approved', summary: '$270 package for exactly 8 irons with parallel 0.370-inch tips; otherwise $35 per club. Tip not sure shows both.' },
    P7: { status: 'approved', summary: 'Final loft and lie adjustments are included in custom club assembly.' },
    P8: { status: 'approved', summary: 'Standard shaft removal and adapter during a reshaft are included; standalone adapter or removal $20 per operation; complex work quoted; putter grip $10 labor whoever supplies the grip.' },
    P9: { status: 'approved', summary: 'Swing weight $5 lead tape or $10 tip weight per club; not sure shows a $5 to $10 range per club.' },
    P10: { status: 'approved', summary: 'Repairs and rebuilds, shaft frequency analysis and custom fitting are always custom quote, never $0.' },
    P11: { status: 'approved', summary: 'One free single-club spot check per visit, shown as $0.' },
    P12: { status: 'approved', summary: 'Tax and parts are not calculated: "Applicable tax and parts are not included."' },
    P13: { status: 'approved', summary: 'Overlap is judged within a club group only; separate groups are always charged; included work is never charged twice; unclear allocations are flagged.' }
  };

  /* Club types. eligible: counts toward full iron set calibration (P1: irons and wedges only). */
  var clubTypes = [
    { v: 'mixed', label: 'A mix of clubs', one: 'club', many: 'clubs', eligible: false },
    { v: 'driver', label: 'Driver', one: 'driver', many: 'drivers', eligible: false },
    { v: 'woods', label: 'Fairway woods', one: 'fairway wood', many: 'fairway woods', eligible: false },
    { v: 'hybrids', label: 'Hybrids', one: 'hybrid', many: 'hybrids', eligible: false },
    { v: 'irons', label: 'Irons', one: 'iron', many: 'irons', eligible: true },
    { v: 'wedges', label: 'Wedges', one: 'wedge', many: 'wedges', eligible: true },
    { v: 'irons-wedges', label: 'Irons and wedges', one: 'iron or wedge', many: 'irons and wedges', eligible: true },
    { v: 'putter', label: 'Putter', one: 'putter', many: 'putters', eligible: false }
  ];

  var limits = {
    minClubs: 1,
    maxClubs: 14, /* interface limit, per group (a bag holds at most 14 clubs); there is no cross-group limit */
    maxGroups: 6,
    maxNameLength: 40
  };

  /* Services. unit: per-club | set | flat | range | quote | free.
     category follows the board's groups. needs: options the customer chooses.
     turnaround48: the published 48-hour line applies ("Most regrips and loft and lie sets..."). */
  var services = {
    loftLie: {
      label: 'Loft & lie adjustment', category: 'loft', unit: 'per-club', rules: ['P1', 'P13'], turnaround48: true,
      price: { cents: 700, source: { name: 'Loft & lie adjustment', note: 'Loft, lie or both, measured and bent to spec on our Mitchell Steelclub', amount: '$7', unit: 'per club' } },
      explain: {
        involves: 'Each club is clamped in our Mitchell Steelclub, its loft and lie are measured, and the hosel is bent to the angles that suit you. Some cast or multi-material heads can\'t be bent; we check first.',
        helps: 'Lie that is off by a degree or two starts the ball left or right of where you aimed; correct loft keeps the gaps between your clubs even.'
      }
    },
    calibration: {
      label: 'Full iron set calibration', category: 'loft', unit: 'set', rules: ['P1', 'P2', 'P13'], turnaround48: true, eligibleOnly: true,
      price: {
        cents: 5000, upTo: 8, extraCents: 600,
        source: { name: 'Full iron set calibration', note: 'Up to 8 clubs, with a written before-and-after spec sheet. Additional irons or wedges $6 each.', amount: '$50', unit: 'up to 8 clubs' }
      },
      explain: {
        involves: 'Every iron and wedge in the set is measured and set to spec on the Mitchell Steelclub, and you take home a written before-and-after spec sheet.',
        helps: 'The whole set is checked against itself, so loft gaps and lie angles progress evenly, and the sheet gives a record to start from next time.'
      }
    },
    blueprint: {
      label: 'Precision spec blueprint', category: 'loft', unit: 'per-club', rules: ['P3', 'P13'],
      price: { cents: 1000, source: { name: 'Precision spec blueprint', note: 'Digital and physical log of length, loft and lie for every club', amount: '$10', unit: 'per club' } },
      addOn: {
        cents: 500,
        label: 'Precision spec blueprint add-on, with calibration',
        detail: 'Length measurements and a permanent digital and physical record, beyond the standard calibration sheet.',
        source: { owner: 'P3 (James, 2026-11-28): the $5 per club blueprint add-on with calibration "includes length measurements and a permanent digital and physical record of the club\'s specifications beyond the standard calibration sheet."' }
      },
      explain: {
        involves: 'We log the length, loft and lie of each club, digitally and on paper.',
        helps: 'If a club is lost, bent or replaced, the record lets us rebuild it to the same numbers.'
      }
    },
    regrip: {
      label: 'Regrip', category: 'grips', unit: 'per-club', rules: ['P4', 'P13'], turnaround48: true, needs: ['grip'],
      gripOptions: ['shop', 'own'],
      prices: {
        shop: { label: 'Standard regrip', cents: 500, part: 'grip', source: { name: 'Standard regrip', note: 'Old grip removed, shaft prepped, new shop grip installed to your size. Custom tape build-up included.', amount: '$5', unit: 'per club + grip' } },
        own: { label: 'Outside grip installation', cents: 700, part: 'grip', supplying: true, source: { name: 'Outside grip installation', note: 'Bring your own grips; full shaft prep, alignment and installation. Saving an old grip intact is $8.', amount: '$7', unit: 'per club' } }
      },
      explain: {
        involves: 'The old grip comes off, the shaft is cleaned and prepped, and the new grip goes on aligned, with tape build-up to your size.',
        helps: 'Worn grips make you squeeze harder, which tightens your forearms and affects the face at impact.'
      }
    },
    putterGrip: {
      label: 'Putter grip installation', category: 'grips', unit: 'per-club', type: 'putter', rules: ['P8', 'P13'], turnaround48: true, needs: ['grip'],
      gripOptions: ['shop', 'own'],
      price: { cents: 1000, part: 'grip', source: { name: 'Putter regrip', note: 'Square-to-face alignment for a consistent stroke', amount: '$10', unit: '' } },
      explain: {
        involves: 'The putter grip is installed square to the face. The labor is $10 whoever supplies the grip; a grip bought from us is extra.',
        helps: 'A grip that sits square to the face lets your hands set up the same way every stroke.'
      }
    },
    gripSave: {
      label: 'Grip removal or reinstallation', category: 'grips', unit: 'per-club', rules: ['P4'], needs: ['mode'],
      modes: {
        remove: { label: 'Remove a grip intact', cents: 800, source: { name: 'Outside grip installation', note: 'Saving an old grip intact is $8.', boardSentence: true } },
        reinstall: { label: 'Reinstall a saved grip', cents: 700, source: { owner: 'P4 (James, 2026-11-28): reinstalling a saved grip is $7.' } },
        both: { label: 'Remove intact and reinstall', cents: 1500, source: { owner: 'P4 (James, 2026-11-28): removing intact ($8) and reinstalling ($7) together are $15.' } }
      },
      explain: {
        involves: 'The grip is worked off without cutting it so it can be used again, then put back on when you want it.',
        helps: 'Keeps a grip you like when a shaft is changed or a club is worked on.'
      }
    },
    reshaft: {
      label: 'Reshaft', category: 'shafts', unit: 'per-club', rules: ['P4', 'P8', 'P13'], needs: ['shaft', 'reshaftGrip'],
      gripOptions: ['shop', 'own', 'reuse'],
      prices: {
        steel: { label: 'Steel reshaft', cents: 3000, source: { name: 'Steel reshaft', note: 'Spine alignment included', amount: '$30', unit: 'per club' } },
        graphite: { label: 'Graphite reshaft', cents: 3500, source: { name: 'Graphite reshaft', note: 'Spine alignment included', amount: '$35', unit: 'per club' } }
      },
      included: 'Standard shaft removal and any standard adapter installation are included in reshaft labor.',
      complexNote: 'Unusual or complex shaft or adapter work',
      explain: {
        involves: 'The old shaft comes out and the new one is spine aligned and installed. Standard shaft removal and any standard adapter are included; the grip work is priced on its own line.',
        helps: 'The shaft sets how the club loads and releases; the right flex and weight help your timing and launch.'
      }
    },
    adapter: {
      label: 'Adapter installation', category: 'shafts', unit: 'per-club', rules: ['P8', 'P13'],
      price: { cents: 2000, source: { name: 'Adapter install or shaft removal', note: 'Removed shafts are saved', amount: '$20', unit: '' } },
      perOperation: true,
      explain: {
        involves: 'A standalone adapter installation, priced per operation (each adapter or removal), when no reshaft is being done.',
        helps: 'Lets a shaft fit an adjustable head so you can change loft or face angle later.'
      }
    },
    shaftRemoval: {
      label: 'Shaft removal', category: 'shafts', unit: 'per-club', rules: ['P8', 'P13'],
      price: { cents: 2000, source: { name: 'Adapter install or shaft removal', note: 'Removed shafts are saved', amount: '$20', unit: '' } },
      perOperation: true,
      explain: {
        involves: 'A standalone shaft removal, priced per operation (each adapter or removal), and the removed shaft is kept for you.',
        helps: 'Frees a head or a shaft you want to use in another build.'
      }
    },
    shorten: {
      label: 'Shorten or extend shaft', category: 'shafts', unit: 'per-club', rules: ['P8', 'P13'],
      price: { cents: 1000, source: { name: 'Shorten or extend shaft', note: 'Extension included. Regrip is extra.', amount: '$10', unit: '' } },
      regripNote: 'Regrip is extra.',
      explain: {
        involves: 'The shaft is cut down or extended to your length. The extension piece is included; the grip has to come off, so a regrip is extra.',
        helps: 'The right length lets you stand to the ball in a balanced posture and find the center of the face more often.'
      }
    },
    assembly: {
      label: 'Custom club assembly', category: 'building', unit: 'per-club', rules: ['P5', 'P7', 'P13'], needs: [],
      price: { cents: 3500, source: { name: 'Custom club assembly', note: 'Spine aligned, swing weighted, grip installed', amount: '$35', unit: 'per club' } },
      parts: ['Heads', 'Shafts', 'Grips'],
      includes: 'Grip installation, spine alignment, swing weighting and final loft and lie adjustments are included.',
      explain: {
        involves: 'We build the club from the head, shaft and grip: spine aligned, swing weighted, grip installed, with final loft and lie set where applicable.',
        helps: 'Every part is chosen and put together to your specs instead of off-the-rack averages.'
      }
    },
    ironSet: {
      label: 'Custom iron set assembly', category: 'building', unit: 'set', rules: ['P6', 'P7', 'P13'], needs: ['tip'],
      price: {
        cents: 27000, clubs: 8, tip: 'parallel', perClubCents: 3500,
        source: { name: 'Custom iron set assembly', note: '8 clubs, parallel 0.370-inch tip, frequency matched. Saves $10 against $35 per club ($280).', amount: '$270', unit: '8 clubs' }
      },
      boardQuote: 'Saves $10 against $35 per club ($280).',
      parts: ['Heads', 'Shafts', 'Grips'],
      includes: 'Grip installation, spine alignment, swing weighting and final loft and lie adjustments are included.',
      explain: {
        involves: 'A set of irons built and frequency matched. The $270 package is for exactly 8 irons with standard parallel-tip (0.370-inch) shafts, the most common kind for irons; taper-tip shafts and other set sizes are $35 per club. Not sure which tip your shafts have? Choose Not sure and we check.',
        helps: 'Matched shafts make every iron in the set feel and load the same way.'
      }
    },
    swingWeight: {
      label: 'Swing weight adjustment', category: 'building', unit: 'range', rules: ['P9', 'P13'], needs: ['method'],
      price: { minCents: 500, maxCents: 1000, source: { name: 'Swing weight adjustment', note: 'Lead tape $5, tip weight $10', amount: '$5–$10', unit: 'per club' } },
      methods: {
        lead: { label: 'Lead tape', cents: 500 },
        tip: { label: 'Tip weight', cents: 1000 },
        unsure: { label: 'Not sure', minCents: 500, maxCents: 1000 }
      },
      explain: {
        involves: 'Swing weight is how heavy the head feels when you swing. We add lead tape on the head ($5) or a tip weight inside the shaft ($10) to reach the feel you want.',
        helps: 'Matched swing weight makes each club feel the same through the swing, which helps tempo.'
      }
    },
    repair: {
      label: 'Club repairs and rebuilds', category: 'quote', unit: 'quote', rules: ['P10'],
      price: { source: { name: 'Club rebuilds and other repairs', note: 'Quoted per job', amount: 'Quote', unit: '' } },
      explain: {
        involves: 'Loose heads, ferrules, rebuilds and other component repairs, quoted once we see the club.',
        helps: 'We tell you plainly whether a repair is worth doing before any work starts.'
      }
    },
    frequency: {
      label: 'Shaft frequency analysis', category: 'quote', unit: 'quote', rules: ['P10'],
      price: { source: { page: 'repair.html', name: 'Shaft frequency analysis', amount: 'Ask' } },
      explain: {
        involves: 'Shaft frequency is measured on our DigiFlex 2.0 meter to check flex and consistency.',
        helps: 'A useful baseline when comparing shafts or checking whether a set is matched.'
      }
    },
    fitting: {
      label: 'Custom club fitting', category: 'quote', unit: 'quote', rules: ['P10'],
      price: { source: { page: 'fitting.html', name: 'Custom club fitting', amount: 'By appointment' } },
      explain: {
        involves: 'A fitting by appointment: swing speed, tempo and ball flight, then heads, shafts, loft, lie and grip size matched to you.',
        helps: 'Fitting first means any building or adjustment starts from your numbers.'
      }
    },
    spotCheck: {
      label: 'Free single-club spot check', category: 'quote', unit: 'free', rules: ['P11'], maxPerVisit: 1,
      price: { cents: 0, source: { boardNote: 'Ask for a free single-club spot check on our Mitchell machine.' } },
      explain: {
        involves: 'One club is checked for loft and lie on our Mitchell machine, one per visit.',
        helps: 'A quick way to see whether your specs have drifted before deciding on any work.'
      }
    }
  };

  /* The order the service list is shown in, by board group. */
  var categories = [
    { id: 'loft', label: 'Loft & lie', services: ['loftLie', 'calibration', 'blueprint'] },
    { id: 'grips', label: 'Grips', services: ['regrip', 'putterGrip', 'gripSave'] },
    { id: 'shafts', label: 'Shafts', services: ['reshaft', 'adapter', 'shaftRemoval', 'shorten'] },
    { id: 'building', label: 'Building', services: ['assembly', 'ironSet', 'swingWeight'] },
    { id: 'quote', label: 'Quoted, fitting and free', services: ['repair', 'frequency', 'fitting', 'spotCheck'] }
  ];

  /* Overlap rules as data (P13). Judged within one club group only; separate groups are always charged.
     effect 'included': the first service already covers the second on the same clubs.
     effect 'gripLine': a regrip or grip save on the same clubs is the reshaft's one grip line (P4).
     effect 'addOn': the blueprint becomes the $5 add-on on clubs that are also calibrated (P3).
     Pairs not listed here are both charged. */
  var overlaps = [
    { a: 'assembly', b: 'regrip', effect: 'included', rule: 'P5', status: 'approved', note: 'Grip installation is included in custom club assembly.' },
    { a: 'assembly', b: 'putterGrip', effect: 'included', rule: 'P5', status: 'approved', note: 'Grip installation is included in custom club assembly.' },
    { a: 'assembly', b: 'swingWeight', effect: 'included', rule: 'P5', status: 'approved', note: 'Swing weighting is included in custom club assembly.' },
    { a: 'assembly', b: 'loftLie', effect: 'included', rule: 'P7', status: 'approved', note: 'Final loft and lie adjustments are included in custom club assembly.' },
    { a: 'assembly', b: 'calibration', effect: 'included', rule: 'P7', status: 'approved', note: 'Final loft and lie adjustments are included in custom club assembly.', confirm: 'Whether you also want the written calibration spec sheet is for the owner to confirm at drop-off.' },
    /* P5: a build ("Spine aligned, swing weighted, grip installed") includes installing the shaft. */
    { a: 'assembly', b: 'reshaft', effect: 'included', rule: 'P5', status: 'approved', note: 'The shaft is installed as part of custom club assembly.' },
    { a: 'ironSet', b: 'regrip', effect: 'included', rule: 'P5', status: 'approved', note: 'Grip installation is included in custom iron set assembly.' },
    { a: 'ironSet', b: 'swingWeight', effect: 'included', rule: 'P5', status: 'approved', note: 'Swing weighting is included in custom iron set assembly.' },
    { a: 'ironSet', b: 'loftLie', effect: 'included', rule: 'P7', status: 'approved', note: 'Final loft and lie adjustments are included in custom iron set assembly.' },
    { a: 'ironSet', b: 'calibration', effect: 'included', rule: 'P7', status: 'approved', note: 'Final loft and lie adjustments are included in custom iron set assembly.', confirm: 'Whether you also want the written calibration spec sheet is for the owner to confirm at drop-off.' },
    { a: 'ironSet', b: 'reshaft', effect: 'included', rule: 'P5', status: 'approved', note: 'The shafts are installed as part of custom iron set assembly.' },
    { a: 'calibration', b: 'loftLie', effect: 'included', rule: 'P1', status: 'approved', note: 'Calibration and per-club loft & lie are alternatives; calibration already sets loft and lie on these clubs.' },
    { a: 'calibration', b: 'blueprint', effect: 'addOn', rule: 'P3', status: 'approved', note: 'With calibration on the same clubs, the blueprint is the $5 per club add-on.' },
    { a: 'reshaft', b: 'adapter', effect: 'included', rule: 'P8', status: 'approved', note: 'A standard adapter installed during a reshaft is included in reshaft labor.' },
    { a: 'reshaft', b: 'shaftRemoval', effect: 'included', rule: 'P8', status: 'approved', note: 'Standard shaft removal during a reshaft is included in reshaft labor.' },
    { a: 'regrip', b: 'reshaft', effect: 'gripLine', rule: 'P4', status: 'approved', note: 'One grip line per reshafted club: the regrip is that grip.' },
    { a: 'gripSave', b: 'reshaft', effect: 'gripLine', rule: 'P4', status: 'approved', when: { a: { mode: ['reinstall', 'both'] } }, note: 'One grip line per reshafted club: the reinstalled grip is that grip.' },
    /* effect 'confirm': combinations the published rules do not settle. The clearly priced service stays;
       the uncertain one goes to "Custom quote required", flagged "Owner to confirm at drop-off", outside the figures. */
    { a: 'regrip', b: 'gripSave', effect: 'confirm', rule: 'P13', status: 'approved', when: { a: { grip: ['shop'] }, b: { mode: ['remove', 'both'] } }, note: 'A standard regrip already includes removing the old grip; removing it intact as well is not settled by our published prices.' },
    { a: 'reshaft', b: 'gripSave', effect: 'confirm', rule: 'P4', status: 'approved', when: { b: { mode: ['remove'] } }, note: 'Removing a grip intact and fitting a grip to the new shaft would be two grip lines on one club.' },
    { a: 'reshaft', b: 'shorten', effect: 'confirm', rule: 'P13', status: 'approved', note: 'Whether shortening or extending is charged on top of a reshaft on the same club is not settled by our published prices.' },
    { a: 'assembly', b: 'shorten', effect: 'confirm', rule: 'P13', status: 'approved', note: 'Whether shortening or extending is charged on top of assembly on the same club is not settled by our published prices.' },
    { a: 'assembly', b: 'adapter', effect: 'confirm', rule: 'P13', status: 'approved', note: 'Whether a standalone adapter is charged on top of assembly on the same club is not settled by our published prices.' },
    { a: 'assembly', b: 'gripSave', effect: 'confirm', rule: 'P13', status: 'approved', when: { b: { mode: ['reinstall', 'both'] } }, note: 'Assembly includes installing a grip; reinstalling a grip removed intact as well is not settled by our published prices.' },
    { a: 'ironSet', b: 'shorten', effect: 'confirm', rule: 'P13', status: 'approved', note: 'Whether shortening or extending is charged on top of assembly on the same club is not settled by our published prices.' },
    { a: 'ironSet', b: 'adapter', effect: 'confirm', rule: 'P13', status: 'approved', note: 'Whether a standalone adapter is charged on top of assembly on the same club is not settled by our published prices.' },
    { a: 'ironSet', b: 'gripSave', effect: 'confirm', rule: 'P13', status: 'approved', when: { b: { mode: ['reinstall', 'both'] } }, note: 'Assembly includes installing a grip; reinstalling a grip removed intact as well is not settled by our published prices.' }
  ];

  var text = {
    title: 'Fine Tune Golf service estimate (preliminary)',
    preliminary: 'This is a preliminary estimate based on our published labor prices. Final pricing depends on inspection, parts you choose and their availability, and your approval before any work starts.',
    taxParts: 'Applicable tax and parts are not included.',
    turnaround48: 'Most regrips and loft and lie sets are usually ready within 48 hours.',
    laborOnly: 'Prices are labor only; grips, shafts, adapters and other parts are extra.',
    byAppointment: 'All services are by appointment.',
    customQuote: 'Custom quote required',
    freeOnly: '$0 — free single-club spot check',
    supplying: 'You\'re supplying these',
    ownerConfirm: 'Owner to confirm at drop-off',
    stale: 'Prices were updated since this estimate was made; it now shows current prices.',
    unreadable: 'This estimate link couldn\'t be read.',
    qtyInvalid: 'Enter a whole number from 1 to 14',
    qtyLarge: 'Larger jobs: call or text us for a custom quote.',
    phone: '(330) 715-2282',
    tel: '+13307152282'
  };

  return {
    PRICING_VERSION: PRICING_VERSION,
    rules: rules,
    clubTypes: clubTypes,
    limits: limits,
    services: services,
    categories: categories,
    overlaps: overlaps,
    text: text
  };
});

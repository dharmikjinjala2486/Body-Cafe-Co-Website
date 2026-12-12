/* Part 2 · Experimental, part=6. Design layer over the frozen Content Focus snapshot.
   Presentation only: no catalogue writes, no invented evidence, no changes to the other previews. */
(function () {
  'use strict';
  if (!window.BCCExperimentalMode) return;
  var S = window.BCCSite, G = window.BCCGalleryE, C = window.BCCContentFocusCopy;
  if (!S || !S.themes.e || !C) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  var on = function () { return document.body.dataset.experimental === '1'; };
  var products = [];
  var KEYS = ['ingredient', 'form', 'amount', 'decision'];
  // The label's own figure for each bottle: [amount, what it measures].
  var FIG = {
    'omega-3-fish-oil':['800 mg','omega-3 per softgel'], 'vitamin-d3-k2':['600 IU + 55 mcg','vitamin D3 + K2 per softgel'],
    'creatine-chews':['3,000 mg','creatine per 2 chews'], 'iron-bisglycinate':['29 mg','elemental iron per capsule'],
    'l-theanine':['200 mg','L-theanine per capsule'], 'myo-d-chiro-inositol':['40:1','myo to D-chiro'],
    'psyllium-husk':['1,578 mg','dietary fibre per 5 capsules']
  };
  // One-line answers for the Home explorer only. Product pages and Our standard keep the approved copy,
  // and a line an admin rewrote on purpose still wins here.
  var SHORT = {
    'omega-3-fish-oil':['EPA and DHA from anchovy fish oil.','Triglycerides: the form named on the label.','800 mg omega-3 in one softgel.','Concentrated oil, so one softgel provides 800 mg omega-3.'],
    'vitamin-d3-k2':['D3 and K2, with omega-3 from fish oil.','Both vitamins dissolve in fat, so they share one oil.','600 IU D3 and 55 mcg K2 per softgel.','One oil carries both vitamins, plus 200 mg omega-3. Take with a meal.'],
    'creatine-chews':['Creatine monohydrate, in orange chews.','A chewable tablet. No powder to mix.','3,000 mg per serving of two chews.','A measured serving you chew, so no shaker is needed.'],
    'iron-bisglycinate':['Iron for hemoglobin formation and energy metabolism.','Ferrochel® ferrous bisglycinate chelate.','29 mg elemental iron per capsule.','Iron stands alone. Follow the label’s timing around milk.'],
    'l-theanine':['L-theanine, an amino acid found in green tea.','One capsule. One active ingredient.','200 mg L-theanine per capsule.','A single ingredient, with its amount stated on the label.'],
    'myo-d-chiro-inositol':['Myo-inositol and D-chiro inositol.','Two forms together, in a stated ratio.','2,000 mg myo + 50 mg D-chiro per three capsules.','A deliberate pair at 40:1. Both amounts are printed.'],
    'psyllium-husk':['Psyllium husk, also called isabgol.','Whole husk in capsules. Nothing to stir.','2,000 mg husk gives 1,578 mg dietary fibre.','A measured serving in capsules. Take with a full glass of water.']
  };
  var TERMS = {
    'omega-3-fish-oil':['Triglycerides','The form of the oil, named on the label. The omega-3 amount is listed separately.','ingredient-forms'],
    'vitamin-d3-k2':['MK-7','The named form of vitamin K2 in this formula. Read D3 and K2 in their own units.','vitamin-d3-k2'],
    'iron-bisglycinate':['Elemental iron','The amount of iron itself, rather than the weight of the whole compound.','iron-bisglycinate'],
    'myo-d-chiro-inositol':['40:1','Forty parts myo-inositol to one part D-chiro. Both amounts are printed per serving.','myo-d-chiro-inositol'],
    'psyllium-husk':['Husk and fibre','Husk weight includes more than fibre. Read the dietary fibre amount separately.','psyllium-husk'],
    'creatine-chews':['One serving','Two chewable tablets provide 3,000 mg creatine monohydrate.','creatine-chews'],
    'l-theanine':['L-theanine','The full ingredient name. This formula contains 200 mg per capsule.','l-theanine']
  };
  // Ingredient (flask) · form (structure) · amount (measure) · decision (settled).
  var ICONS = [
    '<path d="M9 3h6M10 3v6.5L4.8 18.6A1.6 1.6 0 0 0 6.2 21h11.6a1.6 1.6 0 0 0 1.4-2.4L14 9.5V3M7.6 15h8.8"/>',
    '<path d="m12 3 7.5 4.3v9.4L12 21l-7.5-4.3V7.3z"/><circle cx="12" cy="12" r="2.6"/>',
    '<path d="M4.2 15.3 15.3 4.2l4.5 4.5L8.7 19.8z"/><path d="m8.2 12.7 1.7 1.7M10.9 10l1.7 1.7M13.6 7.3l1.7 1.7"/>',
    '<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.8 2.8L16.2 9.6"/>'
  ];
  var CHEV = '<svg class="e6-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  function icon(i) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[i] + '</svg>'; }
  // A hyphenated name ("Omega-3", "D-Chiro") never breaks at its hyphen.
  function nw(s) { return esc(s).replace(/[^\s<>&;]+-[^\s<>&;]+/g, function (w) { return '<span class="e6-nw">' + w + '</span>'; }); }
  // Set a sentence's opening amount as a figure, without changing a word of it.
  var AMOUNT = '\\d[\\d,.]*(?::\\d+|\\s?(?:mg|mcg|IU|g)\\b|\\s?%)';
  var LEAD = new RegExp('^(' + AMOUNT + '(?:\\s\\+\\s' + AMOUNT + ')?)\\s+(\\S.*)$');
  function lead(s) { var m = LEAD.exec(s); return m && !/^\S+\s+and\s+\d/.test(m[2]) ? '<strong class="e6-num">' + esc(m[1]) + '</strong> ' + nw(m[2]) : nw(s); }
  function copy(p, key, brief) {
    var k = 'cf_' + key, d = C.defaults(p.id) || {}, own = p[k];
    var edited = typeof own === 'string' && own !== d[k] && !C.stale(p.id, k, own);
    if (edited) return own;
    var n = KEYS.indexOf(key);
    if (brief && n >= 0 && SHORT[p.id]) return SHORT[p.id][n];
    return (typeof own === 'string' ? own : d[k]) || '';
  }
  function list(ctx) { return (ctx.published || ctx.catalog || []).filter(function (p) { return !!FIG[p.id]; }); }
  function reduced() { return document.documentElement.dataset.motion === 'reduce' || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  // Generated candidates are used only by this layer. Unknown/admin uploads keep their original URL.
  // BEGIN EXPERIMENTAL IMAGE VARIANTS
  var IMAGE_VARIANTS = {"/web/media/creatine-chews.webp":{"width":716,"widths":[160,480]},"/web/media/gallery/creatine-chews-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/creatine-chews-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/iron-bisglycinate-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/l-theanine-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/myo-d-chiro-inositol-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-b02.jpg":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/omega-3-fish-oil-c05.webp":{"width":1080,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/psyllium-husk-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-01.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-02.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-03.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-04.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-05.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-06.webp":{"width":1254,"widths":[160,480,800]},"/web/media/gallery/vitamin-d3-k2-07.webp":{"width":1254,"widths":[160,480,800]},"/web/media/iron-bisglycinate.webp":{"width":774,"widths":[160,480]},"/web/media/l-theanine.webp":{"width":774,"widths":[160,480]},"/web/media/myo-d-chiro-inositol.webp":{"width":716,"widths":[160,480]},"/web/media/omega-3-fish-oil.webp":{"width":715,"widths":[160,480]},"/web/media/premium/front-creatine-chews.webp":{"width":470,"widths":[160]},"/web/media/premium/front-iron-bisglycinate.webp":{"width":536,"widths":[160,480]},"/web/media/premium/front-l-theanine.webp":{"width":538,"widths":[160,480]},"/web/media/premium/front-myo-d-chiro-inositol.webp":{"width":471,"widths":[160]},"/web/media/premium/front-omega-3-fish-oil.webp":{"width":470,"widths":[160]},"/web/media/premium/front-psyllium-husk.webp":{"width":470,"widths":[160]},"/web/media/premium/front-vitamin-d3-k2.webp":{"width":662,"widths":[160,480]},"/web/media/psyllium-husk.webp":{"width":714,"widths":[160,480]},"/web/media/vitamin-d3-k2.webp":{"width":667,"widths":[160,480]}};
  // END EXPERIMENTAL IMAGE VARIANTS
  function imageCandidates(src) {
    var entry = IMAGE_VARIANTS[src];
    return entry ? entry.widths.map(function (w) { return '/web/media/experimental/' + src.split('/').pop().replace(/\.[^.]+$/, '') + '-' + w + '.webp ' + w + 'w'; }).join(', ') : '';
  }
  function performanceMarkup(root) {
    var priority = false;
    root.querySelectorAll('img').forEach(function (im) {
      var src = im.getAttribute('src'), set = imageCandidates(src || '');
      im.setAttribute('decoding', 'async');
      if (set) {
        // The full-size src stays available to the existing zoom viewer.
        im.setAttribute('srcset', set + ', ' + src + ' ' + IMAGE_VARIANTS[src].width + 'w');
        im.setAttribute('sizes', im.closest('.p2-thumbs') ? '72px' : im.closest('.p2-gallery-main') ? '(max-width: 767px) calc(100vw - 32px), (max-width: 1200px) 50vw, 620px' : '(max-width: 767px) 80vw, 480px');
      }
      if (im.getAttribute('fetchpriority') === 'high' && !priority && !im.closest('[hidden], .e6-reel-story')) {
        priority = true; im.setAttribute('loading', 'eager');
      } else {
        im.removeAttribute('fetchpriority'); im.setAttribute('loading', 'lazy');
      }
    });
  }
  function wrap(name, fn) {
    var base = S.themes.e[name]; if (typeof base !== 'function') return;
    var next = Object.assign({}, S.themes.e);
    next[name] = function () {
      var html = base.apply(this, arguments); if (!on() || typeof html !== 'string') return html;
      var ctx = arguments[0] || {}; products = ctx.catalog || ctx.published || products;
      var t = document.createElement('template'); t.innerHTML = html;
      try { fn(t.content, arguments); performanceMarkup(t.content); } catch (err) { if (window.console) console.warn('Experimental layer skipped on ' + name, err); return html; }
      return t.innerHTML;
    }; S.themes.e = next;
  }
  // A section that folds on small screens only. Wider screens show it open through CSS, so no state can hide it there.
  function fold(node, cls, id, label) {
    var box = document.createElement('div'); box.className = 'e6-fold is-closed ' + cls; box.setAttribute('data-e6-box', '');
    box.innerHTML = '<button type="button" class="e6-fold-btn" data-e6-fold aria-expanded="false" aria-controls="' + id + '">' + label + CHEV + '</button><div class="e6-fold-body" id="' + id + '"></div>';
    node.replaceWith(box); box.lastChild.appendChild(node); return box;
  }

  // Curate visible admin images for this preview only; no admin visibility/order is changed.
  function curate(images) {
    if (images.length <= 8) return images;
    var used = new Set(), chosen = [];
    function take(test) { var g = images.find(function (x) { return !used.has(x.src) && test(x); }); if (g) { chosen.push(g); used.add(g.src); } }
    take(function () { return true; });
    [/support|calm|hemoglobin/i, /amount|serving|total omega|three nutrients|dose|ratio|husk amount/i,
      /form|ingredient|source|green tea/i, /EPA|fibre|flavour|your month/i, /routine/i, /label facts/i].forEach(function (re) { take(function (g) { return re.test(g.label); }); });
    images.forEach(function (g) { if (chosen.length < 7 && !used.has(g.src)) { chosen.push(g); used.add(g.src); } });
    return chosen;
  }
  if (G) { var originalImages = G.images; G.images = function (p) { var images = originalImages(p); return on() ? curate(images) : images; }; }
  window.BCCExperimental = { curate:curate, imageCandidates:imageCandidates };

  /* The formula explorer. Home: one bottle, four short answers. Our standard: the same choices as a worked
     example with the approved reasoning and where to check it. One product at a time; tabs with arrow keys. */
  function explorer(ctx, proof) {
    var ps = list(ctx); if (!ps.length) return '';
    var labels = proof ? ['The right ingredient', 'The right form', 'The right amount', 'The decision'] : ['Ingredient', 'Form', 'Amount', 'The decision'];
    var tabs = ps.map(function (p, i) {
      return '<button type="button" role="tab" class="e6-tab" id="e6-tab-' + esc(p.id) + '" data-e6-tab aria-selected="' + (!i) + '" aria-controls="e6-panel-' + esc(p.id) + '" tabindex="' + (i ? -1 : 0) + '" style="--cap:' + esc(p.color) + '"><i aria-hidden="true"></i><span>' + esc(p.name) + '</span></button>';
    }).join('');
    var panels = ps.map(function (p, i) {
      var f = FIG[p.id];
      var steps = KEYS.map(function (k, n) {
        var answer = copy(p, k, !proof); if (!answer) return '';
        return '<li class="e6-step' + (n === 3 ? ' is-decision' : '') + '"><span class="e6-step-n" aria-hidden="true">' + (n === 3 ? icon(3) : '0' + (n + 1)) + '</span><h4>' + labels[n] + '</h4><p>' + (n === 2 ? lead(answer) : nw(answer)) + '</p></li>';
      }).join('');
      return '<div class="e6-formula-panel" role="tabpanel" id="e6-panel-' + esc(p.id) + '" aria-labelledby="e6-tab-' + esc(p.id) + '"' + (i ? ' hidden' : '') + ' style="--cap:' + esc(p.color) + '">' +
        '<figure class="e6-formula-bottle"><span class="e6-arch"><img src="/web/media/premium/front-' + esc(p.id) + '.webp" alt="' + esc(p.name) + ' bottle" width="500" height="860" loading="lazy" decoding="async"></span>' +
        '<figcaption><strong' + (f[0].length > 8 ? ' class="is-long"' : '') + '>' + esc(f[0]) + '</strong><span>' + esc(f[1]) + '</span></figcaption></figure>' +
        '<div class="e6-formula-copy"><p class="e6-formula-claim">' + esc(copy(p, 'claim')) + '</p><h3>' + nw(copy(p, 'headline')) + '</h3><ol class="e6-steps">' + steps + '</ol>' +
        '<p class="e6-formula-actions">' + (proof ? '<span>Check it yourself</span>' : '') + '<a class="p2-link" href="/products/' + esc(p.id) + '">Read the label</a>' + (proof ? '<a class="p2-link" href="/reports">Look up a batch</a>' : '') + '</p></div></div>';
    }).join('');
    return '<section class="p2-section e6-explorer' + (proof ? ' is-proof' : '') + '" aria-labelledby="e6-formula-title"><div class="p2-wrap">' +
      '<header class="e6-section-head"><p class="p2-eyebrow">' + (proof ? 'A worked example' : 'Inside the formula') + '</p><h2 id="e6-formula-title">' + (proof ? 'See the decisions. Bottle by bottle.' : 'Every formula is four decisions.') + '</h2><p>' + (proof ? 'Pick a bottle. Read what was chosen, then check it on the label.' : 'Pick a bottle. Take what you need. Skip what you don’t.') + '</p></header>' +
      '<div class="e6-tabs" role="tablist" aria-label="Choose a formula">' + tabs + '</div><div class="e6-panels">' + panels + '</div></div></section>';
  }
  function pick(tab, focus) {
    var ex = tab.closest('.e6-explorer'); if (!ex) return;
    ex.querySelectorAll('[data-e6-tab]').forEach(function (t) { var sel = t === tab; t.setAttribute('aria-selected', String(sel)); t.tabIndex = sel ? 0 : -1; });
    ex.querySelectorAll('.e6-formula-panel').forEach(function (p) { p.hidden = p.id !== tab.getAttribute('aria-controls'); });
    if (focus) tab.focus({ preventScroll: true });
    var row = tab.parentNode;
    if (row && row.scrollWidth > row.clientWidth && row.scrollTo) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' });
  }

  wrap('home', function (root, args) {
    var h = [].find.call(root.querySelectorAll('h2'), function (h) { return h.textContent === 'Every formula is four decisions.'; });
    // Owner, 11 Dec 2026: the home page has no "Inside the formula / Every formula is four decisions." section in Experimental
    // (the formula explorer stays on Our standard).
    if (h) h.closest('section').remove();
    var hero = root.querySelector('.p2-hc-copy'), ps = list(args[0] || {});
    var lede = hero && hero.querySelector('.cf-hero-lede'); if (lede) lede.textContent = 'Seven supplements. Ingredient, form and amount chosen by a formulation scientist. Every choice explained.';
    // Home range intro: on phones only its last two sentences show (the first two sit in .e6-range-long, hidden there by CSS).
    var rangeLede = root.querySelector('.p2-seven3 .cf-sec-lede'), keep = 'Take what you need. Skip what you don\u2019t.';
    if (rangeLede && !rangeLede.querySelector('.e6-range-long')) { var whole = rangeLede.textContent.trim(); if (whole.length > keep.length && whole.slice(-keep.length) === keep) rangeLede.innerHTML = '<span class="e6-range-long">' + esc(whole.slice(0, -keep.length)) + '</span>' + esc(keep); }
    // Founder section (11 Dec 2026): one panel, the photograph large with the name plate on it, the words beside it.
    // Every word comes from the section as rendered; "Ingredient, Form, Dose" are the paragraph's own three.
    var band = root.querySelector('.cf-founder-band'), mini = band && band.querySelector('.cf-founder-mini'), pic = mini && mini.querySelector('img');
    if (band && pic && !band.querySelector('.e6-founder')) {
      var txt = function (sel, from) { var n = (from || band).querySelector(sel); return n ? n.textContent.trim() : ''; };
      var bits = [].map.call(mini.querySelectorAll('p'), function (n) { return n.textContent.trim(); }), go = band.querySelector('a.p2-link');
      var degree = txt('.cf-mini-degree', mini), role = bits.filter(function (t) { return t && t !== degree; })[0] || '';
      band.querySelector('.cf-fb-in').outerHTML = '<div class="p2-wrap e6-founder"><figure class="e6-founder-pic"><img src="' + esc(pic.getAttribute('src')) + '" alt="' + esc(pic.getAttribute('alt') || '') + '" width="800" height="800" loading="lazy" decoding="async"><figcaption><strong>' + esc(txt('h3', mini)) + '</strong>' + (degree ? '<span class="e6-founder-degree">' + esc(degree) + '</span>' : '') + (role ? '<span class="e6-founder-role">' + esc(role) + '</span>' : '') + '</figcaption></figure>' +
        '<div class="e6-founder-copy"><p class="p2-eyebrow">' + esc(txt('.p2-eyebrow')) + '</p><h2 id="cf-founder-t">' + esc(txt('h2')) + '</h2><p class="e6-founder-p">' + esc(txt('.cf-fb-p')) + '</p>' +
        '<ul class="e6-founder-three" aria-label="What he decides in each formula">' + ['Ingredient', 'Form', 'Dose'].map(function (w, i) { return '<li><small aria-hidden="true">0' + (i + 1) + '</small>' + w + '</li>'; }).join('') + '</ul>' +
        (go ? '<a class="p2-btn e6-founder-go" href="' + esc(go.getAttribute('href')) + '">' + esc(go.textContent.trim()) + '</a>' : '') + '</div></div>';
    }
    // Home range on phones: each name carries its length so CSS can keep it on one line, and an eighth tile fills the
    // place beside the seventh product (shown on phones only).
    var cols = root.querySelector('.p2-seven3 .p2-cols');
    if (cols && !cols.querySelector('.e6-range-more')) {
      cols.querySelectorAll('.p2-col-body h3').forEach(function (h) { h.style.setProperty('--e6-n', String(Math.max(10, h.textContent.trim().length))); });
      var shop = root.querySelector('.p2-hc-copy .p2-actions a'), to = shop ? shop.getAttribute('href') : '/shop';
      cols.insertAdjacentHTML('beforeend', '<li class="e6-range-more"><a href="' + esc(to) + '"><span class="e6-range-dots" aria-hidden="true">' + ps.map(function (p) { return '<i style="--cap:' + esc(p.color) + '"></i>'; }).join('') + '</span><strong>All seven, side by side.</strong><span>Compare what each is for and what it costs.</span><b>Shop the seven</b></a></li>');
    }
    // (11 Dec 2026: the small preview buttons and their name and purpose lines went; the hero is the seven big dots.)
    // The home testimonials are samples: keep their tags, say so plainly, and show no aggregate score.
    var reviews = root.querySelector('.p2-voices');
    if (!reviews) reviews = [].find.call(root.querySelectorAll('section'), function (s) { var t = s.querySelector('h2'); return t && t.textContent === 'In their words.'; });
    if (reviews) { var stats = reviews.querySelector('.p2-rsum'); if (stats) stats.remove();
      var title = reviews.querySelector('h2'); if (title) title.insertAdjacentHTML('afterend', '<p class="e6-review-disclosure"><b>Sample testimonials</b> for this preview. Customer reviews appear after delivered orders.</p>'); }
  });
  wrap('standards', function (root, args) {
    var form = root.querySelector('.p2p-rule-form');
    // Retain the existing section-link targets when the worked example replaces the old form section.
    if (form) form.outerHTML = '<span id="ingredient" class="cf-anchor" aria-hidden="true"></span><span id="form" class="cf-anchor" aria-hidden="true"></span>' + explorer(args[0] || {}, true);
    var h = root.querySelector('h1'); if (h) h.textContent = 'The reasoning, made visible.';
    var lede = root.querySelector('.p2p-hero .p2-lede'); if (lede) lede.textContent = 'Read a formula’s choices. Then check its amounts, label and batch record.';
  });

  // Practical facts side by side, from the catalogue. A table on wide screens, one card a product on phones.
  function compare(ctx) {
    var rows = list(ctx).map(function (p) {
      var n = parseInt(p.servings_per_pack, 10), days = window.BCCPacks && window.BCCPacks.days ? +window.BCCPacks.days(p) : n;
      var veg = !/^non/i.test(p.dietary_suitability || '');
      return '<tr role="row" style="--cap:' + esc(p.color) + '"><th scope="row" role="rowheader"><a href="/products/' + esc(p.id) + '"><i aria-hidden="true"></i><span>' + nw(p.name) + '</span></a></th>' +
        '<td role="cell" data-label="Label benefit" class="e6-compare-benefit">' + esc((p.label_front || {}).claim || copy(p, 'claim')) + '</td>' +
        '<td role="cell" data-label="Format">' + esc(p.format || 'See label') + '</td><td role="cell" data-label="One serving">' + esc(p.serving_size) + '</td><td role="cell" data-label="Bottle">' + esc(p.pack_size) + '</td>' +
        '<td role="cell" data-label="Lasts">' + (days > 0 ? days + ' days' : '—') + '</td>' +
        '<td role="cell" data-label="Diet"><span class="e6-diet ' + (veg ? 'is-veg' : 'is-nonveg') + '"><i aria-hidden="true"></i>' + (veg ? 'Vegetarian' : 'Non-vegetarian') + '</span></td>' +
        '<td role="cell" data-label="Bottle price">' + (p.price > 0 ? '₹' + Number(p.price).toLocaleString('en-IN') : 'See product') + '</td>' +
        '<td role="cell" data-label="Price a day">' + (days > 0 && p.price ? '₹' + (+p.price / days).toFixed(2) : 'See product') + '</td></tr>';
    }).join('');
    return '<details class="e6-compare e6-details" id="e6-compare"><summary><span class="e6-sum-text"><b>Find the one for your purpose</b><small>Compare label benefits, formats, servings and prices</small></span><span class="e6-sum-icon" aria-hidden="true"></span></summary>' +
      '<div class="e6-compare-body" role="region" aria-label="Product comparison" tabindex="0"><table role="table"><caption>Take what you need. Skip what you don’t. Days and daily cost follow the label’s daily serving; bottle prices include taxes, before pack savings.</caption>' +
      '<thead role="rowgroup"><tr role="row">' + ['Product', 'Label benefit', 'Format', 'One serving', 'Bottle', 'Lasts', 'Diet', 'Bottle price', 'Price a day'].map(function (s) { return '<th scope="col" role="columnheader">' + s + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody role="rowgroup">' + rows + '</tbody></table></div></details>';
  }
  wrap('shop', function (root, args) {
    // Phones show the shop as two-column cards (CSS): each name's length lets the card keep it on one line.
    root.querySelectorAll('.p2-tiles-shop .p2-tile h3').forEach(function (h) { h.style.setProperty('--e6-n', String(Math.max(10, h.textContent.trim().length))); });
    var grid = root.querySelector('.p2-tiles-shop'); if (!grid) return;
    grid.insertAdjacentHTML('beforebegin', compare(args[0] || {}));
    grid.querySelectorAll('.p2-tile').forEach(function (tile) {
      var link = tile.querySelector('h3 a'), href = link && link.getAttribute('href') || '';
      var p = products.find(function (p) { return href.indexOf(p.id) >= 0; }) || products.find(function (p) { return link && link.textContent.trim() === p.name; });
      if (!p) return; var media = tile.querySelector('.p2-tile-media');
      var second = G && G.images(p)[1];
      // The second picture shows on hover; this button is the same thing for touch and keyboard.
      if (media && second) {
        media.insertAdjacentHTML('beforeend', '<img class="e6-card-second" data-e6-detail-src="' + esc(second.src) + '" alt="" width="1000" height="1000" loading="lazy" decoding="async">');
        media.insertAdjacentHTML('afterend', '<button type="button" class="e6-card-preview" data-e6-preview data-e6-name="' + esc(p.name) + '" aria-label="Show a detail picture of ' + esc(p.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="12" height="12" rx="2.5"/><path d="M8 5.5A1.5 1.5 0 0 1 9.5 4h9A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5"/></svg><span>Detail</span></button>');
      }
    });
  });

  // Dummy documents sit in a closed, plainly labelled drawer. Their own DEMO / NOT VALID header stays inside.
  function foldDemo(root) {
    root.querySelectorAll('.cf-demo-docs').forEach(function (section) {
      var details = document.createElement('details'); details.className = 'e6-demo-fold e6-details'; details.id = section.id; section.removeAttribute('id');
      details.open = !!details.id && location.hash === '#' + details.id;
      details.innerHTML = '<summary><span class="e6-demo-tag">Demo · Not valid</span><span class="e6-sum-text"><b>Dummy document library</b><small>Design previews only. Not laboratory evidence or valid certificates.</small></span><span class="e6-sum-icon" aria-hidden="true"></span></summary>';
      section.replaceWith(details); details.appendChild(section);
    });
  }
  // What a batch record holds, drawn as an illustration (placeholder bars, no figures) with a numbered key.
  function anatomy() {
    var key = [['Match the batch', 'The product and Batch No. should match your bottle.'], ['Read the tests', 'See what was tested, the method and its scope.'],
      ['Check the results', 'Read the result with its units and limits.'], ['Open the document', 'Read the laboratory’s original report when published.']];
    var bar = function (w) { return '<i style="width:' + w + '%"></i>'; };
    var row = function () { return '<span class="e6-sheet-row">' + bar(72) + bar(58) + bar(40) + bar(46) + '</span>'; };
    return '<div class="e6-anatomy"><div class="e6-sheet" aria-hidden="true"><p class="e6-sheet-tag">Illustration · not a report</p>' +
      '<div class="e6-sheet-head"><b class="e6-pin">1</b><span><strong>Product</strong>' + bar(64) + '</span><span><strong>Batch No.</strong>' + bar(48) + '</span></div>' +
      '<div class="e6-sheet-table"><b class="e6-pin">2</b><b class="e6-pin is-right">3</b><span class="e6-sheet-row is-head"><em>Test</em><em>Method</em><em>Result</em><em>Limit</em></span>' + row() + row() + row() + '</div>' +
      '<div class="e6-sheet-foot"><b class="e6-pin">4</b><span>Laboratory report · PDF</span></div></div>' +
      '<ol class="e6-anatomy-key">' + key.map(function (x, i) { return '<li><b class="e6-pin" aria-hidden="true">' + (i + 1) + '</b><h3>' + x[0] + '</h3><p>' + x[1] + '</p></li>'; }).join('') + '</ol></div>';
  }
  wrap('reports', function (root) {
    foldDemo(root);
    var what = root.querySelector('.p2p-rep-what'); if (!what) return;
    var shows = what.querySelector('.p2p-rep-shows');
    if (shows) shows.outerHTML = anatomy();
    else { var head = what.querySelector('.p2p-sec-head'); if (head) head.insertAdjacentHTML('afterend', anatomy()); }
  });
  wrap('standards', foldDemo);
  wrap('story', function (root) {
    var lede = root.querySelector('.p2p-hero .p2-lede'); if (lede) lede.textContent = 'Dr. Nayan Solanki chose every ingredient, form and dose. Here are the choices behind the range.';
    // Credentials are said once here (the portrait caption), not again as a table and a paragraph.
    var table = root.querySelector('.cf-founder dl'); if (table) table.remove();
    var caption = root.querySelector('.cf-founder-portrait figcaption'); if (caption) caption.textContent = 'PhD, Industrial Pharmacy · A career developing medicines';
    var para = root.querySelector('.cf-founder .p2p-chap-copy > p:last-of-type');
    if (para && /PhD/.test(para.textContent)) para.textContent = 'His approach: give every ingredient a reason to be there.';
  });

  wrap('product', function (root, args) {
    var p = args[1], buy = root.querySelector('.p2-buy'); if (!p || !buy) return;
    // The four approved answers keep their words. Each card gets its own number and mark; the amount leads with its figure.
    root.querySelectorAll('.cf-reason-card').forEach(function (card) {
      var q = card.querySelector('.cf-q'), text = q ? q.textContent : '';
      var n = /ingredient/i.test(text) ? 0 : /form/i.test(text) ? 1 : /amount/i.test(text) ? 2 : /decision/i.test(text) ? 3 : -1;
      if (n < 0) return;
      card.classList.add('e6-reason', 'e6-reason-' + KEYS[n]);
      var mark = card.querySelector('.cf-reason-icon'); if (mark) mark.innerHTML = icon(n);
      var head = card.querySelector('.cf-reason-head'); if (head) head.insertAdjacentHTML('afterbegin', '<span class="e6-reason-n" aria-hidden="true">0' + (n + 1) + '</span>');
      var body = card.querySelector('.cf-fold-body'), line = body && (body.querySelector('p') || body);
      if (n === 2 && line && !line.children.length) {
        var html = lead(line.textContent.trim());
        if (html.indexOf('e6-num') < 0 && FIG[p.id]) html = '<strong class="e6-num">' + esc(FIG[p.id][0]) + '</strong> ' + html;
        line.innerHTML = html;
      }
    });
    // One label term, explained where the formulation answers are read.
    var term = TERMS[p.id];
    if (term) {
      var note = '<details class="e6-term e6-details"><summary><span class="e6-term-k">Label term</span><span class="e6-sum-text"><b>' + esc(term[0]) + '</b></span><span class="e6-sum-icon" aria-hidden="true"></span></summary><div class="e6-term-body"><p>' + esc(term[1]) + '</p><a href="/learn/' + term[2] + '">Read the short guide</a></div></details>';
      var cards = root.querySelector('.cf-why-cards'), accs = root.querySelector('.p2-pdp-accs');
      if (cards) cards.insertAdjacentHTML('afterend', note); else if (accs) accs.insertAdjacentHTML('beforeend', note);
    }
    // Buy box reads name, label benefit, serving, pack, total, Add to bag. Assurances follow the button as one quiet line.
    var badges = buy.querySelector('.cf-badges'), line = buy.querySelector('.p2-buy-line'), links = buy.querySelector('.cf-product-links');
    if (badges && line && badges.parentNode === line.parentNode) {
      badges.classList.add('e6-assurances'); line.insertAdjacentElement('afterend', badges);
      // "Batch report" stays as the shortcut link just below; the badge that repeated it steps aside.
      var again = links && links.querySelector('a[href="#p2-lot"]'), items = badges.querySelectorAll('li');
      if (again && items.length === 3 && items[1].querySelector('a[href="#p2-lot"]')) items[1].classList.add('e6-repeat');
    } else if (badges) badges.classList.add('e6-assurances');
    var label = buy.querySelector('.pk-k'), size = buy.querySelector('.cf-pack-size');
    if (label && size && label.parentNode === size.parentNode) { var row = document.createElement('div'); row.className = 'e6-pack-head'; label.replaceWith(row); row.appendChild(label); row.appendChild(size); }
    // Dispatch, delivery fee and returns stay in the "Delivery & returns" row; the icon notes don't repeat them.
    var notes = buy.querySelector('.p2-buy-notes');
    if (notes) [].slice.call(notes.children).forEach(function (n) { if (/Ships in|Free delivery|Returns if/.test(n.textContent)) n.remove(); });
    var gallery = root.querySelector('.p2-gallery'); if (gallery) gallery.setAttribute('data-e6-gallery', '');
    // "Omega-3", "D-Chiro" and "L-Theanine" stay whole in the product name on narrow phones.
    var title = buy.querySelector('.cf-h1-name'); if (title && !title.children.length) title.innerHTML = nw(title.textContent);
  });

  // Answers use the connected label fields and the page's own delivery policy, never inferred health advice.
  function productQuestions(p, delivery) {
    var days = window.BCCPacks && window.BCCPacks.days ? +window.BCCPacks.days(p) : +p.servings_per_pack;
    var questions = [];
    if (days > 0) questions.push(['How long does one bottle last?', p.pack_size + '. ' + p.servings_per_pack + ' servings; ' + days + ' days at the label’s daily serving. Follow your pack’s directions.']);
    if (p.directions) questions.push(['How do I take it?', p.directions]);
    if (p.allergens) questions.push(['What should I know about allergens?', p.allergens]);
    if (p.storage) questions.push(['How should I store it?', p.storage]);
    if (delivery && delivery.length) questions.push(['What are delivery and returns like?', Array.isArray(delivery) ? delivery.join(' ') : delivery, Array.isArray(delivery) ? delivery : [delivery]]);
    return questions;
  }
  window.BCCExperimental.productQuestions = productQuestions;
  wrap('product', function (root, args) {
    var p = args[1], accs = root.querySelector('.p2-pdp-accs'); if (!p || !accs) return;
    var policy = root.querySelector('.cf-order-terms > div');
    var delivery = policy ? [].map.call(policy.querySelectorAll('p'), function (el) { return el.textContent.trim(); }) : [];
    var items = productQuestions(p, delivery);
    if (!items.length) return;
    var old = [].find.call(accs.querySelectorAll(':scope > details'), function (d) { var s = d.querySelector(':scope > summary'); return s && /^Questions$/.test(s.textContent.trim()); });
    // Keep the existing question form, but put practical answers immediately before it.
    var block = '<section class="e6-product-faq" aria-labelledby="e6-faq-title"><header><p class="p2-eyebrow">Before you choose</p><h2 id="e6-faq-title">A few practical answers.</h2></header>' + items.map(function (q) {
      return '<details class="e6-details" data-e6-faq><summary><span class="e6-sum-text"><b>' + esc(q[0]) + '</b></span><span class="e6-sum-icon" aria-hidden="true"></span></summary><div class="e6-faq-answer">' + (q[2] || [q[1]]).map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') + '</div></details>';
    }).join('') + '<p class="e6-faq-help"><a href="/contact">Still have a question? Ask us</a> · <a href="/shop#e6-compare">Compare the range</a></p></section>';
    if (old) old.insertAdjacentHTML('beforebegin', block); else accs.insertAdjacentHTML('beforeend', block);
    var article = root.querySelector('.p2-pdp'); if (article) article.setAttribute('data-e6-product', p.id);
    // Every product gets one consistent schema. Sample reviews never become ratings, and paused ordering has no offer.
    root.querySelectorAll('script.cf-ld').forEach(function (s) { s.remove(); });
    var url = productURL(p), seo = C.seo ? C.seo(p) || {} : {}, images = G ? G.images(p).map(function (g) { return new URL(g.src, location.origin).href; }) : [];
    var item = { '@type':'Product', '@id':url + '#product', url:url, name:p.name, description:seo.description || p.seo_description || p.description || '', image:images, sku:p.id, brand:{ '@type':'Brand', name:'Body Café Co.' } };
    var flags = args[0].state ? args[0].state.flags || {} : args[0].flags || {};
    if (flags.checkout_enabled === true && p.price > 0) item.offers = { '@type':'Offer', priceCurrency:'INR', price:String(p.price), url:url, availability:'https://schema.org/' + (p.stock > 0 ? 'InStock' : 'OutOfStock') };
    var graph = [item, { '@type':'FAQPage', mainEntity:items.map(function (q) { return { '@type':'Question', name:q[0], acceptedAnswer:{ '@type':'Answer', text:q[1] } }; }) },
      { '@type':'BreadcrumbList', itemListElement:[['Home','/'],['Shop','/shop'],[p.name,new URL(url).pathname]].map(function (b,i) { return { '@type':'ListItem', position:i+1, name:b[0], item:new URL(b[1],location.origin).href }; }) }];
    accs.insertAdjacentHTML('beforeend', '<script type="application/ld+json" class="e6-product-schema">' + JSON.stringify({ '@context':'https://schema.org', '@graph':graph }).replace(/</g,'\\u003c') + '</script>');
  });
  function productURL(p) { return new URL(window.BCCProductRoutes ? window.BCCProductRoutes.href('/products/' + p.id, 'e') : '/products/' + p.id, location.origin).href; }

  // Fixed action labels only. Reuses the existing first-party API and its allowlist; no form values or order IDs.
  function analyticsAllowed() { try { return on() && JSON.parse(localStorage.getItem('bcc-preferences') || '{}').analytics === true; } catch (_) { return false; } }
  function record(name, detail) {
    if (!analyticsAllowed() || !window.BCCApp) return false;
    var page = location.pathname.replace(/^\/(payment|orders)\/.*$/, '/$1');
    window.BCCApp.api('/events', { name:name, page:page, detail:'e6:' + String(detail || '').replace(/[^A-Za-z0-9 ?'&.:\/_-]/g,'').slice(0,57) }).catch(function () {});
    return true;
  }
  var lastGeneric = '', lastRoute = '', activeProduct = '';
  window.BCCExperimental.event = function (name, detail) {
    // Product and checkout render several times while loading. Count arrivals, not redraws.
    if (name === 'checkout_start') return;
    var key = location.pathname + ':' + name;
    if (name === 'product_view' && lastGeneric === key) return;
    if (record(name, name === 'cart_add' ? 'added ' + (detail || 'to bag') : 'page viewed') && name === 'product_view') lastGeneric = key;
  };
  function flowStage(stage, orderKey) {
    if (!analyticsAllowed()) return;
    var flow = null;
    try { flow = JSON.parse(sessionStorage.getItem('bcc-e6-checkout') || 'null'); } catch (_) {}
    if (!flow || !Array.isArray(flow.seen) || !Number.isFinite(flow.at) || Date.now() - flow.at > 1800000 || (stage === 'checkout entered' && flow.seen.indexOf('order confirmed') >= 0)) flow = { at:Date.now(), seen:[] };
    if (stage !== 'checkout entered' && flow.seen.indexOf('checkout entered') < 0) return;
    if (flow.seen.indexOf(stage) >= 0) return;
    if (stage === 'order confirmed' && (!orderKey || flow.order !== orderKey)) return;
    if (!record(stage === 'checkout entered' ? 'checkout_start' : 'pdp_link', stage)) return;
    flow.seen.push(stage);
    // The reference stays in this tab solely to avoid counting an unrelated old order as a conversion.
    if (stage === 'payment reached' && orderKey) flow.order = orderKey;
    try { sessionStorage.setItem('bcc-e6-checkout', JSON.stringify(flow)); } catch (_) {}
  }
  ['payment','order'].forEach(function (name) { wrap(name, function (root,args) {
    var order = args[1], page = root.querySelector('.p2-od'); if (!order || !page || args[2]) return;
    page.setAttribute('data-e6-order-state', order.state);
  }); });

  function detailPicture(tile) {
    var im = tile && tile.querySelector('[data-e6-detail-src]'); if (!im) return;
    var src = im.getAttribute('data-e6-detail-src'), set = imageCandidates(src);
    if (set) { im.setAttribute('sizes','(max-width: 767px) 45vw, 340px'); im.setAttribute('srcset',set); }
    im.src = src; im.removeAttribute('data-e6-detail-src');
  }
  ['pointerover','focusin'].forEach(function (name) { document.addEventListener(name,function(e) { if (on() && e.target.closest) detailPicture(e.target.closest('.p2-tile')); },true); });
  document.addEventListener('click',function(e) {
    if (!on() || !e.target.closest) return;
    if (e.target.closest('[data-e6-preview]')) detailPicture(e.target.closest('.p2-tile'));
    if (e.target.closest('[data-cf-zoom], .p2-gallery-main [data-p2-shot] img')) setTimeout(function () {
      var dialog = document.querySelector('dialog.cf-lb[open]'), gallery = document.querySelector('.p2-gallery-main');
      if (!dialog || !gallery) return;
      // Keep the existing accessible viewer, but give zoom its full-resolution originals.
      dialog.imgs = [].map.call(gallery.querySelectorAll('img'), function (im) { return { src:im.getAttribute('src'), alt:im.alt }; });
      var chosen = dialog.imgs[dialog.idx]; if (chosen) dialog.querySelector('img').src = chosen.src;
    },0);
    if (e.target.closest('[data-p2-pay]')) flowStage('payment started');
    var thumb = e.target.closest('[data-p2-thumb]');
    if (thumb && !thumb.closest('[data-cf-more]')) record('pdp_gallery','thumbnail ' + (+thumb.dataset.p2Thumb+1));
    if (e.target.closest('a[href*="#e6-compare"]')) setTimeout(function () { var d = document.getElementById('e6-compare'); if (d) d.open = true; },0);
  },true);
  document.addEventListener('input',function(e) { if (on() && e.target.closest && e.target.closest('#checkout-form')) flowStage('details started'); },true);
  document.addEventListener('submit',function(e) { if (on() && e.target.id === 'checkout-form') flowStage('checkout submitted'); },true);
  document.addEventListener('toggle',function(e) {
    if (!on() || !e.target.open) return;
    if (e.target.matches('[data-e6-faq]')) record('pdp_section','FAQ ' + e.target.querySelector('summary').textContent.trim());
    if (e.target.id === 'e6-compare') record('pdp_link','comparison opened');
  },true);

  function improvementsScan() {
    var A = window.BCCApp, root = document.getElementById('main'); if (!root || !A) return;
    var comparison = root.querySelector('#e6-compare');
    if (comparison && location.hash === '#e6-compare' && !comparison.hasAttribute('data-e6-landed')) { comparison.setAttribute('data-e6-landed',''); comparison.open = true; }
    if (!A.api.e6Tagged) {
      var api = A.api;
      A.api = function (path,data) {
        if (on() && path === '/events' && data && data.page && !/^e6:/.test(data.detail || '')) data = Object.assign({},data,{ detail:('e6:' + (data.detail || '')).slice(0,60) });
        return api.apply(this,[path,data]);
      }; A.api.e6Tagged = true;
    }
    if (lastRoute !== location.pathname) { lastRoute = location.pathname; if (lastGeneric !== location.pathname + ':product_view') lastGeneric = ''; activeProduct = ''; }
    var product = root.querySelector('[data-e6-product]'), p = product && products.find(function(p) { return p.id === product.dataset.e6Product; });
    if (p && activeProduct !== p.id) {
      activeProduct = p.id;
      if (!product.querySelector('[data-cf-more]')) record('pdp_view','');
    }
    if (root.querySelector('#checkout-form')) flowStage('checkout entered');
    var orderPage = root.querySelector('[data-p2-od]');
    if (root.querySelector('[data-p2-pay]')) flowStage('payment reached',orderPage && orderPage.dataset.p2Od);
    if (root.querySelector('[data-e6-order-state="paid"]')) flowStage('order confirmed',orderPage && orderPage.dataset.p2Od);
    // Native lazy loading and responsive candidates also cover pictures inserted after the initial render.
    root.querySelectorAll('img:not([data-e6-image-ready])').forEach(function(im) {
      var src = im.getAttribute('src'), set = imageCandidates(src || '');
      if (set && !im.hasAttribute('srcset')) { im.setAttribute('srcset',set + ', ' + src + ' ' + IMAGE_VARIANTS[src].width + 'w'); im.setAttribute('sizes',im.closest('.p2-thumbs') ? '72px' : '(max-width: 767px) 90vw, 620px'); }
      im.setAttribute('data-e6-image-ready','');
    });
    var seoKey = p ? p.id : location.pathname;
    if (root.dataset.e6Seo !== seoKey) {
      root.dataset.e6Seo = seoKey;
      var seo = p && C.seo ? C.seo(p) || {} : {}, heading = root.querySelector('h1'), intro = root.querySelector('.p2-lede, .cf-hero-lede, .p2-co-lede');
      var title = (p ? seo.title || p.seo_title || p.name : heading ? heading.textContent.trim() : 'Body Café Co.') + ' — Body Café Co.';
      var description = p ? seo.description || p.seo_description || p.description || '' : intro ? intro.textContent.trim() : 'Seven supplements. Every ingredient, form and amount explained.';
      var url = p ? productURL(p) : new URL(location.pathname,location.origin).href;
      var image = p && G ? (G.images(p)[0] || {}).src : '/web/media/og/omega-3-fish-oil.jpg';
      [['og:title',title],['og:description',description],['og:url',url],['og:image',new URL(image || '/web/media/og/omega-3-fish-oil.jpg',location.origin).href],['og:image:alt',p ? p.name + ' bottle' : 'Body Café Co.'],['og:type',p ? 'product' : 'website']].forEach(function(pair) {
        var m = document.querySelector('meta[property="' + pair[0] + '"]'); if (!m) { m = document.createElement('meta'); m.setAttribute('property',pair[0]); document.head.appendChild(m); } m.setAttribute('content',pair[1]);
      });
      var canonical = document.querySelector('link[rel="canonical"]'); if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); } canonical.href = url;
    }
  }

  // Split a short paragraph into its sentences, markup kept. Gives up (returns []) whenever a cut could be wrong.
  function sentences(el) {
    var html = el.innerHTML.trim(), out = [], from = 0, re = /[.?!]\s+(?=[A-Z0-9“‘(])/g, m;
    while ((m = re.exec(html))) { out.push(html.slice(from, m.index + 1)); from = re.lastIndex; }
    out.push(html.slice(from));
    var whole = out.every(function (x) { return x && (x.match(/<a\b/g) || []).length === (x.match(/<\/a>/g) || []).length && (x.match(/</g) || []).length === (x.match(/>/g) || []).length && x.replace(/<[^>]*>/g, '').length <= 170; });
    return out.length >= 2 && out.length <= 4 && whole ? out : [];
  }
  wrap('learn', function (root, args) {
    var article = root.querySelector('.lr-article:not(.lr-glossary)'); if (!article) return;
    var toc = article.querySelector('.lr-toc');
    if (toc) fold(toc, 'e6-guide-toc', 'e6-guide-toc-body', '<span>In this guide</span>');
    // Review status, version and reading time stay at the top. Save / print / copy move to the end of the guide.
    var actions = article.querySelector('.lr-ahead .lr-actions'), body = article.querySelector('.lr-abody');
    if (actions && body) { var end = document.createElement('div'); end.className = 'e6-guide-end'; end.innerHTML = '<p class="p2-eyebrow">Keep this guide</p>'; end.appendChild(actions); body.appendChild(end); }
    var minute = article.querySelector('#minute'); if (!minute) return;
    minute.classList.add('e6-guide-start');
    var para = minute.querySelector('.lr-minute'), summary = article.querySelector('.lr-ahead .lr-summary');
    var same = function (a, b) { return a.textContent.replace(/\s+/g, ' ').trim() === b.textContent.replace(/\s+/g, ' ').trim(); };
    if (para && summary && same(para, summary)) summary.remove();
    // The guide's own opening lines, set as takeaways (same words).
    var parts = para ? sentences(para) : [];
    if (parts.length) { var ul = document.createElement('ul'); ul.className = 'e6-takeaways'; ul.innerHTML = parts.map(function (x) { return '<li>' + x + '</li>'; }).join(''); para.replaceWith(ul); }
    var p = list(args[0] || {}).find(function (p) { return p.id === article.dataset.lrSlug; });
    if (!p) return;
    var f = FIG[p.id], n = parseInt(p.servings_per_pack, 10);
    var fig = '<figure class="e6-guide-visual" style="--cap:' + esc(p.color) + '"><figcaption>On our label</figcaption><div class="e6-gv"><div><span>One serving</span><strong>' + esc(p.serving_size) + '</strong></div>' +
      '<div class="is-amount"><span>' + esc(f[1]) + '</span><strong>' + esc(f[0]) + '</strong></div>' +
      '<div><span>One bottle</span><strong>' + esc(p.pack_size) + '</strong>' + (n > 0 ? '<small>' + n + ' servings</small>' : '') + '</div></div></figure>';
    var anchor = minute.querySelector('.lr-caution');
    if (anchor) anchor.insertAdjacentHTML('beforebegin', fig); else minute.insertAdjacentHTML('beforeend', fig);
  });
  wrap('checkout', function (root) {
    var summary = root.querySelector('.p2-co-sum'); if (!summary) return;
    fold(summary, 'e6-checkout-summary', 'e6-checkout-summary-body', '<span class="e6-cs-label"><b>Order summary</b><small data-e6-cs-count></small></span><strong class="e6-cs-total" data-e6-cs-total>Checking…</strong>');
  });
  wrap('chrome', function (root) {
    var grid = root.querySelector('.p2-foot-grid'), brand = grid && grid.querySelector('.p2-foot-brand'); if (!grid) return;
    // Contact stays in view on phones, built from the footer's own links (nothing new is stated).
    var find = function (start) { return grid.querySelector('a[href^="' + start + '"]'); };
    var ways = [['WhatsApp', find('https://wa.me')], ['Call', find('tel:')], ['Email', find('mailto:')]].filter(function (w) { return w[1]; });
    var hours = grid.querySelector('.cf-foot-hours');
    if (brand && ways.length) brand.insertAdjacentHTML('beforeend', '<div class="e6-foot-contact"><p>Talk to us</p><ul>' + ways.map(function (w) { var a = w[1], ext = a.target ? ' target="_blank" rel="noopener"' : ''; return '<li><a href="' + esc(a.getAttribute('href')) + '"' + ext + '>' + w[0] + '</a></li>'; }).join('') + '</ul>' + (hours ? '<small>' + esc(hours.textContent) + '</small>' : '') + '</div>');
    [].forEach.call(grid.children, function (col, i) {
      var h = col.querySelector('h2'); if (!h || col === brand) return;
      var id = 'e6-foot-' + i, name = h.textContent, links = document.createElement('div');
      links.className = 'e6-foot-links'; links.id = id;
      while (h.nextSibling) links.appendChild(h.nextSibling);
      col.appendChild(links); col.classList.add('e6-foot-col', 'is-closed'); col.setAttribute('data-e6-box', '');
      h.innerHTML = '<span class="e6-foot-h">' + esc(name) + '</span><button type="button" class="e6-foot-btn" data-e6-fold aria-expanded="false" aria-controls="' + id + '">' + esc(name) + CHEV + '</button>';
    });
  });

  /* ---------- Learn, Story, Contact and Help: second pass (3 Dec 2026) ----------
     The reel is one pinned stage whose bottle, colour and words follow the scroll. Its bottle is the finished
     front-of-pack picture: the turning models carry the draft label and its rear panel, so they are not used.
     Owner-approved exception to "no decorative motion in E". It is built from transitions and scroll position
     only; reduced motion and short windows get the still layout with the same words. */
  var WORD = { 'omega-3-fish-oil':'Omega-3', 'vitamin-d3-k2':'D3 + K2', 'creatine-chews':'Creatine', 'iron-bisglycinate':'Iron',
    'l-theanine':'Theanine', 'myo-d-chiro-inositol':'Inositol', 'psyllium-husk':'Psyllium' };
  var GLASS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  function canPin() { return !reduced() && window.innerHeight >= 600; }
  // o.beats: [{ id, cap, word, name, html }]. o.fallback: the still layout is the page's own markup, moved in afterwards.
  function reel(o) {
    var ids = [], first = o.beats[0];
    o.beats.forEach(function (b) { if (ids.indexOf(b.id) < 0) ids.push(b.id); });
    return '<section class="e6-reel ' + o.cls + (o.fallback ? ' has-fallback' : '') + (canPin() ? ' is-live' : '') + '" data-e6-reel aria-label="' + esc(o.label) + '" style="--cap:' + esc(first.cap) + ';--e6-beats:' + o.beats.length + '">' +
      '<div class="e6-reel-stage" data-side="a" data-beat="0">' +
      '<div class="e6-reel-top">' + (o.top || '') + '<a class="e6-reel-skip" href="' + esc(o.skip[0]) + '">' + esc(o.skip[1]) + '</a></div>' +
      '<p class="e6-reel-word" data-e6-reel-word aria-hidden="true">' + esc(first.word) + '</p>' +
      '<div class="e6-reel-discs" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<div class="e6-reel-bottles" aria-hidden="true">' + ids.map(function (id, i) {
        return '<img class="e6-reel-bottle' + (i ? '' : ' is-on') + '" data-e6-reel-bottle="' + esc(id) + '" src="/web/media/' + esc(id) + '.webp" alt="" width="715" height="1000" decoding="async"' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + '>';
      }).join('') + '</div>' +
      '<ol class="e6-reel-beats">' + o.beats.map(function (b, i) {
        return '<li class="e6-reel-beat' + (i ? '' : ' is-on') + '" data-e6-beat data-id="' + esc(b.id) + '" data-word="' + esc(b.word) + '" style="--cap:' + esc(b.cap) + '">' + b.html + '</li>';
      }).join('') + '</ol>' +
      '<div class="e6-reel-rail">' + o.beats.map(function (b, i) {
        return '<button type="button" data-e6-reel-go="' + i + '" aria-label="Show ' + esc(b.name) + ', ' + (i + 1) + ' of ' + o.beats.length + '"' + (i ? '' : ' class="is-on" aria-current="step"') + '></button>';
      }).join('') + '</div>' +
      '<p class="e6-reel-cue" aria-hidden="true"><span>Scroll</span><i></i></p>' +
      '</div>' + (o.fallback ? '<div class="e6-reel-fallback" data-e6-slot="fallback"></div>' : '') + '</section>';
  }
  function kicker(n, text) { return '<p class="e6-reel-k"><b>0' + n + '</b><span>' + text + '</span></p>'; }

  // Learn index: find a guide as you type. It only filters the cards already on the page.
  function hubFind(root) {
    var hero = root.querySelector('.p2p-learn .p2p-hero-copy'), lists = root.querySelectorAll('.p2p-guides, .p2p-articles');
    if (!hero || !lists.length) return;
    hero.insertAdjacentHTML('beforeend', '<form class="e6-find" role="search" data-e6-find novalidate><label class="sr-only" for="e6-find-q">Find a guide</label>' + GLASS +
      '<input id="e6-find-q" type="search" placeholder="Find a guide: iron, label, batch…" autocomplete="off" enterkeyhint="search"></form>' +
      '<p class="e6-chips" data-e6-find-chips><span>Try</span>' + ['Omega-3', 'Iron', 'Creatine', 'Label', 'Forms', 'Batch'].map(function (c) { return '<button type="button" data-e6-find-chip aria-pressed="false">' + c + '</button>'; }).join('') + '</p>' +
      '<p class="sr-only" role="status" data-e6-find-status></p>');
    var last = lists[lists.length - 1].closest('section');
    if (last) last.insertAdjacentHTML('afterend', '<div class="p2-wrap e6-find-none" data-e6-find-none hidden><p><b>No guide matches that.</b> Try the <a href="/learn/glossary">glossary</a>, or <a href="/contact">ask us</a>.</p><button type="button" class="p2-link" data-e6-find-clear>Show all guides</button></div>');
  }
  function find(q) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    document.querySelectorAll('#main .p2p-guides, #main .p2p-articles').forEach(function (ul) {
      var any = 0;
      [].forEach.call(ul.children, function (li) {
        var text = li.textContent.toLowerCase(), ok = words.every(function (w) { return text.indexOf(w) >= 0; });
        li.hidden = !ok; if (ok) { any++; if (words.length) li.classList.add('p2p-in'); }
      });
      ul.classList.toggle('e6-filtered', !!words.length);
      var sec = ul.closest('section'); if (sec) sec.hidden = !any; shown += any;
    });
    var page = document.querySelector('#main .p2p-learn'); if (page) page.classList.toggle('e6-finding', !!words.length);
    // Results sit below the search box: bring them into view when they would be off screen.
    var hit = words.length && document.querySelector('#main :is(.p2p-guides, .p2p-articles) > li:not([hidden])'), form = document.querySelector('[data-e6-find]');
    if (hit && form && hit.getBoundingClientRect().top > window.innerHeight - 160) window.scrollBy({ top: form.getBoundingClientRect().top - headBottom() - 16, behavior: reduced() ? 'auto' : 'smooth' });
    var none = document.querySelector('[data-e6-find-none]'), status = document.querySelector('[data-e6-find-status]');
    if (none) none.hidden = shown > 0;
    if (status) status.textContent = !words.length ? '' : shown ? shown + (shown === 1 ? ' guide' : ' guides') : 'No guide matches';
    document.querySelectorAll('[data-e6-find-chip]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.textContent.toLowerCase() === words.join(' '))); });
  }

  wrap('learn', function (root, args) {
    var article = root.querySelector('.lr-article:not(.lr-glossary)');
    if (!article) { hubFind(root); return; }
    var ps = list(args[0] || {}), p = ps.find(function (p) { return p.id === article.dataset.lrSlug; });
    var head = article.querySelector('.lr-ahead'), h1 = head && head.querySelector('h1');
    if (!p || !head || !h1) return;
    // The guide opens on its bottle: name and question, then what it is for, how much, which form, and one bottle.
    var f = FIG[p.id], n = parseInt(p.servings_per_pack, 10), days = window.BCCPacks && window.BCCPacks.days ? +window.BCCPacks.days(p) : n;
    var claim = copy(p, 'claim'), form = copy(p, 'form', true), term = TERMS[p.id], steps = [];
    if (claim) steps.push(['What it’s for', '<p class="e6-reel-h">' + nw(claim) + '</p>']);
    steps.push(['How much', '<p class="e6-reel-fig"><strong' + (f[0].length > 9 ? ' class="is-long"' : '') + '>' + esc(f[0]) + '</strong><span>' + esc(f[1]) + '</span></p><p class="e6-reel-note">One serving: ' + esc(p.serving_size) + '.</p>']);
    if (form) steps.push(['Which form', '<p class="e6-reel-h">' + nw(form) + '</p>' + (term ? '<p class="e6-reel-note"><b>' + esc(term[0]) + '.</b> ' + esc(term[1]) + '</p>' : '')]);
    steps.push(['One bottle', '<p class="e6-reel-fig"><strong' + (String(p.pack_size).length > 12 ? ' class="is-long"' : '') + '>' + esc(p.pack_size) + '</strong><span>' + (n > 0 ? n + ' servings' : '') + (n > 0 && days > 0 ? ' · ' : '') + (days > 0 ? 'lasts ' + days + ' days' : '') + '</span></p>' +
      '<p class="e6-reel-actions"><a class="p2-btn" href="#minute">Read the guide</a><a class="p2-link" href="/products/' + esc(p.id) + '">See the product</a></p>']);
    var beats = [{ name: p.name, html: '<div class="e6-reel-open" data-e6-slot="open"></div>' }].concat(steps.map(function (s, i) { return { name: s[0], html: kicker(i + 1, s[0]) + s[1] }; }));
    beats.forEach(function (b) { b.id = p.id; b.cap = p.color; b.word = WORD[p.id] || p.name; });
    head.insertAdjacentHTML('beforebegin', reel({ cls: 'e6-reel-guide', label: p.name + ' at a glance', skip: ['#minute', 'Skip to the guide'], beats: beats }));
    var stage = head.previousElementSibling, open = stage.querySelector('[data-e6-slot="open"]'), top = stage.querySelector('.e6-reel-top');
    // The page's own breadcrumb, label, name and question move in (same elements, so nothing is said twice).
    var crumbs = head.querySelector('.lr-crumbs'); if (crumbs) top.insertBefore(crumbs, top.firstChild);
    ['.lr-kicker', 'h1', '.ezl-dek'].forEach(function (s) { var el = head.querySelector(s); if (!el) return; open.appendChild(el); if (s !== '.lr-kicker' && !el.children.length) el.innerHTML = nw(el.textContent); });
    head.classList.add('e6-guide-meta');
    // The stage now carries serving, amount and bottle, so "In a minute" doesn't repeat them as a figure.
    var again = article.querySelector('.e6-guide-visual'); if (again) again.remove();
    article.insertAdjacentHTML('afterbegin', '<div class="e6-read" data-e6-read aria-hidden="true" style="--cap:' + esc(p.color) + '"><i></i></div>');
    // The other product guides, one tap away.
    var pager = '<nav class="e6-pager" aria-label="Product guides"><p class="p2-eyebrow">More product guides</p><ul>' + ps.map(function (x) {
      return '<li><a href="/learn/' + esc(x.id) + '"' + (x.id === p.id ? ' aria-current="page"' : '') + ' style="--cap:' + esc(x.color) + '"><span class="e6-pager-pic"><img src="/web/media/premium/front-' + esc(x.id) + '.webp" alt="" width="470" height="884" loading="lazy" decoding="async"></span><span class="e6-pager-name">' + nw(x.name) + '</span></a></li>';
    }).join('') + '</ul></nav>';
    var related = article.querySelector('.lr-related'), body = article.querySelector('.lr-abody');
    if (related) related.insertAdjacentHTML('beforebegin', pager); else if (body) body.insertAdjacentHTML('beforeend', pager);
  });

  // Story: the three example choices become one stage, a bottle at a time. The page's own cards stay as the still layout.
  var STORY_REEL = false; // 11 Dec 2026: Story shows its three choices as cards (redesign below); set true to bring the stage back.
  wrap('story', function (root, args) {
    if (!STORY_REEL) return;
    var sec = root.querySelector('.cf-story-choices'), ul = sec && sec.querySelector('.cf-choice-list'); if (!ul) return;
    var ps = list(args[0] || {}), beats = [];
    [].forEach.call(ul.children, function (li) {
      var a = li.querySelector('a'), h = li.querySelector('h3'), t = li.querySelector('p'), go = li.querySelector('a > span:last-child');
      var p = h && ps.find(function (p) { return p.name === h.textContent.trim(); }); if (!a || !p || !t) return;
      beats.push({ id: p.id, cap: p.color, word: WORD[p.id] || p.name, name: p.name,
        html: kicker(beats.length + 1, nw(p.name)) + '<p class="e6-reel-h">' + esc(t.textContent.trim()) + '</p><p class="e6-reel-actions"><a class="p2-btn" href="' + esc(a.getAttribute('href')) + '">' + esc(go ? go.textContent.trim() : 'Read the reasoning') + '<span class="sr-only">: ' + esc(p.name) + '</span></a></p>' });
    });
    if (beats.length < 2 || beats.length !== ul.children.length) return;
    var next = sec.nextElementSibling; if (next && !next.id) next.id = 'story-next';
    ul.insertAdjacentHTML('beforebegin', reel({ cls: 'e6-reel-story', label: 'Three example choices', fallback: true, skip: ['#' + (next ? next.id : 'main'), 'Skip the examples'], beats: beats }));
    ul.previousElementSibling.querySelector('[data-e6-slot="fallback"]').appendChild(ul);
    // The stage is full width, so it sits after the section's heading block, not inside its column.
    var stage = sec.querySelector('.e6-reel'), col = stage.parentNode; if (col !== sec) sec.appendChild(stage);
    sec.classList.add('e6-has-reel');
  });

  /* Our standard, Learn and Story, redesigned in Home's and Shop's language (owner, 11 Dec 2026): centred words,
     colour dots, white cards, two-column card grids on phones. Mostly CSS under .e6-v2; the wraps below only mark
     the page, move the page's own pieces and count name lengths. No words are added or changed. */
  function v2(root) { var page = root.matches && root.matches('.p2p') ? root : root.querySelector('.p2p'); if (page) page.classList.add('e6-v2'); return page; }
  function nameLen(root, sel) { root.querySelectorAll(sel).forEach(function (h) { h.style.setProperty('--e6-n', String(Math.max(10, h.textContent.trim().length))); }); }
  wrap('standards', function (root) {
    var page = v2(root); if (!page) return;
    var chips = page.querySelector('.p2p-hero .p2p-chips'), copyBox = page.querySelector('.p2p-hero-copy'), art = page.querySelector('.p2p-hero-art');
    if (chips && copyBox) copyBox.appendChild(chips);
    if (art) art.remove();
    nameLen(page, '.p2p-dose-n, .p2p-shelf b');
  });
  wrap('learn', function (root) {
    if (root.querySelector('.lr-article')) return;
    var page = v2(root); if (!page) return;
    nameLen(page, '.p2p-guide-copy strong');
  });
  wrap('story', function (root, args) {
    var page = v2(root); if (!page) return;
    var ps = list(args[0] || {});
    // The scientist: portrait beside his name set large, his credentials as three ruled lines (the page's own
    // words, each said once), then the page's statement.
    var prof = page.querySelector('.cf-founder-profile'), sci = prof && prof.querySelector('.cf-scientist'), words = prof && prof.querySelector('.p2p-chap-copy');
    if (sci && words) {
      var fig = sci.querySelector('figure'), cap = fig && fig.querySelector('figcaption'), role = sci.querySelector('.cf-scientist-role');
      var creds = [role && role.textContent.trim()].concat(cap ? cap.textContent.split('·').map(function (x) { return x.trim(); }) : []).filter(Boolean);
      var box = document.createElement('div'); box.className = 'e6-sci-copy';
      [].slice.call(sci.children).forEach(function (el) { if (el !== fig && el !== role) box.appendChild(el); });
      if (creds.length) { var ul = document.createElement('ul'); ul.className = 'e6-creds'; ul.innerHTML = creds.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join(''); box.appendChild(ul); if (role) role.remove(); if (cap) cap.remove(); }
      [].slice.call(words.children).forEach(function (el) { box.appendChild(el); });
      words.remove(); sci.appendChild(box); prof.classList.add('e6-sci');
    }
    // "A longer list isn't a better formula", drawn: the seven as dots, one dot for one active ingredient and two
    // for a pair. It takes the place of the placeholder product scene. The caption is the shop's own line.
    var photo = page.querySelector('.p2p-chap-in .cf-demo-product'), PAIR = { 'vitamin-d3-k2': 1, 'myo-d-chiro-inositol': 1 };
    if (photo && ps.length === 7) {
      var pairs = ps.filter(function (p) { return PAIR[p.id]; }).length;
      photo.outerHTML = '<figure class="e6-pairs"><ul>' + ps.map(function (p) {
        return '<li style="--cap:' + esc(p.color) + '"><span class="e6-pairs-dots" aria-hidden="true"><i></i>' + (PAIR[p.id] ? '<i></i>' : '') + '</span><a href="/products/' + esc(p.id) + '">' + nw(p.name) + '</a></li>';
      }).join('') + '</ul>' + (pairs === 2 ? '<figcaption>Five single ingredients. Two deliberate pairs.</figcaption>' : '') + '</figure>';
    }
    // The three choices, each led by its label figure.
    page.querySelectorAll('.cf-choice-list > li').forEach(function (li) {
      var h = li.querySelector('h3'), a = li.querySelector('a'), img = li.querySelector('img');
      var p = h && ps.find(function (p) { return p.name === h.textContent.trim(); }); if (!p || !a || !img) return;
      var f = FIG[p.id];
      img.insertAdjacentHTML('afterend', '<span class="e6-choice-fig"><b' + (f[0].length > 8 ? ' class="is-long"' : '') + '>' + esc(f[0]) + '</b><small>' + esc(f[1]) + '</small></span>');
      var pic = document.createElement('span'); pic.className = 'e6-choice-pic'; img.replaceWith(pic); pic.appendChild(img);
    });
  });

  // Contact: when we reply and when we are open, read from the page's own "Hours and replies", said up front.
  wrap('contact', function (root) {
    var h1 = root.querySelector('.su-head .su-h1'), dl = root.querySelector('#su-hours-h ~ .su-dl'); if (!h1 || !dl) return;
    var get = function (name) {
      var dt = [].find.call(dl.querySelectorAll('dt'), function (d) { return d.textContent.trim() === name; }), dd = dt && dt.nextElementSibling; if (!dd) return '';
      var c = dd.cloneNode(true); c.querySelectorAll('small, ul').forEach(function (x) { x.remove(); }); return c.textContent.replace(/\s*\(.*\)\s*$/, '').trim();
    };
    var items = [['Replies', get('Reply time')], ['Open', get('Support hours')]].filter(function (x) { return x[1] && x[1].length < 60; });
    if (items.length) h1.insertAdjacentHTML('afterend', '<ul class="e6-contact-facts">' + items.map(function (x) { return '<li><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></li>'; }).join('') + '</ul>');
  });
  // Help: common searches one tap away. Each fills the page's own search box, which finds the answers.
  wrap('help', function (root) {
    var form = root.querySelector('[data-p2p-hsearch]'); if (!form) return;
    form.insertAdjacentHTML('afterend', '<p class="e6-chips e6-help-chips"><span>Popular</span>' + ['Track my order', 'Delivery', 'Returns', 'Payment', 'Vegetarian'].map(function (c) { return '<button type="button" data-e6-help-chip>' + c + '</button>'; }).join('') + '</p>');
  });

  var reels = [], reader = null, ticking = false;
  function headBottom() { var h = document.querySelector('.p2-head'), s = document.querySelector('.p2-stripe'); return Math.round((h ? h.getBoundingClientRect().height : 0) + (s ? s.getBoundingClientRect().height : 0)); }
  function reelSetup() {
    var live = canPin(), top = headBottom();
    reels = [].map.call(document.querySelectorAll('#app [data-e6-reel]'), function (el) {
      el.classList.toggle('is-live', live); el.style.setProperty('--e6-top', top + 'px');
      return { el: el, top: top, at: -1, stage: el.querySelector('.e6-reel-stage'), beats: [].slice.call(el.querySelectorAll('[data-e6-beat]')),
        bottles: [].slice.call(el.querySelectorAll('[data-e6-reel-bottle]')), dots: [].slice.call(el.querySelectorAll('[data-e6-reel-go]')), word: el.querySelector('[data-e6-reel-word]') };
    });
    reader = document.querySelector('#app [data-e6-read]');
    if (reader) { reader.style.setProperty('--e6-top', top + 'px'); reader._body = reader.parentNode.querySelector('.lr-abody'); reader._top = top; }
    reelTick();
  }
  // A link that opens the site at a section (/learn/…#use) lands on that section, now that a stage sits above it.
  var landed = false;
  function land() {
    if (landed) return; landed = true;
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (!el || !el.closest('#main') || window.scrollY > 4) return;
    var go = function () { if (window.scrollY <= 4 && el.isConnected) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - headBottom() - 16); };
    requestAnimationFrame(go); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(go, 60); });
  }
  // Runs after each redraw; does nothing unless the page's reels changed.
  function reelScan() {
    var els = document.querySelectorAll('#app [data-e6-reel]'), read = document.querySelector('#app [data-e6-read]');
    if (read === reader && els.length === reels.length && [].every.call(els, function (el, i) { return reels[i].el === el; })) return;
    reelSetup(); if (els.length) land();
  }
  function reelTick() {
    ticking = false;
    var pinned = false;
    reels.forEach(function (r) {
      if (!r.el.isConnected || !r.el.classList.contains('is-live')) return;
      var box = r.el.getBoundingClientRect(), travel = r.el.offsetHeight - r.stage.offsetHeight, p = travel > 0 ? Math.min(1, Math.max(0, (r.top - box.top) / travel)) : 0;
      if (box.top < window.innerHeight * .5 && box.bottom > window.innerHeight * .6) pinned = true;
      var n = r.beats.length, i = Math.min(n - 1, Math.floor(p * n));
      r.stage.style.setProperty('--p', p.toFixed(4)); r.stage.style.setProperty('--q', (p * n - i).toFixed(3));
      if (i === r.at) return; r.at = i;
      var beat = r.beats[i];
      r.beats.forEach(function (b, k) { b.classList.toggle('is-on', k === i); b.classList.toggle('is-past', k < i); });
      r.dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); d.classList.toggle('is-past', k < i); if (k === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
      r.bottles.forEach(function (b) { b.classList.toggle('is-on', b.dataset.e6ReelBottle === beat.dataset.id); });
      r.el.style.setProperty('--cap', beat.style.getPropertyValue('--cap'));
      if (r.word && r.word.textContent !== beat.dataset.word) r.word.textContent = beat.dataset.word;
      r.stage.dataset.side = i % 2 ? 'b' : 'a'; r.stage.dataset.beat = String(i);
    });
    // While a stage fills a phone screen, the assistant's launcher steps aside (it comes back after).
    document.body.classList.toggle('e6-pinned', pinned);
    if (reader && reader.isConnected && reader._body) {
      var box = reader._body.getBoundingClientRect(), span = box.height - window.innerHeight * .5;
      reader.style.setProperty('--r', (span > 0 ? Math.min(1, Math.max(0, (reader._top - box.top) / span)) : 0).toFixed(4));
      reader.classList.toggle('is-on', box.top < reader._top + 8 && box.bottom > reader._top);
    }
  }
  function reelGo(r, i, smooth) {
    var travel = r.el.offsetHeight - r.stage.offsetHeight;
    window.scrollTo({ top: r.el.getBoundingClientRect().top + window.scrollY - r.top + travel * (i + .5) / r.beats.length, behavior: smooth && !reduced() ? 'smooth' : 'auto' });
  }
  var resized = 0;
  if (window.addEventListener) {
    window.addEventListener('scroll', function () { if (ticking || (!reels.length && !reader)) return; ticking = true; requestAnimationFrame(reelTick); }, { passive: true });
    window.addEventListener('resize', function () { clearTimeout(resized); resized = setTimeout(function () { if (on() && (reels.length || reader)) reelSetup(); }, 150); });
  }
  document.addEventListener('click', function (e) {
    if (!on() || !e.target.closest) return;
    var go = e.target.closest('[data-e6-reel-go]');
    if (go) { var r = reels.find(function (r) { return r.dots.indexOf(go) >= 0; }); if (r) reelGo(r, +go.dataset.e6ReelGo, true); return; }
    var chip = e.target.closest('[data-e6-find-chip]'), q = document.getElementById('e6-find-q');
    if (chip && q) { q.value = chip.getAttribute('aria-pressed') === 'true' ? '' : chip.textContent; find(q.value); return; }
    if (e.target.closest('[data-e6-find-clear]') && q) { q.value = ''; find(''); q.focus(); return; }
    var help = e.target.closest('[data-e6-help-chip]'), hq = document.getElementById('p2p-hq');
    if (help && hq) { hq.value = help.textContent; hq.dispatchEvent(new Event('input', { bubbles: true })); hq.focus(); }
  });
  document.addEventListener('input', function (e) { if (on() && e.target.id === 'e6-find-q') find(e.target.value); });
  document.addEventListener('submit', function (e) { if (on() && e.target.closest && e.target.closest('[data-e6-find]')) e.preventDefault(); }, true);
  // A step that takes keyboard focus while it is out of view is brought into view first.
  document.addEventListener('focusin', function (e) {
    if (!on() || !e.target.closest) return;
    var beat = e.target.closest('[data-e6-beat]'); if (!beat || beat.classList.contains('is-on')) return;
    var r = reels.find(function (r) { return r.beats.indexOf(beat) >= 0; });
    if (r && r.el.classList.contains('is-live')) reelGo(r, r.beats.indexOf(beat), false);
  });

  // Enrich shared search markup after it redraws; the original search still decides matches.
  function searchDress() {
    document.querySelectorAll('#main .x-search .x-results[aria-labelledby="r-p"] a, #main .x-search .x-results[aria-labelledby="r-b"] a').forEach(function (a) {
      if (a.dataset.e6Search) return;
      var name = a.querySelector('strong'), p = products.find(function (p) { return name && name.textContent === p.name; });
      if (!p) return; a.dataset.e6Search = '1'; a.classList.add('e6-search-product');
      a.insertAdjacentHTML('afterbegin', '<span class="e6-search-pic" style="--cap:' + esc(p.color) + '"><img src="/web/media/premium/front-' + esc(p.id) + '.webp" alt="" width="70" height="100" loading="lazy"></span>');
      var old = a.querySelector('.x-row-cap, .x-row-art, .x-row-media, .x-row-dot'); if (old) old.remove();
      a.insertAdjacentHTML('beforeend', '<small class="e6-search-claim">' + esc(copy(p, 'claim')) + '</small>');
    });
  }
  // Home hero (11 Dec 2026): Content Focus's seven dots, drawn big. Each dot learns whether its name reads better in
  // white or ink, and the lines under the row say what the featured product is for and what is in it.
  function heroDark(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return false;
    var v = [0, 2, 4].map(function (k) { var c = parseInt(m[1].substr(k, 2), 16) / 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });
    var l = .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
    return 1.05 / (l + .05) > (l + .05) / .0595;
  }
  // The hero is fitted to the window below the site header. The local preview's design bar above the header is temporary
  // and is left out of the sum, so header + hero + strip is exactly one window tall (see the wide-screen rules in the CSS).
  function heroFit() {
    var hero = document.querySelector('.p2-hero2c'), head = document.querySelector('header'); if (!hero || !head || !on()) return;
    // Header top to hero top, measured in the page's own layout (the header is sticky, so only while it is not stuck).
    var ht = head.getBoundingClientRect().top, over = hero.getBoundingClientRect().top - ht;
    if (window.scrollY < 1 || ht > 0) heroFit.over = over;
    var fit = Math.max(360, Math.round(window.innerHeight - (heroFit.over == null ? head.offsetHeight : heroFit.over))) + 'px';
    if (hero.style.getPropertyValue('--e6-fit') !== fit) hero.style.setProperty('--e6-fit', fit);
  }
  if (typeof window.addEventListener === 'function') window.addEventListener('resize', function () { if (on()) requestAnimationFrame(heroFit); });
  function heroDress() {
    var caps = document.querySelector('.p2-hero2c .p2-hc-caps'); if (!caps) return;
    heroFit();
    if (!caps.e6Done) { caps.e6Done = true; caps.querySelectorAll('[data-p2-pick]').forEach(function (b) { b.classList.toggle('is-dark', heroDark(b.dataset.color)); }); }
    var active = caps.querySelector('.is-on'), now = caps.parentNode.querySelector('.p2-hc-now'); if (!active || !now) return;
    var p = products.find(function (p) { return p.id === active.dataset.id; }), small = now.querySelector('small'), claim = now.querySelector('.cf-hc-claim'); if (!p) return;
    if (!claim && small) { claim = document.createElement('em'); claim.className = 'cf-hc-claim'; now.insertBefore(claim, small); }
    var text = copy(p, 'claim'); if (claim && claim.textContent !== text) claim.textContent = text;
  }
  // Nothing in the hero changes by itself: a dot opens while it is pointed at or focused (CSS). On a touch screen there is
  // no pointing, so the first tap opens a dot (.e6-open) and tells the engine to show its lines, a second tap follows its
  // link, and a tap anywhere else closes it.
  document.addEventListener('click', function (e) {
    if (!on() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !e.target.closest) return;
    var pick = e.target.closest('.p2-hero2c.is-show [data-p2-pick]'), open = document.querySelector('.p2-hero2c [data-p2-pick].e6-open');
    var touch = e.pointerType ? e.pointerType !== 'mouse' : !!(window.matchMedia && window.matchMedia('(hover: none)').matches);
    if (open && open !== pick) { open.classList.remove('e6-open'); open.dispatchEvent(new FocusEvent('blur')); }
    if (!pick || !touch || pick.classList.contains('e6-open')) return;
    e.preventDefault(); e.stopPropagation();
    pick.classList.add('e6-open'); pick.dispatchEvent(new FocusEvent('focus'));
  }, true);
  // The closed summary always carries the current total and item count.
  function checkoutDress() {
    var box = document.querySelector('.e6-checkout-summary'); if (!box) return;
    var total = box.querySelector('.p2-co-row.is-total span:last-child'), out = box.querySelector('[data-e6-cs-total]'), count = box.querySelector('[data-e6-cs-count]'), n = 0;
    var text = total ? total.textContent : 'Checking…'; if (out && out.textContent !== text) out.textContent = text;
    box.querySelectorAll('.p2-co-qty').forEach(function (q) { n += parseInt(q.textContent, 10) || 0; });
    var items = n ? n + (n === 1 ? ' item' : ' items') : ''; if (count && count.textContent !== items) count.textContent = items;
  }

  document.addEventListener('click', function (e) {
    if (!on() || !e.target.closest) return;
    var tab = e.target.closest('[data-e6-tab]'); if (tab) { pick(tab, false); return; }
    var b = e.target.closest('[data-e6-preview]');
    if (b) { var tile = b.closest('.p2-tile'), show = !tile.classList.contains('e6-previewing'); tile.classList.toggle('e6-previewing', show);
      b.querySelector('span').textContent = show ? 'Bottle' : 'Detail'; b.setAttribute('aria-label', (show ? 'Show the bottle of ' : 'Show a detail picture of ') + b.dataset.e6Name); return; }
    var f = e.target.closest('[data-e6-fold]');
    if (f) { var box = f.closest('[data-e6-box]'), open = f.getAttribute('aria-expanded') !== 'true'; f.setAttribute('aria-expanded', String(open)); if (box) box.classList.toggle('is-closed', !open); return; }
    // A contents link closes the phone contents list behind it.
    var jump = e.target.closest('.e6-guide-toc a');
    if (jump) { var tocBox = jump.closest('[data-e6-box]'), btn = tocBox && tocBox.querySelector('[data-e6-fold]'); if (btn) { btn.setAttribute('aria-expanded', 'false'); tocBox.classList.add('is-closed'); } return; }
  });
  document.addEventListener('keydown', function (e) {
    if (!on() || !e.target.closest) return;
    var tab = e.target.closest('[data-e6-tab]'); if (!tab) return;
    var tabs = [].slice.call(tab.parentNode.querySelectorAll('[data-e6-tab]')), i = tabs.indexOf(tab), to = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = tabs.length - 1;
    if (to < 0) return; e.preventDefault(); pick(tabs[to], true);
  });
  var app = document.getElementById('app'), scheduled = false;
  if (app) new MutationObserver(function () {
    if (scheduled) return; scheduled = true;
    requestAnimationFrame(function () { scheduled = false; if (!on()) return; searchDress(); heroDress(); checkoutDress(); reelScan(); improvementsScan(); });
  }).observe(app, { childList:true, subtree:true, attributes:true, attributeFilter:['class'] });
})();

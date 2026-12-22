/* Body Café Co. — Operations (Variant E).
   Calm admin built on the storefront's paper, indigo and lilac. Every mutation goes to an authenticated server
   endpoint and applies directly: there is no approval queue. Lot reports live in lots-ops.js. */
(() => {
  'use strict';

  /* ---------------------------------------------------------------- helpers */
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => Number(v) || 0;
  const fmt = n => num(n).toLocaleString('en-IN');
  const cash = n => (num(n) < 0 ? '−₹' : '₹') + Math.abs(Math.round(num(n))).toLocaleString('en-IN');
  const TZ = 'Asia/Kolkata';
  const when = n => n ? new Date(n * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }) : '—';
  const day = n => n ? new Date(n * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }) : '—';
  const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const lines = v => h(v).replace(/\n/g, '<br>');
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  const A = () => window.BCCApp;
  const q = () => new URLSearchParams(location.search);
  let uid = 0;
  const nid = p => 'op-' + (p || 'f') + '-' + (++uid);
  const DAY = 86400;

  const NAV = [
    ['', [['overview', 'Overview', '◉']]],
    ['Sell', [['orders', 'Orders', '▤'], ['sales', 'Sales', '↗']]],
    ['Catalogue', [['products', 'Products', '◇'], ['inventory', 'Inventory', '▦'], ['lots', 'Lot reports', '▧']]],
    ['Customers', [['cases', 'Support & safety', '♡'], ['reviews', 'Reviews & questions', '☆'], ['soon', 'Coming soon sign-ups', '✉'], ['testers', 'Tester feedback', '✎'], ['events', 'Page events', '◔']]],
    ['Settings', [['channels', 'Channels', '⇄'], ['delivery', 'Delivery charges', '₹'], ['flags', 'Feature flags', '⚑']]],
  ];
  const TABS = NAV.flatMap(g => g[1]);

  let records = null, dirty = false;
  const productName = id => records?.products.find(p => p.id === id)?.name || id;

  /* ---------------------------------------------------------------- UI primitives */
  const button = (text, action, id = '', cls = '', attrs = '') => `<button type="button" class="op-btn ${cls}" data-op="${action}" data-id="${h(id)}" ${attrs}>${h(text)}</button>`;
  const link = (text, url, cls = '', attrs = '') => `<a class="op-btn ${cls}" href="${h(url)}" ${attrs}>${h(text)}</a>`;
  const TONE = {
    success: ['published', 'released', 'delivered', 'enabled', 'captured', 'resolved', 'live', 'connected', 'receive', 'received', 'opening'],
    info: ['paid', 'packing', 'shipped', 'investigating', 'reserve', 'reserved', 'allocate', 'ship'],
    warning: ['pending', 'quarantined', 'hidden', 'paused', 'draft', 'open', 'escalated', 'low', 'expiring', 'count_correction', 'unpublished', 'not_connected'],
    danger: ['cancelled', 'expired', 'rejected', 'withdrawn', 'damage', 'damaged', 'write_off', 'refund', 'refunded', 'safety'],
  };
  // The default parcel for every order, kept in step with SMALL_BOX / BASE_GRAMS in app/shipping.py and shipping.js.
  const STD_PARCEL = { weight_g: 500, length: 11, width: 7, height: 4 };
  const toneOf = t => { const k = String(t).toLowerCase().replace(/[\s-]+/g, '_'); return Object.keys(TONE).find(x => TONE[x].includes(k)) || 'neutral'; };
  const tag = (text, tone) => `<span class="op-tag op-tag-${tone || toneOf(text)}">${h(String(text).replaceAll('_', ' '))}</span>`;
  const empty = (title, text, action = '') => `<div class="op-empty"><h2>${h(title)}</h2><p>${h(text)}</p>${action}</div>`;
  const notice = (text, tone = '') => `<div class="op-notice ${tone ? 'op-notice-' + tone : ''}">${text}</div>`;
  const helpEl = (id, text) => text ? `<small class="op-help" id="${id}-h">${text}</small>` : '';
  const desc = (id, text) => text ? ` aria-describedby="${id}-h"` : '';
  const reqMark = r => r ? ' <b class="op-req">Required</b>' : '';
  function field({ name, label, value = '', type = 'text', attrs = '', help = '', wide = false, required = false, id }) {
    id = id || nid(name);
    return `<div class="op-field${wide ? ' op-wide' : ''}"><label for="${id}">${h(label)}${reqMark(required)}</label><input id="${id}" name="${h(name)}" type="${type}" value="${h(value)}" ${required ? 'required' : ''} ${attrs}${desc(id, help)}>${helpEl(id, help)}</div>`;
  }
  function area({ name, label, value = '', rows = 3, attrs = '', help = '', wide = true, required = false, id }) {
    id = id || nid(name);
    return `<div class="op-field${wide ? ' op-wide' : ''}"><label for="${id}">${h(label)}${reqMark(required)}</label><textarea id="${id}" name="${h(name)}" rows="${rows}" ${required ? 'required' : ''} ${attrs}${desc(id, help)}>${h(value)}</textarea>${helpEl(id, help)}</div>`;
  }
  function select({ name, label, items, value = '', attrs = '', help = '', wide = false, id }) {
    id = id || nid(name);
    return `<div class="op-field${wide ? ' op-wide' : ''}"><label for="${id}">${h(label)}</label><select id="${id}" name="${h(name)}" ${attrs}${desc(id, help)}>${items.map(([v, t]) => `<option value="${h(v)}" ${String(v) === String(value) ? 'selected' : ''}>${h(t)}</option>`).join('')}</select>${helpEl(id, help)}</div>`;
  }
  const formEnd = (text = 'Save changes', cls = 'op-primary') => `<div class="op-error" role="alert"></div><div class="op-form-actions"><button class="op-btn ${cls}" type="submit">${h(text)}</button></div>`;
  function metrics(items) {
    return `<div class="op-metrics">${items.map(([label, value, sub, tone]) => `<article class="${tone ? 'op-metric-' + tone : ''}"><p>${h(label)}</p><strong>${h(value)}</strong>${sub ? `<small>${h(sub)}</small>` : ''}</article>`).join('')}</div>`;
  }
  /* headers: strings, or [text, 'num'] for right-aligned numbers. */
  function table(headers, rows, opts = {}) {
    if (!rows.length) return opts.emptyHTML || empty(opts.emptyTitle || 'Nothing here yet', opts.emptyText || 'Records will appear here as they are created.');
    const key = opts.pageKey || 'page', size = opts.size || 40;
    const pages = Math.ceil(rows.length / size), active = Math.min(Math.max(1, Number(q().get(key)) || 1), pages);
    const href = p => { const u = new URL(location.href); u.searchParams.set(key, p); return u.pathname + u.search; };
    const cls = headers.map(x => Array.isArray(x) && x[1] === 'num' ? ' class="op-num"' : '');
    const labels = headers.map(x => h((Array.isArray(x) ? x[0] : x).replace(/<[^>]*>/g, '')));
    const start = (active - 1) * size;
    return `<div class="op-table-wrap${opts.cards ? ' op-cards' : ''}"><table class="op-table">${opts.caption ? `<caption class="sr-only">${h(opts.caption)}</caption>` : ''}<thead><tr>${headers.map((x, i) => `<th scope="col"${cls[i]}>${Array.isArray(x) ? x[0] : x}</th>`).join('')}</tr></thead><tbody>${rows.slice(start, start + size).map((r, n) => { const to = opts.hrefs?.[start + n]; return `<tr${to ? ` class="op-row-link" data-href="${h(to)}"` : ''}>${r.map((c, i) => `<td${cls[i]}${labels[i] ? ` data-label="${labels[i]}"` : ''}>${c}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>${pages > 1 ? `<nav class="op-pagination" aria-label="Pages"><span>Page ${active} of ${pages}</span><div>${active > 1 ? link('← Previous', href(active - 1)) : ''}${active < pages ? link('Next →', href(active + 1)) : ''}</div></nav>` : ''}`;
  }
  function filtered(list, text = r => JSON.stringify(r)) {
    const search = (q().get('q') || '').trim().toLowerCase(), status = q().get('status') || '';
    return list.filter(r => (!search || String(text(r)).toLowerCase().includes(search)) && (!status || r.state === status));
  }
  /* Search + status filter. `extra` adds fields; `clear` lists the query keys this form owns. */
  function tools({ statuses = [], extra = '', clear = 'q,status,page', exportable = true, placeholder = 'Search', keep = '', clearHref = location.pathname } = {}) {
    const dirty = clear.split(',').some(k => q().get(k));
    return `<form class="op-tools" data-op-form="filter" data-clear="${clear}" role="search">${keep}<div class="op-field op-tools-search"><label for="op-q" class="sr-only">Search</label><input id="op-q" name="q" type="search" placeholder="${h(placeholder)}" value="${h(q().get('q') || '')}" autocomplete="off" data-live-search></div>${statuses.length ? select({ name: 'status', label: 'Status', items: [['', 'All statuses'], ...statuses.map(s => [s, s.replaceAll('_', ' ')])], value: q().get('status') || '', id: 'op-status', attrs: 'data-auto-submit' }) : ''}${extra}<div class="op-tools-actions"><button class="op-btn op-primary sr-only" type="submit" tabindex="-1">Search</button>${dirty ? link('Clear', clearHref, 'op-quiet') : ''}${exportable ? button('Export CSV', 'export', '', 'op-quiet') : ''}</div></form>`;
  }
  function downloadCSV(name, headers, rows) {
    const cell = v => { let t = v != null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''); if (/^[=+@\-\t\r]/.test(t)) t = "'" + t; return '"' + t.replaceAll('"', '""') + '"'; };
    const text = [headers.map(cell).join(','), ...rows.map(r => r.map(cell).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
    /* Detached on purpose: the app's link router listens on document and would treat the same-origin blob link as navigation. */
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------------------------------------------------------------- sign-in */
  function login() {
    return `<main id="main" tabindex="-1" class="op-login"><div class="op-login-story"><a href="/?design=e"><img src="/web/media/brand-horizontal.svg" alt="Body Café Co."></a><span class="op-eyebrow">Operations</span><h1>A little order.<br>A lot of care.</h1><p>Products, stock, orders and lot reports in one calm place.</p></div><div class="op-login-panel"><div><span class="op-eyebrow">Welcome back</span><h2>Sign in</h2><p>${window.BCCConnectedHosted ? 'Use your online store admin account.' : 'Use your local store admin account. Your online admin password may be different.'}</p><form data-op-form="login">${field({ name: 'username', label: 'Username', attrs: 'autocomplete="username"', required: true })}${field({ name: 'password', label: 'Password', type: 'password', attrs: 'autocomplete="current-password"', required: true })}${formEnd('Sign in')}</form>${link('View storefront ↗', '/?design=e', 'op-quiet')}</div></div></main>`;
  }

  /* ---------------------------------------------------------------- inventory model */
  function batchView(b) {
    const now = Date.now() / 1000, meta = b.meta || {};
    const expired = !!b.expiry && b.expiry < now;
    const reserved = num(b.reserved), available = num(b.available);
    const onHand = b.on_hand != null ? num(b.on_hand) : available + reserved;
    const sellable = b.sellable != null ? num(b.sellable) : (b.state === 'released' && !expired ? available : 0);
    const held = Math.max(0, onHand - reserved - sellable);
    const setThreshold = meta.low_stock_threshold != null && meta.low_stock_threshold !== '';
    const threshold = setThreshold ? num(meta.low_stock_threshold) : 5;
    const low = b.state === 'released' && !expired && sellable <= threshold;
    const expiring = !expired && !!b.expiry && b.expiry < now + 60 * DAY;
    return { b, expired, reserved, available, onHand, sellable, held, threshold, setThreshold, low, expiring,
      heldReason: b.state === 'quarantined' ? 'Quarantined' : expired ? 'Expired' : held ? 'Not sellable' : '',
      damaged: num(b.damaged ?? meta.damaged), returned: num(meta.returned_pending), location: meta.location || 'Main warehouse',
      status: expired ? 'expired' : b.state };
  }
  function invSummary(o) {
    const views = o.batches.map(batchView);
    const s = o.inventory_summary || {};
    const sum = f => views.reduce((n, v) => n + f(v), 0);
    return {
      on_hand: s.on_hand ?? sum(v => v.onHand), available: s.available ?? sum(v => v.sellable), reserved: s.reserved ?? sum(v => v.reserved),
      quarantined: s.quarantined ?? sum(v => v.b.state === 'quarantined' ? v.held : 0), expired: s.expired ?? sum(v => v.expired ? v.held : 0),
      damaged: s.damaged ?? sum(v => v.damaged), low_stock_batches: s.low_stock_batches ?? views.filter(v => v.low).length,
      expiring_batches: s.expiring_batches ?? views.filter(v => v.expiring).length,
    };
  }

  /* ---------------------------------------------------------------- overview */
  function overview(o) {
    const toFulfil = o.orders.filter(x => ['paid', 'packing'].includes(x.state));
    const open = o.cases.filter(x => x.state !== 'resolved'), safety = open.filter(c => c.kind === 'safety');
    const inv = invSummary(o), drafts = o.products.filter(p => p.draft);
    const attention = [
      ['Orders to ship', toFulfil.length, '/ops/orders?view=ship'],
      ['Open safety cases', safety.length, '/ops/cases?status=open'],
      ['Low-stock batches', inv.low_stock_batches, '/ops/inventory?alert=low'],
      ['Batches expiring within 60 days', inv.expiring_batches, '/ops/inventory?alert=expiring'],
      ['Quarantined batches', o.batches.filter(b => b.state === 'quarantined').length, '/ops/inventory?status=quarantined'],
      ['Products with unpublished changes', drafts.length, '/ops/products?status=draft'],
    ];
    const recent = [...o.orders].sort((a, b) => b.created - a.created).slice(0, 6);
    return metrics([
      ['Orders to ship', fmt(toFulfil.length), 'Paid, waiting for the courier'],
      ['Open cases', fmt(open.length), safety.length ? `${safety.length} safety priority` : 'No safety cases open', safety.length ? 'warning' : ''],
      ['Available units', fmt(inv.available), `${fmt(inv.reserved)} reserved · ${fmt(inv.quarantined)} quarantined`],
      ['Stock alerts', fmt(inv.low_stock_batches + inv.expiring_batches), `${inv.low_stock_batches} low · ${inv.expiring_batches} expiring`, inv.low_stock_batches + inv.expiring_batches ? 'warning' : ''],
    ]) + `<div class="op-two"><section class="op-card" aria-labelledby="att-t"><div class="op-card-title"><h2 id="att-t">Needs attention</h2></div><ul class="op-attention">${attention.map(([l, n, u]) => `<li><a href="${u}"><span>${h(l)}</span><strong class="${n ? 'is-on' : ''}">${fmt(n)}</strong></a></li>`).join('')}</ul></section><section class="op-card" aria-labelledby="ro-t"><div class="op-card-title"><h2 id="ro-t">Recent orders</h2>${link('All orders', '/ops/orders', 'op-small')}</div>${recent.length ? `<ul class="op-list">${recent.map(x => `<li><a href="/ops/orders?order=${encodeURIComponent(x.id)}"><span><strong>${h(x.id)}</strong><small>${h(x.contact?.name || '')} · ${when(x.created)}</small></span><span class="op-list-end">${tag(x.state)}<b>${cash(x.total)}</b></span></a></li>`).join('')}</ul>` : '<p class="op-muted">No orders yet.</p>'}</section></div><div class="op-quicklinks">${link('＋ Add batch', '/ops/inventory?new=1')}${link('View sales', '/ops/sales')}${link('Lot reports', '/ops/lots')}</div>`;
  }

  /* ---------------------------------------------------------------- products */
  const DEFAULT_IMG = ['iron-bisglycinate', 'l-theanine', 'vitamin-d3-k2', 'omega-3-fish-oil', 'myo-d-chiro-inositol', 'creatine-chews', 'psyllium-husk'];
  const F = (name, label, o = {}) => ({ name, label, max: 3000, rows: 3, type: 'area', ...o });
  const AWAIT = 'Leave blank to show “Awaiting approved label”.';
  const SECTIONS = [
    { id: 'essentials', label: 'Essentials', intro: 'Name, identifiers, price and the purchase panel at the top of the product page.' },
    { id: 'editorial', label: 'Variant E copy', intro: 'Copy shown on the Variant E product page and homepage.', fields: [
      F('headline', 'Product headline', {max:300}), F('product_intro', 'Product introduction', {max:6000}),
      F('form_description', 'Ingredient form', {max:3000}), F('why_this_form', 'Why this form', {max:6000}),
      F('product_story', 'Product story', {max:10000,rows:8}), F('quality_summary', 'How we check it', {max:6000}),
      F('quality_note', 'Quality document note', {max:3000}), F('keep_in_mind', 'Keep in mind', {max:3000}), F('detail_title', 'Defining detail heading', {max:300}), F('segment_name', 'Super Sevens name', {max:160}), F('segment_description', 'Super Sevens description', {max:3000}), F('home_highlight', 'Homepage highlight', {max:100,help:'At most four words.'}) ] },
    // 16 Nov 2026: the copy the Part 2 · Content Focus product page shows (web/content-focus-e.js reads these fields).
    { id: 'focus', label: 'Content Focus copy', intro: 'Copy on the Part 2 · Content Focus product page: “What it’s for”, the Description and “At a glance”. A blank field hides that piece.', fields: [
      F('cf_claim', 'What it’s for', {max:300,type:'text',help:'The front-label key benefit only, as one sentence.'}),
      F('cf_facts', 'Amount line', {max:600,rows:2,help:'Under “What it’s for”: the label amounts behind it.'}),
      F('cf_headline', 'Description headline', {max:300,type:'text',help:'Also the product’s line on the range, Learn and Our standard pages.'}),
      F('cf_support', 'Description opening line'), F('cf_ingredient', 'Why this ingredient?'), F('cf_form', 'Why this form?'),
      F('cf_amount', 'Why this amount?'), F('cf_decision', 'The decision'),
      F('cf_points', 'At a glance', {help:'One point per line. “One bottle lasts … days” is added from Servings per pack.'}) ] },
    { id: 'label', label: 'Pack & supplement facts', intro: 'Edit the printed pack details, timing and supplement facts displayed on Variant E.' },
    // 16 Nov 2026: Variant E product pages follow this list (web/gallery-e.js); the listing set is only its fallback.
    { id: 'images', label: 'Images', intro: 'Website order is the order below. The product page gallery shows the images marked “Show on website”, in this order. Image 1 is also the product card picture on Part 1’s shop page and the archived designs. Changes go live when you publish.' },
    { id: 'overview', label: 'Overview', intro: 'Product page section 2 · Overview.', fields: [
      F('description', 'Product description', { max: 6000, rows: 6, help: 'Opening paragraph of the Overview.' }),
      F('purpose', 'Purpose statement', { max: 1500, help: 'Approved purpose wording. Leave blank to keep the “no purpose supplied” note.' }) ] },
    { id: 'ingredients', label: 'Ingredients & label', intro: 'Product page section 3 · Ingredients and product facts.', fields: [
      F('ingredients', 'Ingredients and forms', { max: 4000, rows: 4, help: 'Complete list with each ingredient’s form. The first item (before “;”) is the ingredient in view.' }),
      F('amount_per_serving', 'Amount per serving', { help: AWAIT }),
      F('serving_size', 'Serving size', { type: 'text', help: AWAIT }),
      F('servings_per_pack', 'Servings per pack', { type: 'text', help: AWAIT }),
      F('other_ingredients', 'Other ingredients / shell or chew base', { help: AWAIT }),
      F('flavour_sweeteners', 'Flavour and sweeteners', { help: 'Only for flavoured formats.' }),
      F('nutrition_information', 'Nutrition information', { rows: 4, help: AWAIT }),
      F('allergens', 'Allergens', { max: 1500, help: 'Shown in Ingredients and in How to use.' }),
      F('dietary_suitability', 'Dietary suitability', { help: AWAIT }),
      F('manufacturer_details', 'Manufacturer and licence details', { help: AWAIT }),
      F('ingredient_note', 'Reading this ingredient', { max: 4000, rows: 4, help: 'Side note under Ingredients. Its sources are set under FAQs & sources.' }),
      F('label_checklist', 'What the approved label will state', { rows: 4, help: 'One item per line.' }),
      F('rear_label_note', 'Rear label note', { help: 'Shown beside the label checklist.' }) ] },
    { id: 'use', label: 'How to use', intro: 'Product page section 4 · How to use and cautions.', fields: [
      F('directions', 'Recommended use', { help: 'From the approved label. Leave blank to keep the “no dose suggested” note.' }),
      F('preparation', 'Preparation', { help: AWAIT }),
      F('age_guidance', 'Age', { type: 'text', help: 'Leave blank to show the 18+ purchase note.' }),
      F('suitability', 'Suitability', { help: AWAIT }),
      F('warnings', 'Cautions and interactions', { rows: 4 }),
      F('storage', 'Storage', { max: 1500 }),
      F('ingredient_checks', 'What to check on the label', { rows: 4, help: 'One per line, written as: Title | explanation' }) ] },
    { id: 'quality', label: 'Quality & sourcing', intro: 'Product page section 5 · Quality, sourcing and lot report. Blank fields show “Not yet published”.', fields: [
      F('ingredient_sourcing', 'Ingredient sourcing'), F('manufacturer', 'Manufacturer', { type: 'text' }), F('testing_performed', 'Testing performed'),
      F('supporting_documents', 'Supporting documents'), F('certifications', 'Certifications', { help: 'Blank shows “None claimed”.' }) ] },
    { id: 'faqs', label: 'FAQs & sources', intro: 'Common questions (section 7) and the sources listed under “Reading this ingredient”. Customer questions and reviews stay in Reviews & questions.' },
    { id: 'related', label: 'Related & search', intro: 'Other products to explore (section 8) and search-engine text.' },
  ];
  const SCALARS = ['id', 'sku', 'name', 'subtitle', 'category', 'format', 'pack_size', 'color', 'seo_title', 'seo_description', ...SECTIONS.flatMap(s => (s.fields || []).map(f => f.name))];

  function normGallery(p, saved) {
    let g = Array.isArray(p.gallery) ? p.gallery : [];
    if (!Array.isArray(p.gallery) && saved && DEFAULT_IMG.includes(p.id)) g = window.BCCPDP.defaultImages(p, {design:'e'});
    return g.map(x => ({ ...x, alt: x.alt || '', label: x.label || '', caption: x.caption || '', visible: x.visible !== false }));
  }
  const visibleImages = g => (g || []).filter(x => x.visible !== false);
  function galleryRole(pos) { return pos === 1 ? 'Primary card image' : 'Product page gallery'; }
  function galleryRows(gallery) {
    let pos = 0;
    const shown = visibleImages(gallery).length;
    const rows = gallery.map((g, i) => {
      const visible = g.visible !== false, n = visible ? ++pos : 0, id = nid('img');
      return `<li class="op-media-row${visible ? '' : ' is-hidden'}" data-gallery-row data-meta="${h(JSON.stringify(g))}"><div class="op-media-pos" aria-hidden="true">${visible ? n : '–'}</div><img src="${h(g.src)}" alt="" loading="lazy"><div class="op-media-fields"><p class="op-media-role"><strong>${visible ? 'Website image ' + n : 'Hidden'}</strong> · ${visible ? galleryRole(n) : 'kept in admin, not shown on the website'}</p><div class="op-form-grid">${field({ name: '', label: 'Alt text', value: g.alt, attrs: 'data-g="alt" maxlength="300"', required: true, id: id + '-alt', help: 'Describe the image for screen readers.' })}${field({ name: '', label: 'Label', value: g.label, attrs: 'data-g="label" maxlength="120"', id: id + '-label', help: 'Short name, e.g. “Front of the bottle”.' })}${field({ name: '', label: 'Caption', value: g.caption, attrs: 'data-g="caption" maxlength="300"', wide: true, id: id + '-cap', help: 'Shown under the image on the product page.' })}</div></div><div class="op-media-controls" role="group" aria-label="Image ${i + 1} controls"><label class="op-switch"><input type="checkbox" data-g="visible" data-gallery-visible ${visible ? 'checked' : ''}><span>Show on website</span></label>${button('Move up', 'image-up', i, 'op-small', `aria-label="Move image ${i + 1} up" ${i === 0 ? 'disabled' : ''}`)}${button('Move down', 'image-down', i, 'op-small', `aria-label="Move image ${i + 1} down" ${i === gallery.length - 1 ? 'disabled' : ''}`)}${button('Make image 1', 'image-first', i, 'op-small', `${visible && n === 1 ? 'disabled' : ''}`)}${button('Remove', 'image-remove', i, 'op-small op-danger', `aria-label="Remove image ${i + 1}"`)}</div></li>`;
    }).join('');
    return `<p class="op-gallery-summary" role="status">${shown} shown on the website · ${gallery.length - shown} hidden · ${gallery.length} of 30</p>${shown ? '' : notice('<strong>No visible image.</strong> Publishing needs at least one image shown on the website.', 'warning')}<ol class="op-media-list">${rows}</ol>`;
  }
  function galleryFromForm(form) {
    return [...form.querySelectorAll('[data-gallery-row]')].map(row => {
      let meta = {}; try { meta = JSON.parse(row.dataset.meta || '{}'); } catch { meta = {}; }
      const v = k => row.querySelector(`[data-g="${k}"]`);
      return { ...meta, alt: v('alt').value.trim(), label: v('label').value.trim(), caption: v('caption').value.trim(), visible: v('visible').checked };
    });
  }
  function faqRows(list) {
    return list.map((f, i) => { const id = nid('faq'); return `<li class="op-repeat-row" data-faq-row><div class="op-form-grid">${field({ name: '', label: `Question ${i + 1}`, value: f.question, attrs: 'data-k="question" maxlength="300"', wide: true, id: id + 'q' })}${area({ name: '', label: `Answer ${i + 1}`, value: f.answer, attrs: 'data-k="answer" maxlength="3000"', id: id + 'a' })}</div>${button('Remove', 'faq-remove', i, 'op-small op-danger', `aria-label="Remove question ${i + 1}"`)}</li>`; }).join('');
  }
  function sourceRows(list) {
    return list.map((s, i) => { const id = nid('src'); return `<li class="op-repeat-row" data-source-row><div class="op-form-grid">${field({ name: '', label: `Source ${i + 1} title`, value: s.title, attrs: 'data-k="title" maxlength="300"', id: id + 't' })}${field({ name: '', label: `Source ${i + 1} link`, value: s.url, type: 'url', attrs: 'data-k="url" maxlength="1000" pattern="https://.+" placeholder="https://"', id: id + 'u', help: 'https links only.' })}</div>${button('Remove', 'source-remove', i, 'op-small op-danger', `aria-label="Remove source ${i + 1}"`)}</li>`; }).join('');
  }
  const rowsFrom = (form, sel, keys) => [...form.querySelectorAll(sel)].map(r => Object.fromEntries(keys.map(k => [k, r.querySelector(`[data-k="${k}"]`).value.trim()])));
  const filledRows = (list, keys) => list.filter(x => keys.some(k => x[k]));

  function sectionCount(s, p) {
    if (s.fields) return `${s.fields.filter(f => String(p[f.name] ?? '').trim()).length}/${s.fields.length}`;
    if (s.id === 'label') return (p.supplement_facts?.rows || []).length + ' rows';
    if (s.id === 'images') return `${visibleImages(p.gallery).length} shown`;
    if (s.id === 'faqs') return `${(p.faqs || []).length} · ${(p.sources || []).length}`;
    if (s.id === 'related') return `${(p.related_product_ids || []).length}/6`;
    return '';
  }
  function sectionFields(s, p) {
    return `<div class="op-form-grid">${s.fields.map(f => f.type === 'text'
      ? field({ name: f.name, label: f.label, value: p[f.name], attrs: `maxlength="${f.max}"`, help: f.help })
      : area({ name: f.name, label: f.label, value: p[f.name], rows: f.rows, attrs: `maxlength="${f.max}"`, help: f.help })).join('')}</div>`;
  }

  function factRows(rows) {
    return rows.map((r,i)=>'<li class="op-repeat-row" data-fact-row><div class="op-form-grid">'+
      field({name:'',label:'Nutrient / ingredient',value:r.name,attrs:'data-k="name" maxlength="300"'})+
      field({name:'',label:'Amount',value:r.amount,attrs:'data-k="amount" maxlength="160"'})+
      field({name:'',label:'% RDA',value:r.rda,attrs:'data-k="rda" maxlength="160"'})+
      select({name:'',label:'Indent',value:r.level||0,items:[[0,'Main row'],[1,'Sub-row'],[2,'Nested row']],attrs:'data-k="level"'})+
      '<label><input type="checkbox" data-k="active" '+(r.active?'checked':'')+'> Active ingredient</label></div>'+button('Remove','fact-remove','','op-small op-danger')+'</li>').join('');
  }
  function labelEditor(p) {
    const front=p.label_front||{}, timing=p.label_timing||{}, facts=p.supplement_facts||{};
    return '<div class="op-form-grid">'+Object.entries({category:'Product type',descriptor:'Front description',claim:'Front claim',mark:'Diet mark',barcode:'Barcode'}).map(([k,label])=>field({name:'front_'+k,label,value:front[k],attrs:'maxlength="1000"'})).join('')+
      ['morning','noon','night'].map(k=>field({name:'timing_'+k,label:k+' timing',value:timing[k],attrs:'maxlength="300"'})).join('')+
      ['directions_tag','customer_care','pack_printed'].map(k=>area({name:k,label:k.replaceAll('_',' '),value:p[k],attrs:'maxlength="3000"'})).join('')+
      area({name:'label_badges',label:'Pack badges (one per line)',value:(p.label_badges||[]).join('\n'),attrs:'maxlength="6000"'})+
      field({name:'facts_serving',label:'Supplement facts serving',value:facts.serving,attrs:'maxlength="300"'})+
      area({name:'facts_notes',label:'Supplement facts footnotes (one per line)',value:(facts.notes||[]).join('\n'),attrs:'maxlength="6000"'})+
      '</div><ol class="op-repeat" id="op-facts">'+factRows(facts.rows||[])+'</ol>'+button('Add fact row','fact-add');
  }

  function panelBody(s, p, saved, o) {
    if (s.id === 'label') return labelEditor(p);
    if (s.fields) return sectionFields(s, p);
    if (s.id === 'essentials') return `<div class="op-form-grid">${field({ name: 'name', label: 'Product name', value: p.name, attrs: 'maxlength="160"', required: true })}${field({ name: 'price', label: 'Selling price (₹, MRP)', value: p.price, type: 'number', attrs: 'min="0" max="1000000" step="1" inputmode="numeric"', required: true })}${field({ name: 'subtitle', label: 'Short description', value: p.subtitle, attrs: 'maxlength="300"', wide: true, help: 'Under the product name and on product cards.' })}${field({ name: 'id', label: 'Catalogue ID', value: p.id, attrs: `${saved ? 'readonly' : ''} pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="60" spellcheck="false"`, required: true, help: 'Fixed to preserve printed QR links.' })}${field({ name: 'sku', label: 'SKU', value: p.sku || (p.id || '').toUpperCase(), attrs: 'maxlength="80" spellcheck="false"', required: true })}${field({ name: 'category', label: 'Collection', value: p.category, attrs: 'maxlength="100"' })}${field({ name: 'format', label: 'Format', value: p.format, attrs: 'maxlength="100" list="op-formats"', help: 'e.g. Capsules, Softgels, Chewable tablets.' })}<datalist id="op-formats"><option value="Capsules"><option value="Softgels"><option value="Chewable tablets"><option value="Powder"></datalist>${field({ name: 'pack_size', label: 'Pack size', value: p.pack_size, attrs: 'maxlength="160"', help: 'Shown as Pack quantity. Leave blank to show “Awaiting approved label”.' })}${field({ name: 'color', label: 'Cap colour', value: p.color || '#35306f', type: 'color', help: 'Used for accents on the product page.' })}</div>`;
    if (s.id === 'images') return `<div id="op-gallery">${galleryRows(p.gallery)}</div><label class="op-upload"><span class="op-upload-title">＋ Upload images</span><input id="op-image-upload" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="op-upload-h"><small id="op-upload-h">JPEG, PNG or WebP · up to 5 MB each · 12 images in total, including hidden ones. New images are shown and added at the end.</small></label><p id="op-upload-status" class="op-help" role="status"></p>`;
    if (s.id === 'faqs') return `<h3 class="op-h3">Common questions</h3><p class="op-muted">Up to 20. Leave empty to hide the common questions list.</p><ol class="op-repeat" id="op-faqs">${faqRows(p.faqs || [])}</ol>${button('＋ Add a question', 'faq-add', '', '', (p.faqs || []).length >= 20 ? 'disabled' : '')}<h3 class="op-h3">Sources</h3><p class="op-muted">Up to 20 references for “Reading this ingredient”.</p><ol class="op-repeat" id="op-sources">${sourceRows(p.sources || [])}</ol>${button('＋ Add a source', 'source-add', '', '', (p.sources || []).length >= 20 ? 'disabled' : '')}`;
    if (s.id === 'related') {
      const others = o.products.filter(x => x.id !== p.id), sel = p.related_product_ids || [];
      return `<fieldset class="op-fieldset"><legend>Other products to explore <span class="op-muted">· choose up to 6</span></legend><p class="op-help">Leave all unchecked to hide the related-products section.</p><div class="op-related">${others.map(x => `<label class="op-related-item"><input type="checkbox" name="related" value="${h(x.id)}" ${sel.includes(x.id) ? 'checked' : ''}><img src="${h(visibleImages(x.gallery)[0]?.src || (window.BCCBottleAssets ? window.BCCBottleAssets.url(x.id) : '/web/media/' + x.id + '.webp'))}" alt=""><span><strong>${h(x.name)}</strong><small>${x.published ? 'Published' : 'Hidden'}</small></span></label>`).join('') || '<p class="op-muted">No other products yet.</p>'}</div></fieldset><div class="op-form-grid">${field({ name: 'seo_title', label: 'Search title', value: p.seo_title, attrs: 'maxlength="160"', wide: true })}${area({ name: 'seo_description', label: 'Search description', value: p.seo_description, rows: 3, attrs: 'maxlength="320"' })}</div>`;
    }
    return '';
  }
  function productEditor(o, id) {
    const saved = o.products.find(p => p.id === id);
    if (!saved) return empty('Product not found', 'Return to products and choose an existing record.', link('← All products', '/ops/products'));
    const base = saved.draft || saved;
    const p = { ...base, gallery: normGallery(base, saved), faqs: Array.isArray(base.faqs) ? base.faqs : window.BCCPDP.defaultFaqs(base), related_product_ids: Array.isArray(base.related_product_ids) ? base.related_product_ids : o.products.filter(x=>x.published && x.id !== base.id).slice(o.products.findIndex(x=>x.id===base.id)).concat(o.products.filter(x=>x.published && x.id !== base.id)).slice(0,3).map(x=>x.id) };
    const version = saved?.edit_version || 0;
    const section = SECTIONS.some(s => s.id === q().get('section')) ? q().get('section') : 'essentials';
    const savedGallery = saved ? (saved.draft || saved).gallery : null;
    const savedVisible = visibleImages(savedGallery).length;
    const canPublish = saved && (saved.draft || !saved.published);
    const status = `${tag(saved.published ? 'Published' : 'Hidden')}${saved.draft ? tag('Unpublished changes', 'warning') : ''}`;
    return `<div class="op-subnav">${link('← All products', '/ops/products', 'op-quiet')}<span>${status}</span></div><form data-op-form="product" data-version="${version}" novalidate><div class="op-editor"><div class="op-editor-main"><div class="op-tabs" role="tablist" aria-label="Product page sections">${SECTIONS.map((s, i) => `<button type="button" role="tab" id="pt-${s.id}" aria-controls="pp-${s.id}" aria-selected="${s.id === section}" tabindex="${s.id === section ? 0 : -1}" data-op="editor-tab" data-id="${s.id}"><span class="op-tab-n">${i + 1}</span><span>${s.label}</span><small data-count="${s.id}">${sectionCount(s, p)}</small></button>`).join('')}</div>${SECTIONS.map(s => `<section class="op-card op-panel" role="tabpanel" id="pp-${s.id}" aria-labelledby="pt-${s.id}" tabindex="-1" ${s.id === section ? '' : 'hidden'}><div class="op-card-title"><h2>${s.label}</h2></div><p class="op-intro">${s.intro}</p>${panelBody(s, p, saved, o)}</section>`).join('')}</div><aside class="op-editor-side"><section class="op-card op-sticky" aria-labelledby="pub-t"><h2 id="pub-t">Save &amp; publish</h2><p class="op-muted">Saving keeps a private draft. The website changes only when you publish.</p>${area({ name: 'remarks', label: 'Change note (optional)', rows: 2, attrs: 'maxlength="1000"' })}${formEnd('Save draft')}${saved ? `<ul class="op-checklist" aria-label="Publish checklist"><li class="${(saved.draft || saved).name ? 'is-ok' : ''}">Name and price</li><li class="${savedVisible ? 'is-ok' : ''}">At least one visible image${savedVisible ? '' : ' in the saved draft'}</li></ul>` : ''}${canPublish ? button(saved.draft ? 'Publish saved draft' : 'Publish product', 'product-publish', saved.id, 'op-primary op-block', savedVisible ? '' : 'disabled aria-describedby="pub-why"') + (savedVisible ? '' : '<p class="op-help" id="pub-why">Save the draft with a visible image first.</p>') : ''}${saved?.draft ? button('Preview saved draft', 'product-preview', saved.id, 'op-block') : ''}${saved?.published ? link('View on website ↗', window.BCCProductRoutes.href('/products/' + saved.id + '?design=e', 'e'), 'op-block') : ''}${saved?.published ? button('Hide from website', 'product-archive', saved.id, 'op-danger op-block') : ''}</section></aside></div></form>`;
  }
  function products(o) {
    const id = q().get('product');
    if (id) return productEditor(o, id);
    const list = filtered(o.products.map(p => ({ ...p, state: p.draft ? 'draft' : p.published ? 'published' : 'hidden' })), p => [p.id, p.name, p.sku, p.category].join(' '));
    const views = o.batches.map(batchView), stock = id => views.filter(v => v.b.product === id && v.status === 'released').reduce((n, v) => n + num(v.sellable), 0);
    return tools({ statuses: ['published', 'draft', 'hidden'], placeholder: 'Search product name or SKU' }) + `<section class="op-card op-flush">${table(['Product', 'SKU', ['Price', 'num'], ['In stock', 'num'], 'Website', ''], list.map(p => {
      const img = visibleImages(p.draft?.gallery || p.gallery)[0]?.src || (window.BCCBottleAssets ? window.BCCBottleAssets.url(p.id) : '/web/media/' + p.id + '.webp');
      return [`<div class="op-product-cell"><img src="${h(img)}" alt=""><div><strong>${h(p.name)}</strong><small>${h(p.id)}</small></div></div>`, h(p.sku || p.id), cash(p.price), (n => n ? fmt(n) : '<span class="op-bad-text">Out of stock</span>')(stock(p.id)), `${tag(p.published ? 'Published' : 'Hidden')}${p.draft ? tag('Unpublished changes', 'warning') : ''}`, link('Edit', '/ops/products?product=' + encodeURIComponent(p.id), 'op-small', `aria-label="Edit ${h(p.name)}"`)];
    }), { caption: 'Products', hrefs: list.map(p => '/ops/products?product=' + encodeURIComponent(p.id)), emptyTitle: 'No products match', emptyText: 'Try another filter to find one of the seven products.' })}</section>`;
  }

  /* ---------------------------------------------------------------- inventory */
  const MOVES = { receive: 'Received', opening: 'Opening stock', damage: 'Damaged', write_off: 'Written off', count_correction: 'Count correction', reserve: 'Reserved', unreserve: 'Reservation released', allocate: 'Allocated', ship: 'Shipped (left the warehouse)', unship: 'Booking cancelled (back on the shelf)', return: 'Returned by courier', release: 'Released', quarantine: 'Quarantined', adjust: 'Adjustment' };
  const moveLabel = k => MOVES[k] || String(k || '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
  function inventory(o) {
    const p = q(), pf = p.get('product') || '', st = p.get('status') || '', alert = p.get('alert') || '', search = (p.get('q') || '').trim().toLowerCase(), bf = p.get('batch') || '';
    const inv = invSummary(o);
    const views = o.batches.map(batchView).filter(v => (!pf || v.b.product === pf) && (!st || v.status === st) && (!alert || (alert === 'low' ? v.low : v.expiring)) && (!search || JSON.stringify(v.b).toLowerCase().includes(search) || productName(v.b.product).toLowerCase().includes(search)));
    const anyFilter = st || alert || search;
    const opts = o.products.map(x => [x.id, x.name]);
    const create = !p.has('new') ? '' : `<details class="op-card op-create" open><summary><span>Add a batch</span></summary><form data-op-form="batch"><div class="op-form-grid">${select({ name: 'product', label: 'Product', items: opts, value: pf })}${field({ name: 'id', label: 'Batch / lot number', attrs: 'maxlength="40" spellcheck="false" autocapitalize="characters"', required: true })}${field({ name: 'manufactured', label: 'Manufacturing date', type: 'date' })}${field({ name: 'expiry', label: 'Expiry date', type: 'date', required: true })}${field({ name: 'quantity', label: 'Opening quantity (units)', value: 0, type: 'number', attrs: 'min="0" step="1" inputmode="numeric"', required: true })}${field({ name: 'low_stock_threshold', label: 'Low-stock alert at (units)', value: 20, type: 'number', attrs: 'min="0" step="1" inputmode="numeric"' })}${field({ name: 'location', label: 'Storage location', value: 'Main warehouse', attrs: 'maxlength="120"' })}${area({ name: 'remarks', label: 'Opening-stock note', rows: 2, attrs: 'minlength="5" maxlength="1000"', required: true })}</div><p class="op-help">New batches start quarantined. Release them once the batch evidence is checked.</p>${formEnd('Create batch')}</form></details>`;
    const alerts = (inv.low_stock_batches || inv.expiring_batches) ? `<div class="op-alerts">${inv.low_stock_batches ? `<a class="op-alert" href="/ops/inventory?alert=low"><strong>${inv.low_stock_batches}</strong> low-stock batch${inv.low_stock_batches === 1 ? '' : 'es'} →</a>` : ''}${inv.expiring_batches ? `<a class="op-alert" href="/ops/inventory?alert=expiring"><strong>${inv.expiring_batches}</strong> expiring within 60 days →</a>` : ''}</div>` : '';
    const filters = tools({ statuses: ['released', 'quarantined', 'expired'], clear: 'q,status,product,alert,page,mpage,batch', extra: select({ name: 'product', label: 'Product', items: [['', 'All products'], ...opts], value: pf, id: 'op-inv-product', attrs: 'data-auto-submit' }) + select({ name: 'alert', label: 'Alerts', items: [['', 'Any'], ['low', 'Low stock'], ['expiring', 'Expiring ≤ 60 days']], value: alert, id: 'op-inv-alert', attrs: 'data-auto-submit' }), placeholder: 'Search batch or product' });
    const groups = o.products.filter(x => !pf || x.id === pf).map(prod => {
      const bs = views.filter(v => v.b.product === prod.id).sort((a, b) => num(a.b.expiry) - num(b.b.expiry));
      if (!bs.length && anyFilter) return '';
      const t = k => bs.reduce((n, v) => n + v[k], 0);
      const flags = `${bs.some(v => v.low) ? tag('Low stock', 'warning') : ''}${bs.some(v => v.expiring) ? tag('Expiring', 'warning') : ''}`;
      const rows = bs.map(v => [
        `<strong>${h(v.b.id)}</strong><small>${h(v.location)}</small>${v.damaged ? `<small>${fmt(v.damaged)} damaged recorded</small>` : ''}${v.returned ? `<small>${fmt(v.returned)} returns pending</small>` : ''}`,
        `${day(v.b.expiry)}${v.expiring ? '<small class="op-warn-text">Within 60 days</small>' : ''}`,
        fmt(v.onHand), fmt(v.reserved),
        `<strong>${fmt(v.sellable)}</strong><small>Alert at ${fmt(v.threshold)}${v.setThreshold ? '' : ' (default)'}</small>`,
        v.held ? `${fmt(v.held)}<small>${v.heldReason}</small>` : '0',
        `${tag(v.status)}${v.low ? tag('Low', 'warning') : ''}`,
        `<div class="op-row-actions">${button('Adjust', 'batch-adjust', v.b.id, 'op-small', `aria-label="Adjust stock for ${h(v.b.id)}"`)}${button('Settings', 'batch-settings', v.b.id, 'op-small', `aria-label="Location and alert for ${h(v.b.id)}"`)}${v.b.state === 'quarantined' ? button('Release', 'batch-release', v.b.id, 'op-small') : button('Quarantine', 'batch-quarantine', v.b.id, 'op-small')}${link('Movements', `/ops/inventory?batch=${encodeURIComponent(v.b.id)}${pf ? '&product=' + encodeURIComponent(pf) : ''}`, 'op-small op-quiet')}</div>`,
      ]);
      return `<section class="op-card op-stock-group" aria-labelledby="sg-${h(prod.id)}"><header class="op-stock-head"><div><h2 id="sg-${h(prod.id)}">${h(prod.name)}</h2><small>${bs.length} batch${bs.length === 1 ? '' : 'es'} ${flags}</small></div><dl class="op-stock-totals"><div><dt>On hand</dt><dd>${fmt(t('onHand'))}</dd></div><div><dt>Reserved</dt><dd>${fmt(t('reserved'))}</dd></div><div><dt>Available</dt><dd>${fmt(t('sellable'))}</dd></div><div><dt>Not sellable</dt><dd>${fmt(t('held'))}</dd></div></dl></header>${bs.length ? table(['Batch', 'Expiry', ['On hand', 'num'], ['Reserved', 'num'], ['Available', 'num'], ['Not sellable', 'num'], 'Status', 'Actions'], rows, { size: 200, pageKey: 'bp', caption: prod.name + ' batches' }) : `<div class="op-inline-empty"><p>No batches recorded for this product.</p>${link('＋ Add a batch', '/ops/inventory?new=1&product=' + encodeURIComponent(prod.id), 'op-small')}</div>`}</section>`;
    }).join('') || empty('No batches match', 'Change or reset the filters.', link('Reset filters', '/ops/inventory'));

    const batchProduct = Object.fromEntries(o.batches.map(b => [b.id, b.product]));
    const moves = [...o.movements].filter(m => (!bf || m.batch === bf) && (!pf || batchProduct[m.batch] === pf)).sort((a, b) => num(b.created) - num(a.created));
    const ledger = `<section class="op-card op-flush" id="ledger" aria-labelledby="ledger-t"><div class="op-card-title op-pad"><div><h2 id="ledger-t">Stock movements${bf ? ' · ' + h(bf) : pf ? ' · ' + h(productName(pf)) : ''}</h2><small class="op-muted">Every receipt, reservation, shipment and correction, newest first.</small></div>${bf ? link('Show all batches', '/ops/inventory' + (pf ? '?product=' + encodeURIComponent(pf) : ''), 'op-small') : ''}</div>${table(['When', 'Batch', 'Movement', ['Change', 'num'], 'Reference', 'Note'], moves.map(m => [when(m.created), `<strong>${h(m.batch)}</strong><small>${h(productName(batchProduct[m.batch]))}</small>`, tag(moveLabel(m.kind), toneOf(m.kind)), `<span class="${num(m.quantity) < 0 ? 'op-neg' : 'op-pos'}">${num(m.quantity) > 0 ? '+' : num(m.quantity) < 0 ? '−' : ''}${fmt(Math.abs(num(m.quantity)))}</span>`, m.order_id ? `<a href="/ops/orders?order=${encodeURIComponent(m.order_id)}">${h(m.order_id)}</a>` : h(m.reference || '—'), `${h(m.reason || m.remarks || '—')}${m.actor ? `<small>${h(m.actor)}</small>` : ''}`]), { pageKey: 'mpage', caption: 'Stock movements', emptyTitle: 'No movements yet', emptyText: 'Stock changes will be listed here.' })}</section>`;

    return create + metrics([
      ['On hand', fmt(inv.on_hand), 'Physical units in stock'],
      ['Available', fmt(inv.available), 'Sellable, not reserved'],
      ['Reserved', fmt(inv.reserved), 'Unpaid holds + paid orders awaiting shipment'],
      ['Quarantined', fmt(inv.quarantined), 'Held until release', inv.quarantined ? 'warning' : ''],
      ['Expired / damaged', `${fmt(inv.expired)} / ${fmt(inv.damaged)}`, 'Not sellable', inv.expired + inv.damaged ? 'danger' : ''],
    ]) + alerts + filters + (bf ? ledger + groups : groups + ledger);
  }

  /* ---------------------------------------------------------------- orders */

  /* ---------------------------------------------------------------- Courier booking: Shipneer and Shiprocket, side by side (9 Dec 2026) */
  const shipConnected = o => (o.integrations || []).some(i => i.id === 'shipping' && i.state === 'connected');
  const shipServices = o => ((o.integrations || []).find(i => i.id === 'shipping') || {}).providers || ['Shipneer'];
  const shipVia = x => x && (x.via === 'shiprocket' || String(x.ordref || x.code || '').startsWith('sr:')) ? 'Shiprocket' : 'Shipneer';
  function shipBlock(order, o) {
    const cod = order.method === 'cod';
    // Fast delivery (16 Dec 2026): the customer paid for an air courier. Air is what the service calls air: Shiprocket's mode, or "Air" in Shipneer's courier name.
    const fast = order.speed === 'fast', isAir = x => x.mode === 'air' || x.mode === 'surface' ? x.mode === 'air' : !!x.air || /\bair\b/i.test(String(x.name || ''));
    if (!shipConnected(o)) return '';
    const sn = order.shipneer || {}, units = (order.items || []).reduce((a, i) => a + num(i.quantity), 0);
    const parcel = sn.parcel || { ...STD_PARCEL };
    if (sn.ordref) {
      const ev = order.tracking_events || [];
      return `<h2>Courier</h2>${order.state === 'shipped' && !sn.returned ? notice('Booked. Print the label and hand the parcel to the courier.') : ''}<dl class="op-dl"><div><dt>Booked with</dt><dd><strong>${h(sn.courier)}</strong> · ${cash(sn.charge)} <small class="op-muted">through ${shipVia(sn)}</small> <small class="op-muted">${when(sn.booked)}</small></dd></div><div><dt>Tracking number</dt><dd>${h(sn.awb || '—')}</dd></div><div><dt>Status</dt><dd>${tag(order.tracking_status || 'Booked', 'info')} <small class="op-muted">${sn.tracking_checked ? 'checked ' + when(sn.tracking_checked) : 'not checked yet'}</small></dd></div></dl>${ev.length ? `<ol class="op-timeline">${ev.slice(0, 8).map(e => `<li>${tag(e.note, 'neutral')}<span>${e.at ? when(e.at) : h(e.text)}</span>${e.location ? `<p>${h(e.location)}</p>` : ''}</li>`).join('')}</ol>` : ''}<div class="op-row-actions">${link('Print label ↗', '/api/admin/shipping-label/' + encodeURIComponent(order.id), '', 'target="_blank" rel="noopener"')}${button('Refresh tracking', 'ship-track', order.id)}</div>${sn.returned && order.state === 'shipped' ? `<div class="op-divider"></div>${notice('<strong>The courier is returning this parcel.</strong> When it arrives, check it and put it back in stock.', 'danger')}<form data-op-form="ship-restock" data-id="${h(order.id)}">${area({ name: 'remarks', label: 'Parcel condition', rows: 2, attrs: 'minlength="5" maxlength="1000"', required: true, help: 'Units go back to their batches; the order is cancelled with a refund to make.' })}${formEnd('Restock returned parcel', 'op-danger')}</form>` : ''}${order.state === 'shipped' && !sn.returned ? `<details class="op-ship-cancel"><summary>Cancel this booking</summary><form data-op-form="ship-cancel" data-id="${h(order.id)}">${area({ name: 'remarks', label: 'Why are you cancelling it?', rows: 2, attrs: 'minlength="5" maxlength="1000"', required: true })}<p class="op-help">Only works before the courier picks it up. The order goes back to packing.</p>${formEnd('Cancel booking')}</form></details>` : ''}<div class="op-divider"></div>`;
    }
    if (!['paid', 'packing'].includes(order.state)) return '';
    // What else the service says about a courier (Shiprocket only; a Shipneer row has just the borrowed delivery date).
    // One courier's price. A cash-on-delivery order shows what the price is made of and what is left for the store:
    // shipping + the courier's COD fee, then "You receive" = the amount collected from the customer less this courier's bill.
    const rs = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const shipPrice = x => {
      if (x.rate == null) return '<span class="op-ship-price"><strong>—</strong></span>';
      // Shiprocket sends one figure and no GST field, and whether that figure includes GST is not confirmed (16 Dec 2026),
      // so no split is guessed: the row says so until SHIPROCKET_GST is set to included or excluded.
      const gst = x.gst_assumed ? '<small class="op-warn-text" title="Shiprocket’s reply has no GST figure. Check its rate card or an invoice, then set SHIPROCKET_GST.">GST not stated by Shiprocket</small>'
        : x.price != null && x.gst != null ? `<small class="op-muted">${cod ? 'of which GST ' + rs(x.gst) : rs(x.price) + ' + ' + rs(x.gst) + ' GST'}</small>` : '';
      if (!cod) return `<span class="op-ship-price"><strong>${rs(x.rate)}</strong>${gst}</span>`;
      // Only Shiprocket sends its COD fee. Shipneer sends one total, so its fee is our own subtraction of its prepaid price
      // for the same parcel, and the row says so: nothing worked out here is shown as if the courier service had sent it.
      const split = x.cod_charge == null || x.freight == null ? '<small class="op-muted">One total from the service; COD fee not sent separately</small>'
        : x.via === 'shiprocket' ? `<small class="op-muted">Shipping ${rs(x.freight)} + COD fee ${rs(x.cod_charge)} <span title="Both figures are sent by Shiprocket.">(Shiprocket’s figures)</span></small>`
        : `<small class="op-muted">Prepaid price ${rs(x.freight)}, so COD adds ${rs(x.cod_charge)} <span class="op-warn-text" title="Shipneer sends one total for a COD parcel and no separate COD fee. This is its COD price less its prepaid price for the same parcel.">worked out</span></small>`;
      return `<span class="op-ship-price"><strong>${rs(x.rate)}</strong>${split}${gst}<small class="op-ship-net" title="The amount the courier collects from the customer, less this price. The service’s payout may have other deductions, such as a return charge or a weight correction.">Collected ${rs(order.total)} less this bill: ${rs(num(order.total) - Number(x.rate))}</small></span>`;
    };
    const shipDetail = x => { const bits = [x.mode === 'air' ? 'Air' : x.mode === 'surface' ? 'Surface' : '', x.etd ? 'expected by ' + h(x.etd) : '', x.rating ? 'rated ' + h(x.rating) + ' of 5' : '', x.cutoff ? 'pickup cut-off ' + h(x.cutoff) : '', x.pickup ? 'next pickup ' + h(x.pickup) : '', x.rto ? 'if returned ₹' + Number(x.rto).toFixed(2) : '', x.weight ? 'billed as ' + h(x.weight) + ' kg' : ''].filter(Boolean); return bits.length ? `<small class="op-muted op-ship-detail">${bits.join(' · ')}</small>` : ''; };
    const fresh = sn.couriers && sn.quoted && Date.now() / 1000 - sn.quoted < 6 * 3600;
    const std = { ...STD_PARCEL }; // one parcel for every order (owner, 16 Dec 2026); the servers' default is the same
    const p0 = sn.parcel || std;
    const dims = `<div class="op-form-grid op-ship-dims">${field({ name: 'weight_g', label: 'Weight (g)', value: p0.weight_g, type: 'number', attrs: 'min="10" max="30000" step="1" inputmode="numeric"', required: true })}${field({ name: 'length', label: 'Length (cm)', value: p0.length, type: 'number', attrs: 'min="1" max="150" step="1"', required: true })}${field({ name: 'width', label: 'Width (cm)', value: p0.width, type: 'number', attrs: 'min="1" max="150" step="1"', required: true })}${field({ name: 'height', label: 'Height (cm)', value: p0.height, type: 'number', attrs: 'min="1" max="150" step="1"', required: true })}</div>`;
    const quote = `<form data-op-form="ship-quote" data-id="${h(order.id)}"><details class="op-ship-more"><summary>Parcel: ${fmt(p0.weight_g)} g, ${p0.length} × ${p0.width} × ${p0.height} cm · change</summary>${dims}</details>${formEnd(fresh ? 'Refresh prices' : 'Get courier prices', fresh ? '' : 'op-primary')}</form>`;
    const pick = fresh ? `<form data-op-form="ship-book" data-id="${h(order.id)}"><fieldset class="op-ship-list"><legend>Choose a courier <small class="op-muted">${sn.chargeable_weight == null ? '' : 'Shipneer charges as ' + h(sn.chargeable_weight) + ' kg · '}Shipneer’s totals include 18% GST</small></legend>${(fast ? [...sn.couriers.filter(isAir), ...sn.couriers.filter(x => !isAir(x))] : sn.couriers).map((x, i) => `<label class="op-ship-opt"><input type="radio" name="code" value="${h(x.code)}" data-via="${shipVia(x)}" required><span>${h(x.name)} <small class="op-muted">${shipVia(x)}${x.days ? ' · about ' + fmt(x.days) + ' day' + (x.days === 1 ? '' : 's') + (x.days_via === 'shiprocket' ? ' (Shiprocket’s estimate for this courier)' : '') : ' · no delivery estimate'}</small>${isAir(x) ? ' <small class="op-tag op-tag-info">Air</small>' : ''}${i === 0 ? ` <small class="op-tag op-tag-success">${fast && isAir(x) ? 'Cheapest air' : 'Cheapest'}</small>` : ''}${x.recommended ? ' <small class="op-tag op-tag-info">Shiprocket’s pick</small>' : ''}${shipDetail(x)}</span>${shipPrice(x)}</label>`).join('')}</fieldset>${formEnd('Book selected courier')}</form><div class="op-divider"></div>` : '';
    const codNote = cod ? notice(`<strong>Cash on delivery.</strong> The courier collects ${cash(order.total)} from the customer and pays it to you later, less its bill. Each price below is the service’s own total for this COD parcel. Shiprocket also sends its COD fee; Shipneer does not, so its COD fee is worked out from its prepaid price and marked so. Only couriers that collect cash at this pincode are listed.`) : '';
    const fastNote = fast ? notice(`<strong>${order.fast_fee ? 'Fast' : 'Quick'} delivery.</strong> The customer paid ${order.fast_fee ? cash(order.fast_fee) + ' more' : cash(order.shipping || 0)} for an air courier. Book one marked Air; they are listed first.${fresh && !sn.couriers.some(isAir) ? ' <strong>No air courier is listed for this parcel</strong>: tell the customer before booking another.' : ''}`) : '';
    return `<h2>Courier</h2>${fastNote}${codNote}${fresh ? '' : `<p class="op-muted">Get prices from ${h(shipServices(o).join(' and '))}, then choose a courier.</p>`}${pick}${quote}`;
  }
  const ORDER_VIEWS = [
    ['ship', 'To ship', x => ['paid', 'packing'].includes(x.state)],
    ['shipped', 'On the way', x => x.state === 'shipped'],
    ['delivered', 'Delivered', x => x.state === 'delivered'],
    ['all', 'All', () => true],
  ];
  const itemsLine = items => { const it = items || [], first = it[0]; if (!first) return '—'; return h(first.name) + (first.quantity > 1 ? ' × ' + fmt(first.quantity) : '') + (it.length > 1 ? ` <span class="op-muted">+ ${it.length - 1} more</span>` : ''); };
  function orderView(o) {
    const v = q().get('view');
    if (ORDER_VIEWS.some(x => x[0] === v)) return v;
    if (q().get('status') || q().get('q')) return 'all';
    return o.orders.some(ORDER_VIEWS[0][2]) ? 'ship' : 'all';
  }
  function orderList(o) {
    const view = orderView(o), test = ORDER_VIEWS.find(x => x[0] === view)[2];
    const counts = Object.fromEntries(ORDER_VIEWS.map(([k, , f]) => [k, o.orders.filter(f).length]));
    const tabs = `<nav class="op-seg op-order-tabs" aria-label="Order lists">${ORDER_VIEWS.map(([k, label]) => `<a href="/ops/orders${k === 'ship' ? '?view=ship' : '?view=' + k}" ${k === view ? 'aria-current="page" class="is-on"' : ''}>${label}${k !== 'all' && k !== 'delivered' ? ` <b>${fmt(counts[k])}</b>` : ''}</a>`).join('')}</nav>`;
    const list = filtered([...o.orders].filter(test).sort((a, b) => view === 'ship' ? a.created - b.created : b.created - a.created), x => [x.id, x.contact?.name, x.contact?.mobile, x.contact?.email, x.contact?.city, x.contact?.pincode, x.tracking, x.provider, ...(x.items || []).map(i => i.name)].join(' '));
    const statuses = view === 'all' ? ['pending', 'paid', 'packing', 'shipped', 'delivered', 'cancelled', 'expired'] : [];
    const search = tools({ statuses, placeholder: 'Search order number, name, phone or city', keep: `<input type="hidden" name="view" value="${h(view)}">`, clear: 'q,status,page', clearHref: '/ops/orders?view=' + view });
    const empties = { ship: ['Nothing to ship', 'New paid orders appear here, oldest first.'], shipped: ['No parcels on the way', 'Booked parcels appear here until they’re delivered.'], delivered: ['No deliveries yet', 'Delivered orders appear here.'], all: ['No orders match', 'Try another search.'] }[view];
    const courier = x => x.shipneer?.returned && x.state === 'shipped' ? '<small class="op-bad-text">Coming back to us</small>' : x.shipneer?.ordref ? `<small>${h(x.provider)} · ${h(x.tracking_status || 'Booked')}</small>` : x.provider ? `<small>${h(x.provider)}</small>` : '';
    return tabs + search + `<section class="op-card op-flush">${table(['Order', 'Customer', 'Items', ['Total', 'num'], 'Status'], list.map(x => [
      `<a class="op-row-main" href="/ops/orders?order=${encodeURIComponent(x.id)}"><strong>${h(x.id)}</strong></a><small>${when(x.created)}</small>`,
      `<strong>${h(x.contact?.name || '—')}</strong><small>${h([x.contact?.city, x.contact?.pincode].filter(Boolean).join(' · '))}</small>`,
      itemsLine(x.items),
      `<strong>${cash(x.total)}</strong>${x.method === 'cod' ? '<small>Cash on delivery</small>' : ''}${x.speed === 'fast' ? '<small>Fast delivery</small>' : ''}`,
      `${x.method === 'cod' && x.state === 'paid' ? tag('Confirmed · COD', 'info') : tag(x.state)}${x.speed === 'fast' && ['paid', 'packing'].includes(x.state) ? ' ' + tag('Fast · air', 'info') : ''}${courier(x)}`,
    ]), { caption: 'Orders', cards: true, hrefs: list.map(x => '/ops/orders?order=' + encodeURIComponent(x.id)), emptyTitle: empties[0], emptyText: empties[1] })}</section>`;
  }
  function orders(o) {
    const id = q().get('order'), order = o.orders.find(x => x.id === id);
    if (id && !order) return empty('Order not found', 'It may have been removed or the link is incomplete.', link('← All orders', '/ops/orders'));
    if (!order) return orderList(o);
    const pay = o.payments.find(p => p.order_id === order.id);
    const canRefund = order.state === 'cancelled' && pay && pay.status === 'captured' && !['refunded', 'refunded_preview'].includes(order.refund);
    const sn = order.shipneer || {}, booked = !!sn.ordref, auto = shipConnected(o);
    const actions = booked ? [['note', 'Add a note']] : [['note', 'Add a note'], ...(order.state === 'paid' && !auto ? [['packing', 'Mark packing']] : []), ...(['paid', 'packing'].includes(order.state) ? [['shipped', auto ? 'Sent without booking here' : 'Record shipment']] : []), ...(order.state === 'shipped' ? [['delivered', 'Mark delivered']] : []), ...(['pending', 'paid', 'packing'].includes(order.state) ? [['cancelled', 'Cancel order']] : [])];
    const c = order.contact || {};
    const units = (order.items || []).reduce((n, i) => n + num(i.quantity), 0);
    const primary = booked ? link('Print label', '/api/admin/shipping-label/' + encodeURIComponent(order.id), 'op-primary', 'target="_blank" rel="noopener"')
      : '';
    const head = `<section class="op-order-head"><div><p class="op-eyebrow-sm">${link('← Orders', '/ops/orders', 'op-back')} · placed ${when(order.created)}</p><div class="op-order-title">${order.method === 'cod' && order.state === 'paid' ? tag('Confirmed · COD', 'info') : tag(order.state)}</div><p class="op-order-meta"><strong>${cash(order.total)}</strong> · ${fmt(units)} item${units === 1 ? '' : 's'} · ${order.method === 'cod' ? (pay?.status === 'captured' ? tag('Cash collected on delivery', 'success') : pay?.status === 'cod_cancelled' ? tag('COD not collected', 'neutral') : tag('Cash on delivery: courier collects ' + cash(order.total), 'info')) : 'payment ' + tag(pay?.status || 'unknown')}${order.speed === 'fast' ? ' ' + tag('Fast delivery: book an air courier', 'info') : ''}${order.refund && order.refund !== 'none' ? ' ' + tag('Refund: ' + order.refund, 'danger') : ''}</p></div><div class="op-order-cta">${primary}</div></section>`;
    const shipTo = `<section class="op-card"><h2 class="op-card-h">Ship to</h2><address class="op-address"><strong>${h(c.name)}</strong>${h(c.address)}<br>${h([c.city, c.state].filter(Boolean).join(', '))} ${h(c.pincode || '')}</address><p class="op-contact">${c.mobile ? `<a href="tel:+91${h(c.mobile)}">+91 ${h(c.mobile)}</a>` : ''}${c.email ? `<a href="mailto:${h(c.email)}">${h(c.email)}</a>` : ''}</p></section>`;
    const items = `<section class="op-card"><h2 class="op-card-h">Items</h2><ul class="op-items">${(order.items || []).map(i => `<li><span><strong>${h(i.name)}</strong><small>${cash(i.unit_price)} each</small></span><span class="op-qty">× ${fmt(i.quantity)}</span><b>${cash(i.unit_price * i.quantity)}</b></li>`).join('')}</ul><dl class="op-sum">${order.subtotal != null ? `<div><dt>Subtotal</dt><dd>${cash(order.subtotal)}</dd></div>` : ''}${order.pack_saving ? `<div><dt>Pack saving</dt><dd>−${cash(order.pack_saving)}</dd></div>` : ''}${order.discount ? `<div><dt>Discount</dt><dd>−${cash(order.discount)}</dd></div>` : ''}<div><dt>${order.cod_fee || order.fast_fee ? 'Delivery' : order.method === 'cod' ? 'Cash on delivery charge' : order.speed === 'fast' ? 'Quick delivery' : 'Shipping'}</dt><dd>${order.shipping ? cash(order.shipping) : 'Free'}</dd></div>${order.fast_fee ? `<div><dt>Fast delivery</dt><dd>${cash(order.fast_fee)}</dd></div>` : ''}${order.cod_fee ? `<div><dt>Cash on delivery fee</dt><dd>${cash(order.cod_fee)}</dd></div>` : ''}<div class="op-sum-total"><dt>Total</dt><dd>${cash(order.total)}</dd></div></dl>${(order.allocations || []).length ? `<p class="op-help">Batches: ${order.allocations.map(a => `${h(a.batch)} × ${fmt(a.quantity)}`).join(', ')}</p>` : ''}</section>`;
    const notes = order.internal_notes || [];
    const history = `<section class="op-card"><h2 class="op-card-h">Timeline</h2><ol class="op-timeline">${[...(order.history || [])].reverse().map(x => `<li>${tag(x.state)}<span>${when(x.at)}</span>${x.note ? `<p>${h(x.note)}</p>` : ''}</li>`).join('')}</ol>${notes.length ? `<details class="op-fold"><summary>Internal notes (${notes.length})</summary>${[...notes].reverse().map(x => `<p class="op-note">${h(x.text)}<small>${when(x.at)}</small></p>`).join('')}</details>` : ''}</section>`;
    const manual = `<section class="op-card"><details class="op-fold" ${auto ? '' : 'open'}><summary>${auto ? 'More actions' : 'Update order'}</summary><form data-op-form="order" data-id="${h(order.id)}">${select({ name: 'state', label: 'Action', items: actions, wide: true })}<div class="op-form-grid" data-ship-manual ${auto ? 'hidden' : ''}>${field({ name: 'provider', label: 'Courier', value: order.provider || '', attrs: 'maxlength="80"' })}${field({ name: 'tracking', label: 'Tracking number', value: order.tracking || '', attrs: 'maxlength="80"' })}</div>${area({ name: 'remarks', label: 'Internal note', rows: 2, attrs: 'minlength="5" maxlength="1000"', required: true })}${area({ name: 'public_note', label: 'Message for the customer (optional)', rows: 2, attrs: 'maxlength="1000"', help: 'Shown on the customer’s order page.' })}${formEnd('Save')}</form>${canRefund ? `<div class="op-divider"></div><h3 class="op-h3">Refund</h3><p class="op-muted">Record the full cancellation refund in this local preview. No money moves; it appears in Sales as a refund.</p>${button('Record refund', 'refund', order.id, 'op-danger')}` : ''}${auto ? '' : notice('Recording a shipment does not book a courier.')}</details></section>`;
    const courier = auto && (booked || ['paid', 'packing'].includes(order.state)) ? `<section class="op-card op-ship-card">${shipBlock(order, o).replace(/<div class="op-divider"><\/div>$/, '')}</section>` : (order.provider ? `<section class="op-card"><h2 class="op-card-h">Courier</h2><p>${h(order.provider)} · ${h(order.tracking || '—')}</p></section>` : '');
    return head + `<div class="op-order-grid"><div class="op-order-col">${courier}${shipTo}${items}</div><div class="op-order-col">${history}${manual}</div></div>`;
  }


  /* ---------------------------------------------------------------- sales */
  function niceStep(x) { if (!(x > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function chart(periods, title) {
    const n = periods.length; if (!n) return '';
    const W = Math.max(640, n * 26), H = 250, L = 70, R = 12, T = 14, B = 42;
    const vals = periods.map(x => num(x.net_sales));
    let max = Math.max(0, ...vals), min = Math.min(0, ...vals); if (max === min) max = min + 1;
    const step = niceStep((max - min) / 4); max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
    const y = v => T + (max - v) / (max - min) * (H - T - B), bw = (W - L - R) / n, every = Math.ceil(n / Math.floor((W - L - R) / 72));
    let g = '';
    for (let v = min; v <= max + step / 2; v += step) g += `<line class="op-chart-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="op-chart-axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${h(cash(v))}</text>`;
    const bars = periods.map((p, i) => { const v = num(p.net_sales), x = L + i * bw + bw * .16, top = y(Math.max(v, 0)), hgt = Math.max(1, Math.abs(y(v) - y(0))); return `<rect class="op-chart-bar${v < 0 ? ' is-neg' : ''}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${(bw * .68).toFixed(1)}" height="${hgt.toFixed(1)}" rx="3"><title>${h(p.label || p.period)}: ${h(cash(v))} net · ${fmt(p.orders)} orders · ${fmt(p.units)} units</title></rect>${i % every === 0 ? `<text class="op-chart-axis" x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - B + 18}" text-anchor="middle">${h(p.label || p.period)}</text>` : ''}`; }).join('');
    return `<div class="op-chart-wrap"><svg class="op-chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${h(title)}. Values are listed in the table below.">${g}<line class="op-chart-zero" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>${bars}</svg></div>`;
  }
  function salesHref(over) { const p = q(), s = records?.sales || {}; const v = { group: p.get('group') || s.group || 'day', from: p.get('from') || s.from || '', to: p.get('to') || s.to || '', product: p.get('product') || '', ...over }; const u = new URLSearchParams(); Object.entries(v).forEach(([k, x]) => { if (x) u.set(k, x); }); return '/ops/sales?' + u; }
  function sales(o) {
    const s = o.sales, p = q();
    const group = p.get('group') || s?.group || 'day', from = p.get('from') || s?.from || '', to = p.get('to') || s?.to || '', prod = p.get('product') || '';
    const today = istToday();
    const presets = [['Last 7 days', addDays(today, -6), today], ['Last 30 days', addDays(today, -29), today], ['This month', today.slice(0, 8) + '01', today], ['Last 90 days', addDays(today, -89), today], ['This year', today.slice(0, 5) + '01-01', today]];
    const head = `<div class="op-sales-bar"><nav class="op-seg" aria-label="Group sales by">${[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([g, l]) => `<a href="${h(salesHref({ group: g }))}" ${g === group ? 'aria-current="true" class="is-on"' : ''}>${l}</a>`).join('')}</nav><div class="op-presets" aria-label="Quick date ranges">${presets.map(([l, f, t]) => `<a href="${h(salesHref({ from: f, to: t }))}" class="${f === from && t === to ? 'is-on' : ''}">${l}</a>`).join('')}</div></div><form class="op-tools" data-op-form="sales-filter">${field({ name: 'from', label: 'From', value: from, type: 'date', id: 'op-s-from', attrs: `max="${today}"` })}${field({ name: 'to', label: 'To', value: to, type: 'date', id: 'op-s-to', attrs: `max="${today}"` })}${select({ name: 'product', label: 'Product', items: [['', 'All products'], ...o.products.map(x => [x.id, x.name])], value: prod, id: 'op-s-product' })}<div class="op-tools-actions"><button class="op-btn op-primary" type="submit">Apply</button>${link('Reset', '/ops/sales?group=' + group)}</div></form>`;
    const foot = `<p class="op-footnote">Paid orders counted at payment capture, in India time (IST). Weeks start on Monday. Pending checkouts are not sales. Amounts are whole rupees. Net sales are gross sales minus discounts, plus shipping, minus completed refunds. Refunded units are separate from gross units sold.</p>`;
    if (!s) return head + empty('Sales figures aren’t available', 'They load from the server for the selected range. Try Refresh.', button('Refresh', 'refresh'));
    const T = s.totals || {}, periods = s.periods || [], prods = [...(s.products || [])].sort((a, b) => num(b.net_sales) - num(a.net_sales));
    const gl = { day: 'day', week: 'week', month: 'month' }[s.group] || 'period';
    const periodTable = `<div class="op-table-wrap op-scroll-y"><table class="op-table"><caption class="sr-only">Sales by ${gl}</caption><thead><tr><th scope="col">${gl[0].toUpperCase() + gl.slice(1)}</th><th scope="col" class="op-num">Orders</th><th scope="col" class="op-num">Units</th><th scope="col" class="op-num">Gross</th><th scope="col" class="op-num">Discounts</th><th scope="col" class="op-num">Shipping</th><th scope="col" class="op-num">Refunds</th><th scope="col" class="op-num">Net sales</th></tr></thead><tbody>${periods.map(x => `<tr><th scope="row">${h(x.label || x.period)}</th><td class="op-num">${fmt(x.orders)}</td><td class="op-num">${fmt(x.units)}</td><td class="op-num">${cash(x.gross_sales)}</td><td class="op-num">${cash(x.discounts)}</td><td class="op-num">${cash(x.shipping)}</td><td class="op-num">${cash(x.refunds)}</td><td class="op-num"><strong>${cash(x.net_sales)}</strong></td></tr>`).join('') || `<tr><td colspan="8">No paid orders in this range.</td></tr>`}</tbody><tfoot><tr><th scope="row">Total</th><td class="op-num">${fmt(T.orders)}</td><td class="op-num">${fmt(T.units)}</td><td class="op-num">${cash(T.gross_sales)}</td><td class="op-num">${cash(T.discounts)}</td><td class="op-num">${cash(T.shipping)}</td><td class="op-num">${cash(T.refunds)}</td><td class="op-num"><strong>${cash(T.net_sales)}</strong></td></tr></tfoot></table></div>`;
    const productTable = `<div class="op-table-wrap"><table class="op-table"><caption class="sr-only">Sales by product</caption><thead><tr><th scope="col">Product</th><th scope="col" class="op-num">Units</th><th scope="col" class="op-num">Gross</th><th scope="col" class="op-num">Discounts</th><th scope="col" class="op-num">Refunds</th><th scope="col" class="op-num">Net sales</th><th scope="col" class="op-num">Share</th></tr></thead><tbody>${prods.map(x => `<tr><th scope="row">${h(x.name || productName(x.id))}</th><td class="op-num">${fmt(x.units)}</td><td class="op-num">${cash(x.gross_sales)}</td><td class="op-num">${cash(x.discounts)}</td><td class="op-num">${cash(x.refunds)}</td><td class="op-num"><strong>${cash(x.net_sales)}</strong></td><td class="op-num">${num(T.net_sales) > 0 ? Math.round(num(x.net_sales) / num(T.net_sales) * 100) + '%' : '—'}</td></tr>`).join('') || `<tr><td colspan="7">No product sales in this range.</td></tr>`}</tbody></table></div>`;
    return head + `<p class="op-range">${h(day(Date.parse(s.from + 'T12:00:00+05:30') / 1000))} – ${h(day(Date.parse(s.to + 'T12:00:00+05:30') / 1000))}${prod ? ' · ' + h(productName(prod)) : ' · All products'}</p>` + metrics([
      ['Net sales', cash(T.net_sales), 'Includes shipping; after discounts and refunds'],
      ['Gross sales', cash(T.gross_sales), `Shipping charged ${cash(T.shipping)}`],
      ['Orders', fmt(T.orders), num(T.orders) ? `Average ${cash(num(T.net_sales) / num(T.orders))}` : 'Paid orders'],
      ['Units', fmt(T.units), 'Units sold'],
      ['Discounts / refunds', `${cash(T.discounts)} / ${cash(T.refunds)}`, 'Deducted from gross', num(T.refunds) ? 'danger' : ''],
    ]) + `<section class="op-card" aria-labelledby="sc-t"><div class="op-card-title"><h2 id="sc-t">Net sales by ${gl}</h2>${button('Export periods CSV', 'sales-export-periods', '', 'op-small')}</div>${periods.length ? chart(periods, `Net sales by ${gl}`) : ''}${periodTable}</section><section class="op-card" aria-labelledby="sp-t"><div class="op-card-title"><h2 id="sp-t">By product</h2>${button('Export products CSV', 'sales-export-products', '', 'op-small')}</div>${productTable}</section>` + foot;
  }

  /* ---------------------------------------------------------------- support, channels, flags */
  /* Coming Soon sign-ups (22 Dec 2026): the email addresses visitors leave on the Coming Soon page (web/cafe-j.js),
     newest first, with one box holding them all, ready to paste into an email's BCC line. */
  function soon(o) {
    const when = t => new Date(t * 1000).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    const rows = o.soon_signups || [];
    if (!rows.length) return empty('No sign-ups yet', 'Email addresses left on the Coming Soon page appear here the moment they are sent.');
    return `<section class="op-card"><h2>${rows.length} ${rows.length === 1 ? 'sign-up' : 'sign-ups'} <small>· from the Coming Soon page</small></h2>` +
      `<p><label for="op-soon-all">Every address, ready to copy</label></p><textarea id="op-soon-all" class="op-soon-all" readonly rows="4">${h(rows.map(r => r.email).join(', '))}</textarea></section>` +
      `<section class="op-card op-flush">${table(['When', 'Email address'], rows.map(r => [h(when(r.created)), h(r.email)]), { pageKey: 'soon' })}</section>`;
  }
  /* Notes testers leave from the Feedback button on the storefront (web/tester-feedback-e.js): one list per page,
     the page with the newest note first. */
  function testers(o) {
    const when = t => new Date(t * 1000).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const notes = o.tester_notes || [], pages = [...new Set(notes.map(n => n.page.split('?')[0]))];
    if (!notes.length) return empty('No tester notes yet', 'Share the store link with ?test=1 on the end. Testers then see a Feedback button on every page.');
    return pages.map((p, i) => {
      const mine = notes.filter(n => n.page.split('?')[0] === p);
      return `<section class="op-card"><h2>${h(mine[0].page_name || p)} <small>· ${mine.length} ${mine.length === 1 ? 'note' : 'notes'}, ${mine.filter(n => n.status !== 'resolved').length} not resolved · <a href="${h(mine[0].page)}" target="_blank" rel="noopener">${h(p)}</a></small></h2>` +
        table(['When', 'Status', 'Section', 'Note', 'From'], mine.map(n => [h(when(n.created)), h({ open: 'Open', in_progress: 'In progress', resolved: 'Resolved' }[n.status] || 'Open'), h(n.section || 'Whole page'), (n.pin ? `<small>Pinned${n.pin.text ? ' on “' + h(n.pin.text) + '”' : ' to the page'}</small><br>` : '') + h(n.note).replace(/\n/g, '<br>'),
          h(n.name || 'No name') + `<br><small>${h([n.design, n.screen].filter(Boolean).join(' · '))}</small>`]), { pageKey: 'p' + i }) + '</section>';
    }).join('');
  }
  /* Page events (28 Nov 2026): the last 30 days of analytics events, from visitors who turned analytics on. The storefront
     sends them from the Content Focus Omega-3 page (web/content-focus-e.js, track()); the older site-wide events have no page. */
  function events(o) {
    const rows = o.events || [], pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
    if (!rows.length) return empty('No page events yet', 'Events are recorded only from visitors who turn analytics on in Preferences. Experimental events include product interactions and checkout stages.');
    const sum = (list, name) => list.filter(r => r.name === name).reduce((a, r) => a + r.count, 0);
    const stages = ['checkout entered', 'details started', 'checkout submitted', 'payment reached', 'payment started', 'order confirmed'];
    const pages = [...new Set(rows.filter(r => r.page && r.name.startsWith('pdp_') && !stages.some(stage => r.detail === 'e6:' + stage)).map(r => r.page))];
    const LABEL = { pdp_section: 'Sections opened', pdp_scroll: 'How far down they read', pdp_pack: 'Packs chosen', pdp_add: 'Add button actions', cart_add: 'Successful bag additions', pdp_gallery: 'Gallery', pdp_link: 'Links tapped' };
    const out = pages.map((p, i) => {
      const mine = rows.filter(r => r.page === p), views = sum(mine, 'pdp_view');
      const adds = sum(mine.filter(r => !/^e6:/.test(r.detail || '')), 'pdp_add') + sum(mine.filter(r => /^e6:/.test(r.detail || '')), 'cart_add');
      const half = mine.filter(r => r.name === 'pdp_scroll' && r.detail === '50').reduce((a, r) => a + r.count, 0);
      const head = `<section class="op-card"><h2>${h(p)} <small>· last 30 days</small></h2>` +
        `<div class="op-grid3"><div><p class="op-muted">Visits</p><h2>${views}</h2></div><div><p class="op-muted">Added to bag</p><h2>${adds} <small>(${pct(adds, views)} of visits)</small></h2></div><div><p class="op-muted">Read half the page</p><h2>${pct(half, views)}</h2></div></div>`;
      const parts = Object.keys(LABEL).map(n => {
        const list = mine.filter(r => r.name === n).sort((a, b) => b.count - a.count);
        return list.length ? `<h3>${LABEL[n]}</h3>` + table(['What', 'Times', 'Of visits'], list.map(r => [h(n === 'pdp_scroll' ? (r.detail || '?') + '% of the page' : r.detail || '—'), String(r.count), pct(r.count, views)]), { pageKey: 'e' + i + n }) : '';
      }).join('');
      return head + parts + '</section>';
    });
    const experimental = rows.filter(r => /^e6:/.test(r.detail || ''));
    if (experimental.length) {
      const counts = stages.map(stage => experimental.filter(r => r.detail === 'e6:' + stage).reduce((n, r) => n + r.count, 0));
      out.unshift('<section class="op-card"><h2>Experimental checkout <small>· last 30 days</small></h2><p class="op-muted">Each stage counts once per consenting browser tab’s checkout journey (30 minutes). Gaps show where to investigate; these are aggregate stage counts, not an exact conversion rate. No form values or order IDs are sent with analytics events.</p>' + table(['Stage', 'Journeys reaching stage', 'Compared with entries'], stages.map((stage, i) => [h(stage), String(counts[i]), pct(counts[i], counts[0])]), { pageKey:'e6-funnel' }) + '</section>');
      const additions = {};
      experimental.filter(r => r.name === 'cart_add' && /^e6:added /.test(r.detail || '')).forEach(r => { const id = r.detail.slice(9); additions[id] = (additions[id] || 0) + r.count; });
      if (Object.keys(additions).length) out.unshift('<section class="op-card"><h2>Experimental bag additions</h2>' + table(['Product', 'Successful additions'], Object.entries(additions).map(([id, n]) => [h((o.products || []).find(p => p.id === id)?.name || id), String(n)]), { pageKey:'e6-adds' }) + '</section>');
    }
    const site = rows.filter(r => !r.name.startsWith('pdp_'));
    if (site.length) {
      const by = {}; site.forEach(r => { by[r.name] = (by[r.name] || 0) + r.count; });
      out.push(`<section class="op-card"><h2>Across the site <small>· last 30 days</small></h2>` + table(['Event', 'Times'], Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, c]) => [h(n.replace(/_/g, ' ')), String(c)]), { pageKey: 'site' }) + '</section>');
    }
    return notice('Only visitors who turned analytics on are counted, so these are a sample, not every visit.') + out.join('');
  }
  function cases(o) {
    return tools({ statuses: ['open', 'investigating', 'escalated', 'resolved'], placeholder: 'Search case, customer or order' }) + (filtered(o.cases).map(c => `<details class="op-card op-case"><summary><span class="op-case-title"><strong>${h(c.subject || c.kind)}</strong><small>${h(c.id)} · ${when(c.created)}</small></span><span>${tag(c.state)}${c.kind === 'safety' ? tag('Safety priority', 'danger') : ''}</span></summary><p class="op-case-message">${lines(c.message)}</p><dl class="op-dl"><div><dt>Queue</dt><dd>${h(c.queue || 'General')}</dd></div><div><dt>Order / lot</dt><dd>${c.order_id ? `<a href="/ops/orders?order=${encodeURIComponent(c.order_id)}">${h(c.order_id)}</a>` : '—'} ${h(c.lot || '')}</dd></div><div><dt>Contact</dt><dd>${h([c.contact?.name, c.contact?.email, c.contact?.mobile].filter(Boolean).join(' · ') || '—')}</dd></div></dl>${(c.history || []).length ? `<ol class="op-timeline">${c.history.map(x => `<li>${tag(x.state)}<span>${when(x.at)}</span>${x.note || x.message ? `<p>${h(x.note || x.message)}</p>` : ''}</li>`).join('')}</ol>` : ''}${(c.internal || []).map(n => `<p class="op-note"><strong>Internal:</strong> ${h(n.text)}<small>${when(n.at)}</small></p>`).join('')}${(c.media || []).map((m, i) => link('Attachment ' + (i + 1) + ' ↗', '/api/review-media/' + m, 'op-small', 'target="_blank" rel="noopener"')).join('')}<form data-op-form="case" data-id="${h(c.id)}"><div class="op-form-grid">${select({ name: 'state', label: 'Status', items: ['open', 'investigating', 'escalated', 'resolved'].map(s => [s, s[0].toUpperCase() + s.slice(1)]), value: c.state })}<span></span>${area({ name: 'internal_note', label: 'Internal note (admins only)', rows: 2, attrs: 'maxlength="2000"' })}${area({ name: 'note', label: 'Reply to the customer', rows: 3, attrs: 'maxlength="2000"' })}</div>${formEnd('Save & reply')}</form></details>`).join('') || empty('No cases', 'Support and safety submissions will appear here.'));
  }
  function channels(o) { return notice('Provider accounts must be set up before real payments, courier booking, messages or marketplace sync can run.') + `<div class="op-grid3">${(o.integrations || []).map(i => `<section class="op-card"><div class="op-card-title"><h2>${h(i.name)}</h2>${tag(i.state)}</div><p class="op-muted">${h(i.description)}</p></section>`).join('')}</div>`; }
  function flags(o) {
    const labels = { ingredient_library: ['Ingredient library', 'Show the Learn knowledge hub.'], reviews: ['Review submissions', 'Let eligible customers submit product reviews.'], questions: ['Question submissions', 'Let customers submit product questions.'], checkout_enabled: ['Checkout', 'Let customers create new orders. Existing orders stay available.'], cod_enabled: ['Cash on delivery', 'Offer cash on delivery at checkout. Its charge and maximum order value are under Delivery charges. Online payment stays available.'] };
    return `<section class="op-card">${Object.entries(labels).map(([key, [name, d]]) => `<div class="op-flag"><div><h2>${name}</h2><p>${d}</p></div><div>${tag(o.flags[key] ? 'Enabled' : 'Paused')}${button(o.flags[key] ? 'Pause' : 'Enable', 'flag', key, o.flags[key] ? '' : 'op-primary', `aria-label="${o.flags[key] ? 'Pause' : 'Enable'} ${name}"`)}</div></div>`).join('')}</section>`;
  }
  /* Delivery charges (owner's "Shipping and COD rules for website checkout", 17 Dec 2026): the amounts checkout uses and the
     quick-delivery pincode list, saved with the delivery_update action. An order carries one charge, worked out by the server. */
  function delivery(o) {
    const d = o.delivery || {}, cashIn = (name, label, help) => field({ name, label, value: d[name] ?? '', type: 'number', attrs: 'min="0" max="100000" step="1" inputmode="numeric"', help, required: true });
    const pins = (d.quick_pins || []).join(', ');
    const table = `<div class="op-table-wrap"><table class="op-table"><thead><tr><th>Order value</th><th>Paid online</th><th>Cash on delivery</th><th>Quick (paid online)</th></tr></thead><tbody><tr><td>Under ${cash(d.free_from)}</td><td>${cash(d.fee)}</td><td>${cash(d.cod_fee)}</td><td>${cash(d.quick_fee)}</td></tr><tr><td>${cash(d.free_from)} to ${cash(d.cod_max)}</td><td>Free</td><td>${cash(d.cod_fee)}</td><td>${cash(d.quick_fee_free)}</td></tr><tr><td>Above ${cash(d.cod_max)}</td><td>Free</td><td>Not offered</td><td>${cash(d.quick_fee_free)}</td></tr></tbody></table></div>`;
    return `<section class="op-card"><h2>What customers pay now</h2><p class="op-muted">One delivery charge per order, from its value after savings and discounts, how it is paid and the delivery option. Quick delivery is never offered with cash on delivery.</p>${table}</section>
<section class="op-card"><h2>Change the charges</h2><form data-op-form="action" data-action="delivery_update" data-id="delivery"><div class="op-form-grid">${cashIn('free_from', 'Free shipping from (₹)', 'Prepaid orders of this value and above ship free.')}${cashIn('fee', 'Shipping fee (₹)', 'Prepaid orders under the free shipping value.')}${cashIn('cod_fee', 'Cash on delivery charge (₹)', 'The whole charge on a COD order; the shipping fee is not added.')}${cashIn('cod_max', 'COD maximum order value (₹)', 'Above this, checkout offers online payment only.')}${cashIn('quick_fee', 'Quick delivery, under free shipping value (₹)', 'Replaces the shipping fee.')}${cashIn('quick_fee_free', 'Quick delivery, at or above it (₹)', 'Replaces free shipping.')}</div>${area({ name: 'quick_pins', label: 'Quick-delivery pincodes', value: pins, rows: 4, attrs: 'spellcheck="false"', help: `${(d.quick_pins || []).length ? fmt((d.quick_pins || []).length) + ' pincodes listed.' : 'No pincodes listed, so quick delivery is not shown to anyone.'} Separate them with commas, spaces or new lines.` })}${area({ name: 'remarks', label: 'Reason for the change', rows: 2, attrs: 'minlength="5" maxlength="1000"', required: true })}${formEnd('Save delivery charges')}</form></section>`;
  }
  const account = () => `<section class="op-card op-narrow"><h2>Change your password</h2><form data-op-form="password">${field({ name: 'current_password', label: 'Current password', type: 'password', attrs: 'autocomplete="current-password"', required: true })}${field({ name: 'new_password', label: 'New password', type: 'password', attrs: 'autocomplete="new-password" minlength="12"', required: true, help: 'At least 12 characters.' })}${field({ name: 'confirm_password', label: 'Confirm new password', type: 'password', attrs: 'autocomplete="new-password" minlength="12"', required: true })}${formEnd('Change password & sign out')}</form></section>`;

  /* ---------------------------------------------------------------- shell */
  function render(o, user, reviewsRenderer) {
    if (user?.role !== 'admin') return login();
    records = o;
    const tab = location.pathname.split('/')[2] || 'overview', found = TABS.find(t => t[0] === tab);
    const pid = q().get('product');
    const titles = { products: pid ? 'Edit product' : 'Products', orders: q().get('order') || 'Orders', account: 'Account', analytics: 'Sales' };
    let content;
    try {
      content = ({ overview, products, inventory, orders, sales, cases, soon, testers, events, channels, delivery, flags, account })[tab]?.(o)
        ?? (tab === 'reviews' ? reviewsRenderer(o, false)
          : tab === 'lots' ? window.BCCLotsOps.render(o, false)
          : tab === 'analytics' ? empty('Analytics has moved', 'Sales now shows period totals, products and refunds.', link('Open Sales', '/ops/sales', 'op-primary'))
          : empty('Page not found', 'Choose a section from the menu.'));
    } catch (err) { console.error(err); content = empty('This page couldn’t load', err.message || 'Try Refresh.', button('Refresh', 'refresh')); }
    const badge = { orders: o.orders.filter(x => ['paid', 'packing'].includes(x.state)).length, cases: o.cases.filter(x => x.state !== 'resolved' && x.kind === 'safety').length };
    const pageAction = tab === 'inventory' ? link('＋ Add batch', '/ops/inventory?new=1' + (q().get('product') ? '&product=' + encodeURIComponent(q().get('product')) : ''), 'op-primary') : '';
    const nav = NAV.map(([group, items]) => `${group ? `<p class="op-nav-label">${group}</p>` : ''}${items.map(([id, label, icon]) => `<a class="${id === tab ? 'is-active' : ''}" href="/ops${id === 'overview' ? '' : '/' + id}" ${id === tab ? 'aria-current="page"' : ''}><span class="op-nav-icon" aria-hidden="true">${icon}</span><span>${label}</span>${badge[id] ? `<b aria-label="${badge[id]} need attention">${badge[id]}</b>` : ''}</a>`).join('')}`).join('');
    const MAIN = ['overview', 'orders', 'products', 'inventory'];
    const more = TABS.filter(t => !MAIN.includes(t[0]));
    const tabbar = `<nav class="op-tabbar" aria-label="Main sections">${MAIN.map(id => { const t = TABS.find(x => x[0] === id); return `<a href="/ops${id === 'overview' ? '' : '/' + id}" ${id === tab ? 'aria-current="page" class="is-active"' : ''}><span aria-hidden="true">${t[2]}</span>${id === 'overview' ? 'Home' : id === 'inventory' ? 'Stock' : t[1]}${badge[id] ? `<b>${badge[id]}</b>` : ''}</a>`; }).join('')}<details class="op-tabbar-more"><summary class="${more.some(t => t[0] === tab) || tab === 'account' ? 'is-active' : ''}"><span aria-hidden="true">⋯</span>More${badge.cases ? '<b>' + badge.cases + '</b>' : ''}</summary><div class="op-tabbar-sheet">${more.map(([id, label, icon]) => `<a href="/ops/${id}" ${id === tab ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${label}${badge[id] ? `<b>${badge[id]}</b>` : ''}</a>`).join('')}<a href="/ops/account"><span aria-hidden="true">◎</span>Account &amp; password</a>${link('View storefront ↗', '/?design=e', 'op-quiet')}${button('Sign out', 'logout', '', 'op-small')}</div></details></nav>`;
    return `<div class="op-layout"><a class="op-skip" href="#main">Skip to content</a><aside class="op-sidebar"><a class="op-brand" href="/ops" aria-label="Operations overview"><img src="/web/media/brand-horizontal.svg" alt="Body Café Co."><span>Operations</span></a><nav class="op-nav" aria-label="Operations sections">${nav}</nav><div class="op-sidebar-bottom">${link('View storefront ↗', '/?design=e', 'op-quiet op-block')}<a href="/ops/account" class="op-owner" ${tab === 'account' ? 'aria-current="page"' : ''}><span aria-hidden="true">BC</span><div><strong>Store admin</strong><small>Account & password</small></div></a>${button('Sign out', 'logout', '', 'op-block')}</div></aside><main id="main" class="op-main" tabindex="-1"><header class="op-topbar"><span class="op-crumb">Operations <i aria-hidden="true">/</i> ${h(found?.[1] || titles[tab] || 'Account')}</span><div class="op-topbar-actions">${button('Refresh', 'refresh', '', 'op-small')}<span class="op-mobile-account">${link('Account', '/ops/account', 'op-small')}${button('Sign out', 'logout', '', 'op-small')}</span></div></header><div class="op-content"><div class="op-page-title"><h1>${h(titles[tab] || found?.[1] || 'Account')}</h1>${pageAction}</div>${content}</div></main>${tabbar}</div>`;
  }

  /* ---------------------------------------------------------------- dialogs & mutations */
  function modal(title, body, opener) {
    document.getElementById('op-dialog')?.remove();
    const d = document.createElement('dialog'); d.id = 'op-dialog'; d.className = 'op-dialog'; d.setAttribute('aria-labelledby', 'op-dialog-t');
    d.innerHTML = `<div class="op-card-title"><h2 id="op-dialog-t">${h(title)}</h2>${button('Close', 'close-dialog', '', 'op-small')}</div>${body}`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { if (opener && opener.isConnected) opener.focus(); d.remove(); });
    d.showModal();
    d.querySelector('input:not([type=hidden]),select,textarea')?.focus();
  }
  async function mutate(action, data) {
    const result = await A().api('/admin/' + action, data);
    dirty = false;
    document.getElementById('op-dialog')?.close();
    await A().refreshCatalog(); await A().rerender(); A().toast('Changes saved.');
    return result;
  }
  const batchById = id => records.batches.find(b => b.id === id);
  function actionModal(action, id, opener) {
    const note = (label = 'Note', required = true) => area({ name: 'remarks', label, rows: 2, attrs: `${required ? 'minlength="5"' : ''} maxlength="1000"`, required });
    const form = (op, body, submit, extra = '') => `<form data-op-form="action" data-action="${op}" data-id="${h(id)}" ${extra}>${body}${formEnd(submit)}</form>`;
    if (action === 'batch-adjust') {
      const v = batchView(batchById(id));
      return modal('Adjust stock · ' + id, form('batch_adjust', `<p class="op-modal-summary">${h(productName(v.b.product))} · on hand <strong>${fmt(v.onHand)}</strong> · reserved ${fmt(v.reserved)} · available ${fmt(v.sellable)}</p>${select({ name: 'kind', label: 'What happened?', items: [['receive', 'Received more stock'], ['damage', 'Units damaged'], ['write_off', 'Write off units'], ['count_correction', 'Physical count correction']], attrs: 'data-adjust-kind', wide: true })}${field({ name: 'units', label: 'Units received', type: 'number', attrs: 'min="0" step="1" inputmode="numeric" data-adjust-units', required: true, id: 'op-adjust-units' })}<p class="op-adjust-preview" data-adjust-preview role="status"></p>${note('Reason')}`, 'Apply adjustment', `data-on-hand="${v.onHand}" data-free-stock="${num(v.b.available)}"`), opener);
    }
    if (action === 'batch-settings') {
      const v = batchView(batchById(id));
      return modal('Batch settings · ' + id, form('batch_settings', `<div class="op-form-grid">${field({ name: 'location', label: 'Storage location', value: v.location, attrs: 'maxlength="120"', required: true })}${field({ name: 'low_stock_threshold', label: 'Low-stock alert at (units)', value: v.setThreshold ? v.threshold : '', type: 'number', attrs: 'min="0" step="1" inputmode="numeric"', required: true })}</div>${note('Note')}`, 'Save settings'), opener);
    }
    if (action === 'batch-release') return modal('Release batch · ' + id, form('batch_release', `<p class="op-muted">Released units can be allocated to new orders straight away.</p><label class="op-check"><input type="checkbox" name="evidence_confirmed" required><span>I have checked the batch evidence and it is eligible for release.</span></label>${note('Release note')}`, 'Release batch'), opener);
    if (action === 'batch-quarantine') return modal('Quarantine batch · ' + id, form('quarantine', `<p class="op-muted">Quarantine stops new allocation and shipping from this batch immediately. Customers don’t see it.</p>${note('Reason')}`, 'Quarantine batch', ''), opener);
    if (action === 'product-publish') {
      if (dirty) throw Error('Save your edits as a draft before publishing.');
      const p = records.products.find(x => x.id === id), d = p.draft || p;
      if (!visibleImages(d.gallery).length) throw Error('Publishing needs at least one visible image in the saved draft.');
      return modal('Publish ' + p.name, form('product_publish', `<p class="op-muted">The saved draft goes live on the website now. ${visibleImages(d.gallery).length} image${visibleImages(d.gallery).length === 1 ? '' : 's'} will be shown.</p>${note('Change note')}`, 'Publish now', `data-version="${h(p.edit_version || 0)}"`), opener);
    }
    if (action === 'product-archive') { if (dirty) throw Error('Save or discard your edits first.'); const p = records.products.find(x => x.id === id); return modal('Hide ' + p.name, form('product_archive', `<p class="op-muted">The product page and cards are removed from the website. Orders and records are kept.</p>${note('Reason')}`, 'Hide product'), opener); }
    if (action === 'refund') {
      const o = records.orders.find(x => x.id === id), max = Math.max(0, num(o.total) - num(o.refunded_amount));
      return modal('Record refund · ' + id, form('refund', `${field({ name: 'amount', label: 'Refund amount (₹)', value: max, type: 'number', attrs: `readonly min="1" max="${max}" step="1" inputmode="numeric"`, required: true, help: `Order total ${cash(o.total)}.` })}${note('Reason')}`, 'Record refund'), opener);
    }
    if (action === 'flag') { const on = !!records.flags[id]; return modal((on ? 'Pause ' : 'Enable ') + id.replaceAll('_', ' '), form('flags_update', `<input type="hidden" name="key" value="${h(id)}"><input type="hidden" name="value" value="${!on}"><p class="op-muted">${on ? 'Enabled → paused' : 'Paused → enabled'}. This applies straight away.</p>${note('Note')}`, on ? 'Pause' : 'Enable'), opener); }
  }
  function adjustPreview(form) {
    const kind = form.querySelector('[data-adjust-kind]')?.value, units = parseInt(form.querySelector('[data-adjust-units]')?.value, 10), onHand = num(form.dataset.onHand);
    const label = form.querySelector('label[for="op-adjust-units"]'), out = form.querySelector('[data-adjust-preview]');
    if (label) label.firstChild.textContent = { receive: 'Units received', damage: 'Units damaged', write_off: 'Units to write off', count_correction: 'Counted units on hand' }[kind] + ' ';
    if (!out) return;
    if (!Number.isInteger(units)) { out.textContent = ''; return; }
    const delta = kind === 'receive' ? units : kind === 'count_correction' ? units - onHand : -units;
    out.textContent = `Change ${delta > 0 ? '+' : delta < 0 ? '−' : ''}${fmt(Math.abs(delta))} · on hand becomes ${fmt(kind === 'damage' ? onHand : onHand + delta)}${kind === 'damage' ? ' · damaged units stay in physical stock and cannot sell' : ''}`;
    out.classList.toggle('is-neg', delta < 0);
  }
  function buildAction(f, data, requestId) {
    const op = f.dataset.action, id = f.dataset.id, base = { id, remarks: (data.remarks || '').trim(), request_id: requestId };
    if (op === 'batch_adjust') {
      const units = parseInt(data.units, 10), onHand = num(f.dataset.onHand);
      if (!Number.isInteger(units) || units < 0) throw Error('Enter a whole number of units.');
      let quantity = data.kind === 'receive' ? units : data.kind === 'count_correction' ? units - onHand : -units;
      if (data.kind !== 'count_correction' && units < 1) throw Error('Enter at least 1 unit.');
      if (data.kind === 'count_correction' && quantity === 0) throw Error('The count matches the recorded on-hand quantity. Nothing to correct.');
      if (quantity < 0 && onHand + quantity < 0) throw Error('That would take on-hand stock below zero.');
      return { ...base, quantity, kind: data.kind };
    }
    if (op === 'delivery_update') { const n = k => { const v = String(data[k] ?? '').trim(); if (!/^[0-9]{1,6}$/.test(v)) throw Error('Enter each amount as whole rupees.'); return parseInt(v, 10); }; return { ...base, free_from: n('free_from'), fee: n('fee'), cod_fee: n('cod_fee'), cod_max: n('cod_max'), quick_fee: n('quick_fee'), quick_fee_free: n('quick_fee_free'), quick_pins: String(data.quick_pins || '') }; }
    if (op === 'batch_settings') return { ...base, location: (data.location || '').trim(), low_stock_threshold: parseInt(data.low_stock_threshold, 10) };
    if (op === 'batch_release') return { ...base, evidence_confirmed: data.evidence_confirmed === 'on' };
    if (op === 'quarantine') return { ...base, batch: id, reason: base.remarks };
    if (op === 'product_publish') return { ...base, version: Number(f.dataset.version) };
    if (op === 'refund') { const amount = parseInt(data.amount, 10); if (!(amount >= 1)) throw Error('Enter a refund amount of at least ₹1.'); return { ...base, amount }; }
    if (op === 'flags_update') return { ...base, key: data.key, value: data.value === 'true' };
    return base;
  }

  /* ---------------------------------------------------------------- product editor behaviour */
  function showSection(form, sid, focus) {
    form.querySelectorAll('[role=tab]').forEach(t => { const on = t.dataset.id === sid; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    form.querySelectorAll('[role=tabpanel]').forEach(p => { p.hidden = p.id !== 'pp-' + sid; });
    const u = new URL(location.href); u.searchParams.set('section', sid); history.replaceState(history.state, '', u.pathname + u.search);
  }
  function productFromForm(f) {
    const v = k => { const el = f.elements.namedItem(k); return el && 'value' in el ? String(el.value).trim() : ''; };
    const product = Object.fromEntries(SCALARS.map(k => [k, v(k)]));
    product.price = Number(v('price'));
    product.label_front = Object.fromEntries(['category','descriptor','claim','mark','barcode'].map(k => [k,v('front_' + k)]));
    product.label_timing = Object.fromEntries(['morning','noon','night'].map(k => [k,v('timing_' + k)]));
    for (const k of ['directions_tag','customer_care','pack_printed']) product[k] = v(k);
    product.label_badges = v('label_badges').split('\n').map(x=>x.trim()).filter(Boolean);
    product.supplement_facts = {serving:v('facts_serving'), notes:v('facts_notes').split('\n').map(x=>x.trim()).filter(Boolean),
      rows:rowsFrom(f,'[data-fact-row]',['name','amount','rda','level']).map((x,i)=>({...x,level:Number(x.level)||0,active:f.querySelectorAll('[data-fact-row]')[i].querySelector('[data-k="active"]').checked})).filter(x=>x.name||x.amount||x.rda)};
    product.gallery = galleryFromForm(f);
    product.faqs = filledRows(rowsFrom(f, '[data-faq-row]', ['question', 'answer']), ['question', 'answer']);
    product.sources = filledRows(rowsFrom(f, '[data-source-row]', ['title', 'url']), ['title', 'url']);
    product.related_product_ids = [...f.querySelectorAll('[name=related]:checked')].map(x => x.value).slice(0, 6);
    return product;
  }
  function invalid(f, el, msg) {
    const panel = el.closest('[role=tabpanel]');
    if (panel?.hidden) showSection(f, panel.id.slice(3));
    if (msg) el.setCustomValidity(msg);
    el.reportValidity(); el.focus();
    if (msg) el.addEventListener('input', () => el.setCustomValidity(''), { once: true });
    return false;
  }
  function validateProduct(f, p) {
    const bad = [...f.elements].find(el => el.willValidate && !el.checkValidity());
    if (bad) return invalid(f, bad);
    if (p.home_highlight.split(/\s+/).filter(Boolean).length > 4) return invalid(f, f.elements.namedItem('home_highlight'), 'Use at most four words.');
    if (p.gallery.length > 30) throw Error('Use up to 30 images, including hidden ones.');
    const faq = [...f.querySelectorAll('[data-faq-row]')].find(r => { const a = r.querySelector('[data-k=question]').value.trim(), b = r.querySelector('[data-k=answer]').value.trim(); return !!a !== !!b; });
    if (faq) { const el = faq.querySelector('[data-k=question]').value.trim() ? faq.querySelector('[data-k=answer]') : faq.querySelector('[data-k=question]'); return invalid(f, el, 'Each question needs an answer.'); }
    const src = [...f.querySelectorAll('[data-source-row]')].find(r => { const t = r.querySelector('[data-k=title]').value.trim(), u = r.querySelector('[data-k=url]').value.trim(); return (t || u) && (!t || !/^https:\/\/\S+$/.test(u)); });
    if (src) { const t = src.querySelector('[data-k=title]'); return invalid(f, t.value.trim() ? src.querySelector('[data-k=url]') : t, t.value.trim() ? 'Use a full https:// link.' : 'Add a title for this source.'); }
    const checks = f.elements.namedItem('ingredient_checks');
    if (checks && checks.value.split('\n').some(l => l.trim() && !l.includes('|'))) return invalid(f, checks, 'Write each line as: Title | explanation');
    if (p.faqs.length > 20 || p.sources.length > 20) throw Error('Use up to 20 questions and 20 sources.');
    return true;
  }
  function refreshCounts(f) {
    const p = productFromForm(f);
    SECTIONS.forEach(s => { const el = f.querySelector(`[data-count="${s.id}"]`); if (el) el.textContent = sectionCount(s, p); });
  }
  function rerenderGallery(f, gallery, focusSel) {
    document.getElementById('op-gallery').innerHTML = galleryRows(gallery);
    dirty = true; refreshCounts(f);
    if (!focusSel) return;
    const el = document.querySelector(focusSel);
    (el && !el.disabled ? el : el?.closest('[data-gallery-row]')?.querySelector('input:not(:disabled),button:not(:disabled)') || document.getElementById('op-image-upload'))?.focus();
  }
  function rerenderRepeat(f, kind, mutateList) {
    const isFaq = kind === 'faq', keys = isFaq ? ['question', 'answer'] : ['title', 'url'];
    const list = rowsFrom(f, isFaq ? '[data-faq-row]' : '[data-source-row]', keys); mutateList(list);
    const box = document.getElementById(isFaq ? 'op-faqs' : 'op-sources');
    box.innerHTML = isFaq ? faqRows(list) : sourceRows(list);
    const add = f.querySelector(`[data-op="${kind}-add"]`); if (add) add.disabled = list.length >= 20;
    dirty = true; refreshCounts(f);
    return box;
  }
  function labelPreview(p) {
    const sf=p.supplement_facts || {}, values={...(p.label_front || {}), ...(p.label_timing || {}), directions_tag:p.directions_tag, customer_care:p.customer_care, pack_printed:p.pack_printed, badges:(p.label_badges || []).join(' · ')};
    return '<h3 class="op-h3">Pack &amp; supplement facts</h3><dl class="op-dl">'+Object.entries(values).filter(([,v])=>v).map(([k,v])=>'<div><dt>'+h(k.replaceAll('_',' '))+'</dt><dd>'+lines(v)+'</dd></div>').join('')+'</dl><p>'+h(sf.serving || '')+'</p>'+table(['Nutrient / ingredient','Amount','% RDA'],(sf.rows || []).map(r=>[h(r.name),h(r.amount),h(r.rda)]),{size:40})+(sf.notes || []).map(n=>'<p>'+h(n)+'</p>').join('');
  }
  function previewModal(id, opener) {
    const p = records.products.find(x => x.id === id).draft, shown = visibleImages(p.gallery);
    const blocks = SECTIONS.filter(s => s.fields).map(s => { const items = s.fields.filter(f => String(p[f.name] || '').trim()); return items.length ? `<h3 class="op-h3">${s.label}</h3><dl class="op-dl">${items.map(f => `<div><dt>${h(f.label)}</dt><dd>${lines(p[f.name])}</dd></div>`).join('')}</dl>` : ''; }).join('');
    modal('Saved draft preview', `<div class="op-draft-preview"><div class="op-draft-images">${shown.map((g, i) => `<figure><img src="${h(g.src)}" alt="${h(g.alt)}"><figcaption><strong>${i + 1}</strong> ${h(i === 0 ? 'Card' : 'Gallery')}${g.caption ? ' · ' + h(g.caption) : ''}</figcaption></figure>`).join('') || '<p class="op-muted">No visible images.</p>'}</div><p class="op-eyebrow">${h(p.category)} · ${h(p.format)}</p><h3 class="op-draft-name">${h(p.name)}</h3><p>${h(p.subtitle)}</p><p><strong>${cash(p.price)}</strong>${p.pack_size ? ' · ' + h(p.pack_size) : ''}</p>${blocks}${labelPreview(p)}${(p.faqs || []).length ? `<h3 class="op-h3">FAQs</h3><dl class="op-dl">${p.faqs.map(x => `<div><dt>${h(x.question)}</dt><dd>${lines(x.answer)}</dd></div>`).join('')}</dl>` : ''}${(p.sources || []).length ? `<h3 class="op-h3">Sources</h3><ol>${p.sources.map(x => `<li><a href="${h(x.url)}" target="_blank" rel="noopener">${h(x.title)}</a></li>`).join('')}</ol>` : ''}${(p.related_product_ids || []).length ? `<h3 class="op-h3">Related</h3><p>${p.related_product_ids.map(r => h(productName(r))).join(', ')}</p>` : ''}</div>`, opener);
  }
  function exportCurrent() {
    const tab = location.pathname.split('/')[2];
    if (tab === 'inventory') {
      const rows = records.batches.map(batchView).map(v => [productName(v.b.product), v.b.product, v.b.id, v.location, v.b.expiry ? new Date(v.b.expiry * 1000).toISOString().slice(0, 10) : '', v.onHand, v.reserved, v.sellable, v.held, v.heldReason, v.damaged, v.threshold, v.status]);
      return downloadCSV('body-cafe-inventory.csv', ['Product', 'Product ID', 'Batch', 'Location', 'Expiry', 'On hand', 'Reserved', 'Available', 'Not sellable', 'Reason', 'Damaged', 'Low-stock alert', 'Status'], rows);
    }
    const source = { products: records.products.map(p => ({ ...p, state: p.draft ? 'draft' : p.published ? 'published' : 'hidden' })), orders: records.orders, cases: records.cases }[tab] || [];
    const list = filtered(source), keys = [...new Set(list.flatMap(Object.keys))].filter(k => !['draft', 'data', 'internal_notes', 'internal'].includes(k));
    downloadCSV('body-cafe-' + tab + '.csv', keys, list.map(x => keys.map(k => x[k])));
  }
  function exportSales(kind) {
    const s = records.sales; if (!s) throw Error('Sales figures aren’t loaded.');
    const name = `body-cafe-sales-${kind}-${s.group}-${s.from}-to-${s.to}.csv`, T = s.totals || {};
    if (kind === 'periods') return downloadCSV(name, ['Period', 'Label', 'Orders', 'Units', 'Gross sales (INR)', 'Discounts (INR)', 'Shipping (INR)', 'Refunds (INR)', 'Net sales (INR)'], [...(s.periods || []).map(p => [p.period, p.label, p.orders, p.units, p.gross_sales, p.discounts, p.shipping, p.refunds, p.net_sales]), ['Total', '', T.orders, T.units, T.gross_sales, T.discounts, T.shipping, T.refunds, T.net_sales]]);
    downloadCSV(name, ['Product ID', 'Product', 'Units', 'Gross sales (INR)', 'Discounts (INR)', 'Refunds (INR)', 'Net sales (INR)'], (s.products || []).map(p => [p.id, p.name, p.units, p.gross_sales, p.discounts, p.refunds, p.net_sales]));
  }

  /* ---------------------------------------------------------------- events */
  document.addEventListener('submit', async e => {
    const f = e.target; if (!(f instanceof HTMLFormElement) || !f.matches('[data-op-form]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const data = Object.fromEntries(new FormData(f)), kind = f.dataset.opForm, submit = f.querySelector('[type=submit]'), box = f.querySelector('.op-error');
    if (box) box.textContent = '';
    const requestId = f.dataset.requestId || (f.dataset.requestId = uuid());
    if (submit) submit.disabled = true;
    try {
      if (kind === 'filter') { const u = new URL(location.href); (f.dataset.clear || 'q,status,page').split(',').forEach(k => u.searchParams.delete(k)); Object.entries(data).forEach(([k, v]) => { if (v) u.searchParams.set(k, v); }); A().navigate(u.pathname + u.search); return; }
      if (kind === 'sales-filter') { if (data.from && data.to && data.from > data.to) throw Error('The start date must be on or before the end date.'); A().navigate(salesHref({ from: data.from, to: data.to, product: data.product })); return; }
      if (kind === 'login') { await A().api('/admin/login', data); f.reset(); await A().session(); await A().rerender(); return; }
      if (kind === 'password') { if (data.new_password !== data.confirm_password) throw Error('The new passwords don’t match.'); await A().api('/admin/password', data); f.reset(); await A().session(); await A().rerender(); A().toast('Password changed. Sign in with your new password.'); return; }
      if (kind === 'product') {
        const product = productFromForm(f);
        if (!validateProduct(f, product)) return;
        const section = f.querySelector('[role=tab][aria-selected=true]')?.dataset.id || 'essentials';
        const r = await A().api('/admin/product_save', { product, version: Number(f.dataset.version), remarks: (data.remarks || '').trim(), request_id: requestId });
        dirty = false; await A().refreshCatalog();
        A().navigate('/ops/products?product=' + encodeURIComponent(r.id || product.id) + '&section=' + section);
        A().toast('Draft saved. Publish when you’re ready.'); return;
      }
      if (kind === 'batch') return await mutate('batch_create', { product: data.product, id: data.id.trim(), manufactured: data.manufactured, expiry: Date.parse(data.expiry + 'T23:59:59+05:30') / 1000, quantity: Number(data.quantity), location: (data.location || '').trim(), low_stock_threshold: data.low_stock_threshold === '' ? undefined : Number(data.low_stock_threshold), remarks: data.remarks, request_id: requestId });
      if (kind === 'order') return await mutate('order_update', { ...data, request_id: requestId, id: f.dataset.id });
      if (kind === 'ship-quote') { const n = k => Number(data[k]); const quoted = await mutate('ship_quote', { id: f.dataset.id, weight_g: n('weight_g'), length: n('length'), width: n('width'), height: n('height') }); A().toast(quoted && quoted.warning ? 'Prices ready from one service. ' + quoted.warning : 'Prices ready. Choose a courier.'); return; }
      if (kind === 'ship-book') { { const pick = f.querySelector('input[name=code]:checked'), service = pick?.dataset.via || 'Shipneer', name = pick?.closest('label')?.querySelector('span')?.firstChild?.textContent.trim(), price = pick?.closest('label')?.querySelector('strong')?.textContent; if (!confirm(`Book ${name} for ${price}? Your ${service} account is charged.`)) return; } const booked = await mutate('ship_book', { id: f.dataset.id, code: data.code, request_id: requestId }); A().toast(booked && booked.pickup === false ? 'Courier booked, but pickup was not scheduled. Ask for pickup in the Shiprocket panel.' : 'Courier booked. Print the label.'); return; }
      if (kind === 'ship-restock') { if (!confirm('Put these units back in stock and cancel the order?')) return; await mutate('ship_restock', { id: f.dataset.id, remarks: data.remarks, request_id: requestId }); A().toast('Back in stock. Record the refund when it’s paid.'); return; }
      if (kind === 'ship-cancel') { await mutate('ship_cancel', { id: f.dataset.id, remarks: data.remarks, request_id: requestId }); A().toast('Booking cancelled.'); return; }
      if (kind === 'case') return await mutate('case', { ...data, id: f.dataset.id });
      if (kind === 'action') return await mutate(f.dataset.action, buildAction(f, data, requestId));
    } catch (err) { if (box) box.textContent = err.message; else A().toast(err.message); }
    finally { if (submit && submit.isConnected) submit.disabled = false; }
  }, true);

  // Whole table rows open their record; links and buttons inside keep their own behaviour.
  document.addEventListener('focusin', e => { if (e.target.id === 'op-soon-all') e.target.select(); });
  document.addEventListener('click', e => {
    const row = e.target.closest('tr[data-href]'); if (!row || e.target.closest('a,button,input,select,textarea,label')) return;
    if (e.metaKey || e.ctrlKey) { window.open(row.dataset.href, '_blank'); return; }
    A().navigate(row.dataset.href);
  });
  // The phone "More" menu closes when you tap outside it or pick a page.
  document.addEventListener('click', e => {
    const menu = document.querySelector('.op-tabbar-more[open]'); if (!menu) return;
    if (!e.target.closest('.op-tabbar-sheet, .op-tabbar-more > summary') || e.target.closest('.op-tabbar-sheet a')) menu.open = false;
  });
  // Search as you type; dropdown filters apply on change.
  let searchTimer;
  document.addEventListener('input', e => {
    const box = e.target.closest('input[data-live-search]'); if (!box) return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { const pos = box.selectionStart; box.form.requestSubmit(); setTimeout(() => { const again = document.getElementById('op-q'); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (_) {} } }, 60); }, 350);
  });
  document.addEventListener('change', e => { const sel = e.target.closest('select[data-auto-submit]'); if (sel) sel.form.requestSubmit(); });
  // Courier and tracking fields only matter for a parcel sent without a booking made here.
  document.addEventListener('change', e => {
    const sel = e.target.closest('[data-op-form="order"] select[name="state"]'); if (!sel) return;
    const box = sel.form.querySelector('[data-ship-manual]'); if (box && shipConnected(records || {})) box.hidden = sel.value !== 'shipped';
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-op]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const action = b.dataset.op, id = b.dataset.id, form = b.closest('form');
    try {
      if (action === 'logout') { await A().api('/admin/logout', {}); dirty = false; await A().session(); await A().rerender(); return; }
      if (action === 'refresh') { A().invalidateOps(); await A().session(); await A().refreshCatalog(); await A().rerender(); A().toast('Up to date.'); return; }
      if (action === 'close-dialog') { document.getElementById('op-dialog')?.close(); return; }
      if (action === 'editor-tab') { showSection(form, id); return; }
      if (action.startsWith('image-')) {
        const g = galleryFromForm(form), i = Number(id);
        if (action === 'image-remove') { if (!confirm('Remove this image from the product? Save the draft to apply.')) return; g.splice(i, 1); return rerenderGallery(form, g, `#op-gallery [data-gallery-row]:nth-child(${Math.min(i, g.length - 1) + 1}) [data-op="image-remove"]`); }
        let to = i;
        if (action === 'image-up' && i > 0) to = i - 1;
        if (action === 'image-down' && i < g.length - 1) to = i + 1;
        if (action === 'image-first') { g[i].visible = true; to = 0; }
        const [item] = g.splice(i, 1); g.splice(to, 0, item);
        return rerenderGallery(form, g, `#op-gallery [data-gallery-row]:nth-child(${to + 1}) [data-op="${action}"]`);
      }
      if (action === 'faq-add' || action === 'source-add') { const k = action.split('-')[0], box = rerenderRepeat(form, k, l => l.push(k === 'faq' ? { question: '', answer: '' } : { title: '', url: '' })); box.lastElementChild?.querySelector('input')?.focus(); return; }
      if (action === 'faq-remove' || action === 'source-remove') { const k = action.split('-')[0], box = rerenderRepeat(form, k, l => l.splice(Number(id), 1)); const next = (box.children[Number(id)] || box.lastElementChild)?.querySelector('input'); (next || form.querySelector(`[data-op="${k}-add"]`))?.focus(); return; }
      if (action === 'fact-add') { const list=document.querySelector('#op-facts'); if(list.children.length>=40) throw Error('Use up to 40 fact rows.'); list.insertAdjacentHTML('beforeend',factRows([{name:'',amount:'',rda:'',level:0,active:false}])); dirty=true; return; }
      if (action === 'fact-remove') { b.closest('[data-fact-row]').remove(); dirty=true; return; }
      if (action === 'product-preview') return previewModal(id, b);
      if (action === 'ship-track') { b.disabled = true; try { await mutate('ship_track', { id }); } finally { if (b.isConnected) b.disabled = false; } return; }
      if (action === 'export') return exportCurrent();
      if (action === 'sales-export-periods') return exportSales('periods');
      if (action === 'sales-export-products') return exportSales('products');
      actionModal(action, id, b);
    } catch (err) { A().toast(err.message); }
  }, true);

  document.addEventListener('keydown', e => {
    const t = e.target.closest?.('.op-tabs [role=tab]'); if (!t || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const tabs = [...t.parentElement.querySelectorAll('[role=tab]')], i = tabs.indexOf(t);
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    showSection(t.closest('form'), tabs[n].dataset.id, true);
  });

  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.matches('[data-gallery-visible]')) { const f = t.closest('form'), row = t.closest('[data-gallery-row]'), i = [...row.parentElement.children].indexOf(row); return rerenderGallery(f, galleryFromForm(f), `#op-gallery [data-gallery-row]:nth-child(${i + 1}) [data-gallery-visible]`); }
    if (t.matches('[name=related]')) { const f = t.closest('form'), all = [...f.querySelectorAll('[name=related]')], n = all.filter(x => x.checked).length; all.forEach(x => { x.disabled = !x.checked && n >= 6; }); refreshCounts(f); }
    if (t.matches('[data-adjust-kind]')) adjustPreview(t.closest('form'));
    if (t.id !== 'op-image-upload') return;
    const form = t.closest('form'), status = document.getElementById('op-upload-status'); const gallery = galleryFromForm(form);
    try {
      for (const file of t.files) {
        if (gallery.length >= 30) throw Error('A product can have up to 30 images, including hidden ones.');
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error(file.name + ': use JPEG, PNG or WebP.');
        if (file.size > 5 * 1024 * 1024) throw Error(file.name + ' is larger than 5 MB.');
        status.textContent = 'Uploading ' + file.name + '…';
        const r = await fetch('/api/admin/catalog-image', { method: 'POST', headers: { 'X-CSRF-Token': A().csrf(), 'Content-Type': file.type }, body: file });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw Error(out.error || 'Upload failed.');
        gallery.push({ ...out, alt: out.alt || form.elements.namedItem('name')?.value || file.name.replace(/\.[^.]+$/, ''), label: out.label || '', caption: out.caption || '', visible: true });
        rerenderGallery(form, gallery);
      }
      status.textContent = 'Uploaded. Check the alt text, then save the draft to attach the images.';
    } catch (err) { status.textContent = err.message; }
    t.value = '';
  });
  document.addEventListener('input', e => {
    const f = e.target.closest('[data-op-form="product"]');
    if (f) { dirty = true; if (e.target.matches('textarea,input:not([type=file])')) { clearTimeout(f._c); f._c = setTimeout(() => refreshCounts(f), 250); } }
    if (e.target.matches('[data-adjust-units]')) adjustPreview(e.target.closest('form'));
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (dirty && a && !a.getAttribute('href').startsWith('#') && location.pathname.startsWith('/ops')) { if (!confirm('Leave the product editor? Unsaved changes will be lost.')) { e.preventDefault(); e.stopImmediatePropagation(); } else dirty = false; }
  }, true);
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  window.BCCOps = { render };
})();

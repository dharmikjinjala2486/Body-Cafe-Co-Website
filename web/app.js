/* Body Café Co. — storefront preview.
   View layer: templates + interaction. Data, cart, checkout, account and ops logic live further down. */
/* Variant E Part 2 is the storefront; variant B is the one design kept in the preview Archive.
   Parts 1, 3 and 4 and variants A, C, D and H were removed on 18 Dec 2026: their old links open Part 2. */
const DESIGNS = ["b", "e", "f", "g", "h", "i", "j"];
/* The two "café with no coffee" variants (20 Dec 2026): F · The Café and G · The Brew. They are new designs, unrelated to the
   F and G removed on 18 Dec 2026. Each draws its own homepage (web/cafe-f.*, web/cafe-g.*) with its own header and footer
   (web/cafe.*); every other page is Variant E Part 2's, inside that header and footer. */
const CAFE_LABELS = [
  ["f", "Variant F · The Café"],
  ["g", "Variant G · The Brew"],
];
/* Before launch (20 Dec 2026): H · The Window and I · The Countdown (web/cafe-soon.*, cafe-h.*, cafe-i.*). They sell nothing. Their
   inner pages are F's and G's, so the body carries that café's letter, with data-soon naming the variant that is open. */
const SOON = { h: "f", i: "g", j: "f" }; // J · Coming Soon (21 Dec 2026, web/cafe-j.*) is one page: no header, footer or inner pages
const SOON_LABELS = [
  ["h", "Variant H · The Window"],
  ["i", "Variant I · The Countdown"],
  ["j", "Variant J · Coming Soon (one page)"],
];
const isCafe = (d) => d === "f" || d === "g" || !!SOON[d];
// The design that draws the current page: the café variants draw their homepage and borrow Part 2 for the rest.
const skin = () => (isCafe(activeDesign) && location.pathname !== "/" ? "e" : activeDesign);
const DESIGN_LABELS = [
  ["b", "B", "Expressive everyday"],
];
// Production uses E; local and connected previews keep the comparison controls.
const availableDesigns = () => window.BCCRelease?.production ? ["e"] : DESIGNS;
let activeDesign = "e";
// Variant E parts, chosen with ?part=…: 2 (Creative, the default), 5 (Content Focus) and 6 (Experimental). All three run as
// Part 2 on the store API (deploy/connected-runtime.js mirrors this choice in connected builds). Any other value opens Part 2.
const DEFAULT_PART = "2";
let activePart = DEFAULT_PART;
const WORKING_PARTS = ["2", "5", "6"];
// Part 5 is "Part 2 · Content Focus": it runs as Part 2 and marks the body so its own changes can be scoped to body[data-content-focus="1"].
const CONTENT_FOCUS_PART = "5";
const EXPERIMENTAL_PART = "6";
function syncDesign() {
  const params = new URL(location.href).searchParams;
  const requested = params.get("design");
  let stored = null;
  try { stored = sessionStorage.getItem("bcc-design"); } catch {}
  const available = availableDesigns();
  // A link that names a design opens it; one that names a removed or unknown design opens Part 2, whatever was open before.
  activeDesign = location.pathname.startsWith("/ops") ? "e" : available.includes(requested) ? requested : requested !== null || WORKING_PARTS.includes(params.get("part")) ? "e" : available.includes(stored) ? stored : available.includes(activeDesign) ? activeDesign : "e";
  try { sessionStorage.setItem("bcc-design", activeDesign); } catch {}
  const storefront = skin() === "e" && !location.pathname.startsWith("/ops");
  activePart = !storefront || isCafe(activeDesign) || window.BCCRelease?.production ? DEFAULT_PART : WORKING_PARTS.includes(params.get("part")) ? params.get("part") : DEFAULT_PART;
  document.body.dataset.design = skin();
  document.body.dataset.cafe = isCafe(activeDesign) ? SOON[activeDesign] || activeDesign : "";
  if (SOON[activeDesign]) document.body.dataset.soon = activeDesign;
  else delete document.body.dataset.soon;
  // Content Focus and Experimental run as Part 2; variant B and the admin portal carry no part.
  document.body.dataset.variantEPart = storefront ? "2" : "";
  document.body.dataset.contentFocus = storefront && [CONTENT_FOCUS_PART, EXPERIMENTAL_PART].includes(activePart) ? "1" : "";
  document.body.dataset.experimental = storefront && activePart === EXPERIMENTAL_PART ? "1" : "";
}
syncDesign();
/* Where "home" is for the active direction: A/B return to their concept homepage. */
/* All four homepages now render in this app; the old A/B concept URLs redirect here. */
const designHome = () => "/";
const theme = () => (window.BCCSite && window.BCCSite.themes[skin()]) || null;
const $ = (s) => document.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const escape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const date = (n) => new Date(n * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const icon = (name) =>
  ({
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l-1 12.5h-11L5.5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5 18.5 12 13 17.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  })[name] || "";
function readCart() {
  try {
    const x = JSON.parse(localStorage.getItem("bcc-cart") || "[]");
    return Array.isArray(x)
      ? x.filter((i) => typeof i.id === "string" && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 10).map((i) => ({ id: i.id, quantity: i.quantity, ...(Number.isInteger(i.price) ? { price: i.price } : {}) }))
      : [];
  } catch {
    return [];
  }
}
const state = {
  catalog: [],
  bundles: [],
  flags: { ingredient_library: true },
  user: null,
  csrf: "",
  cart: readCart(),
  account: null,
  ops: null,
  filter: "all",
  otp: null,
  sessionReady: false,
  sessionScope: "",
  opsLoadedAt: 0,
};
const format = {
  "iron-bisglycinate": "Capsules",
  "l-theanine": "Capsules",
  "vitamin-d3-k2": "Softgels",
  "omega-3-fish-oil": "Softgels",
  "myo-d-chiro-inositol": "Capsules",
  "creatine-chews": "Chewable tablets",
  "psyllium-husk": "Capsules",
};
/* Cut-out bottle dimensions (height 1000). */
const bottleWidth = {
  "creatine-chews": 716,
  "iron-bisglycinate": 774,
  "l-theanine": 774,
  "myo-d-chiro-inositol": 716,
  "omega-3-fish-oil": 715,
  "psyllium-husk": 714,
  "vitamin-d3-k2": 667,
};
/* Short names for the large display type. */
const shortName = {
  "iron-bisglycinate": "Iron",
  "l-theanine": "Theanine",
  "vitamin-d3-k2": "D3 + K2",
  "omega-3-fish-oil": "Omega-3",
  "myo-d-chiro-inositol": "Inositol",
  "creatine-chews": "Creatine",
  "psyllium-husk": "Psyllium",
};
const product = (id) => state.catalog.find((p) => p.id === id);
const image = (p, cls = "", eager = false) =>
  p
    ? `<img class="bottle ${cls}" src="${escape(window.BCCBottleAssets.url(p.id))}" alt="${escape(p.name)} bottle" width="${bottleWidth[p.id] || 720}" height="1000" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`
    : "";
/* Text colour that reads on a given cap colour. */
function onCap(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Prefer brand ink/white; use black when neither reaches 4.5:1 for small text.
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  if (Math.max(ratio(L, 0.0236), ratio(L, 0.925)) < 4.5) return "#000000";
  return ratio(L, 0.0236) >= ratio(L, 0.925) ? "#2d2926" : "#f8f7f3";
}
const capStyle = (p) => `--cap:${p.color};--on-cap:${onCap(p.color)}`;
async function api(path, data) {
  if (data !== undefined && path.startsWith("/admin/")) state.opsLoadedAt = 0;
  if (window.BCCStaticPreview) return window.BCCStaticPreview.api(path, data);
  const res = await fetch("/api" + path, {
    method: data === undefined ? "GET" : "POST",
    headers: data === undefined ? {} : { "Content-Type": "application/json", "X-CSRF-Token": state.csrf },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const value = await res.json();
  if (!res.ok) {
    const err = new Error(value.error || "Please try again.");
    err.data = value;
    err.status = res.status;
    throw err;
  }
  return value;
}
/* The product page (web/product-page.js) reuses these instead of duplicating sign-in, API and cart logic. */
window.BCCApp = {
  api: (path, data) => api(path, data),
  csrf: () => state.csrf,
  flags: () => state.flags,
  user: () => state.user,
  catalog: () => location.pathname.startsWith("/ops") ? (state.ops?.products || state.catalog) : state.catalog,
  opsAction: (action, data) => opsAction(action, data),
  rerender: () => render(false),
  staticPreview: () => !!window.BCCStaticPreview,
  async signedIn() { await session(); },
  refreshCatalog: () => refreshCatalog(),
  toast: (m) => toast(m),
  keepDesignOnLinks: () => keepDesignOnLinks(),
  event: (name) => event(name),
  /* Shop: add without the toast (the card confirms), and record in-place URL changes. */
  addToBag: (id, quantity = 1) => add(id, quantity, { quiet: true }),
  bagCount: () => count(),
  /* The bag module (web/bag.js) and account module (web/account.js) share these. */
  cart: () => state.cart.map((i) => ({ ...i })),
  setCart(items) { state.cart = items.filter((i) => i.quantity > 0).map((i) => ({ id: i.id, quantity: Math.min(10, i.quantity), ...(typeof i.price === "number" ? { price: i.price } : {}) })); try { saveCart(); } catch {} renderHeaderCount(); },
  reloadCart() { state.cart = readCart(); renderHeaderCount(); },
  renderCount: () => renderHeaderCount(),
  navigate: (href) => navigate(href),
  session: () => session(),
  invalidateOps: () => { state.opsLoadedAt = 0; },
  account: () => state.account,
  routeChanged: () => { renderedRoute = location.pathname + location.search; },
};
async function session() {
  const s = await api(location.pathname.startsWith("/ops") ? "/admin/session" : "/session");
  state.user = s.user;
  state.csrf = s.csrf;
  state.sessionReady = true;
  state.sessionScope = location.pathname.startsWith("/ops") ? "admin" : "customer";
}
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("visible"), 4500);
}
function saveCart() {
  localStorage.setItem("bcc-cart", JSON.stringify(state.cart));
}
function event(name, detail = "") {
  if (document.body.dataset.experimental === "1" && window.BCCExperimental?.event) return window.BCCExperimental.event(name, detail);
  let consent = false;
  try {
    consent = JSON.parse(localStorage.getItem("bcc-preferences") || "{}").analytics === true;
  } catch {}
  if (consent) api("/events", { name }).catch(() => {});
}
function total() {
  return state.cart.reduce((n, i) => n + (product(i.id)?.price || 0) * i.quantity, 0);
}
function count() {
  return state.cart.reduce((n, i) => n + i.quantity, 0);
}
// Pack saving on the bag (2 bottles of one product save 5%, 3+ save 10%; web/packs-e.js). The server quote is the authority.
function packs(items = state.cart) {
  return items.reduce((n, i) => n + (window.BCCPacks ? window.BCCPacks.saving(product(i.id)?.price || 0, i.quantity) : 0), 0);
}
/* Returns { ok, message, count }. `quiet` lets a page show its own confirmation instead of the toast (Shop). */
function add(id, quantity = 1, { quiet = false } = {}) {
  const p = product(id);
  const fail = (message) => {
    if (!quiet) toast(message);
    return { ok: false, message, count: count() };
  };
  if (!p || !p.published || p.stock < 1) return fail("This product is out of preview stock.");
  const existing = state.cart.find((i) => i.id === id);
  const qty = (existing?.quantity || 0) + quantity;
  if (qty > Math.min(10, p.stock)) return fail("That's more than the preview stock allows.");
  if (existing) existing.quantity = qty;
  else state.cart.push({ id, quantity, price: p.price });
  try {
    saveCart();
  } catch {
    if (existing) existing.quantity -= quantity;
    else state.cart.pop();
    return fail("Your bag couldn't be saved in this browser. Please try again.");
  }
  event("cart_add", id);
  window.BCCBag?.sync?.();
  renderHeaderCount(true);
  const message = `Added ${p.name} to your bag.`;
  if (!quiet) toast(message);
  return { ok: true, message, count: count() };
}
function renderHeaderCount(bump = false) {
  document.querySelectorAll(".bag-link").forEach((a) => a.setAttribute("aria-label", `${/^Bag\b/.test(a.getAttribute("aria-label") || "") ? "Bag" : "Cart"}, ${count()} items`));
  document.querySelectorAll("[data-cart-count]").forEach((x) => {
    x.textContent = count();
    x.toggleAttribute("data-empty", !count());
    if (bump && !reducedMotion()) {
      x.classList.remove("bump");
      void x.offsetWidth;
      x.classList.add("bump");
    }
  });
}
function badge(text, kind = "") {
  return `<span class="badge ${kind}">${escape(text.replaceAll("_", " "))}</span>`;
}
function link(label, url, cls = "button") {
  return `<a class="${cls}" href="${url}"><span>${label}</span>${cls.includes("button") ? icon("arrow") : ""}</a>`;
}
function heading(kicker, title, description = "") {
  return `<header class="page-heading">${kicker ? `<p class="kicker">${kicker}</p>` : ""}<h1 class="display">${title}</h1>${description ? `<p class="lede">${description}</p>` : ""}</header>`;
}
function empty(title, text, cta = "Shop all seven", href = "/shop", headingTag = "h2") {
  return `<div class="empty"><div class="empty-caps" aria-hidden="true">${state.catalog
    .slice(0, 7)
    .map((p) => `<span style="--cap:${p.color}"></span>`)
    .join("")}</div><${headingTag}>${title}</${headingTag}><p>${text}</p>${link(cta, href)}</div>`;
}
function price(p) {
  return `<span class="price">${money(p.price)}</span><span class="sample-price">Sample price</span>`;
}
/* Cap seen from above: ribbed rim + flat top. */
function cap(p, cls = "") {
  return `<span class="cap ${cls}" style="--cap:${p.color}" aria-hidden="true"></span>`;
}
function card(p) {
  const unavailable = !p.stock || !p.published;
  return `<article class="tile" style="${capStyle(p)}"><a class="tile-media" href="/products/${p.id}" aria-label="${escape(p.name)}">${image(p)}</a><div class="tile-body"><h3><a href="/products/${p.id}">${escape(p.name)}</a></h3><p>${format[p.id]}</p><div class="tile-foot">${price(p)}<button class="tile-add" data-add="${p.id}" aria-label="Add ${escape(p.name)} to bag" ${unavailable ? "disabled" : ""}>${icon("plus")}<span>${unavailable ? "Unavailable" : "Add"}</span></button></div></div></article>`;
}
function grid(products = state.catalog) {
  return `<div class="tile-grid">${products.map(card).join("")}</div>`;
}
/* Switch previews on the same page, preserving its filters and anchor. */
function designHref(value) {
  const u = new URL(location.href);
  // "e2", "e5" and "e6" are Variant E's parts. The default part (2) needs no ?part.
  const part = (/^e([256])$/.exec(value) || [])[1];
  u.searchParams.set("design", part ? "e" : value);
  if (part && part !== DEFAULT_PART) u.searchParams.set("part", part);
  else u.searchParams.delete("part");
  return u.pathname + u.search + u.hash;
}
function previewBar() {
  if (window.BCCRelease?.production) return "";
  // Variant J is the page people are sent to before launch: on the hosted site it shows no Design bar. Other designs open by their links.
  if (activeDesign === "j" && window.BCCConnectedHosted) return "";
  const option = (value, label, selected) => `<option value="${value}"${selected ? " selected" : ""}>${label}</option>`;
  const variant = option("e2", "Part 2 · Creative", activeDesign === "e" && activePart === "2") +
    option("e5", "Part 2 · Content Focus", activeDesign === "e" && activePart === CONTENT_FOCUS_PART) +
    option("e6", "Part 2 · Experimental", activeDesign === "e" && activePart === EXPERIMENTAL_PART);
  const cafe = CAFE_LABELS.filter(([d]) => availableDesigns().includes(d)).map(([d, label]) => option(d, label, activeDesign === d)).join("");
  const soon = SOON_LABELS.filter(([d]) => availableDesigns().includes(d)).map(([d, label]) => option(d, label, activeDesign === d)).join("");
  const archive = DESIGN_LABELS.filter(([d]) => availableDesigns().includes(d))
    .map(([d, number, label]) => option(d, `${number} · ${label}`, activeDesign === d)).join("");
  return `<div class="preview-bar"><p>${window.BCCStaticPreview ? "Design preview · Ordering and sign-in unavailable." : window.BCCConnectedHosted ? "Store preview · Ordering opens soon." : "Local preview · No live payment or dispatch."}</p><label class="preview-versions">Design<select data-design-select><optgroup label="Variant E">${variant}</optgroup><optgroup label="A café with no coffee">${cafe}</optgroup><optgroup label="Before launch · nothing on sale">${soon}</optgroup><optgroup label="Archive">${archive}</optgroup></select></label><a href="/ops">Admin portal ↗</a></div>`;
}
function shell(content) {
  if (location.pathname.startsWith("/ops")) return content;
  const t = theme();
  if (t && t.chrome && !location.pathname.startsWith("/ops")) {
    let html = t.chrome(siteCtx(), content);
    // Inner pages of F and G keep that café's own header and footer around Part 2's page.
    if (isCafe(activeDesign) && skin() === "e") html = (SOON[activeDesign] ? window.BCCSoon : window.BCCCafe)?.frame?.(html, siteCtx(), activeDesign) || html;
    return previewBar() + (window.BCCDemo ? window.BCCDemo.present(html, siteCtx()) : html);
  }
  const mobile = state.user?.mobile;
  const path = location.pathname;
  const nav = [
    ["/shop", "Shop"],
    ["/standards", "Standards"],
    ["/learn", "Learn"],
    ["/story", "Story"],
    ["/reports", "Lot reports"],
  ];
  const current = (href) => (path === href || path.startsWith(href + "/") ? ' aria-current="page"' : "");
  return `${previewBar()}<header class="site-header"><a class="logo" href="${designHome()}" aria-label="Body Café Co. home"><img src="/web/media/logo.svg" alt="" width="465" height="451"></a><nav class="main-nav" aria-label="Main">${nav.map(([h, l]) => `<a href="${h}"${current(h)}>${l}</a>`).join("")}</nav><div class="header-tools"><button class="icon-button" data-action="search" aria-label="Search">${icon("search")}</button><a class="icon-button" href="/account" aria-label="Your account">${icon("user")}</a><a class="bag-link" href="/cart" aria-label="Bag, ${count()} items">${icon("bag")}<span data-cart-count ${count() ? "" : "data-empty"}>${count()}</span></a><button class="menu-button" data-action="menu" aria-expanded="false" aria-controls="mobile-nav"><span>Menu</span></button></div></header><nav id="mobile-nav" hidden aria-label="Mobile"><div class="mobile-nav-links">${[
    ["/shop", "Shop all seven"],
    ["/bundles", "The edits"],
    ["/standards", "Standards"],
    ["/learn", "Learn"],
    ["/story", "Story"],
    ["/reports", "Lot reports"],
  ]
    .map(([h, l]) => `<a href="${h}">${l}</a>`)
    .join(
      "",
    )}</div><div class="mobile-nav-foot"><a href="/account">Account${mobile ? " (…" + escape(mobile.slice(-4)) + ")" : ""}</a><a href="/help">Help</a><a href="/cart">Bag (<span data-cart-count>${count()}</span>)</a></div><div class="mobile-nav-caps" aria-hidden="true">${state.catalog.map((p) => cap(p)).join("")}</div></nav><main id="main" tabindex="-1">${content}</main><footer class="site-footer"><div class="footer-top"><div class="footer-pitch"><p>Seven everyday supplements. Explore ingredients, formats and a demonstration of the lot-report experience.</p>${link("Shop all seven", "/shop", "button light")}</div><div class="footer-cols"><div><h3>Shop</h3><a href="/shop">All products</a><a href="/bundles">The edits</a><a href="/reports">Lot reports</a><a href="/search">Search</a></div><div><h3>About</h3><a href="/standards">Standards</a><a href="/learn">Learn</a><a href="/story">Story</a></div><div><h3>Help</h3><a href="/help">Help centre</a><a href="/contact">Contact</a><a href="/account">Track an order</a><a href="/settings">Preferences</a></div><div><h3>Policies</h3>${["shipping", "returns", "cancellation", "privacy", "terms"].map((x) => `<a href="/policies/${x}">${x[0].toUpperCase() + x.slice(1)}</a>`).join("")}</div></div></div><div class="footer-caps" aria-hidden="true">${state.catalog.map((p) => cap(p)).join("")}</div><p class="footer-word" aria-hidden="true">Body Cafe Co</p><div class="footer-bottom"><span>© ${new Date().getFullYear()} Body Café Co.</span><span>Draft copy, preview commerce</span><a href="/ops">Operations preview</a></div></footer>`;
}

/* ---------- Home ---------- */
function home() {
  const list = state.catalog.filter((p) => p.published);
  const first = list.find(p => p.id === "vitamin-d3-k2") || list[0];
  if (!first) return notFound();
  return `<section class="counter" data-counter style="${capStyle(first)}" aria-labelledby="counter-title"><div class="counter-ghost" aria-hidden="true"><span data-counter-ghost>${escape(shortName[first.id] || first.name)}</span></div><div class="counter-copy"><h1 id="counter-title" class="display">Seven everyday essentials. Pick a cap.</h1><p class="counter-lede">Seven supplements. A closer look at ingredients, formats and the details behind your choice. Explore the collection while final labels and evidence are prepared.</p><div class="counter-actions">${link("Shop all seven", "/shop", "button on-cap")}${link("Explore our standards", "/standards", "text-link")}</div></div><div class="counter-stage"><div class="counter-bottles">${list
    .map(
      (p) =>
        `<a class="counter-bottle ${p.id === first.id ? "is-active" : ""}" data-counter-bottle="${p.id}" href="/products/${p.id}" tabindex="${p.id === first.id ? 0 : -1}" aria-hidden="${p.id === first.id ? "false" : "true"}">${image(p, "", p.id === first.id)}</a>`,
    )
    .join(
      "",
    )}</div><div class="counter-card" aria-live="polite"><p class="counter-name" data-counter-name>${escape(first.name)}</p><p class="counter-sub" data-counter-sub>${escape(first.subtitle)}</p><p class="counter-meta"><span data-counter-format>${format[first.id]}</span><span data-counter-price>${money(first.price)}</span></p><a class="text-link" data-counter-link href="/products/${first.id}">View product</a></div></div><div class="counter-rail" role="group" aria-label="Choose a product">${list
    .map(
      (p) =>
        `<button class="counter-cap" data-counter-pick="${p.id}" data-color="${p.color}" aria-pressed="${p.id === first.id}" aria-label="${escape(p.name)}">${cap(p)}<span class="cap-label">${escape(shortName[p.id] || p.name)}</span></button>`,
    )
    .join("")}</div></section>${window.BCCHome.strip()}${menuBoard(list)}${window.BCCHome.evidence()}${window.BCCHome.voices()}${homeLot()}${window.BCCHome.story()}${window.BCCHome.learn()}${window.BCCHome.care()}`;
}
function menuBoard(list) {
  return `<section class="section menu" aria-labelledby="menu-title"><div class="section-head"><h2 id="menu-title" class="display">Today's menu</h2><p>The full collection on one board. Open a line for the details, or add it straight to your bag.</p></div><ul class="menu-board">${list
    .map(
      (p) =>
        `<li class="menu-row" style="${capStyle(p)}" data-peek="${p.id}"><a href="/products/${p.id}" class="menu-link">${cap(p, "menu-cap")}<span class="hc-menu-name"><span class="menu-name">${escape(p.name)}</span><span class="menu-summary">${escape(p.subtitle)}</span></span><span class="menu-format">${format[p.id]}</span><span class="menu-leader" aria-hidden="true"></span><span class="menu-price">${money(p.price)}</span></a><button class="menu-add" data-add="${p.id}" aria-label="Add ${escape(p.name)} to bag" ${!p.stock || !p.published ? "disabled" : ""}>${icon("plus")}</button></li>`,
    )
    .join(
      "",
    )}</ul><p class="menu-note">All prices are samples. Pack sizes, serving quantities, directions and approved product purposes are awaiting final labels. Final prices, GST and delivery are confirmed before launch.</p><div class="menu-peek" aria-hidden="true">${list.map((p) => `<img src="${escape(window.BCCBottleAssets.url(p.id))}" alt="" data-peek-img="${p.id}" width="${bottleWidth[p.id]}" height="1000" loading="lazy">`).join("")}</div></section>`;
}
function homeLot() {
  return `<section id="home-report" class="lot-band" aria-labelledby="lot-title"><div class="lot-inner"><div class="lot-copy"><h2 id="lot-title" class="display">Turn the bottle over.</h2><p>Understand the evidence before you choose. Already have a bottle? Its lot number connects a pack to the corresponding batch record.</p>${window.BCCHome.example()}</div><form id="home-lot" class="lot-form"><label for="home-lot-product">Product</label><select id="home-lot-product" name="product">${state.catalog.map((p, i) => `<option value="${p.id}" data-sample="${p.sample_lot || "DEMO-" + String(i + 1).padStart(2, "0") + "-01"}">${escape(p.name)}</option>`).join("")}</select><label for="home-lot-number">Lot number</label><div class="lot-input"><input id="home-lot-number" name="lot" placeholder="${state.catalog[0]?.sample_lot || "DEMO-01-01"}" maxlength="60" required autocomplete="off"><button class="button on-dark" type="submit">Look up</button></div><p class="micro">Demonstration only. Try <button type="button" class="link-button" data-fill-lot>the sample lot</button> for the product you picked. No real laboratory document is connected.</p></form></div></section>`;
}
const faqs = [
  [
    "Where do I find my lot report?",
    "Pick your product on the lot reports page and enter the lot number printed on the pack. The preview has sample records so you can try it.",
  ],
  [
    "Can I buy without an account?",
    "Yes. Checkout works as a guest. Sign in later with your mobile number and matching guest orders move into your account.",
  ],
  ["Are these the final prices?", "No. Every price in the preview is a sample. Final prices, shipping rules and offers are still being approved."],
  [
    "How do returns work?",
    "Final return eligibility, timing and remedies are still being approved. See the working returns policy; this preview does not promise a return window.",
  ],
  [
    "Who do I contact about a product issue?",
    "Open a support case and choose Product safety. It's flagged as a priority and you get a case ID to follow.",
  ],
];
function faqList() {
  return faqs.map(([q, a]) => `<details><summary><span>${q}</span>${icon("plus")}</summary><p>${a}</p></details>`).join("");
}

/* ---------- Shop ---------- */
function shop() {
  const q = new URL(location.href).searchParams;
  const selected = q.get("format") || "all";
  const category = q.get("category") || "all";
  const list = state.catalog.filter(
    (p) => p.published && (selected === "all" || format[p.id] === selected) && (category === "all" || p.category === category),
  );
  return `<section class="section shop">${heading("", "Shop all seven", "Capsules, softgels and chews. Every product page has the ingredient, the format and a link to its lot reports.")}<div class="shop-tools"><nav class="filter-tabs" aria-label="Filter by format">${["all", "Capsules", "Softgels", "Chewable tablets"].map((f) => `<a ${f === selected ? 'aria-current="page"' : ""} href="/shop${f === "all" ? "" : "?format=" + encodeURIComponent(f)}">${f === "all" ? "All" : f}</a>`).join("")}</nav><span class="count">${list.length} product${list.length === 1 ? "" : "s"}</span></div>${list.length ? grid(list) : empty("Nothing in that format yet.", "Try another format or see the full range.", "Show all products", "/shop")}<p class="note-line">Sample prices. Full quantities, claims and rear-label information are reviewed before launch.</p></section>`;
}

/* ---------- Product ----------
   Layout and visual language come from web/pdp.js (one template per design direction).
   Product data, quantity limits, add-to-bag, pincode and lot lookup stay in this file. */
function detail(p) {
  if (!p) return activeDesign !== "b" && theme()?.notFound ? theme().notFound(siteCtx()) : notFound();
  event("product_view");
  const themedProduct = theme()?.product?.(siteCtx(), p);
  if (themedProduct !== undefined) return themedProduct;
  if (!window.BCCProductPage) return notFound();
  return window.BCCProductPage({
    p,
    design: skin(),
    catalog: state.catalog,
    flags: state.flags,
    image,
    cap,
    capStyle,
    escape,
    money,
    format,
    shortName,
    icon,
    faqs,
    learning,
    homeHref: designHome(),
    collectionHref: "/shop",
  });
}

/* ---------- Bundles ---------- */
function bundleGrid() {
  return `<div class="edit-grid">${state.bundles
    .map((b) => {
      const items = b.items.map(product).filter(Boolean);
      return `<article class="edit-card" style="--cap-a:${items[0]?.color};--cap-b:${items[1]?.color}"><a class="edit-media" href="/bundles/${b.id}" aria-label="${escape(b.name)}">${items.map((p) => image(p)).join("")}</a><div class="edit-body"><h3>${escape(b.name)}</h3><p>${items.map((p) => escape(p.name)).join(" and ")}</p><p class="edit-price"><strong>${money(items.reduce((n, p) => n + p.price, 0))}</strong> sample total, no discount</p>${link("See this edit", "/bundles/" + b.id, "text-link")}</div></article>`;
    })
    .join("")}</div>`;
}
function bundles(id) {
  const b = state.bundles.find((b) => b.id === id);
  if (id && !b) return notFound();
  if (!b)
    return `<section class="section">${heading("", "The edits", "Example pairings for browsing. Final bundles and any savings need approval, and none of these is a recommendation to take products together.")}${bundleGrid()}</section>`;
  const items = b.items.map(product).filter(Boolean);
  return `<section class="section">${heading("The edits", escape(b.name), escape(b.description))}<div class="bundle-detail"><div class="edit-media large" style="--cap-a:${items[0]?.color};--cap-b:${items[1]?.color}">${items.map((p) => image(p)).join("")}</div><div class="bundle-lines"><h2>In this edit</h2>${items.map((p) => `<div class="bundle-line"><a href="/products/${p.id}">${cap(p)}${p.name}</a><span>${money(p.price)}</span></div>`).join("")}<div class="bundle-line total"><strong>Sample total</strong><strong>${money(items.reduce((n, p) => n + p.price, 0))}</strong></div><p class="micro">No discount applied. Stock is checked for each product. This isn't a recommendation to take these together.</p><button class="button full" data-bundle="${b.id}"><span>Add both to bag</span>${icon("plus")}</button></div></div></section>`;
}

/* ---------- Editorial ---------- */
function standards() {
  const steps = [
    ["The product", "An approved product record fixes the formula, directions, claims and label."],
    ["The lot", "The lot record connects a manufacturing batch to that product and its evidence."],
    ["The public report", "A readable summary and the approved source files show what was tested."],
    ["What it can't tell you", "A lot report isn't a diagnosis, a promise of results, or proof that a single pack is authentic."],
  ];
  return `<section class="section">${heading("Standards", "The detail behind the bottle", "Clarity starts with being specific: what we know, what we show, and what a report can and can't tell you.")}<div class="standards-hero"><div class="standards-art">${["omega-3-fish-oil", "iron-bisglycinate", "l-theanine"]
    .map(product)
    .filter(Boolean)
    .map((p) => image(p))
    .join(
      "",
    )}</div><p class="big-quote">Ingredients and reports deserve more than a small badge. Each product links to its approved label and to the evidence for its manufacturing lot.</p></div><ol class="step-list four">${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol><div class="note-panel"><strong>Where things stand</strong><p>The preview uses illustrative lot records. No laboratory reports, certifications or clinical claims have been supplied or asserted.</p></div>${link("Try a lot lookup", "/reports")}</section>`;
}
const learning = [
  ["reading-a-label", "Read a label with confidence", "Ingredient names, serving sizes and the other details on your pack."],
  ["understanding-reports", "What a lot report shows", "The difference between a product, a manufacturing lot and a tested sample."],
  ["ingredient-forms", "Why ingredient forms matter", "Why the full ingredient name matters when you compare products."],
];
function learn(slug) {
  const item = learning.find((x) => x[0] === slug);
  const p = product(slug);
  if (slug && !item && !p) return notFound();
  if (item)
    return `<article class="section article">${heading("Guide", item[1], item[2])}${slug === "reading-a-label" ? `<h2>Start with the serving</h2><p>The amount per serving and the number of units in that serving are different pieces of information. Read them together before comparing products.</p><h2>Read the full ingredient list</h2><p>The headline ingredient doesn't describe the whole formula. Look for the complete list, allergens, directions, warnings, storage and manufacturer details.</p><h2>Keep the lot number</h2><p>Your pack's lot number links it to manufacturing records. It's different from a barcode, SKU or order number.</p>` : slug === "understanding-reports" ? `<h2>A product is not a lot</h2><p>One product can have many manufacturing lots. A report should name the sample and lot it describes.</p><h2>Look at what was tested</h2><p>Read the test, result, units, method and any stated limits together. A result shouldn't be called a pass without a reviewed specification to compare it to.</p><h2>Know what it can't prove</h2><p>A lab result doesn't promise a health outcome or verify every pack. Our summaries and files are reviewed before publishing.</p>` : `<h2>The full name matters</h2><p>An ingredient's form is part of its identity. Keep the form next to the quantity and serving, rather than reducing it to a short marketing name.</p><h2>Compare like with like</h2><p>For formulas with several ingredients, compare each declared component. Final product pages will use the approved quantities and wording from their labels.</p>`}<p>${link("All guides", "/learn", "text-link")}</p></article>`;
  if (p)
    return `<section class="section article ingredient" style="${capStyle(p)}">${heading("Ingredient notes", escape(p.name), escape(p.subtitle))}<div class="ingredient-inline"><div class="ingredient-art">${image(p)}</div><div><h2>What's in view</h2><p>${escape(p.ingredients)}.</p><p>Amounts, sources, approved uses and references are waiting on the reviewed product record. This page doesn't turn an ingredient name into a health claim.</p>${link("View the product", "/products/" + p.id)}</div></div><p>${link("All guides", "/learn", "text-link")}</p></section>`;
  return `<section class="section">${heading("Learn", "Read the label, then the lot", "Short guides on labels, ingredient forms and what a lot report can show.")}<div class="learning-grid">${learning.map((a) => `<a class="learning-card" href="/learn/${a[0]}"><h2>${a[1]}</h2><p>${a[2]}</p><span class="text-link">Read the guide</span></a>`).join("")}</div><div class="section-head below"><h2 class="display">Ingredients</h2><p>Notes for each product. Specific amounts arrive with approved specifications.</p></div><ul class="ingredient-list">${state.catalog.map((p) => `<li><a href="/learn/${p.id}">${cap(p)}<strong>${p.name}</strong><span>${escape(p.ingredients)}</span></a></li>`).join("")}</ul></section>`;
}
/* About: a short introduction that points to Story and Standards. Shared copy lives in BCCSite.copy.about. */
function about() {
  const c = window.BCCSite?.copy.about;
  if (!c) return notFound();
  return `<section class="section article">${heading("About", c.title, c.lede)}${c.blocks.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join("")}<p>${c.next.map(([h, l]) => link(l, h, "text-link")).join(" ")}</p></section>`;
}
function story() {
  return `<section class="section story-page">${heading("Story", "Curiosity is a good place to start", "Body Café Co. is built around one idea: the details should be easy to find.")}<div class="story-shelf" aria-hidden="true">${state.catalog.map((p) => image(p)).join("")}</div><div class="story-text"><h2>Make room for understanding</h2><p>A product name is a starting point. The ingredients, the label and the lot record should help you take the next step with confidence.</p><p>The founder's story, team and original photography will be added in their own words. This draft doesn't invent a history, credentials or endorsements.</p>${link("Read our standards", "/standards", "text-link")}</div></section>`;
}

/* ---------- Lot reports ---------- */
function reports() {
  const params = new URL(location.href).searchParams;
  const pid = product(params.get("product")) ? params.get("product") : "vitamin-d3-k2";
  const index = Math.max(
    0,
    state.catalog.findIndex((p) => p.id === pid),
  );
  const current = product(pid);
  return `<section class="section report-page" style="${current ? capStyle(current) : ""}">${heading("Lot reports", "Your lot, your record", "Choose your product, then enter the lot number printed on the pack.")}<div class="report-layout"><div><div class="report-product-picker" role="group" aria-label="Choose your product">${state.catalog.map((p) => `<button style="${capStyle(p)}" class="${p.id === pid ? "selected" : ""}" data-report-product="${p.id}" aria-pressed="${p.id === pid}">${image(p)}<span>${p.name}</span></button>`).join("")}</div><details class="lot-guide"><summary><span>Where's my lot number?</span>${icon("plus")}</summary><p>A location guide will be added from the final rear label. Your lot number is different from your order number or barcode.</p></details></div><form id="report-form" class="form-panel"><label for="report-product">Product</label><select id="report-product" name="product">${state.catalog.map((p) => `<option value="${p.id}" ${p.id === pid ? "selected" : ""}>${p.name}</option>`).join("")}</select><label for="lot">Lot number</label><input id="lot" name="lot" value="${escape(params.get("lot") || "")}" placeholder="e.g. DEMO-${String(index + 1).padStart(2, "0")}-01" maxlength="60" required autocomplete="off"><p class="micro">For a demo match, try <strong id="sample-lot">DEMO-${String(index + 1).padStart(2, "0")}-01</strong>.</p><button class="button full" type="submit"><span>Look up lot</span>${icon("arrow")}</button><details class="sample-states"><summary><span>Try other demo results</span>${icon("plus")}</summary><div class="sample-buttons">${[
    ["UNKNOWN", "Not found"],
    ["DEMO-UNPUBLISHED", "Unpublished"],
    ["DEMO-WITHDRAWN", "Withdrawn"],
    ["DEMO-OUTAGE", "Service down"],
  ]
    .map(([s, l]) => `<button type="button" data-sample-lot="${s}">${l}</button>`)
    .join(
      "",
    )}</div></details><p class="micro">Preview records only. A lot report doesn't authenticate an individual pack.</p><div id="report-result" role="status" aria-live="polite"></div></form></div></section>`;
}

/* ---------- Interaction layer ---------- */
const counter = {
  root: null,
  timer: 0,
  paused: false,
  current: "",
  pick(id, byUser = false) {
    const root = this.root;
    const p = product(id);
    if (!root || !p || id === this.current) return;
    this.current = id;
    if (byUser) this.stop();
    root.style.setProperty("--cap", p.color);
    root.style.setProperty("--on-cap", onCap(p.color));
    $$("[data-counter-pick]", root).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.counterPick === id)));
    $$("[data-counter-bottle]", root).forEach((b) => {
      const on = b.dataset.counterBottle === id;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-hidden", String(!on));
      b.tabIndex = on ? 0 : -1;
      if (on) b.querySelector("img")?.removeAttribute("loading");
    });
    const ghost = root.querySelector("[data-counter-ghost]");
    if (ghost) {
      ghost.classList.remove("swap");
      void ghost.offsetWidth;
      ghost.textContent = shortName[id] || p.name;
      ghost.classList.add("swap");
    }
    root.querySelector("[data-counter-name]").textContent = p.name;
    root.querySelector("[data-counter-sub]").textContent = p.subtitle;
    root.querySelector("[data-counter-format]").textContent = format[id];
    root.querySelector("[data-counter-price]").textContent = money(p.price);
    root.querySelector("[data-counter-link]").setAttribute("href", "/products/" + id);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", p.color);
  },
  next() {
    const ids = $$("[data-counter-pick]", this.root).map((b) => b.dataset.counterPick);
    this.pick(ids[(ids.indexOf(this.current) + 1) % ids.length]);
  },
  start() {
    clearInterval(this.timer);
    if (reducedMotion() || this.paused) return;
    this.timer = setInterval(() => {
      if (!document.hidden && this.root?.isConnected) this.next();
      else if (!this.root?.isConnected) clearInterval(this.timer);
    }, 3800);
  },
  stop() {
    this.paused = true;
    clearInterval(this.timer);
  },
  mount(root) {
    clearInterval(this.timer);
    this.root = root;
    if (!root) return;
    this.current = root.querySelector('[aria-pressed="true"]')?.dataset.counterPick || "";
    root.addEventListener("pointerenter", () => clearInterval(this.timer));
    root.addEventListener("pointerleave", () => this.start());
    root.addEventListener("focusin", () => clearInterval(this.timer));
    const rail = root.querySelector(".counter-rail");
    rail?.addEventListener("pointerover", (e) => {
      const b = e.target.closest("[data-counter-pick]");
      if (b && e.pointerType === "mouse" && !root.hasAttribute("data-counter-manual")) this.pick(b.dataset.counterPick);
    });
    // Arrow keys move through the caps.
    rail?.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const btns = $$("[data-counter-pick]", rail);
      const i = btns.indexOf(document.activeElement);
      const n = btns[(i + (e.key === "ArrowRight" ? 1 : -1) + btns.length) % btns.length];
      n.focus();
      this.pick(n.dataset.counterPick, true);
      e.preventDefault();
    });
    tilt(root.querySelector(".counter-stage"), root);
    this.paused = true;
  },
};

/* Bottle leans toward the pointer. */
function tilt(target, area) {
  if (!target || reducedMotion() || !matchMedia("(pointer: fine)").matches) return;
  let raf = 0,
    tx = 0,
    ty = 0,
    x = 0,
    y = 0;
  const loop = () => {
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    target.style.setProperty("--tx", x.toFixed(3));
    target.style.setProperty("--ty", y.toFixed(3));
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0;
  };
  area.addEventListener("pointermove", (e) => {
    const r = area.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    if (!raf) raf = requestAnimationFrame(loop);
  });
  area.addEventListener("pointerleave", () => {
    tx = ty = 0;
    if (!raf) raf = requestAnimationFrame(loop);
  });
}

/* Menu board: the bottle follows the cursor over the price list. */
function menuPeek(section) {
  if (!section || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const peek = section.querySelector(".menu-peek");
  const board = section.querySelector(".menu-board");
  if (!peek || !board) return;
  let raf = 0,
    tx = 0,
    ty = 0,
    x = 0,
    y = 0,
    lastX = 0,
    vel = 0;
  const motion = !reducedMotion();
  const loop = () => {
    x += (tx - x) * (motion ? 0.16 : 1);
    y += (ty - y) * (motion ? 0.16 : 1);
    vel += ((x - lastX) * 0.6 - vel) * 0.2;
    lastX = x;
    peek.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${Math.max(-12, Math.min(12, vel)).toFixed(2)}deg)`;
    raf = requestAnimationFrame(loop);
  };
  board.addEventListener("pointermove", (e) => {
    const r = section.getBoundingClientRect();
    tx = e.clientX - r.left;
    ty = e.clientY - r.top;
    const row = e.target.closest("[data-peek]");
    if (row) {
      $$("[data-peek-img]", peek).forEach((img) => img.classList.toggle("is-on", img.dataset.peekImg === row.dataset.peek));
      peek.style.setProperty("--cap", product(row.dataset.peek)?.color);
    }
  });
  board.addEventListener("pointerenter", (e) => {
    const r = section.getBoundingClientRect();
    x = tx = e.clientX - r.left;
    y = ty = e.clientY - r.top;
    peek.classList.add("is-visible");
    if (!raf) raf = requestAnimationFrame(loop);
  });
  board.addEventListener("pointerleave", () => {
    peek.classList.remove("is-visible");
    cancelAnimationFrame(raf);
    raf = 0;
  });
}

/* Header picks up a shadow once the page scrolls. */
let scrollBound = false;
function headerState() {
  if (scrollBound) return;
  scrollBound = true;
  const update = () => document.body.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", update, { passive: true });
  update();
}

function menuLabel(button, open) {
  if (!button) return;
  // Some directions use text, others retain an icon with a visible or sr-only label.
  const label = button.querySelector("[data-menu-label], span") || button;
  if (!button.dataset.closedLabel) button.dataset.closedLabel = label.textContent;
  label.textContent = open ? "Close" : button.dataset.closedLabel;
}
function positionMenu() {
  const nav = $("#mobile-nav");
  const header = $("[data-action=menu]")?.closest("header");
  if (nav && header) nav.style.setProperty("--mnav-top", Math.max(0, Math.round(header.getBoundingClientRect().bottom)) + "px");
}
window.addEventListener("resize", () => {
  if (!document.body.classList.contains("menu-open")) return;
  const button = $("[data-action=menu]");
  if (!button?.getClientRects().length) closeMenu();
  else positionMenu();
});
function openMenu() {
  const nav = $("#mobile-nav");
  const b = $("[data-action=menu]");
  if (!nav) return;
  positionMenu();
  nav.hidden = false;
  document.body.classList.add("menu-open");
  b?.setAttribute("aria-expanded", "true");
  menuLabel(b, true);
}
function closeMenu() {
  const nav = $("#mobile-nav");
  const b = $("[data-action=menu]");
  if (!nav || nav.hidden) return;
  nav.hidden = true;
  document.body.classList.remove("menu-open");
  b?.setAttribute("aria-expanded", "false");
  menuLabel(b, false);
}

/* Run after every render. */
/* Internal links carry the active direction, so copied links and new tabs keep it. */
function keepDesignOnLinks() {
  document.querySelectorAll('#app a[href^="/"], #search-dialog a[href^="/"]').forEach((a) => {
    const h = a.getAttribute("href");
    if (/^\/(ops|web|concepts|assets)(\/|$)/.test(h) || a.hasAttribute("data-design-switch")) return;
    const u = new URL(h, location.origin);
    if (activeDesign === "e" && activePart !== DEFAULT_PART) u.searchParams.set("part", activePart);
    else u.searchParams.delete("part");
    const pid = window.BCCProductRoutes.productId(u.pathname);
    if (pid && activeDesign === "e") u.searchParams.delete("design");
    else u.searchParams.set("design", activeDesign);
    a.setAttribute("href", window.BCCProductRoutes.href(u.pathname + u.search + u.hash, activeDesign));
  });
}
function enhance() {
  const pinInput = document.querySelector("#pincode-form #pincode");
  if (pinInput && !pinInput.value) { try { const saved = localStorage.getItem("bcc-pincode"); if (saved) pinInput.value = saved; } catch (_) {} }
  keepDesignOnLinks();
  counter.paused = false;
  counter.mount($("[data-counter]"));
  menuPeek($(".menu"));
  window.BCCProductPage?.enhance?.();
  window.BCCAtelier?.enhance?.();
  window.BCCDirectionMotion?.enhance?.();
  headerState();
  document.body.classList.remove("menu-open");
  if (!$("[data-counter]")) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#e4e9ef");
  if (!booted && !reducedMotion()) {
    document.documentElement.classList.add("intro");
    setTimeout(() => document.documentElement.classList.remove("intro"), 2200);
  }
  window.BCCEH?.enhance?.();
  window.BCCStandards?.enhance?.();
  window.BCCPDP?.enhance?.();
  window.BCCShop?.enhance?.();
  window.BCCAbout?.enhance?.();
  window.BCCLearn?.enhance?.();
  window.BCCStory?.enhance?.();
  window.BCCLots?.enhance?.();
  window.BCCBag?.enhance?.();
  window.BCCAccount?.enhance?.();
  window.BCCSupport?.enhance?.();
  window.BCCMobileShopping?.enhance?.();
  window.BCCVariantB?.enhance?.(product);
  window.BCCCafe?.enhance?.();
}
function cart() {
  return `<section class="section-wrap">${heading("", "Your bag")}${
    state.cart.length
      ? `<div class="cart-layout"><div>${state.cart
          .map((i) => {
            const p = product(i.id);
            if (!p) return "";
            return `<article class="cart-line"><a href="/products/${p.id}">${image(p)}</a><div><h2><a href="/products/${p.id}">${p.name}</a></h2><p>${format[p.id]} · sample price ${money(p.price)}</p><div class="quantity-control"><button data-quantity="${p.id}" data-change="-1" aria-label="Decrease ${p.name} quantity">−</button><span>${i.quantity}</span><button data-quantity="${p.id}" data-change="1" aria-label="Increase ${p.name} quantity">＋</button></div><button class="remove" data-remove="${p.id}">Remove</button></div><strong>${money(p.price * i.quantity)}</strong></article>`;
          })
          .join(
            "",
          )}<a class="text-link" href="/shop">Keep shopping</a></div><aside class="order-summary"><p class="kicker">Order summary</p><div><span>Sample subtotal</span><strong>${money(total())}</strong></div><div><span>Delivery</span><span>Calculated at checkout</span></div><p>One-time purchases. Final prices, tax and shipping rules await approval.</p>${link("Continue to preview checkout", "/checkout", "button full")}<span class="micro">No money will be collected.</span></aside></div>`
      : empty("Your bag is empty", "Pick a cap and add something to it.")
  }</section>`;
}
// The state is chosen from a list so every order carries a name the courier accepts (the API checks it too).
const INDIA_STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
function stateSelect(id, value, attrs = "") {
  const v = String(value || "").trim().toLowerCase();
  return `<select id="${id}" name="state" autocomplete="address-level1" required ${attrs}><option value="">Choose your state</option>${INDIA_STATES.map((n) => `<option ${n.toLowerCase() === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;
}
function addressFields(prefix = "", v = {}) {
  return `<div class="field-grid">${[
    ["name", "Full name", "text"],
    ["mobile", "Mobile number", "tel"],
    ["email", "Email (optional)", "email"],
    ["pincode", "Pincode", "text"],
    ["address", "Address", "text"],
    ["city", "City", "text"],
    ["state", "State", "text"],
  ]
    .filter(([k]) => prefix !== "saved-" || !["mobile", "email"].includes(k))
    .map(
      ([k, l, t]) =>
        k === "state" ? `<div class="field"><label for="${prefix + k}">${l}</label>${stateSelect(prefix + k, v[k])}</div>` : `<div class="field ${k === "address" ? "span-two" : ""}"><label for="${prefix + k}">${l}</label><input id="${prefix + k}" name="${k}" type="${t}" value="${escape(v[k] || "")}" ${k === "email" ? "" : "required"} ${k === "mobile" ? 'inputmode="tel" pattern="[6-9][0-9]{9}" maxlength="10"' : k === "pincode" ? 'inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6"' : 'maxlength="200"'}></div>`,
    )
    .join("")}</div>`;
}
/* ---------- Shared form builders for the four directions ----------
   Field ids, names and validation stay identical in every direction, so the existing submit and click handlers keep working.
   `dis` renders a disabled, read-only visual fixture: nothing can be submitted. `err` maps field names to error text. */
function fieldError(err, k) {
  return err && err[k] ? `<p class="field-error" id="err-${k}">${escape(err[k])}</p>` : "";
}
function addressFieldsX(prefix = "", v = {}, dis = false, err = null) {
  return `<div class="field-grid">${[
    ["name", "Full name", "text", "As it should appear on the parcel", "name"],
    ["mobile", "Mobile number", "tel", "10-digit Indian mobile, for delivery updates", "tel-national"],
    ["email", "Email (optional)", "email", "For an order receipt, if you'd like one", "email"],
    ["pincode", "Pincode", "text", "6 digits", "postal-code"],
    ["address", "Address", "text", "House or flat, street and area", "street-address"],
    ["city", "City", "text", "", "address-level2"],
    ["state", "State", "text", "", "address-level1"],
  ]
    .filter(([k]) => prefix !== "saved-" || !["mobile", "email"].includes(k))
    .map(([k, l, t, hint, ac]) => {
      const e = err && err[k];
      const desc = [hint ? `hint-${prefix + k}` : "", e ? `err-${k}` : ""].filter(Boolean).join(" ");
      if (k === "state") return `<div class="field${e ? " has-error" : ""}"><label for="${prefix + k}">${l}</label>${stateSelect(prefix + k, v[k], (dis ? "disabled " : "") + (desc ? `aria-describedby="${desc}"` : "") + (e ? ' aria-invalid="true"' : ""))}${fieldError(err, k)}</div>`;
      return `<div class="field ${k === "address" ? "span-two" : ""}${e ? " has-error" : ""}"><label for="${prefix + k}">${l}</label>${hint ? `<span class="field-hint" id="hint-${prefix + k}">${hint}</span>` : ""}<input id="${prefix + k}" name="${k}" type="${t}" autocomplete="${ac}" value="${escape(v[k] || "")}" ${k === "email" ? "" : "required"} ${k === "mobile" ? 'inputmode="tel" pattern="[6-9][0-9]{9}" maxlength="10"' : k === "pincode" ? 'inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6"' : 'maxlength="200"'}${desc ? ` aria-describedby="${desc}"` : ""}${e ? ' aria-invalid="true"' : ""}${dis ? " disabled" : ""}>${fieldError(err, k)}</div>`;
    })
    .join("")}</div>`;
}
const forms = {
  delivery(v = {}, dis = false, err = null) {
    return `${addressFieldsX("", v, dis, err)}<details class="gst-details"><summary><span>Need a GST invoice?</span>${icon("plus")}</summary><label for="gstin">GSTIN (optional)</label><input id="gstin" name="gstin" maxlength="15"${dis ? " disabled" : ""}><label for="legal-name">Legal name</label><input id="legal-name" name="legal_name" maxlength="200"${dis ? " disabled" : ""}></details>`;
  },
  payment(dis = false) {
    return `<label class="payment-choice"><input type="radio" checked name="method" value="prepaid"${dis ? " disabled" : ""}><span><strong>Pay online</strong><small>UPI, cards, wallets and net banking, through Razorpay. You pay on the next step.</small></span></label><label class="payment-choice" data-cod-choice><input type="radio" name="method" value="cod"${dis ? " disabled" : ""}><span><strong>Cash on delivery</strong><small>${window.BCCSite?.copy.checkout.cod || ""}</small></span></label><p class="micro" data-cod-note role="status" hidden></p>`;
  },
  confirm(dis = false, err = null) {
    return `<label class="check${err?.adult ? " has-error" : ""}"><input type="checkbox" name="adult" required${dis ? " disabled" : ""}${err?.adult ? ' aria-invalid="true" aria-describedby="err-adult"' : ""}><span>I confirm the purchaser is 18 or older.</span></label>${fieldError(err, "adult")}<label class="check"><input type="checkbox" name="email_consent"${dis ? " disabled" : ""}><span>I'd like optional email updates.</span></label><label class="check"><input type="checkbox" name="whatsapp_consent"${dis ? " disabled" : ""}><span>I'd like optional WhatsApp updates.</span></label><p class="micro">Marketing choices are separate and start unticked. See <a href="/policies/privacy">privacy</a> and the <a href="/policies/terms">terms</a>.</p><div class="form-error" role="alert">${err?.form ? escape(err.form) : ""}</div><button class="button full" type="submit"${dis ? " disabled" : ""}><span>Place order and pay</span>${icon("arrow")}</button><p class="micro">Your items are reserved for 15 minutes while you pay.</p>`;
  },
  /* Order summary for checkout. `items` are {id, quantity}. Ids are those the discount handler updates. */
  summary(items = state.cart, dis = false) {
    const lines = items.map((i) => ({ p: product(i.id), q: i.quantity })).filter((x) => x.p);
    const sub = lines.reduce((n, x) => n + x.p.price * x.q, 0);
    const pk = packs(items);
    const ship = sub - pk >= 1000 ? 0 : 85;
    return {
      lines: lines.map((x) => `<div class="summary-product">${image(x.p)}<span>${escape(x.p.name)}<small>Qty ${x.q} · ${money(x.p.price)} each</small></span><strong>${money(x.p.price * x.q)}</strong></div>`).join(""),
      discount: `<label for="discount-code">Discount code</label><div class="discount-input"><input id="discount-code" form="checkout-form" name="discount" placeholder="Enter code"${dis ? " disabled" : ""}><button type="button" data-action="discount"${dis ? " disabled" : ""}>Apply</button></div>`,
      totals: `<div class="sum-row"><span>Subtotal</span><strong>${money(sub)}</strong></div>${pk ? `<div class="sum-row"><span>Pack saving</span><strong>−${money(pk)}</strong></div>` : ""}<div class="sum-row"><span>Discount</span><strong id="checkout-discount">—</strong></div><div class="sum-row"><span>Delivery</span><strong id="checkout-shipping">${ship ? money(ship) : "Free"}</strong></div><div class="sum-row summary-total"><span>Total</span><strong id="checkout-total">${money(sub - pk + ship)}</strong></div>`,
      count: lines.reduce((n, x) => n + x.q, 0),
      subtotal: sub,
      shipping: ship,
    };
  },
  otp(dis = false) {
    return `<form id="otp-form" class="form-panel otp-form"><label for="login-mobile">Mobile number</label><input id="login-mobile" name="mobile" inputmode="tel" autocomplete="tel-national" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit Indian number" required${dis ? " disabled" : ""}><button class="button full" type="submit"${dis ? " disabled" : ""}><span>Get preview code</span>${icon("arrow")}</button><p class="micro">${window.BCCSite?.copy.account.otp || ""}</p><div id="otp-result" role="status"></div><div class="form-error" role="alert"></div></form>`;
  },
  codeEntry(code = "000000") {
    return `<div class="preview-code"><strong>Sample code: ${escape(code)}</strong><p>Visual demonstration only. No SMS was sent and nothing can be verified here.</p><label for="verify-code-sample">Enter the code</label><input id="verify-code-sample" inputmode="numeric" maxlength="6" value="" disabled><button type="button" class="button full" disabled><span>Verify code</span></button></div>`;
  },
  address(dis = false) {
    return `<form id="address-form" class="form-panel">${addressFieldsX("saved-", {}, dis)}<div class="form-error" role="alert"></div><button class="button full"${dis ? " disabled" : ""}><span>Save address</span>${icon("arrow")}</button></form>`;
  },
  caseForm(oid = "", kind = "general", dis = false, err = null) {
    const kinds = [["general", "General question"], ["brand", "About the brand"], ["learn", "A Learn guide"], ["report", "A lot report"], ["delivery", "Delivery"], ["return", "Unopened return"], ["replacement", "Replacement / product issue"], ["safety", "Product safety"]];
    return `<form id="case-form" class="form-panel case-form"><label for="case-kind">What can we help with?</label><select id="case-kind" name="kind"${dis ? " disabled" : ""}>${kinds.map(([v, l]) => `<option value="${v}"${v === kind ? " selected" : ""}>${l}</option>`).join("")}</select>${caseTopic()}${casePhoto(kind)}<label for="case-order">Order ID (optional)</label><span class="field-hint" id="hint-case-order">Starts with BCC- on your order confirmation</span><input id="case-order" name="order_id" value="${escape(oid)}" maxlength="40" aria-describedby="hint-case-order"${dis ? " disabled" : ""}><div class="field${err?.message ? " has-error" : ""}"><label for="case-message">Tell us a little more</label><textarea id="case-message" name="message" minlength="10" maxlength="3000" required placeholder="Describe the issue and the product or lot it relates to."${err?.message ? ' aria-invalid="true" aria-describedby="err-message"' : ""}${dis ? " disabled" : ""}></textarea>${fieldError(err, "message")}</div><p class="micro">${window.BCCSite?.copy.contact.privacy || ""}</p><div class="form-error" role="alert"></div><button class="button full"${dis ? " disabled" : ""}><span>Create preview case</span>${icon("arrow")}</button><div id="case-result" role="status"></div></form>`;
  },
  reviewForm(o, items, dis = false) {
    if (!dis && state.user && !String(state.user.id || "").startsWith("customer-"))
      return `<div class="form-panel review-form review-signin"><p>Reviews come from signed-in customers. Sign in with the mobile number used for this order, and you'll come straight back here.</p><a class="button" href="/account?next=${encodeURIComponent("/orders/" + o.id)}">Sign in to review</a><p class="micro">You can also write a review, with a title and photos, on each product's page.</p></div>`;
    return `<form id="review-form" class="form-panel review-form"><input type="hidden" name="order_id" value="${escape(o.id)}"><label for="review-product">Product</label><select id="review-product" name="product"${dis ? " disabled" : ""}>${items.map((i) => `<option value="${i.id}">${escape(i.name)}</option>`).join("")}</select><label for="rating">Rating</label><select id="rating" name="rating"${dis ? " disabled" : ""}>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} of 5</option>`).join("")}</select><label for="review-text">Your review</label><textarea id="review-text" name="text" minlength="10" maxlength="1000" required${dis ? " disabled" : ""}></textarea><p class="micro">Reviews are published only after moderation, and only from delivered orders.</p><div class="form-error" role="alert"></div><button class="button"${dis ? " disabled" : ""}><span>Submit for preview moderation</span></button></form>`;
  },
  preferences(groups) {
    return `<form id="preferences-form" class="form-panel prefs-form">${groups
      .map((g) => `<fieldset class="pref-group"><legend>${g.title}</legend>${g.items
        .map((it) => (it.length === 2 ? `<div class="pref-row is-fixed"><span class="pref-lock" aria-hidden="true"></span><span><strong>${it[0]}</strong><small>${it[1]}</small></span><span class="pref-state">Always on</span></div>` : `<label class="pref-row check"><input type="checkbox" name="${it[0]}"><span><strong>${it[1]}</strong><small>${it[2]}</small></span></label>`))
        .join("")}</fieldset>`)
      .join("")}<button class="button"><span>Save my choices</span></button></form>`;
  },
  reportForm(pid, lot) {
    const index = Math.max(0, state.catalog.findIndex((p) => p.id === pid));
    const sample = state.catalog[index]?.sample_lot || "DEMO-" + String(index + 1).padStart(2, "0") + "-01";
    return `<form id="report-form" class="form-panel report-form-x"><label for="report-product">Product</label><select id="report-product" name="product">${state.catalog.map((p) => `<option value="${p.id}" ${p.id === pid ? "selected" : ""}>${escape(p.name)}</option>`).join("")}</select><label for="lot">Lot number</label><span class="field-hint" id="hint-lot">As printed on the pack. Not your order number or barcode.</span><input id="lot" name="lot" value="${escape(lot || "")}" placeholder="e.g. ${sample}" maxlength="60" required autocomplete="off" aria-describedby="hint-lot"><p class="micro">For a demo match, try <strong id="sample-lot">${sample}</strong>.</p><button class="button full" type="submit"><span>Look up lot</span>${icon("arrow")}</button><details class="sample-states"><summary><span>Try other demo results</span>${icon("plus")}</summary><div class="sample-buttons">${[["UNKNOWN", "Not found"], ["DEMO-UNPUBLISHED", "Unpublished"], ["DEMO-WITHDRAWN", "Withdrawn"], ["DEMO-OUTAGE", "Service down"]].map(([s, l]) => `<button type="button" data-sample-lot="${s}">${l}</button>`).join("")}</div></details><div id="report-result" role="status" aria-live="polite"></div></form>`;
  },
  productPicker(pid) {
    return `<div class="report-product-picker" role="group" aria-label="Choose your product">${state.catalog.map((p) => `<button type="button" style="${capStyle(p)}" class="${p.id === pid ? "selected" : ""}" data-report-product="${p.id}" aria-pressed="${p.id === pid}">${image(p)}<span>${escape(p.name)}</span></button>`).join("")}</div>`;
  },
  search(q = "") {
    return `<form id="page-search" class="inline-search" role="search"><label class="sr-only" for="page-query">Search products and guides</label><input id="page-query" name="q" type="search" value="${escape(q)}" placeholder="Product, ingredient or format"><button class="button"><span>Search</span>${icon("search")}</button></form>`;
  },
};
/* Report lookup result: one hierarchy for every direction (themes restyle .rr-*). */
function reportResult(r, pid) {
  const c = window.BCCSite?.copy.reports;
  const t = (c && c.states[r.state]) || ["Record", "", ""];
  const p = product(pid || r.product);
  return `<article class="report-result rr rr-${r.state} ${t[2]}"><p class="rr-kicker">Demo record · ${escape(r.lot)}</p><h2>${t[0]}</h2><p class="rr-lede">${t[1]}</p><dl class="rr-facts"><div><dt>Product</dt><dd>${p ? escape(p.name) : "—"}</dd></div><div><dt>Lot</dt><dd>${escape(r.lot)}</dd></div><div><dt>Report version</dt><dd>Preview only</dd></div><div><dt>Source document</dt><dd>Not supplied</dd></div><div><dt>Individual pack</dt><dd>Not authenticated</dd></div></dl><p class="rr-links"><a class="text-link" href="/contact?kind=${r.state === "withdrawn" ? "safety" : "general"}">${r.state === "withdrawn" ? "Contact support about this lot" : "Ask about this lot"}</a><a class="text-link" href="/learn/understanding-reports">How to read a report</a></p></article>`;
}
function fixtureState(path) {
  const s = new URL(location.href).searchParams.get("state");
  if (!s) return "";
  const key = path.split("/")[1];
  const allowed = {
    checkout: ["sample", "errors", "unavailable"],
    payment: ["pending", "failed", "paid", "expired", "unavailable"],
    orders: ["paid", "shipped", "delivered", "cancelled"],
    account: ["signed-out", "code", "empty", "orders", "sample"],
    contact: ["errors", "submitted", "unavailable"],
  };
  if ((key === "payment" || key === "orders") && !/^SAMPLE-/.test(path.split("/")[2] || "")) return "";
  return (allowed[key] || []).includes(s) ? s : "";
}
/* Everything a direction needs to compose a page. Data and behaviour stay here; layout lives in site-*.js. */
function siteCtx() {
  return {
    design: skin(), state, catalog: state.catalog, published: state.catalog.filter((p) => p.published), product, image, cap, capStyle, onCap,
    escape, money, date, format, shortName, bottleWidth, icon, link, badge, price, faqs, learning, count: count(), total: total(), staticPreview: !!window.BCCStaticPreview,
    query: new URL(location.href).searchParams, path: window.BCCProductRoutes.internalPath(location.pathname), forms, site: window.BCCSite, homeLot, menuBoard, user: state.user, account: state.account,
    orderCard, caseCard, accountNav, sampleLot: (id) => state.catalog.find((p) => p.id === id)?.sample_lot || "DEMO-" + String(Math.max(0, state.catalog.findIndex((p) => p.id === id)) + 1).padStart(2, "0") + "-01",
  };
}
function checkout() {
  if (!state.cart.length)
    return `<section class="section-wrap">${empty("Your bag is empty", "Add a product before checking out.", "Shop all seven", "/shop", "h1")}</section>`;
  event("checkout_start");
  return `<section class="section-wrap">${heading("", "Checkout", "Check out as a guest. Use sample details: no payment is taken and no messages are sent.")}<div class="checkout-layout"><form id="checkout-form" class="checkout-form"><div class="form-section"><p class="kicker">1. Delivery</p>${addressFields("", { mobile: state.user?.mobile || "" })}<details><summary><span>Need a GST invoice?</span>${icon("plus")}</summary><label for="gstin">GSTIN (optional)</label><input id="gstin" name="gstin" maxlength="15"><label for="legal-name">Legal name</label><input id="legal-name" name="legal_name" maxlength="200"></details></div><div class="form-section"><p class="kicker">2. Payment</p><label class="payment-choice"><input type="radio" checked name="method" value="prepaid"><span><strong>Prepaid · preview payment</strong><small>UPI, cards, wallets and net banking are planned with Razorpay.</small></span></label><div class="disabled-option"><span>Cash on delivery</span>${badge("Not offered")}<p>The ₹150 collection method and courier COD charge need confirmation before activation.</p></div></div><div class="form-section"><p class="kicker">3. Confirm</p><label class="check"><input type="checkbox" name="adult" required><span>I confirm the purchaser is 18 or older.</span></label><label class="check"><input type="checkbox" name="email_consent"><span>I’d like optional email updates. (Optional)</span></label><label class="check"><input type="checkbox" name="whatsapp_consent"><span>I’d like optional WhatsApp updates. (Optional)</span></label><p class="micro">Marketing choices are separate and unchecked. See <a href="/policies/privacy">privacy</a> and the <a href="/policies/terms">terms</a>.</p><div class="form-error" role="alert"></div><button class="button full" type="submit">Create preview order</button><p class="micro">A 15-minute preview stock reservation starts when this order is created.</p></div></form><aside class="order-summary checkout-summary"><p class="kicker">In your bag (${count()})</p>${state.cart
    .map((i) => {
      const p = product(i.id);
      return `<div class="summary-product">${image(p)}<span>${p.name}<small>Qty ${i.quantity}</small></span><strong>${money(p.price * i.quantity)}</strong></div>`;
    })
    .join(
      "",
    )}<label for="discount-code">Discount code</label><div class="discount-input"><input id="discount-code" form="checkout-form" name="discount" placeholder="Enter code"><button type="button" data-action="discount">Apply</button></div><div><span>Subtotal</span><strong>${money(total())}</strong></div><div><span>Discount</span><strong id="checkout-discount">—</strong></div><div><span>Delivery</span><strong id="checkout-shipping">${total() >= 1000 ? "Free" : money(85)}</strong></div><div class="summary-total"><span>Total</span><strong id="checkout-total">${money(total() + (total() >= 1000 ? 0 : 85))}</strong></div><p class="micro">Sample pricing only; no final GST calculation is asserted.</p></aside></div></section>`;
}

function loginPanel() {
  return `<div class="account-welcome"><div><h2>Sign in to see your orders</h2><p>Use your mobile number to track orders, save addresses and pick up guest orders from this session.</p></div><form id="otp-form" class="form-panel"><p class="kicker">Sign in with your mobile</p><label for="login-mobile">Mobile number</label><input id="login-mobile" name="mobile" inputmode="tel" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit Indian number" required><button class="button full" type="submit">Get preview code</button><p class="micro">A local code will appear here. No SMS is sent. Real OTP and email fallback require provider setup.</p><div id="otp-result" role="status"></div><div class="form-error" role="alert"></div></form></div>`;
}
function accountNav(tab = "orders") {
  return `<nav class="account-tabs" aria-label="Account sections">${[
    ["orders", "Orders", "/account"],
    ["addresses", "Addresses", "/account/addresses"],
    ["cases", "Support cases", "/account/cases"],
    ["preferences", "Preferences", "/settings"],
  ]
    .map(([id, l, u]) => `<a class="${id === tab ? "active" : ""}" href="${u}">${l}</a>`)
    .join("")}<button data-action="logout">Sign out</button></nav>`;
}
function orderCard(o) {
  return `<article class="order-card"><div class="order-card-top"><div><span class="kicker">${o.id}</span><p>${date(o.created)}</p></div>${badge(o.state)}</div><div class="order-thumbnails">${o.items.map((i) => image(product(i.id))).join("")}</div><div class="order-card-bottom"><span>${o.items.reduce((n, i) => n + i.quantity, 0)} items · ${money(o.total)} sample</span>${link("View order", "/orders/" + o.id, "text-link")}</div></article>`;
}
function account(tab) {
  const a = state.account;
  const guest = state.user.id.startsWith("guest-");
  return `<section class="section-wrap">${heading("", "Your account", guest ? "Sign in to claim matching guest orders, or review orders from this preview session." : `Signed in with mobile ending ${escape(state.user.mobile.slice(-4))}.`)}${guest ? loginPanel() : ""}${accountNav(tab)}${tab === "addresses" ? `<div class="account-columns"><div><h2>Saved addresses</h2>${a.addresses.length ? a.addresses.map((v) => `<article class="address-card"><strong>${escape(v.name)}</strong><p>${escape(v.address)}<br>${escape(v.city)}, ${escape(v.state)} ${escape(v.pincode)}</p></article>`).join("") : "<p>No saved addresses yet.</p>"}</div><form id="address-form" class="form-panel"><p class="kicker">Add an address</p>${addressFields("saved-")}<div class="form-error" role="alert"></div><button class="button full">Save address</button></form></div>` : tab === "cases" ? `<div class="section-heading"><h2>Support cases</h2>${link("Open a support case", "/contact", "text-link")}</div>${a.cases.length ? `<div class="case-grid">${a.cases.map(caseCard).join("")}</div>` : empty("No open cases", "Support cases and their updates will show up here.", "Contact support", "/contact")}` : a.orders.length ? `<div class="orders-grid">${a.orders.map(orderCard).join("")}</div>` : empty("No orders yet", "Orders you place in this session will show up here.")}</section>`;
}
/* A Learn page reference (?topic=/learn/…#section) travels with the case, so support knows which guide it's about. */
function caseTopic() {
  const t = new URL(location.href).searchParams.get("topic") || "";
  const lotTopic = /^\/reports(\/[a-z0-9-]{1,60}\/[A-Za-z0-9._~%-]{1,120})?$/.test(t);
  if (!lotTopic && !/^\/(learn(\/[a-z0-9-]{1,60})?|story|about)(#[a-z0-9-]{1,40})?$/.test(t)) return "";
  const lot = lotTopic ? (new URL(location.href).searchParams.get("lot") || "").trim().slice(0, 40) : "";
  const lotOk = lot && /^[\x21-\x7e ]+$/.test(lot);
  return `<input type="hidden" name="topic" value="${escape(t)}">${lotOk ? `<input type="hidden" name="lot" value="${escape(lot)}">` : ""}<p class="micro case-topic">About: <a href="${escape(t)}">${escape(lotTopic && t !== "/reports" ? decodeURIComponent(t) : t)}</a>${lotOk ? ` · lot ${escape(lot)}` : ""}</p>`;
}
/* Optional pack photo for lot and product cases. Cleaned on the server like review photos; visible only to you and support. */
function casePhoto(kind) {
  const t = new URL(location.href).searchParams.get("topic") || "";
  if (!(t.startsWith("/reports") || ["report", "safety", "replacement"].includes(kind))) return "";
  return `<div class="field case-photo"><label for="case-photo">Photo of the pack (optional)</label><span class="field-hint" id="hint-case-photo">JPEG, PNG or WebP, up to 5 MB. Location data is removed. Only you and our support team can see it.</span><input id="case-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="hint-case-photo"></div>`;
}
const caseKind = (k) => ({ product_question: "Product question", product: "Product question", brand: "About the brand", learn: "Learn guide", report: "Lot report", replacement: "Problem with an item", "return": "Return or refund", delivery: "Delivery", cancellation: "Cancellation", business: "Business enquiry", privacy: "Privacy request", safety: "Product safety", general: "General" })[k] || k;
function caseCard(c) {
  const answer = c.public && c.public.answer ? `<div class="case-answer"><p class="kicker">Answer from Body Café Co.${c.public.state === "published" ? " · also published on the product page" : ""}</p><p>${escape(c.public.answer)}</p></div>` : "";
  return `<article class="case-card"><div>${badge(caseKind(c.kind), c.kind === "safety" ? "warning" : "")}${badge(c.state)}</div><h3>${c.id}</h3>${c.subject ? `<p><strong>${escape(c.subject)}</strong></p>` : ""}<p>${escape(c.message)}</p>${c.topic && c.topic.startsWith("/reports/") ? `<a class="text-link" href="${escape(c.topic)}">Open the lot record</a>` : ""}${(c.media || []).length ? `<p class="micro">${c.media.length} pack photo${c.media.length > 1 ? "s" : ""} attached</p>` : ""}${answer}<small>${escape(c.owner)} · ${escape(c.sla)}</small>${c.order_id ? `<a class="text-link" href="/orders/${c.order_id}">${c.order_id}</a>` : ""}</article>`;
}
function payment(o) {
  if (!o) return notFound();
  const expired = o.state === "expired" || o.expires < Date.now() / 1000;
  return `<section class="section-wrap payment-page">${heading("Payment", o.state === "paid" ? "Payment received" : "Complete your payment", `${o.id} · No real payment is processed.`)}<div class="payment-layout"><div class="form-panel"><p class="kicker">Payment simulator</p><h2>${money(o.total)}</h2><p class="micro">Sample order total</p>${o.state === "paid" ? `${badge("Preview payment captured")}<p>No money moved. Your preview order is ready to explore.</p>${link("View order", "/orders/" + o.id)}` : o.state !== "pending" ? `${badge(o.state)}<p>This order no longer has an active payment step.</p>${link("View order", "/orders/" + o.id)}` : expired ? `<p>This reservation has expired. Start a new checkout to check availability again.</p>${link("Return to bag", "/cart")}` : `<p>Try a success or failure to see the order journey. Inventory is reserved for 15 minutes.</p><p class="reservation-time" data-expires="${o.expires}"></p><button class="button full" data-pay="success" data-id="${o.id}">Simulate successful payment</button><button class="button outline full" data-pay="failure" data-id="${o.id}">Simulate failed payment</button><p id="payment-result" role="status"></p>`}</div><div class="order-summary"><p class="kicker">Order record</p>${o.items.map((i) => `<div><span>${escape(i.name)} × ${i.quantity}</span><strong>${money(i.unit_price * i.quantity)}</strong></div>`).join("")}<div><span>Sample discount</span><span>−${money(o.discount)}</span></div><div><span>Sample shipping</span><span>${money(o.shipping)}</span></div><div class="summary-total"><span>Total</span><strong>${money(o.total)}</strong></div><p>Final Razorpay integration needs server credentials, signature verification, webhook reconciliation and settlement testing.</p></div></div></section>`;
}
function orderDetail(o) {
  if (!o)
    return `<section class="section-wrap">${empty("Order not found.", "Sign in to the customer session that owns this order.", "Your account", "/account")}</section>`;
  const customer = state.user.role === "customer";
  const canCancel = customer && ["pending", "paid"].includes(o.state);
  const reviewItems = o.items.filter(i => !(state.account?.reviews || []).some(r => r.order_id === o.id && r.product === i.id));
  return `<section class="section-wrap">${heading("Order", o.id, `Created ${date(o.created)} · Preview transaction only.`)}<div class="order-detail-layout"><div><div class="tracking-card"><div class="section-heading"><h2>${o.state === "delivered" ? "At your door." : o.state === "shipped" ? "On its way." : o.state === "paid" ? "We have your order." : "Your order status."}</h2>${badge(o.state)}</div><div class="timeline">${[
    "pending",
    "paid",
    "shipped",
    "delivered",
  ]
    .map((s, i) => {
      const occurred = o.history.find((h) => h.state === s);
      return `<div class="${occurred ? "done" : ""}"><span>${occurred ? "✓" : i + 1}</span><strong>${s === "pending" ? "Order created" : s === "paid" ? "Preview paid" : s === "shipped" ? "Shipped" : "Delivered"}</strong><small>${occurred ? date(occurred.at) : "Not yet"}</small></div>`;
    })
    .join(
      "",
    )}</div>${o.provider ? `<p>${escape(o.provider)} · ${escape(o.tracking)} <small>Simulated tracking; no shipment booked.</small></p>` : ""}${o.refund !== "none" ? `<p>Refund: ${badge(o.refund)}</p>` : ""}</div><div class="order-items">${o.items.map((i) => `<div>${image(product(i.id))}<span><strong>${i.name}</strong><small>Quantity ${i.quantity}</small></span><strong>${money(i.quantity * i.unit_price)}</strong></div>`).join("")}</div><div class="order-actions">${o.state === "pending" ? link("Continue preview payment", "/payment/" + o.id) : ""}${canCancel ? `<button class="button outline" data-cancel="${o.id}">Cancel preview order</button>` : ""}<button class="button outline" data-reorder="${o.id}">Reorder items</button>${link("Get help with this order", "/contact?order=" + o.id, "text-link")}</div>${customer && o.state === "delivered" ? reviewItems.length ? `<form id="review-form" class="form-panel"><p class="kicker">Verified delivery</p><h2>Review your order</h2><input type="hidden" name="order_id" value="${o.id}"><label for="review-product">Product</label><select id="review-product" name="product">${reviewItems.map((i) => `<option value="${i.id}">${escape(i.name)}</option>`).join("")}</select><label for="rating">Rating</label><select id="rating" name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} stars</option>`).join("")}</select><label for="review-text">Your review</label><textarea id="review-text" name="text" minlength="10" maxlength="1000" required></textarea><div class="form-error" role="alert"></div><button class="button">Submit for preview moderation</button></form>` : `<div class="form-panel" role="status"><h2>Review submitted</h2><p>Your review is awaiting preview moderation.</p></div>` : ""}</div><aside class="order-summary"><p class="kicker">Order summary</p><div><span>Sample subtotal</span><span>${money(o.subtotal)}</span></div><div><span>Sample discount</span><span>−${money(o.discount)}</span></div><div><span>Delivery</span><span>${money(o.shipping)}</span></div><div class="summary-total"><strong>Total</strong><strong>${money(o.total)}</strong></div><h3>Delivery address</h3><p>${escape(o.contact.name)}<br>${escape(o.contact.address)}<br>${escape(o.contact.city)}, ${escape(o.contact.state)}<br>${escape(o.contact.pincode)}</p><p class="micro">Policy snapshot: ${o.policy_version}</p></aside></div></section>`;
}

function help() {
  return `<section class="section-wrap">${heading("", "Help", "Find a quick answer, or open a case and we'll keep the whole conversation in one place.")}<div class="help-links">${[
    ["Orders & delivery", "Follow your preview order.", "/account"],
    ["Returns & replacements", "Understand the working policy.", "/policies/returns"],
    ["Product & lot reports", "Explore the details for your pack.", "/reports"],
    ["Something else?", "Open a support case.", "/contact"],
  ]
    .map(([t, d, u]) => `<a href="${u}"><h2>${t}</h2><p>${d}</p></a>`)
    .join("")}</div><div class="faq-section">${faqList()}</div></section>`;
}
function contact() {
  const oid = new URL(location.href).searchParams.get("order") || "";
  return `<section class="section-wrap">${heading("", "Contact us", "Every case gets an ID and stays in your account. The preview sends no external messages.")}<div class="contact-layout"><div><h2>Talk to a person</h2><p>WhatsApp, email, web and phone are planned support channels. Confirmed contact details and service hours will appear before launch.</p><div class="contact-channel"><strong>WhatsApp</strong><span>Business number pending</span></div><div class="contact-channel"><strong>Email</strong><span>Support address pending</span></div><div class="contact-channel"><strong>Phone</strong><span>Initial service planned</span></div><div class="note-panel"><strong>Product issue?</strong><p>Choose Product safety for a dedicated priority case. In this preview the case is local; no safety outreach or recall is initiated automatically.</p></div></div><form id="case-form" class="form-panel"><p class="kicker">Open a case</p><label for="case-kind">What can we help with?</label><select id="case-kind" name="kind"><option value="general">General question</option><option value="brand">About the brand</option><option value="learn">A Learn guide</option><option value="report">A lot report</option><option value="delivery">Delivery</option><option value="return">Unopened return</option><option value="replacement">Replacement / product issue</option><option value="safety">Product safety</option></select><label for="case-order">Order ID (optional)</label><input id="case-order" name="order_id" value="${escape(oid)}" maxlength="40"><label for="case-message">Tell us a little more</label><textarea id="case-message" name="message" minlength="10" maxlength="3000" required placeholder="Describe the issue and the relevant product or lot."></textarea><p class="micro">Do not include medical records or payment credentials in the preview.</p><div class="form-error" role="alert"></div><button class="button full">Create preview case</button><div id="case-result" role="status"></div></form></div></section>`;
}
const policies = {
  shipping: [
    "Shipping & delivery",
    "One active D2C warehouse is planned, with Shiprocket and Shipneer as the named providers.",
    "The preview uses an illustrative ₹85 delivery charge, waived on a sample subtotal after discount of ₹1,000 or more. This is not the approved shipping policy.",
    "Pincode estimates are illustrative. Production serviceability and delivery dates require courier configuration.",
  ],
  returns: [
    "Returns & refunds",
    "The working direction includes seven-day returns for unopened items and issue-based review for opened products.",
    "The start of that window, shipping responsibility, replacement rules and the proposed longer issue-reporting exception await confirmation.",
    "Use support to open a return or replacement case. Preview refunds are accounting demonstrations and do not move money.",
  ],
  cancellation: [
    "Cancellation",
    "The working direction allows cancellation before shipment initiation.",
    "The local preview permits cancellation while an order is pending or paid. Once marked shipped, a support case is required.",
    "Paid cancellation restores preview inventory and marks a refund pending. An Admin initiates the refund approval and a different Admin must approve it.",
  ],
  privacy: [
    "Privacy & your choices",
    "This local preview stores session, order, address and support data in a local SQLite database. No marketing provider receives this data.",
    "Email and WhatsApp marketing choices are separate and unchecked by default. The production retention schedule, contact details and final privacy notice need approval.",
    "Use sample data while reviewing. Local demo sign-in is not production authentication.",
  ],
  terms: [
    "Terms of the preview",
    "This website is a local functional preview, not a live offer for sale. All prices, stock, reports and transactions are illustrative.",
    "No real payments are accepted, shipments booked, laboratory reports issued or external messages sent.",
    "Final terms of sale, business disclosures, taxes, product information and integration acceptance are required before launch.",
  ],
};
function policy(kind) {
  const p = policies[kind];
  if (!p) return notFound();
  return `<section class="section-wrap article">${heading("Policy draft", p[0], "Working draft. These aren't the final terms for a live store.")}<div class="policy-copy">${p
    .slice(1)
    .map((x, i) => `<section><span class="kicker">${i + 1}</span><p>${x}</p></section>`)
    .join("")}</div>${link("Need a little help?", "/contact", "text-link")}</section>`;
}
function settings() {
  return `<section class="section-wrap article">${heading("", "Preferences", "Choose which optional messages you get. In the preview these are stored in this browser only.")}<form id="preferences-form" class="form-panel"><label class="check"><input type="checkbox" name="email"><span>Optional email updates</span></label><label class="check"><input type="checkbox" name="whatsapp"><span>Optional WhatsApp updates</span></label><label class="check"><input type="checkbox" name="analytics"><span>Optional marketing analytics exports (inactive in preview)</span></label><p class="micro">Necessary session and order records support the local application. No external analytics or messaging connection is active.</p><button class="button">Save my choices</button></form></section>`;
}
function searchPage() {
  const q = new URL(location.href).searchParams.get("q") || "";
  const match = state.catalog.filter((p) => (p.name + " " + p.ingredients + " " + format[p.id]).toLowerCase().includes(q.toLowerCase()));
  const report = /report|lot|test|proof/i.test(q);
  return `<section class="section-wrap">${heading("", "Search")}<form id="page-search" class="inline-search"><label class="sr-only" for="page-query">Search products</label><input id="page-query" name="q" value="${escape(q)}" placeholder="Product or ingredient name"><button class="button">Search</button></form><p>${match.length} product match${match.length === 1 ? "" : "es"} ${q ? "for “" + escape(q) + "”" : ""}</p>${report ? `<div class="note-panel">${link("Find your lot report", "/reports", "text-link")}</div>` : ""}${match.length ? grid(match) : empty("No matches", "Try “creatine”, “iron”, “softgels” or “lot report”.", "Shop all seven", "/shop")}</section>`;
}

function table(headers, rows) {
  return `<div class="table-scroll"><table><thead><tr>${headers.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">No records yet.</td></tr>`}</tbody></table></div>`;
}
function ops(tab = "overview") {
  return window.BCCOps ? window.BCCOps.render(state.ops,state.user,opsReviews) : notFound();
}

/* Review and product-question moderation. Publication follows written rules: a low rating or criticism is never a
   reason to reject. Each photo is decided separately. Brand replies and official answers are labelled as ours. */
const REJECT_REASONS = [
  ["personal_information", "Contains personal information"],
  ["offensive", "Abusive or offensive language"],
  ["not_about_product", "Not about this product"],
  ["spam_or_promotion", "Spam or promotion"],
  ["medical_or_safety", "Medical claim or safety issue (handle privately)"],
];
function opsReviews(o, viewer) {
  const dis = viewer ? " disabled" : "";
  const name = (id) => escape(product(id)?.name || id);
  const stars = (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)} <span class="sr-only">${n} of 5</span>`;
  const incentive = { none: "No incentive declared", free_product: "Received the product free", other: "Other incentive declared" };
  const reports = o.review_reports || [];
  const mediaFor = (r) => (r.media || []).map((id) => (o.review_media || []).find((m) => m.id === id)).filter(Boolean);
  const reasonSelect = (id) => `<label for="reason-${id}">Reason if rejecting</label><select id="reason-${id}" name="reason"${dis}><option value="">Choose a reason</option>${REJECT_REASONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>`;
  const reviewCard = (r) => {
    const media = mediaFor(r);
    const open = reports.filter((x) => x.review_id === r.id && x.state === "open");
    const order = o.orders.find((x) => x.id === r.order_id);
    return `<article class="mod-card"><header><p class="kicker">${name(r.product)} · ${escape(r.id)} · ${date(r.created || 0)}</p><p class="mod-stars">${stars(r.rating)}</p><h3>${escape(r.title || "Untitled")}</h3></header><p>${escape(r.text)}</p><p class="micro">Display name: ${escape(r.display_name || "")} · ${incentive[r.incentive] || ""} · Order ${escape(r.order_id)} ${order ? badge(order.state) : badge("order missing", "warning")}</p>${open.length ? `<p class="micro"><strong>${open.length} open report${open.length > 1 ? "s" : ""}:</strong> ${open.map((x) => escape(x.reason + (x.note ? " — " + x.note : ""))).join("; ")}</p>` : ""}<form class="mod-form" data-ops-review="${r.id}">${media.length ? `<fieldset class="mod-media"><legend>Photos (${media.length})</legend>${media.map((m) => `<div class="mod-photo"><img src="/api/review-media/${m.id}" alt="Customer photo ${escape(m.id)} for review ${escape(r.id)}" width="${m.width}" height="${m.height}" loading="lazy"><label><input type="radio" name="media-${m.id}" value="approve"${m.state === "approved" ? " checked" : ""}${dis}> Approve</label><label><input type="radio" name="media-${m.id}" value="reject"${m.state === "rejected" ? " checked" : ""}${dis}> Reject</label></div>`).join("")}</fieldset>` : ""}${reasonSelect(r.id)}<div class="form-error" role="alert"></div><div class="mod-actions">${r.state !== "published" ? `<button class="small-button" name="decision" value="publish"${dis}>Publish</button>` : ""}<button class="small-button" name="decision" value="reject"${dis}>${r.state === "published" ? "Remove from public view" : "Reject"}</button></div></form>${r.state === "published" ? `<form class="mod-form mod-reply" data-ops-reply="${r.id}"><label for="reply-${r.id}">Reply from Body Café Co. (shown publicly, labelled as ours)</label><textarea id="reply-${r.id}" name="text" maxlength="1000"${dis}>${escape(r.reply?.text || "")}</textarea><div class="form-error" role="alert"></div><button class="small-button"${dis}>${r.reply ? "Update reply" : "Publish reply"}</button></form>` : ""}</article>`;
  };
  const pending = o.reviews.filter((r) => r.state === "pending_moderation");
  const published = o.reviews.filter((r) => r.state === "published");
  const rejected = o.reviews.filter((r) => r.state === "rejected");
  const questions = o.cases.filter((c) => c.kind === "product_question");
  const questionCard = (c) => `<article class="mod-card"><header><p class="kicker">${name(c.product)} · ${escape(c.id)} · ${badge(c.state)} ${badge(c.public?.state === "published" ? "Published answer" : c.public?.answer ? "Answered privately" : "Unanswered")}</p><h3>${escape(c.message)}</h3></header><form class="mod-form" data-ops-question="${c.id}"><label for="q-${c.id}">Question as published (edit only to remove personal details)</label><textarea id="q-${c.id}" name="question" maxlength="600"${dis}>${escape(c.public?.question || c.message)}</textarea><label for="a-${c.id}">Official answer from Body Café Co.</label><textarea id="a-${c.id}" name="answer" maxlength="2000"${dis}>${escape(c.public?.answer || "")}</textarea><label class="check"><input type="checkbox" name="publish"${c.public?.state === "published" ? " checked" : ""}${dis}><span>Publish this question and answer on the product page</span></label><p class="micro">Answer only from approved product information. Order or health questions stay private: answer them here without publishing.</p><div class="form-error" role="alert"></div><button class="small-button"${dis}>Save answer</button></form></article>`;
  return `<div class="note-panel"><strong>Moderation rules</strong><p>Publish verified reviews whatever their rating. Reject only for the listed reasons, and approve or reject each photo. Safety concerns go to a private safety case, not a public reply.</p></div><h2>Awaiting moderation (${pending.length})</h2>${pending.length ? pending.map(reviewCard).join("") : "<p>No reviews are waiting.</p>"}<h2>Product questions (${questions.length})</h2>${questions.length ? questions.map(questionCard).join("") : "<p>No product questions yet.</p>"}<h2>Published reviews (${published.length})</h2>${published.length ? published.map(reviewCard).join("") : "<p>No reviews are published.</p>"}<h2>Rejected (${rejected.length})</h2>${rejected.length ? table(["Review", "Product", "Reason"], rejected.map((r) => [r.id, name(r.product), escape((REJECT_REASONS.find(([v]) => v === r.reject_reason) || ["", r.reject_reason || ""])[1])])) : "<p>None.</p>"}`;
}
function notFound() {
  return `<section class="section-wrap">${empty("Page not found", "That link doesn't lead anywhere. Head back to the shop.", "Shop all seven", "/shop", "h1")}</section>`;
}

let renderVersion = 0;
let booted = false;
let transitionColor = "#2d2926";
let renderedRoute = "";
/* Selector that finds the "same" control after a re-render: its id, else its data-* attributes, else its form field name. */
function focusKey(el) {
  if (!el || el === document.body || !el.closest?.("#app")) return el === document.body ? "#main" : null;
  if (el.id) return "#" + CSS.escape(el.id);
  const data = [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
  if (data) return el.tagName.toLowerCase() + data;
  const form = el.form?.id;
  if (form && el.name) return `#${CSS.escape(form)} [name="${CSS.escape(el.name)}"]`;
  return "#main";
}
async function render(scroll = true) {
  const version = ++renderVersion;
  syncDesign();
  // Before launch the shop, bag and account addresses lead back to the homepage.
  if (SOON[activeDesign] && window.BCCSoon?.guard(activeDesign)) syncDesign();
  if (location.pathname.startsWith('/ops')) {
    const adminURL = new URL(location.href);
    if (adminURL.searchParams.has('design')) {adminURL.searchParams.delete('design'); history.replaceState(history.state, '', adminURL.pathname + adminURL.search + adminURL.hash);}
  }
  const canonical = window.BCCProductRoutes.href(location.href, activeDesign);
  if (window.BCCProductRoutes.productId(location.pathname) && canonical !== location.pathname + location.search + location.hash) history.replaceState(history.state, "", canonical);
  const path = window.BCCProductRoutes.internalPath(location.pathname);
  // Customer pages carry their direction in the URL so reload, back/forward and shared links reopen the same design.
  if (!window.BCCProductRoutes.productId(location.pathname) && !path.startsWith("/ops") && new URL(location.href).searchParams.get("design") !== activeDesign) {
    const u = new URL(location.href);
    u.searchParams.set("design", activeDesign);
    history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }
  // A link to a removed part (?part=1, 3 or 4) opens Part 2; drop the stale value so reloads and shared links are clean.
  if (!path.startsWith("/ops") && new URL(location.href).searchParams.has("part") && (activeDesign !== "e" || new URL(location.href).searchParams.get("part") !== activePart || activePart === DEFAULT_PART)) {
    const u = new URL(location.href);
    u.searchParams.delete("part");
    history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }
  try {
    const scope = path.startsWith("/ops") ? "admin" : "customer";
    if (!state.sessionReady || state.sessionScope !== scope) { await session(); state.opsLoadedAt = 0; }
    let content;
    const fx = fixtureState(path);
    if (!fx && (path.startsWith("/account") || path.startsWith("/orders/") || path.startsWith("/payment/") || path === "/checkout" || path === "/contact" || path === "/settings")) {
      // A design may draw its account page without waiting for the account record: "skip" (it needs none, e.g. the
      // sign-in screen), "stale" (draw now with what is held, refresh in the background if it is older than 2 s) or
      // "load" (what is held isn't this user's: draw a placeholder now, fetch in the background). Otherwise wait.
      const fast = window.BCCAccountFast?.(path, state.user, state.account) || "";
      if (fast === "stale" || fast === "load") {
        if (fast === "load" || Date.now() - (state.accountAt || 0) > 2000) {
          const route = location.pathname + location.search;
          api("/account").then((a) => { state.account = a; state.accountAt = Date.now(); if (route === location.pathname + location.search) render(false); }).catch(() => {});
        }
      } else if (fast !== "skip") { state.account = await api("/account"); state.accountAt = Date.now(); }
    }
    if (path.startsWith("/ops") && ["admin", "viewer"].includes(state.user.role)) {
      if (!state.ops || Date.now() - state.opsLoadedAt > 30000) {
        state.ops = await api("/admin");
        state.ops.products = await window.BCCLabelContent.enrich(state.ops.products);
        state.opsLoadedAt = Date.now();
      }
      if (path === "/ops/sales") state.ops.sales = await api("/admin/sales?" + new URL(location.href).searchParams.toString());
    }
    if (version !== renderVersion) return;
    // Each customer route asks the active direction for its own composition, falling back to the shared template.
    const t = theme();
    const call = (name, ...args) => (t && typeof t[name] === "function" ? t[name](siteCtx(), ...args) : undefined);
    const seg = path.split("/")[2];
    const sampleOrder = () => (fx && /^SAMPLE-/.test(seg || "") ? Object.assign(window.BCCSite.fixtures.order(fx, state.catalog), { id: seg }) : null);
    // An order of the preview account (kept in this browser tab, web/part2-account-e.js): the sample order's full shape,
    // with the items, dates, total and address the account lists for it.
    const previewOrder = () => {
      const held = window.BCCPreviewAccount?.order(seg);
      if (!held) return null;
      const o = window.BCCSite.fixtures.order(held.state, state.catalog);
      const subtotal = held.items.reduce((n, i) => n + i.unit_price * i.quantity, 0);
      return Object.assign(o, { id: held.id, items: held.items, created: held.created, subtotal, shipping: Math.max(0, held.total - subtotal), total: held.total,
        history: o.history.map((h, i) => ({ state: h.state, at: held.created + i * 86400 })), ...(held.contact ? { contact: held.contact } : {}) });
    };
    if (window.BCCStaticPreview && path.startsWith("/ops"))
      content = `<section class="section article">${heading("Shared design preview", "Operations aren't available here", "The operations preview needs the local application. Browse the customer designs instead.")}${link("Continue shopping", "/shop")}</section>`;
    else if (window.BCCStaticPreview && !fx && /^\/(checkout|account|orders|payment|sign-in)(\/|$)/.test(path))
      content = call("unavailable", path) ?? `<section class="section article">${heading("Shared design preview", "Explore the design", "You can browse the designs, inspect product details and try the sample bag and lot lookup. Ordering, sign-in and support submissions are not enabled on this shared preview.")}${link("Continue shopping", "/shop")}</section>`;
    else if (window.BCCConnectedHosted && !state.flags.checkout_enabled && /^\/(checkout|payment)(\/|$)/.test(path))
      content = (path === "/checkout" ? call("checkoutPaused") : undefined) ?? `<section class="section article">${heading("Body Café Co.", "Ordering opens soon", "You can browse products and lot reports now. Online ordering is not open yet.")}${link("Continue shopping", "/shop")}</section>`;
    else if (window.BCCConnectedHosted && /^\/(sign-in)(\/|$)/.test(path))
      content = `<section class="section article">${heading("Body Café Co.", "Customer accounts open soon", "Customer sign-in will be available when ordering launches. You can still contact us for help.")}${link("Contact us", "/contact")}</section>`;
    else if (path === "/") content = call("home") ?? home();
    else if (path === "/shop") content = call("shop") ?? shop();
    else if (path.startsWith("/products/")) content = detail(product(seg));
    else if (path.startsWith("/bundles")) content = call("bundles", seg) ?? bundles(seg);
    else if (path === "/standards") content = call("standards") ?? standards();
    else if (path.startsWith("/learn"))
      content = state.flags.ingredient_library
        ? call("learn", seg) ?? learn(seg)
        : call("learnOffline") ?? `<section class="section-wrap">${empty("Learn is offline", "The ingredient library isn't published right now.", "Shop all seven", "/shop")}</section>`;
    else if (path === "/about") content = call("about") ?? call("story") ?? about();
    else if (path === "/story") content = call("story") ?? story();
    else if (path === "/reports" || path.startsWith("/reports/")) content = call("reports") ?? reports();
    else if (path === "/cart") content = call("cart") ?? cart();
    else if (path === "/sign-in") content = call("signIn") ?? notFound();
    else if (path === "/checkout") content = call("checkout", fx) ?? checkout();
    else if (path.startsWith("/account")) content = call("account", seg || "overview", fx) ?? account(seg || "orders");
    else if (path.startsWith("/orders/")) {
      const o = sampleOrder() || state.account?.orders.find((x) => x.id === seg) || previewOrder();
      content = call("order", o, fx) ?? orderDetail(o);
    } else if (path.startsWith("/payment/")) {
      const o = sampleOrder() || state.account?.orders.find((x) => x.id === seg);
      content = call("payment", o, fx) ?? payment(o);
    } else if (path === "/help" || path.startsWith("/help/")) content = call("help") ?? help();
    else if (path === "/contact") content = call("contact", fx) ?? contact();
    else if (path.startsWith("/policies/")) content = call("policy", seg) ?? policy(seg);
    else if (path === "/settings") content = call("settings") ?? settings();
    else if (path === "/search") content = call("search") ?? searchPage();
    else if (path === "/preview/states") content = window.BCCRelease?.production ? call("notFound") ?? notFound() : call("states") ?? notFound();
    else if (path.startsWith("/ops")) content = ops(seg || "overview");
    else content = call("notFound") ?? notFound();
    // In-place updates (cart quantity, saved address, operations actions…) replace the DOM.
    // Keep keyboard focus on the same control, or at the start of the main content, instead of losing it to <body>.
    const keepFocus = !scroll && booted ? focusKey(document.activeElement) : null;
    const paint = () => {
      // A skipped transition can still run its update after a newer navigation; never let it repaint an older page.
      if (version !== renderVersion) return;
      renderedRoute = location.pathname + location.search;
      $("#app").innerHTML = shell(content);
      document.body.dataset.route = path === "/" ? "home" : path.split("/")[1];
      // Themed customer surfaces; operations keep the shared storefront chrome.
      document.body.dataset.theme = path.startsWith("/ops") ? "" : skin();
      // B's homepage reuses the shared homepage modules' B presentation (homepage.css keys on data-concept).
      document.body.dataset.concept = path === "/" && activeDesign === "b" ? activeDesign : "";
      enhance();
      if (keepFocus) {
        const target = keepFocus === "#main" ? null : document.querySelector(keepFocus);
        (target && !target.disabled ? target : $("#main"))?.focus({ preventScroll: true });
      }
    };
    if (!path.startsWith("/ops") && scroll && document.startViewTransition && (["b", "e"].includes(activeDesign) || isCafe(activeDesign)) && !reducedMotion() && booted) {
      document.documentElement.style.setProperty("--wipe", transitionColor);
      const transition = document.startViewTransition(paint);
      // A transition interrupted by a quicker navigation is skipped; that is expected, not an error.
      transition.ready.catch(() => {});
      transition.finished.catch(() => {});
      await transition.updateCallbackDone;
      if (version !== renderVersion) return;
    } else paint();
    booted = true;
    const shown = path.startsWith("/products/") ? product(path.split("/")[2]) : null;
    const pageTitle = document.body.dataset.contentFocus === "1" && path === "/shop" ? "Shop the Super Sevens" : $("#main h1")?.textContent.trim();
    // Content Focus product pages have their own title and description (web/content-focus-e.js); other designs keep the admin's.
    const focusSeo = shown ? window.BCCContentFocusCopy?.seo?.(shown) : null;
    document.title = shown
      ? `${focusSeo?.title || shown.seo_title || shown.name} — Body Café Co.`
      : path !== "/" && pageTitle ? `${pageTitle} — Body Café Co.` : (path === "/"
        ? activeDesign === "j" ? "Something is brewing" : isCafe(activeDesign) ? "A café with no coffee" : (document.body.dataset.contentFocus === "1" ? "It’s not the list. It’s the logic." : "Seven everyday essentials")
        : path
            .split("/")
            .filter(Boolean)
            .map((x) => x.replaceAll("-", " "))
            .join(" · ")) + " — Body Café Co.";
    if (shown) document.querySelector('meta[name="description"]')?.setAttribute("content", focusSeo?.description || shown.seo_description || shown.subtitle || shown.name);
    // Content Focus, every page without its own description (Version E workbook, row 43).
    else if (document.body.dataset.contentFocus === "1" && !path.startsWith("/ops")) document.querySelector('meta[name="description"]')?.setAttribute("content", "Seven supplements from Body Café Co., each formulated for its purpose: the right ingredient, the right form, a justified amount and a reason for every combination.");
    if (scroll) {
      const anchor = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      if (anchor) anchor.scrollIntoView();
      else if (!restoreShopScroll()) window.scrollTo({ top: 0, behavior: "instant" });
      $("#main").focus({ preventScroll: true });
    }
    if (path === "/reports" && new URL(location.href).searchParams.get("lot")) $("#report-form")?.requestSubmit();
    if (path === "/settings") {
      let pref = {};
      try {
        pref = JSON.parse(localStorage.getItem("bcc-preferences") || "{}");
      } catch {}
      for (const k of ["email", "whatsapp", "analytics"]) { const el = $(`#preferences-form [name=${k}]`); if (el) el.checked = !!pref[k]; }
    }
  } catch (e) {
    $("#app").innerHTML = shell(
      `<section class="section-wrap">${empty("Something went wrong", escape(e.message), "Shop all seven", "/shop")}</section>`,
    );
  }
}
function navigate(href, color, switchingPreview = false) {
  transitionColor = color || "#2d2926";
  closeMenu();
  clearTimeout(shopScrollTimer);
  rememberShopScroll();
  const u = new URL(href, location.origin);
  if (!switchingPreview && activeDesign === "e" && activePart !== DEFAULT_PART && !u.pathname.startsWith("/ops") &&
      (!u.searchParams.has("design") || u.searchParams.get("design") === "e")) {
    u.searchParams.set("part", activePart);
    href = u.pathname + u.search + u.hash;
  }
  history.pushState({}, "", switchingPreview ? href : window.BCCProductRoutes.href(href, activeDesign));
  render();
}
async function refreshCatalog() {
  const c = await api("/catalog");
  c.products = await window.BCCLabelContent.enrich(c.products);
  // Anchor products lead everywhere on the storefront, in this order; the rest keep the catalog's order after them.
  // Sample batches are numbered by the order the server seeded its products (DEMO-01 is Iron Bisglycinate), not by the
  // order the catalog arrives in, so each product carries its own sample number.
  const SEEDED = ["iron-bisglycinate", "l-theanine", "vitamin-d3-k2", "omega-3-fish-oil", "myo-d-chiro-inositol", "creatine-chews", "psyllium-husk"];
  c.products.forEach((p, i) => { const n = SEEDED.indexOf(p.id); p.sample_lot = "DEMO-" + String((n < 0 ? i : n) + 1).padStart(2, "0") + "-01"; });
  const ANCHORS = ["omega-3-fish-oil", "vitamin-d3-k2", "creatine-chews"];
  const rank = (p, i) => { const a = ANCHORS.indexOf(p.id); return a < 0 ? ANCHORS.length + i : a; };
  c.products = c.products.map((p, i) => [rank(p, i), p]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  state.catalog = c.products;
  window.BCCCatalogImages = Object.fromEntries(c.products.filter(p => p.gallery?.length).map(p => [p.id,p.gallery[0].src]));
  window.BCCCatalogSecondary = Object.fromEntries(c.products.filter(p => p.gallery?.length > 1).map(p => [p.id,p.gallery[1].src]));
  c.products.forEach(p => { if (p.format) format[p.id] = p.format; });
  state.bundles = c.bundles;
  state.flags = c.flags;
}
function formError(form, error) {
  const box = form.querySelector(".form-error");
  if (box) box.textContent = error.message;
  else toast(error.message);
}
async function opsAction(action, data) {
  await api("/admin/" + action, data);
  await refreshCatalog();
  await render(false);
  toast("Record updated.");
}
document.addEventListener("click", async (e) => {
  const button = e.target.closest("button");
  const anchor = e.target.closest("a");
  if (
    anchor &&
    !e.defaultPrevented &&
    !anchor.hasAttribute("data-design-link") &&
    !anchor.hasAttribute("download") &&
    (!anchor.target || anchor.target === "_self") &&
    /^https?:$/.test(anchor.protocol) &&
    anchor.origin === location.origin &&
    !/^\/(web|assets)(\/|$)/.test(anchor.pathname) &&
    !anchor.pathname.startsWith("/concepts/") &&
    !anchor.getAttribute("href").startsWith("#") &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey
  ) {
    e.preventDefault();
    if ($("#search-dialog")?.open) $("#search-dialog").close();
    const tint = anchor.closest("[style*='--cap']");
    const pid = product(window.BCCProductRoutes.productId(anchor.pathname));
    navigate(anchor.href, pid?.color || (tint ? getComputedStyle(tint).getPropertyValue("--cap").trim() : ""));
    return;
  }
  if (!button) return;
  try {
    if (button.dataset.counterPick) counter.pick(button.dataset.counterPick, true);
    else if (button.dataset.add) add(button.dataset.add);
    else if (button.hasAttribute("data-fill-lot")) {
      const sel = $("#home-lot-product");
      $("#home-lot-number").value = sel.selectedOptions[0].dataset.sample;
      $("#home-lot-number").focus();
    }
    else if (button.dataset.bundle) {
      const bundle = state.bundles.find((b) => b.id === button.dataset.bundle);
      if (
        bundle.items.some((id) => {
          const p = product(id);
          return (
            !p.published ||
            p.stock < (state.cart.find((i) => i.id === id)?.quantity || 0) + 1 ||
            (state.cart.find((i) => i.id === id)?.quantity || 0) >= 10
          );
        })
      )
        return toast("One of these products is unavailable.");
      bundle.items.forEach((id) => add(id));
    } else if (button.dataset.quantity) {
      const item = state.cart.find((i) => i.id === button.dataset.quantity);
      item.quantity += Number(button.dataset.change);
      if (item.quantity > 10) {
        item.quantity = 10;
        return toast("Maximum preview quantity is 10.");
      }
      state.cart = state.cart.filter((i) => i.quantity > 0);
      saveCart();
      render(false);
    } else if (button.dataset.remove) {
      state.cart = state.cart.filter((i) => i.id !== button.dataset.remove);
      saveCart();
      render(false);
    } else if (button.dataset.reportProduct) {
      const pid = button.dataset.reportProduct;
      $("#report-product").value = pid;
      document.querySelectorAll("[data-report-product]").forEach((b) => {
        const selected = b.dataset.reportProduct === pid;
        b.classList.toggle("selected", selected);
        b.setAttribute("aria-pressed", String(selected));
      });
      $("#report-result").replaceChildren();
      const picked = product(pid);
      if (picked) $(".report-page")?.setAttribute("style", capStyle(picked));
      $("#sample-lot").textContent = picked?.sample_lot || "DEMO-" + String(state.catalog.findIndex((p) => p.id === pid) + 1).padStart(2, "0") + "-01";
    } else if (button.dataset.sampleLot) {
      $("#lot").value = button.dataset.sampleLot;
      $("#report-form").requestSubmit();
    } else if (button.dataset.demoLogin) {
      await api("/demo/login", { identity: button.dataset.demoLogin });
      await session();
      navigate(location.pathname.startsWith("/ops") ? location.pathname : "/ops");
      toast("Local preview identity active.");
    } else if (button.dataset.pay) {
      button.disabled = true;
      const r = await api("/orders/" + button.dataset.id + "/pay", { outcome: button.dataset.pay });
      if (r.state === "paid") {
        state.cart = [];
        saveCart();
        await refreshCatalog();
        navigate("/orders/" + button.dataset.id);
        toast("Preview payment succeeded. No money moved.");
      } else {
        $("#payment-result").textContent = r.message;
        button.disabled = false;
      }
    } else if (button.dataset.cancel) {
      await api("/orders/" + button.dataset.cancel + "/cancel", {});
      await refreshCatalog();
      await render(false);
      toast("Order cancelled. Any paid amount is pending a refund.");
    } else if (button.dataset.reorder) {
      const o = state.account.orders.find((o) => o.id === button.dataset.reorder);
      o.items.forEach((i) => add(i.id, i.quantity));
      navigate("/cart");
    } else if (button.dataset.action === "menu") {
      if ($("#mobile-nav").hidden) openMenu();
      else closeMenu();
    } else if (button.dataset.action === "search") {
      closeMenu();
      $("#search-dialog").showModal();
    }
    else if (button.dataset.action === "close-search") $("#search-dialog").close();
    else if (button.dataset.action === "logout") {
      window.BCCAccount?.signedOut?.();
      await api("/logout", {});
      await session();
      navigate("/account");
    } else if (button.dataset.action === "refresh") {
      await refreshCatalog();
      await render(false);
    } else if (button.dataset.action === "add-product") add(button.dataset.id, Number($("#product-quantity").value));
    else if (button.dataset.action === "discount") {
      const code = $("#discount-code").value.trim().toUpperCase();
      if (code && code !== "PREVIEW10") return toast("Use PREVIEW10 for a sample discount.");
      const net = total() - packs(),
        d = code ? Math.floor((net + 5) / 10) : 0,
        shipping = net - d >= 1000 ? 0 : 85;
      $("#checkout-discount").textContent = "−" + money(d);
      $("#checkout-shipping").textContent = shipping ? money(shipping) : "Free";
      $("#checkout-total").textContent = money(net - d + shipping);
    }
  } catch (error) {
    toast(error.message);
    button.disabled = false;
  }
});
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  e.preventDefault();
  const button = form.querySelector("button[type=submit],button:not([type])");
  if (button) button.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  const error = form.querySelector(".form-error");
  if (error) error.textContent = "";
  try {
    if (["search-form", "page-search"].includes(form.id)) {
      if ($("#search-dialog")?.open) $("#search-dialog").close();
      navigate("/search?q=" + encodeURIComponent(data.q || ""));
    } else if (form.id === "home-lot") {
      navigate("/reports?product=" + encodeURIComponent(data.product) + "&lot=" + encodeURIComponent(data.lot), "#2d2926");
    } else if (form.id === "pdp-lot") {
      navigate("/reports?product=" + encodeURIComponent(data.product) + "&lot=" + encodeURIComponent(data.lot.trim()), "#2d2926");
    } else if (form.id === "pincode-form") {
      // Asks the server, which checks the pincode with our courier partner (Shipneer) and caches the answer.
      const pin = String(data.pincode || "").trim();
      const out = $("#pincode-result"), valid = /^[1-9][0-9]{5}$/.test(pin);
      const ticket = (form._pinTicket = (form._pinTicket || 0) + 1), stale = () => ticket !== form._pinTicket; // only the latest check may write
      form.elements.pincode.setAttribute("aria-invalid", String(!valid));
      const mark = (k) => { out.classList.remove("pincode-result-ok", "pincode-result-bad", "pincode-result-busy"); if (k) out.classList.add("pincode-result-" + k); };
      mark("");
      if (!valid) { out.textContent = "Enter a 6-digit Indian pincode that doesn't start with 0."; mark("bad"); form.elements.pincode.focus(); return; }
      try { localStorage.setItem("bcc-pincode", pin); } catch (_) {}
      out.textContent = "Checking " + pin + "…";
      mark("busy");
      const button = form.querySelector("button"); if (button) button.disabled = true;
      let r = null, missing = false;
      try { r = await api("/delivery?pincode=" + pin); } catch (err) { if (stale()) return; missing = err.status === 404 || !err.status; if (err.status && err.status < 500 && err.status !== 404) { mark("bad"); out.textContent = err.message; if (button) button.disabled = false; return; } }
      if (stale()) return;
      if (button) button.disabled = false;
      mark("");
      const fee = r && r.fee ? `Delivery ₹${r.fee}, free on orders of ₹${Number(r.free_from).toLocaleString("en-IN")} or more.` : "";
      if (r && r.status === "yes") {
        mark("ok");
        out.innerHTML = `<strong>✓ We deliver to ${pin}</strong><span>Once shipped, the courier usually takes ${r.days[0] === r.days[1] ? "about " + r.days[0] + (r.days[0] === 1 ? " day" : " days") : r.days[0] + "–" + r.days[1] + " days"} to reach you. ${fee}</span>`;
      } else if (r && r.status === "no") {
        mark("bad");
        out.innerHTML = `<strong>We can't deliver to ${pin} yet</strong><span>Check the pincode, or <a href="/contact">ask us</a> and we'll see what we can do.</span>`;
      } else if (missing || !r) {
        out.innerHTML = `<strong>${pin} looks right</strong><span>We deliver across India. You'll see delivery for ${pin} confirmed at checkout, before you pay.</span>`;
      } else {
        out.innerHTML = `<strong>We couldn't check ${pin} just now</strong><span>Please try again in a minute. You'll know whether we deliver there before you pay.</span>`;
      }
    } else if (form.id === "checkout-form") {
      // One order per checkout: the key travels with every submission of this bag, so a double click or a retry
      // after a network error returns the order already created instead of making a second one.
      const sig = JSON.stringify(state.cart.map((i) => [i.id, i.quantity]));
      let ck = {};
      try { ck = JSON.parse(sessionStorage.getItem("bcc-checkout-key") || "{}"); } catch {}
      if (ck.sig !== sig || !ck.key) ck = { sig, key: (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)) };
      try { sessionStorage.setItem("bcc-checkout-key", JSON.stringify(ck)); } catch {}
      const submit = (key) => api("/orders", {
        ...data,
        contact: Object.fromEntries(["name", "mobile", "email", "pincode", "address", "city", "state"].map((k) => [k, data[k] || ""])),
        items: state.cart,
        adult: form.elements.adult.checked,
        email_consent: form.elements.email_consent.checked,
        whatsapp_consent: form.elements.whatsapp_consent.checked,
        idempotency_key: key,
        // The total shown when the customer placed the order (Part 2 checkout); the API refuses the order if it changed.
        ...(/^\d+$/.test(form.dataset.expectedTotal || "") ? { expected_total: Number(form.dataset.expectedTotal) } : {}),
      });
      let o = await submit(ck.key);
      if (o.idempotent && ["expired", "cancelled"].includes(o.state)) {
        ck.key = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
        try { sessionStorage.setItem("bcc-checkout-key", JSON.stringify(ck)); } catch {}
        o = await submit(ck.key);
      }
      // A cash-on-delivery order has no payment step: it is confirmed, so the customer goes straight to the order.
      if (o.method === "cod") {
        // Confirmed already, so the bag is emptied here, as a successful payment does for a prepaid order.
        state.cart = []; saveCart(); window.BCCBag?.sync?.();
        for (const k of ["bcc-checkout-key", "bcc-checkout-draft", "bcc-discount"]) try { sessionStorage.removeItem(k); } catch {}
        refreshCatalog().catch(() => {});
      }
      navigate((o.method === "cod" ? "/orders/" : "/payment/") + o.id);
    } else if (form.id === "lot-form") {
      await window.BCCLots?.submit?.();
    } else if (form.dataset.lotOps) {
      await window.BCCLotsOps.submit(form, data, e.submitter);
    } else if (form.id === "report-form") {
      const result = $("#report-result");
      result.innerHTML = '<div class="rr rr-loading" aria-busy="true"><span class="rr-spinner" aria-hidden="true"></span><p>Looking up the record for this lot…</p></div>';
      event("report_lookup");
      try {
        // The lookup endpoint is /api/lots (/api/reports was retired). Its answer is mapped to this form's four result states.
        const found = await api("/lots?product=" + encodeURIComponent(data.product) + "&lot=" + encodeURIComponent(data.lot));
        const r = {
          ...found,
          lot: found.lot || data.lot,
          state: found.state !== "match" ? "not_found" : (found.notices || []).some((n) => n.kind === "withdrawal") ? "withdrawn" : found.availability === "under_review" ? "unpublished" : "sample_match",
        };
        const t = {
          sample_match: ["Lot found", "This demo lot belongs to the product you chose. No lab report is attached in the preview."],
          not_found: [
            "No matching lot",
            "Check the number and product, then try again. You can contact support if it still doesn’t match.",
          ],
          unpublished: ["Report not published yet", "This record isn't ready to view. That doesn't mean a test passed or failed."],
          withdrawn: [
            "This lot has been withdrawn",
            "In the live experience, reviewed safety instructions and a direct support route would appear here.",
          ],
        }[r.state];
        result.innerHTML = reportResult(r, data.product);
        // A real number typed under the wrong product: say which product it belongs to.
        const others = found.state === "other_product" ? (found.other_products || []).map((id) => product(id)?.name).filter(Boolean) : [];
        if (others.length) result.querySelector(".rr-lede")?.insertAdjacentHTML("afterend", `<p class="rr-lede">That number belongs to <strong>${escape(others.join(", "))}</strong>. Choose that product above and look it up again.</p>`);
        keepDesignOnLinks();
      } catch (error) {
        const u = window.BCCSite?.copy.reports.unavailable || ["Lookup unavailable", ""];
        result.innerHTML = `<div class="report-result rr warning rr-unavailable"><p class="rr-kicker">Lookup status</p><h2>${u[0]}</h2><p>${u[1] || escape(error.message)}</p><button type="submit" class="small-button rr-retry">Try again</button></div>`;
      }
    } else if (form.id === "otp-form") {
      state.otp = { mobile: data.mobile, ...(await api("/auth/otp", data)) };
      $("#otp-result").innerHTML =
        `<div class="preview-code"><strong>Local preview code: ${state.otp.preview_code}</strong><p>No SMS was sent. Expires in five minutes.</p><label for="verify-code">Enter preview code</label><input id="verify-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}"><button type="button" class="button full" id="verify-button">Verify local code</button></div>`;
      $("#verify-button").onclick = async () => {
        try {
          await api("/auth/verify", { mobile: state.otp.mobile, code: $("#verify-code").value });
          await session();
          const next = new URL(location.href).searchParams.get("next") || "";
          if (/^\/(orders|products)\/[A-Za-z0-9-]+$/.test(next)) return navigate(next);
          await render(false);
          toast("Preview mobile verified. Matching guest orders claimed.");
        } catch (err) {
          toast(err.message);
        }
      };
    } else if (form.id === "case-form") {
      const file = form.elements.photo?.files?.[0];
      delete data.photo;
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error("The photo must be 5 MB or smaller.");
        const res = await fetch("/api/case-media", { method: "POST", headers: { "Content-Type": file.type || "application/octet-stream", "X-CSRF-Token": state.csrf }, body: file });
        const up = await res.json();
        if (!res.ok) throw new Error(up.error || "The photo couldn't be uploaded.");
        data.media = [up.id];
      }
      const c = await api("/cases", data);
      $("#case-result").innerHTML =
        `<div class="report-result case-created"><p class="kicker">Case created · saved in this preview only</p><h2>${c.id}</h2><p>Your case is saved locally and no external message was sent. ${c.kind === "safety" ? "It is marked for priority safety review." : ""}</p><a class="text-link" href="/account/cases">Follow your case</a></div>`;
      keepDesignOnLinks();
      form.reset();
      window.BCCAccount?.contactSent?.();
    } else if (form.id === "address-form") {
      await api("/addresses", data);
      await render(false);
      toast("Preview address saved.");
    } else if (form.dataset.opsReview) {
      const decision = e.submitter?.value || "publish";
      const media = {};
      form.querySelectorAll("input[type=radio][name^=media-]:checked").forEach((r) => (media[r.name.slice(6)] = r.value));
      await opsAction("review", { id: form.dataset.opsReview, decision, reason: data.reason || undefined, media });
    } else if (form.dataset.opsReply) {
      await opsAction("review_reply", { id: form.dataset.opsReply, text: data.text || "" });
    } else if (form.dataset.opsQuestion) {
      await opsAction("question", { id: form.dataset.opsQuestion, answer: data.answer || "", question: data.question || "", publish: form.elements.publish.checked });
    } else if (form.id === "review-form") {
      await api("/reviews", { ...data, rating: Number(data.rating) });
      await render(false);
      toast("Review submitted for preview moderation.");
    } else if (form.id === "preferences-form") {
      const pref = Object.fromEntries(["email", "whatsapp", "analytics"].map((k) => [k, form.elements[k].checked]));
      localStorage.setItem("bcc-preferences", JSON.stringify(pref));
      event("consent_updated");
      toast("Your browser preview choices are saved.");
    }
  } catch (err) {
    formError(form, err);
  } finally {
    if (button) {
      button.disabled = false;
      // Disabling the button during submit blurs it; return focus so keyboard users keep their place next to the error.
      if (button.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true });
    }
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches("[data-design-select]") && (WORKING_PARTS.some((n) => e.target.value === "e" + n) || availableDesigns().includes(e.target.value))) {
    // A full load, so the chosen design starts connected (Part 2) or as a static preview (everything else).
    location.assign(designHref(e.target.value));
    return;
  }
  if (e.target.id === "report-product") {
    document.querySelector(`[data-report-product="${e.target.value}"]`)?.click();
  }
});
document.addEventListener("keydown", (e) => {
  const nav = $("#mobile-nav");
  if (!nav || nav.hidden) return;
  if (e.key === "Escape") {
    closeMenu();
    $("[data-action=menu]")?.focus();
  } else if (e.key === "Tab") {
    const controls = [$("[data-action=menu]"), ...nav.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])')]
      .filter((el) => el?.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
    const first = controls[0], last = controls[controls.length - 1];
    if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  }
});
window.addEventListener("popstate", () => {
  if (location.pathname + location.search === renderedRoute) return;
  // Shop to Shop (filters, sort): update in place, keeping the shopper's place.
  const before = new URL(renderedRoute, location.origin).searchParams;
  const now = new URL(location.href).searchParams;
  if (renderedRoute.split("?")[0] === "/shop" &&
      ["design", "part"].every(key => before.get(key) === now.get(key)) && window.BCCShop?.popstate?.()) {
    renderedRoute = location.pathname + location.search;
    return;
  }
  render();
});
/* Shop remembers its scroll position in the history entry, so Back from a product page and refresh return to it. */
let shopScrollTimer;
function rememberShopScroll() {
  if (location.pathname !== "/shop") return;
  try {
    history.replaceState({ ...(history.state || {}), shopScroll: Math.round(scrollY) }, "");
  } catch {}
}
window.addEventListener(
  "scroll",
  () => {
    clearTimeout(shopScrollTimer);
    shopScrollTimer = setTimeout(rememberShopScroll, 150);
  },
  { passive: true },
);
function restoreShopScroll() {
  const y = history.state?.shopScroll;
  if (location.pathname !== "/shop" || typeof y !== "number") return false;
  window.scrollTo({ top: y, behavior: "instant" });
  // Some directions restyle their header once the page is scrolled; settle on the saved position after that.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (location.pathname === "/shop" && Math.abs(scrollY - y) > 2) window.scrollTo({ top: y, behavior: "instant" });
  }));
  return true;
}
setInterval(() => {
  document.querySelectorAll("[data-expires]").forEach((x) => {
    const seconds = Math.max(0, Number(x.dataset.expires) - Math.floor(Date.now() / 1000));
    x.textContent = seconds
      ? `Reservation: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} remaining`
      : "Reservation expired. Start a new checkout.";
  });
}, 1000);
try {
  await session();
  await refreshCatalog();
  state.cart = state.cart.filter((i) => product(i.id));
  saveCart();
  await render(false);
  restoreShopScroll();
} catch (e) {
  $("#app").innerHTML =
    `<div class="boot"><p class="boot-title">The store didn't load</p><p>${escape(e.message)}</p><p>${window.BCCStaticPreview ? "Reload the preview. If this continues, check the latest deployment build." : window.BCCConnectedHosted ? "Please reload in a moment. The store service is temporarily unavailable." : "Start the local Python preview server, then reload."}</p></div>`;
}

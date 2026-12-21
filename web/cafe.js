/* Body Cafe Co: what Variant F (The Café) and Variant G (The Brew) share. Both are built on "A café with no coffee".
   - the seven, in the order of the launch films, with their cap colours and the facts the label prints
   - the owner's final words (purpose, mission, vision, promise; 19 Dec 2026), used exactly as written
   - the header, menu and footer, also put around Part 2's inner pages while F or G is open (frame)
   Product facts are read from the catalogue (label records and the approved Content Focus copy), never written here.
   Pictures: web/media/cafe/, rendered from the launch film's own Blender set with the real front-of-pack photographs. */
(function () {
  "use strict";
  var S = window.BCCSite;
  if (!S || !S.themes) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var M = "/web/media/cafe/";

  /* Film order. `hex` is the brand palette's cap colour. Magnesium Bisglycinate (cool grey) took the place of
     Myo & D-Chiro Inositol (mauve) on 21 Dec 2026 (owner). It has no catalogue record yet, so `seven()` leaves it out
     until one is published; the Coming Soon page (J) shows its colour from `caps`.
     `text` is the same colour made dark enough for words on cream (4.5:1). `figure`, `unit` and `as` split the label's own
     amount; `cap` is the pair or single the shop line counts ("Five single ingredients. Two deliberate pairs."). */
  var SEVEN = [
    { id: "iron-bisglycinate", short: "Iron", hex: "#A5452F", text: "#A5452F", figure: "29 mg", unit: "elemental iron" },
    { id: "magnesium-bisglycinate", short: "Magnesium", hex: "#A7A8AA", text: "#63666A", figure: "", unit: "magnesium bisglycinate" },
    { id: "l-theanine", short: "Theanine", hex: "#757C53", text: "#626943", figure: "200 mg", unit: "L-theanine" },
    { id: "vitamin-d3-k2", short: "D3 + K2", hex: "#2D2C70", text: "#2D2C70", figure: "600 IU + 55 mcg", unit: "vitamin D3 + K2" },
    { id: "omega-3-fish-oil", short: "Omega-3", hex: "#9AA4AD", text: "#5A6771", figure: "800 mg", unit: "total omega-3" },
    { id: "creatine-chews", short: "Creatine", hex: "#23556E", text: "#23556E", figure: "3,000 mg", unit: "creatine monohydrate" },
    { id: "psyllium-husk", short: "Psyllium", hex: "#9D9276", text: "#6F6548", figure: "2,000 mg", unit: "psyllium husk" },
  ];

  // The owner's final brand foundation, word for word. MISSION: the owner has still to choose "progress", "result" or "outcome".
  var WORDS = {
    purpose: ["To close the gap between wanting to be healthier and getting there.", "To make good health easier to pursue than poor health is to fall into."],
    mission: "To help people turn their health goals into lasting progress through thoughtful nutrition, sound science and support that goes beyond the bottle.",
    vision: "An India where nobody has to figure out nutrition alone.",
    promise: "We owe you more than a bottle.",
  };

  // The seven as they stand in the catalogue now: only published products, with what each page prints about them.
  function seven(ctx) {
    return SEVEN.map(function (s) {
      var p = ctx.product(s.id);
      if (!p || !p.published) return null;
      var front = p.label_front || {}, n = parseInt(p.servings_per_pack, 10) || 0, timing = p.label_timing || {};
      var best = ["morning", "noon", "night"].filter(function (k) { return /^Best/.test(timing[k] || ""); })[0];
      return Object.assign({}, s, {
        p: p, name: p.name, price: p.price, ok: p.stock > 0, href: "/products/" + s.id,
        claim: front.claim ? front.claim.charAt(0) + front.claim.slice(1).toLowerCase() : "",
        veg: /non-veg/i.test(front.mark || "") ? "Non-vegetarian" : front.mark ? "Vegetarian" : "",
        serving: p.serving_size || "", servings: n, perServing: n ? p.price / n : 0,
        when: (timing[best] || "") + (p.directions_tag ? (best ? " · " : "") + p.directions_tag : ""),
        form: p.cf_form || p.why_this_form || "", amount: p.cf_amount || p.amount_per_serving || "", rest: p.other_ingredients || "",
      });
    }).filter(Boolean);
  }
  var mark = function (v) { return v ? '<span class="kc-mark' + (v === "Vegetarian" ? "" : " is-non") + '" role="img" aria-label="' + v + '" title="' + v + '"></span>' : ""; };
  var vars = function (x) { return "--c:" + x.hex + ";--ct:" + x.text; };
  var perServing = function (n) { return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

  /* ---------- Header, menu and footer ---------- */
  var NAV = { f: [["/shop", "Menu"], ["/standards", "Our standard"], ["/learn", "Learn"], ["/story", "Story"], ["/help", "Help"]],
              g: [["/shop", "Shop"], ["/standards", "Our standard"], ["/learn", "Learn"], ["/story", "Story"], ["/help", "Help"]] };
  var TICK = '<svg class="kc-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
  var LINES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16"/></svg>';
  function header(ctx, v) {
    var path = ctx.path, cur = function (h) { return path === h || path.indexOf(h + "/") === 0 ? ' aria-current="page"' : ""; };
    var links = NAV[v].map(function (n) { return '<a href="' + n[0] + '"' + cur(n[0]) + ">" + n[1] + "</a>"; }).join("");
    return '<header class="kc-head kc-head-' + v + '"><a class="kc-logo" href="/" aria-label="Body Cafe Co home"><img src="/web/media/brand-original.svg" alt="" width="456" height="443"></a>' +
      '<nav class="kc-nav" aria-label="Main">' + links + "</nav>" +
      '<div class="kc-tools"><button class="kc-icon" data-action="search" aria-label="Search">' + ctx.icon("search") + '</button><a class="kc-icon kc-acct" href="/account" aria-label="Your account"' + cur("/account") + ">" + ctx.icon("user") + "</a>" +
      '<a class="kc-bag bag-link" href="/cart" aria-label="Bag, ' + ctx.count + ' items"><span>Bag</span><b data-cart-count' + (ctx.count ? "" : " data-empty") + ">" + ctx.count + "</b></a>" +
      '<button class="kc-icon kc-menu menu-button" data-action="menu" aria-expanded="false" aria-controls="mobile-nav">' + LINES + '<span class="sr-only">Menu</span></button></div></header>' +
      '<nav id="mobile-nav" class="kc-mnav" hidden aria-label="Mobile"><ul class="kc-mnav-main">' + NAV[v].concat([["/reports", "Batch reports"], ["/account", "Account"]]).map(function (n) { return '<li><a href="' + n[0] + '"' + cur(n[0]) + ">" + n[1] + "</a></li>"; }).join("") + "</ul>" +
      '<ul class="kc-mnav-seven">' + seven(ctx).map(function (x) { return '<li style="' + vars(x) + '"><a href="' + x.href + '"><i class="kc-dot"></i>' + esc(x.name) + "</a></li>"; }).join("") + "</ul></nav>";
  }
  function footer(ctx, v) {
    var F = window.BCCFooterE || {}, care = S.careGroups ? S.careGroups() : [];
    var col = function (title, items) { return '<div><h2>' + esc(title) + "</h2>" + items.map(function (x) { return '<a href="' + esc(x[1]) + '">' + esc(x[0]) + "</a>"; }).join("") + "</div>"; };
    return '<footer class="kc-foot kc-foot-' + v + '"><div class="kc-foot-in"><div class="kc-foot-top"><div class="kc-foot-brand"><img src="/web/media/brand-original.svg" alt="Body Cafe Co" width="456" height="443" loading="lazy"><p>A café with no coffee.</p></div>' +
      '<div class="kc-foot-cols">' + col(v === "f" ? "The menu" : "The seven", seven(ctx).map(function (x) { return [x.name, x.href]; })) +
      col("Know more", [["Our standard", "/standards"], ["Learn", "/learn"], ["Story", "/story"], ["Batch reports", "/reports"]]) +
      care.map(function (g) { return col(g.group, g.items); }).join("") + "</div></div>" +
      (F.LEGAL ? '<p class="kc-legal">' + esc(String(F.LEGAL).replace(/Body Café Co\b/g, "Body Cafe Co")) + "</p>" : "") +
      '<p class="kc-legal">© ' + new Date().getFullYear() + " " + esc(F.OWNER || "Body Cafe Co") + "</p></div></footer>";
  }
  function chrome(v) {
    return function (ctx, content) { return '<div class="kc kc-' + v + '">' + header(ctx, v) + '<main id="main" tabindex="-1">' + content + "</main>" + footer(ctx, v) + "</div>"; };
  }
  // On inner pages Part 2's header, stripe, menu and footer give way to the café's. A page the café draws itself (.kp,
  // web/cafe-pages.js) also leaves Part 2's wrapper, so none of Part 2's type or colours reach it.
  function frame(html, ctx, v) {
    var t = document.createElement("template"); t.innerHTML = html;
    var r = t.content, head = r.querySelector(".p2-head"), foot = r.querySelector(".p2-foot"), nav = r.querySelector("#mobile-nav"), stripe = r.querySelector(".p2-stripe");
    if (!head || !foot || !nav) return html;
    nav.remove(); if (stripe) stripe.remove();
    if (r.querySelector(".kp")) { var w = head.parentElement; if (w) w.className = "kc kc-" + v; }
    head.outerHTML = header(ctx, v); foot.outerHTML = footer(ctx, v);
    var box = document.createElement("div"); box.appendChild(r); return box.innerHTML;
  }

  /* ---------- Running a homepage ---------- */
  var mounts = {}, stop = null;
  function enhance() {
    if (stop) { stop.abort(); stop = null; }
    if (location.pathname !== slipPath || !cafeOpen()) hush();
    var root = document.querySelector("[data-kc-home], [data-kc-page]"); if (!root) return;
    stop = new AbortController();
    if (root.dataset.kcPage) { reveal(root, stop.signal); C.mountPage(root, stop.signal); return; }
    reveal(root, stop.signal);
    var m = mounts[root.dataset.kcHome]; if (m) m(root, stop.signal);
  }
  var still = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };
  // Sections rise 18 px once, when they arrive. Everything is visible without script or with reduced motion.
  function reveal(root, signal) {
    var els = [].slice.call(root.querySelectorAll("[data-rise]"));
    if (still() || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (list) { list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { if (el.getBoundingClientRect().top > innerHeight * .9) { el.classList.add("is-waiting"); io.observe(el); } });
    signal.addEventListener("abort", function () { io.disconnect(); });
  }

  /* ---------- One answer to "did that work?" ----------
     Every Add button, on every page of F and G, replies the same way: the button says Added, the bag counts up, and a small
     slip names what went in with a way to the bag. It leaves by itself; the store's own message still speaks to screen readers. */
  var cafeOpen = function () { return document.body.dataset.cafe || ""; };
  var slip = null, slipTimer = 0, slipPath = "";
  function hush() { clearTimeout(slipTimer); if (slip) { slip.classList.remove("is-on"); slip.inert = true; } document.body.classList.remove("kc-slip-on"); }
  function served(id) {
    var s = SEVEN.filter(function (x) { return x.id === id; })[0], p = (window.BCCApp.catalog() || []).filter(function (x) { return x.id === id; })[0]; if (!s || !p) return;
    if (!slip || !slip.isConnected) {
      slip = document.createElement("aside"); slip.className = "kc-slip"; slip.setAttribute("aria-label", "Added to your bag"); document.body.append(slip);
      slip.addEventListener("click", function (e) { if (e.target.closest("a, [data-kc-hush]")) hush(); });
      slip.addEventListener("pointerenter", function () { clearTimeout(slipTimer); });
      slip.addEventListener("pointerleave", function () { slipTimer = setTimeout(hush, 2500); });
    }
    var n = window.BCCApp.bagCount(), B = window.BCCPart2E;
    slip.style.cssText = vars(s);
    slip.innerHTML = '<span class="kc-slip-pic" aria-hidden="true">' + (B && B.bottle ? B.bottle(p, { cls: "kc-slip-b", alt: "", eager: true }) : "") + '</span><p><b>' + esc(p.name) + "</b><span>is in your bag. " + n + (n === 1 ? " item" : " items") + ' so far.</span></p><a class="kc-btn" href="/cart">View bag</a><button type="button" class="kc-slip-x" data-kc-hush aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    // Under the header on a wide screen, wherever the header is; a phone keeps it at the foot (web/cafe.css).
    var head = document.querySelector(".kc-head"); slip.style.setProperty("--top", Math.round((head ? head.getBoundingClientRect().bottom : 76) + 10) + "px");
    slipPath = location.pathname;
    slip.inert = false; slip.offsetWidth; slip.classList.add("is-on"); document.body.classList.add("kc-slip-on");
    clearTimeout(slipTimer); slipTimer = setTimeout(hush, 5000);
  }
  document.addEventListener("click", function (e) {
    if (!cafeOpen()) return;
    var b = e.target.closest('[data-add], [data-action="add-product"]');
    if (b && !b.disabled) {
      var was = window.BCCApp.bagCount();
      setTimeout(function () {
        if (window.BCCApp.bagCount() === was) return;
        served(b.dataset.add || b.dataset.id);
        if (b.dataset.kcText == null) b.dataset.kcText = b.innerHTML;
        b.classList.add("is-added"); if (!b.classList.contains("kp-sticky")) b.innerHTML = b.classList.contains("is-round") ? TICK : TICK + "<span>Added</span>";
        clearTimeout(b.kcTimer); b.kcTimer = setTimeout(function () { b.classList.remove("is-added"); if (!b.classList.contains("kp-sticky")) b.innerHTML = b.dataset.kcText; delete b.dataset.kcText; }, 1800);
        var count = document.querySelector(".kc-bag b"); if (count && count.animate && !still()) count.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-in-out" });
      }, 0);
    }
    // A product picture carries on into its own page: the card you tap grows into the page's picture.
    var a = e.target.closest('a[href^="/products/"]'), li = a && a.closest("li, .kf-ticket");
    if (a && !document.querySelector(".kp-gal-main")) {
      document.querySelectorAll("[data-kc-shot]").forEach(function (x) { x.style.viewTransitionName = ""; x.removeAttribute("data-kc-shot"); });
      var pic = li && (li.querySelector(".kf-tray-pic, .kgp-stand, .kg-pic") || (li.matches(".kf-ticket") && li.parentElement.querySelector(".kf-served")));
      if (pic) { pic.dataset.kcShot = ""; pic.style.viewTransitionName = "kc-shot"; }
    }
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hush(); });
  // On a phone the Barista steps aside while the page is moving, so it never sits on what is being read.
  var scrollTimer = 0;
  addEventListener("scroll", function () {
    if (!cafeOpen() || innerWidth > 900) return;
    document.body.classList.add("kc-scrolling"); clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () { document.body.classList.remove("kc-scrolling"); }, 500);
  }, { passive: true });

  var C = window.BCCCafe = { M: M, WORDS: WORDS, caps: SEVEN, seven: seven, esc: esc, mark: mark, vars: vars, perServing: perServing, chrome: chrome, frame: frame, enhance: enhance, mounts: mounts, still: still };
})();

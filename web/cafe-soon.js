/* Body Cafe Co: what the two before-launch variants share. H · The Window shows the seven without price or buying;
   I · The Countdown keeps them covered. Both sit on F and G: their inner pages are F's (H) and G's (I), dressed the same.
   - the opening day, the days left (India time) and the two reminders, WhatsApp and a calendar file. Nothing is stored here.
   - their header and footer, without a bag, an account or a shop
   - which pages are open before launch; every other address goes back to the homepage (guard)
   When the shop opens, the Design choice moves to F or G: these two never sell. */
(function () {
  "use strict";
  var C = window.BCCCafe, S = window.BCCSite;
  if (!C || !S) return;
  var esc = C.esc, BASE = { h: "f", i: "g", j: "f" };
  var OPENS = { at: Date.parse("2027-02-01T00:00:00+05:30"), long: "Monday 1 February", short: "1 Feb" };
  // Whole days between today and the opening day, both counted in India.
  // ?today=2027-01-12 shows the page as it will look on that day, to check the count and the Monday names. Previews only.
  function now() {
    var q = window.BCCRelease && window.BCCRelease.production ? "" : new URL(location.href).searchParams.get("today") || "";
    return /^\d{4}-\d\d-\d\d$/.test(q) ? Date.parse(q + "T10:00:00+05:30") : Date.now();
  }
  function days() { return Math.max(0, Math.ceil((OPENS.at - now()) / 864e5)); }
  // The seven Mondays that end on the opening day: one name each (Variant I).
  function monday(i) {
    var at = OPENS.at - (6 - i) * 6048e5, d = new Date(at + 198e5), f = function (o) { o.timeZone = "UTC"; return d.toLocaleDateString("en-GB", o); };
    return { open: now() >= at, short: f({ day: "numeric", month: "short" }), long: "Monday " + f({ day: "numeric", month: "long" }) };
  }
  // What people ask about a café with no coffee. Every answer is made of words and facts already approved on the site.
  var ASK = [
    ["Why no coffee?", "Your body is the café. No beans. No brew. So we asked what belongs in the cup."],
    ["So what do you serve?", "Seven supplements. Five single ingredients. Two deliberate pairs."],
    ["Who chose the seven?", "Dr. Nayan Solanki, PhD in Industrial Pharmacy. He chose every ingredient, form and dose.", "face"],
    ["Should I take all seven?", "No. Take only what you need, and follow its label."],
    ["Who checks your work?", "Every product is made in GMP-certified facilities and third-party tested. Every batch carries its own number."],
    ["What are you hiding?", "Nothing. Full ingredients on the pack. No proprietary blends."],
  ];
  var OPEN = { h: /^\/(story|standards|learn|help|contact|policies|settings)(\/|$)/, i: /^\/(story|contact|policies|settings)(\/|$)/, j: /^$/ }; // J is one page: every other address goes home
  var NAV = { h: [["/#seven", "The seven"], ["/standards", "Our standard"], ["/learn", "Learn"], ["/story", "Story"]], i: [["/#names", "Seven Mondays"], ["/#day", "Opening day"], ["/story", "Story"], ["/contact", "Contact"]] };

  // Where a closed address goes: a product's own label on H, the seven, or the homepage.
  function home(v, path) {
    var id = window.BCCProductRoutes.productId(path);
    return v === "h" ? "/#" + (id || "seven") : "/";
  }
  function closed(v, path) { return path !== "/" && path.indexOf("/ops") !== 0 && !OPEN[v].test(path) && !/^\/(web|api|assets|concepts|preview)(\/|$)/.test(path); }
  function guard(v) {
    if (!BASE[v] || !closed(v, location.pathname)) return false;
    var to = new URL(home(v, location.pathname), location.origin); to.searchParams.set("design", v);
    if (v === "h" && !window.BCCProductRoutes.productId(location.pathname) && !/^\/shop/.test(location.pathname)) to.hash = "";
    history.replaceState(history.state, "", to.pathname + to.search + to.hash); return true;
  }

  var here = function (ctx, h) { return ctx.path === "/" && h.indexOf("/#") === 0 ? h.slice(1) : h; };
  var LINES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16"/></svg>';
  function header(ctx, v) {
    var cur = function (h) { return ctx.path === h || ctx.path.indexOf(h + "/") === 0 ? ' aria-current="page"' : ""; };
    var links = function (wrap) { return NAV[v].map(function (n) { var a = '<a href="' + here(ctx, n[0]) + '"' + cur(n[0]) + ">" + n[1] + "</a>"; return wrap ? "<li>" + a + "</li>" : a; }).join(""); };
    return '<header class="kc-head ks-head"><a class="kc-logo" href="/" aria-label="Body Cafe Co home"><img src="/web/media/brand-original.svg" alt="" width="456" height="443"></a>' +
      '<nav class="kc-nav" aria-label="Main">' + links() + '</nav><div class="kc-tools"><a class="ks-pill" href="' + here(ctx, v === "h" ? "/#remind" : "/#day") + '">Opens ' + OPENS.short + '</a>' +
      '<button class="kc-icon kc-menu menu-button" data-action="menu" aria-expanded="false" aria-controls="mobile-nav">' + LINES + '<span class="sr-only">Menu</span></button></div></header>' +
      '<nav id="mobile-nav" class="kc-mnav" hidden aria-label="Mobile"><ul class="kc-mnav-main">' + links(true) + (v === "h" ? '<li><a href="/contact"' + cur("/contact") + ">Contact</a></li>" : "") + "</ul></nav>";
  }
  function footer(ctx, v) {
    var F = window.BCCFooterE || {}, legal = (S.careGroups() || []).filter(function (g) { return /legal/i.test(g.group); })[0];
    var col = function (t, items) { return "<div><h2>" + t + "</h2>" + items.map(function (x) { return '<a href="' + esc(here(ctx, x[1])) + '">' + esc(x[0]) + "</a>"; }).join("") + "</div>"; };
    return '<footer class="kc-foot ks-foot"><div class="kc-foot-in"><div class="kc-foot-top"><div class="kc-foot-brand"><img src="/web/media/brand-original.svg" alt="Body Cafe Co" width="456" height="443" loading="lazy"><p>Opens ' + OPENS.long + '.</p></div><div class="kc-foot-cols">' +
      col("Before we open", v === "h" ? NAV.h.map(function (n) { return [n[1], n[0]]; }) : [["Seven Mondays", "/#names"], ["Opening day", "/#day"], ["Story", "/story"]]) +
      col("Talk to us", [["Contact", "/contact"], ["care@bodycafeco.com", "mailto:care@bodycafeco.com"], ["+91-9274248974", "tel:+919274248974"]]) + (legal ? col(esc(legal.group), legal.items) : "") + "</div></div>" +
      (F.LEGAL ? '<p class="kc-legal">' + esc(String(F.LEGAL).replace(/Body Café Co\b/g, "Body Cafe Co")) + "</p>" : "") +
      '<p class="kc-legal">© ' + new Date().getFullYear() + " " + esc(F.OWNER || "Body Cafe Co") + "</p></div></footer>";
  }
  function chrome(v) { return function (ctx, content) { return '<div class="kc ks ks-' + v + '">' + header(ctx, v) + '<main id="main" tabindex="-1">' + content + "</main>" + footer(ctx, v) + "</div>"; }; }

  // An inner page: F's or G's, with this header and footer, nothing to buy, and no road to a closed page.
  function frame(html, ctx, v) {
    var t = document.createElement("template"); t.innerHTML = C.frame(html, ctx, BASE[v]);
    var r = t.content, head = r.querySelector(".kc-head"), foot = r.querySelector(".kc-foot"), nav = r.querySelector("#mobile-nav");
    if (!head || !foot) return t.innerHTML;
    if (nav) nav.remove(); head.outerHTML = header(ctx, v); foot.outerHTML = footer(ctx, v);
    r.querySelectorAll('[data-add], [data-action="add-product"], [data-action="add-to-cart"]').forEach(function (b) { b.remove(); });
    // Batch look-up and sign-in open with the shop: a link that only leads there goes, with a sentence that is about it.
    r.querySelectorAll('main a[href^="/reports"], main a[href^="/sign-in"], main a[href^="/account"]').forEach(function (a) { var p = a.closest("p, li"); (p && !p.querySelector("input, select") ? p : a).remove(); });
    r.querySelectorAll('main a[href^="/"]').forEach(function (a) {
      var path = a.getAttribute("href").split(/[?#]/)[0]; if (!closed(v, path)) return;
      a.setAttribute("href", home(v, path));
      if (path === "/shop" || a.matches(".kc-btn, .button, .p2-btn")) a.textContent = v === "h" ? "See the seven" : "See the opening day";
    });
    var box = document.createElement("div"); box.appendChild(r); return box.innerHTML;
  }

  /* ---------- Remind me ----------
     The site has no list to join, so both reminders live on the customer's own phone: a WhatsApp message to us, written and
     ready for them to send, and an all-day calendar entry. */
  var wa = function () {
    var c = window.BCCSupportContent && window.BCCSupportContent.BUSINESS.channels.whatsapp; if (!c || !c.live) return "";
    return c.href + "?text=" + encodeURIComponent("Hi Body Cafe Co, please tell me when you open on " + OPENS.long + ".");
  };
  var ICON = { wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 18.9z"/><path d="M9 9.5c.3 2.6 2.6 4.9 5.2 5.2"/></svg>', cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4"/></svg>' };
  function remind() {
    var w = wa();
    return '<div class="ks-ways">' + (w ? '<a class="kc-btn ks-wa" href="' + esc(w) + '" target="_blank" rel="noopener">' + ICON.wa + "Tell me on WhatsApp</a>" : "") +
      '<a class="kc-btn is-quiet ks-cal" href="/web/media/cafe/opening-day.ics" download="body-cafe-co-opening-day.ics">' + ICON.cal + "Add to my calendar</a></div>" +
      '<p class="ks-how">WhatsApp opens with the message written. You press send.</p>';
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest('.ks a[href^="#"]'); if (!a) return;
    var to = document.getElementById(a.getAttribute("href").slice(1)); if (!to) return;
    e.preventDefault(); to.scrollIntoView({ behavior: C.still() ? "instant" : "smooth", block: "start" });
  });

  window.BCCSoon = { base: function (d) { return BASE[d] || d; }, is: function (d) { return !!BASE[d]; }, OPENS: OPENS, days: days, monday: monday, ASK: ASK, guard: guard, chrome: chrome, frame: frame, remind: remind };
})();

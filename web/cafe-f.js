/* Body Cafe Co, Variant F: The Café (?design=f). The site is the café: the counter you walk up to, a menu board of seven,
   and a ticket that says what is in each serving and why. Shop-first. Shared parts: web/cafe.js. Styles: web/cafe-f.css. */
(function () {
  "use strict";
  var S = window.BCCSite, C = window.BCCCafe; if (!S || !C) return;
  var esc = C.esc, M = C.M;
  /* Where each bottle stands in the two counter pictures, in % of the picture: left, top, width, height
     (printed by the render, so a tap lands on the bottle it shows). */
  var WIDE = { "iron-bisglycinate": [29.65, 57.63, 9.18, 28.04], "myo-d-chiro-inositol": [39.56, 50.83, 9.18, 34.85], "l-theanine": [49.47, 57.96, 9.18, 27.71], "vitamin-d3-k2": [59.39, 57.9, 9.18, 27.78], "omega-3-fish-oil": [69.3, 50.72, 9.18, 34.96], "creatine-chews": [79.21, 50.76, 9.18, 34.92], "psyllium-husk": [89.12, 50.84, 9.18, 34.84] };
  var PHONE = { "myo-d-chiro-inositol": [5.05, 27.52, 21.57, 36.86], "omega-3-fish-oil": [27.85, 27.4, 21.57, 36.98], "creatine-chews": [50.66, 27.44, 21.57, 36.94], "psyllium-husk": [73.46, 27.53, 21.57, 36.86], "iron-bisglycinate": [25.36, 58.82, 23.39, 32.17], "l-theanine": [50.8, 59.19, 23.39, 31.79], "vitamin-d3-k2": [76.25, 59.12, 23.39, 31.86] };
  var box = function (k, a) { return a ? "--" + k + "x:" + a[0] + "%;--" + k + "y:" + a[1] + "%;--" + k + "w:" + a[2] + "%;--" + k + "h:" + a[3] + "%;" : ""; };

  function counter(list) {
    return '<section class="kf-hero" aria-labelledby="kf-h1"><div class="kf-hero-words"><h1 id="kf-h1">A <em>café</em> with no&nbsp;coffee.</h1>' +
      '<div class="kf-hero-row"><p>Your body is the café. Order what you need, skip&nbsp;what&nbsp;you&nbsp;don’t.</p><div class="kf-hero-go"><a class="kc-btn" href="#menu">See the menu</a><a class="kc-link" href="#helpful">What “helpful” means</a></div></div></div>' +
      '<div class="kf-counter"><picture><source media="(max-width: 700px)" srcset="' + M + 'counter-phone.webp" width="1170" height="1300"><img src="' + M + 'counter-1600.webp" srcset="' + M + "counter-1600.webp 1600w, " + M + 'counter-2880.webp 2880w" sizes="100vw" width="2880" height="1440" alt="A café counter with a cup and the seven Body Cafe Co bottles" fetchpriority="high" decoding="async"></picture>' +
      list.map(function (x) { return '<button type="button" class="kf-spot" data-order="' + x.id + '" style="' + box("w", WIDE[x.id]) + box("p", PHONE[x.id]) + C.vars(x) + '" aria-label="Order ' + esc(x.name) + '"><span aria-hidden="true"><b>' + esc(x.short) + "</b>₹" + x.price.toLocaleString("en-IN") + "</span></button>"; }).join("") + "</div></section>";
  }

  function ticket(ctx, x, i, open) {
    var row = function (q, a) { return a ? "<div><dt>" + q + "</dt><dd>" + a + "</dd></div>" : ""; };
    return '<div class="kf-order" id="kf-order-' + x.id + '" role="region" aria-label="' + esc(x.name) + '"' + (open ? "" : " hidden") + '><figure class="kf-served"><img src="' + M + "serve-" + x.id + '.webp" alt="' + esc(x.name) + ' bottle beside a cup in its cap colour" width="1200" height="1200"' + (open ? "" : ' loading="lazy"') + ' decoding="async"></figure>' +
      '<div class="kf-ticket"><div class="kf-ticket-top"><span class="kc-label">Item ' + (i + 1) + " of 7</span>" + (x.veg ? '<span class="kf-veg">' + C.mark(x.veg) + x.veg + "</span>" : "") + "</div>" +
      "<h3>" + esc(x.name) + "</h3>" + (x.claim ? '<p class="kf-claim">' + esc(x.claim) + "</p>" : "") +
      '<dl>' + row("In one serving", "<strong>" + x.figure + "</strong> " + esc(x.unit) + (x.serving ? ", in " + esc(x.serving) : "")) + row("When to take it", esc(x.when)) + "</dl>" +
      (x.form || x.amount ? '<details class="kf-rest"><summary>Why this form and amount<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></summary>' + [x.form, x.amount].filter(Boolean).map(function (s) { return "<p>" + esc(s) + "</p>"; }).join("") + "</details>" : "") +
      '<div class="kf-pay"><p><strong>' + ctx.money(x.price) + "</strong>" + (x.servings ? "<span>" + x.servings + " servings, " + C.perServing(x.perServing) + " each</span>" : "") + "</p>" +
      '<button class="kc-btn" data-add="' + x.id + '"' + (x.ok ? "" : " disabled") + ' aria-label="Add ' + esc(x.name) + ' to bag">' + (x.ok ? "Add to bag" : "Out of stock") + "</button></div>" +
      '<a class="kc-link kf-more" href="' + x.href + '">See everything on the label</a></div></div>';
  }
  function menu(ctx, list) {
    return '<section class="kf-menu" id="menu" aria-labelledby="kf-menu-h"><header data-rise><h2 id="kf-menu-h">The menu</h2><p>Seven items, one colour each. Pick one to see what’s in it.</p></header>' +
      '<div class="kf-board">' + list.map(function (x, i) {
        return '<div class="kf-item" style="' + C.vars(x) + ";--row:" + (i + 1) + '"><h3><button type="button" data-order="' + x.id + '" aria-expanded="' + (i === 0) + '" aria-controls="kf-order-' + x.id + '"><i class="kc-dot"></i><span class="kf-name">' + esc(x.name) + "<small>" + x.figure + " " + esc(x.unit) + '</small></span><span class="kf-price">' + ctx.money(x.price) + "</span></button></h3>" + (x.ok ? '<button type="button" class="kf-quickadd is-round" data-add="' + x.id + '" aria-label="Add ' + esc(x.name) + ' to bag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' : "") + "</div>" + ticket(ctx, x, i, i === 0);
      }).join("") + "</div>" +
      '<p class="kf-terms">Free shipping on prepaid orders of ₹1,000 and above. Ships in 3–4 days. <a class="kc-link" href="/policies/shipping">Delivery details</a></p></section>';
  }

  function helpful() {
    var w = C.WORDS;
    return '<section class="kf-helpful" id="helpful" aria-labelledby="kf-helpful-h"><div class="kf-stairs"><img src="' + M + 'stairs.webp" alt="Seven coloured balls, one on each step, going up a staircase" width="2400" height="1280" loading="lazy" decoding="async">' +
      '<div class="kf-purpose"><h2 class="kf-means" id="kf-helpful-h">What “helpful” means</h2><p class="kf-big">' + w.purpose[0] + "</p></div></div>" +
      '<div class="kf-why"><p data-rise>' + w.purpose[1] + "</p><p data-rise>" + w.mission + "</p></div>" +
      '<div class="kf-vision"><p data-rise>An India where nobody has to figure out nutrition <em>alone.</em></p></div></section>';
  }
  function more() {
    var items = [["/learn", "Read", "Plain guides to every ingredient on the menu, and how to read a label.", "Open the guides"],
      ["/reports", "Check", "Type the batch number from your bottle. Reports are published batch by batch, from our first production batch.", "Look up a batch"],
      ["/contact", "Ask", "A person answers within one business day, by WhatsApp, phone or email.", "Talk to us"]];
    return '<section class="kf-more-than" aria-labelledby="kf-promise"><div class="kf-promise"><h2 id="kf-promise" data-rise>' + C.WORDS.promise + "</h2></div><ul>" +
      items.map(function (x) { return '<li data-rise><a href="' + x[0] + '"><h3>' + x[1] + "</h3><p>" + x[2] + "</p><span>" + x[3] + "</span></a></li>"; }).join("") + "</ul></section>";
  }
  function closing() {
    return '<section class="kf-close" aria-labelledby="kf-close-h"><img src="' + M + 'seven.webp" alt="A rust cup holding seven balls, one in each cap colour" width="1600" height="1200" loading="lazy" decoding="async"><div><h2 id="kf-close-h">No coffee.<br>Seven good answers.</h2><a class="kc-btn" href="/shop">Order from the menu</a></div></section>';
  }

  function home(ctx) {
    var list = C.seven(ctx); if (!list.length) return undefined;
    return '<div class="kf" data-kc-home="f">' + counter(list) + menu(ctx, list) + helpful() + more() + closing() + "</div>";
  }

  C.mounts.f = function (root, signal) {
    var board = root.querySelector(".kf-board"), wide = matchMedia("(min-width: 901px)");
    function open(id, o) {
      o = o || {};
      board.querySelectorAll(".kf-item [data-order]").forEach(function (b) {
        // On a phone a second tap closes the item; on a wide screen one ticket is always on the counter.
        var on = b.dataset.order === id && !(o.toggle && !wide.matches && b.getAttribute("aria-expanded") === "true");
        b.setAttribute("aria-expanded", String(on));
        var t = document.getElementById("kf-order-" + b.dataset.order), was = t.hidden; t.hidden = !on;
        if (on && was && t.animate && !C.still()) t.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.22,.7,.2,1)" });
      });
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-order]"), a = e.target.closest('a[href^="#"]');
      if (a) { var to = root.querySelector(a.getAttribute("href")); if (to) { e.preventDefault(); to.scrollIntoView({ behavior: C.still() ? "auto" : "smooth" }); } return; }
      if (!b) return;
      if (b.classList.contains("kf-spot")) {
        open(b.dataset.order);
        var item = board.querySelector('.kf-item [data-order="' + b.dataset.order + '"]');
        (wide.matches ? root.querySelector("#menu") : item).scrollIntoView({ behavior: C.still() ? "auto" : "smooth" });
        item.focus({ preventScroll: true });
      } else {
        var before = b.getBoundingClientRect().top;
        open(b.dataset.order, { toggle: true });
        // Closing the item above moves the page under the finger; keep the tapped row where it was.
        if (!wide.matches) scrollBy({ top: b.getBoundingClientRect().top - before, behavior: "instant" });
      }
    }, { signal: signal });
    // A phone starts with the whole menu in view; a wide screen always has one ticket on the counter.
    if (!wide.matches) { var first = board.querySelector('[aria-expanded="true"]'); if (first) open(first.dataset.order, { toggle: true }); }
    // Pictures for the other tickets are fetched once the page is quiet, so a choice never waits for its picture.
    var warm = function () { if (!signal.aborted) board.querySelectorAll(".kf-served img").forEach(function (im) { im.loading = "eager"; new Image().src = im.src; }); };
    if (wide.matches) { if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 4000 }); else setTimeout(warm, 2000); }
    wide.addEventListener("change", function () { if (wide.matches && !board.querySelector('[aria-expanded="true"]')) open(board.querySelector("[data-order]").dataset.order); }, { signal: signal });
  };

  S.themes.f = Object.assign({}, { home: home, chrome: C.chrome("f") });
})();

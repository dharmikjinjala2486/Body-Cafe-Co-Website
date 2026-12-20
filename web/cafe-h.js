/* Variant H · The Window (before launch). The café is built but not open: an awning, a window and a paper blind that rolls up
   halfway to show the counter. The seven stand on the shelf with their label facts; no price and nothing to buy. */
(function () {
  "use strict";
  var C = window.BCCCafe, N = window.BCCSoon, S = window.BCCSite, P = window.BCCPart2E;
  if (!C || !N || !P) return;
  var esc = C.esc, W = C.WORDS;

  // Each label leaves one question open; its guide answers it.
  var LEARN = {
    "iron-bisglycinate": "What does elemental iron mean on a label?",
    "myo-d-chiro-inositol": "How do you read a 40:1 ratio?",
    "l-theanine": "What does the full ingredient name tell you?",
    "vitamin-d3-k2": "Why are these values written in different units?",
    "omega-3-fish-oil": "How are fish oil, omega-3, EPA and DHA related?",
    "creatine-chews": "What changes when the format is a chewable tablet?",
    "psyllium-husk": "Why is husk weight different from fibre content?",
  };
  function home(ctx) {
    var seven = C.seven(ctx), d = N.days(), left = d > 1 ? d + " days to go" : d === 1 ? "One day to go" : "Today";
    var shelf = seven.map(function (x) {
      return '<li id="' + x.id + '" style="' + C.vars(x) + '"><button type="button" data-kh-label="' + x.id + '"><span class="kh-stand">' + P.bottle(x.p, { cls: "kh-bottle", alt: "" }) + '</span><b>' + esc(x.name) + "</b><span>" + esc(x.claim) + '</span><i>Read the label</i></button></li>';
    }).join("");
    var notes = N.ASK.map(function (q, i) {
      var c = seven[[0, 2, 5, 3, 1, 6][i]] || seven[0];
      return '<li style="' + C.vars(c) + '"><button type="button" class="kh-slip" data-kh-note aria-expanded="false"><span class="kh-side is-q"><b>' + esc(q[0]) + '</b><i>Turn over</i></span><span class="kh-side is-a" hidden>' + (q[2] ? '<img src="/web/media/founder/nayan-solanki.webp" alt="" width="800" height="800" loading="lazy">' : "") + "<em>" + esc(q[1]) + "</em></span></button></li>";
    }).join("");
    return '<div data-kc-home="h"><section class="kh-front"><div class="kh-awning" aria-hidden="true"></div><div class="kh-window">' +
      '<picture><source media="(max-width: 700px)" srcset="' + C.M + 'counter-phone.webp"><img class="kh-counter" src="' + C.M + 'counter-2880.webp" srcset="' + C.M + "counter-1600.webp 1600w, " + C.M + 'counter-2880.webp 2880w" sizes="100vw" alt="The café counter: a cup and the seven Body Cafe Co bottles" fetchpriority="high"></picture>' +
      '<div class="kh-blind"><div class="kh-sign is-ask"><h1>What does a café with <span>no coffee serve?</span></h1><button type="button" class="kc-btn" data-kh-pull>Take a look</button></div><div class="kh-sign is-tell"><p class="kh-days">' + left + '</p><h2 tabindex="-1">Seven things. <span>From ' + N.OPENS.long + '.</span></h2><a class="kc-btn" href="#remind">Remind me</a></div><button type="button" class="kh-pull" data-kh-pull aria-label="Pull the blind"></button></div></div><div class="kh-sill" aria-hidden="true"></div></section>' +
      '<section class="kh-ask" id="ask"><header data-rise><h2>Go on, ask us.</h2><p>Notes on our window. Turn one over.</p></header><ul data-rise>' + notes + "</ul></section>" +
      '<section class="kh-seven" id="seven"><header data-rise><h2>Look before we open.</h2><p>Seven on the shelf. Pick one up and read its label. Orders start on ' + N.OPENS.long + '.</p></header><ul class="kh-shelf" data-rise>' + shelf +
      '<li class="kh-note"><p>Come back on</p><b>1 Feb</b><a class="kc-link" href="#remind">Remind me</a></li></ul></section>' +
      '<section class="kh-remind" id="remind"><div data-rise><h2>Want us to tell you?</h2><p>We open on ' + N.OPENS.long + ". One message, or one date in your calendar.</p></div><div data-rise>" + N.remind() + "</div></section>" +
      '<section class="kh-why"><div data-rise><h2>' + esc(W.purpose[0]) + "</h2><p>" + esc(W.mission) + '</p><p class="kh-more"><a class="kc-link" href="/story">Our story</a><a class="kc-link" href="/standards">Our standard</a></p></div><img data-rise src="' + C.M + 'seven.webp" alt="" width="1600" height="1200" loading="lazy"></section>' +
      '<dialog class="kh-card" aria-labelledby="kh-card-name"></dialog></div>';
  }

  // One label, read at the window: the same facts the shop will print, without a price.
  function card(x, i, n) {
    var row = function (k, v) { return v ? "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>" : ""; };
    return '<div class="kh-card-in" style="' + C.vars(x) + '"><div class="kh-card-pic">' + P.bottle(x.p, { cls: "kh-card-b", alt: x.name + " bottle", eager: true }) + '</div><div class="kh-card-text"><p class="kh-claim">' + esc(x.claim) + C.mark(x.veg) + '</p><h2 id="kh-card-name" tabindex="-1">' + esc(x.name) + "</h2><dl>" +
      "<div><dt>In one serving</dt><dd>" + esc(x.figure) + "<small>" + esc(x.unit) + "</small></dd></div>" + row("One serving", x.serving) + row("In the bottle", x.servings ? x.servings + " servings" : "") + row("When", x.when) + "</dl>" +
      (x.form ? '<div class="kh-because"><h3>Why this form</h3><p>' + esc(x.form) + "</p></div>" : "") + (x.rest ? '<p class="kh-rest"><b>Other ingredients</b> ' + esc(x.rest) + "</p>" : "") +
      (LEARN[x.id] ? '<a class="kh-learn" href="/learn/' + x.id + '">' + LEARN[x.id] + "</a>" : "") +
      '<div class="kh-card-foot"><button type="button" class="kc-btn" data-kh-remind>Remind me on ' + N.OPENS.short + '</button><span><button type="button" class="kh-turn" data-kh-step="-1" aria-label="Previous label">' + ARROW + '</button><em aria-live="polite">' + (i + 1) + " / " + n + '</em><button type="button" class="kh-turn is-next" data-kh-step="1" aria-label="Next label">' + ARROW + '</button></span></div></div><button type="button" class="kh-x" data-kh-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6M11.5 6.5L6 12l5.5 5.5"/></svg>';

  C.mounts.h = function (root, signal) {
    var blind = root.querySelector(".kh-blind"), box = root.querySelector(".kh-card"), at = 0, from = null;
    // The blind arrives almost shut: the feet of the bottles show. The button or the cord rolls it up, and the question on it
    // gives way to the answer. It stays up for the rest of the visit. Without script the answer is there from the start.
    var ask = root.querySelector(".is-ask"), tell = root.querySelector(".is-tell"), cord = root.querySelector(".kh-pull");
    function roll(up, tap) {
      C.blindUp = up; blind.classList.toggle("is-low", !up); ask.inert = up; tell.inert = !up; cord.setAttribute("aria-expanded", String(up));
      if (up && tap) tell.querySelector("h2").focus({ preventScroll: true });
    }
    roll(!!C.blindUp || location.hash.length > 1); if (!blind.classList.contains("is-low")) C.blindUp = true;
    var y0 = null, pulled = false;
    cord.addEventListener("pointerdown", function (e) { y0 = e.clientY; pulled = false; cord.setPointerCapture(e.pointerId); }, { signal: signal });
    cord.addEventListener("pointermove", function (e) { if (y0 == null) return; var d = Math.max(0, Math.min(46, e.clientY - y0)); cord.style.setProperty("--pull", d + "px"); if (d > 6) pulled = true; }, { signal: signal });
    ["pointerup", "pointercancel"].forEach(function (n) { cord.addEventListener(n, function () { y0 = null; cord.style.removeProperty("--pull"); }, { signal: signal }); });
    var list = function () { return C.seven({ product: function (id) { return window.BCCApp.catalog().filter(function (p) { return p.id === id; })[0]; } }); };
    function show(i) {
      var all = list(); at = (i + all.length) % all.length; box.innerHTML = card(all[at], at, all.length); box.scrollTop = 0;
      if (!box.open) box.showModal(); else if (!C.still()) box.querySelector(".kh-card-in").animate([{ opacity: 0, transform: "translateX(" + (from < 0 ? -18 : 18) + "px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.22,.7,.2,1)" });
      box.querySelector("h2").focus({ preventScroll: true });
    }
    function turn(b) {
      var q = b.querySelector(".is-q"), a = b.querySelector(".is-a"), over = a.hidden, flip = function () { q.hidden = over; a.hidden = !over; b.setAttribute("aria-expanded", String(over)); b.classList.toggle("is-over", over); };
      if (C.still()) { flip(); return; }
      b.animate([{ transform: "perspective(900px) rotateY(0)" }, { transform: "perspective(900px) rotateY(88deg)" }], { duration: 190, easing: "ease-in" }).onfinish = function () {
        flip(); b.animate([{ transform: "perspective(900px) rotateY(-88deg)" }, { transform: "perspective(900px) rotateY(0)" }], { duration: 320, easing: "cubic-bezier(.22,.7,.2,1)" });
      };
    }
    var open = function (id) { var i = list().findIndex(function (x) { return x.id === id; }); if (i >= 0) show(i); };
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (e.target === box) { box.close(); return; } if (!b) return;
      if (b.hasAttribute("data-kh-pull")) { roll(blind.classList.contains("is-low"), b !== cord); return; }
      if (b.hasAttribute("data-kh-note")) { turn(b); return; }
      if (b.dataset.khLabel) open(b.dataset.khLabel);
      else if (b.dataset.khStep) { from = +b.dataset.khStep; show(at + from); var n = box.querySelector('[data-kh-step="' + from + '"]'); if (n) n.focus({ preventScroll: true }); }
      else if (b.hasAttribute("data-kh-close")) box.close();
      else if (b.hasAttribute("data-kh-remind")) { box.close(); document.getElementById("remind").scrollIntoView({ behavior: C.still() ? "instant" : "smooth" }); }
    }, { signal: signal });
    box.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { from = e.key === "ArrowRight" ? 1 : -1; show(at + from); } }, { signal: signal });
    signal.addEventListener("abort", function () { if (box.open) box.close(); });
    if (location.hash.length > 1) open(location.hash.slice(1)); // a product link, or the QR code on a bottle, opens its label
  };
  window.BCCSite.themes.h = { home: home, chrome: N.chrome("h") };
})();

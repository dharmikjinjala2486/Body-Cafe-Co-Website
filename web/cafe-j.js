/* Variant J · Coming Soon (before launch). One page, one screen: no header, no footer, no other address. The cup has no coffee:
   the seven cap colours drop into it instead, and a ring of words turns round the saucer. A colour gives its one hint when tapped. */
(function () {
  "use strict";
  var C = window.BCCCafe, N = window.BCCSoon;
  if (!C || !N) return;
  var esc = C.esc, NUM = ["one", "two", "three", "four", "five", "six", "seven"], REST = "Seven things in the cup. None of them coffee.";
  // The cup is one rendered picture with the seven in it (cup-j-seven.webp; cup-j-empty.webp is the same cup without them, both from
  // assets/source/blender/cup-seven-top.py). Each colour is that picture cut to its own ball, so it can drop in and be tapped.
  // Where each ball is, in percent of the picture: one in the middle, six round it; a ball is 6.04% of the picture in radius.
  var MID = 48.2, SPOT = [[MID, MID]].concat([0, 1, 2, 3, 4, 5].map(function (k) { var a = (k * 60 - 90) * Math.PI / 180; return [MID + Math.cos(a) * 11.58, MID + Math.sin(a) * 11.58]; }));
  // One ball alone, for the seal beside the questions: seven in a row in seven-balls.webp (assets/source/blender/seven-balls-top.py).
  function one(i) { return "background-position:" + (i * 100 / 6).toFixed(2) + "% 0"; }
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  // No date anywhere on this page (owner, 21 Dec 2026): only "Coming soon". So the one reminder is a WhatsApp message without a date,
  // and the calendar entry H and I offer is left out.
  function tell() {
    var c = window.BCCSupportContent && window.BCCSupportContent.BUSINESS.channels.whatsapp; if (!c || !c.live) return "";
    return '<div class="ks-ways"><a class="kc-btn ks-wa" href="' + esc(c.href + "?text=" + encodeURIComponent("Hi Body Cafe Co, please tell me when you open.")) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 18.9z"/><path d="M9 9.5c.3 2.6 2.6 4.9 5.2 5.2"/></svg>Tell me on WhatsApp</a></div>';
  }
  // All seven colours in film order. One with no published product yet (Magnesium Bisglycinate) still has its ball; its hint waits for its label.
  function all(ctx) {
    var have = C.seven(ctx);
    return C.caps.map(function (s) { return have.filter(function (x) { return x.id === s.id; })[0] || Object.assign({ claim: "" }, s); });
  }
  function home(ctx) {
    var seven = all(ctx), ring = new Array(10).join("Coming soon \u00b7 ");
    var balls = seven.map(function (x, i) {
      var s = SPOT[i]; // the first colour goes in the middle last, on top
      return '<button type="button" data-kj-ball="' + i + '" aria-pressed="false" aria-label="Colour ' + NUM[i] + ' of seven" style="--cx:' + s[0].toFixed(2) + "%;--cy:" + s[1].toFixed(2) + "%;--n:" + i + ";" + C.vars(x) + '"></button>';
    }).join("");
    return '<div data-kc-home="j"><section class="kj">' +
      '<img class="kj-logo" src="/web/media/brand-original.svg" alt="Body Cafe Co" width="456" height="443">' +
      '<div class="kj-words"><p class="kj-soon"><i aria-hidden="true"></i>Coming soon</p>' +
      '<h1>A café with <span>no coffee<i aria-hidden="true">.</i></span></h1>' +
      '<p class="kj-date">Be the first to know when we open.</p>' + tell() + "</div>" +
      '<div class="kj-table"><div class="kj-cupbox"><svg class="kj-ring" viewBox="0 0 1000 1000" aria-hidden="true"><defs><path id="kj-circle" d="M500 500m-452 0a452 452 0 1 1 904 0a452 452 0 1 1 -904 0"/></defs><circle cx="500" cy="500" r="437"/><circle cx="500" cy="500" r="480"/><text><textPath href="#kj-circle" textLength="2826" lengthAdjust="spacing">' + esc(ring) + "</textPath></text></svg>" +
      '<img class="kj-cup" src="' + C.M + 'cup-j-empty.webp" alt="A cup seen from above. It holds seven coloured balls and no coffee." width="1400" height="1400" fetchpriority="high"><img class="kj-full" src="' + C.M + 'cup-j-seven.webp" alt="" width="1400" height="1400">' +
      '<div class="kj-balls" role="group" aria-label="Seven colours, one hint each">' + balls + "</div></div>" +
      '<p class="kj-hint" aria-live="polite">' + REST + "</p></div>" +
      '<a class="kj-down" href="#ask">' + esc(N.ASK[0][0]) + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a></section>' +
      // The questions H and I ask, with the same approved answers (ASK in cafe-soon.js). No link leads away: this is the only page.
      '<section class="kj-ask" id="ask"><header data-rise><h2>Go on, ask us<i aria-hidden="true">.</i></h2><p>Six questions about a café with no coffee.</p><div class="kj-seal" aria-hidden="true"><svg viewBox="0 0 1000 1000"><circle cx="500" cy="500" r="405"/><circle cx="500" cy="500" r="492"/><text><textPath href="#kj-circle" textLength="2826" lengthAdjust="spacing">' + esc(new Array(6).join("Coming soon \u00b7 ")) + '</textPath></text></svg><i style="' + one(0) + '"></i><b></b></div></header><div data-rise>' +
      N.ASK.map(function (q, i) {
        return '<details name="kj-ask" style="' + C.vars(seven[i] || seven[0]) + '"><summary><em>' + two(i + 1) + "</em><span>" + esc(q[0]) + '</span><b aria-hidden="true"></b></summary><div class="kj-answer">' + (q[2] ? '<img src="/web/media/founder/nayan-solanki.webp" alt="" width="800" height="800" loading="lazy">' : "") + "<p>" + esc(q[1]) + "</p></div></details>";
      }).join("") + '</div><p class="kj-mail">More questions? <a href="mailto:care@bodycafeco.com">care@bodycafeco.com</a></p></section></div>';
  }
  C.mounts.j = function (root, signal) {
    var page = root.querySelector(".kj"), hint = root.querySelector(".kj-hint"), balls = [].slice.call(root.querySelectorAll("[data-kj-ball]")), on = -1, timer = 0;
    var seven = all({ product: function (id) { return window.BCCApp.catalog().filter(function (p) { return p.id === id; })[0]; } });
    // One screen exactly, whatever sits above the page (the preview's Design bar).
    function fit() { page.style.setProperty("--kj-top", Math.max(0, Math.round(page.getBoundingClientRect().top + scrollY)) + "px"); }
    fit(); addEventListener("resize", fit, { signal: signal });
    if (!C.still()) [].forEach.call(root.querySelectorAll(".kj-logo, .kj-soon, .kj h1, .kj-date, .kj .ks-ways, .kj-cupbox, .kj-hint, .kj-down"), function (el, i) {
      el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: 900, delay: 80 + i * 90, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
    });
    if (!C.still()) balls.forEach(function (b, i) {
      b.animate([{ opacity: 0, scale: "1.9" }, { opacity: 1, scale: ".96", offset: .7 }, { opacity: 1, scale: "1" }], { duration: 640, delay: 900 + i * 170, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" });
    });
    function say(i) {
      clearTimeout(timer); on = i;
      balls.forEach(function (b, k) { b.setAttribute("aria-pressed", String(k === i)); });
      page.classList.toggle("has-hint", i >= 0); hint.style.color = i >= 0 ? seven[i].text : "";
      hint.textContent = i < 0 ? REST : seven[i].claim ? seven[i].claim + "." : "Coming soon.";
      if (!C.still()) hint.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.22,.7,.2,1)" });
      if (i >= 0) timer = setTimeout(function () { say(-1); }, 5000);
    }
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-kj-ball]"); if (b) say(+b.dataset.kjBall === on ? -1 : +b.dataset.kjBall); else if (on >= 0 && !e.target.closest(".kj-ask")) say(-1); }, { signal: signal });
    // Once the seven are in, the whole picture takes over, with the shadows the balls cast on each other.
    var box = root.querySelector(".kj-cupbox"), full = setTimeout(function () { box.classList.add("is-full"); }, C.still() ? 0 : 900 + 7 * 170 + 500);
    // The seal beside the questions shows the colour of the one that is open.
    var seal = root.querySelector(".kj-seal"), ask = root.querySelector(".kj-ask"), rows = [].slice.call(root.querySelectorAll(".kj-ask details"));
    root.addEventListener("toggle", function (e) {
      if (!e.target.matches || !e.target.matches(".kj-ask details")) return;
      var i = rows.findIndex(function (d) { return d.open; }), ball = seal.querySelector("i"), k = i < 0 ? 0 : Math.min(i, seven.length - 1);
      seal.querySelector("b").textContent = i < 0 ? "" : two(i + 1) + " / " + two(rows.length);
      ask.style.setProperty("--kj-c", seven[k] ? seven[k].hex : "");
      ball.setAttribute("style", one(k));
      if (!C.still() && e.target.open) ball.animate([{ opacity: 0, scale: "1.5" }, { opacity: 1, scale: "1" }], { duration: 520, easing: "cubic-bezier(.3,.7,.3,1)" });
    }, { capture: true, signal: signal });
    signal.addEventListener("abort", function () { clearTimeout(timer); clearTimeout(full); });
  };
  window.BCCSite.themes.j = { home: home, chrome: function (ctx, content) { return '<div class="kc ks ks-j"><main id="main" tabindex="-1">' + content + "</main></div>"; } };
})();

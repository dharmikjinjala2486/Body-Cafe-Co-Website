/* Variant J · Coming Soon (before launch). One page, one screen: no header, no footer, no other address. The cup has no coffee:
   the seven cap colours drop into it instead, and a ring of words turns round the saucer. A colour gives its one hint when tapped. */
(function () {
  "use strict";
  var C = window.BCCCafe, N = window.BCCSoon;
  if (!C || !N) return;
  var esc = C.esc, NUM = ["one", "two", "three", "four", "five", "six", "seven"], REST = "Seven things in the cup. None of them coffee.";
  // Where the seven sit in the cup, seen from above: one in the middle, six round it. Percent of the cup picture.
  var SPOT = [[0, 0]].concat([0, 1, 2, 3, 4, 5].map(function (k) { var a = (k * 60 - 90) * Math.PI / 180; return [Math.cos(a) * 11.6, Math.sin(a) * 11.6]; }));
  // No date anywhere on this page (owner, 21 Dec 2026): only "Coming soon". So the one reminder is a WhatsApp message without a date,
  // and the calendar entry H and I offer is left out.
  function tell() {
    var c = window.BCCSupportContent && window.BCCSupportContent.BUSINESS.channels.whatsapp; if (!c || !c.live) return "";
    return '<div class="ks-ways"><a class="kc-btn ks-wa" href="' + esc(c.href + "?text=" + encodeURIComponent("Hi Body Cafe Co, please tell me when you open.")) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 18.9z"/><path d="M9 9.5c.3 2.6 2.6 4.9 5.2 5.2"/></svg>Tell me on WhatsApp</a></div><p class="ks-how">WhatsApp opens with the message written. You press send.</p>';
  }
  function home(ctx) {
    var seven = C.seven(ctx), ring = new Array(8).join("Coming soon \u00b7 ");
    var balls = seven.map(function (x, i) {
      var s = SPOT[i]; // the first colour goes in the middle last, on top
      return '<button type="button" data-kj-ball="' + i + '" aria-pressed="false" aria-label="Colour ' + NUM[i] + ' of seven" style="--x:' + s[0].toFixed(2) + "%;--y:" + s[1].toFixed(2) + "%;--n:" + i + ";" + C.vars(x) + ";background-image:url(" + C.M + "cap-" + x.id + '.webp)"></button>';
    }).join("");
    return '<div data-kc-home="j"><section class="kj">' +
      '<img class="kj-logo" src="/web/media/brand-original.svg" alt="Body Cafe Co" width="456" height="443">' +
      '<div class="kj-words"><p class="kj-soon"><i aria-hidden="true"></i>Coming soon</p>' +
      '<h1>A café with <span>no coffee<i aria-hidden="true">.</i></span></h1>' +
      '<p class="kj-date">Be the first to know when we open.</p>' + tell() + "</div>" +
      '<div class="kj-table"><div class="kj-cupbox"><svg class="kj-ring" viewBox="0 0 1000 1000" aria-hidden="true"><defs><path id="kj-circle" d="M500 500m-452 0a452 452 0 1 1 904 0a452 452 0 1 1 -904 0"/></defs><text><textPath href="#kj-circle" textLength="2826" lengthAdjust="spacing">' + esc(ring) + "</textPath></text></svg>" +
      '<img class="kj-cup" src="' + C.M + 'cup-top.webp" alt="A cup seen from above. It holds seven coloured balls and no coffee." width="1500" height="1500" fetchpriority="high">' +
      '<div class="kj-balls" role="group" aria-label="Seven colours, one hint each">' + balls + "</div></div>" +
      '<p class="kj-hint" aria-live="polite">' + REST + "</p></div>" +
      '<a class="kj-down" href="#ask">' + esc(N.ASK[0][0]) + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a></section>' +
      // The questions H and I ask, with the same approved answers (ASK in cafe-soon.js). No link leads away: this is the only page.
      '<section class="kj-ask" id="ask"><header data-rise><h2>Go on, ask us<i aria-hidden="true">.</i></h2><p>Six questions about a café with no coffee.</p></header><div data-rise>' +
      N.ASK.map(function (q, i) {
        return '<details name="kj-ask" style="' + C.vars(seven[i] || seven[0]) + '"><summary><i></i><span>' + esc(q[0]) + '</span><b aria-hidden="true"></b></summary><div class="kj-answer">' + (q[2] ? '<img src="/web/media/founder/nayan-solanki.webp" alt="" width="800" height="800" loading="lazy">' : "") + "<p>" + esc(q[1]) + "</p></div></details>";
      }).join("") + '</div><p class="kj-mail">More questions? <a href="mailto:care@bodycafeco.com">care@bodycafeco.com</a></p></section></div>';
  }
  C.mounts.j = function (root, signal) {
    var page = root.querySelector(".kj"), hint = root.querySelector(".kj-hint"), balls = [].slice.call(root.querySelectorAll("[data-kj-ball]")), on = -1, timer = 0;
    var seven = C.seven({ product: function (id) { return window.BCCApp.catalog().filter(function (p) { return p.id === id; })[0]; } });
    // One screen exactly, whatever sits above the page (the preview's Design bar).
    function fit() { page.style.setProperty("--kj-top", Math.max(0, Math.round(page.getBoundingClientRect().top + scrollY)) + "px"); }
    fit(); addEventListener("resize", fit, { signal: signal });
    if (!C.still()) balls.forEach(function (b, i) {
      b.animate([{ opacity: 0, transform: "translate(-50%, -50%) scale(2.1)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(.94)", offset: .7 }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)" }], { duration: 620, delay: 500 + (i ? i - 1 : 6) * 170, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" });
    });
    function say(i) {
      clearTimeout(timer); on = i;
      balls.forEach(function (b, k) { b.setAttribute("aria-pressed", String(k === i)); });
      page.classList.toggle("has-hint", i >= 0); hint.style.color = i >= 0 ? seven[i].text : "";
      hint.textContent = i >= 0 ? seven[i].claim + "." : REST;
      if (!C.still()) hint.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.22,.7,.2,1)" });
      if (i >= 0) timer = setTimeout(function () { say(-1); }, 5000);
    }
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-kj-ball]"); if (b) say(+b.dataset.kjBall === on ? -1 : +b.dataset.kjBall); else if (on >= 0 && !e.target.closest(".kj-ask")) say(-1); }, { signal: signal });
    signal.addEventListener("abort", function () { clearTimeout(timer); });
  };
  window.BCCSite.themes.j = { home: home, chrome: function (ctx, content) { return '<div class="kc ks ks-j"><main id="main" tabindex="-1">' + content + "</main></div>"; } };
})();

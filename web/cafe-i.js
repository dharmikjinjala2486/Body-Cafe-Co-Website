/* Variant I · The Countdown (before launch). Nothing is shown yet: an empty cup seen from above holds the days left, and the seven
   cap colours wait round its saucer. Each colour gives one hint, the label's own claim, and keeps its name until opening day. */
(function () {
  "use strict";
  var C = window.BCCCafe, N = window.BCCSoon;
  if (!C || !N) return;
  var esc = C.esc, W = C.WORDS, NUM = ["one", "two", "three", "four", "five", "six", "seven"];

  function count() {
    var d = N.days();
    return d ? "<b>" + d + "</b><span>" + (d === 1 ? "day to go" : "days to go") + "</span>" : '<b class="is-word">Today</b>';
  }
  // The weeks up to the opening day, Monday to Sunday, so the last dot starts a week of its own.
  function calendar(seven) {
    var d = N.days(), first = new Date(N.OPENS.at + 198e5), cells = [], total = Math.min(6, Math.max(2, Math.ceil(d / 7))) * 7;
    for (var i = total; i >= 0; i--) {
      var day = new Date(first.getTime() - i * 864e5), n = day.getUTCDate(), month = n === 1 || i === total ? day.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }) : "";
      var wk = i % 7 === 0 ? 6 - i / 7 : -1; cells.push('<li' + (wk >= 0 && i && seven[wk] ? ' style="' + C.vars(seven[wk]) + '"' : "") + ' class="' + (wk >= 0 && i ? "is-monday " : "") + (i === 0 ? "is-open" : i > d ? "is-gone" : i === d ? "is-today" : "") + '">' + (month && i ? "<small>" + month + "</small>" : "") + "<span>" + n + "</span></li>");
    }
    return '<div class="ki-cal" aria-hidden="true"><p>' + ["M", "T", "W", "T", "F", "S", "S"].map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</p><ol>" + cells.join("") + "</ol></div>";
  }
  function next() { for (var i = 0; i < 7; i++) if (!N.monday(i).open) return i; return -1; }
  function home(ctx) {
    var seven = C.seven(ctx), nx = next();
    var ring = seven.map(function (x, i) {
      return '<button type="button" style="--a:' + (i * 360 / seven.length - 90).toFixed(2) + "deg;" + C.vars(x) + '" data-ki-cap="' + i + '"' + (i === nx ? ' class="is-next"' : "") + ' aria-pressed="false" aria-label="Colour ' + NUM[i] + ' of seven"><img src="' + C.M + "cap-" + x.id + '.webp" alt="" width="360" height="360"></button>';
    }).join("");
    var asks = N.ASK.filter(function (q, i) { return i !== 5; }).map(function (q, i) {
      return '<details name="ki-ask" style="' + C.vars(seven[i] || seven[0]) + '"><summary><i></i><span>' + esc(q[0]) + '</span></summary><div class="ki-answer">' + (q[2] ? '<img src="/web/media/founder/nayan-solanki.webp" alt="" width="800" height="800" loading="lazy">' : "") + "<p>" + esc(q[1]) + (q[2] ? ' <a class="kc-link" href="/story">Our story</a>' : "") + "</p></div></details>";
    }).join("");
    return '<div data-kc-home="i"><section class="ki-hero"><h1>Not coffee. Not yet<i aria-hidden="true">.</i></h1><p class="ki-sub">A café with no coffee opens on ' + N.OPENS.long + ".</p>" +
      '<div class="ki-table"><img class="ki-cup" src="' + C.M + 'cup-top.webp" alt="An empty cup, seen from above" width="1500" height="1500" fetchpriority="high"><div class="ki-ring" role="group" aria-label="Seven colours, one hint each">' + ring + '</div><div class="ki-in" aria-live="polite">' + count() + '</div></div><p class="ki-tap">Seven colours. Tap one for a hint.</p></section>' +
      '<section class="ki-names" id="names"><header data-rise><h2>One name, every Monday<i aria-hidden="true">.</i></h2><p>' + (nx < 0 ? "All seven have their names." : "Seven colours. Seven Mondays. The next name comes on " + N.monday(nx).long + ".") + "</p></header><ol data-rise>" + names(seven, nx) + "</ol></section>" +
      '<section class="ki-ask" id="ask"><h2 data-rise>While you wait, ask<i aria-hidden="true">.</i></h2><div data-rise>' + asks + "</div></section>" +
      '<section class="ki-day" id="day"><div class="ki-day-text" data-rise><h2>Save the day<i aria-hidden="true">.</i></h2><p>' + N.OPENS.long + ". We will have seven things on the counter and not one coffee.</p>" + N.remind() + '</div><div data-rise>' + calendar(seven) + "</div></section>" +
      '<section class="ki-words"><p class="ki-vision" data-rise>' + esc(W.vision) + '</p><div class="ki-dots" aria-hidden="true">' + seven.map(function (x) { return '<i style="background:' + x.hex + '"></i>'; }).join("") + '</div><p class="ki-promise" data-rise>' + esc(W.promise) + '</p><a class="kc-btn" href="/story" data-rise>Read our story</a></section></div>';
  }
  // Covered, a colour gives its date and one hint. Opened, it stands there with its bottle and its name.
  function names(seven, nx) {
    return seven.map(function (x, i) {
      var m = N.monday(i);
      return '<li style="' + C.vars(x) + '" class="' + (m.open ? "is-named" : i === nx ? "is-next" : "") + '"><div class="ki-tile">' + (m.open ? window.BCCPart2E.bottle(x.p, { cls: "ki-bottle", alt: "" }) : '<img src="' + C.M + "cap-" + x.id + '.webp" alt="" width="360" height="360" loading="lazy">') + '</div><div><time>' + (m.open ? x.figure : m.short) + "</time><b>" + (m.open ? esc(x.name) : i === nx ? "Next" : "Not yet") + "</b><p>" + esc(x.claim) + "</p></div></li>";
    }).join("");
  }
  C.mounts.i = function (root, signal) {
    var table = root.querySelector(".ki-table"), cup = root.querySelector(".ki-in"), caps = [].slice.call(root.querySelectorAll("[data-ki-cap]")), on = -1, timer = 0;
    var seven = C.seven({ product: function (id) { return window.BCCApp.catalog().filter(function (p) { return p.id === id; })[0]; } });
    if (!C.still()) { table.classList.add("is-set"); table.offsetWidth; requestAnimationFrame(function () { setTimeout(function () { table.classList.remove("is-set"); }, 250); }); }
    function say(i) {
      clearTimeout(timer); on = i;
      caps.forEach(function (b, k) { b.setAttribute("aria-pressed", String(k === i)); });
      table.classList.toggle("has-hint", i >= 0); table.style.setProperty("--ct", i >= 0 ? seven[i].text : "");
      cup.innerHTML = i >= 0 ? N.monday(i).open ? "<p>" + esc(seven[i].name) + "</p><span>" + esc(seven[i].figure) + "</span>" : "<p>" + esc(seven[i].claim) + "</p><span>Name on " + N.monday(i).short + "</span>" : count();
      if (!C.still()) cup.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.22,.7,.2,1)" });
      if (i >= 0) timer = setTimeout(function () { say(-1); }, 6000);
    }
    root.addEventListener("click", function (e) { var b = e.target.closest("[data-ki-cap]"); if (b) say(+b.dataset.kiCap === on ? -1 : +b.dataset.kiCap); else if (on >= 0 && !e.target.closest(".ki-table")) say(-1); }, { signal: signal });
    var to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); // a shared link to one part of the page
    if (to) setTimeout(function () { to.scrollIntoView({ behavior: "instant", block: "start" }); }, 60);
    signal.addEventListener("abort", function () { clearTimeout(timer); });
  };
  window.BCCSite.themes.i = { home: home, chrome: N.chrome("i") };
})();

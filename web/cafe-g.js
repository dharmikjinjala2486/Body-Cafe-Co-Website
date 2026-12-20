/* Body Cafe Co, Variant G: The Brew (?design=g). The site is the film: seen from straight above, a question mark loses its
   dot and the dot drops into an empty cup. All seven products follow at once, to buy; then the film goes on and seven
   colours answer. Scroll moves it. Shared parts: web/cafe.js.
   How it runs: the hero is scene 0, an ordinary screen; scenes 1 to 7 share one sticky stage below the shop. layout(k) says
   where the cup and the seven caps stand in scene k, and paint() moves them between scenes with transforms and opacity only. With reduced motion, or in a very short window,
   nothing moves: each scene is an ordinary section painted once from the same layout(), with the same words. */
(function () {
  "use strict";
  var S = window.BCCSite, C = window.BCCCafe; if (!S || !C) return;
  var esc = C.esc, M = C.M, IRON = 0, THEANINE = 2, D3 = 3, OMEGA = 4, CREATINE = 5;
  var LAST = 7;
  // Where the bottle stands in its front-of-pack picture: picture width and height, then left, top, right, bottom in px.
  // The pictures leave different room around it; cropping to this makes every bottle the same width, as on a shelf.
  var CROP = { "iron-bisglycinate": [774, 1000, 237, 185, 768, 996], "myo-d-chiro-inositol": [716, 1000, 247, 117, 709, 996], "l-theanine": [774, 1000, 237, 190, 771, 997], "vitamin-d3-k2": [667, 1000, 6, 5, 661, 996], "omega-3-fish-oil": [715, 1000, 248, 115, 709, 996], "creatine-chews": [716, 1000, 247, 113, 709, 995], "psyllium-husk": [714, 1000, 248, 119, 708, 995] };
  function bottle(x, i) {
    var c = CROP[x.id], w = c[4] - c[2], h = c[5] - c[3], pc = function (n) { return (n * 100).toFixed(2) + "%"; };
    return '<i class="kg-bottle" data-bottle="' + i + '" style="aspect-ratio:' + w + "/" + h + '"><img src="/web/media/' + x.id + '.webp" alt="" width="' + c[0] + '" height="' + c[1] + '" decoding="async" style="width:' + pc(c[0] / w) + ";left:" + pc(-c[2] / w) + ";top:" + pc(-c[3] / h) + '"></i>';
  }

  /* ---------- The film ---------- */
  function scene(k, inner) { return '<section class="kg-scene kg-s' + k + '" data-k="' + k + '"><div class="kg-words">' + inner + "</div></section>"; }
  // The question mark's hook is drawn, so its dot can be the rust cap itself.
  var HOOK = '<span class="kg-q" aria-hidden="true"><svg viewBox="0 0 100 132"><path d="M13 44C13 22 29 9 50 9s36 13 36 33c0 17-10 25-21 33-10 7-14 13-14 26v4"/></svg><i data-slot></i></span>';
  function hero(list) {
    return '<div class="kg-hero"><div class="kg-cast" aria-hidden="true"><img class="kg-cup" src="' + M + 'cup-top.webp" alt="" width="1500" height="1500" fetchpriority="high" decoding="async"><i class="kg-cap"><img src="' + M + "cap-" + list[IRON].id + '.webp" alt="" width="360" height="360"></i></div>' +
      scene(0, '<h1 aria-label="A café with no coffee?"><span aria-hidden="true">A café<br>with no<br>coffee' + HOOK + '</span></h1><a class="kc-btn" href="#kg-shop">Shop the seven</a>') + "</div>";
  }
  function film(ctx, list) {
    var tag = function (i, b, s) { return '<p class="kg-tag" data-tag="' + i + '" style="' + C.vars(list[i]) + '"><b>' + b + "</b>" + (s ? "<span>" + s + "</span>" : "") + "</p>"; };
    return '<div class="kg-film"><div class="kg-stage"><canvas class="kg-crowd" aria-hidden="true"></canvas>' +
      '<div class="kg-cast" aria-hidden="true">' + cast(list) + "</div>" +
      scene(1, "<h2>Your body is <em>the&nbsp;café.</em></h2><p>No beans. No brew. So we asked what belongs in the cup.</p>") +
      scene(2, '<h2>Why this <em style="--e:#23556E">form?</em></h2><p>One ingredient can come in many forms. We name the one we chose.</p>' + tag(IRON, "Iron", "as bisglycinate") + tag(D3, "Vitamin K2", "as MK-7") + tag(OMEGA, "Omega-3", "as triglycerides")) +
      scene(3, '<h2>Why this <em style="--e:#626943">dose?</em></h2><p>Each amount is set for its own ingredient. These three are drawn to scale, per serving.</p>' + tag(IRON, "29 mg", "iron") + tag(THEANINE, "200 mg", "L-theanine") + tag(CREATINE, "3,000 mg", "creatine")) +
      scene(4, "<h2>Why <em>nothing extra?</em></h2><p>If it doesn’t earn its place, it isn’t in the cup. What is in there is printed on the label.</p>") +
      scene(5, "<h2>Seven answers. One colour each.</h2>" + list.map(function (x, i) { return tag(i, esc(x.short)); }).join("")) +
      scene(6, "<h2>An India where nobody has to figure out nutrition <em>alone.</em></h2>") +
      scene(7, "<h2>" + C.WORDS.promise + '</h2><p>But let’s start with the bottle.</p><a class="kc-btn" href="#kg-shop">Choose yours</a>') +
      '<a class="kc-link kg-skip" href="#kg-helpful">Skip the film</a><div class="kg-line" aria-hidden="true"><i></i></div></div></div>';
  }
  function cast(list) {
    return '<img class="kg-cup" src="' + M + 'cup-top.webp" alt="" width="1500" height="1500" decoding="async">' +
      [0, 1, 2, 3, 4, 5].map(function () { return '<i class="kg-extra"></i>'; }).join("") +
      list.map(function (x) { return '<i class="kg-cap"><img src="' + M + "cap-" + x.id + '.webp" alt="" width="360" height="360" decoding="async"></i>'; }).join("");
  }

  /* ---------- After the film ---------- */
  function shop(ctx, list) {
    return '<section class="kg-shop" id="kg-shop" aria-labelledby="kg-shop-h"><header><h2 id="kg-shop-h">What do you need today?</h2><p>Take the one you came for. <a class="kc-link" href="/shop">See the whole shop</a></p></header>' +
      '<ul class="kg-shelf">' + list.map(function (x, i) {
        return '<li class="kg-item" style="' + C.vars(x) + '"><a class="kg-pic" href="' + x.href + '" tabindex="-1" aria-hidden="true">' + bottle(x, i) + "</a>" +
          '<h3><a href="' + x.href + '">' + esc(x.name).replace("D-Chiro", '<span style="white-space:nowrap">D-Chiro</span>') + '</a></h3><p class="kg-claim">' + esc(x.claim) + '</p><p class="kg-price"><strong>' + ctx.money(x.price) + "</strong>" + (x.servings ? "<span>" + C.perServing(x.perServing) + " a serving</span>" : "") + "</p>" +
          '<button class="kc-btn" data-add="' + x.id + '"' + (x.ok ? "" : " disabled") + ' aria-label="Add ' + esc(x.name) + ' to bag">' + (x.ok ? "Add to bag" : "Out of stock") + "</button></li>";
      }).join("") + '</ul><p class="kg-terms">Free shipping on prepaid orders of ₹1,000 and above. Ships in 3–4 days. <a class="kc-link" href="/policies/shipping">Delivery details</a></p></section>';
  }
  function helpful() {
    var w = C.WORDS, spans = function (s) { return s.split(" ").map(function (x) { return "<span>" + x + "</span>"; }).join(" "); };
    return '<section class="kg-helpful" id="kg-helpful" aria-labelledby="kg-helpful-h"><h2 id="kg-helpful-h">What helpful means</h2><p class="kg-purpose" data-read>' + spans(w.purpose.join(" ")) + "</p>" +
      '<div class="kg-mission"><p data-rise>' + w.mission + '</p><ul data-rise><li><a class="kc-link" href="/learn">Read the plain guides</a></li><li><a class="kc-link" href="/reports">Look up your batch</a></li><li><a class="kc-link" href="/contact">Ask a person</a></li></ul></div></section>';
  }
  function end(list) {
    return '<section class="kg-end" aria-labelledby="kg-end-h"><h2 id="kg-end-h">A café with no&nbsp;coffee<i aria-hidden="true"><img src="' + M + "cap-" + list[IRON].id + '.webp" alt="" width="360" height="360" loading="lazy" decoding="async"></i></h2><a class="kc-btn" href="/shop">Shop the seven</a></section>';
  }
  function home(ctx) {
    var list = C.seven(ctx); if (list.length < 7) return list.length ? '<div class="kg" data-kc-home="g">' + shop(ctx, list) + helpful() + "</div>" : undefined;
    return '<div class="kg" data-kc-home="g">' + hero(list) + shop(ctx, list) + film(ctx, list) + helpful() + end(list) + "</div>";
  }

  /* ---------- Where everything stands ----------
     Every actor is [x, y, size, opacity]; x and y are its centre. Caps are listed in film order. */
  function layout(k, W, H, box) {
    var wide = W >= 820 && W > H * 1.02, side = Math.min(72, Math.max(20, W * .044));
    // On a tall screen the film starts under the words, however many lines they take.
    var b = wide || !box.bottom ? 0 : box.bottom(), room = H - b;
    var caps = [], cup = [W * .72, H * .5, 10, 0], tags = {}, extras = [];
    var hide = function (i, x, y) { caps[i] = [x, y, 40, 0]; };
    for (var i = 0; i < 7; i++) hide(i, W * (.5 + .7 * Math.cos(i * .9 + 1)), H * (.5 + .8 * Math.sin(i * .9 + 1)));
    var cupAt = wide ? [W * .735, H * .52, Math.min(W * .62, H * 1.28), 1] : [W * .5, b + room * .5, Math.min(W * 1.3, room * 1.34), 1];
    for (i = 0; i < 6; i++) extras[i] = [W * (.5 + 1.1 * Math.cos(i * 1.05 + .4)), H * (.5 + 1.2 * Math.sin(i * 1.05 + .4)), 60, 0];

    if (k === 0) {
      var s = box.slot(); caps[0] = [s[0], s[1], s[2], 1];
      // The whole saucer is in view, so nothing is cut where the hero ends.
      var low = box.bottom(), free = H - low;
      cup = wide ? [W * .755, H * .5, Math.min(W * .62, H * 1.2), 1] : [W * .5, low + free * .52, Math.min(W * 1.22, free * 1.28), 1];
    } else if (k === 1) {
      cup = cupAt; caps[0] = [cup[0], cup[1], cup[2] * .17, 1];
    } else if (k === 2) {
      cup = [cupAt[0], cupAt[1], cupAt[2] * 3.4, 0];
      var d = wide ? Math.min(H * .235, W * .15) : Math.min((room - 44) / 3.75, W * .34), x0 = wide ? W * .6 : side + d * .5 + 4, top = wide ? H * .5 - d * 1.2 : b + (room - 34) * .5 - d * 1.2, step = d * 1.2;
      [IRON, D3, OMEGA].forEach(function (c, n) { caps[c] = [x0 + (wide ? n * d * .34 : n * d * .22), top + n * step, d, 1]; tags[c] = [caps[c][0] + d / 2 + (wide ? 30 : 18), caps[c][1], "beside"]; });
    } else if (k === 3) {
      // Areas are to scale: 29 mg, 200 mg and 3,000 mg.
      var D = wide ? Math.min(W * .3, H * .56) : Math.min(W * .56, room - 170), base = wide ? H * .74 : Math.min(H - 122, b + room * .5 + D * .5);
      var xs = wide ? [W * .5, W * .6, W * .6 + D * .13 + 40 + D / 2] : [W * .115, W * .335, W * .69];
      [[IRON, 29], [THEANINE, 200], [CREATINE, 3000]].forEach(function (c, n) { var q = D * Math.sqrt(c[1] / 3000); caps[c[0]] = [xs[n], base - q / 2, q, 1]; tags[c[0]] = [xs[n], base + (wide ? 22 : 16), "under"]; });
    } else if (k === 4) {
      var e = wide ? Math.min(H * .36, W * .2) : Math.min(W * .46, room * .5), cx = wide ? W * .74 : W * .5, cy = wide ? H * .5 : b + room * .5;
      caps[0] = [cx, cy, e, 1];
      for (i = 0; i < 6; i++) { var a = i * Math.PI / 3 + .3, far = wide ? W * .62 : H * .7; extras[i] = wide ? [cx + far * Math.cos(a), cy + far * Math.sin(a), 0, 1] : [cx + (Math.cos(a) < 0 ? -1 : 1) * W * 1.1, cy + e * 1.02 * Math.sin(a), 0, 1]; // sideways on a phone, clear of the words
        extras[i].near = [cx + e * 1.02 * Math.cos(a), cy + e * 1.02 * Math.sin(a), e * (.5 + .12 * (i % 3)), 1]; }
    } else if (k === 5) {
      var rows = wide ? [7] : [4, 3], g = wide ? Math.min((W - 2 * side) / 7, 210) : Math.min((W - 24) / 4, 150), q5 = g * (wide ? .78 : .8), yy = wide ? H * .6 : b + room * .5 - (g * .75), n5 = 0;
      rows.forEach(function (count, row) { for (var c = 0; c < count; c++, n5++) { caps[n5] = [W / 2 + (c - (count - 1) / 2) * g, yy + row * g * 1.5, q5, 1]; tags[n5] = [caps[n5][0], caps[n5][1] + q5 / 2 + 16, "under"]; } });
    } else if (k === 6) {
      var w = box.words(), ring = wide ? [[0, -1], [-.86, -.62], [.9, -.56], [-1, .3], [1, .42], [-.5, 1], [.54, 1.02]] : [[0, -1.12], [-.78, -.94], [.8, -.9], [-.84, .9], [.84, 1.06], [-.3, 1.22], [.36, .94]], rx = Math.min(W / 2 - (wide ? 90 : 34), w[0] / 2 + (wide ? 90 : 6)), ry = Math.min(H / 2 - 50, w[1] / 2 + (wide ? 90 : 84)), z = wide ? 62 : 42;
      ring.forEach(function (p, n) { caps[n] = [W / 2 + p[0] * rx, H / 2 + p[1] * ry, z * (n ? 1 : 1.5), 1]; });
    } else if (k === 7) {
      cup = cupAt; var u = cup[2] * .122;
      [0, 1, 2, 3, 4, 5, 6].forEach(function (n) { var t = (n - 1) * Math.PI / 3 + .26; caps[n] = n ? [cup[0] + u * 1.04 * Math.cos(t), cup[1] + u * 1.04 * Math.sin(t), u, 1] : [cup[0], cup[1], u, 1]; });
    }
    return { caps: caps, cup: cup, tags: tags, extras: extras };
  }

  var clamp = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var put = function (el, x, y, size, o, base) { el.style.transform = "translate3d(" + (x - base / 2).toFixed(1) + "px," + (y - base / 2).toFixed(1) + "px,0) scale(" + (size / base).toFixed(4) + ")"; el.style.opacity = o.toFixed(3); el.style.visibility = o < .004 ? "hidden" : "visible"; };
  // Measures a scene's own words and bottles, relative to its stage, ignoring any transform.
  function boxOf(sc, stage) {
    var at = function (el) { var r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return [r.left - s.left, r.top - s.top, r.width, r.height]; };
    return {
      slot: function () { var r = at(sc.querySelector("[data-slot]")); return [r[0] + r[2] / 2, r[1] + r[3] / 2, r[2]]; },
      bottom: function () { var m = 0; sc.querySelectorAll("h1, h2, p:not(.kg-tag), .kc-btn").forEach(function (el) { var r = at(el); m = Math.max(m, r[1] + r[3]); }); return m; },
      words: function () { var r = at(sc.querySelector("h2")); return [r[2], r[3]]; },
    };
  }
  function setTags(sc, tags) { sc.querySelectorAll("[data-tag]").forEach(function (t) { var p = tags[t.dataset.tag]; if (!p) return; t.style.left = p[0] + "px"; t.style.top = p[1] + "px"; t.classList.toggle("is-under", p[2] === "under"); }); }

  /* The crowd of the vision: plain dots in the seven colours, gathering around the words and never over them. */
  function crowdFor(list, W, H, words) {
    var out = [], seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var want = Math.round(Math.min(90, W * H / 11000)), hw = words[0] / 2 + 26, hh = words[1] / 2 + 34;
    for (var n = 0; n < 2600 && out.length < want; n++) {
      var r = 5 + rnd() * rnd() * (W > 820 ? 24 : 15), x = rnd() * W, y = rnd() * H;
      if (Math.abs(x - W / 2) < hw + r && Math.abs(y - H / 2) < hh + r) continue;
      if (x < 260 && y > H - 80) continue; // the skip link's corner
      if (out.some(function (o) { return Math.hypot(o.x - x, o.y - y) < o.r + r + 9; })) continue;
      var a = Math.atan2(y - H / 2, x - W / 2);
      out.push({ x: x, y: y, r: r, c: list[Math.floor(rnd() * 7)].hex, fx: x + Math.cos(a) * W * .5, fy: y + Math.sin(a) * H * .7, d: rnd() * .45 });
    }
    return out;
  }
  function drawCrowd(cv, W, H, dots, P) {
    var g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var inn = (P - 5.55) / .6, out = clamp((P - 6.36) / .4);
    dots.forEach(function (o) {
      var t = ease(clamp((inn - o.d) / .55)) * (1 - ease(out)); if (t < .01) return;
      g.globalAlpha = Math.min(1, t * 1.6) * .92; g.fillStyle = o.c; g.beginPath(); g.arc(mix(o.fx, o.x, t), mix(o.fy, o.y, t), o.r, 0, 6.2832); g.fill();
    });
  }

  /* Follows a target like a heavy ball on a soft spring: it speeds up and slows down gently, never overshoots, and moves
     the same at 60 and 120 frames a second. */
  function spring(n) { return { at: n, v: 0, to: n, jump: function () { this.at = this.to; this.v = 0; }, step: function (dt) {
    var w = 8.5, x = this.at - this.to, c = this.v + w * x, e = Math.exp(-w * dt);
    this.at = this.to + (x + c * dt) * e; this.v = (this.v - w * c * dt) * e;
    if (Math.abs(this.at - this.to) < .0004 && Math.abs(this.v) < .002) this.jump();
    return this.at !== this.to;
  } }; }

  C.mounts.g = function (root, signal) {
    var on = function (t, e, f, o) { t.addEventListener(e, f, Object.assign({ signal: signal }, o)); };
    reading(root, on);
    on(root, "click", function (e) {
      var a = e.target.closest('a[href^="#"]'), to = a && root.querySelector(a.getAttribute("href")); if (!to) return;
      e.preventDefault(); to.scrollIntoView({ behavior: a.closest(".kg-hero") && !still() ? "smooth" : "auto" }); to.querySelector("a[href]:not([tabindex])").focus({ preventScroll: true });
    });

    var filmEl = root.querySelector(".kg-film"), heroEl = root.querySelector(".kg-hero"); if (!filmEl) return;
    var stage = filmEl.querySelector(".kg-stage"), scenes = [].slice.call(root.querySelectorAll(".kg-scene")), master = stage.querySelector(".kg-cast"), cv = stage.querySelector(".kg-crowd"), line = stage.querySelector(".kg-line i");
    var list = [].map.call(root.querySelectorAll(".kg-item"), function (li) { return { hex: li.style.getPropertyValue("--c") }; });
    var live = null, L = [], T = [], crowd = [], W = 0, H = 0, raf = 0, last = 0, run = spring(1), drop = spring(0), geo = {};
    var actors = function (box) { return { cup: box.querySelector(".kg-cup"), caps: [].slice.call(box.querySelectorAll(".kg-cap")), extras: [].slice.call(box.querySelectorAll(".kg-extra")) }; };
    var A = actors(master), B = actors(heroEl), CUP = 1000, CAP = 360, shown = {};
    function place(a, s) { put(a.cup, s.cup[0], s.cup[1], s.cup[2], s.cup[3], CUP); a.caps.forEach(function (el, i) { put(el, s.caps[i][0], s.caps[i][1], s.caps[i][2], s.caps[i][3], CAP); }); a.extras.forEach(function (el, i) { var e = s.extras[i]; put(el, e[0], e[1], e[2], e[3], 100); }); }

    // The hero: as the page starts to move, the question mark's dot lets go and falls into the cup.
    function paintHero() {
      var s = L[0], c = s.caps[0], u = s.cup, t = drop.at, x = ease(t), y = t * t * (1.9 - .9 * t);
      put(B.caps[0], mix(c[0], u[0], x), mix(c[1], u[1], y), mix(c[2], u[2] * .17, x), 1, CAP);
    }
    function paint() {
      var P = run.at, k = Math.max(1, Math.min(LAST - 1, Math.floor(P))), f = P - k, a = L[k], b = L[k + 1], raw = clamp((f - .14) / .72), t = ease(raw), s = { caps: [], extras: [] };
      s.cup = [0, 1, 2].map(function (n) { return mix(a.cup[n], b.cup[n], t); });
      s.cup[3] = k === 1 ? 1 - ease(clamp((raw - .12) / .55)) : k === 6 ? ease(clamp((raw - .25) / .6)) : 0;
      if (k === 6) s.cup[2] = b.cup[2] * mix(1.35, 1, t);
      for (var i = 0; i < 7; i++) {
        var p = a.caps[i], q = b.caps[i], tt = ease(clamp((raw - i * .025) / .85)); // each cap leaves a moment after the one before
        s.caps[i] = [mix(p[0], q[0], tt), mix(p[1], q[1], tt), mix(p[2], q[2], tt), mix(p[3], q[3], tt)];
      }
      // The extras are there as the question is asked, and have left by the time it is answered.
      var go = ease(clamp((P - 3.66) / .56)), here = ease(clamp((P - 3.42) / .24)) * (1 - clamp((P - 4.06) / .18));
      for (i = 0; i < 6; i++) { var e = L[4].extras[i], n = e.near; s.extras[i] = [mix(n[0], e[0], go), mix(n[1], e[1], go), n[2], here]; }
      place(A, s);
      scenes.forEach(function (sc, n) {
        if (!n) return;
        var d = Math.abs(P - n), o = ease(clamp((.5 - d) / .24)), off = o < .004;
        if (off && shown[n] === false) return;
        shown[n] = !off;
        sc.style.opacity = o.toFixed(3); sc.style.pointerEvents = o > .6 ? "auto" : "none";
        sc.firstChild.style.setProperty("--y", ((n - P) * 70).toFixed(1) + "px");
        // A label travels with its cap.
        T[n].forEach(function (g) { var rest = L[n].caps[g.i], now = s.caps[g.i], grow = (now[2] - rest[2]) / 2; g.el.style.setProperty("--tx", (now[0] - rest[0] + (g.under ? 0 : grow)).toFixed(1) + "px"); g.el.style.setProperty("--ty", (now[1] - rest[1] + (g.under ? grow : 0)).toFixed(1) + "px"); });
      });
      var crowdOn = P > 5.4 && P < 6.9;
      if (crowdOn) drawCrowd(cv, W, H, crowd, P);
      if (shown.crowd !== crowdOn) { shown.crowd = crowdOn; cv.style.visibility = crowdOn ? "visible" : "hidden"; }
      line.style.transform = "scaleX(" + ((P - 1) / (LAST - 1)).toFixed(4) + ")";
    }
    function read() { var y = scrollY; run.to = 1 + clamp((y - geo.film) / geo.span) * (LAST - 1); drop.to = clamp((y - geo.hero) / geo.fall); }
    function tick(now) {
      var dt = Math.min(.05, last ? (now - last) / 1000 : .016), r = run.at, d = drop.at; last = now;
      var more = run.step(dt), also = drop.step(dt);
      if (run.at !== r) paint(); if (drop.at !== d) paintHero();
      raf = more || also ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
    }
    function wake() { if (!live) return; read(); if (Math.abs(run.to - run.at) > 2.5) { run.jump(); paint(); } if (!raf && (run.to !== run.at || drop.to !== drop.at)) raf = requestAnimationFrame(tick); }
    function still() { return C.still() || document.documentElement.dataset.motion === "reduce" || innerHeight < 520; }
    function heroRest() { var s = layout(0, heroEl.clientWidth, heroEl.clientHeight, boxOf(scenes[0], heroEl)); place(B, { cup: s.cup, caps: s.caps, extras: [] }); return s; }
    function where() { var top = parseFloat(getComputedStyle(stage).top) || 0, at = function (el) { return el.getBoundingClientRect().top + scrollY; }; geo = { film: at(filmEl) - top, span: Math.max(1, filmEl.offsetHeight - stage.offsetHeight), hero: at(heroEl) - top, fall: heroEl.offsetHeight * .62 }; }
    function measure() {
      if (!filmEl.isConnected) return;
      var now = !still();
      if (now !== live) { live = now; shown = {}; filmEl.classList.toggle("is-live", live); filmEl.querySelectorAll(".kg-own").forEach(function (x) { x.remove(); }); scenes.forEach(function (s) { s.removeAttribute("style"); s.querySelector(".kg-words").removeAttribute("style"); }); }
      root.querySelectorAll(".kg-tag").forEach(function (g) { g.style.removeProperty("--tx"); g.style.removeProperty("--ty"); });
      L = [heroRest()];
      if (live) {
        W = stage.clientWidth; H = stage.clientHeight; scenes.forEach(function (s) { s.querySelector(".kg-words").style.setProperty("--y", "0px"); });
        scenes.forEach(function (sc, k) { if (!k) return; L[k] = layout(k, W, H, boxOf(sc, stage)); setTags(sc, L[k].tags); T[k] = [].map.call(sc.querySelectorAll("[data-tag]"), function (el) { return { el: el, i: +el.dataset.tag, under: el.classList.contains("is-under") }; }); });
        crowd = crowdFor(list, W, H, boxOf(scenes[6], stage).words()).filter(function (o) { return !L[6].caps.some(function (c) { return Math.hypot(c[0] - o.x, c[1] - o.y) < c[2] / 2 + o.r + 8; }); });
        shown = {}; where(); read(); run.jump(); drop.jump(); paint(); paintHero();
      } else {
        scenes.forEach(function (sc, k) {
          if (!k) return;
          var own = sc.querySelector(".kg-own");
          if (!own) { own = master.cloneNode(true); own.className = "kg-cast kg-own"; sc.append(own); }
          var s = layout(k, sc.clientWidth, sc.clientHeight, boxOf(sc, sc)); setTags(sc, s.tags);
          if (k === 4) s.extras.forEach(function (e) { e[3] = 0; });
          place(actors(own), s);
        });
      }
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!signal.aborted) measure(); });
    var ro = new ResizeObserver(function () { measure(); }); ro.observe(stage); ro.observe(heroEl);
    // Something above the film changed height: only its place on the page needs reading again.
    var shift = new ResizeObserver(function () { if (live) { where(); wake(); } }); shift.observe(root);
    signal.addEventListener("abort", function () { ro.disconnect(); shift.disconnect(); cancelAnimationFrame(raf); });
    on(window, "scroll", wake, { passive: true });
    on(matchMedia("(prefers-reduced-motion: reduce)"), "change", measure);
    // A link reached with the keyboard brings its own scene on.
    on(stage, "focusin", function (e) {
      var sc = live && e.target.matches(":focus-visible") && e.target.closest(".kg-scene"); if (!sc) return;
      scrollTo({ top: geo.film + geo.span * (sc.dataset.k - 1) / (LAST - 1), behavior: "instant" });
    });
  };

  // The purpose is read one word at a time as it passes up the screen.
  function reading(root, on) {
    var p = root.querySelector("[data-read]"); if (!p || C.still() || document.documentElement.dataset.motion === "reduce") return;
    var w = [].slice.call(p.children), last = -1;
    function go() { var r = p.getBoundingClientRect(), n = Math.round(clamp((innerHeight * .82 - r.top) / (r.height + innerHeight * .3)) * w.length); if (n === last) return; last = n; w.forEach(function (x, i) { x.classList.toggle("is-ahead", i >= n); }); }
    on(window, "scroll", go, { passive: true }); on(window, "resize", go); go();
  }

  S.themes.g = { home: home, chrome: C.chrome("g") };
})();

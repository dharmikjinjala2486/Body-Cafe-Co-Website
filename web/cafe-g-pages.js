/* Variant G, The Brew: the inner pages. Seen from straight above, like the film: every product is its round cap, the type is
   large and the page is mostly air. Shared parts and behaviour: web/cafe-pages.js. */
(function () {
  "use strict";
  var C = window.BCCCafe, K = C && C.kit; if (!K) return;
  var esc = C.esc, M = C.M, G = C.pages.g, vars = C.vars;
  var DOT = '<i class="kgp-stop" aria-hidden="true"></i>';
  var head = function (h1, p, extra) { return '<header class="kgp-head"><h1>' + h1 + "</h1>" + (p ? "<p>" + p + "</p>" : "") + (extra || "") + "</header>"; };
  var disc = function (x, cls, body) { return '<span class="kgp-disc ' + (cls || "") + '" style="' + vars(x) + '">' + (body || "") + "</span>"; };
  var row = function (seven) { return '<ul class="kgp-row">' + seven.map(function (x) { return '<li style="' + vars(x) + '"><a href="' + x.href + '">' + disc(x) + "<b>" + esc(x.short) + "</b></a></li>"; }).join("") + "</ul>"; };
  // Scattered dots, the crowd of the film's sixth scene. The same places every time, none under the words.
  function crowd(seven, n) { var h = "", r = 7; for (var i = 0; i < n; i++) { r = (r * 73 + 41) % 997; var a = r / 997; r = (r * 73 + 41) % 997; var b = r / 997; r = (r * 73 + 41) % 997; if (Math.pow((a - .5) / .47, 2) + Math.pow((b - .5) / .4, 2) < 1) continue; h += '<i style="--c:' + seven[i % seven.length].hex + ";left:" + (a * 100).toFixed(1) + "%;top:" + (2 + b * 90).toFixed(1) + "%;width:" + (10 + r % 34) + 'px"></i>'; } return '<div class="kgp-crowd" aria-hidden="true">' + h + "</div>"; }

  G.shop = function (ctx, seven) {
    return head("What do you need today?", "Seven answers. One colour each.") + '<ul class="kgp-shop">' + seven.map(function (x, i) {
      return '<li style="' + vars(x) + '" data-rise><a class="kgp-stand" href="' + x.href + '" tabindex="-1" aria-hidden="true">' + disc(x) + K.bottle(x, i < 4) + '</a><h2><a href="' + x.href + '">' + K.name(x) + "</a>" + C.mark(x.veg) + "</h2><p>" + esc(x.claim) + '</p><p class="kgp-fig"><b>' + x.figure + "</b> " + esc(x.unit) + '</p><div class="kgp-buy"><p><strong>' + ctx.money(x.price) + "</strong><span>" + C.perServing(x.perServing) + " a serving</span></p>" + K.add(x, "Add") + "</div></li>"; }).join("") +
      '<li class="kgp-more"><h2>Want to know why first?</h2><p>Every form and every dose has a reason.</p><a class="kc-btn is-quiet" href="/standards">Our standard</a><a class="kc-link" href="/learn">Read the guides</a></li></ul>' + K.terms;
  };

  G.product = function (ctx, seven, p) {
    var x = p && seven.filter(function (s) { return s.id === p.id; })[0]; if (!x) return "";
    var others = K.list(x.rest), mg = parseFloat(x.figure.replace(/,/g, "")) * (/IU/.test(x.figure) ? NaN : 1), size = mg ? Math.max(5, Math.sqrt(mg / 3000) * 100) : 0;
    return '<article class="kgp-pd" style="' + vars(x) + '"><div class="kgp-open">' + K.gallery(x, '<span class="kgp-big" aria-hidden="true"></span>' + K.bottle(x, true), "The bottle") +
      '<section class="kgp-side" aria-label="Buy ' + esc(x.name) + '"><h1><span>' + K.name(x) + "</span>" + C.mark(x.veg) + '</h1><p class="kgp-claim">' + esc(p.cf_claim || x.claim) + "</p>" + K.buy(ctx, x) + "</section></div>" +
      '<p class="kgp-line" data-rise>' + esc(p.cf_headline || "").replace(/\bomega-3\b/gi, '<span style="white-space:nowrap">$&</span>') + "</p>" +
      '<section class="kgp-why"><div class="kgp-art" data-roll>' + disc(x, "is-l") + '<span class="kgp-ring"></span></div><div data-rise><h2>Why this <em>form?</em></h2><p>' + esc(p.cf_form || "") + '</p><p class="kgp-soft">' + esc(p.cf_ingredient || "") + "</p></div></section>" +
      '<section class="kgp-why is-flip"><div class="kgp-art is-dose" data-roll>' + (size ? '<span class="kgp-scale"><small>3,000 mg</small></span><span class="kgp-disc is-dose" style="--s:' + size.toFixed(1) + '%"></span>' : disc(x, "is-l")) + '</div><div data-rise><h2>Why this <em>dose?</em></h2><p class="kgp-num">' + x.figure + "</p><p>" + esc(p.cf_amount || "") + "</p>" + (size ? '<p class="kgp-soft">The dot is drawn to scale against our largest serving, 3,000 mg.</p>' : "") + "</div></section>" +
      '<section class="kgp-why"><div class="kgp-art is-rest" data-roll>' + disc(x, "is-m") + others.map(function (o, i) { return '<i style="--a:' + Math.round(i * 360 / others.length) + 'deg"></i>'; }).join("") + '</div><div data-rise><h2>Why <em>nothing extra?</em></h2><p>' + esc(p.cf_decision || "") + '</p><h3>Other ingredients</h3><ul class="kgp-tags">' + others.map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("") + "</ul></div></section>" +
      '<section class="kgp-day"><h2>When?</h2><ol>' + K.slots(x).map(function (s) { return '<li class="is-' + s.id + (s.best ? " is-best" : "") + '"><i aria-hidden="true"></i><b>' + s.name + "</b><span>" + s.text + "</span></li>"; }).join("") + "</ol><p>" + esc(p.directions) + "</p>" + K.care(x) + "</section>" +
      '<section class="kgp-label"><h2>Everything on the label.</h2><div>' + K.facts(x) + "</div></section>" +
      '<section class="kgp-batch" id="batch"><h2>Type the number on your bottle.</h2>' + K.batch(ctx, x) + "</section>" +
      '<section class="kgp-others"><h2>Came for something else?</h2>' + row(seven.filter(function (s) { return s !== x; })) + "</section></article>";
  };

  G.standards = function (ctx, seven) {
    var R = K.RULES, by = function (id) { return seven.filter(function (x) { return x.id === id; })[0]; };
    var scale = seven.filter(function (x) { return /^[\d,]+ mg$/.test(x.figure); }).sort(function (a, b) { return parseFloat(a.figure.replace(/,/g, "")) - parseFloat(b.figure.replace(/,/g, "")); });
    var pair = seven.filter(function (x) { return scale.indexOf(x) < 0; });
    return head("One uncompromising standard" + DOT, "Four rules. Every bottle keeps all of them.", '<nav class="kgp-jump" aria-label="The four rules">' + Object.keys(R).map(function (k) { return '<a href="#' + k + '">' + R[k][0] + "</a>"; }).join("") + "</nav>") +
      '<section class="kgp-rule" id="form"><h2>' + R.form[0] + "</h2><p>" + R.form[1] + '</p><ul class="kgp-forms">' + seven.map(function (x) { return '<li data-roll style="' + vars(x) + '"><a href="' + x.href + '">' + disc(x) + "<b>" + esc(x.short) + "</b><span>" + K.FORMS[x.id] + "</span></a></li>"; }).join("") + "</ul></section>" +
      '<section class="kgp-rule is-tint" id="dose"><h2>' + R.dose[0] + "</h2><p>" + R.dose[1] + '</p><ul class="kgp-doses">' + scale.map(function (x) { return '<li data-roll style="' + vars(x) + ";--s:" + Math.sqrt(parseFloat(x.figure.replace(/,/g, "")) / 3000).toFixed(3) + '"><a href="' + x.href + '">' + disc(x) + "<b>" + x.figure + "</b><span>" + esc(x.unit) + "</span></a></li>"; }).join("") + '</ul><p class="kp-small">Drawn to scale, per serving. ' + pair.map(function (x) { return esc(x.name) + ": " + x.figure; }).join(". ") + ".</p></section>" +
      '<section class="kgp-rule is-split" id="tested"><div class="kgp-cup" data-roll><img src="' + M + 'cup-top.webp" alt="" width="1500" height="1500" loading="lazy">' + disc(by("iron-bisglycinate") || seven[0]) + "</div><div><h2>" + R.tested[0] + "</h2><p>" + R.tested[1] + '</p><ul class="kgp-status">' + K.STATUS.map(function (s) { return '<li class="' + (s[0] === "Coming" ? "is-soon" : "") + '"><b>' + s[0] + "</b>" + s[1] + "</li>"; }).join("") + '</ul><a class="kc-btn" href="/reports">Look up your batch</a></div></section>' +
      '<section class="kgp-rule" id="hidden"><h2>' + R.hidden[0] + "</h2><p>" + R.hidden[1] + "</p>" + row(seven) + '<p class="kp-small">FSSAI Lic. No. 10726994000121</p></section>';
  };

  G.learn = function (ctx, seven) {
    return head("Read the label. Know the form.", "Short, plain guides to the seven and to reading any supplement label.") +
      '<ul class="kgp-asks">' + seven.map(function (x) { return '<li style="' + vars(x) + '" data-roll class="' + (/omega|myo|psyllium/.test(x.id) ? "is-light" : "") + '"><a href="/learn/' + x.id + '"><span>' + esc(x.short) + "</span><b>" + K.QUESTION[x.id] + "</b></a></li>"; }).join("") + "</ul>" +
      '<section class="kgp-any"><h2>Reading any label</h2><ul>' + K.GUIDES.map(function (g) { return '<li data-rise><a href="' + g[0] + '"><b>' + g[1] + "</b><span>" + g[2] + "</span>" + K.ARROW + "</a></li>"; }).join("") + "</ul></section>";
  };

  G.story = function (ctx, seven) {
    var W = C.WORDS, B = K.FOUNDER;
    return '<section class="kgp-s1"><h1>You should always know what you’re being served' + DOT + "</h1><p>A good café shows you the menu. So do we.</p></section>" +
      '<section class="kgp-s2"><div data-rise><h2>The front of the label shouts.</h2><p class="kgp-whisper">The back whispers.</p></div><p data-rise>Most supplement labels lead with promises and leave the facts in small print: which form the ingredient is in, how much you actually get, and when to take it. We turned that around.</p></section>' +
      '<section class="kgp-gap" data-roll><i aria-hidden="true"></i><h2>' + W.purpose[0] + '</h2><i aria-hidden="true"></i><p>' + W.purpose[1] + "</p></section>" +
      '<section class="kgp-who"><figure data-roll>' + B.pic + '</figure><div data-rise><h2>' + B.head + "</h2><p>" + B.text + "</p><p><b>" + B.name + "</b><br>" + esc(B.role) + "</p></div></section>" +
      '<section class="kgp-see">' + crowd(seven, 150) + "<h2>" + W.vision + "</h2></section>" +
      '<section class="kgp-owe"><h2>' + W.promise + "</h2><p>" + W.mission + '</p><a class="kc-btn" href="/shop">Shop the seven</a></section>';
  };

  G.help = function (ctx, seven) {
    var H = K.support();
    return '<section class="kgp-desk">' + crowd(seven, 80) + head("How can we help?", "Answers to common questions, and a real person when you need one.", K.search("Delivery, returns, payments…")) + "</section>" +
      '<ul class="kgp-topics">' + H.cats.map(function (c, i) { var n = H.arts.filter(function (x) { return x.cat === c.id; }).length; return '<li style="' + vars(seven[i % seven.length]) + '"><a href="/help/' + esc(c.id) + '"><i class="kc-dot"></i><b>' + esc(c.title) + "</b><span>" + esc(c.blurb) + "</span><small>" + (n ? n + " answer" + (n > 1 ? "s" : "") : "") + "</small></a></li>"; }).join("") + '<li class="is-talk"><a href="/contact"><i class="kc-dot"></i><b>Talk to a person</b><span>Phone, WhatsApp, email or a form.</span></a></li></ul>' +
      '<section class="kgp-owe is-contact"><h2>Nobody has to figure it out alone.</h2><p>' + (H.mail ? '<a href="' + esc(H.mail[1]) + '">' + esc(H.mail[0]) + "</a>" : "") + (H.tel ? '<a href="' + esc(H.tel[1]) + '">' + esc(H.tel[0]) + "</a>" : "") + '</p><a class="kc-btn" href="/contact">Contact us</a><a class="kc-link" href="/help/returns/something-wrong">Report a problem with an order</a></section>';
  };

  G.reports = function (ctx, seven) {
    var pid = K.picked(ctx, seven), cur = ctx.product(pid);
    return '<div class="report-page" style="' + ctx.capStyle(cur) + '"><section class="kgp-look"><div class="kgp-lookcap" aria-hidden="true"></div><div>' + head("Look up your batch.", "Choose your colour, then type the batch number printed on the pack.") + K.picker(ctx, pid, seven) + ctx.forms.reportForm(pid, ctx.query.get("lot")) + "</div></section>" +
      '<section class="kgp-any"><h2>What a batch record shows</h2><ul><li>The product and the batch it belongs to.</li><li>What was tested from that batch, and how.</li><li>The result, with its units and limits.</li></ul><p class="kp-small">A record describes what was tested from one batch. It does not promise a health outcome. <a class="kc-link" href="/contact">Ask about a batch</a></p></section></div>';
  };

  G.notFound = function (ctx, seven) {
    return '<section class="kgp-desk is-lost">' + crowd(seven, 80) + head("This one rolled away.", "The page you were looking for isn’t here. The seven are.", '<p class="kgp-go"><a class="kc-btn" href="/shop">Shop the seven</a><a class="kc-link" href="/help">Help</a></p>') + "</section>";
  };
})();

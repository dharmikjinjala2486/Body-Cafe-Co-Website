/* Variant F, The Café: the inner pages. The counter (the real bottle beside its cup), the menu line with dot leaders and the
   torn order ticket carry every page. Shared parts and behaviour: web/cafe-pages.js. */
(function () {
  "use strict";
  var C = window.BCCCafe, K = C && C.kit; if (!K) return;
  var esc = C.esc, M = C.M, F = C.pages.f, vars = C.vars;
  var serve = function (x, eager) { return '<img src="' + M + "serve-" + x.id + '.webp" alt="' + esc(x.name) + ' bottle beside a cup in its cap colour" width="1200" height="1200"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">'; };
  var line = function (href, a, b, x, sub) { return '<li' + (x ? ' style="' + vars(x) + '"' : "") + '><a href="' + href + '">' + (x ? '<i class="kc-dot"></i>' : "") + '<span class="kf-ln">' + a + (sub ? "<small>" + sub + "</small>" : "") + '</span><i class="kf-lead" aria-hidden="true"></i><b>' + b + "</b></a></li>"; };
  var head = function (h1, p, extra) { return '<header class="kf-phead"><h1>' + h1 + "</h1>" + (p ? "<p>" + p + "</p>" : "") + (extra || "") + "</header>"; };

  F.shop = function (ctx, seven) {
    return head("The menu", "Seven items, one colour each. Order the one you came for.") +
      '<ul class="kf-trays">' + seven.map(function (x, i) {
        return '<li style="' + vars(x) + '" data-rise><a class="kf-tray-pic" href="' + x.href + '" tabindex="-1" aria-hidden="true">' + serve(x, i < 2) + '</a><div class="kf-slip"><h2><a href="' + x.href + '">' + K.name(x) + "</a>" + C.mark(x.veg) + '</h2><p class="kf-slip-claim">' + esc(x.claim) + "</p>" +
          '<p class="kf-slip-fig"><b>' + x.figure + "</b> " + esc(x.unit) + "</p>" +
          '<dl><div><dt>In one serving</dt><i class="kf-lead"></i><dd>' + x.figure + '</dd></div><div><dt>Servings</dt><i class="kf-lead"></i><dd>' + x.servings + '</dd></div><div><dt>Per serving</dt><i class="kf-lead"></i><dd>' + C.perServing(x.perServing) + "</dd></div></dl>" +
          '<div class="kf-slip-pay"><strong>' + ctx.money(x.price) + "</strong>" + K.add(x) + "</div></div></li>"; }).join("") + "</ul>" + K.terms +
      '<aside class="kf-ask"><h2>Not sure what to order?</h2><p>Read what each one is, how much is in it and how to read its label.</p><a class="kc-btn" href="/learn">Open the guides</a><a class="kc-link" href="/standards">Our standard</a></aside>';
  };

  F.product = function (ctx, seven, p) {
    var x = p && seven.filter(function (s) { return s.id === p.id; })[0]; if (!x) return "";
    var q = [["Why this ingredient?", p.cf_ingredient], ["Why this form?", p.cf_form], ["Why this amount?", p.cf_amount], ["What did we decide?", p.cf_decision]].filter(function (r) { return r[1]; });
    return '<article style="' + vars(x) + '"><div class="kf-pd">' + K.gallery(x, serve(x, true), "On the counter") +
      '<section class="kf-slip kf-order1" aria-label="Order ' + esc(x.name) + '"><p class="kf-back"><a href="/shop">Back to the menu</a></p><h1><span>' + K.name(x) + "</span>" + C.mark(x.veg) + '</h1><p class="kf-slip-claim">' + esc(p.cf_claim || x.claim) + '</p><p class="kf-pack">' + esc(p.pack_size || "") + (x.serving ? ", " + esc(x.serving.toLowerCase()) + " a day" : "") + "</p>" + K.buy(ctx, x) + "</section></div>" +
      '<section class="kf-what"><div class="kf-what-n" data-rise><p>In one serving</p><strong>' + x.figure.replace(" + ", "<br>+ ") + "</strong><span>" + esc(x.unit) + '</span></div><div class="kf-what-q"><h2>' + esc(p.cf_headline || "").replace(/\bomega-3\b/gi, '<span style="white-space:nowrap">$&</span>') + "</h2><dl>" + q.map(function (r) { return "<div data-rise><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl></div></section>" +
      '<section class="kf-when"><h2>When to take it</h2><ol>' + K.slots(x).map(function (s) { return '<li class="' + (s.best ? "is-best" : "") + '"><i class="kf-cup" aria-hidden="true"></i><b>' + s.name + "</b><span>" + s.text + "</span></li>"; }).join("") + '</ol><p class="kf-dir">' + esc(p.directions) + "</p>" + K.care(x) + "</section>" +
      '<section class="kf-label"><div><h2>The whole label</h2><p>Everything in it, including what isn’t the star.</p><h3>Other ingredients</h3><ul class="kf-rest1">' + K.list(x.rest).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + '</ul></div><div class="kf-slip">' + K.facts(x) + "</div></section>" +
      '<section class="kf-batch" id="batch"><div><h2>Check your batch</h2><p>Type the batch number from your bottle. Reports are published batch by batch, from our first production batch.</p></div>' + K.batch(ctx, x) + "</section>" +
      '<section class="kf-also"><h2>Also on the menu</h2><ul class="kf-lines">' + seven.filter(function (s) { return s !== x; }).map(function (s) { return line(s.href, K.name(s), ctx.money(s.price), s, esc(s.claim)); }).join("") + "</ul></section></article>";
  };

  F.standards = function (ctx, seven) {
    var R = K.RULES, rule = function (id, body, cls) { return '<section class="kf-rule ' + (cls || "") + '" id="' + id + '"><div data-rise><h2>' + R[id][0] + "</h2><p>" + R[id][1] + "</p>" + (id === "tested" ? '<a class="kc-link" href="/reports">Look up your batch</a>' : "") + "</div>" + body + "</section>"; };
    return head("One uncompromising standard.", "Four house rules. This is what they look like on every bottle.") +
      '<figure class="kf-strip"><picture><source media="(max-width: 700px)" srcset="' + M + 'counter-phone.webp"><img src="' + M + 'counter-1600.webp" srcset="' + M + "counter-1600.webp 1600w, " + M + 'counter-2880.webp 2880w" sizes="100vw" alt="The seven bottles on the counter beside a rust cup" width="2880" height="1440" fetchpriority="high"></picture></figure>' +
      rule("form", '<ul class="kf-lines">' + seven.map(function (x) { return line(x.href, K.name(x), K.FORMS[x.id], x); }).join("") + "</ul>") +
      rule("dose", '<ul class="kf-lines is-big">' + seven.map(function (x) { return line(x.href, K.name(x), x.figure, x, esc(x.unit)); }).join("") + "</ul>") +
      rule("tested", '<ul class="kf-status">' + K.STATUS.map(function (s) { return '<li class="' + (s[0] === "Coming" ? "is-soon" : "") + '"><b>' + s[0] + "</b>" + s[1] + "</li>"; }).join("") + "</ul>", "is-slab") +
      rule("hidden", '<ul class="kf-cups">' + seven.map(function (x) { return '<li style="' + vars(x) + '"><a href="' + x.href + '">' + serve(x) + "<b>" + K.name(x) + "</b><span>Read the label</span></a></li>"; }).join("") + "</ul>", "is-wide") +
      '<p class="kf-lic">FSSAI Lic. No. 10726994000121</p>';
  };

  F.learn = function (ctx, seven) {
    return head("Ask before you order.", "Short, plain guides to the seven and to reading any supplement label.") +
      '<ul class="kf-cards">' + seven.map(function (x) { return '<li style="' + vars(x) + '" data-rise><a href="/learn/' + x.id + '"><span>' + K.name(x) + "</span><h2>" + K.QUESTION[x.id] + "</h2><b>Read the answer" + K.ARROW + "</b>" + K.bottle(x) + "</a></li>"; }).join("") + "</ul>" +
      '<section class="kf-guides"><h2>Reading any label</h2><ul>' + K.GUIDES.map(function (g) { return '<li data-rise><a class="kf-slip" href="' + g[0] + '"><h3>' + g[1] + "</h3><p>" + g[2] + "</p><b>Read" + K.ARROW + "</b></a></li>"; }).join("") + "</ul></section>";
  };

  F.story = function (ctx, seven) {
    var W = C.WORDS, B = K.FOUNDER;
    return '<section class="kf-open">' + head("You should always know what you’re being served.", "A good café shows you the menu. So do we.") + '<img src="' + M + 'seven.webp" alt="A rust cup holding seven balls, one in each cap colour" width="1600" height="1200" fetchpriority="high"></section>' +
      '<section class="kf-tale"><h2 data-rise>The front of the label shouts. The back whispers.</h2><p data-rise>Most supplement labels lead with promises and leave the facts in small print: which form the ingredient is in, how much you actually get, and when to take it. We turned that around.</p></section>' +
      '<section class="kf-climb"><img src="' + M + 'stairs.webp" alt="Seven balls climbing a staircase, one on each step" width="2400" height="1280" loading="lazy"><div><h2>' + W.purpose[0] + "</h2><p>" + W.purpose[1] + "</p></div></section>" +
      '<section class="kf-who"><figure data-rise>' + B.pic + "<figcaption><b>" + B.name + "</b>" + esc(B.role) + '</figcaption></figure><div data-rise><h2>' + B.head + "</h2><p>" + B.text + '</p><a class="kc-link" href="/standards">How he chooses</a></div></section>' +
      '<section class="kf-owe"><h2>' + W.promise + "</h2><p>" + W.mission + '</p><a class="kc-btn" href="/shop">See the menu</a></section>' +
      '<p class="kf-see" data-rise>' + W.vision + "</p>";
  };

  F.help = function () {
    var H = K.support();
    return '<section class="kf-desk">' + head("How can we help?", "Ask at the counter. A person answers when you need one.", K.search("Delivery, returns, payments…")) + "</section>" +
      '<ul class="kf-quick">' + [["/account", "Track an order"], ["/help/returns/something-wrong", "Report a problem"], ["/reports", "Look up a batch"], ["/contact", "Talk to us"]].map(function (q) { return '<li><a href="' + q[0] + '">' + q[1] + K.ARROW + "</a></li>"; }).join("") + "</ul>" +
      '<div class="kf-topics">' + H.cats.map(function (c) { var a = H.arts.filter(function (x) { return x.cat === c.id; }); return a.length ? '<section><h2><a href="/help/' + esc(c.id) + '">' + esc(c.title) + '</a></h2><ul class="kf-asks">' + a.map(function (x) { return '<li><a href="/help/' + esc(c.id) + "/" + esc(x.id) + '">' + esc(x.title) + "</a></li>"; }).join("") + "</ul></section>" : ""; }).join("") + "</div>" +
      '<section class="kf-owe is-contact"><h2>Still need a person?</h2><p>' + (H.mail ? '<a href="' + esc(H.mail[1]) + '">' + esc(H.mail[0]) + "</a>" : "") + (H.tel ? '<a href="' + esc(H.tel[1]) + '">' + esc(H.tel[0]) + "</a>" : "") + '</p><a class="kc-btn" href="/contact">Contact us</a></section>';
  };

  F.reports = function (ctx, seven) {
    var pid = K.picked(ctx, seven), cur = ctx.product(pid);
    return '<div class="report-page" style="' + ctx.capStyle(cur) + '"><div class="kf-look"><div>' + head("Look up your batch.", "Choose your product, then type the batch number printed on the pack.") + K.picker(ctx, pid, seven) + '</div><div class="kf-slip">' + ctx.forms.reportForm(pid, ctx.query.get("lot")) + "</div></div>" +
      '<section class="kf-shows"><h2>What a batch record shows</h2><ul class="kf-asks"><li>The product and the batch it belongs to.</li><li>What was tested from that batch, and how.</li><li>The result, with its units and limits.</li></ul><p>A record describes what was tested from one batch. It does not promise a health outcome. <a class="kc-link" href="/contact">Ask about a batch</a></p></section></div>';
  };

  F.notFound = function (ctx, seven) {
    return '<section class="kf-open">' + head("That’s not on the menu.", "The page you were looking for isn’t here. The seven are.", '<p class="kf-go"><a class="kc-btn" href="/shop">See the menu</a><a class="kc-link" href="/help">Help</a></p>') + '<img src="' + M + 'seven.webp" alt="" width="1600" height="1200"></section>';
  };
})();

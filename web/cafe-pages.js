/* Body Cafe Co: the inner pages of Variant F (The Café) and Variant G (The Brew), what both share.
   Drawn by the café itself (web/cafe-f-pages.js, web/cafe-g-pages.js): shop, product, our standard, the Learn index, story, the
   Help index, batch lookup and "page not found". Everything else (bag, checkout, payment, orders, account, Learn guides, Help
   answers, contact, policies, preferences, search) keeps Part 2's markup and behaviour and is dressed by web/cafe-pages.css.
   The store's own hooks are used as they are: [data-add], add-product with #product-quantity, the pack cards (web/packs-e.js),
   #pincode-form, #pdp-lot, #report-form with [data-report-product]. Product facts come from the label records and the approved
   product copy in the catalogue; the rest of the words are Part 2's and Content Focus's approved sentences. */
(function () {
  "use strict";
  var S = window.BCCSite, C = window.BCCCafe, P = window.BCCPart2E;
  if (!S || !S.themes || !S.themes.e || !C || !P) return;
  var esc = C.esc, pages = { f: {}, g: {} };
  var v = function () { return document.body.dataset.cafe || ""; };

  // Draw a page for the café that is open; E keeps its own, and stands in for anything the café does not draw.
  ["shop", "product", "standards", "learn", "story", "about", "help", "reports", "notFound"].forEach(function (name) {
    var base = S.themes.e[name];
    S.themes.e[name] = function (ctx, a) {
      var fn = v() && pages[v()][name === "about" ? "story" : name];
      if (fn && !((name === "learn" && a) || (name === "help" && ctx.path !== "/help"))) {
        try { var html = fn(ctx, C.seven(ctx), a); if (html) return '<div class="kp kp-' + v() + " kp-" + name + '" data-kc-page="' + name + '">' + html + "</div>"; }
        catch (e) { if (window.console) console.error(e); }
      }
      return base ? base.apply(this, arguments) : undefined;
    };
  });

  /* ---------- Words already approved elsewhere on the site ---------- */
  var QUESTION = {
    "iron-bisglycinate": "What does elemental iron mean on a label?", "l-theanine": "What does the full ingredient name tell you?",
    "vitamin-d3-k2": "Why are these values written in different units?", "omega-3-fish-oil": "How are fish oil, omega-3, EPA and DHA related?",
    "myo-d-chiro-inositol": "How do you read a 40:1 ratio?", "creatine-chews": "What changes when the format is a chewable tablet?",
    "psyllium-husk": "Why is husk weight different from fibre content?",
  };
  var GUIDES = [["/learn/reading-a-label", "Read a label with confidence", "Serving sizes, ingredient names and the other details on a pack."],
    ["/learn/ingredient-forms", "Why ingredient forms matter", "Why the full ingredient name matters when you compare products."],
    ["/learn/understanding-reports", "What a batch record shows", "The difference between a product, a batch and a test result."]];
  var RULES = { form: ["Right form", "We choose the form of each ingredient first, then name it on the label."], dose: ["Exact dose, stated", "The amount in every serving is printed on the label and on this site. Where two ingredients work together, you see both numbers."],
    tested: ["Every batch tested", "Every product is made in GMP-certified facilities and third-party tested. Every batch carries its own number."],
    hidden: ["Nothing hidden", "Full ingredients, nutrition, directions, storage and cautions for every product, on the pack and on its page here. No proprietary blends."] };
  var STATUS = [["In place", "GMP-certified production for all seven"], ["In place", "Third-party testing for every product"], ["In place", "A batch number printed on every pack"], ["Coming", "Certificates and batch reports published on this site"]];
  var FOUNDER = { head: "The questions come before the capsule.", text: "Dr. Nayan Solanki (PhD, Industrial Pharmacy) has spent his career developing medicines. He chose every ingredient, form and dose in our seven.", name: "Dr. Nayan Solanki", role: "Scientific Founder & Formulation Lead", pic: '<img src="/web/media/founder/nayan-solanki.webp" alt="Dr. Nayan Solanki" width="800" height="800" loading="lazy" decoding="async">' };
  var FORMS = { "iron-bisglycinate": "Ferrochel® bisglycinate", "myo-d-chiro-inositol": "Myo and D-chiro, 40:1", "l-theanine": "Free-form L-theanine", "vitamin-d3-k2": "K2 as MK-7, in fish oil", "omega-3-fish-oil": "Triglycerides, from anchovy", "creatine-chews": "Monohydrate, as a chew", "psyllium-husk": "Whole husk, in capsules" };
  var terms = '<p class="kp-terms">Free shipping on prepaid orders of ₹1,000 and above. Ships in 3–4 days. <a class="kc-link" href="/policies/shipping">Delivery details</a></p>';

  /* ---------- Parts ---------- */
  var ARROW = '<svg class="kp-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var BACK = '<svg class="kp-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  function bottle(x, eager) { return P.bottle(x.p, { cls: "kp-bottle", alt: "", eager: eager }); }
  function add(x, label) { return '<button class="kc-btn" data-add="' + x.id + '"' + (x.ok ? "" : " disabled") + ' aria-label="Add ' + esc(x.name) + ' to bag">' + (x.ok ? label || "Add to bag" : "Out of stock") + "</button>"; }
  function name(x) { return esc(x.name).replace(/(\S+-\S+)/g, '<span class="kp-nb">$1</span>'); }
  function list(text) {
    var out = [], cur = "", depth = 0;
    String(text || "").replace(/\.\s*$/, "").split("").forEach(function (ch) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; });
    return out.concat(cur).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function sentences(t) { return String(t || "").split(/(?<=[.!?])\s+/).filter(Boolean); }
  // The pictures the admin shows on the website, after the café's own opening picture.
  function gallery(x, first, label) {
    var pics = (window.BCCGalleryE ? window.BCCGalleryE.images(x.p) : []).map(function (g, i) { return { src: esc(g.src), alt: esc(g.alt || x.name), label: esc(g.label || "Picture " + (i + 2)) }; });
    var img = function (g, thumb) { return '<img src="' + g.src + '" alt="' + (thumb ? "" : g.alt) + '" width="1254" height="1254" loading="lazy" decoding="async">'; };
    return '<div class="kp-gal"><div class="kp-gal-main"><div class="kp-shot kp-shot-first" data-p2-shot="0">' + first + "</div>" + pics.map(function (g, i) { return '<div class="kp-shot" data-p2-shot="' + (i + 1) + '" hidden>' + img(g) + "</div>"; }).join("") + (pics.length ? '<button type="button" class="kp-step" data-kp-step="-1" aria-label="Previous picture">' + BACK + '</button><button type="button" class="kp-step is-next" data-kp-step="1" aria-label="Next picture">' + ARROW + '</button><span class="kp-count" data-kp-count aria-hidden="true">1 / ' + (pics.length + 1) + "</span>" : "") + "</div>" +
      (pics.length ? '<div class="kp-thumbs" role="group" aria-label="Product pictures"><button type="button" data-p2-thumb="0" aria-pressed="true" aria-label="' + label + '">' + bottle(x) + "</button>" + pics.map(function (g, i) { return '<button type="button" data-p2-thumb="' + (i + 1) + '" aria-pressed="false" aria-label="' + g.label + '">' + img(g, true) + "</button>"; }).join("") + "</div>" : "") + "</div>";
  }
  // Everything that buys: packs, price, the button, the delivery check and what to know before paying.
  function buy(ctx, x) {
    var h = window.BCCEH.h, m = h.pdp(ctx, x.p), K = window.BCCPacks;
    return '<div class="kp-buy" data-pk-scope>' + (K ? K.picker(x.p, { max: m.max, off: !!m.off, months: true }) : "") +
      '<div class="kp-pay"><p><strong data-pk-total>' + ctx.money(x.price) + '</strong> <s data-pk-was hidden></s><span>incl. of all taxes</span></p><div class="kp-add" data-pd-buy><div class="sr-only" aria-hidden="true" inert>' + h.qtySelect(m, "kp-qty") + "</div>" + h.addMain(m, "kc-btn kp-addbtn") + "</div></div>" +
      '<ul class="kp-notes"><li>' + esc(m.stockLine || "In stock") + "</li><li>Ships in 3–4 days</li><li>Free shipping on prepaid orders of ₹1,000 and above</li><li>UPI, cards or cash on delivery</li></ul>" +
      (K ? '<details class="kp-pin"><summary>Check delivery to your pincode<i aria-hidden="true"></i></summary>' + K.pincode() + "</details>" : "") +
      '<a class="kp-asklink" href="/help" data-p2c-open>A question first? <b>Ask the Barista</b></a>' +
      (m.off ? "" : '<button type="button" class="kc-btn kp-sticky" data-action="add-product" data-id="' + esc(x.id) + '">Add to bag · <span data-pk-total-page data-pk-name>' + ctx.money(x.price) + "</span></button>") + "</div>";
  }
  function facts(x) {
    var f = x.p.supplement_facts || {}, rows = f.rows || [], rda = rows.some(function (r) { return r.rda && r.rda !== "#"; });
    if (!rows.length) return "";
    var first = rows.findIndex(function (r) { return r.active; });
    return '<table class="kp-facts"><caption>Per ' + esc((f.serving || x.serving || "serving").toLowerCase()) + ", approximate values</caption><thead><tr><th scope=\"col\">Nutrient</th><th scope=\"col\">Amount</th>" + (rda ? '<th scope="col">% RDA</th>' : "") + "</tr></thead><tbody>" +
      rows.map(function (r, i) { return '<tr class="lv' + (r.level || 0) + (i < first ? " is-more" : "") + (r.active ? " is-active" : "") + '"><th scope="row">' + esc(r.name) + "</th><td>" + esc(r.amount) + "</td>" + (rda ? "<td>" + esc(r.rda) + "</td>" : "") + "</tr>"; }).join("") + "</tbody></table>" + (first > 0 ? '<button type="button" class="kp-allfacts" data-kp-facts aria-expanded="false"><span>Show the full nutrition table</span><i aria-hidden="true"></i></button>' : "") + (f.notes || []).map(function (n) { return '<p class="kp-small">' + esc(n) + "</p>"; }).join("");
  }
  function slots(x) { var t = x.p.label_timing || {}; return [["morning", "Morning"], ["noon", "Noon"], ["night", "Night"]].map(function (s) { return { id: s[0], name: s[1], best: /^best/i.test(t[s[0]] || ""), text: /^best/i.test(t[s[0]] || "") ? "Best" : t[s[0]] ? "Also fine" : "" }; }); }
  function care(x) {
    var p = x.p, row = function (t, items) { return items.length ? "<details><summary>" + t + '<i aria-hidden="true"></i></summary><ul>' + items.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul></details>" : ""; };
    return '<div class="kp-care">' + (p.allergens ? '<p><b>Allergens</b> ' + esc(p.allergens) + "</p>" : "") + row("Caution", sentences(p.warnings)) + row("Storage", sentences(p.storage)) + "</div>";
  }
  function batch(ctx, x) { return window.BCCEH.h.pdpLotForm(window.BCCEH.h.pdp(ctx, x.p), "kp-lot"); }
  function search(label) { return '<form class="kp-search" role="search" data-kp-help novalidate><label class="sr-only" for="kp-hq">Search help</label><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="kp-hq" type="search" placeholder="' + label + '" autocomplete="off" aria-controls="kp-hr"><ul id="kp-hr" hidden></ul></form>'; }
  function support() {
    var H = window.BCCSupportContent || {}, B = H.BUSINESS || {}, mail, tel;
    S.careGroups().forEach(function (g) { g.items.forEach(function (i) { if (/^mailto:/.test(i[1])) mail = i; if (/^tel:/.test(i[1])) tel = i; }); });
    return { cats: H.CATEGORIES || [], arts: H.ARTICLES || [], mail: mail, tel: tel, wa: B.channels && B.channels.whatsapp };
  }
  function picker(ctx, pid, all) {
    return '<div class="report-product-picker kp-pick" role="group" aria-label="Choose your product">' + all.map(function (x) {
      return '<button type="button" style="' + C.vars(x) + '" class="' + (x.id === pid ? "selected" : "") + '" data-report-product="' + x.id + '" aria-pressed="' + (x.id === pid) + '"><i class="kc-dot"></i><span>' + esc(x.name) + "</span></button>"; }).join("") + "</div>";
  }
  function picked(ctx, all) { var q = ctx.query.get("product"); return all.some(function (x) { return x.id === q; }) ? q : all[0].id; }

  /* ---------- Behaviour ---------- */
  function mount(root, signal) {
    var on = function (t, e, f) { t.addEventListener(e, f, { signal: signal }); };
    on(root, "click", function (e) {
      var a = e.target.closest('a[href^="#"]'), to = a && root.querySelector(a.getAttribute("href"));
      if (to) { e.preventDefault(); to.scrollIntoView({ behavior: C.still() ? "auto" : "smooth" }); var i = to.querySelector("input:not([type=hidden])"); if (i) i.focus({ preventScroll: true }); }
    });
    // The page's own buy bar (phones) steps aside while the Add button is on screen.
    var main = root.querySelector(".kp-addbtn"), bar = root.querySelector(".kp-sticky");
    if (main && bar && "IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { var e = es[es.length - 1]; bar.classList.toggle("is-on", !e.isIntersecting); }, { rootMargin: "0px 0px 99999px 0px" }); io.observe(main); on(signal, "abort", function () { io.disconnect(); }); }
    // Pictures: swipe on a phone, arrows elsewhere; the new one fades in and its thumbnail comes into view.
    var gal = root.querySelector(".kp-gal"), view = gal && gal.querySelector(".kp-gal-main"), thumbs = gal ? [].slice.call(gal.querySelectorAll("[data-p2-thumb]")) : [];
    if (view && thumbs.length > 1) {
      var at = function () { return thumbs.findIndex(function (b) { return b.getAttribute("aria-pressed") === "true"; }); };
      var step = function (d) { thumbs[(at() + d + thumbs.length) % thumbs.length].click(); };
      on(gal, "click", function (e) {
        var go = e.target.closest("[data-kp-step]"); if (go) return step(+go.dataset.kpStep);
        var th = e.target.closest("[data-p2-thumb]"); if (!th) return;
        setTimeout(function () {
          var shot = view.querySelector(".kp-shot:not([hidden])"), strip = th.parentElement;
          if (shot && shot.animate && !C.still()) shot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
          strip.scrollTo({ left: th.offsetLeft - (strip.clientWidth - th.offsetWidth) / 2, behavior: C.still() ? "auto" : "smooth" });
          var n = view.querySelector("[data-kp-count]"); if (n) n.textContent = at() + 1 + " / " + thumbs.length;
        }, 0);
      });
      var x0 = null, y0 = 0;
      view.addEventListener("touchstart", function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true, signal: signal });
      view.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1); }, { passive: true, signal: signal });
    }
    // The label opens on what the product is for; energy, protein and the rest are one tap away.
    on(root, "click", function (e) {
      var b = e.target.closest("[data-kp-facts]"); if (!b) return;
      var t = root.querySelector(".kp-facts"), open = t.classList.toggle("is-all"); b.setAttribute("aria-expanded", String(open)); b.querySelector("span").textContent = open ? "Show less" : "Show the full nutrition table";
    });
    // G: shapes marked data-roll arrive as they are reached.
    var rolls = root.querySelectorAll("[data-roll]");
    if (rolls.length && !C.still() && "IntersectionObserver" in window) {
      var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove("is-off"); ro.unobserve(e.target); } }); }, { rootMargin: "0px 0px -18% 0px" });
      rolls.forEach(function (el) { if (el.getBoundingClientRect().top > innerHeight * .75) { el.classList.add("is-off"); ro.observe(el); } });
      on(signal, "abort", function () { ro.disconnect(); });
    }
    // Batch reports: the example follows the chosen product, and a finished lookup brings its answer into view.
    var lot = root.querySelector("#report-form"), res = root.querySelector("#report-result");
    if (lot && res) {
      on(root, "click", function (e) {
        if (!e.target.closest("[data-report-product]")) return;
        setTimeout(function () { var i = lot.querySelector("input:not([type=hidden])"), m = /DEMO-\d\d-\d\d/.exec(lot.textContent); if (i && m) i.placeholder = "e.g. " + m[0]; }, 0);
      });
      var seen = new MutationObserver(function () { if (res.querySelector(".report-result") && res.getBoundingClientRect().bottom > innerHeight) res.scrollIntoView({ behavior: C.still() ? "auto" : "smooth", block: "center" }); });
      seen.observe(res, { childList: true }); on(signal, "abort", function () { seen.disconnect(); });
    }
    var form = root.querySelector("[data-kp-help]"); if (form) help(form, on);
  }
  function help(form, on) {
    var input = form.querySelector("input"), out = form.querySelector("ul"), H = support(), title = {};
    H.cats.forEach(function (c) { title[c.id] = c.title; });
    function run() {
      var words = input.value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; });
      if (!words.length) { out.hidden = true; out.innerHTML = ""; return; }
      var hits = H.arts.map(function (a) {
        var t = String(a.title || "").toLowerCase(), body = (String(a.answer || "") + " " + [].concat(a.body || []).join(" ")).toLowerCase(), n = 0;
        return words.every(function (w) { var i = t.indexOf(w) >= 0, b = body.indexOf(w) >= 0; n += i ? 3 : b ? 1 : 0; return i || b; }) ? { a: a, n: n } : null;
      }).filter(Boolean).sort(function (x, y) { return y.n - x.n; }).slice(0, 6);
      out.innerHTML = hits.length ? hits.map(function (x) { return '<li><a href="/help/' + esc(x.a.cat) + "/" + esc(x.a.id) + '"><b>' + esc(x.a.title) + "</b><span>" + esc(title[x.a.cat] || "") + "</span></a></li>"; }).join("") : '<li>No answer matches that yet. <a class="kc-link" href="/contact">Contact us</a> and a person will help.</li>';
      out.hidden = false;
    }
    on(input, "input", run);
    on(input, "keydown", function (e) { if (e.key === "Escape") { input.value = ""; run(); } });
    on(form, "submit", function (e) { e.preventDefault(); var a = out.querySelector("a"); if (a) a.click(); });
  }
  C.mountPage = mount;

  C.pages = pages;
  C.kit = { QUESTION: QUESTION, GUIDES: GUIDES, RULES: RULES, STATUS: STATUS, FOUNDER: FOUNDER, FORMS: FORMS, terms: terms, ARROW: ARROW, bottle: bottle, add: add, name: name, list: list, gallery: gallery, buy: buy, facts: facts, slots: slots, care: care, batch: batch, search: search, support: support, picker: picker, picked: picked };
})();

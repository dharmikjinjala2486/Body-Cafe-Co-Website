/* Variant J · Coming Soon (before launch). One page, one screen, one picture: a terracotta cup with steam rising from it,
   "Something is brewing.", and one button that takes an email address. No header, no footer, no other address, nothing to scroll.
   The address a visitor leaves is not kept anywhere on the site: it is sent to our inbox as an email (NOTIFY). */
(function () {
  "use strict";
  var C = window.BCCCafe, N = window.BCCSoon;
  if (!C || !N) return;
  var esc = C.esc, MAIL = "care@bodycafeco.com";
  // Where a sign-up goes: FormSubmit turns the post into an email to MAIL. Nothing is stored by us. The first post from a new
  // site address sends MAIL a one-time "Activate form" email; until its link is pressed, sign-ups from that address are not delivered.
  var NOTIFY = "https://formsubmit.co/ajax/" + MAIL;
  var SOCIAL = [
    ["Facebook", "https://www.facebook.com/profile.php?id=61597775243390", '<path d="M14 8.5V7c0-.8.5-1.2 1.3-1.2H17V3h-2.4C12 3 10.6 4.6 10.6 7v1.5H8.3v2.9h2.3V21H14v-9.6h2.6l.4-2.9z" fill="currentColor" stroke="none"/>'],
    ["Instagram", "https://www.instagram.com/bodycafecompany", '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>'],
    ["YouTube", "https://www.youtube.com/channel/UCemXp8A3Udk1IMqnpk2vfxw", '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor" stroke="none"/>'],
  ];
  // The seven cap colours as a row of dots beside the logo, in the order of the approved picture.
  var DOTS = ["creatine-chews", "psyllium-husk", "omega-3-fish-oil", "iron-bisglycinate", "vitamin-d3-k2", "magnesium-bisglycinate", "l-theanine"];
  var ICON = {
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.8 7.2l8.2 6 8.2-6"/></svg>',
    go: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };
  // Steam: six soft wisps that rise from the cup's mouth, placed in the picture's own space so they stay on the cup at every size.
  // Each is its own blurred layer: while it rises only its position and opacity change, which a phone can do without redrawing.
  var WISPS = [["M204 452C160 384 250 330 208 250S180 132 216 44", 24], ["M250 452C288 386 216 332 250 256S280 152 244 60", 18], ["M158 452C128 396 188 356 162 296S142 198 170 122", 14],
    ["M296 452C326 400 274 360 298 300S318 216 294 152", 12], ["M226 452C200 390 262 340 230 268S206 160 232 84", 20], ["M182 452C214 392 150 346 184 280S212 176 188 100", 13]];
  function steam() {
    return '<div class="kj-steam" aria-hidden="true">' + WISPS.map(function (w, i) { return '<svg class="kj-wisp" style="--i:' + i + '" viewBox="0 0 440 455"><path d="' + w[0] + '" stroke-width="' + w[1] + '"/></svg>'; }).join("") + "</div>";
  }
  // The button's words. When the email field opens they glide out of the button and settle under the field.
  var TAG = "Skip the queue. Catch the perks.";
  function home() {
    var dots = DOTS.map(function (id) { var s = C.caps.filter(function (x) { return x.id === id; })[0]; return s ? '<i style="background:' + esc(s.hex) + '"></i>' : ""; }).join("");
    return '<div data-kc-home="j"><section class="kj">' +
      '<div class="kj-scene"><img class="kj-pic" src="' + C.M + 'brewing.webp" alt="A terracotta cup on its saucer, steam rising from it." width="3263" height="1252" fetchpriority="high">' + steam() + "</div>" +
      '<header class="kj-top"><img class="kj-logo" src="/web/media/brand-original.svg" alt="Body Cafe Co" width="456" height="443"><span class="kj-dots" aria-hidden="true">' + dots + "</span></header>" +
      '<div class="kj-words"><h1><span>Something</span> <em>is brewing.</em></h1><p class="kj-promise">We owe you more than a bottle.</p>' +
      '<div class="kj-tell"><button type="button" class="kj-btn" data-kj-open aria-expanded="false" aria-controls="kj-form"><span class="kj-btn-t">' + TAG + "</span>" + ICON.mail + "</button>" +
      '<form class="kj-form" id="kj-form" hidden novalidate><label class="sr-only" for="kj-email">Your email address</label><input id="kj-email" type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" placeholder="Your email address" required>' +
      '<input class="kj-hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit" aria-label="Notify me">' + ICON.go + "</button></form>" +
      '<p class="kj-done" hidden>' + ICON.tick + "<span>Thank you. You’re on the list.</span></p>" +
      '<p class="kj-note" role="status" aria-live="polite"></p></div></div>' +
      '<footer class="kj-foot"><a class="kj-mail" href="mailto:' + MAIL + '">' + MAIL + '</a><ul class="kj-social" aria-label="Follow us">' +
      SOCIAL.map(function (s) { return '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener" aria-label="' + s[0] + '" title="' + s[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + s[2] + "</svg></a></li>"; }).join("") + '</ul><p class="kj-soon">Coming soon</p></footer>' +
      "</section></div>";
  }
  var SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, EASE = "cubic-bezier(.2,.7,.2,1)", THANKS = "You’re in early. We’ll email you the day we open.";
  C.mounts.j = function (root, signal) {
    var page = root.querySelector(".kj"), open = root.querySelector("[data-kj-open]"), form = root.querySelector(".kj-form"), input = form.querySelector("#kj-email"),
      send = form.querySelector('[type="submit"]'), done = root.querySelector(".kj-done"), note = root.querySelector(".kj-note"), busy = false;
    // One screen exactly, whatever sits above the page (the preview's Design bar).
    // --kj-room is the height left under the words, which upright screens use to keep the cup below them.
    var tell = root.querySelector(".kj-tell");
    function fit() {
      page.style.setProperty("--kj-top", Math.max(0, Math.round(page.getBoundingClientRect().top + scrollY)) + "px");
      page.style.setProperty("--kj-room", Math.max(120, page.clientHeight - tell.offsetTop - tell.offsetHeight) + "px");
    }
    fit(); addEventListener("resize", fit, { signal: signal });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!signal.aborted) fit(); });
    if (!C.still()) [].forEach.call(root.querySelectorAll(".kj-top, .kj h1 span, .kj h1 em, .kj-promise, .kj-tell, .kj-foot"), function (el, i) {
      el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: 900, delay: 80 + i * 110, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
    });
    function say(text, bad, html) { note.classList.toggle("is-bad", !!bad); note.classList.toggle("is-tag", text === TAG); if (html) note.innerHTML = text; else note.textContent = text; }
    function textBox(el) { var r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }
    // The button becomes the field: the pill widens and lightens, the field's parts fade in, and the words travel from where they
    // stood in the button to their place under the field. "from" is the button as it was just before it was hidden.
    function morph(from) {
      var fb = form.getBoundingClientRect(), nb = note.getBoundingClientRect(), nt = textBox(note), k = from.size / parseFloat(getComputedStyle(note).fontSize),
        dx = from.text.left - nb.left - k * (nt.left - nb.left), dy = from.text.top - nb.top - k * (nt.top - nb.top), time = { duration: 720, easing: "cubic-bezier(.45,0,.2,1)" };
      form.animate([{ width: from.box.width + "px", backgroundColor: "#983E28" }, { width: fb.width + "px", backgroundColor: getComputedStyle(form).backgroundColor }], time);
      [input, send].forEach(function (el) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 300, easing: "ease-out", fill: "backwards" }); });
      note.animate([{ transformOrigin: "0 0", transform: "translate(" + dx + "px," + dy + "px) scale(" + k + ")", color: "#fff" },
        { transformOrigin: "0 0", transform: "translate(0px,0px) scale(1)", color: getComputedStyle(note).color }], time);
    }
    function show(state) { // "ask": the button · "form": the email field · "done": the thank-you
      open.hidden = state !== "ask"; form.hidden = state !== "form"; done.hidden = state !== "done"; open.setAttribute("aria-expanded", String(state === "form"));
      say(state === "form" ? TAG : state === "done" ? THANKS : ""); note.classList.toggle("is-thanks", state === "done"); fit();
    }
    // Once per visit: a visitor who has signed up sees the thank-you, not the button again. Only this flag is kept, never the address.
    var told = false; try { told = sessionStorage.getItem("bcc-soon-told") === "1"; } catch (e) { /* private window */ }
    show(told ? "done" : "ask");
    open.addEventListener("click", function () {
      var from = !C.still() && form.animate ? { box: open.getBoundingClientRect(), text: textBox(open.querySelector(".kj-btn-t")), size: parseFloat(getComputedStyle(open).fontSize) } : null;
      show("form"); input.focus({ preventScroll: true });
      if (from) morph(from);
    }, { signal: signal });
    form.addEventListener("keydown", function (e) { if (e.key === "Escape" && !busy) { show("ask"); open.focus(); if (!C.still() && open.animate) open.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" }); } }, { signal: signal });
    input.addEventListener("input", function () { if (note.classList.contains("is-bad")) say(TAG); input.removeAttribute("aria-invalid"); }, { signal: signal });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (busy) return;
      var email = input.value.trim();
      if (!SHAPE.test(email) || email.length > 254) { input.setAttribute("aria-invalid", "true"); say("Please enter a valid email address.", true); input.focus(); return; }
      var ok = function () { try { sessionStorage.setItem("bcc-soon-told", "1"); } catch (x) { /* private window */ } input.value = ""; show("done");
        if (!C.still() && done.animate) [done, note].forEach(function (el, i) { el.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], { duration: 620, delay: i * 140, easing: EASE, fill: "backwards" }); });
      };
      if (form.elements.company.value) { ok(); return; } // a field people never see was filled in: a robot. Nothing is sent.
      busy = true; send.disabled = true; input.readOnly = true; send.setAttribute("aria-label", "Sending"); say("Sending…");
      // 1. The site's own API keeps the address (POST /api/soon; the admin lists them under Customers > Coming soon sign-ups).
      //    It answers in a moment, so the thank-you is quick and no address is lost.
      // 2. FormSubmit then emails a copy to the inbox. It can take a minute, so nobody waits for it. It is waited for
      //    (30 seconds at most) only when the site's own API could not be reached.
      // referrerPolicy: the site's header sends no page address to other sites, and FormSubmit refuses a request that has
      // none ("Server Error"), so this one request names the site (its address only, never the page or its query).
      var mail = function (wait) {
        var stop = wait && window.AbortController ? new AbortController() : null, timer = stop && setTimeout(function () { stop.abort(); }, 30000);
        return fetch(NOTIFY, { method: "POST", keepalive: true, referrerPolicy: "strict-origin-when-cross-origin", signal: stop ? stop.signal : undefined, headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ email: email, _subject: "Tell me when you launch: " + email, _template: "table", _captcha: "false", From: "Coming Soon page, " + location.hostname }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok || String(d.success) !== "true") throw new Error(d.message || "not sent"); }); })
          .then(function () { clearTimeout(timer); }, function (err) { clearTimeout(timer); throw err; });
      };
      var keep = window.BCCApp && !window.BCCStaticPreview
        ? Promise.race([window.BCCApp.api("/soon", { email: email }), new Promise(function (yes, no) { setTimeout(function () { no(new Error("slow")); }, 12000); })])
        : Promise.reject(new Error("no API here"));
      keep.then(function () { mail(false).catch(function () { /* the address is already kept; the email copy is a courtesy */ }); ok(); },
        function (err) {
          if (err && (err.status === 400 || err.status === 429)) { say(err.message, true); return; } // the API's own answer: not an address, or too many tries
          return mail(true).then(ok, function () {
            say('That didn’t send. Please email us at <a href="mailto:' + MAIL + "?subject=" + encodeURIComponent("Tell me when you launch") + '">' + MAIL + "</a>.", true, true);
          });
        })
        .then(function () { busy = false; send.disabled = false; input.readOnly = false; send.setAttribute("aria-label", "Notify me"); });
    }, { signal: signal });
  };
  window.BCCSite.themes.j = { home: home, chrome: function (ctx, content) { return '<div class="kc ks ks-j"><main id="main" tabindex="-1">' + content + "</main></div>"; } };
})();

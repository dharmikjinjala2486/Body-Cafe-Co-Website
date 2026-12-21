/* Hosting mode, connected build. Variant E (Part 2, the default design, and its Content Focus and Experimental copies, parts 5 and 6)
   and the admin portal (/ops) talk to the store API, through the same-origin /api proxy. Variants F and G (the café
   designs) use the store API too. Variant B runs as the static
   design preview (deploy/hosted-preview.js, loaded next): no request reaches the API from it.
   The design is worked out here the same way app.js syncDesign() does, before any page script runs. */
(function () {
  'use strict';
  var url = new URL(location.href), q = url.searchParams, designs = ['b', 'e', 'f', 'g', 'h', 'i', 'j'], parts = ['2', '5', '6'];
  var stored = null;
  try { stored = sessionStorage.getItem('bcc-design'); } catch (e) {}
  var production = !!(window.BCCRelease && window.BCCRelease.production);
  var design = production ? 'e' : designs.indexOf(q.get('design')) >= 0 ? q.get('design') : q.get('design') !== null || parts.indexOf(q.get('part')) >= 0 ? 'e' : designs.indexOf(stored) >= 0 ? stored : 'e';
  var connected = url.pathname === '/ops' || url.pathname.indexOf('/ops/') === 0 || design !== 'b';
  window.BCCConnectedPage = connected;
  if (connected) window.BCCConnectedHosted = true;
})();

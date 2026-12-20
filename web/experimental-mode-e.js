/* Select the isolated Content Focus snapshot before classic page scripts register. */
(function () {
  var q = new URL(location.href).searchParams;
  window.BCCExperimentalMode = q.get('part') === '6' && q.get('design') !== 'b' &&
    !location.pathname.startsWith('/ops') && !(window.BCCRelease && window.BCCRelease.production);
})();

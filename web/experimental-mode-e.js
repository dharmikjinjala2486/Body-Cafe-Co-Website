/* Select the isolated Content Focus snapshot before classic page scripts register. */
(function () {
  var q = new URL(location.href).searchParams;
  window.BCCExperimentalMode = q.get('part') === '6' && ['a','b','c','d','f','g','h'].indexOf(q.get('design')) < 0 &&
    !location.pathname.startsWith('/ops') && !(window.BCCRelease && window.BCCRelease.production);
})();

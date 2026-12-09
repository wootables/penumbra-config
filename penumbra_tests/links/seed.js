// links: what this browser keeps before the page opens (window.__PV.ls: key -> value), after the harness's localStorage.clear() and
// before main.js. A page opened later in the same tab finds what the one before it left, and nothing is put in.
(function () {
  if (!sessionStorage.getItem('lkBoots')) {
    var ls = window.__PV.ls || {};
    Object.keys(ls).forEach(function (k) { localStorage.setItem(k, typeof ls[k] === 'string' ? ls[k] : JSON.stringify(ls[k])); });
  }
  window.__lkBoot = (parseInt(sessionStorage.getItem('lkBoots') || '0', 10) || 0) + 1;
  sessionStorage.setItem('lkBoots', String(window.__lkBoot));
})();

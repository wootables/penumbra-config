// pagerview: what this browser keeps before the page opens (window.__PV.ls), after the harness's localStorage.clear() and before
// main.js. &pvkeep=1 = a second visit: nothing is cleared and nothing is put in. What was kept as the page went away is left in
// sessionStorage.pvAtLeave: the my view chip's Reset reloads the page, and the harness clears localStorage on the way in.
(function () {
  if (!/[?&]pvkeep=1/.test(location.search)) {
    var ls = window.__PV.ls || {};
    Object.keys(ls).forEach(function (k) { localStorage.setItem(k, typeof ls[k] === 'string' ? ls[k] : JSON.stringify(ls[k])); });
  }
  // every value a script gives the Rows list, in order (window.__pvPicked): the kept pick must not even be used for the build
  window.__pvPicked = [];
  var d = Object.getOwnPropertyDescriptor(HTMLOptionElement.prototype, 'selected');
  Array.prototype.forEach.call(document.querySelectorAll('#rowsPerPageSelector option'), function (o) {
    Object.defineProperty(o, 'selected', { configurable: true, get: function () { return d.get.call(this); },
      set: function (v) { if (v && window.__pvPicked[window.__pvPicked.length - 1] !== o.value) window.__pvPicked.push(o.value); d.set.call(this, v); } });
  });
  window.__pvBoot = (parseInt(sessionStorage.getItem('pvBoots') || '0', 10) || 0) + 1;
  sessionStorage.setItem('pvBoots', String(window.__pvBoot));
  window.addEventListener('pagehide', function () {
    sessionStorage.setItem('pvAtLeave', JSON.stringify({ rows: localStorage.getItem('penumbra_report_preferences'), height: localStorage.getItem('penumbra_pref_rowExpand') }));
  });
})();

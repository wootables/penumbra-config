// mackeys: the helper alone (js/penumbra_keys.js) against tables.json, as a Mac, then as Windows. window.__T = the tables.
// Every table row is [what the app writes, what a Mac's reader gets, ...]; each result is turned a second time (a name already
// turned stays). window.__UNIT = { n: checks, red: [...] }.
(function () {
    'use strict';
    var K = window.PenumbraKeys, T = window.__T, red = [], n = 0;
    function eq(tag, got, want) { n++; got = JSON.stringify(got); want = JSON.stringify(want); if (got !== want) { red.push(tag + '  got ' + got + '  want ' + want); } }
    if (!K) { window.__UNIT = { n: 0, red: ['no PenumbraKeys'] }; return; }
    window.__PLAT = 'MacIntel';
    eq('isMac', K.isMac(), true);
    T.NAME.forEach(function (r) {
        eq('name ' + r[0], K.name(r[0]), r[1]); eq('chip ' + r[0], K.name(r[0], true), r[2]);
        eq('name twice ' + r[0], K.name(K.name(r[0])), r[1]); eq('text of a name ' + r[0], K.text(r[1], true), r[1]);
    });
    T.CAPS.forEach(function (r) { eq('caps ' + r[0], K.caps(r[0]), r[1]); });
    T.TEXT.forEach(function (r) {
        eq('text ' + r[0], K.text(r[0]), r[1]); eq('full ' + r[0], K.text(r[0], true), r[2]);
        eq('text twice ' + r[0], K.text(K.text(r[0])), r[1]); eq('full twice ' + r[0], K.text(K.text(r[0], true), true), r[2]);
    });
    T.HTML.forEach(function (r) { eq('html ' + r[0], K.html(r[0]), r[1]); eq('html full ' + r[0], K.html(r[0], true), r[2]); eq('html twice ' + r[0], K.html(K.html(r[0])), r[1]); });
    T.NOTE.forEach(function (r) { eq('note ' + r[0], K.note(r[0]), r[1]); eq('note twice ' + r[0], K.note(K.note(r[0])), r[1]); });
    T.ARIA.forEach(function (r) { eq('aria ' + r[0], K.aria(r[0]), r[1]); eq('aria twice ' + r[0], K.aria(K.aria(r[0])), r[1]); });
    var box = document.createElement('div'); document.body.appendChild(box);
    T.DOM.forEach(function (r) { box.innerHTML = r[0]; K.dom(box, true); eq('dom ' + r[0], box.innerHTML, r[1]); K.dom(box, true); eq('dom twice ' + r[0], box.innerHTML, r[1]); });
    T.SOFT.forEach(function (r) { box.innerHTML = r[0]; K.dom(box, false); eq('dom of data ' + r[0], box.innerHTML, r[1]); K.dom(box, false); eq('dom of data twice ' + r[0], box.innerHTML, r[1]); });
    eq('dom of nothing', K.dom(null, true), undefined);
    eq('text of nothing', [K.text(null), K.text(undefined) === undefined, K.text(''), K.html(null), K.name(null), K.caps(null), K.caps([])], [null, true, '', null, null, null, []]);
    ['iPhone', 'iPad', 'MacPPC'].forEach(function (p) { window.__PLAT = p; eq('isMac ' + p, K.isMac(), true); });
    // anywhere else: what came in, the same
    ['Win32', 'Linux x86_64', ''].forEach(function (p) { window.__PLAT = p; eq('isMac ' + (p || '(empty)'), K.isMac(), false); });
    window.__PLAT = 'Win32';
    T.NAME.forEach(function (r) { eq('Windows name ' + r[0], K.name(r[0]), r[0]); eq('Windows chip ' + r[0], K.name(r[0], true), r[0]); });
    T.CAPS.forEach(function (r) { eq('Windows caps ' + r[0], K.caps(r[0]), r[0]); });
    T.TEXT.forEach(function (r) { eq('Windows text ' + r[0], K.text(r[0]), r[0]); eq('Windows full ' + r[0], K.text(r[0], true), r[0]); });
    T.HTML.forEach(function (r) { eq('Windows html ' + r[0], K.html(r[0], true), r[0]); });
    T.NOTE.forEach(function (r) { eq('Windows note ' + r[0], K.note(r[0]), r[0]); });
    T.ARIA.forEach(function (r) { eq('Windows aria ' + r[0], K.aria(r[0]), r[0]); });
    T.DOM.concat(T.SOFT).forEach(function (r) { box.innerHTML = r[0]; var was = box.innerHTML; K.dom(box, true); eq('Windows dom ' + r[0], box.innerHTML, was); });
    box.parentNode.removeChild(box);
    window.__UNIT = { n: n, red: red };
})();

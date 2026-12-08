// What every places_*.js page shares: one list of checks, and the hands of a user.
window.R = [];
window.ok = function (name, cond, info) { R.push({ name: name, ok: !!cond, info: typeof info === 'string' ? info : JSON.stringify(info) }); };
window.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
window.same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
window.person = function (uid) { return window.__DIR.filter(function (p) { return p.username === uid; })[0]; };
window.q = function (sel, root) { return (root || document).querySelector(sel); };
window.qa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
// text as typing leaves it: the caret at its end, one input event
window.typeIn = function (el, text) {
    el.focus();
    el.value = text;
    el.setSelectionRange(text.length, text.length);
    el.dispatchEvent(new Event('input', { bubbles: true }));
};
// a key press; true when the page left it to the browser (a Tab that leaves the box, a comma that is typed)
window.CODE = { Enter: 13, Tab: 9, Backspace: 8, ArrowDown: 40, ArrowUp: 38, Escape: 27, ',': 188, ';': 186 };
window.press = function (el, key, o) {
    const e = new KeyboardEvent('keydown', Object.assign({ key: key, keyCode: CODE[key] || 0, which: CODE[key] || 0, bubbles: true, cancelable: true }, o || {}));
    el.dispatchEvent(e);
    return !e.defaultPrevented;
};
// a paste at the caret; when the page leaves it to the browser, what a one-line box makes of it (line breaks become spaces)
window.paste = function (el, text) {
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    if (e.defaultPrevented) { return false; }
    const v = el.value, a = el.selectionStart, b = el.selectionEnd, t = text.replace(/\r?\n/g, ' ');
    el.value = v.slice(0, a) + t + v.slice(b);
    el.setSelectionRange(a + t.length, a + t.length);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
};
// the rows of a list, and whether each is the helper's own for that person, character for character
window.drawn = function (rows, uids, o) {
    const bad = [];
    rows.forEach(function (n, i) {   // (jQuery UI gives the row itself an id and a class of its own)
        const d = document.createElement('div');
        d.innerHTML = uids[i] ? PenumbraPeople.rowHtml(person(uids[i]), o) : '';
        if (!uids[i] || !n || n.innerHTML !== d.firstChild.innerHTML || !n.classList.contains('pnb-person')) { bad.push([i, uids[i], n && n.outerHTML]); }
    });
    return rows.length === uids.length && bad.length === 0 ? '' : [rows.length, uids.length, bad.slice(0, 3)];
};
window.marks = function (root) { return qa('.pnb-pill', root).map(function (p) { return (p.getAttribute('data-email') || p.getAttribute('data-value') || p.textContent) + ':' + (p.getAttribute('data-pnb-flag') || ''); }); };
window.finish = function (fn) {
    const out = document.getElementById('out');
    fn().then(function () { out.textContent = JSON.stringify({ R: R, errs: window.__errs }); },
        function (e) { R.push({ name: 'the test run', ok: false, info: String(e && e.stack || e) }); out.textContent = JSON.stringify({ R: R, errs: window.__errs }); });
};

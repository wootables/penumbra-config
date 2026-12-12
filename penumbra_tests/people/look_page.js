// One page with everything of people on it, then every theme in turn (people_look.py).
(function () {
    var PP = window.PenumbraPeople, page = window.__PAGE, root = document.getElementById('root'), out = { text: [], pill: {}, list: {}, checks: [] };
    var P = function (uid, name, o) { var x = { value: uid + '@ncsu.edu', username: uid, name: name, dept: 'Office of Research and Innovation', title: 'Research Analyst', active: 1, kind: 'person' }; for (var k in o || {}) { x[k] = o[k]; } return x; };
    var jane = P('jdoe', 'Jane Doe'), zed = P('zed', 'Zed Gone', { active: 0 }), grp = P('cals_preaward', 'CALS Preaward', { kind: 'group' });
    PP.saw([jane, zed, grp]);
    function add(html) { var d = document.createElement('div'); d.innerHTML = html; while (d.firstChild) { root.appendChild(d.firstChild); } }
    // a box with its pills, marked by the helper itself: Jane, a likely slip, an inactive account
    function box(id, html, sel, cls, use, entry) {
        add(html);
        var el = document.getElementById(id), inp = el.querySelector('input');
        var b = PP.box({ el: el, input: inp, use: use, pill: sel, addr: use === 'access' && sel === '.access-capsule' ? PP.accessAddr : function (p) { return p.getAttribute('data-email'); }, add: function () { } });
        [['Jane Doe', 'jdoe@ncsu.edu'], ['Kim', 'kpark@ncsu.ed'], ['Zed Gone', 'zed@ncsu.edu']].forEach(function (x) {
            inp.insertAdjacentHTML('beforebegin', entry(x[0], x[1]));
            b.added(inp.previousSibling, 'picked', x[0]);
        });
        return el;
    }
    var mailPill = function (n, a) { return PP.pillHtml({ cls: 'email-capsule', attrs: { 'data-email': a, 'data-name': n }, label: n, title: n, rm: 'remove-email' }); };
    var accessPill = function (n, a) { return PP.accessPill(PP.accessEntry(n + ' <' + a + '>')); };
    var rules = ['a@partner.org', '0604', 'public', 'adminonly'].map(function (s) { return PP.accessPill(PP.accessEntry(s)); }).join('');
    var list = function (cls, li, on, o) { return [jane, zed, grp].map(function (p, i) { return li(PP.rowHtml(p, o), i === 1 ? on : '', i); }).join(''); };
    var long = 'A_TAG_WITH_A_VERY_LONG_NAME_THAT_IS_CUT_AT_THE_END_OF_ITS_PILL_XYZ';
    var boxes = {}, lists = {}, words = {};

    if (page === 'index.php') {
        boxes.to = box('emailRecipientContainer', '<div id="emailRecipientContainer" style="width:700px"><input type="text" id="emailInputReal"></div>', '.email-capsule', '', 'mail', mailPill);
        boxes.sched = box('schedEmailContainer', '<div id="schedEmailContainer" class="email-input-container" style="width:700px; border: 2px solid #ccc; padding: 3px; min-height: 32px; display: flex; flex-wrap: wrap; gap: 4px; border-radius: 3px;"><input type="text" id="schedEmailInput" class="capsule-input" style="border: none; outline: none; flex-grow: 1; padding: 4px; min-width: 60px; width: auto !important; background: transparent;"></div>', '.email-capsule', '', 'mail', mailPill);
        boxes.access = box('authAccessContainer', '<div id="authAccessContainer" class="auth-access-container" style="width:700px"><input type="text" id="authAccessInput" class="capsule-input"></div>', '.access-capsule', '', 'access', accessPill);
        boxes.access.querySelector('input').insertAdjacentHTML('beforebegin', rules);
        add('<ul id="jq" class="ui-menu ui-widget ui-widget-content ui-autocomplete ui-front pnb-people-list" style="display:block; position:static">' +
            list('', function (h, on) { return '<li class="ui-menu-item">' + h.replace('class="pnb-person"', 'class="pnb-person ui-menu-item-wrapper' + on + '"') + '</li>'; }, ' ui-state-active') + '</ul>');
        lists.jq = document.getElementById('jq');
        add('<ul id="at" class="journal-mention-dropdown" style="display:block; position:static">' + list('', function (h, on) { return '<li role="option"' + on + '>' + h + '</li>'; }, ' class="is-active"', { id: 'at' }) + '</ul>');
        lists.at = document.getElementById('at');
        add('<div id="words"><span class="journal-mention-chip is-named">Jane Doe</span> <div class="journal-note-input"><span class="journal-mention-pill">Jane Doe</span></div>' +
            '<span class="journal-mention-capsule">Jane Doe</span> <span class="journal-mention-capsule journal-mention-unauth">Jane Doe</span> <span class="journal-mention-capsule journal-mention-pending">Jane Doe</span></div>');
        words.notes = document.getElementById('words');
        add('<div id="reportTagsContainer" class="auth-access-container" style="width:700px"><div class="access-capsule report-tag" id="tag1"><span>HR_TEAM</span><span class="remove-access remove-tag" role="button">&times;</span></div>' +
            '<div class="access-capsule report-tag" id="tag2"><span>' + long + '</span><span class="remove-access remove-tag" role="button">&times;</span></div><input type="text" id="reportTagsInput"></div>');
    } else if (page === 'dashboard.php') {
        boxes.access = box('dsAuthBox', '<div class="dash-overlay"><div class="dash-panel" style="position:static"><div class="dash-field"><div class="dash-access-box" id="dsAuthBox" style="width:700px"><input type="text" id="dsAuthInput"></div></div></div></div>', '.access-capsule', '', 'access', accessPill);
        boxes.access.querySelector('input').insertAdjacentHTML('beforebegin', rules);
        boxes.access.insertAdjacentHTML('beforeend', '<div class="dash-access-results" style="position:static">' + list('', function (h, on, i) { return '<button type="button" class="dash-ac-item"' + (on ? ' id="dashOn"' : '') + '>' + h + '</button>'; }, 'on', { use: 'access' }) + '</div>');
        lists.dash = boxes.access.querySelector('.dash-access-results');
    } else if (page === 'grants_admin.php') {
        boxes.add = box('auBox', '<div class="adduser"><div class="au-box" id="auBox" style="max-width:none; width:700px"><input type="text" id="newUser"></div></div>', '.pnb-pill', '', 'access',
            function (n, a) { return PP.pillHtml({ label: n, id: a.split('@')[0], title: n, attrs: { 'data-email': a } }); });
        add('<ul class="au-list" id="auList" style="position:static">' + list('', function (h, on) { return '<li role="option"' + on + '>' + h + '</li>'; }, ' class="on"', { id: 'uid' }) + '</ul>');
        lists.add = document.getElementById('auList');
    } else if (page === 'system_notice.php') {   // (2026-12-11, whoscope) Notice & Maintenance: People, the Access List's pills with an OUC
        boxes.who = box('maintWhoBox', '<div class="nm-who"><div class="nm-who-box" id="maintWhoBox" style="width:700px"><input type="text" class="nm-who-in"></div></div>', '.access-capsule', '', 'access', accessPill);
        boxes.who.querySelector('input').insertAdjacentHTML('beforebegin', PP.accessPill(PP.accessEntry('1401')));
        boxes.who.parentNode.insertAdjacentHTML('beforeend', '<ul class="au-list" id="nmList" style="position:static">' + list('', function (h, on) { return '<li role="option"' + on + '>' + h + '</li>'; }, ' class="on"', { id: 'uid', use: 'access' }) + '</ul>');
        lists.who = document.getElementById('nmList');
    } else {
        add('<div class="results" id="res">' + list('', function (h) { return '<label class="hit person"><input type="checkbox">' + h + '</label>'; }, '', { id: 'uid' }) + '</div>');
        lists.tags = document.getElementById('res');
    }

    // ---- measuring
    var cv = document.createElement('canvas'); cv.width = cv.height = 1;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    function rgba(c) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); var d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    function over(f, b) { var a = f[3] + b[3] * (1 - f[3]); return a ? [0, 1, 2].map(function (i) { return (f[i] * f[3] + b[i] * b[3] * (1 - f[3])) / a; }).concat([a]) : [0, 0, 0, 0]; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
    function hex(c) { return '#' + [0, 1, 2].map(function (i) { return Math.round(c[i]).toString(16).padStart(2, '0'); }).join(''); }
    function measure(theme, what, part, el) {
        if (!el) { out.text.push({ theme: theme, what: what, part: part, r: 0, fg: 'missing', bg: '' }); return; }
        var b = [0, 0, 0, 0], n;
        for (n = el; n && n.nodeType === 1 && b[3] < 0.999; n = n.parentElement) { b = over(b, rgba(getComputedStyle(n).backgroundColor)); }
        b = over(b, [255, 255, 255, 1]);
        var f = over(rgba(getComputedStyle(el).color), b), x = lum(f), y = lum(b);
        out.text.push({ theme: theme, what: what, part: part, r: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), fg: hex(f), bg: hex(b) });
    }
    var KEEP = ['backgroundColor', 'color', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderTopLeftRadius', 'paddingLeft', 'paddingTop', 'fontSize', 'fontWeight', 'boxShadow', 'opacity', 'cursor'];
    function look(p) { var c = getComputedStyle(p), x = getComputedStyle(p.querySelector('.pnb-pill-x')); return KEEP.map(function (k) { return c[k]; }).concat(['x', x.color, x.fontSize, x.fontWeight, x.marginTop, x.marginLeft, x.paddingLeft, x.borderTopWidth, x.backgroundColor, x.lineHeight]).join(' | '); }
    var tall = [], wide = [], fix = [], framed = [], belled = [], size = {}, font = [], follow = [], mouse = [], ring = [];
    // a list of suggestions: its panel, a row of it and the row you are on (jQuery UI's rows are the helper's own element, the others' are around it)
    var PANEL = ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopStyle', 'borderTopLeftRadius', 'paddingTop', 'paddingLeft', 'boxShadow'];
    var ROW = ['backgroundColor', 'color', 'borderTopWidth', 'borderTopLeftRadius', 'paddingTop', 'paddingLeft', 'marginTop', 'boxShadow', 'cursor'];
    function css(e, keys) { var c = getComputedStyle(e); return keys.map(function (k) { return c[k]; }).join(' '); }
    function rowOf(p) { return p.classList.contains('ui-menu-item-wrapper') ? p : p.parentElement; }
    function inks(p) { return ['name', 'id', 'off', 'more'].map(function (x) { var e = p.querySelector('.pnb-person-' + x); return e ? getComputedStyle(e).color : '-'; }).join(' '); }
    // the mouse cannot be moved here: the rules for the row under it, once more with a class in the place of :hover
    var hovers = 0;
    if (lists.dash || lists.tags) {
        Array.prototype.forEach.call(document.styleSheets, function (s) {
            Array.prototype.slice.call(s.cssRules).forEach(function (r) {
                if (r.selectorText && (r.selectorText.indexOf('.dash-ac-item:hover') !== -1 || r.selectorText.indexOf('.hit:hover') !== -1)) { s.insertRule(r.cssText.replace(/:hover/g, '.hv'), s.cssRules.length); hovers++; }
            });
        });
    }
    if (window.__HC) {   // Windows high contrast (people_look.py) draws no fills of a page's own: the row you are on has the system's pair
        var hc = [], sys = document.createElement('div');
        sys.style.cssText = 'forced-color-adjust: none; background: Highlight; color: HighlightText';
        root.appendChild(sys);
        window.__THEMES.forEach(function (t) {
            document.body.className = (window.__BODY + ' ' + t.id + (t.dark ? ' is-dark' : '') + (t.modern ? ' registry-theme' : '')).trim();
            Object.keys(lists).forEach(function (k) {
                if (k === 'dash') { document.getElementById('dashOn').focus(); }
                var rows = lists[k].querySelectorAll('.pnb-person'), fill = css(sys, ['backgroundColor']), ink = css(sys, ['color']), is = css(rowOf(rows[1]), ['backgroundColor']) + ' ' + inks(rows[1]);
                if (is !== [fill, ink, ink, ink, ink].join(' ') || css(rowOf(rows[0]), ['backgroundColor']) === fill || css(rowOf(rows[1]), ['forcedColorAdjust']) !== 'none') {   // (not none: the browser paints a plate in the page's colour behind the words)
                    hc.push(t.id + ' ' + k + ': ' + is + ', not ' + fill + ' ' + ink); }
            });
        });
        out.checks.push(['high contrast: the row you are on has the system\'s own pair', matchMedia('(forced-colors: active)').matches && Object.keys(lists).length > 0 && !hc.length, hc.slice(0, 4)]);
        document.getElementById('out').textContent = JSON.stringify(out);
        return;
    }

    window.__THEMES.forEach(function (t) {
        document.body.className = (window.__BODY + ' ' + t.id + (t.dark ? ' is-dark' : '') + (t.modern ? ' registry-theme' : '')).trim();
        document.body.setAttribute('data-theme', t.id);
        Object.keys(boxes).forEach(function (k) {
            var ps = Array.prototype.slice.call(boxes[k].querySelectorAll('.pnb-pill'));
            ps.forEach(function (p) {
                var what = 'pill in ' + k + ' (' + (p.getAttribute('data-type') || 'person') + (p.getAttribute('data-pnb-flag') ? ', ' + p.getAttribute('data-pnb-flag') : '') + ')';
                measure(t.id, what, 'name', p.querySelector('.pnb-pill-name'));
                measure(t.id, what, 'x', p.querySelector('.pnb-pill-x'));
                if (p.querySelector('.pnb-pill-id')) { measure(t.id, what, 'Unity ID', p.querySelector('.pnb-pill-id')); }
                if (p.getAttribute('data-pnb-flag')) { measure(t.id, what, 'sign', p.querySelector('.pnb-pill-ico')); }
                if (p.getAttribute('data-pnb-flag') === 'typo') { measure(t.id, what, 'Did you mean', p.querySelector('.pnb-pill-fix')); if (getComputedStyle(p.querySelector('.pnb-pill-fix')).textDecorationLine !== 'underline') { fix.push(t.id); } }
                var h = p.getBoundingClientRect().height;
                if (h < 20 || h > 23) { tall.push(t.id + ' ' + what + ' ' + h); }
            });
            if (k === 'sched') {   // recipients who opted out (main.js, _schedApplySuppressionFlags): Jane, and a marked one
                [ps[0], ps[2]].forEach(function (p, i) {
                    var h0 = p.getBoundingClientRect().height, c0 = getComputedStyle(p).backgroundColor, bell = document.createElement('button'), c, b;
                    bell.type = 'button'; bell.className = 'capsule-suppress-badge'; bell.textContent = String.fromCodePoint(128277);
                    p.appendChild(bell); p.classList.add('capsule-suppressed');
                    c = getComputedStyle(p); b = getComputedStyle(bell);
                    measure(t.id, 'opted out' + (i ? ', marked' : ''), 'name', p.querySelector('.pnb-pill-name'));
                    measure(t.id, 'opted out' + (i ? ', marked' : ''), 'x', p.querySelector('.pnb-pill-x'));
                    if (Math.abs(p.getBoundingClientRect().height - h0) > .5) { belled.push(t.id + ' ' + p.getBoundingClientRect().height + ', was ' + h0); }
                    if (c.opacity !== '1' || c.borderTopStyle !== 'dashed' || c.backgroundColor === c0) { belled.push(t.id + ' looks like the others, or is faded: ' + [c.opacity, c.borderTopStyle, c.backgroundColor]); }
                    if (parseFloat(b.borderTopWidth) || rgba(b.backgroundColor)[3] > 0 || b.boxShadow !== 'none') { belled.push(t.id + ' the bell has a frame: ' + [b.borderTopWidth, b.backgroundColor, b.boxShadow]); }
                    bell.remove(); p.classList.remove('capsule-suppressed');
                });
            }
            var ic = getComputedStyle(boxes[k].querySelector('input'));
            measure(t.id, 'typed in ' + k, 'text', boxes[k].querySelector('input'));
            if ((parseFloat(ic.borderTopWidth) && ic.borderTopStyle !== 'none' && rgba(ic.borderTopColor)[3] > 0) || rgba(ic.backgroundColor)[3] > 0 || ic.boxShadow !== 'none') { framed.push(t.id + ' ' + k + ' ' + [ic.borderTopWidth, ic.borderTopColor, ic.backgroundColor, ic.boxShadow === 'none' ? '' : 'shadow'].join(' ')); }
            (out.pill[k] = out.pill[k] || {})[t.id] = look(ps[0]);
            (out.pill[k + ', marked'] = out.pill[k + ', marked'] || {})[t.id] = look(ps[2]);
        });
        Object.keys(lists).forEach(function (k) {
            if (k === 'dash') { document.getElementById('dashOn').focus(); }   // its highlighted row is the one with the keyboard focus
            var rows = Array.prototype.slice.call(lists[k].querySelectorAll('.pnb-person'));
            if (k === 'tags') { rowOf(rows[1]).classList.add('hv'); }   // a checklist: the mouse tints a row
            rows.forEach(function (r, i) {
                var what = (i !== 1 ? 'list: ' : k === 'tags' ? 'list, under the mouse: ' : 'list, highlighted: ') + k;
                measure(t.id, what, 'name', r.querySelector('.pnb-person-name'));
                measure(t.id, what, 'address', r.querySelector('.pnb-person-id'));
                measure(t.id, what, 'department', r.querySelector('.pnb-person-more'));
                if (i === 1) { measure(t.id, what, 'inactive', r.querySelector('.pnb-person-off')); }
            });
            var at = rows[1], bg = function (e) { var b = [0, 0, 0, 0]; for (; e && e !== lists[k].parentElement; e = e.parentElement) { b = over(b, rgba(getComputedStyle(e).backgroundColor)); } return hex(b); };
            if (bg(at) === bg(rows[0])) { wide.push(t.id + ' ' + k + ': the highlighted row looks like the others'); }
            if (k !== 'tags') {
                (out.list[k] = out.list[k] || {})[t.id] = [css(lists[k], PANEL), css(rowOf(rows[0]), ROW), inks(rows[0]), css(rowOf(at), ROW), inks(at)].join(' | ');
                // the two variables are the highlight of every list, whatever the theme has for jQuery UI's
                document.body.style.setProperty('--pnb-list-on', 'rgb(1, 2, 3)');
                document.body.style.setProperty('--pnb-list-on-ink', 'rgb(250, 251, 252)');
                var is = css(rowOf(at), ['backgroundColor', 'color']) + ' ' + inks(at), ink = ' rgb(250, 251, 252)';
                if (is !== 'rgb(1, 2, 3)' + ink + ink + ink + ink + ink) { follow.push(t.id + ' ' + k + ': ' + is); }
                document.body.style.removeProperty('--pnb-list-on');
                document.body.style.removeProperty('--pnb-list-on-ink');
            }
            if (k === 'dash') {   // its rows are buttons: the one with the focus is highlighted, or else the one under the mouse
                var on = css(rowOf(at), ROW), third = rowOf(rows[2]), plain = css(third, ROW), o = getComputedStyle(rowOf(at));
                if (parseFloat(o.outlineOffset) > -2 || o.outlineStyle === 'none' || o.outlineColor !== o.color) { ring.push(t.id + ' ' + css(rowOf(at), ['outlineOffset', 'outlineStyle', 'outlineColor', 'color'])); }
                third.classList.add('hv');
                if (css(third, ROW) !== plain) { mouse.push(t.id + ': the focus is on one row and the mouse highlights another'); }
                rowOf(at).blur();
                if (css(rowOf(at), ROW) !== plain) { mouse.push(t.id + ': a row stays highlighted'); }
                if (css(third, ROW) !== on) { mouse.push(t.id + ': ' + css(third, ROW) + ', not ' + on); }
                third.classList.remove('hv');
            }
            if (getComputedStyle(rows[0]).fontFamily !== getComputedStyle(document.body).fontFamily) { font.push(t.id + ' ' + k + ': ' + getComputedStyle(rows[0]).fontFamily); }
            size[k] = getComputedStyle(rows[0]).fontSize;
        });
        Object.keys(words).forEach(function (k) {
            Array.prototype.forEach.call(words[k].querySelectorAll('span'), function (s) { measure(t.id, 'in a note: ' + s.className, 'name', s); });
        });
        if (page === 'index.php') {
            var a = document.getElementById('tag1').getBoundingClientRect(), b = document.getElementById('tag2').getBoundingClientRect();
            if (Math.abs(b.width - 298) > 1 && Math.abs(b.width - 280) > 1 || Math.abs(a.height - b.height) > .5) { wide.push(t.id + ' tag ' + Math.round(b.width) + 'x' + b.height + ' beside ' + a.height); }
        }
    });
    // a box's text field can be taller than a pill on the same line (the Scheduler's is)
    var beside = [];
    Object.keys(boxes).forEach(function (k) {
        var ps = Array.prototype.slice.call(boxes[k].querySelectorAll('.pnb-pill')), inp = boxes[k].querySelector('input'), was = ps[0].getBoundingClientRect().height;
        ps.slice(1).forEach(function (p) { p.style.display = 'none'; });
        inp.style.minHeight = '40px';
        var r = ps[0].getBoundingClientRect(), i = inp.getBoundingClientRect();
        if (i.height < 40 || i.top > r.bottom || Math.abs(r.height - was) > .5) { beside.push(k + ': ' + r.height + ', was ' + was + ', beside ' + i.height); }
        ps.slice(1).forEach(function (p) { p.style.display = ''; });
        inp.style.minHeight = '';
    });
    if (Object.keys(boxes).length) {
        out.checks.push(['a pill keeps its height beside a taller text box', !beside.length, beside]);
        out.checks.push(['the text box among the pills has no frame and no colour of its own', !framed.length, framed]);
        out.checks.push(['a pill is one line high: 21 px, 22 in the admin tools (their own font)', tall.length === 0, tall.slice(0, 6)]);
        out.checks.push(['"Did you mean" is underlined, as a link is', fix.length === 0, fix]);
        if (boxes.sched) { out.checks.push(['a recipient who opted out: hollow and dashed, never faded; the bell has no frame and leaves the pill its height', !belled.length, belled.slice(0, 6)]); }
    }
    out.checks.push([page === 'index.php' ? 'a highlighted row stands out; a tag keeps its width and its one line' : page === 'tags_admin.php' ? 'the row under the mouse stands out' : 'a highlighted row stands out', wide.length === 0 && (hovers > 0 || page !== 'tags_admin.php'), wide.slice(0, 6)]);
    out.checks.push(['the rows have the page\'s own font, as the pills have', !font.length, font.slice(0, 4)]);
    if (page !== 'tags_admin.php') { out.checks.push(['--pnb-list-on and --pnb-list-on-ink are the highlight of every list, in every theme', !follow.length, follow.slice(0, 6)]); }
    if (lists.dash) {
        out.checks.push(['the mouse highlights a row as the keyboard does, and only one row is', hovers > 0 && !mouse.length, [hovers].concat(mouse.slice(0, 4))]);
        out.checks.push(['the keyboard\'s ring is inside the row, in its ink', !ring.length, ring.slice(0, 4)]);
    }
    out.checks.push(['the size of the rows\' text: 11px on the report page, 12px elsewhere', Object.keys(size).every(function (k) { return size[k] === (page === 'index.php' ? '11px' : '12px'); }), size]);
    document.getElementById('out').textContent = JSON.stringify(out);
})();

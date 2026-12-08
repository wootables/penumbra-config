/* bulkset suite, the look (2026-12-07, bulksync): the real dialog over the report page's own stylesheets. look.py builds the page.
 * __go(step) puts the dialog into one of STEPS; __read(themes) measures every text of it in every theme; __wide() what is cut off. */
(function () {
    'use strict';
    var $ = window.jQuery;
    var PEOPLE = [
        { value: 'jdoe@ncsu.edu', username: 'jdoe', name: 'Jane Doe', dept: 'Physics', title: 'Professor', active: 1 },
        { value: 'zed@ncsu.edu', username: 'zed', name: 'Zed Gone', dept: 'Chemistry', title: '', active: 0 }
    ];
    var LONG = 'Contact: the office of sponsored programs, the office of research, the college research offices, '.repeat(3) + 'call Ann Lee.';
    function report(id, sid, title, state, o) {
        var s = { query: 'SELECT 1 FROM DUAL', reportTitle: title, reportSubtitle: LONG, theme: 'theme-default', density: 'standard', rowsPerPage: '100', viewOptions: {} };
        return $.extend({ id: id, short_id: sid, title: title, owner_id: 'jdoe', authorized: 'jdoe,06', updated_at: '2026-12-07 09:00:00.123456',
            state_data: JSON.stringify($.extend(s, state || {})), tags: ['CVM'], encrypted: false, snaps: 2, enc_snaps: 0, tasks: 0, pw_tasks: 0 }, o || {});
    }
    var REPORTS = [
        report(11, 'awards26', 'Awards by College and Department FY26', { noLimit: true, viewOptions: { hidePagination: true } }),
        report(12, 'prop26', 'Proposals FY26', {}, { authorized: 'public' }),
        report(13, 'done', 'A report that has it already', { reportSubtitle: '', density: 'compact', rowsPerPage: '500', viewOptions: { hideWatermark: true } }, { authorized: 'jdoe,kpark@ncsu.ed,zed@ncsu.edu', tags: ['CVM', 'NIH'] }),
        report(14, 'locked', 'A protected report', {}, { encrypted: true, state_data: JSON.stringify({ encrypted: true, content: 'PENUMBRA_GCM::AAAA' }) })
    ];
    $.ajax = function (q) {
        var d = $.Deferred(), p = d.promise();
        var body = q.url === 'get_email_recipients.php' ? q.data : JSON.parse(q.data || '{}');
        setTimeout(function () {
            if (q.url === 'get_email_recipients.php') {
                if (body.term) { q.success(PEOPLE.filter(function (x) { return x.name.toLowerCase().indexOf(body.term.toLowerCase()) >= 0; })); }
                else { q.success({ ok: true, people: PEOPLE.filter(function (x) { return body.who.split(',').indexOf(x.value) >= 0; }) }); }
            } else if (q.url === 'bulk_settings_read.php') {
                d.resolve({ status: 'success', missing: [99], scan: { snaps: true, tasks: true }, themes: [{ id: 'theme-default', label: 'Default Light' }, { id: 'theme-dark-blue', label: 'Dark Blue' }],
                    vocabulary: ['CVM', 'NIH'], tag_holders: { NIH: ['kwong'] }, reports: REPORTS });
            } else if (body.short_id === 'awards26') { d.resolve({ success: true, history_logged: false }); }
            else { d.reject({ status: 409, responseJSON: { conflict: true, updated_by: 'kwong', updated_when: '9:14 AM' } }); }
        }, 5);
        return p;
    };
    function until(f) { return new Promise(function (res, rej) { var t = Date.now(); (function go() { if (f()) { res(); } else if (Date.now() - t > 8000) { rej(new Error('waited for ' + f)); } else { setTimeout(go, 15); } })(); }); }
    function mode(f, v) { $('.pbs-mode[data-field="' + f + '"]').val(v).trigger('change'); }
    function names(text) { var i = $('.pbs-access-items')[0]; i.focus(); i.value = text; $(i).trigger('blur'); }
    async function open() {
        $('.pbs-cancel-btn, .pbs-close-btn').filter(':visible').first().trigger('click');
        window.PenumbraBulkSet.open({ targets: REPORTS.map(function (r) { return { numericId: r.id }; }) });
        await until(function () { return $('.pbs-step-edit').length; });
    }

    var STEPS = {
        // every field set, with all its parts, and an error in the bar
        edit: async function () {
            await open();
            $('.pbs-mode').each(function () { $(this).val($(this).find('option').eq(1).val()).trigger('change'); });
            mode('access', 'replace');
            names('kpark@ncsu.ed, zed@ncsu.edu, pat@x.org, public, kwong');
            $('.pbs-tags-items').val('NIH');
            $('.pbs-preview-btn').trigger('click');   // refused: REPLACE is not typed
            await until(function () { return $('.pbs-status.is-err').is(':visible') && $('.access-capsule[data-pnb-flag]').length === 2; });
        },
        // nothing set: the plain form
        plain: open,
        list: async function () {
            await open();
            mode('access', 'remove');
            $('.pbs-access').trigger('click');
            await until(function () { return $('.ui-autocomplete li').is(':visible'); });
            $('.pbs-access-items').autocomplete('instance').menu.next();
        },
        preview: async function () {
            await open();
            mode('access', 'add');
            names('kpark@ncsu.ed, zed@ncsu.edu');
            mode('tags', 'add'); $('.pbs-tags-items').val('NIH');
            mode('subtitle', 'replace'); $('.pbs-row[data-row="subtitle"] .pbs-find').val('Ann Lee'); $('.pbs-row[data-row="subtitle"] .pbs-repl').val('Bo Kim');
            mode('density', 'set'); $('.pbs-row[data-row="density"] .pbs-value').val('compact');
            mode('rowsPerPage', 'set'); $('.pbs-row[data-row="rowsPerPage"] .pbs-value').val('500');
            mode('rowLimit', 'on');
            mode('view:hideWatermark', 'off');
            $('.pbs-preview-btn').trigger('click');
            await until(function () { return $('.pbs-step-preview').is(':visible') && /mistyped and 1 account is inactive/.test($('.pbs-step-preview .pbs-notes').text()); });   // the directory has answered
        },
        done: async function () {
            await STEPS.preview();
            window.penumbra_vars = { reportVersion: { id: 'awards26' } };
            $('.pbs-apply-btn').trigger('click');
            await until(function () { return $('.pbs-step-done .pbs-summary').is(':visible'); });
        }
    };
    window.__steps = Object.keys(STEPS);
    window.__go = function (s) { return STEPS[s]().then(function () { return 'ok'; }, function (e) { return String(e && e.stack || e); }); };

    // ---- measuring
    var cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    function rgba(c) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); var d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    function over(f, b) { var a = f[3] + b[3] * (1 - f[3]); return a ? [0, 1, 2].map(function (i) { return (f[i] * f[3] + b[i] * b[3] * (1 - f[3])) / a; }).concat([a]) : [0, 0, 0, 0]; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
    function hex(c) { return '#' + [0, 1, 2].map(function (i) { return Math.round(c[i]).toString(16).padStart(2, '0'); }).join(''); }
    // the layers of a background value, which commas part (not those inside a gradient)
    function layers(v) { var out = [''], deep = 0; v.split('').forEach(function (c) { deep += c === '(' ? 1 : c === ')' ? -1 : 0; if (c === ',' && !deep) { out.push(''); } else { out[out.length - 1] += c; } }); return out.map($.trim); }
    // What is under an element: the colours of its fill, over what shows through. Most themes paint a table's heading with a gradient;
    // a layer with a size of its own is a line or an edge (Folio's), not the fill.
    function fills(el) {
        var cs = getComputedStyle(el), stops = [rgba(cs.backgroundColor)], size = layers(cs.backgroundSize);
        layers(cs.backgroundImage).forEach(function (x, i) {
            if (!/gradient/.test(x) || !/^(auto|100% 100%|cover)$/.test(size[i % size.length])) { return; }
            stops = [].concat.apply([], (x.match(/(?:rgba?|color|oklab|oklch|hsla?)\([^()]*\)/g) || []).map(function (c) { return stops.map(function (u) { return over(rgba(c), u); }); }));
        });
        var under = stops.every(function (c) { return c[3] > 0.999; }) ? null : (el.parentElement ? fills(el.parentElement) : [[255, 255, 255, 1]]);
        return under ? [].concat.apply([], stops.map(function (c) { return under.map(function (u) { return over(c, u); }); })) : stops;
    }
    function ratio(el, color) {
        return fills(el).map(function (b) {
            var f = over(rgba(color), b), x = lum(f), y = lum(b);
            return { r: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), fg: hex(f), bg: hex(b) };
        }).reduce(function (a, b) { return b.r < a.r ? b : a; });
    }
    function seen(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
    // the texts on screen, one of each kind; the app's own buttons are checked elsewhere
    function texts() {
        var out = [], had = {}, w = document.createTreeWalker(document.querySelector('.pbs-overlay'), NodeFilter.SHOW_TEXT), n;
        var add = function (el, what, pseudo) { if (!had[what] && seen(el)) { had[what] = 1; out.push({ el: el, what: what, pseudo: pseudo }); } };
        var name = function (el) { return el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).trim().replace(/\s+/g, '.') : ''); };
        while ((n = w.nextNode())) {
            var el = n.parentElement;
            if (!n.nodeValue.trim() || el.closest('.pnb-btn, select, .sr-only, .ui-helper-hidden-accessible')) { continue; }
            var row = el.closest('.pbs-row');
            add(el, name(el) + ' in ' + name(el.parentElement) + (row && row.classList.contains('is-set') ? ' (set)' : '') + (el.closest('.ui-state-active') ? ' (the row you are on)' : ''));
        }
        $('.pbs-overlay').find('select, input').each(function () {
            add(this, name(this));
            if (this.placeholder && !this.value) { add(this, name(this) + ' placeholder', '::placeholder'); }
        });
        return out;
    }
    // as main.js applyTheme does it: Default Light has no class of its own
    window.__theme = function (t) {
        document.body.className = ['admin-view', t.id === 'theme-default' ? '' : t.id, t.dark ? 'is-dark' : '', t.modern ? 'registry-theme' : ''].filter(Boolean).join(' ');
        document.body.setAttribute('data-theme', t.id);
    };
    window.__read = function (themes) {
        var out = [], list = texts();
        themes.forEach(function (t) {
            window.__theme(t);
            list.forEach(function (x) { out.push($.extend({ theme: t.id, what: x.what, text: $.trim($(x.el).text()).slice(0, 40) }, ratio(x.el, getComputedStyle(x.el, x.pseudo || null).color))); });
        });
        return out;
    };
    // what runs out of its box at this width: the dialog itself, its body, a control, a table cell
    window.__wide = function () {
        var out = [], d = document.querySelector('.pbs-dlg'), w = document.documentElement.clientWidth;
        $(d).find('*').addBack().each(function () {
            if (!seen(this) || $(this).is('.sr-only')) { return; }
            var r = this.getBoundingClientRect(), cs = getComputedStyle(this);
            if (r.right > w + 1 || r.left < -1) { out.push('off the screen: ' + this.className + ' ' + Math.round(r.right) + ' of ' + w); }
            if (this.scrollWidth > this.clientWidth + 1 && this.clientWidth && cs.overflowX !== 'visible' && !$(this).is('input, select')) { out.push('cut: ' + this.className + ' ' + this.scrollWidth + ' in ' + this.clientWidth); }
        });
        return out.slice(0, 8);
    };
})();

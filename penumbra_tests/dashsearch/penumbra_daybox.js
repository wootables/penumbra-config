/**
 * penumbra_daybox.js - a day typed as on paper (2026-12-25, daybox2; the first of it, daybox, was in main.js the day before)
 *
 * In the browser's own date box a slash counts for nothing: 1/15/2027 typed there was November 5, 2027, without a word, and a date-and-time box
 * took it for no date at all. So a day is typed into a TEXT box here, with the browser's calendar on the button at its end. A box that is left
 * shows the day it took, or is ringed and says why it took none. Never use <input type="date"> or "datetime-local" for a day people type.
 *
 * It needs neither jQuery nor main.js: index.php loads it before main.js, and the dashboards, Metrics, Health, Notice & Maintenance and By email
 * load it too. Its look is in css/main.css (.pnb-day).
 *
 * window.Penumbra.dayBox
 *   dress(el, o)    a date box that stands in the page, or that a script made, becomes one of these. It stays the same element: its id, name, label
 *                   and listeners are kept. It goes into a span (.pnb-day) with its button; that span is returned: what a page shows or puts in its
 *                   place. A datetime-local box takes a day and a time (1/15/2027 6:00 PM). Until it is dressed it is the browser's own: do it in a
 *                   script right behind the box, this file in the head, or before the box is shown. A box with data-say (the id that is `say` below)
 *                   needs no call where this file comes behind it, as with `defer`: it is dressed as this file runs. A page with a big table wants
 *                   that: a text box that goes in later makes the browser's autofill read all of the page again (0.1 to 0.2 s for 24,000 rows)
 *   box(o)          the same as text, for a page that builds its HTML. o also: cls, its classes; attrs, more of its own attributes, escaped;
 *                   v, its day; tip; off, switched off; time, a day and a time
 *                   both: o = { name: for the button, else the box's own (its aria-label or label); say: the id of the element that tells why a text
 *                   was refused; first, last: the first and the last year it takes (1900, 2100) }. Its min, max and step hold for the calendar only.
 *   get(el)         its day ('2027-01-15'; with a time '2027-01-15T18:00'), or ''. Of any other box: its value
 *   set(el, v)      v: a day as get() gives it, or what was typed
 *   half(el)        what is typed in it when that is no day, or ''
 *   wrong(list)     the first of these boxes with such a text, ringed: { el, message }; null when all is well
 *   enter(el, opt)  the reader put into it (or into any other control), its text selected, as Tab does: what they type takes its place
 *   name(el)        what a box is called in what is said about it
 *   calm(run)       runs this now; while a mouse button is down, once that is up and its click is through. A box is left by the press on something
 *                   else, and its 'change' comes then: what a page takes away or adds at once would move the button that is pressed away under it.
 *                   For the look of a page only: what a click reads has to be right at once
 *   html(name, cls, v, o)   a field of a journal's row (.journal-docrow), its label in front
 * For the save scripts' cells (penumbra_rowsave.js), which have a look of their own:
 *   read(s, last, first)   the day in a text, or ''        text(day)     a day as it is shown        why(name, s, last, or)   what is wrong with s
 *   button(name, cls, attrs)   for the calendar            open(el, at)   opens it for the box el; at: the positioned box round el
 *
 * A box sends 'input' and 'change' as any text box does, and both after a pick in the calendar (their detail is 'calendar' then). What a form sends
 * for it, or new FormData(form) reads, is the day.
 */
(function () {
    'use strict';
    var P = window.Penumbra = window.Penumbra || {};
    var PICKER = 'showPicker' in HTMLInputElement.prototype;
    var CAL = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M2 3.5h12V14H2zM2 7h12M5 1.5V5M11 1.5V5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

    function esc(s) {
        return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
    }
    function two(n) { return ('0' + n).slice(-2); }

    /* ------------------------------------------------------------------------------------------------------- reading a text */

    /** The day d of month m of year y as 'YYYY-MM-DD', or '' when no calendar has it or the year is not one of first .. last. */
    function day(y, m, d, first, last) {
        var t = new Date(0);
        t.setUTCFullYear(y, m - 1, d);
        return y >= (first || 1900) && y <= (last || 2100) && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? ('000' + y).slice(-4) + '-' + two(m) + '-' + two(d) : '';
    }
    function month(w) {
        for (var i = 0; i < 12; i++) { if (w.length > 2 && MONTHS[i].indexOf(w.toLowerCase()) === 0) { return i + 1; } }
        return 0;
    }
    function taken(s, last, first) {
        var H = P.journalHost, m, t;
        s = String(s).trim();
        if ((m = /^(\d{1,2})([\/-])(\d{1,2})\2(\d{4})$/.exec(s))) { return day(+m[4], +m[1], +m[3], first, last); }                          // 1/15/2027, 01-15-2027
        if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) { return day(+m[1], +m[2], +m[3], first, last); }                                  // 2027-01-15
        if ((m = /^(0[1-9]|1[0-2])([0-2]\d|3[01])((?:19|20)\d\d)$/.exec(s))) { return day(+m[3], +m[1], +m[2], first, last); }                // 01152027
        if ((m = /^([a-z]+)\.? +(\d{1,2}),? +(\d{4})$/i.exec(s)) && month(m[1])) { return day(+m[3], month(m[1]), +m[2], first, last); }      // January 15, 2027
        if ((m = /^(\d{1,2})[ -]([a-z]+)[ -](\d{4})$/i.exec(s)) && month(m[2])) { return day(+m[3], month(m[2]), +m[1], first, last); }       // 15-JAN-2027
        if ((m = /^(?:today *(?:([+-]) *(\d{1,4}))?|(yesterday)|(tomorrow))$/i.exec(s))) {
            t = new Date();
            t.setDate(t.getDate() + (m[3] ? -1 : m[4] ? 1 : +((m[1] || '') + (m[2] || 0))));
            return day(t.getFullYear(), t.getMonth() + 1, t.getDate(), first, last);
        }
        return H && H.resolveDate ? H.resolveDate(s, last) || '' : '';   // on a report's page, what a date column takes too: next friday, last day of this month
    }
    // The century was guessed: the year is not there in full, nor is the day said in words (today, next friday)
    var MONTH = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/gi;
    function guessed(s, d) { return !!d && String(s).indexOf(d.slice(0, 4)) === -1 && !/[a-z]{4}|now|ago/i.test(String(s).replace(MONTH, '')); }
    function read(s, last, first) { var d = taken(s, last, first); return guessed(s, d) ? '' : d; }
    /** The text of a box for a day and a time: { day: its day's part, at: 'HH:MM'; '' no time in it, '?' it could be morning or evening, null no time of a clock }. */
    function parts(s) {
        var m = /^(.*?\S)(?:T|,? +(?:at +)?)(\d{1,2})(?::(\d\d)(?::\d\d)?)? *(?:([ap])\.?(?:m\.?)?)?$/i.exec(String(s).trim()), h;
        if (!m || !(m[3] || m[4])) { return { day: String(s), at: '' }; }
        h = +m[2];
        if (+m[3] > 59 || (m[4] ? h < 1 || h > 12 : h > 23)) { return { day: m[1], at: null }; }
        if (!m[4] && h > 0 && h < 13 && !(/^\d{4}-/.test(m[1]) && m[2].length === 2)) { return { day: m[1], at: '?' }; }
        if (m[4]) { h = h % 12 + (/p/i.test(m[4]) ? 12 : 0); }
        return { day: m[1], at: two(h) + ':' + (m[3] || '00') };
    }
    function readTime(s, last, first) {
        var p = parts(s), d = p.at && p.at !== '?' ? read(p.day, last, first) : '';
        return d && d + 'T' + p.at;
    }
    /** A day as it is shown: 01/15/2027, with its time 01/15/2027 6:00 PM. Any other text as it is. */
    function text(v) {
        return String(v || '').replace(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::\d\d)?)?$/, function (all, y, m, d, h, n) {
            return m + '/' + d + '/' + y + (h ? ' ' + (h % 12 || 12) + ':' + n + (h < 12 ? ' AM' : ' PM') : '');
        });
    }
    function noYear(s, last, first) { return guessed(s, taken(s, last, first)) || /^\d?\d([\/-])\d?\d\1\d\d$/.test(s); }
    var IN_FULL = 'type the year in full, with four digits.';
    function why(name, s, last, or, first) {
        return name + ': ' + (noYear(s, last, first) ? IN_FULL : '\u201c' + s + '\u201d is not a date' + (first && first < 1900 ? '' : ' from 1900 ' + (last > 2100 ? 'on' : 'to 2100'))
            + '. Type month/day/year, such as 1/15/2027' + (or || '') + '.');
    }
    function whyTime(name, s, last, or, first) {
        var p = parts(s), d = String(p.day).trim();
        if (noYear(d, last, first)) { return name + ': ' + IN_FULL; }
        if (read(d, last, first) && p.at === '') { return name + ': add the time, such as ' + d + ' 6:00 PM.'; }
        if (read(d, last, first) && p.at === '?') { return name + ': say AM or PM, such as ' + d + ' 6:00 PM.'; }
        return name + ': \u201c' + s + '\u201d is not a date and a time. Type them like 1/15/2027 6:00 PM' + (or || '') + '.';
    }

    /* ------------------------------------------------------------------------------------------------------------- the boxes */

    function is(el) { return !!el && el.classList.contains('pnb-day-in'); }
    function timed(el) { return el.getAttribute('data-day') === 'time'; }
    function lastOf(el) { return +el.getAttribute('data-last') || 2100; }
    function firstOf(el) { return +el.getAttribute('data-first') || 1900; }
    function name(el) {
        var lb = (el.labels && el.labels[0]) || el.closest('label'), t = '';
        if (lb) {
            lb = lb.cloneNode(true);
            Array.prototype.forEach.call(lb.querySelectorAll('[aria-hidden="true"]'), function (x) { x.parentNode.removeChild(x); });   // the star of a required field
            t = (lb.querySelector('span:not(.pnb-day)') || lb).textContent;
        }
        return String(el.getAttribute('aria-label') || t).replace(/\s*\(.*$/, '').trim();   // as far as a bracket: Ends at (required)
    }
    function called(el) { var n = name(el); return n ? '\u201c' + n + '\u201d' : 'A box'; }
    function dayIn(el) { return (timed(el) ? readTime : read)(el.value, lastOf(el), firstOf(el)); }   // a save script's cell too, which is none of these boxes
    function get(el) { return !el ? '' : is(el) ? dayIn(el) : el.value; }
    function half(el) { var s = is(el) ? el.value.trim() : ''; return s && !get(el) ? s : ''; }
    var OR = ', or clear the box';
    // What moves a page waits until the mouse button is up when a box is left by a press: it would move the button that is pressed away under it
    var pressed = false, later = [];
    function calm(run) { if (pressed) { later.push(run); } else { run(); } }
    function up() {
        if (!pressed) { return; }
        pressed = false;
        setTimeout(function () { later.splice(0).forEach(function (run) { run(); }); }, 0);
    }
    function say(el, words) {
        var x = el.getAttribute('data-say');
        x = x && el.ownerDocument.getElementById(x);
        if (!x || x.textContent === words) { return; }
        if (!words) { x.textContent = ''; return; }
        calm(function () { if (el.hasAttribute('aria-invalid')) { x.textContent = el.title; } });
    }
    function ease(el) {
        if (!el.hasAttribute('aria-invalid')) { return; }
        el.removeAttribute('aria-invalid');
        el.title = el.getAttribute('data-tip') || '';
        say(el, '');
    }
    function set(el, v) {
        if (!is(el)) { el.value = v; return; }
        el.value = text(v);
        var s = half(el);
        if (!s) { el.value = text(get(el)); ease(el); return; }   // today is shown as its date
        el.setAttribute('aria-invalid', 'true');
        el.title = (timed(el) ? whyTime : why)(called(el), s, lastOf(el), OR, firstOf(el));
        say(el, el.title);
    }
    function wrong(list) {
        var w = null;
        Array.prototype.some.call(list, function (el) {
            var s = el && !el.disabled ? half(el) : '';
            if (s) { set(el, s); w = { el: el, message: el.title }; }
            return !!w;
        });
        return w;
    }
    function enter(el, opt) { el.focus(opt); if (is(el)) { el.select(); } }
    function button(named, cls, attrs) {   // named: escaped
        return PICKER ? '<button type="button" class="' + cls + '"' + (attrs || '') + ' title="Calendar" aria-label="Calendar' + (named ? ' for ' + named : '') + '">' + CAL + '</button>' : '';
    }
    // (no password manager is to offer a card's expiry in Expires, or put its icon over the calendar's)
    var KEEP_OUT = ' autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore="true" data-form-type="other"';
    function input(cls, o, called) {
        var s = text(o.v), last = o.last || 2100, first = o.first || 1900, bad = !!s && !(o.time ? readTime : read)(s, last, first);
        return '<input type="text" class="pnb-day-in' + (cls ? ' ' + cls : '') + '"' + KEEP_OUT + ' spellcheck="false" maxlength="40" placeholder="mm/dd/yyyy' + (o.time ? ' h:mm AM' : '') + '" value="' + esc(s) + '"'
            + (o.time ? ' data-day="time"' : '') + ' data-last="' + last + '"' + (first !== 1900 ? ' data-first="' + first + '"' : '') + (o.say ? ' data-say="' + esc(o.say) + '"' : '')
            + (o.attrs || '') + (o.off ? ' disabled' : '') + (bad ? ' aria-invalid="true"' : '') + ' data-tip="' + esc(o.tip || '') + '"'
            + ' title="' + esc(bad ? (o.time ? whyTime : why)(called, s, last, OR, first) : o.tip || '') + '">';
    }
    function box(o) { return '<span class="pnb-day">' + input(o.cls, o, '\u201c' + o.name + '\u201d') + button(esc(o.name || ''), 'pnb-day-cal') + '</span>'; }
    function html(name, cls, v, o) {
        o = { v: v, tip: o.tip, off: o.off, last: o.last, attrs: o.attrs };
        return '<span class="journal-doc-f pnb-day"><label><span>' + name + '</span>' + input(cls, o, '\u201c' + name + '\u201d') + '</label>' + button(name, 'pnb-day-cal ' + cls + '-cal') + '</span>';
    }
    function dress(el, o) {
        var at = el.closest('.pnb-day'), t, v;
        if (at) { return at; }
        o = o || {};
        v = el.value || el.getAttribute('value') || '';   // the attribute: a text a page gives back that a date box would not hold
        t = el.ownerDocument.createElement('div');
        t.innerHTML = box({ v: v, cls: el.className, time: el.type === 'datetime-local', name: o.name || name(el), tip: el.title, off: el.disabled, say: o.say || el.getAttribute('data-say'), first: o.first, last: o.last });
        at = t.firstChild;
        if (el.parentNode) { el.parentNode.insertBefore(at, el); }
        Array.prototype.forEach.call(at.firstChild.attributes, function (a) { el.setAttribute(a.name, a.value); });
        at.replaceChild(el, at.firstChild);
        set(el, v);
        return at;
    }

    /* ---------------------------------------------------------------------------------------------------------- the calendar */

    function tell(el, what) { el.dispatchEvent(new CustomEvent(what, { bubbles: true, detail: 'calendar' })); }
    /** The browser's calendar belongs to a date box: one lies under the text box, unseen, while it is needed. */
    function open(el, at) {
        var had = el ? dayIn(el) : '', was = el ? el.value : '', time = el && timed(el), under, end;
        at = at || (el && el.closest('.pnb-day'));
        if (!PICKER || !at || el.disabled) { return; }
        Array.prototype.forEach.call(at.querySelectorAll('.pnb-day-under'), function (x) { x.parentNode.removeChild(x); });
        under = el.ownerDocument.createElement('input');
        under.type = time ? 'datetime-local' : 'date';
        under.className = 'pnb-day-under';
        under.tabIndex = -1;
        under.setAttribute('aria-hidden', 'true');
        end = function (which, day, hour) { under.setAttribute(which, el.getAttribute(which) || ('000' + day).slice(-10) + (time ? hour : '')); };
        end('min', firstOf(el) + '-01-01', 'T00:00');
        end('max', lastOf(el) + '-12-31', 'T23:59');
        if (el.getAttribute('step')) { under.setAttribute('step', el.getAttribute('step')); }
        under.style.left = el.offsetLeft + 'px';
        under.style.top = el.offsetTop + 'px';
        under.style.width = el.offsetWidth + 'px';
        under.style.height = el.offsetHeight + 'px';
        under.value = had;
        // (emptied: its Clear, or its Escape after its arrow keys: then what was typed that is no day comes back)
        under.addEventListener('input', function (e) { e.stopPropagation(); set(el, text(under.value || (had ? '' : was))); tell(el, 'input'); });
        under.addEventListener('change', function (e) { e.stopPropagation(); tell(el, 'change'); });
        at.appendChild(under);
        el.focus({ preventScroll: true });
        under.getBoundingClientRect();   // laid out: the calendar opens where it is
        try { under.showPicker(); } catch (x) { at.removeChild(under); }
    }

    /** What a box listens to, once in each document one can be in: the page, and the admin console's own window ("Open in Window"). main.js hands
     *  the events of that window on to jQuery's handlers only: the calendar's button did nothing there (daybox3) */
    function listen(doc) {
        function on(what, sel, run) {
            doc.addEventListener(what, function (e) {
                var el = e.target && e.target.closest ? e.target.closest(sel) : null;
                if (el) { run(el, e); }
            });
        }
        doc.addEventListener('mousedown', function () { pressed = true; }, true);
        ['mouseup', 'dragend', 'keydown'].forEach(function (what) { doc.addEventListener(what, up, true); });
        doc.addEventListener('mousemove', function (e) { if (pressed && !e.buttons) { up(); } }, true);   // it went up over a drop-down's list, which keeps that to itself
        on('input', '.pnb-day-in', ease);
        on('focusout', '.pnb-day-in', function (el) {
            if (el.ownerDocument.activeElement !== el) { set(el, el.value); }   // (still its own: only the window was left)
        });
        on('mousedown', '.pnb-day-cal', function (el, e) { e.preventDefault(); });   // the focus goes to the box, not to the button
        on('click', '.pnb-day-cal', function (el) { open(el.closest('.pnb-day').querySelector('.pnb-day-in')); });
        on('keydown', '.pnb-day-in', function (el, e) { if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); open(el); } });
        // What a form holds for such a box is its day, as it was for the browser's own; what is no day goes as it was typed, for the server to refuse
        doc.addEventListener('formdata', function (e) {
            Array.prototype.forEach.call(e.target.querySelectorAll('.pnb-day-in[name]'), function (el) {
                if (!el.disabled && el.name) { e.formData.set(el.name, get(el) || el.value.trim()); }
            });
        });
    }
    listen(document);
    document.addEventListener('penumbra:console-window', function (e) { if (e.detail && e.detail.doc) { listen(e.detail.doc); } });

    P.dayBox = {
        dress: dress, box: box, get: get, set: set, half: half, wrong: wrong, enter: enter, name: called, calm: calm, html: html,
        read: read, text: text, why: why, button: button, open: open
    };
    // The boxes of the page this file stands behind (index.php: a Gantt's end, Toggle History's two)
    Array.prototype.forEach.call(document.querySelectorAll('input[type="date"][data-say], input[type="datetime-local"][data-say]'), function (el) { dress(el); });
})();

/*
 * People: one look, and one set of rules, for everyone picked from the campus directory (2026-12-06, people).
 *
 * Every box that searches the directory takes its suggestions and its pills from this file, and their look from
 * css/penumbra_people.css:
 *   main.js               the Email dialog's To, the Scheduler's Recipients, the Save dialog's Access List, @mentions in notes
 *   penumbra_dashboard.js a dashboard's access list
 *   penumbra_repository.js  a report's new owner
 *   penumbra_bulkset.js   the access list of Bulk settings
 *   grants_admin.php, tags_admin.php
 * Change it here and every one of them follows.
 *
 * TO CHANGE
 *   a suggestion            rowHtml() here, .pnb-person* in the stylesheet
 *   the list they are in    the stylesheet: its panel, its rows, --pnb-list-on (the highlighted one) and --pnb-list-on-ink
 *   a pill                 pillHtml() here, .pnb-pill* in the stylesheet
 *   what a pill says        tip() (its tooltip), lead() (the top of its hover card), flagWords()
 *   when a pill is marked   judge()
 *
 * LOOKS
 *   rowHtml(person, o)      one suggestion: name and address, then kind of account, department and job title.
 *                           o.id: 'email' (default), 'uid' (the Unity ID) or 'at' (@unityid); o.use: 'mail' or 'access' (there
 *                           the address is the Unity ID's, which an access list goes by, whatever HR has on file)
 *   rowLabel(person, o)     the same, as a screen reader says it
 *   renderItem(o)           jQuery UI autocomplete's _renderItem
 *   pillHtml(o)             { label, title, cls, attrs, id, rm }: rm is the class of its remove button
 *   accessPill(entry)       an access list's pill, from accessEntry() or accessPerson()
 *
 * THE DIRECTORY (get_email_recipients.php)
 *   search(term, done, fail)    the suggestions for what was typed
 *   lookup(addresses, done)     many people in one request
 *   known(address or id)        what this page has already been told about someone; nothing is asked
 *   about(address or id, done)  the same, asked for when it is not known
 *   saw(people)                 an answer some other code received
 *
 * TYPED TEXT
 *   typoFix(address)        the address as it was probably meant (ncsu.ed, gmial.com), else ''
 *   accessEntry(text)       what one access list entry is: { type, value, display }; accessPerson(person): someone picked
 *   accessParts(text)       a typed access list, entry by entry; accessPaste(input, event): what a paste makes of it
 *
 * box(o) looks after the pills of one box: their tooltips, the amber mark on an address that is likely wrong, its
 * "Did you mean", and the sentence a screen reader hears. See the note at box().
 *
 * No jQuery needed (the admin pages have none). A page that has it asks through $.ajax, so main.js sees each answer.
 */
(function (w) {
    'use strict';
    if (w.PenumbraPeople) { return; }

    var SRC = 'get_email_recipients.php', LOOK_MAX = 200, LIST_MAX = 15;   // LIST_MAX: the most people a search answers with

    function esc(s) {
        return String(s === undefined || s === null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function txt(s) { return String(s === undefined || s === null ? '' : s).trim(); }
    function low(s) { return txt(s).toLowerCase(); }
    function listed(a) { return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

    /* ---- What the directory has told this page ---- */

    var byAddr = Object.create(null), byUid = Object.create(null), missed = Object.create(null);

    function isOff(it) { return !!it && (it.active === 0 || it.active === '0' || it.active === false); }
    // An account registered by hand, in words ('' for a person): "Group account", "Shared mailbox", "Role account"
    function kindWord(kind) {
        var k = low(kind);
        if (!k || k === 'person') { return ''; }
        if (k === 'group') { return 'Group account'; }
        if (k === 'mailbox') { return 'Shared mailbox'; }
        return k.charAt(0).toUpperCase() + k.slice(1) + ' account';
    }
    function nameOf(it) { return txt(it.name) || txt(txt(it.fname) + ' ' + txt(it.lname)); }
    function deptOf(it) { return txt(it.dept) || (txt(it.ouc) && 'OUC ' + txt(it.ouc)); }
    function saw(people) {
        (Array.isArray(people) ? people : []).forEach(function (it) {
            var em = low(it && it.value);
            if (em.indexOf('@') < 1) { return; }
            var m = {
                addr: em, uid: low(it.username), name: nameOf(it), dept: deptOf(it), title: txt(it.title),
                kind: kindWord(it.kind), inactive: isOff(it), it: it
            };
            // one person can have an active and an inactive record: the active one counts
            if (!(byAddr[em] && !byAddr[em].inactive && m.inactive)) { byAddr[em] = m; }
            if (m.uid && !(byUid[m.uid] && !byUid[m.uid].inactive && m.inactive)) { byUid[m.uid] = m; }
        });
    }
    // The Unity ID an address names: what stands before the "@" of an @ncsu.edu one, '' for any other address. Mail to
    // jdoe+reports@ncsu.edu is jdoe's; an access list takes the whole part (report_auth.php extractAuthIdentifier), so
    // there that address lets nobody in.
    function uidOf(addr, use) {
        var a = low(addr), at = a.lastIndexOf('@');
        if (at < 1 || a.slice(at + 1) !== 'ncsu.edu') { return ''; }
        return use === 'access' ? a.slice(0, at) : a.slice(0, at).split('+')[0];
    }
    // An access list goes by the Unity ID, so there x@ncsu.edu is whoever signs in as x before it is whoever HR has under it
    function known(who, use) {
        var a = low(who), u = a.indexOf('@') < 0 ? a : uidOf(a, use);
        return (use === 'access' ? byUid[u] || byAddr[a] : byAddr[a] || byUid[u]) || null;
    }

    function ask(post, data, done, fail) {
        var jq = w.jQuery, over = false, t = 0;
        var end = function (fn, a, b) { if (!over) { over = true; clearTimeout(t); if (fn) { fn(a, b); } } };
        t = setTimeout(function () { end(fail, { status: 0 }, 'timeout'); }, 15000);
        if (jq && jq.ajax) {
            jq.ajax({
                url: SRC, type: post ? 'POST' : 'GET', dataType: 'json', data: data,
                success: function (d) { end(done, d); }, error: function (xhr, why) { end(fail, xhr, why); }
            });
            return;
        }
        var q = Object.keys(data).map(function (k) { return k + '=' + encodeURIComponent(data[k]); }).join('&');
        var o = { credentials: 'same-origin', cache: 'no-store' };
        if (post) { o.method = 'POST'; o.headers = { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }; o.body = q; }
        fetch(post ? SRC : SRC + '?' + q, o).then(function (r) {
            if (!r.ok) { end(fail, { status: r.status }, 'error'); return; }
            return r.json().then(function (d) { end(done, d); });
        })['catch'](function () { end(fail, { status: 0 }, 'error'); });
    }
    // fail(xhr, why): nothing came back. Without one, a failed search answers with nobody.
    function search(term, done, fail) {
        ask(false, { term: txt(term) }, function (d) {
            var people = (Array.isArray(d) ? d : []).filter(Boolean);
            saw(people);
            done(people);
        }, fail || function () { done([]); });
    }
    // done(ok): what the directory has on them is known() now. ok false: it did not answer, which says nothing about anyone.
    function lookup(addrs, done) {
        var list = [];
        addrs.forEach(function (a) { a = low(a); if (a && a.indexOf(',') < 0 && list.indexOf(a) < 0 && list.length < LOOK_MAX) { list.push(a); } });
        if (!list.length) { done(true); return; }
        ask(true, { who: list.join(',') }, function (d) {
            var ok = !!d && d.ok === true && Array.isArray(d.people);
            if (ok) { saw(d.people); }
            done(ok);
        }, function () { done(false); });
    }
    function about(who, done) {
        var a = low(who), m;
        if (a && a.indexOf('@') < 0) { a += '@ncsu.edu'; }
        m = known(a);
        if (m || !a || missed[a]) { done(m); return; }
        lookup([a], function (ok) {
            var hit = known(a);
            if (ok && !hit) { missed[a] = true; }
            done(hit);
        });
    }

    /* ---- Looks ---- */

    function offWords(use, addr) {
        return use === 'access' ? 'they may not be able to sign in' : addr && !uidOf(addr, use) ? 'mail goes to a private address' : 'mail may not reach them';
    }
    function more(m) { return [m.kind, m.dept, m.title].filter(Boolean); }
    function idOf(it, o) {
        var u = low(it.username);
        if (o.id === 'uid') { return u; }
        if (o.id === 'at') { return u && '@' + u; }
        // HR has many people under another address (jane_doe@ncsu.edu, a private one): in an access list it would let nobody in
        if (o.use === 'access' && u) { return u + '@ncsu.edu'; }
        return txt(it.value || it.email);
    }
    function rowParts(it, o) {
        o = o || {};
        var name = nameOf(it), id = idOf(it, o);
        // no name on record: the address takes its place
        return { name: name || id, id: name ? id : '', off: isOff(it), more: more({ kind: kindWord(it.kind), dept: deptOf(it), title: txt(it.title) }) };
    }
    function rowHtml(it, o) {
        var p = rowParts(it, o);
        return '<div class="pnb-person"><div class="pnb-person-top"><span class="pnb-person-name">' + esc(p.name) +
            (p.off ? '<span class="pnb-person-off" title="This account is inactive: ' + offWords(o && o.use, it.value) + '">inactive</span>' : '') + '</span>' +
            (p.id ? '<span class="pnb-person-id">' + esc(p.id) + '</span>' : '') + '</div>' +
            (p.more.length ? '<div class="pnb-person-more">' + p.more.map(esc).join(' &middot; ') + '</div>' : '') + '</div>';
    }
    function rowLabel(it, o) {
        var p = rowParts(it, o);
        return [p.name, p.id, p.off ? 'inactive' : ''].concat(p.more).filter(Boolean).join(', ');
    }
    // One child in the <li>: jQuery UI makes every child of it a menu item. The <li>'s label is what the widget announces.
    function renderItem(o) {
        return function (ul, item) {
            ul.addClass('pnb-people-list');
            return w.jQuery('<li>').attr('aria-label', rowLabel(item, o)).append(rowHtml(item, o)).appendTo(ul);
        };
    }
    function pillHtml(o) {
        var label = txt(o.label), at = '';
        Object.keys(o.attrs || {}).forEach(function (k) { at += ' ' + k + '="' + esc(o.attrs[k]) + '"'; });
        return '<div class="pnb-pill' + (o.cls ? ' ' + o.cls : '') + '"' + at + (o.title ? ' title="' + esc(o.title) + '"' : '') + '>' +
            '<span class="pnb-pill-name">' + esc(label) + '</span>' + (o.id ? '<span class="pnb-pill-id">' + esc(o.id) + '</span>' : '') +
            '<button type="button" class="pnb-pill-x' + (o.rm ? ' ' + o.rm : '') + '" aria-label="Remove ' + esc(label) + '">&times;</button></div>';
    }
    // A pill's tooltip: its own text (a name and an address), then what the directory has
    function tip(base, addr, vars, use) {
        var m = known(addr, use) || {}, t = String(base || addr), dept = m.dept || (vars && vars.dept) || '';
        if (t.indexOf('<') < 0 && m.name) { t = m.name + ' <' + t + '>'; }
        return [t, m.kind, dept && 'Department: ' + dept, m.title && 'Job title: ' + m.title, m.inactive && flagWords('inactive', '', use, addr)]
            .filter(Boolean).join('\n');
    }
    // The opening lines of a pill's hover card: kind of account, department, job title, then what is wrong with it
    function lead(addr, pill, vars, use) {
        var m = known(addr, use) || {}, kind = (pill && pill.getAttribute('data-pnb-flag')) || '', dept = m.dept || (vars && vars.dept) || '';
        var rows = [m.kind && esc(m.kind), dept && 'Department: ' + esc(dept), m.title && 'Job title: ' + esc(m.title)].filter(Boolean);
        var flag = function (k) { return '<p class="pnb-people-flag">&#9888; ' + esc(flagWords(k, pill ? pill.getAttribute('data-pnb-fix') : '', use, addr)) + '</p>'; };
        return (rows.length ? '<p>' + rows.join('<br>') + '</p>' : '') + (m.inactive && kind !== 'inactive' ? flag('inactive') : '') + (kind ? flag(kind) : '');
    }

    /* ---- Typed text ---- */

    // A likely slip in a well-known domain: ncsu.ed, ncsu.eud, ncus.edu, nscu.edu, ncsu.edu.edu, gmial.com, gmail.co,
    // hotmial.com. Narrow on purpose, as real domains sit one letter away (nccu.edu, ecsu.edu, uncg.edu, mail.com, ymail.com,
    // yahoo.com.br): two neighbouring letters swapped anywhere in the name; one letter wrong, missing or extra in a name of
    // five or more letters, never its first; the ending one slip off with the name exact (.ed, .eud, .co); the dot left
    // out; the ending twice.
    var DOMAINS = ['ncsu.edu', 'gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'unc.edu', 'duke.edu'];
    function edits(a, b) {   // how many apart (a swap of neighbours counts one)
        if (Math.abs(a.length - b.length) > 2) { return 3; }
        var d = [], i, j;
        for (i = 0; i <= a.length; i++) { d.push([i]); }
        for (j = 1; j <= b.length; j++) { d[0][j] = j; }
        for (i = 1; i <= a.length; i++) {
            for (j = 1; j <= b.length; j++) {
                d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
                if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) { d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
            }
        }
        return d[a.length][b.length];
    }
    function swapped(a, b) {   // b with two neighbouring letters swapped
        if (a.length !== b.length || a === b) { return false; }
        var i = 0;
        while (a.charAt(i) === b.charAt(i)) { i++; }
        return i + 1 < a.length && a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.slice(i + 2) === b.slice(i + 2);
    }
    function typoFix(addr) {
        var a = low(addr), at = a.lastIndexOf('@');
        if (at < 1) { return ''; }
        var local = a.slice(0, at), dom = a.slice(at + 1);
        var real = function (x) { return DOMAINS.some(function (k) { return x === k || (x.length > k.length && x.slice(-k.length - 1) === '.' + k); }); };
        if (!dom || real(dom)) { return ''; }
        var tidy = dom.split('.').filter(Boolean).join('.');   // ncsu..edu, ncsu.edu.
        if (tidy !== dom && real(tidy)) { return local + '@' + tidy; }
        var labels = dom.split('.');
        for (var i = 0; i < DOMAINS.length; i++) {
            var k = DOMAINS[i], kn = k.slice(0, k.indexOf('.')), kt = k.slice(k.indexOf('.') + 1);
            if (dom === kn + kt) { return local + '@' + k; }   // the dot left out
            if (dom.indexOf(k + '.') === 0) {   // ncsu.edu.edu (a two-letter ending stays: yahoo.com.br)
                var tail = dom.slice(k.length + 1);
                if (tail === kt || (tail.length >= 3 && edits(tail, kt) <= 1)) { return local + '@' + k; }
            }
            if (labels.length !== 2) { continue; }
            if (labels[0] === kn && edits(labels[1], kt) === 1) { return local + '@' + k; }   // ncsu.ed, gmail.co
            if (labels[1] === kt && (swapped(labels[0], kn) ||
                (kn.length >= 5 && labels[0].charAt(0) === kn.charAt(0) && edits(labels[0], kn) === 1))) { return local + '@' + k; }
        }
        return '';
    }

    // One entry of an access list (a report's, a dashboard's), as checkAuthorization (report_auth.php) reads it. 'text' is a
    // plain Unity ID, or anything else: it stays text in the box. Every other type is a pill.
    var ACCESS = { ncsu: 'ncsu-user', external: 'external-email', ouc: 'ouc-code', 'public': 'keyword-public', adminonly: 'keyword-adminonly' };
    function accessEntry(raw) {
        raw = txt(raw);
        if (!raw) { return null; }
        var m = raw.match(/^(.+?)\s*<([^>]+)>$/);   // "First Last <address>"
        if (m) { return { type: m[2].toLowerCase().indexOf('@ncsu.edu') > -1 ? 'ncsu' : 'external', value: raw, display: txt(m[1]) }; }
        if (raw.toLowerCase().indexOf('@ncsu.edu') > -1) { return { type: 'ncsu', value: raw, display: raw }; }
        if (raw.indexOf('@') > -1 && raw.indexOf('.') > -1) { return { type: 'external', value: raw, display: raw }; }
        // Only 2, 4 or 6 digits are an OUC rule: the list is matched against a person's 2, 4 and 6-digit OUC exactly
        if (/^(\d{2}|\d{4}|\d{6})$/.test(raw)) { return { type: 'ouc', value: raw, display: raw }; }
        // The value keeps its letter case, so a list that is opened and saved comes back as it was
        if (/^public$/i.test(raw)) { return { type: 'public', value: raw, display: raw }; }
        if (/^adminonly$/i.test(raw)) { return { type: 'adminonly', value: raw, display: raw }; }
        return { type: 'text', value: raw, display: raw };
    }
    function accessPill(e) {
        return pillHtml({ cls: 'access-capsule ' + (ACCESS[e.type] || ACCESS.external), attrs: { 'data-value': e.value, 'data-type': e.type }, label: e.display, title: e.value, rm: 'remove-access' });
    }
    // The entry for someone picked from the suggestions: their Unity ID's address, as the row showed it. The list cannot quote a
    // comma, so a name goes without one.
    function accessPerson(it) {
        var name = nameOf(it).replace(/[<>,;"]+/g, ' ').replace(/\s+/g, ' ').trim(), addr = idOf(it, { use: 'access' });
        return accessEntry(name ? name + ' <' + addr + '>' : addr);
    }
    // ...and for a pill whose address was put right (box(), "Did you mean")
    function accessFixed(pill, to) {
        return accessEntry(String(pill.getAttribute('data-value') || '').replace(/[^\s<>]+@[^\s<>]+/, function () { return to; }));
    }
    // The address behind an access pill, '' for an OUC code or a keyword
    function accessAddr(pill) {
        var v = String(pill.getAttribute('data-value') || ''), m = v.match(/<([^>]+)>/), a = low(m ? m[1] : v);
        return a.indexOf('@') > 0 ? a : '';
    }
    // The list is stored with commas, so a comma parts two entries. A copy out of a mail program parts them with semicolons
    // or line breaks, and there "Doe, Jane <jdoe@ncsu.edu>" is one person: the comma goes from the name. A column of
    // addresses pasted into a one-line box has spaces for its line breaks. pasted: the text came in one piece, so "Doe, Jane
    // <jdoe@ncsu.edu>" alone is one person too.
    function accessParts(raw, pasted) {
        var out = [], s = String(raw === undefined || raw === null ? '' : raw).replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '');
        var semi = !!pasted || /[;\r\n]/.test(s), flat = function (n) { return n.replace(/\s*,\s*/g, ' '); };
        s = s.replace(/"([^"<>@]*)"/g, function (all, n) { return flat(n); });   // "Doe, Jane" <jdoe@ncsu.edu>
        s.split(/[;\r\n]+/).forEach(function (chunk) {
            // ...but "jdoe, Jane Roe <jroe@ncsu.edu>" is two: what stands before the comma is an entry of its own
            var one = semi && /^[^<>@]+<[^<>@\s]+@[^<>@\s]+>\s*$/.test(chunk) &&
                !/^\s*[a-z0-9._-]+\s*,/.test(chunk) && !/^\s*(public|adminonly)\s*,/i.test(chunk);
            (one ? [flat(chunk)] : chunk.split(',')).forEach(function (p) {
                if ((p.match(/@/g) || []).length < 2) { out.push(p); return; }
                p.replace(/>\s*(?=\S)/g, '>\n').split('\n').forEach(function (q) {
                    var m;
                    while ((m = /^\s*([^\s<>]+@[^\s<>]+)\s+(?=\S)([\s\S]*)$/.exec(q))) { out.push(m[1]); q = m[2]; }
                    out.push(q);
                });
            });
        });
        return out.map(txt).filter(Boolean);
    }
    // A paste into an access list's box: its entries, with those the box has. null for one word or part of a name, which the
    // browser pastes as it is. The clipboard is read here: a one-line box turns the line breaks of a column into spaces.
    function accessPaste(input, ev) {
        var t = '', a = input.value.slice(0, input.selectionStart), z = input.value.slice(input.selectionEnd);
        try { t = ev.clipboardData.getData('text'); } catch (e) { }
        if (!/[,;\r\n@]/.test(txt(t))) { return null; }
        // into the middle of an entry it is part of it; after a comma it is a list of its own
        if (/[^,;\s]\s*$/.test(a)) { t = a + t; a = ''; }
        if (/^\s*[^,;\s]/.test(z)) { t += z; z = ''; }
        return accessParts(a).concat(accessParts(t, true), accessParts(z));
    }

    /* ---- When an address is marked ---- */

    // 'typo' (with its fix), 'alias' (with its fix; access lists only), 'notfound' or 'inactive'
    var SR = { typo: 'may be mistyped', alias: 'lets nobody in', notfound: 'not found in the campus directory', inactive: 'inactive account' };
    function flagWords(kind, fix, use, addr) {
        if (kind === 'typo') { return 'May be mistyped. Did you mean ' + fix + '?'; }
        if (kind === 'alias') { return 'This address lets nobody in: an access list goes by Unity ID. Did you mean ' + fix + '?'; }
        if (kind === 'inactive') { return 'This account is inactive: ' + offWords(use, addr) + '.'; }
        if (kind !== 'notfound') { return ''; }
        // The directory holds employees and registered accounts, each under one address: a person's is the Unity ID one
        return use === 'access'
            ? 'Not found in the campus directory: check the spelling. The list goes by Unity ID (jsmith@ncsu.edu), so an alias or a mailing list lets nobody in. (A student\'s address can still be right.)'
            : 'Not found in the campus directory: check the spelling. (A mailing list, a role account, a student or an alias with a nickname can still be right.)';
    }
    var answers = { mail: Object.create(null), access: Object.create(null) };   // address -> '' (fine) or 'notfound', once the directory was asked
    // { flag, fix } for an address, or null when the directory has to be asked first
    function judge(addr, use) {
        var fix = typoFix(addr), m, a;
        if (fix) { return { flag: 'typo', fix: fix }; }
        m = known(addr, use);
        if (m && use === 'access' && m.uid && m.uid !== uidOf(addr, use)) { return { flag: 'alias', fix: m.uid + '@ncsu.edu' }; }
        if (m) { return { flag: m.inactive ? 'inactive' : '' }; }
        a = answers[use][low(addr)];
        return a === undefined ? null : { flag: a };
    }

    // first_last@ncsu.edu, the campus alias: the directory holds Unity IDs, so its words are searched as a name. A hit is
    // someone whose last name is the alias's last part (the search matched the rest against the first or preferred name).
    function aliasWords(uid) {
        if (!/[._]/.test(uid)) { return []; }
        var out = uid.split(/[._]+/).map(function (x) { return x.replace(/\d+$/, ''); })   // jane_smith2
            .filter(function (x) { return /^[a-z][a-z'-]+$/.test(x); });   // an initial or a number says nothing
        return out.length >= 2 ? out.slice(0, 5) : [];
    }
    // What is asked: the first name, and the end of the last one. The directory writes O'Connor, De La Cruz and Smith-Jones and
    // looks for the letters as they are typed; aliasHit compares the whole last name.
    function aliasTerm(words) {
        var first = /^[a-z]+/.exec(words[0])[0];
        return (first.length > 1 ? first : words[0]) + ' ' + words[words.length - 1].replace(/[^a-z]/g, '').slice(-4);
    }
    function aliasHit(words, people) {
        var fold = function (s) { return low(s).replace(/[^a-z]/g, ''); };
        var last = fold(words[words.length - 1]), rest = fold(words.slice(1).join(''));   // jan_van_dyke: "van Dyke"
        return people.some(function (it) { var ln = fold(it && it.lname); return ln !== '' && (ln === last || ln === rest); });
    }

    // One request for everyone there is to ask about, one at a time, shortly after the last of them came (a loaded list at once,
    // a typed address when the typing has stopped). No answer, no mark.
    var boxes = [], queue = [], queueT = 0, busy = false;
    function shown(q) { return boxes.some(function (b) { return b._use === q.use && b._has(q.addr); }); }
    function enqueue(addr, use, soon) {
        if (!queue.some(function (q) { return q.addr === addr && q.use === use; })) { queue.push({ addr: addr, use: use }); }
        clearTimeout(queueT);
        queueT = setTimeout(nextBatch, soon ? 150 : 600);
    }
    function settle(list) {
        boxes.forEach(function (b) { b._recheck(list.filter(function (q) { return q.use === b._use; }).map(function (q) { return q.addr; })); });
    }
    function nextBatch() {
        if (busy) { return; }
        queue = queue.filter(shown);   // a pill taken out again is not asked about
        var now = queue.splice(0, LOOK_MAX), todo = now.filter(function (q) { return judge(q.addr, q.use) === null; });
        if (!now.length) { return; }
        settle(now.filter(function (q) { return todo.indexOf(q) < 0; }));
        if (!todo.length) { nextBatch(); return; }
        busy = true;
        lookup(todo.map(function (q) { return q.addr; }), function (ok) {
            if (!ok) { busy = false; queue = []; return; }
            var names = [];
            todo.forEach(function (q) {
                if (known(q.addr, q.use)) { return; }
                var uid = uidOf(q.addr, q.use), words = q.use === 'mail' ? aliasWords(uid) : [];
                if (words.length) { names.push({ q: q, words: words }); }
                // outside NC State only someone HR has under that address can be known; j_smith: no name to look for
                else { answers[q.use][q.addr] = (!uid || (q.use === 'mail' && /[._]/.test(uid))) ? '' : 'notfound'; }
            });
            settle(todo);
            (function byName() {
                var n = names.shift();
                if (!n) { busy = false; nextBatch(); return; }
                search(aliasTerm(n.words), function (people) {
                    // a full list: they can be past its end
                    answers.mail[n.q.addr] = (aliasHit(n.words, people) || people.length >= LIST_MAX) ? '' : 'notfound';
                    settle([n.q]);
                    byName();
                }, function () { busy = false; queue = []; });
            })();
        });
    }

    /*
     * box(o): the pills of one box.
     *   el, input     the element that holds the pills, and the text box in it
     *   pill          a pill's selector
     *   addr(pill)    its address, '' for one that is no person's
     *   use           'mail' (the list gets an email) or 'access' (the list may sign in and open something)
     *   self          your own address: never checked
     *   noun          ['recipient', 'recipients']: how many there are now is said too; many: 'addresses', for more than
     *                 three at once; already: what is said of an address that is there twice
     *   live          the element a screen reader is told through (made here when there is none)
     *   add(to, old)  make the pill for a corrected address; returns it
     *   changed()     a mark came or went; synced(): a pill went
     *   redraw(pill)  its hover card, if it is open
     *
     * added(pill, src, label, vars), once the pill is in the box. src says how it came, and so what is done about it:
     *   'typed'   typed or pasted             said aloud, checked
     *   'picked'  from the suggestions        said aloud, marked when the account is inactive
     *   'fixed'   a "Did you mean"            checked
     *   'saved'   loaded, or handed over      checked, nothing said
     *   none      the app's own (you)         neither
     * A mark is information only: nothing that sends or saves reads it.
     */
    var flagN = 0;
    function box(o) {
        var el = o.el || null, live = o.live || null, say = { added: [], removed: [], notes: [] }, sayT = 0, changedT = 0;

        function pills() { return el ? Array.prototype.slice.call(el.querySelectorAll(o.pill)) : []; }
        function addrOf(p) { return low(o.addr(p)); }
        function onScreen() { return !!el && el.getClientRects().length > 0; }
        function changed() { clearTimeout(changedT); changedT = setTimeout(function () { if (o.changed) { o.changed(); } }, 50); }

        // One polite sentence for what just happened, after a short pause so a pasted list reads as one: "Added Jane Doe. 3
        // recipients." Only while the box is on screen.
        function tell(kind, text) {
            if (!text) { return; }
            say[kind].push(String(text));
            clearTimeout(sayT);
            sayT = setTimeout(speak, 120);
        }
        function speak() {
            var s = say, n = pills().length, out = [];
            say = { added: [], removed: [], notes: [] };
            if (!live || !onScreen()) { return; }
            var who = function (a) { return a.length > 3 ? a.length + ' ' + (o.many || 'addresses') : listed(a); };
            if (s.added.length) { out.push('Added ' + who(s.added) + '.'); }
            if (s.removed.length) { out.push('Removed ' + who(s.removed) + '.'); }
            if (o.noun && (s.added.length || s.removed.length)) { out.push(n + ' ' + (n === 1 ? o.noun[0] : o.noun[1]) + '.'); }
            out = out.concat(s.notes);
            if (!out.length) { return; }
            live.textContent = '';   // emptied first, so the same words twice are read twice
            setTimeout(function () { live.textContent = out.join(' '); }, 50);
        }

        // The tooltip: the pill's own text and the mark's words. A hover card moves the title to data-pnb-title the first time it
        // opens, so whichever of the two holds it is written.
        function retip(p) {
            var me = p._pnbWho || {}, t = tip(me.base, addrOf(p), me.vars, o.use), words = flagWords(p.getAttribute('data-pnb-flag') || '', p.getAttribute('data-pnb-fix') || '', o.use, addrOf(p));
            if (words && t.indexOf(words) < 0) { t += '\n' + words; }
            p.setAttribute(p.hasAttribute('title') || !p.hasAttribute('data-pnb-title') ? 'title' : 'data-pnb-title', t);
            if (o.redraw) { o.redraw(p); }
        }
        // Mark a pill ('' takes the mark off): the amber look, a warning sign, words for screen readers (read with its remove
        // button too), the tooltip, and the one-click fix where there is one
        function flag(p, kind, fix) {
            kind = kind || '';
            fix = String(fix || '');
            if ((p.getAttribute('data-pnb-flag') || '') === kind && (p.getAttribute('data-pnb-fix') || '') === fix) { return; }
            var rm = p.querySelector('.pnb-pill-x'), doc = p.ownerDocument, addr = addrOf(p), part = function (tag, cls, text) {
                var n = doc.createElement(tag);
                n.className = cls;
                n.textContent = text;
                return n;
            };
            Array.prototype.forEach.call(p.querySelectorAll('.pnb-pill-ico, .pnb-pill-sr, .pnb-pill-fix'), function (n) { n.parentNode.removeChild(n); });
            p.classList.remove('is-flagged');
            p.removeAttribute('data-pnb-flag');
            p.removeAttribute('data-pnb-fix');
            if (rm) { rm.removeAttribute('aria-describedby'); }
            if (kind) {
                var ico = part('span', 'pnb-pill-ico', '\u26A0'), sr = part('span', 'sr-only pnb-pill-sr', '(' + SR[kind] + ')');
                ico.setAttribute('aria-hidden', 'true');
                sr.id = 'pnbPillFlag' + (++flagN);
                p.classList.add('is-flagged');
                p.setAttribute('data-pnb-flag', kind);
                p.insertBefore(ico, p.firstChild);
                p.insertBefore(sr, rm);
                if (fix) {
                    p.setAttribute('data-pnb-fix', fix);
                    var b = part('button', 'pnb-pill-fix', 'Did you mean ' + fix + '?');
                    b.type = 'button';
                    p.insertBefore(b, rm);
                }
                if (rm) { rm.setAttribute('aria-describedby', sr.id); }
                if (p.getAttribute('data-pnb-src') !== 'saved') {
                    tell('notes', kind === 'typo' ? addr + ' may be mistyped. Did you mean ' + fix + '?'
                        : kind === 'alias' ? addr + ' lets nobody in: an access list goes by Unity ID. Did you mean ' + fix + '?'
                            : kind === 'notfound' ? addr + ' was not found in the campus directory: check the spelling.'
                                : addr + ': this account is inactive, so ' + offWords(o.use, addr) + '.');
                }
            }
            changed();
        }
        function check(p, soon) {
            var a = addrOf(p);
            if (!p.getAttribute('data-pnb-src') || !a || a === low(o.self)) { return; }
            var j = judge(a, o.use);
            if (!j) { enqueue(a, o.use, soon); return; }
            flag(p, j.flag, j.fix);
            retip(p);
        }
        function added(p, src, label, vars) {
            if (!p) { return; }
            p._pnbWho = { label: label || '', base: p.getAttribute('title') || '', vars: vars || null };
            if (addrOf(p)) { retip(p); }
            if (!src) { return; }
            p.setAttribute('data-pnb-src', src);
            if (src === 'typed' || src === 'picked') { tell('added', label || addrOf(p)); }
            check(p, src === 'saved');
        }
        function remove(p, quiet) {
            if (!p || !p.parentNode) { return; }
            var label = (p._pnbWho && p._pnbWho.label) || addrOf(p) || txt(p.getAttribute('data-value')), was = p.hasAttribute('data-pnb-flag');
            p.parentNode.removeChild(p);
            if (o.synced) { o.synced(); }
            if (!quiet) { tell('removed', label); }
            if (was) { changed(); }
        }
        // "Did you mean": the corrected address takes the pill's place, and the box keeps what is typed in it
        function fixIt(old) {
            var from = addrOf(old), to = old.getAttribute('data-pnb-fix') || '', keep = o.input ? o.input.value : '', fresh = null;
            if (!to) { return; }
            if (!pills().some(function (p) { return p !== old && addrOf(p) === to; })) { fresh = o.add(to, old); }
            if (o.input) { o.input.value = keep; }
            if (fresh) {
                old.parentNode.insertBefore(fresh, old);
                remove(old, true);
                tell('notes', 'Replaced ' + from + ' with ' + to + '.');
            } else {
                remove(old);
                tell('notes', to + ' ' + (o.already || 'is already a recipient') + '.');
            }
            if (o.input) { o.input.focus(); }
        }
        // the mark of every pill that has one: [{ addr, flag, fix }]
        function flags() {
            return pills().filter(function (p) { return p.hasAttribute('data-pnb-flag'); }).map(function (p) {
                return { addr: addrOf(p), flag: p.getAttribute('data-pnb-flag'), fix: p.getAttribute('data-pnb-fix') || '' };
            });
        }
        // ...and as half a sentence: "1 address may be mistyped and 2 accounts are inactive", '' when there is none
        function summary() {
            var n = { typo: 0, alias: 0, notfound: 0, inactive: 0 }, out = [];
            flags().forEach(function (f) { if (n[f.flag] !== undefined) { n[f.flag]++; } });
            if (n.typo) { out.push(n.typo === 1 ? '1 address may be mistyped' : n.typo + ' addresses may be mistyped'); }
            if (n.alias) { out.push(n.alias === 1 ? '1 address lets nobody in' : n.alias + ' addresses let nobody in'); }
            if (n.notfound) { out.push(n.notfound === 1 ? '1 address is not in the campus directory' : n.notfound + ' addresses are not in the campus directory'); }
            if (n.inactive) { out.push(n.inactive === 1 ? '1 account is inactive' : n.inactive + ' accounts are inactive'); }
            return listed(out);
        }

        if (el) {
            if (!live && el.parentNode) {
                live = el.ownerDocument.createElement('div');
                live.className = 'sr-only pnb-people-live';
                live.setAttribute('role', 'status');
                live.setAttribute('aria-live', 'polite');
                live.setAttribute('aria-atomic', 'true');
                el.parentNode.insertBefore(live, el.nextSibling);
            }
            // on the box itself: the Scheduler and the Save dialog can be in the console's own window, where the page's own listeners are not
            el.addEventListener('click', function (e) {
                var b = e.target && e.target.closest ? e.target.closest('.pnb-pill-fix') : null, p = b && b.closest(o.pill);
                if (!p || !el.contains(p)) { return; }
                e.preventDefault();
                setTimeout(function () { if (el.contains(p)) { fixIt(p); } }, 0);   // after the click: a pill gone by then reads as a click outside the dialog
            });
        }
        var api = {
            el: el, added: added, remove: remove, flags: flags, summary: summary, pills: pills,
            _use: o.use, _has: function (a) { return pills().some(function (p) { return addrOf(p) === a; }); },
            _recheck: function (addrs) { pills().forEach(function (p) { if (addrs.indexOf(addrOf(p)) > -1) { check(p); } }); }
        };
        boxes = boxes.filter(function (b) { return !b.el || b.el.isConnected !== false; });   // a dialog that was closed took its box along
        boxes.push(api);
        return api;
    }

    w.PenumbraPeople = {
        esc: esc, rowHtml: rowHtml, rowLabel: rowLabel, renderItem: renderItem, pillHtml: pillHtml, tip: tip, lead: lead, flagWords: flagWords,
        search: search, lookup: lookup, known: known, about: about, saw: saw,
        typoFix: typoFix, accessEntry: accessEntry, accessPerson: accessPerson, accessFixed: accessFixed, accessPill: accessPill, accessAddr: accessAddr, accessParts: accessParts, accessPaste: accessPaste,
        isAccessPill: function (type) { return Object.prototype.hasOwnProperty.call(ACCESS, type); },
        box: box
    };
})(window);

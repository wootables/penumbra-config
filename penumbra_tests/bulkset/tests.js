/* bulkset suite - browser half (2026-10-13). Runs in harness.html with jQuery, the
 * module under test (js/penumbra_bulkset.js) and main.js's OWN crypto helpers
 * (lifted verbatim by run.py into window.__mainCrypto) for the parity checks.
 * The module copies some rules of the app; their originals are in window.__twin (run.py reads them from the app each time).
 * window.__run() resolves to [{id, ok, info}].
 */
(function () {
    'use strict';
    var R = [], W = window.__twin;
    function ok(id, cond, info) { R.push({ id: id, ok: !!cond, info: cond ? '' : String(info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info))).slice(0, 400) }); }
    function eq(id, a, b) { var A = JSON.stringify(a), B = JSON.stringify(b); ok(id, A === B, 'got ' + A + ' want ' + B); }
    function sortKeys(o) { var out = {}; Object.keys(o || {}).sort().forEach(function (k) { out[k] = o[k]; }); return out; }

    function fixtures() {
        var baseState = {
            query: 'SELECT * FROM NC_REPORTING.AWARDS', reportTitle: 'Awards FY26', reportSubtitle: 'By OSP',
            theme: 'theme-default', density: 'standard', rowsPerPage: '100', rowExpandDefault: false,
            resolverLinksDefault: true, sortCriteria: [{ col: 'AMT', dir: 'desc' }],
            viewOptions: { hideEmail: true, clickToFilter: true }, columnWidths: { A: 120 }, pivot: { rows: ['X'] }
        };
        return {
            baseState: baseState,
            plain: function (o) {
                return $.extend({ id: 11, short_id: 'awards26', title: 'Awards FY26', owner_id: 'jdoe', authorized: 'jdoe,Mary Smith <msmith@ncsu.edu>,06',
                    updated_at: '2026-10-13 09:00:00.123456', state_data: JSON.stringify(baseState), tags: ['CVM'], encrypted: false,
                    snaps: 0, enc_snaps: 0, tasks: 0, pw_tasks: 0 }, o || {});
            }
        };
    }
    var ctx0 = function (spec, extra) {
        return $.extend({ spec: spec, currentPassword: '', scan: { snaps: true, tasks: true },
            themeLabels: { 'theme-default': 'Default Light', 'theme-dark-blue': 'Dark Blue' }, tagHolders: { NIH: ['kwong', 'pchan (+scheduler)'] } }, extra || {});
    };

    // Does the pair beside a sealed report answer to this password? As unlock_report.php and query.php have it: the browser makes
    // the key of password and salt (main.js _pnbAccessKeyB64), and the key's sha256 is the check.
    async function proves(w, password) {
        try {
            var raw = function (b64) { return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }); };
            if (raw(w.access_salt).length !== 16) { return false; }
            var h = new Uint8Array(await window.crypto.subtle.digest('SHA-256', raw(await W._pnbAccessKeyB64(password, raw(w.access_salt)))));
            return Array.from(h).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('') === w.access_check;
        } catch (e) { return false; }
    }

    async function run() {
        var C = window.PenumbraBulkSet && window.PenumbraBulkSet.core;
        ok('A0 module loaded with its core', !!C, 'window.PenumbraBulkSet.core missing');
        if (!C) { return R; }
        var F = fixtures();

        // ---------------- A: access list rules (mirror of report_auth.php extractAuthIdentifier)
        eq('A1 authKey: Name <ncsu email> -> unity id', C.authKey('Mary Smith <MSmith@ncsu.edu>'), 'msmith');
        eq('A2 authKey: bare ncsu email -> unity id', C.authKey('JDoe@NCSU.edu'), 'jdoe');
        eq('A3 authKey: external email kept whole', C.authKey('Pat <pat@gmail.com>'), 'pat@gmail.com');
        eq('A4 authKey: OUC / keyword lower-cased', C.authKey(' Public '), 'public');
        eq('A5 add: a name already there by another spelling is not added twice', C.applyAccess('jdoe,06', { mode: 'add', items: ['jdoe@ncsu.edu', 'kwong'] }), 'jdoe,06,kwong');
        eq('A6 remove: matches by identifier (email form removes the bare id)', C.applyAccess('jdoe,Mary Smith <msmith@ncsu.edu>,06', { mode: 'remove', items: ['msmith@ncsu.edu'] }), 'jdoe,06');
        eq('A7 replace: the typed list, de-duplicated', C.applyAccess('jdoe,06', { mode: 'replace', items: ['a1', 'A1@ncsu.edu', 'b2'] }), 'a1,b2');
        eq('A8 nothing left -> adminonly (what the server stores for an empty list)', C.applyAccess('jdoe', { mode: 'remove', items: ['jdoe'] }), 'adminonly');
        eq('A9 adding a name drops a lone adminonly', C.applyAccess('adminonly', { mode: 'add', items: ['kwong'] }), 'kwong');
        ok('A10 sameAccess ignores order and spelling', C.sameAccess('jdoe,06', '06,JDoe@ncsu.edu'));
        ok('A11 sameAccess: empty equals adminonly', C.sameAccess('', 'adminonly'));
        eq('A12 public: the server\'s own answer (penumbraAuthListIsPublic) for every list', W.lists.map(C.accessIsPublic || String), W.php.lists);
        eq('A13 the identifier of an entry: the server\'s own (extractAuthIdentifier)', W.entries.map(C.authKey), W.php.keys);
        eq('A14 a name added to a public report goes beside public', C.applyAccess('public', { mode: 'add', items: ['kwong'] }), 'public,kwong');
        eq('A15 public added to names keeps the names', C.applyAccess('jdoe,06', { mode: 'add', items: ['public'] }), 'jdoe,06,public');
        eq('A16 adminonly beside a real entry stays, whatever changes', [C.applyAccess('adminonly,pat@x.org', { mode: 'add', items: ['kwong'] }), C.applyAccess('adminonly,pat@x.org,kwong', { mode: 'remove', items: ['kwong'] })],
            ['adminonly,pat@x.org,kwong', 'adminonly,pat@x.org']);
        eq('A17 somebody listed twice stays so when another name is added', C.applyAccess('jdoe,JDoe@ncsu.edu', { mode: 'add', items: ['kwong'] }), 'jdoe,JDoe@ncsu.edu,kwong');
        eq('A18 nothing new to add: adminonly alone stays', C.applyAccess('adminonly', { mode: 'add', items: ['AdminOnly'] }), 'adminonly');
        eq('A19 removing public leaves the names', C.applyAccess('jdoe,Public,06', { mode: 'remove', items: ['public'] }), 'jdoe,06');

        // ---------------- T: tags
        eq('T1 splitTags upper-cases and de-dupes', C.splitTags('nih, Nih cvm|usda'), ['NIH', 'CVM', 'USDA']);
        eq('T2 add keeps existing, appends new', C.applyTags(['CVM'], { mode: 'add', tags: ['NIH', 'CVM'] }), ['CVM', 'NIH']);
        eq('T3 remove', C.applyTags(['CVM', 'NIH'], { mode: 'remove', tags: ['CVM'] }), ['NIH']);
        eq('T4 replace', C.applyTags(['CVM', 'NIH'], { mode: 'replace', tags: ['USDA'] }), ['USDA']);
        var tagged = ['post-award', ' Post.Award ', 'a  b', '_x_', '9x', '', 'A--B..C', 'caf' + String.fromCharCode(233), 'x'.repeat(60), 'x'.repeat(61), null];
        eq('T5 a tag is spelled as the Save dialog spells it (main.js _tagNormalize)', tagged.map(C.tagName || String), tagged.map(W._tagNormalize));
        eq('T6 splitTags: post-award is POST_AWARD; a name no tag can have stays as typed', C.splitTags('post-award, 9x;POST_AWARD'), ['POST_AWARD', '9X']);

        // ---------------- S: state edits ("absent means default")
        var s0 = $.extend({}, F.baseState, { density: 'compact' }), s0copy = JSON.stringify(s0);
        var s1 = C.applyState(s0, { theme: { mode: 'set', value: 'theme-dark-blue' }, density: { mode: 'clear' }, rowsPerPage: { mode: 'set', value: 500 },
            rowExpandDefault: 'on', resolverLinksDefault: 'off', sort: 'clear' });   // resolverLinksDefault: not an edit any more (ignored)
        eq('S1 theme set', s1.theme, 'theme-dark-blue');
        ok('S2 density clear removes the key', !('density' in s1), s1.density);
        eq('S3 rows per page stored as a string', s1.rowsPerPage, '500');
        eq('S4 row height on; Deep Link Vendor Codes is not edited (per column since 10-13, a saved default is ignored)', [s1.rowExpandDefault, s1.resolverLinksDefault], [true, true]);
        eq('S5 sort clear = []', s1.sortCriteria, []);
        eq('S6 untouched keys ride through unchanged', [s1.query, s1.columnWidths, s1.pivot, s1.viewOptions, s1.reportSubtitle], [s0.query, s0.columnWidths, s0.pivot, s0.viewOptions, s0.reportSubtitle]);
        ok('S7 the input state is not mutated', JSON.stringify(s0) === s0copy);
        var s2 = C.applyState(s0, { view: { hideEmail: 'on', hideSearch: 'off', bareHeader: 'on' }, headerLayout: 'split' });   // (2026-12-29, cfall) Click to filter is a column's option now: a report's own stays as it is
        eq('S8 view options: on deletes hide*, off sets it; flag off deletes, on sets', sortKeys(s2.viewOptions), { bareHeader: true, clickToFilter: true, headerLayout: 'split', hideSearch: true });
        var s3 = C.applyState(s2, { headerLayout: 'default' });
        ok('S9 header layout default = key removed', !('headerLayout' in s3.viewOptions), s3.viewOptions);
        var s4 = C.applyState({ query: 'x' }, { view: { hideViz: 'off' } });
        eq('S10 a state without viewOptions gets one only for what changed', s4.viewOptions, { hideViz: true });
        var s5 = C.applyState(s0, { subtitle: { find: 'OSP', repl: 'Sponsored Programs' }, title: 'New title' });
        eq('S11 subtitle find/replace + title -> reportTitle', [s5.reportSubtitle, s5.reportTitle], ['By Sponsored Programs', 'New title']);
        eq('S12 replaceAll is literal (no regex)', C.replaceAll('a.b.c', '.', '-'), 'a-b-c');
        // A View Option the app has and this dialog does not know is red here: it goes into VIEW_OPTS, or into VIEW_NOT_HERE with the reason
        var VO = W._PNB_SC_VO, mine = { headerLayout: 'Header layout' };
        (C.VIEW_OPTS || []).forEach(function (o) { mine[o.key] = o.label; });
        (C.VIEW_NOT_HERE || []).forEach(function (k) { if (k !== 'cards') { mine[k] = VO[k] || 'NOT IN MAIN.JS'; } });   // cards has no name there; S31 knows it
        eq('S13 every View Option of the app is offered here under its name, or left out on purpose (main.js _PNB_SC_VO)', sortKeys(mine), sortKeys(VO));
        eq('S14 ...in the order of the View Options tab (index.php)', C.VIEW_OPTS.map(function (o) { return o.label; }), W.cards.filter(function (c) { return c !== VO.journalEnabled; }));
        var he = function (stored, v) { return C.applyState({ viewOptions: stored === undefined ? {} : { hideEmptyCols: stored } }, { view: { hideEmptyCols: v } }).viewOptions; };
        eq('S15 Hide Empty Columns: stores what counts as empty, off deletes it', [he(undefined, 'blank'), he(undefined, 'na'), he('na', 'blank'), he('blank', 'off'), he('na', 'off')],
            [{ hideEmptyCols: 'blank' }, { hideEmptyCols: 'na' }, { hideEmptyCols: 'blank' }, {}, {}]);
        eq('S16 ...and an old true is blank already', he(true, 'blank'), { hideEmptyCols: true });
        var wm = function (vo, v) { return C.applyState({ viewOptions: vo }, { view: { hideWatermark: v } }).viewOptions; };
        eq('S17 Watermark off / on', [wm({}, 'off'), wm({ hideWatermark: true }, 'on')], [{ hideWatermark: true }, {}]);
        eq('S18 an option that is already so stays as it was stored', [wm({ hideWatermark: false }, 'on'), C.applyState({ viewOptions: { bareHeader: 0 } }, { view: { bareHeader: 'off' } }).viewOptions],
            [{ hideWatermark: false }, { bareHeader: 0 }]);
        var rl = function (st, v) { return C.applyState(st, { rowLimit: v }); };
        eq('S19 Row limit: off is every row (noLimit), on is 200', [rl({ noLimit: false }, 'off'), rl({}, 'off'), rl({ noLimit: true }, 'on')], [{ noLimit: true }, { noLimit: true }, { noLimit: false }]);
        eq('S20 ...and a report that has it so already is left alone', [rl({ noLimit: 'true' }, 'off'), rl({}, 'on'), rl({ noLimit: true }, 'off')], [{ noLimit: 'true' }, {}, { noLimit: true }]);
        var fb = function (st, v) { return C.applyState(st, { footerBadges: v }); };
        eq('S21 Footer badges: hidden is stored, shown is no key', [fb({}, 'off'), fb({ summaryBadges: false }, 'on'), fb({}, 'on'), fb({ summaryBadges: true }, 'on')],
            [{ summaryBadges: false }, {}, {}, { summaryBadges: true }]);
        var realAliases = window.PENUMBRA_THEME_ALIASES;
        window.PENUMBRA_THEME_ALIASES = { 'theme-charcoal-gold': 'theme-graphite-brass' };
        var th = function (v) { return C.applyState({ theme: 'theme-charcoal-gold' }, { theme: { mode: 'set', value: v } }).theme; };
        eq('S22 a retired theme id is the theme that took its place: no change to that one', [th('theme-graphite-brass'), th('theme-default')], ['theme-charcoal-gold', 'theme-default']);

        // A report that has it already is left as it was stored (2026-12-08, bulksync2)
        var SET = function (v) { return { mode: 'set', value: v }; }, CLEAR = { mode: 'clear' };
        var look = function (stored, theme, density) { return C.applyState(stored, { theme: theme, density: density }); };
        var light = { theme: 'theme-default', density: 'standard' }, dark = { theme: 'theme-dark-blue', density: 'compact' };
        eq('S23 no stored theme is Default Light and no stored density Standard: set to those, or cleared, a report stays as it is',
            [look({}, SET(light.theme), SET(light.density)), look({}, CLEAR, CLEAR), look(light, SET(light.theme), SET(light.density)), look(light, CLEAR, CLEAR)], [{}, {}, light, light]);
        eq('S24 ...and others are set, or cleared', [look({}, SET(dark.theme), SET(dark.density)), look(light, SET(dark.theme), SET(dark.density)), look(dark, SET(light.theme), SET(light.density)), look(dark, CLEAR, CLEAR)],
            [dark, dark, light, {}]);
        var one = { colIdentifier: 'AMT', direction: 'desc' };
        eq('S25 Default sort: cleared where there is one (the server takes a list with keys for one too), and left as it is where there is none',
            [[one], { 0: one }, [], {}, null, undefined].map(function (v) { return C.applyState({ sortCriteria: v }, { sort: 'clear' }); }),
            [{ sortCriteria: [] }, { sortCriteria: [] }, { sortCriteria: [] }, { sortCriteria: {} }, { sortCriteria: null }, {}]);

        // What the app has and this dialog does not know is red here, as a View Option is in S13: a choice goes into its list, a
        // setting into STATE_FIELDS (with a row in the form) or into STATE_NOT_HERE with the reason
        var pairs = function (list) { return (list || []).map(function (o) { return [o.id, o.label]; }); };
        eq('S26 Rows / page: the choices under the table (index.php), in the Save dialog\'s words', pairs(C.ROWS_PER_PAGE), W.rows.map(function (v) { return [v, W._pnbLookRowsWord(v)]; }));
        eq('S27 Density: the choices of the app (main.js _spDensityLabels)', pairs(C.DENSITIES), Object.keys(W._spDensityLabels).map(function (k) { return [k, W._spDensityLabels[k]]; }));
        eq('S28 Header layout: the choices of the View Options tab (index.php)', pairs(C.HEADER_LAYOUTS), W.layouts);
        eq('S29 a report without a theme or a density has what main.js gives it', [[(C.LOOK_DEFAULT || {}).theme], [(C.LOOK_DEFAULT || {}).density]], [W.none.theme, W.none.density]);
        var apart = function (here, app) {
            var not = function (list) { return function (k, i, all) { return list.indexOf(k) < 0 || all.indexOf(k) !== i; }; };
            return { 'in the app only': app.filter(function (k) { return here.indexOf(k) < 0; }), 'here only, or twice': here.filter(not(app)) };
        };
        var names = function (list) { return (list || []).map(function (o) { return o.key; }); };
        eq('S30 every setting a save writes is offered here, or left out on purpose (main.js buildStateObject, _PNB_SC_KEYS)',
            apart(names(C.STATE_FIELDS).concat(C.STATE_NOT_HERE || [], ['reportTitle', 'viewOptions']), W.saved.concat(Object.keys(W._PNB_SC_KEYS))), apart([], []));
        eq('S31 ...and so is every View Option it writes', apart(names(C.VIEW_OPTS).concat(C.VIEW_NOT_HERE || [], ['headerLayout']), W.savedView), apart([], []));

        // ---------------- G: password gates
        var scanOk = { snaps: true, tasks: true };
        eq('G1 add on a plain report with no tasks: allowed', C.passwordGate(F.plain(), 'add', scanOk), '');
        ok('G2 add on a report with scheduled tasks: skipped', /scheduled task/.test(C.passwordGate(F.plain({ tasks: 2 }), 'add', scanOk)));
        ok('G3 add on a protected report: skipped', /already has a password/.test(C.passwordGate(F.plain({ encrypted: true }), 'add', scanOk)));
        ok('G4 change on an unprotected report: skipped', /no password/.test(C.passwordGate(F.plain(), 'change', scanOk)));
        ok('G5 change with encrypted snapshots: skipped', /encrypted snapshot/.test(C.passwordGate(F.plain({ encrypted: true, enc_snaps: 3 }), 'change', scanOk)));
        ok('G6 remove with tasks keeping the password: skipped', /keep/.test(C.passwordGate(F.plain({ encrypted: true, pw_tasks: 1 }), 'remove', scanOk)));
        ok('G7 change when the snapshot scan failed: skipped (fail closed)', /could not check/.test(C.passwordGate(F.plain({ encrypted: true }), 'change', { snaps: false, tasks: true })));
        eq('G8 change, nothing in the way: allowed', C.passwordGate(F.plain({ encrypted: true, snaps: 4, tasks: 2 }), 'change', scanOk), '');
        ok('G10 add when the snapshots or the tasks could not be checked: skipped (fail closed)', [{ snaps: false, tasks: true }, { snaps: true, tasks: false }, null].every(function (x) { return /could not check/.test(C.passwordGate(F.plain(), 'add', x)); }));
        ok('G9 batch id matches the server rule', /^[A-Za-z0-9_-]{1,40}$/.test(C.newBatchId()), C.newBatchId());

        // ---------------- X: crypto parity with main.js
        var M = window.__mainCrypto;
        ok('X0 main.js crypto lifted', !!(M && M.encryptState && M.decryptState), window.__mainCryptoErr || 'missing');
        if (M) {
            var plainTxt = JSON.stringify({ query: 'select 1 from dual', note: 'naïve ✓ ' + 'x'.repeat(70000) });
            var e1 = await M.encryptState('s3cret', plainTxt);
            eq('X1 main.js ciphertext opens here', await C.decryptState('s3cret', e1), plainTxt);
            var e2 = await C.encryptState('s3cret', plainTxt);
            ok('X2 this ciphertext has main.js format', /^PENUMBRA_GCM::[A-Za-z0-9+/=]+$/.test(e2));
            eq('X3 this ciphertext opens in main.js', await M.decryptState('s3cret', e2), plainTxt);
            var bad = null; try { await C.decryptState('wrong', e2); } catch (e) { bad = e.message; }
            ok('X4 a wrong password is refused', bad && /Incorrect Password/.test(bad), bad);
            var f1 = C.accessFields ? await C.accessFields('s3cret') : {}, f2 = C.accessFields ? await C.accessFields('s3cret') : {};
            ok('X5 the password check is the Save dialog\'s: the key of this password and this salt', await proves(f1, 's3cret') && !(await proves(f1, 'other')) && await proves(await W._pnbAccessFields('s3cret'), 's3cret'), f1);
            ok('X6 a salt of its own each time', f1.access_salt !== f2.access_salt && f1.access_check !== f2.access_check);
        }

        // ---------------- P: plans + payloads
        var p, b;
        p = await C.planReport(F.plain(), ctx0({ theme: { mode: 'set', value: 'theme-dark-blue' } }));
        b = await C.buildPayload(p, 'bsTEST');
        var st = JSON.parse(b.state_data);
        eq('P1 theme change: status update, one change', [p.status, p.changes.map(function (c) { return c.label; })], ['update', ['Theme']]);
        eq('P2 payload carries the conflict guard, batch, overwrite, unchanged title and access', [b.base_updated_at, b.bulk_batch, b.overwrite, b.title, b.authorized],
            ['2026-10-13 09:00:00.123456', 'bsTEST', true, 'Awards FY26', 'jdoe,Mary Smith <msmith@ncsu.edu>,06']);
        ok('P3 no tags in the payload when tags are not touched (server leaves them)', !('tags' in b) && !('tags_base' in b), b);
        eq('P4 only the theme moved inside the state', $.extend({}, st, { theme: 'theme-default' }), F.baseState);
        eq('P5 preview names the theme by label', [p.changes[0].before, p.changes[0].after], ['Default Light', 'Dark Blue']);

        p = await C.planReport(F.plain(), ctx0({ theme: { mode: 'set', value: 'theme-default' } }));
        eq('P6 a value already in place: already matches, not saved', p.status, 'same');

        p = await C.planReport(F.plain(), ctx0({ tags: { mode: 'add', tags: ['NIH'] } }));
        b = await C.buildPayload(p, 'bsTEST');
        eq('P7 tags add: tags + tags_base (three-way merge on the server)', [b.tags, b.tags_base], [['CVM', 'NIH'], ['CVM']]);
        ok('P8 adding a tag with grant holders warns who becomes an editor', p.warnings.some(function (w) { return /NIH/.test(w) && /kwong/.test(w); }), p.warnings);
        eq('P9 tags-only change sends the stored state byte-for-byte', b.state_data, F.plain().state_data);

        p = await C.planReport(F.plain(), ctx0({ access: { mode: 'add', items: ['public'] } }));
        ok('P10 becoming public is warned', p.warnings.some(function (w) { return /PUBLIC/.test(w); }), p.warnings);
        p = await C.planReport(F.plain(), ctx0({ access: { mode: 'add', items: ['kwong', 'jdoe@ncsu.edu'] }, tags: { mode: 'remove', tags: ['CVM'] } }));
        eq('P10b the preview shows just what is added / removed', p.changes.map(function (c) { return c.label + '=' + c.delta; }), ['Access list=+ kwong', 'Tags=- CVM']);
        p = await C.planReport(F.plain(), ctx0({ access: { mode: 'replace', items: ['kwong'] } }));
        eq('P10c a replace shows the whole before -> after instead', [p.changes[0].delta, p.changes[0].after], ['', 'kwong']);
        p = await C.planReport(F.plain(), ctx0({ access: { mode: 'add', items: ['jdoe@ncsu.edu'] } }));
        eq('P11 adding a name already there: already matches', p.status, 'same');
        p = await C.planReport(F.plain({ authorized: '' }), ctx0({ theme: { mode: 'set', value: 'theme-dark-blue' } }));
        b = await C.buildPayload(p, 'bsTEST');
        ok('P12 empty stored list: sent as adminonly and said so', b.authorized === 'adminonly' && p.warnings.some(function (w) { return /adminonly/.test(w); }), [b.authorized, p.warnings]);
        p = await C.planReport(F.plain({ authorized: '' }), ctx0({ sort: 'clear', theme: { mode: 'set', value: 'theme-default' }, rowsPerPage: { mode: 'set', value: '100' } }));
        ok('P13 an empty stored list alone never makes a report "changed"', p.status === 'update' && p.changes.every(function (c) { return c.label !== 'Access list'; }), p.changes);

        // A state that is opened but ends up unchanged goes back EXACTLY as stored (PHP-style
        // escaped slashes here, which a re-serialize would rewrite).
        var escState = JSON.stringify($.extend({}, F.baseState, { query: 'SELECT a/b FROM t' })).replace(/\//g, '\\/');
        p = await C.planReport(F.plain({ state_data: escState }), ctx0({ theme: { mode: 'set', value: 'theme-default' }, access: { mode: 'add', items: ['kwong'] } }));
        b = await C.buildPayload(p, 'bsTEST');
        ok('P13b opened but unchanged state: sent byte-for-byte as stored', p.status === 'update' && b.state_data === escState, [p.status, b.state_data && b.state_data.slice(0, 60)]);

        p = await C.planReport(F.plain(), ctx0({ titleReplace: { find: 'FY26', repl: 'FY27' } }));
        b = await C.buildPayload(p, 'bsTEST');
        eq('P14 title replace moves the column AND state.reportTitle', [b.title, JSON.parse(b.state_data).reportTitle], ['Awards FY27', 'Awards FY27']);
        p = await C.planReport(F.plain(), ctx0({ titleReplace: { find: 'Awards FY26', repl: '' } }));
        ok('P15 a title that would be empty: skipped', p.status === 'skip' && /empty/.test(p.reason), p);

        // Protected reports.
        if (M) {
            var encWrap = JSON.stringify({ encrypted: true, content: await M.encryptState('old-pw', JSON.stringify(F.baseState)), scope_tables: ['NC_REPORTING.AWARDS'] });
            var enc = F.plain({ encrypted: true, state_data: encWrap, snaps: 2, tasks: 1 });

            p = await C.planReport(enc, ctx0({ access: { mode: 'add', items: ['kwong'] } }));
            b = await C.buildPayload(p, 'bsTEST');
            ok('P20 protected, access only: no password needed, wrapper (with scope_tables) sent as stored', p.status === 'update' && b.state_data === encWrap && b.scope_source_query === '', [p.status, p.reason]);

            p = await C.planReport(enc, ctx0({ density: { mode: 'set', value: 'compact' } }));
            ok('P21 protected, state change, no password: skipped', p.status === 'skip' && /current password/.test(p.reason), p.reason);
            p = await C.planReport(enc, ctx0({ density: { mode: 'set', value: 'compact' } }, { currentPassword: 'nope' }));
            ok('P22 wrong password: skipped', p.status === 'skip' && /does not open/.test(p.reason), p.reason);

            p = await C.planReport(enc, ctx0({ density: { mode: 'set', value: 'compact' } }, { currentPassword: 'old-pw' }));
            b = await C.buildPayload(p, 'bsTEST');
            var w = JSON.parse(b.state_data);
            var opened = JSON.parse(await M.decryptState('old-pw', w.content));
            ok('P23 right password: resealed with the SAME password (main.js opens it), density changed', w.encrypted === true && opened.density === 'compact' && opened.query === F.baseState.query, opened);
            eq('P24 resealed: plaintext query sent once for scope_tables', b.scope_source_query, F.baseState.query);

            p = await C.planReport(F.plain({ encrypted: true, state_data: encWrap }), ctx0({ password: { mode: 'change', value: 'new-pw' } }, { currentPassword: 'old-pw' }));
            b = await C.buildPayload(p, 'bsTEST');
            w = JSON.parse(b.state_data);
            var openNew = {}; try { openNew = JSON.parse(await M.decryptState('new-pw', w.content)); } catch (e) { openNew = { query: 'NOT OPENED: ' + e.message }; }
            var oldErr = null; try { await M.decryptState('old-pw', w.content); } catch (e) { oldErr = e.message; }
            ok('P25 change password: opens with the new one, not the old', openNew.query === F.baseState.query && !!oldErr, [openNew.query, oldErr]);

            p = await C.planReport(F.plain({ encrypted: true, state_data: encWrap }), ctx0({ password: { mode: 'remove' } }, { currentPassword: 'old-pw' }));
            b = await C.buildPayload(p, 'bsTEST');
            eq('P26 remove password: plain state saved', JSON.parse(b.state_data), F.baseState);

            p = await C.planReport(enc, ctx0({ password: { mode: 'change', value: 'new-pw' } }, { currentPassword: 'old-pw' }));
            eq('P27 change allowed when the report has tasks but none keeps the password', p.status, 'update');
            p = await C.planReport($.extend({}, enc, { enc_snaps: 2 }), ctx0({ password: { mode: 'change', value: 'new-pw' } }, { currentPassword: 'old-pw' }));
            ok('P28 change with encrypted snapshots: skipped, nothing else saved either', p.status === 'skip' && /snapshot/.test(p.reason), p.reason);

            p = await C.planReport(F.plain(), ctx0({ password: { mode: 'add', value: 'pw1' } }));
            b = await C.buildPayload(p, 'bsTEST');
            w = JSON.parse(b.state_data);
            ok('P29 add password: sealed with it, query sent for scope_tables', w.encrypted === true && JSON.parse(await M.decryptState('pw1', w.content)).query === F.baseState.query && b.scope_source_query === F.baseState.query, b.scope_source_query);
            p = await C.planReport(F.plain({ snaps: 3 }), ctx0({ password: { mode: 'add', value: 'pw1' } }));
            ok('P30 add password with existing snapshots: warned they stay unencrypted', p.warnings.some(function (x) { return /unencrypted/.test(x); }), p.warnings);

            // (2026-12-07, bulksync) Without the check the server refuses a protected report to everyone who is not its editor
            var seals = [
                ['an inner change', enc, { density: { mode: 'set', value: 'compact' } }, 'old-pw'],
                ['a new password', F.plain({ encrypted: true, state_data: encWrap }), { password: { mode: 'change', value: 'new-pw' } }, 'new-pw'],
                ['a first password', F.plain(), { password: { mode: 'add', value: 'new-pw' } }, 'new-pw']
            ], sealBad = [];
            // (2026-12-24, rowsave) save_scripts goes along only from a report that has some: the last one. (2026-12-30, nofiles) files only from one that takes none
            var scripted = JSON.parse(F.plain().state_data); scripted.viewOptions = Object.assign({}, scripted.viewOptions, { saveScripts: [{ id: 's1', use: 'add', label: 'New', script: 'x.php', who: 'view', columns: [] }] });
            seals.push(['with save scripts', F.plain({ state_data: JSON.stringify(scripted) }), { password: { mode: 'add', value: 'new-pw' } }, 'new-pw', true]);
            var noFiles = JSON.parse(JSON.stringify(scripted)); noFiles.viewOptions.journalNoFiles = true;
            seals.push(['with no files', F.plain({ state_data: JSON.stringify(noFiles) }), { password: { mode: 'add', value: 'new-pw' } }, 'new-pw', true, true]);
            for (var si = 0; si < seals.length; si++) {
                p = await C.planReport(seals[si][1], ctx0(seals[si][2], { currentPassword: 'old-pw' }));
                w = JSON.parse((await C.buildPayload(p, 'bsTEST')).state_data);
                var keys = Object.keys(w).filter(function (k) { return k !== 'scope_tables'; }).sort();   // scope_tables: the server's own, kept
                if (JSON.stringify(keys) !== JSON.stringify(W.envelope.filter(function (k) { return (seals[si][4] || k !== 'save_scripts') && (seals[si][5] || k !== 'files'); }).sort()) || (seals[si][5] && w.files !== false) || !(await proves(w, seals[si][3]))) { sealBad.push([seals[si][0], keys]); }
            }
            ok('P31 a sealed report carries what the Save dialog writes, with a check that answers to its password', W.envelope.length === 7 && !sealBad.length, [W.envelope, sealBad]);
        }

        // ---------------- P4x: the access list (2026-12-07, bulksync)
        p = await C.planReport(F.plain({ authorized: 'public' }), ctx0({ access: { mode: 'add', items: ['kwong'] } }));
        eq('P40 a name on a public report: saved, not "becomes PUBLIC", and known to be public anyway', [p.status, p.newAuth, p.warnings, p.publicAnyway], ['update', 'public,kwong', [], true]);
        p = await C.planReport(F.plain({ authorized: 'jdoe,public' }), ctx0({ access: { mode: 'remove', items: ['public'] } }));
        ok('P41 taking public off is warned', p.warnings.length === 1 && /no longer public/.test(p.warnings[0]) && !p.publicAnyway, p.warnings);
        p = await C.planReport(F.plain({ authorized: 'public' }), ctx0({ access: { mode: 'remove', items: ['public'] } }));
        ok('P42 ...and when nobody is left, that is what it says', p.newAuth === 'adminonly' && p.warnings.length === 1 && /ends up empty/.test(p.warnings[0]), [p.newAuth, p.warnings]);
        var longList = Array.from({ length: 222 }, function (x, i) { return 'user' + String(1000 + i); }).join(',');   // 1997 characters
        p = await C.planReport(F.plain({ authorized: longList }), ctx0({ access: { mode: 'add', items: ['kwong'] } }));
        ok('P43 a list past the server\'s 2000 characters: skipped, with its length', p.status === 'skip' && /2003 characters/.test(p.reason), [p.status, p.reason]);
        p = await C.planReport(F.plain({ authorized: longList }), ctx0({ theme: { mode: 'set', value: 'theme-dark-blue' } }));
        eq('P44 ...only when the list itself changes', p.status, 'update');

        // ---------------- P5x: titles and subtitles
        // a report whose own title is t; the list of reports has it without markup, on one line
        var titled = function (t) { return F.plain({ title: t.replace(/<[^>]*>/g, '').replace(/[\r\n\t]+/g, ' '), state_data: JSON.stringify($.extend({}, F.baseState, { reportTitle: t })) }); };
        p = await C.planReport(titled('Awards\nby college FY26'), ctx0({ titleReplace: { find: 'FY26', repl: 'FY27' } }));
        b = await C.buildPayload(p, 'bsTEST');
        eq('P50 a line break in the title stays in the report, the list of reports has one line', [b.title, JSON.parse(b.state_data).reportTitle], ['Awards by college FY27', 'Awards\nby college FY27']);
        p = await C.planReport(titled('Awards\r\nby college FY26'), ctx0({ titleReplace: { find: 'FY26', repl: 'FY27' } }));
        eq('P51 ...a Windows one too', [p.status, p.newState && p.newState.reportTitle], ['update', 'Awards\r\nby college FY27']);
        p = await C.planReport(titled('Awards\nby college'), ctx0({ titleReplace: { find: 'Awards by', repl: 'Grants by' } }));
        ok('P52 a text that runs across the line break: skipped, not half changed', p.status === 'skip' && /line break/.test(p.reason), [p.status, p.reason]);
        p = await C.planReport(titled('<b>Big awards</b>'), ctx0({ titleReplace: { find: 'B', repl: 'P' } }));
        ok('P53 a title with formatting: skipped, with where to change it', p.status === 'skip' && /in the report itself/.test(p.reason), [p.status, p.reason]);
        p = await C.planReport(titled('R&D < 5 awards'), ctx0({ titleReplace: { find: 'awards', repl: 'grants' } }));
        eq('P54 an & or a < of the text is no formatting', [p.status, p.newTitle], ['update', 'R&D < 5 grants']);
        p = await C.planReport(F.plain(), ctx0({ titleReplace: { find: 'FY26', repl: 'x'.repeat(500) } }));
        ok('P55 a title past the server\'s 500 characters: skipped', p.status === 'skip' && /507 characters/.test(p.reason), [p.status, p.reason]);
        var sub = 'Contact: ' + 'the office of sponsored programs, '.repeat(6) + 'call Ann Lee (5-1234) or write to Ann Lee.';
        p = await C.planReport(F.plain({ state_data: JSON.stringify($.extend({}, F.baseState, { reportSubtitle: sub })) }), ctx0({ subtitle: { find: 'Ann Lee', repl: 'Bo Kim' } }));
        var ch = p.changes[0] || {};
        ok('P56 the preview shows the changed words of a long subtitle, with how often', /call Ann Lee \(5/.test(ch.before) && /call Bo Kim \(5/.test(ch.after) && ch.places === 2 && ch.before.length < 160 && /^\.\.\./.test(ch.before), ch);
        eq('P57 ...and the line above the table the change itself', ch.sum, '"Ann Lee" ' + String.fromCharCode(0x2192) + ' "Bo Kim"');
        p = await C.planReport(F.plain(), ctx0({ subtitle: { find: 'By OSP', repl: '' } }));
        eq('P58 a subtitle that is emptied says so', [p.changes[0].before, p.changes[0].after], ['By OSP', '(empty)']);

        // ---------------- P7x: what the fields say
        var withState = function (o) { return F.plain({ state_data: JSON.stringify($.extend({}, F.baseState, o)) }); };
        var say = function (pl) { return pl.changes.map(function (c) { return c.label + ': ' + c.before + ' > ' + c.after; }); };
        p = await C.planReport(withState({ noLimit: true }), ctx0({ rowLimit: 'on' }));
        ok('P70 Row limit on: in words, and warned what it cuts', say(p)[0] === 'Row limit: off (every row) > on (200 rows)' && /200 rows at most/.test(p.warnings[0] || ''), [say(p), p.warnings]);
        p = await C.planReport(withState({}), ctx0({ rowLimit: 'off', footerBadges: 'off' }));
        eq('P71 Row limit off and Footer badges hidden: in words, no warning', [say(p), p.warnings], [['Footer badges: shown > hidden', 'Row limit: on (200 rows) > off (every row)'], []]);
        p = await C.planReport(withState({}), ctx0({ view: { hideEmptyCols: 'na', hideWatermark: 'off' } }));
        eq('P72 the View Options in the tab\'s words: on / off', say(p), ['Hide Empty Columns: off > on (N/A only)', 'Watermark: on > off']);
        p = await C.planReport(withState({ viewOptions: { hidePagination: true } }), ctx0({ rowsPerPage: { mode: 'set', value: 'none' } }));
        ok('P73 Rows / page under Pagination Controls off: said to have no effect for readers', say(p)[0] === 'Rows / page: 100 > None (table hidden)' && /Pagination Controls are off/.test(p.warnings[0] || ''), [say(p), p.warnings]);
        p = await C.planReport(F.plain(), ctx0({ view: { presetSharing: 'on' }, password: { mode: 'add', value: 'x' } }));
        ok('P74 Preset Sharing with a password: said to do nothing', p.warnings.some(function (x) { return /Preset Sharing/.test(x); }), p.warnings);
        p = await C.planReport(F.plain(), ctx0({ view: { presetSharing: 'on' } }));
        eq('P75 ...and not without one', p.warnings, []);
        p = await C.planReport(withState({ theme: 'theme-charcoal-gold' }), ctx0({ theme: { mode: 'set', value: 'theme-default' } }, { themeLabels: { 'theme-default': 'Default Light', 'theme-graphite-brass': 'Graphite & Brass' } }));
        eq('P76 a retired theme is named as the theme that took its place', say(p), ['Theme: Graphite & Brass > Default Light']);
        var bare = $.extend({}, F.baseState);
        delete bare.theme; delete bare.density; delete bare.sortCriteria;
        bare = F.plain({ state_data: JSON.stringify(bare) });
        var idle = [[bare, { theme: SET('theme-default'), density: SET('standard'), sort: 'clear' }], [bare, { theme: CLEAR, density: CLEAR }], [F.plain(), { theme: CLEAR, density: CLEAR }], [withState({ sortCriteria: [] }), { sort: 'clear' }]], got = [];
        for (var i = 0; i < idle.length; i++) { p = await C.planReport(idle[i][0], ctx0(idle[i][1])); got.push([p.status, say(p)]); }
        eq('P77 a report that has it already is not saved', got, idle.map(function () { return ['same', []]; }));
        got = [];
        for (var j = 0; j < 2; j++) { p = await C.planReport(j ? bare : withState({ theme: 'theme-dark-blue', density: 'compact' }), ctx0(j ? { density: SET('compact'), theme: SET('theme-dark-blue') } : { theme: CLEAR, density: CLEAR })); got.push(say(p)); }
        eq('P78 the preview names the default, cleared to or not stored', got, [['Theme: Dark Blue > Default Light', 'Density: Compact > Standard'], ['Theme: Default Light > Dark Blue', 'Density: Standard > Compact']]);
        got = [];
        for (var n = 0; n < 2; n++) { p = await C.planReport(withState({ sortCriteria: n ? { 0: one, 1: one } : [one] }), ctx0({ sort: 'clear' })); got.push(say(p)); }
        eq('P79 ...and the sort it clears', got, [['Default sort: 1-column sort > none'], ['Default sort: 2-column sort > none']]);
        // (2026-12-20, sweepfix FU5) a first password on a report with a lookup column: skipped (the server could not read its
        // lookups, so every search of them would fail), its columns named; a text column, or another change, goes ahead
        var lkSt = function (jf) { return withState({ viewOptions: { journalFields: jf } }); }, pw1 = { password: { mode: 'add', value: 'pw1' } };
        got = [];
        p = await C.planReport(lkSt([{ key: 'reviewer', type: 'lookup', label: 'Reviewer', source: 'PEOPLE.NAME' }]), ctx0(pw1)); got.push([p.status, p.reason]);
        p = await C.planReport(lkSt([{ key: 'a', type: 'lookup', label: 'Reviewer' }, { key: 'b', type: 'lookup', label: 'Approver' }, { key: 'c', type: 'text', label: 'Next step' }]), ctx0(pw1));
        got.push([p.status, p.reason]);
        p = await C.planReport(lkSt([{ key: 'c', type: 'text', label: 'Next step' }]), ctx0(pw1)); got.push([p.status]);
        p = await C.planReport(lkSt([{ key: 'reviewer', type: 'lookup', label: 'Reviewer' }]), ctx0({ theme: { mode: 'set', value: 'theme-dark-blue' } })); got.push([p.status]);
        eq('P80 a first password on a report with a lookup column: skipped, its columns named (a text column, or another change, goes ahead)', got, [
            ['skip', 'it has a lookup column (Reviewer), and a report with a password cannot look values up: remove it in the report first'],
            ['skip', 'it has lookup columns (Reviewer, Approver), and a report with a password cannot look values up: remove them in the report first'],
            ['update'], ['update']]);
        var realThemes = window.PENUMBRA_THEMES;
        window.PENUMBRA_THEMES = { 'theme-graphite-brass': { label: 'Graphite & Brass' } };
        eq('C1 the report card and the list of reports name a theme as the pickers do (penumbra_repository.js dTheme)', ['theme-charcoal-gold', 'theme-graphite-brass', 'theme-of-nobody', 'theme-default', ''].map(function (t) { return W.dTheme({ theme: t }); }),
            ['Graphite & Brass', 'Graphite & Brass', 'Of Nobody', 'Default', 'Default']);
        window.PENUMBRA_THEMES = realThemes;
        window.PENUMBRA_THEME_ALIASES = realAliases;

        // ---------------- N: the notes over the preview's table
        var notes = async function (reports, spec) {
            var plans = [];
            for (var i = 0; i < reports.length; i++) { plans.push(await C.planReport(reports[i], ctx0(spec))); }
            return C.previewNotes(reports, spec, plans, '');
        };
        var three = [F.plain(), F.plain({ short_id: 'b', authorized: 'public', title: 'Second' }), F.plain({ short_id: 'c', authorized: 'kwong', tags: [], title: 'Third' })];
        eq('N1 removing names: those none of the reports has are named', await notes(three, { access: { mode: 'remove', items: ['zed', 'JDoe@ncsu.edu', 'Pat <pat@x.org>'] } }), ['None of the 3 reports has "zed" or "Pat <pat@x.org>" on its access list.']);
        eq('N2 ...for one report in its own words, and silent when all are there', [await notes([three[0]], { access: { mode: 'remove', items: ['zed'] } }), await notes(three, { access: { mode: 'remove', items: ['jdoe'] } })],
            [['The report does not have "zed" on its access list.'], []]);
        eq('N3 the same for tags and for a title', await notes(three, { tags: { mode: 'remove', tags: ['NIH', 'CVM'] }, titleReplace: { find: 'FY99', repl: 'x' } }), ['None of the 3 reports has the tag "NIH".', 'None of the 3 reports has "FY99" in its title.']);
        eq('N4 ...and a subtitle', [await notes(three, { subtitle: { find: 'ZZ', repl: 'x' } }), await notes(three, { subtitle: { find: 'OSP', repl: 'x' } })], [['None of the 3 reports has "ZZ" in its subtitle.'], []]);
        var shut = F.plain({ encrypted: true, state_data: JSON.stringify({ encrypted: true, content: 'PENUMBRA_GCM::AAAA' }) });
        eq('N5 ...where a report that could not be opened may have it', [await notes([three[0], three[1], shut], { subtitle: { find: 'ZZ', repl: 'x' } }), await notes([shut], { subtitle: { find: 'ZZ', repl: 'x' } })],
            [['"ZZ" is in no subtitle of the 2 reports that could be read.'], []]);
        eq('N6 names on the lists of public reports: everyone can open those anyway', [await notes(three, { access: { mode: 'add', items: ['zed'] } }), await notes([three[1]], { access: { mode: 'add', items: ['zed'] } })],
            [['1 of the 3 reports is public: everyone can open it, whatever names are on the list.'], ['The report is public: everyone can open it, whatever names are on the list.']]);
        eq('N7 ...not where the list did not change', await notes([F.plain({ authorized: 'public,kwong' })], { access: { mode: 'add', items: ['kwong'] } }), []);
        eq('N8 the marks of the access box', C.previewNotes([three[0]], { access: { mode: 'add', items: ['x@ncsu.ed'] } }, [], '1 address may be mistyped'), ['Check the names you typed: 1 address may be mistyped.']);

        // ---------------- B: bug sweep 2026-10-13 (each one was a real defect in the first live build)
        var malformed = F.plain({ encrypted: true, state_data: JSON.stringify({ encrypted: true, content: 'PENUMBRA_GCM::%%not base64%%' }) });
        var bp = null;
        try { bp = await C.planReport(malformed, ctx0({ density: { mode: 'set', value: 'compact' } }, { currentPassword: 'x' })); } catch (e) { bp = { status: 'THREW ' + e.message }; }
        ok('B1 a malformed protected report is skipped, never a thrown error (the preview used to hang)', bp && bp.status === 'skip', bp && bp.status);
        p = await C.planReport(F.plain({ title: '  Awards\tFY26 ' }), ctx0({ titleReplace: { find: 'zzz', repl: 'y' } }));
        eq('B2 a title the find text is not in is left exactly as it is (no phantom cleanup)', [p.status, p.newTitle], ['same', '  Awards\tFY26 ']);
        var encT = F.plain({ encrypted: true, title: 'Locked FY26', state_data: JSON.stringify({ encrypted: true, content: 'PENUMBRA_GCM::AAAA' }) });
        p = await C.planReport(encT, ctx0({ titleReplace: { find: 'zzz', repl: 'y' } }));
        eq('B3 a protected report whose title is untouched is not skipped for its password', p.status, 'same');
        p = await C.planReport(encT, ctx0({ titleReplace: { find: 'FY26', repl: 'FY27' } }));
        ok('B4 ...but one whose title changes needs it (reportTitle is inside the ciphertext)', p.status === 'skip' && /current password/.test(p.reason), p.reason);
        p = await C.planReport(F.plain({ state_data: JSON.stringify($.extend({}, F.baseState, { rowsPerPage: 100 })) }), ctx0({ rowsPerPage: { mode: 'set', value: '100' } }));
        eq('B5 rows/page stored as the number 100 already matches "100"', p.status, 'same');
        var noVo = $.extend({}, F.baseState); delete noVo.viewOptions;
        p = await C.planReport(F.plain({ state_data: JSON.stringify(noVo) }), ctx0({ view: { hideExport: 'on' }, theme: { mode: 'set', value: 'theme-dark-blue' } }));
        b = await C.buildPayload(p, 'bsTEST');
        ok('B6 a report with no viewOptions does not get an empty one', p.status === 'update' && !('viewOptions' in JSON.parse(b.state_data)), b.state_data);
        if (M) {
            var noQ = { reportSnippet: '<b>x</b>', theme: 'theme-default' };
            var wrapQ = JSON.stringify({ encrypted: true, content: await M.encryptState('pq', JSON.stringify(noQ)), scope_tables: ['NC_REPORTING.T1'] });
            p = await C.planReport(F.plain({ encrypted: true, state_data: wrapQ }), ctx0({ theme: { mode: 'set', value: 'theme-dark-blue' } }, { currentPassword: 'pq' }));
            b = await C.buildPayload(p, 'bsTEST');
            eq('B7 resealing keeps the report\'s scope_tables (no plain query to recompute them from)', JSON.parse(b.state_data).scope_tables, ['NC_REPORTING.T1']);
        }

        // ---------------- D: the dialog, driven
        await dialogTests();
        await dialogSweepTests();
        await accessBoxTests();
        await escapeTests();
        await leaveTests();
        // ---------------- E: the read failing (2026-10-21)
        await readFailTests();
        return R;
    }

    // The read failing: an expired sign-in opens main.js's sign-in dialog
    // (window.Penumbra.handleSessionExpiredError) with no alert on top; a real denial or error keeps
    // its alert; an aborted read says nothing. Each case opens the dialog afresh, so it also proves
    // a failed read leaves the dialog free to open again.
    async function readFailTests() {
        var B = window.PenumbraBulkSet;
        var realAjax = $.ajax, realAlert = window.alert, hadP = ('Penumbra' in window), realP = window.Penumbra;
        var alerts = [], expiredCalls = 0;
        window.alert = function (m) { alerts.push(String(m)); };
        window.Penumbra = $.extend({}, realP || {}, { handleSessionExpiredError: function () { expiredCalls++; } });
        function hdr(v) { return function (n) { return String(n).toLowerCase() === 'x-penumbra-auth' ? v : null; }; }
        var cases = [
            { id: 'E1', what: 'an expired sign-in (403 + X-Penumbra-Auth: expired, with a message) opens the sign-in dialog, no alert',
              xhr: { status: 403, statusText: 'error', responseJSON: { status: 'error', message: 'Access Denied. You must be logged in.' }, getResponseHeader: hdr('expired') },
              want: { expired: 1, alerts: 0 } },
            { id: 'E2', what: 'the SSO redirect cut off (status 0) opens the sign-in dialog, no alert',
              xhr: { status: 0, statusText: 'error', getResponseHeader: hdr(null) }, want: { expired: 1, alerts: 0 } },
            { id: 'E3', what: 'an admin-only denial (403, no header) keeps its alert with the server message',
              xhr: { status: 403, statusText: 'error', responseJSON: { status: 'error', message: 'Permission denied: Bulk settings is for administrators.' }, getResponseHeader: hdr(null) },
              want: { expired: 0, alerts: 1, text: /for administrators/ } },
            { id: 'E4', what: 'a server error keeps its alert',
              xhr: { status: 500, statusText: 'error', getResponseHeader: hdr(null) }, want: { expired: 0, alerts: 1, text: /HTTP 500/ } },
            { id: 'E5', what: 'an aborted read is silent',
              xhr: { status: 0, statusText: 'abort', getResponseHeader: hdr(null) }, want: { expired: 0, alerts: 0 } }
        ];
        try {
            for (var i = 0; i < cases.length; i++) {
                var c = cases[i];
                alerts = []; expiredCalls = 0;
                $.ajax = (function (x) {
                    return function () { var d = $.Deferred(); setTimeout(function () { d.reject(x); }, 5); return d.promise(); };
                })(c.xhr);
                B.open({ targets: [{ numericId: 11, shortId: 'awards26' }], onDone: function () { } });
                await wait(function () { return !$('.pbs-overlay').length && expiredCalls + alerts.length > 0; }, 600);
                await new Promise(function (r) { setTimeout(r, 50); });
                var good = expiredCalls === c.want.expired && alerts.length === c.want.alerts
                    && (!c.want.text || c.want.text.test(alerts[0] || '')) && !$('.pbs-overlay').length;
                ok(c.id + ' ' + c.what, good, { expired: expiredCalls, alerts: alerts, overlay: $('.pbs-overlay').length });
            }
        } finally {
            $.ajax = realAjax; window.alert = realAlert;
            if (hadP) { window.Penumbra = realP; } else { try { delete window.Penumbra; } catch (e) { window.Penumbra = undefined; } }
        }
    }

    var PEOPLE = [
        { value: 'jdoe@ncsu.edu', username: 'jdoe', name: 'Jane Doe', fname: 'Jane', lname: 'Doe', dept: 'Physics', title: 'Professor', active: 1 },
        { value: 'rroe@ncsu.edu', username: 'rroe', name: 'Rick Roe', fname: 'Rick', lname: 'Roe', dept: 'Chemistry', title: '', active: 1 }
    ];
    // Mock $.ajax: bulk_settings_read.php returns fixtures (o.reports, after o.readMs), save_server_state.php records (and answers
    // after o.saveMs), and the directory (get_email_recipients.php, which penumbra_people.js asks) knows PEOPLE and answers after o.dirMs.
    function installAjax(saveResponder, o) {
        o = o || {};
        var calls = [], F = fixtures();
        $.ajax = function (q) {
            var d = $.Deferred(), dir = q.url === 'get_email_recipients.php', read = q.url === 'bulk_settings_read.php';
            var body = dir ? q.data : (q.data ? JSON.parse(q.data) : null), call = { url: q.url, body: body }, p = d.promise();
            calls.push(call);
            var t = setTimeout(function () {
                if (dir) {
                    if (body.term) { q.success(PEOPLE.filter(function (x) { return x.name.toLowerCase().indexOf(body.term.toLowerCase()) >= 0; })); }
                    else { q.success({ ok: true, people: PEOPLE.filter(function (x) { return body.who.split(',').indexOf(x.value) >= 0; }) }); }
                } else if (read) {
                    d.resolve({
                        status: 'success', missing: [], scan: { snaps: true, tasks: true },
                        themes: [{ id: 'theme-default', label: 'Default Light' }, { id: 'theme-dark-blue', label: 'Dark Blue' }],
                        vocabulary: ['CVM', 'NIH'], tag_holders: {},
                        reports: o.reports || [
                            F.plain(),
                            F.plain({ id: 12, short_id: 'second', title: 'Second', state_data: JSON.stringify($.extend({}, F.baseState, { theme: 'theme-dark-blue' })) }),
                            F.plain({ id: 13, short_id: 'locked', title: 'Locked', encrypted: true, state_data: JSON.stringify({ encrypted: true, content: 'PENUMBRA_GCM::AAAA' }) })
                        ]
                    });
                } else {
                    var r = saveResponder(body);
                    if (r.status === 200) { d.resolve(r.json); } else { d.reject({ status: r.status, responseJSON: r.json }); }
                }
            }, (dir ? o.dirMs : read ? o.readMs : o.saveMs) || 5);
            p.abort = function () { call.aborted = true; clearTimeout(t); d.reject({ status: 0, statusText: 'abort' }); };
            return p;
        };
        return calls;
    }
    function wait(cond, ms) {
        var t0 = Date.now();
        return new Promise(function (res) {
            (function poll() { if (cond() || Date.now() - t0 > (ms || 4000)) { res(cond()); } else { setTimeout(poll, 20); } })();
        });
    }

    async function dialogTests() {
        var B = window.PenumbraBulkSet;
        var calls = installAjax(function (body) {
            if (body.short_id === 'second') { return { status: 409, json: { success: false, conflict: true, updated_by: 'kwong', updated_by_name: 'Kim Wong', updated_when: '2026-10-13 10:00' } }; }
            return { status: 200, json: { success: true, updated_at: 'x' } };
        });
        var done = null;
        var docEsc = 0;
        window.penumbra_vars = { reportVersion: { id: 'awards26', at: '2026-10-13 09:00:00.123456' } };   // the report open behind the dialog
        $(document).on('keydown.bstest', function (e) { if (e.key === 'Escape') { docEsc++; } });

        B.open({ targets: [{ numericId: 11, shortId: 'awards26' }, { numericId: 12, shortId: 'second' }, { numericId: 13, shortId: 'locked' }], onDone: function (r) { done = r; } });
        var up = await wait(function () { return $('.pbs-dlg .pbs-step-edit').length > 0; });
        ok('D1 dialog opens after the read', up);
        if (!up) { return; }
        var $d = $('.pbs-overlay');
        eq('D2 read posted the numeric ids', calls[0] && calls[0].body, { ids: [11, 12, 13] });
        ok('D3 every field starts at Leave unchanged', $d.find('.pbs-mode').toArray().every(function (s) { return s.value === ''; }));
        ok('D3b no Deep Link Vendor Codes row (set per column since 10-13)', !$d.find('.pbs-mode[data-field="resolverLinksDefault"]').length && !/Deep link/i.test($d.text()));
        eq('D3c a row for every View Option, named as in the tab', $d.find('.pbs-viewgrid .pbs-label-text').map(function () { return $(this).text(); }).get(),
            W.cards.filter(function (c) { return c !== 'Report Journal'; }).concat(['Header layout']));
        eq('D3d Hide Empty Columns: what counts as empty, as in the tab (index.php)', $d.find('.pbs-mode[data-field="view:hideEmptyCols"] option').map(function () { return this.value; }).get(), [''].concat(W.emptyCols, ['off']));
        eq('D4b a protected one among them: how many, and what needs its password', $d.find('#pbsHint-curpw').text(), '1 of the 3 reports has a password. Anything but the access list and the tags can only change with it.');
        ok('D4 protected selection shows the current-password row', !$d.find('.pbs-curpw-row').prop('hidden'));

        // --- WCAG 2.5.3 / 4.1.2 / 1.3.1 / 3.3.2 (2026-10-15): every control's accessible name ---
        // A simplified accname: aria-labelledby (ids' text) > aria-label > a wrapping <label>; a placeholder never counts.
        function accName(el) {
            var lb = el.getAttribute('aria-labelledby');
            if (lb) { return lb.split(/\s+/).map(function (id) { var n = document.getElementById(id); return n ? n.textContent : ''; }).join(' ').replace(/\s+/g, ' ').trim(); }
            var al = el.getAttribute('aria-label'); if (al && al.trim()) { return al.trim(); }
            var w = el.closest('label'); return w ? w.textContent.replace(/\s+/g, ' ').trim() : '';
        }
        function rowLabel($row) { var $l = $row.find('> .pbs-label').clone(); $l.find('.pbs-hint').remove(); return $.trim($l.text()); }
        var badMode = $d.find('.pbs-mode').toArray().filter(function (s) {
            var vis = rowLabel($(s).closest('.pbs-row')), nm = accName(s);
            return !vis || nm.indexOf(vis) !== 0;
        }).map(function (s) { return s.getAttribute('data-field') + ' -> "' + accName(s) + '" vs "' + rowLabel($(s).closest('.pbs-row')) + '"'; });
        eq('D22 each change select is named by its row\'s visible label', badMode, []);
        var badVal = $d.find('.pbs-val select, .pbs-val input, .pbs-val textarea, .pbs-curpw').toArray().filter(function (el) { return !accName(el); })
            .map(function (el) { return el.className; });
        eq('D23 every value control has a name beyond its placeholder', badVal, []);
        var nm = function (sel) { return accName($d.find(sel)[0] || document.createElement('i')); };
        eq('D24 the value names carry their row', [nm('.pbs-row[data-row="theme"] .pbs-value'), nm('.pbs-row[data-row="density"] .pbs-value'), nm('.pbs-row[data-row="rowsPerPage"] .pbs-value'),
            nm('.pbs-row[data-row="titleReplace"] .pbs-find'), nm('.pbs-row[data-row="titleReplace"] .pbs-repl'), nm('.pbs-pw1'), nm('.pbs-pw2'), nm('.pbs-curpw')],
            ['Theme value', 'Density value', 'Rows / page value', 'Title find text', 'Title replace with', 'New password', 'Confirm new password', 'Current password']);

        $d.find('.pbs-preview-btn').trigger('click');
        ok('D5 Preview with nothing chosen says so', /Nothing to change/.test($d.find('.pbs-status').text()), $d.find('.pbs-status').text());

        $d.find('.pbs-mode[data-field="access"]').val('replace').trigger('change');
        $d.find('.pbs-access-items').val('kwong');
        ok('D6b the names have the Save dialog\'s box (its classes), not a text area', $d.find('.pbs-access').is('.auth-access-container') && $d.find('.pbs-access-items').is('input.capsule-input') && !$d.find('textarea').length);
        $d.find('.pbs-preview-btn').trigger('click');
        await wait(function () { return /REPLACE/.test($d.find('.pbs-status').text()) || !$d.find('.pbs-step-preview').prop('hidden'); }, 3000);
        ok('D6 Replace needs the typed REPLACE', /REPLACE/.test($d.find('.pbs-status').text()), $d.find('.pbs-status').text());
        if (!$d.find('.pbs-step-preview').prop('hidden')) { $d.find('.pbs-back-btn').trigger('click'); }
        $d.find('.pbs-mode[data-field="access"]').val('').trigger('change');

        $d.find('.pbs-mode[data-field="tags"]').val('add').trigger('change');
        $d.find('.pbs-tags-items').val('NEWTAG');
        $d.find('.pbs-preview-btn').trigger('click');
        ok('D7 an unknown tag is refused (new tags start in the Tags tool)', /NEWTAG/.test($d.find('.pbs-status').text()), $d.find('.pbs-status').text());
        $d.find('.pbs-mode[data-field="tags"]').val('').trigger('change');

        $d.find('.pbs-mode[data-field="theme"]').val('set').trigger('change');
        ok('D8 choosing Set shows the value control', !$d.find('.pbs-row[data-row="theme"] .pbs-val').prop('hidden'));
        $d.find('.pbs-row[data-row="theme"] .pbs-value').val('theme-dark-blue');
        $d.find('.pbs-mode[data-field="view:hideExport"]').val('off').trigger('change');
        $d.find('.pbs-preview-btn')[0].focus();   // a keyboard user presses it (moderate 2026-10-15: D25-D27)
        $d.find('.pbs-preview-btn').trigger('click');
        var pv = await wait(function () { return !$d.find('.pbs-step-preview').prop('hidden'); });
        ok('D9 preview shows', pv);
        var rows = $d.find('.pbs-step-preview tbody tr');
        eq('D10 one row per report, with its result', rows.map(function () { return $(this).find('.pbs-st').contents().first().text(); }).get(), ['Will save', 'Will save', 'Skipped']);
        ok('D11 the protected report says why it was skipped', /current password/.test(rows.eq(2).text()), rows.eq(2).text());
        ok('D12 the field summary shows a mixed selection', /Theme/.test($d.find('.pbs-fieldsum').text()), $d.find('.pbs-fieldsum').text());
        eq('D13 Apply names the count', $d.find('.pbs-apply-btn').text(), 'Apply to 2 reports');
        // WCAG 2.4.3 (moderate 2026-10-15): the pressed button is hidden by the step change, so
        // focus moves to the new step (the preview's summary line) instead of dropping to the page
        var ae = document.activeElement;
        ok('D25 Preview: focus lands on the preview summary', !!ae && $(ae).is('.pbs-step-preview .pbs-summary') && ae.getAttribute('tabindex') === '-1',
            ae && (ae.tagName + '.' + ae.className));

        // Apply comes up where Preview changes was: the second half of a double click lands on it
        $d.find('.pbs-apply-btn')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }));
        ok('D32 a double click on Preview changes stops at the preview', !$d.find('.pbs-step-preview').prop('hidden') && !$d.hasClass('is-running'), $d.attr('class'));

        // Escape in the preview steps back, and the repository underneath never sees it.
        $d.find('.pbs-apply-btn')[0].focus();
        var ev = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
        document.body.dispatchEvent(ev);
        ok('D14 Escape steps back to the form', !$d.find('.pbs-step-edit').prop('hidden') && $('.pbs-overlay').length === 1);
        eq('D15 Escape does not reach the page underneath', docEsc, 0);
        ae = document.activeElement;
        ok('D26 Escape from Apply: focus on the Preview button, not the page', !!ae && $(ae).is('.pbs-preview-btn'), ae && (ae.tagName + '.' + ae.className));
        $d.find('.pbs-preview-btn').trigger('click');
        await wait(function () { return !$d.find('.pbs-step-preview').prop('hidden'); });
        $d.find('.pbs-back-btn')[0].focus();
        $d.find('.pbs-back-btn').trigger('click');
        ae = document.activeElement;
        ok('D27 Back: focus on the Preview button, not the page', !$d.find('.pbs-step-edit').prop('hidden') && !!ae && $(ae).is('.pbs-preview-btn'), ae && (ae.tagName + '.' + ae.className));
        $d.find('.pbs-preview-btn').trigger('click');
        await wait(function () { return !$d.find('.pbs-step-preview').prop('hidden'); });

        $d.find('.pbs-apply-btn')[0].focus();
        $d.find('.pbs-apply-btn').trigger('click');
        ae = document.activeElement;
        ok('D28 Apply: focus on the run\'s progress line', !!ae && $(ae).is('.pbs-step-run .pbs-progress'), ae && (ae.tagName + '.' + ae.className));
        var fin = await wait(function () { return !$d.find('.pbs-step-done').prop('hidden') && /saved/.test($d.find('.pbs-step-done').text()); }, 6000);
        ok('D16 the run finishes', fin);
        var saves = calls.filter(function (c) { return c.url === 'save_server_state.php'; });
        eq('D17 only the reports that change are saved, in order', saves.map(function (c) { return c.body.short_id; }), ['awards26', 'second']);
        var batches = saves.map(function (c) { return c.body.bulk_batch; });
        ok('D18 one batch id for the whole run', batches[0] && batches[0] === batches[1], batches);
        ok('D19 the conflict is reported with who and when', /Kim Wong/.test($d.find('.pbs-step-done').text()), $d.find('.pbs-step-done').text());
        ok('D29 the report open behind was one of them: reload before working on it', /open in this tab \(awards26\).*Reload/.test($d.find('.pbs-step-done .pbs-note').text()), $d.find('.pbs-step-done').text());
        ok('D31 ...and how to undo it, with what a rollback asks about', /leaves the access list and the tags alone, then asks/.test($d.find('.pbs-step-done').text()), $d.find('.pbs-step-done').text());
        window.penumbra_vars = { reportVersion: { id: 'second', at: 'x' } };   // of the next run: a report whose save is refused
        $d.find('.pbs-close-btn').trigger('click');
        ok('D20 Close removes the dialog', $('.pbs-overlay').length === 0);
        eq('D21 onDone: saved + the ones to keep ticked (conflict, skipped)', done && [done.saved, done.keepTicked.slice().sort()], [['awards26'], ['locked', 'second']]);
        $(document).off('keydown.bstest');
    }

    async function dialogSweepTests() {
        var B = window.PenumbraBulkSet;
        // B8: a 403 mid-run (signed out) stops the run instead of failing every report in turn.
        var calls = installAjax(function () { return { status: 403, json: {} }; });
        var done = null;
        B.open({ targets: [{ numericId: 11 }, { numericId: 12 }, { numericId: 13 }], onDone: function (r) { done = r; } });
        await wait(function () { return $('.pbs-dlg .pbs-step-edit').length > 0; });
        var $d = $('.pbs-overlay');
        $d.find('.pbs-mode[data-field="rowsPerPage"]').val('set').trigger('change');
        $d.find('.pbs-row[data-row="rowsPerPage"] .pbs-value').val('500');

        // B9: Tab never leaves the dialog: from the last control it wraps to the first, and
        // focus outside the dialog is pulled back in.
        var f = $d.find('select, input, textarea, button').filter(function () { return !this.disabled && this.offsetParent !== null; });
        f.last()[0].focus();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        ok('B9 Tab on the last control wraps to the first', document.activeElement === f[0], document.activeElement && document.activeElement.className);
        f[0].focus();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
        ok('B10 Shift+Tab on the first wraps to the last', document.activeElement === f.last()[0], document.activeElement && document.activeElement.className);
        var outside = $('<button type="button" id="bsOutside">x</button>').appendTo('body')[0];
        outside.focus();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        ok('B11 focus outside the dialog is pulled back in', $d[0].contains(document.activeElement), document.activeElement && document.activeElement.id);
        $(outside).remove();

        $d.find('.pbs-preview-btn').trigger('click');
        await wait(function () { return !$d.find('.pbs-step-preview').prop('hidden'); });
        $d.find('.pbs-apply-btn').trigger('click');
        // The run and done steps share one panel: wait for the RESULT, not the panel.
        await wait(function () { return !$d.find('.pbs-close-btn').prop('hidden'); }, 6000);
        var saves = calls.filter(function (c) { return c.url === 'save_server_state.php'; });
        eq('B12 a 403 stops the run after the first save', saves.length, 1);
        ok('D30 nothing about the open report when it was not saved', !$d.find('.pbs-step-done .pbs-note').length, $d.find('.pbs-step-done .pbs-note').text());
        ok('B13 the rest are reported as not attempted', /not attempted/.test($d.find('.pbs-step-done').text()), $d.find('.pbs-step-done').text().slice(0, 300));
        $d.find('.pbs-close-btn').trigger('click');
        eq('B14 all of them stay ticked (two failed or not attempted, the protected one skipped)', done && done.keepTicked.slice().sort(), ['awards26', 'locked', 'second']);
    }

    // A dialog up over the three fixture reports (or o.reports), and hands on it; o.save answers the saves
    async function up(o) {
        var h = { confirms: [], answer: true, docEsc: 0 };
        h.calls = installAjax((o && o.save) || function () { return { status: 200, json: { success: true } }; }, o);
        window.confirm = function (m) { h.confirms.push(String(m)); return h.answer; };
        $(document).off('keydown.bsup').on('keydown.bsup', function (e) { if (e.key === 'Escape') { h.docEsc++; } });
        window.PenumbraBulkSet.open({ targets: ((o && o.reports) || [1, 2, 3]).map(function (x, i) { return { numericId: 11 + i }; }) });
        if (!(o && o.readMs)) { await wait(function () { return $('.pbs-dlg .pbs-step-edit').length > 0; }); }
        h.$d = $('.pbs-overlay');
        h.$in = h.$d.find('.pbs-access-items');
        h.mode = function (f, v) { h.$d.find('.pbs-mode[data-field="' + f + '"]').val(v).trigger('change'); };
        h.type = function (t) { h.$in[0].focus(); h.$in.val(t); h.$in[0].dispatchEvent(new Event('input', { bubbles: true })); };
        h.key = function (k, code, el, more) { (el || h.$in[0]).dispatchEvent(new KeyboardEvent('keydown', $.extend({ key: k, keyCode: code, which: code, bubbles: true, cancelable: true }, more || {}))); };
        h.paste = function (t) { var dt = new DataTransfer(); dt.setData('text', t); h.$in[0].focus(); h.$in[0].dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); };
        h.pills = function () { return h.$d.find('.pbs-access .access-capsule').map(function () { return $(this).attr('data-value'); }).get(); };
        // a suggestion as "name address | more"
        h.list = function () {
            return h.$d.find('.ui-autocomplete:visible li').map(function () {
                var t = function (li, c) { return $(li).find(c).map(function () { return $(this).text(); }).get(); };
                return t(this, '.pnb-person-name').concat(t(this, '.pnb-person-id')).join(' ') + t(this, '.pnb-person-more').map(function (x) { return ' | ' + x; }).join('');
            }).get();
        };
        h.click = function (el) { ['mousedown', 'mouseup', 'click'].forEach(function (t) { el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })); }); };
        h.err = function () { return h.$d.find('.pbs-status.is-err').text(); };
        h.preview = async function () {
            h.$d.find('.pbs-status').text('');
            h.$d.find('.pbs-preview-btn').trigger('click');
            await wait(function () { return h.err() || !h.$d.find('.pbs-step-preview').prop('hidden'); });
            return h.err() || 'preview';
        };
        h.back = function () { h.$d.find('.pbs-back-btn').trigger('click'); };
        h.changes = function () { return h.$d.find('.pbs-step-preview .pbs-chg li').map(function () { return $(this).text(); }).get(); };
        h.notes = function () { return h.$d.find('.pbs-step-preview .pbs-note').map(function () { return $(this).text(); }).get(); };
        h.asked = function () { return h.calls.filter(function (c) { return c.url === 'get_email_recipients.php'; }).map(function (c) { return c.body; }); };
        h.end = function () { $('.pbs-cancel-btn').first().trigger('click'); $(document).off('keydown.bsup'); };
        return h;
    }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    // The names for the access list are put in as in the Save dialog (2026-12-07, bulksync)
    async function accessBoxTests() {
        var h = await up(), r;
        h.mode('access', 'add');
        h.paste('Doe, Jane <jdoe@ncsu.edu>; Roe, Rick <rroe@ncsu.edu>');
        eq('Q1 names pasted out of a mail program: one entry a person', h.pills(), ['Doe Jane <jdoe@ncsu.edu>', 'Roe Rick <rroe@ncsu.edu>']);
        h.paste('kwong, jdoe@ncsu.edu');
        eq('Q2 a Unity ID stays text, and somebody who is there is not added twice', [h.pills().length, h.$in.val()], [2, 'kwong, ']);
        r = await h.preview();
        eq('Q3 what goes to the reports', [r, h.changes()[0]], ['preview', 'Access list: + Roe Rick <rroe@ncsu.edu>, + kwong']);   // jdoe is on the list already
        h.back();
        h.type('kwong, Jane Smith');
        ok('Q4 a name without an address is refused: it would let nobody in', /"Jane Smith" is not a Unity ID/.test(await h.preview()), h.err());
        h.type('kwong, 123');
        ok('Q5 ...and a number that is no OUC code', /"123" is not a Unity ID/.test(await h.preview()), h.err());
        h.type('adminonly');
        ok('Q6 adminonly among names is refused', /stands alone/.test(await h.preview()), h.err());
        h.$d.find('.pbs-access .remove-access').each(function () { h.click(this); });
        eq('Q7 the x takes a name out', h.pills(), []);
        h.mode('access', 'replace');
        h.type('adminonly');
        h.$d.find('.pbs-replace-word').val('REPLACE');
        eq('Q8 adminonly alone in Replace is right', [await h.preview(), h.notes()], ['preview', []]);
        h.end();

        // suggestions
        h = await up();
        h.mode('access', 'add');
        h.type('jane');
        h.key('Enter', 13);
        await wait(function () { return h.list().length > 0; });
        eq('Q9 part of a name: the directory\'s people, as in the Save dialog; Enter ends no entry over them', [h.list(), h.$in.val(), h.pills()], [['Jane Doe jdoe@ncsu.edu | Physics ' + String.fromCharCode(183) + ' Professor'], 'jane', []]);
        h.key('ArrowDown', 40); h.key('Enter', 13);
        eq('Q10 picked with the keys', [h.pills(), h.$in.val(), h.list()], [['Jane Doe <jdoe@ncsu.edu>'], '', []]);
        h.key('Backspace', 8);
        eq('Q11 Backspace in the empty box takes the last one out', h.pills(), []);
        h.type('ro@x.org'); await sleep(320);
        eq('Q12 an address is not looked for among the names', h.asked().filter(function (b) { return b.term; }), [{ term: 'jane' }]);
        h.end();

        // an address the directory does not have
        h = await up({ dirMs: 900 });
        h.mode('access', 'add');
        h.type('nobody@ncsu.edu');
        eq('Q13 previewed before the directory has answered: no note yet', [await h.preview(), h.notes()], ['preview', []]);
        await wait(function () { return h.notes().length > 0; });
        eq('Q14 ...and the note comes when it has', h.notes(), ['Check the names you typed: 1 address is not in the campus directory.']);
        h.back();
        eq('Q15 ...with the mark on the name', h.$d.find('.access-capsule').attr('data-pnb-flag'), 'notfound');
        h.mode('access', 'remove');
        eq('Q16 a name to take out is not marked', [h.pills(), h.$d.find('.access-capsule').attr('data-pnb-flag')], [['nobody@ncsu.edu'], undefined]);
        eq('Q17 ...but looked for on the reports', [await h.preview(), h.notes()], ['preview', ['None of the 3 reports has "nobody@ncsu.edu" on its access list.']]);
        h.end();

        // taking names out: what is on the lists
        var F = fixtures();
        h = await up({ reports: [F.plain({ authorized: 'jdoe,06' }), F.plain({ id: 12, short_id: 'b', authorized: 'Jane Doe <jdoe@ncsu.edu>,public' }), F.plain({ id: 13, short_id: 'c', authorized: 'gone@ncsu.edu,06,06,jdoe' })] });
        h.mode('access', 'remove');
        h.click(h.$in[0]);
        eq('Q18 a click offers what the selected reports have, the most common first', h.list(),
            ['Jane Doe jdoe@ncsu.edu | on 3 of the 3 reports', '06 | on 2 of the 3 reports', 'gone@ncsu.edu | on 1 of the 3 reports', 'public | on 1 of the 3 reports']);
        h.click(h.$d.find('.ui-autocomplete:visible li').eq(1).find('.pnb-person')[0]);
        eq('Q19 picked with the mouse', [h.pills(), h.list()], [['06'], []]);
        h.key('ArrowDown', 40);
        eq('Q20 the Down key offers the rest', h.list().length, 3);
        h.type('gon'); await wait(function () { return h.list().length === 1; });
        eq('Q21 typing looks among them', h.list(), ['gone@ncsu.edu | on 1 of the 3 reports']);
        h.type(''); await sleep(320);
        eq('Q22 a text that was deleted opens nothing', h.list(), []);
        h.click(h.$in[0]);
        h.click(h.$d.find('.ui-autocomplete:visible li').first().find('.pnb-person')[0]);
        eq('Q23 taken out by identifier, however each report has it', [await h.preview(), h.changes()], ['preview', ['Access list: + adminonly, - jdoe, - 06', 'Access list: - Jane Doe <jdoe@ncsu.edu>', 'Access list: - 06, - 06, - jdoe']]);   // nobody left: adminonly is what the server stores
        eq('Q24 the directory was never asked', h.asked(), []);
        eq('Q25 the note says which stay open to everyone', h.notes(), ['1 of the 3 reports is public: everyone can open it, whatever names are on the list.']);
        h.end();
    }

    // Escape, Cancel, and answers that come late (2026-12-07, bulksync)
    async function escapeTests() {
        var esc = function (more) { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', $.extend({ key: 'Escape', bubbles: true, cancelable: true }, more || {}))); };
        var opener = $('<button type="button">Bulk settings...</button>').appendTo('body')[0];
        opener.focus();
        var h = await up();
        h.mode('access', 'add');
        h.type('jane');
        await wait(function () { return h.list().length > 0; });
        esc();
        eq('K1 Escape closes the suggestions first', [h.list(), $('.pbs-overlay').length, h.confirms.length], [[], 1, 0]);
        h.answer = false;
        esc({ repeat: true });
        eq('K2 a key that is still down does not go on', [$('.pbs-overlay').length, h.confirms.length], [1, 0]);
        esc();
        eq('K3 fields are set: it asks, and No keeps them', [$('.pbs-overlay').length, h.confirms.length, h.$d.find('.pbs-mode[data-field="access"]').val(), h.$in.val()], [1, 1, 'add', 'jane']);
        ok('K4 the question says what would be lost', /field you set is not applied yet/.test(h.confirms[0] || ''), h.confirms);
        h.answer = true;
        esc();
        eq('K5 Yes closes it, and the focus goes back to the button', [$('.pbs-overlay').length, h.confirms.length, document.activeElement === opener, h.docEsc], [0, 2, true, 0]);
        h = await up();
        esc();
        eq('K6 nothing set: it closes without a question', [$('.pbs-overlay').length, h.confirms.length], [0, 0]);

        // while the reports are being read
        h = await up({ readMs: 400 });
        eq('K7 reading: the focus is on the box, not on its button (the key that opened it may be down)', [$('.pbs-loading').length, document.activeElement === $('.pbs-loading')[0]], [1, true]);
        h.key('Tab', 9, document.activeElement, { shiftKey: true });
        ok('K8 ...and Tab stays in it', document.activeElement === $('.pbs-loading .pbs-cancel-btn')[0], document.activeElement && document.activeElement.className);
        esc();
        eq('K9 Escape calls the reading off, and the page underneath does not see it', [$('.pbs-overlay').length, h.calls[0].aborted, h.docEsc, document.activeElement === opener], [0, true, 0, true]);
        h = await up({ readMs: 400 });
        $('.pbs-loading .pbs-cancel-btn').trigger('click');
        eq('K10 so does Cancel', [$('.pbs-overlay').length, h.calls[0].aborted], [0, true]);
        h = await up();
        ok('K11 ...and it opens again', h.$d.find('.pbs-step-edit').length === 1);
        h.end();

        // a preview still being worked out (opening protected reports takes a moment each) when its dialog is closed
        var F = fixtures(), sealed = JSON.stringify({ encrypted: true, content: await window.PenumbraBulkSet.core.encryptState('pw', JSON.stringify(F.baseState)) }), many = [];
        for (var i = 0; i < 12; i++) { many.push(F.plain({ id: 20 + i, short_id: 'p' + i, encrypted: true, state_data: sealed })); }
        h = await up({ reports: many });
        h.mode('density', 'set');
        h.$d.find('.pbs-row[data-row="density"] .pbs-value').val('compact');
        h.$d.find('.pbs-curpw').val('pw');
        h.$d.find('.pbs-preview-btn').trigger('click');
        h.end();
        h = await up();
        await sleep(1500);
        eq('K12 a preview whose dialog was closed does not come up in the next one', [h.$d.find('.pbs-step-preview').prop('hidden'), h.$d.find('.pbs-step-edit').prop('hidden'), h.$d.find('.pbs-step-preview tbody tr').length], [true, false, 0]);

        // the password's own words
        var hint = function (m) { h.mode('password', m); return h.$d.find('.pbs-pwhint').text(); };
        var words = [hint('add'), hint('change'), hint('remove')];
        ok('K13 the password hints: what each change means for readers, and what is skipped', /JSON API, dashboard tiles and self-service/.test(words[0]) && /cannot be recovered/.test(words[1]) && /Everyone on the access list/.test(words[2]), words);
        eq('K14 Remove shows its hint and no box for a new password', [h.$d.find('.pbs-row[data-row="password"] .pbs-val').prop('hidden'), h.$d.find('.pbs-pwnew').prop('hidden')], [false, true]);
        h.end();
        $(opener).remove();

        // a page that was open before js/penumbra_people.js was there gets the new file on its first press
        var helper = window.PenumbraPeople, realAlert = window.alert, said = [];
        window.alert = function (m) { said.push(String(m)); };
        delete window.PenumbraPeople;
        try { window.PenumbraBulkSet.open({ targets: [{ numericId: 11 }] }); } catch (e) { said.push(String(e)); }
        window.PenumbraPeople = helper; window.alert = realAlert;
        ok('K15 a page without the people helper: asks for a reload and opens nothing', said.length === 1 && /Reload it/.test(said[0]) && !$('.pbs-overlay').length, said);
    }

    // Leaving the page while reports are being saved (2026-12-08, bulksync2)
    async function leaveTests() {
        // what the browser sends before a page goes: it asks when a listener holds that up
        var asks = function () { var e = document.createEvent('BeforeUnloadEvent'); e.initEvent('beforeunload', false, true); window.dispatchEvent(e); return e.defaultPrevented; };
        var run = async function (save) {
            var h = await up({ saveMs: 120, save: save }), seen = [];
            var saves = function () { return h.calls.filter(function (c) { return c.url === 'save_server_state.php'; }).length; };
            h.mode('rowsPerPage', 'set');
            h.$d.find('.pbs-row[data-row="rowsPerPage"] .pbs-value').val('500');
            seen.push('form ' + asks());
            await h.preview();
            seen.push('preview ' + asks());
            h.$d.find('.pbs-apply-btn').trigger('click');
            await wait(function () { return saves() === 1; });
            seen.push('save 1 ' + asks());
            await wait(function () { return saves() === 2 || !h.$d.find('.pbs-close-btn').prop('hidden'); });
            if (saves() === 2) { seen.push('save 2 ' + asks()); }
            await wait(function () { return !h.$d.find('.pbs-close-btn').prop('hidden'); });
            seen.push('done ' + asks());
            h.$d.find('.pbs-close-btn').trigger('click');
            return seen;
        };
        eq('R1 the browser asks before the page is left while reports are being saved, and at no other time', await run(), ['form false', 'preview false', 'save 1 true', 'save 2 true', 'done false']);
        eq('R2 ...nor after a run that was stopped by a sign-out', await run(function () { return { status: 403, json: {} }; }), ['form false', 'preview false', 'save 1 true', 'done false']);
    }

    window.__run = function () { return run().catch(function (e) { R.push({ id: 'Z fatal', ok: false, info: String(e && e.stack || e) }); return R; }); };
})();

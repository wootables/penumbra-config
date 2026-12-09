# =============================================================================
# BULK SETTINGS SUITE "bulkset" (2026-10-13)
#
# Management Mode's "Bulk settings..." dialog: js/penumbra_bulkset.js works out each
# report's change in the browser and saves it through save_server_state.php;
# bulk_settings_read.php feeds it. Three parts:
#
#   BROWSER  a page + tests.js run the module under test in headless Edge, with jQuery UI,
#            js/penumbra_people.js and a mocked $.ajax (the dialog driven end to end).
#            A-* access rules  T-* tags  S-* state edits  G-* password gates
#            X-* crypto parity  P-* per-report plans + payloads  N-* the preview's notes
#            D-* the dialog  Q-* the access box  K-* Escape, Cancel and late answers
#            R-* leaving the page during a run
#            THE MODULE KEEPS COPIES of rules that live elsewhere, so the originals are read from the app each time
#            (twins(), into window.__twin): main.js's crypto, access check, tag name rule, what a save writes and its names for
#            View Options, densities and rows, the Save dialog's sealed envelope, index.php's View Options cards and its choices
#            (rows per page, header layout, Hide Empty Columns), and the server's two access rules, RUN on the lists in
#            LISTS / ENTRIES. A rule that moved turns A12, A13, T5, X5 or P31 red. Something NEW in the app that the dialog
#            neither offers nor leaves out on purpose turns S13, S14, S26-S31, D3c or D3d red: APP_MUTANTS prove it.
#   LOOK     look.py + look.js: the dialog on index.php's own stylesheets, every text in every theme (L2) and nothing cut
#            off at three widths (L3).
#   PHP      test_bulkset.php: the read endpoint's pure helpers and admin gate,
#            the save endpoint's bulk_batch / owner_id / [via] changes (source pins
#            + lifted functions), the repository button + loader + report card, index.php assets.
#
#   py -3 run.py                  candidate = the live webroot
#   py -3 run.py --app DIR        candidate = DIR (app layout; a file DIR lacks comes from live)
#   py -3 run.py --mutants | --mutant NAME[,NAME...]   single-point edits of the module (MUTANTS) and
#                                 of the app around it (APP_MUTANTS); each must turn EXACTLY its listed asserts red
#   --only browser | look | php   one part; --keep  keep the staging dir
#
# Stages into %TEMP%; writes nothing to the webroot. Needs Python 3 + websocket-client.
# =============================================================================
import html, json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
sys.path.insert(0, r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib')
import pnblift
sys.path.insert(0, HERE)
import look

# Access lists and entries, judged by the server's own functions and by the module's copies (A12, A13)
LISTS = ['public', 'Public', ' PUBLIC ', 'jdoe,public', 'public,jdoe', 'jdoe, Public ,06', 'jdoe', '', 'adminonly', 'publicity', 'public@x.org',
         'The public <pub@x.org>', 'adminonly,public', ',,public,,']
ENTRIES = ['jdoe', 'JDoe@NCSU.edu', 'Mary Smith <MSmith@ncsu.edu>', 'Pat <Pat@Gmail.com>', 'pat@gmail.com', '1102', ' Public ', 'adminonly', '',
           'Doe <jdoe@ncsu.edu.org>', 'a <b> <c@ncsu.edu>', 'x@mail.ncsu.edu']

# name -> ([(old, new), ...] applied to penumbra_bulkset.js, [asserts that must go red])
MUTANTS = {
    'adddupes':   ([("            items = items.filter(function (x) { return !have[authKey(x)]; });\n", "")],
                   ['A5', 'A18', 'N7', 'P11']),
    'removeexact': ([("            var drop = accessKeys(items);\n            out = cur.filter(function (x) { return !drop[authKey(x)]; });",
                      "            out = cur.filter(function (x) { return items.indexOf(x) < 0; });")],
                    ['A6', 'A19', 'Q23']),
    'notagsbase': ([("            body.tags_base = r.tags.slice();   // only this run's adds and removes move\n", "")],
                   ['P7']),
    # every report opened, even when only the access list / tags change: a protected
    # report then needs its password for a change that never touches its state
    'alwaysopen': ([("        if (!needState) { return Promise.resolve(finish()); }\n", "")],
                   ['P20', 'B3']),
    # a state that was opened but did not change is re-serialized instead of sent as stored
    'reserialize': ([("        if (!plan.newState || (!plan.stateTouched && !plan.pwOp)) {", "        if (!plan.newState) {")],
                    ['P13b']),
    'gatesnaps':  ([("        if (r.enc_snaps > 0) {", "        if (false) {")],
                   ['G5', 'P28']),
    'gatescan':   ([("        if (!r.encrypted) { return 'has no password'; }\n        if (!scan || !scan.snaps || !scan.tasks) {", "        if (!r.encrypted) { return 'has no password'; }\n        if (!scan) {")],
                   ['G7']),
    'gatetasks':  ([("            if (r.tasks > 0) {", "            if (false) {")],
                   ['G2']),
    'viewinvert': ([("                if (v === (o.kind === 'hide' ? 'on' : 'off')) { delete vo[o.key]; }", "                if (v === 'off') { delete vo[o.key]; }")],
                   ['D10', 'D13', 'D17', 'D18', 'D19', 'D21', 'P72', 'S8', 'S10', 'S17']),   # the dialog run hides Export: inverted, 'second' matches already
    'noclearkey': ([("            if (op.mode === 'clear') { delete s[k]; }", "            if (op.mode === 'clear') { s[k] = ''; }")],
                   ['S2', 'S24']),
    'escleak':    ([("        if (e.key !== 'Escape') { return; }\n        e.stopImmediatePropagation();\n", "        if (e.key !== 'Escape') { return; }\n")],
                   ['D15', 'K5', 'K9']),
    'noscope':    ([("        body.scope_source_query = typeof plan.newState.query === 'string' ? plan.newState.query : '';\n", "")],
                   ['P24', 'P29']),
    'samepwseal': ([("                plan.finalEncrypted = true; plan.finalPassword = spec.password.value;\n                plan.changes.push({ label: 'Password', before: 'set', after: 'changed' });",
                     "                plan.finalEncrypted = true; plan.finalPassword = ctx.currentPassword;\n                plan.changes.push({ label: 'Password', before: 'set', after: 'changed' });")],
                   ['P25', 'P31']),
    'savealways': ([("            plan.status = plan.changes.length ? 'update' : 'same';", "            plan.status = 'update';")],
                   ['P6', 'P11', 'P77', 'B2', 'B3', 'B5']),
    'nobatch':    ([("            bulk_batch: batch,\n", "")],
                   ['P2', 'D18']),
    # --- bug sweep 2026-10-13: each fix reverted must go red ---
    'syncthrow':  ([("            return Promise.reject(new Error('Incorrect Password or Corrupt Data'));\n        }", "            throw new Error('Incorrect Password or Corrupt Data');\n        }")],
                   ['B1']),
    'phantomtitle': ([("            if (replaced !== r.title) {", "            if (true) {")],
                     ['B2']),
    'titleforces': ([("        var needState = specTouchesState(spec) || titleChanged;", "        var needState = specTouchesState(spec) || !!spec.titleReplace;")],
                    ['B3']),
    'rpptype':    ([("spec.rowsPerPage.mode === 'set' && String(s.rowsPerPage) !== String(spec.rowsPerPage.value)) {", "spec.rowsPerPage.mode === 'set') {")],
                   ['B5']),
    # (2026-11-17) re-anchored: voarray (31d69c4, 2026-11-14) added the not-an-array test to this line
    'emptyvo':    ([("            if ((s.viewOptions && !Array.isArray(s.viewOptions)) || Object.keys(vo).length) { s.viewOptions = vo; }", "            s.viewOptions = vo;")],
                   ['B6']),
    'dropscope':  ([("            if (plan.scopeTables) { w.scope_tables = plan.scopeTables; }\n", "")],
                   ['B7']),
    'notabtrap':  ([("        if (e.key === 'Tab') {", "        if (false) {")],
                   ['B9', 'B10', 'B11', 'K8']),
    'nostop403':  ([("                        while (i < plans.length) {\n                            results.push({ p: plans[i++], ok: false, msg: 'not attempted: the run stopped when the session ended' });\n                        }\n                        return finishRun(results, batch);\n", "")],
                   ['B12', 'B13', 'R2']),
    'noreplaceword': ([("            if (m === 'replace' && $.trim($r.find('.pbs-replace-word').val()) !== 'REPLACE') {", "            if (false) {")],
                      ['D6']),
    # --- WCAG names 2026-10-15: each fix reverted must go red ---
    'modekeyname': ([("'\" aria-labelledby=\"' + labelId(name) + '\"' +", "'\" aria-label=\"' + esc(name) + ' change\"' +")],
                    ['D22']),
    'novaluename': ([("var h = '<select class=\"' + cls + '\"' + (name ? ' aria-label=\"' + esc(name) + '\"' : '') + '>';", "var h = '<select class=\"' + cls + '\">';")],
                    ['D23', 'D24']),
    'curpwunlinked': ([('autocomplete="off" aria-labelledby="pbsLbl-curpw" aria-describedby="pbsHint-curpw" placeholder', 'autocomplete="off" placeholder')],
                      ['D23', 'D24']),
    'pwplaceholder': ([('autocomplete="new-password" aria-label="Confirm new password" placeholder', 'autocomplete="new-password" placeholder')],
                      ['D23', 'D24']),
    # --- WCAG 2.4.3 moderate 2026-10-15: a step change hides the pressed button; focus must follow ---
    'nostepfocus': ([("        $r.find('.pbs-body').scrollTop(0);\n        focusStep(step);\n", "        $r.find('.pbs-body').scrollTop(0);\n")],
                    ['D25', 'D26', 'D27', 'D28']),
    # only the preview's landing point lost: the summary is not made focusable
    'nosumtabindex': ([("        if (!$t.is('button, input, select, textarea')) { $t.attr('tabindex', '-1'); }\n", "")],
                      ['D25', 'D28']),
    # (2026-10-21) the read failing: the sign-in dialog looked up where main.js never puts it
    'expirywrongname': ([("            var onExpired = window.Penumbra && window.Penumbra.handleSessionExpiredError;",
                          "            var onExpired = window.handleSessionExpiredError;")],
                        ['E1', 'E2']),
    # ...expiry told from the 403 alone: an admin-only denial would ask the user to sign in again
    'expiryany403': ([("if ((authHdr === 'expired' || (xhr.status === 0", "if ((xhr.status === 403 || (xhr.status === 0")],
                     ['E3']),
    # ...the header ignored: an expired sign-in (its 403 carries a message) gets an alert again
    'expirynohdr': ([("if ((authHdr === 'expired' || (xhr.status === 0", "if (((xhr.status === 0")],
                    ['E1']),
    # ...an aborted read treated as an expired sign-in
    'abortexpired': ([("            if (xhr.statusText === 'abort' || xhr.statusText === 'canceled') { return; }\n", "")],
                     ['E5']),
    # --- bulksync 2026-12-07: each fix reverted, or done half, must go red ---
    # a protected report
    'nocheck':    ([("            w.access_salt = sealed[1].access_salt;\n            w.access_check = sealed[1].access_check;\n", "")],
                   ['P31']),
    'checkother': ([("{ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' }, km, 256)", "{ name: 'PBKDF2', salt: salt, iterations: 1000, hash: 'SHA-256' }, km, 256)")],
                   ['P31', 'X5']),
    'onesalt':    ([("    function accessFields(password) {\n        var salt = window.crypto.getRandomValues(new Uint8Array(16));", "    function accessFields(password) {\n        var salt = new Uint8Array(16);")],
                   ['X6']),
    'nojournal':  ([("            w.journal = !!(plan.newState && plan.newState.viewOptions && plan.newState.viewOptions.journalEnabled);\n", "")],
                   ['P31']),
    'addnoscan':  ([("            if (!scan || !scan.snaps || !scan.tasks) { return 'could not check its snapshots and scheduled tasks'; }\n            if (r.tasks > 0)", "            if (r.tasks > 0)")],
                   ['G10']),
    # who a list lets in
    'publicalone': ([("        return splitStoredAccess(stored).some(function (x) { return isWord(x, 'public'); });", "        var e = splitStoredAccess(stored);\n        return e.length === 1 && isWord(e[0], 'public');")],
                    ['A12', 'N6', 'P10', 'P40', 'P41', 'Q25']),
    'publicdrops': ([("            out = (items.length && cur.length === 1 && isWord(cur[0], 'adminonly') ? [] : cur).concat(items);",
                      "            out = accessIsPublic(stored) ? ['public'] : (items.length && cur.length === 1 && isWord(cur[0], 'adminonly') ? [] : cur).concat(items);")],
                    ['A14', 'N6', 'N7', 'P40']),
    'admindrops': ([("(items.length && cur.length === 1 && isWord(cur[0], 'adminonly') ? [] : cur)", "cur.filter(function (x) { return !isWord(x, 'adminonly'); })")],
                   ['A16']),
    'adminstays': ([("(items.length && cur.length === 1 && isWord(cur[0], 'adminonly') ? [] : cur)", "cur")],
                   ['A9']),
    'nopublicoff': ([("                } else if (wasPublic && !plan.publicAnyway) {", "                } else if (false) {")],
                    ['P41']),
    'longlist':   ([("                if (plan.newAuth.length > 2000) {", "                if (false) {")],
                   ['P43']),
    # the options
    'nowatermark': ([("        { key: 'bareHeader',      label: 'Bare Header',         kind: 'flag' },\n        { key: 'hideWatermark',   label: 'Watermark',           kind: 'hide' }\n",
                      "        { key: 'bareHeader',      label: 'Bare Header',         kind: 'flag' }\n")],
                    ['D3c', 'P72', 'S13', 'S14', 'S17', 'S31']),
    'emptytrue':  ([("                vo[o.key] = o.kind === 'empty' ? v : true;", "                vo[o.key] = true;")],
                   ['P72', 'S15']),
    'rewriteflag': ([("                if (!v || v === viewValue(o, vo[o.key])) { return; }   // as it is: left as it was stored", "                if (!v) { return; }")],
                    ['S16', 'S18']),
    'limitinvert': ([("{ s.noLimit = spec.rowLimit === 'off'; }", "{ s.noLimit = spec.rowLimit === 'on'; }")],
                    ['P70', 'P71', 'S19']),
    'limitrewrites': ([("        if (spec.rowLimit && (spec.rowLimit === 'off') !== rowLimitOff(s.noLimit)) {", "        if (spec.rowLimit) {")],
                      ['S20']),
    'badgeskey':  ([("        if (spec.footerBadges === 'on' && s.summaryBadges === false) { delete s.summaryBadges; }", "        if (spec.footerBadges === 'on') { s.summaryBadges = true; }")],
                   ['S21']),
    'oldthemes':  ([("        return Object.prototype.hasOwnProperty.call(now, v) ? now[v] : v;", "        return v;")],
                   ['P76', 'S22']),
    'nolimitwarn': ([("            if (rowLimitOff(state.noLimit) && !rowLimitOff(ns.noLimit)) {", "            if (false) {")],
                    ['P70']),
    'nopagewarn': ([("            if (avo.hidePagination && JSON.stringify(state.rowsPerPage) !== JSON.stringify(ns.rowsPerPage)) {", "            if (false) {")],
                   ['P73']),
    'nosharewarn': ([("            if (plan.finalEncrypted && avo.presetSharing && !bvo.presetSharing) {", "            if (false) {")],
                    ['P74']),
    'tagastyped': ([("        return /^[A-Z][A-Z0-9_]{0,59}$/.test(t) ? t : '';\n    }", "        return String(raw == null ? '' : raw).toUpperCase().trim();\n    }")],
                   ['T5', 'T6']),
    # titles and subtitles
    'titleoneline': ([("                stSpec.title = next;", "                stSpec.title = plan.newTitle;")],
                     ['P50', 'P51']),
    'titlemarkup': ([("                if (plainText(raw) !== raw.replace(/\\r\\n?/g, '\\n') || (", "                if ((")],
                     ['P53']),
    'titleacross': ([(" || (oneLine(raw) === oneLine(r.title) && oneLine(next) !== plan.newTitle)) {", ") {")],
                    ['P52']),
    'longtitle':  ([("                if (plan.newTitle.length > 500) {", "                if (false) {")],
                   ['P55']),
    'cutatstart': ([("            var from = Math.max(0, at - AROUND), to = at + len + AROUND;", "            var from = 0, to = 2 * AROUND;")],
                   ['P56']),
    # the preview's notes
    'nogonename': ([("            if (gone.length) { none(quoted(gone) + ' on its access list'); }\n", "")],
                   ['N1', 'N2', 'Q17']),
    'nogonetag':  ([("            if (off.length) { none('the tag ' + quoted(off)); }\n", "")],
                   ['N3']),
    'nogonetitle': ([("            none('\"' + spec.titleReplace.find + '\" in its title');\n", "")],
                    ['N3']),
    'nogonesub':  ([("            if (!shut) { none('\"' + spec.subtitle.find + '\" in its subtitle'); }\n            else if (shut < n)", "            if (shut && shut < n)")],
                   ['N4']),
    'shutcounts': ([("            var shut = plans.filter(function (p) { return p.inSubtitle === undefined; }).length;", "            var shut = 0;")],
                   ['N5']),
    'nomarks':    ([("        if (marks) { out.push('Check the names you typed: ' + marks + '.'); }\n", "")],
                   ['N8', 'Q14']),
    'nopublicnote': ([("        if (open) {\n            out.push((n === 1 ? 'The report is'", "        if (false) {\n            out.push((n === 1 ? 'The report is'")],
                     ['N6', 'Q25']),
    'notesonce':  ([("            changed: showNotes\n", "            changed: function () { }\n")],
                   ['Q14']),
    # the box for the names
    'oddnames':   ([("                if (odd.length) {", "                if (false) {")],
                   ['Q4', 'Q5', 'Q6']),
    'adminbeside': ([("                if (items.some(function (x) { return isWord(x, 'adminonly'); }) && (m === 'add' || items.length > 1)) {", "                if (false) {")],
                    ['Q6']),
    'enterends':  ([("                if (nameIn(text)) {\n", "                if (false) {\n")],
                   ['Q9', 'Q10', 'Q12']),
    'removeasks': ([("                if (mode === 'remove') { answer(onLists(", "                if (false) { answer(onLists(")],
                   ['Q18', 'Z']),
    'removemarks': ([("            addr: function (p) { return mode === 'remove' ? '' : PP.accessAddr(p); },", "            addr: PP.accessAddr,")],
                    ['Q16', 'Q17']),
    'emptyopens': ([("                var go = mode === 'remove' ? !typed || !!last($in.val()) : nameIn($in.val());", "                var go = mode === 'remove' || nameIn($in.val());")],
                   ['Q22']),
    'onlistsall': ([("        return Object.keys(by).filter(function (k) { return !got[k] && by[k]", "        return Object.keys(by).filter(function (k) { return by[k]")],
                   ['Q20']),
    # Escape, Cancel, late answers
    'escform':    ([("        if (n && !window.confirm(", "        if (false && !window.confirm(")],
                   ['K3', 'K4', 'K5']),
    'escrepeat':  ([("        if (_dlg.running || e.repeat) { return; }   // one press, one step", "        if (_dlg.running) { return; }")],
                   ['K2', 'K3', 'K5']),
    'esclist':    ([("        if (_dlg.access && _dlg.access.closeList()) { return; }\n", "")],
                   ['K1', 'K2', 'K3', 'K5']),
    'escpreview': ([("        if (_dlg.step === 'preview') { showStep('edit'); return; }\n", "")],
                   ['D14', 'D16', 'D17', 'D18', 'D19', 'D21', 'D26', 'D27', 'D28', 'D29', 'D31']),
    'loadingkeys': ([("        $('body').append($loading);\n        window.addEventListener('keydown', onKey, true);\n", "        $('body').append($loading);\n"),
                     ("            syncRowVisibility(me.$root);\n            showStep('edit');\n", "            window.addEventListener('keydown', onKey, true);\n            syncRowVisibility(me.$root);\n            showStep('edit');\n")],
                    ['K8', 'K9', 'Z']),
    'loadingfocus': ([("        $loading.find('.pbs-dlg')[0].focus();   // the box, not its button", "        $loading.find('.pbs-cancel-btn')[0].focus();   // the box, not its button")],
                     ['K7']),
    'noabort':    ([("        if (xhr && xhr.abort) { xhr.abort(); }   // closed while it was reading\n", "")],
                   ['K9', 'K10']),
    'latepreview': ([("            if (_dlg !== me) { return; }   // closed meanwhile; a dialog opened since is for other reports\n", "            if (!_dlg) { return; }\n")],
                    ['K12']),
    'nohelper':   ([("        if (!window.PenumbraPeople) { window.alert(", "        if (false) { window.alert(")],
                   ['K15']),
    'dblapply':   ([("        if (e.originalEvent && e.originalEvent.detail > 1) { return; }   // a double click on Preview changes, which stood here: nobody has read it yet\n", "")],
                   ['D14', 'D17', 'D26', 'D32']),
    # the report open behind the dialog, the password's hints
    'nohere':     ([("        if (here && ok.some(function (x) { return x.p.r.short_id === here; })) {", "        if (false) {")],
                   ['D29']),
    'herealways': ([("        if (here && ok.some(function (x) { return x.p.r.short_id === here; })) {", "        if (here) {")],
                   ['D30']),
    'onehint':    ([("            $row.find('.pbs-pwhint').text(PW_HINTS[mode] || '');", "            $row.find('.pbs-pwhint').text(PW_HINTS.add);")],
                   ['K13']),
    # --- bulksync2 2026-12-08: each fix reverted, or done half, must go red ---
    # saves that change nothing
    'storedlook': ([("            if (!op || lookValue(k, s[k]) === lookValue(k, op.value)) { return; }", "            if (!op || s[k] === op.value) { return; }")],
                   ['P77', 'S22', 'S23']),
    'clearalways': ([("            if (!op || lookValue(k, s[k]) === lookValue(k, op.value)) { return; }", "            if (!op || (op.value && lookValue(k, s[k]) === lookValue(k, op.value))) { return; }")],
                    ['P77', 'S23']),
    'sortrewrites': ([("        if (spec.sort === 'clear' && Object.keys(s.sortCriteria || {}).length) {", "        if (spec.sort === 'clear') {")],
                     ['P77', 'S25']),
    'sortlist':   ([("        if (spec.sort === 'clear' && Object.keys(s.sortCriteria || {}).length) {", "        if (spec.sort === 'clear' && (s.sortCriteria || []).length) {")],
                   ['P79', 'S25']),
    'sortwords':  ([("return Object.keys(v).length ? Object.keys(v).length + '-column sort' : 'none';", "return v.length ? v.length + '-column sort' : 'none';")],
                   ['P79']),
    'storedwords': ([("        if (key === 'theme' || key === 'density') { v = lookValue(key, v); }\n", "")],
                    ['P76', 'P78']),
    'otherdefault': ([("var LOOK_DEFAULT = { theme: 'theme-default', density: 'standard' };", "var LOOK_DEFAULT = { theme: 'theme-default', density: 'compact' };")],
                     ['P77', 'P78', 'S2', 'S23', 'S24', 'S29']),
    # leaving the page during a run
    'noleave':    ([("        window.addEventListener('beforeunload', onLeave);\n", "")],
                   ['R1', 'R2']),
    'leavestays': ([("        window.removeEventListener('beforeunload', onLeave);\n", "")],
                   ['R1', 'R2']),
    'leaveearly': ([("                showStep('preview');\n                return;\n", "                showStep('preview');\n                window.addEventListener('beforeunload', onLeave);\n                return;\n")],
                   ['R1', 'R2']),
    # left out on purpose
    'nostatekey': ([("'layoutColumnNames', 'frozenCols', 'columnWidths',", "'layoutColumnNames', 'columnWidths',")],
                   ['S30']),
    'oldstatekey': ([("'layoutColumnNames', 'frozenCols', 'columnWidths',", "'layoutColumnNames', 'frozenCols', 'columnWidths', 'resolverLinksDefault',")],
                    ['S30']),
}

# Something new in the APP, which the dialog does not know yet: name -> (file, old, new, [asserts that must go red]). The module
# stays as it is. Until 2026-12-08 only a new View Option was noticed; a new choice or setting left the suite green.
APP_MUTANTS = {
    'app-rows':    ('index.php', '<option value="500">500</option>', '<option value="500">500</option><option value="1000">1000</option>', ['S26']),
    'app-rowsword': ('js/main.js', "'None (table hidden)'", "'None'", ['S26']),
    'app-density': ('js/main.js', "    var _spDensityLabels = {", "    var _spDensityLabels = { 'roomy': 'Roomy',", ['S27']),
    'app-layout':  ('index.php', '<input type="radio" name="headerLayout" value="split">', '<input type="radio" name="headerLayout" value="stacked"> <strong>Stacked</strong></label><label><input type="radio" name="headerLayout" value="split">', ['S28']),
    'app-default': ('js/main.js', "let currentReportDensity = 'standard';", "let currentReportDensity = 'compact';", ['S29']),
    'app-setting': ('js/main.js', "state.frozenCols = _frozenCols;", "state.frozenCols = _frozenCols; state.pageTint = 'sand';", ['S30']),
    'app-setting2': ('js/main.js', "            rowExpandDefault: isRowExpandActive,", "            rowExpandDefault: isRowExpandActive, pageTint: 'sand',\n            rowTint: 'sand',", ['S30']),
    'app-setting3': ('js/main.js', "stateObject.density = _saveLook.density;", "stateObject.density = _saveLook.density; stateObject.pageTint = 'sand';", ['S30']),
    'app-setting4': ('js/main.js', "    var _PNB_SC_KEYS = {", "    var _PNB_SC_KEYS = { pageTint: ['look', 'Page tint'],", ['S30']),
    'app-view':    ('js/main.js', "viewOptions.bareHeader = true;", "viewOptions.bareHeader = true; viewOptions.hideFooter = true;", ['S31']),
    'app-viewname': ('js/main.js', "    var _PNB_SC_VO = {", "    var _PNB_SC_VO = { hideFooter: 'Footer',", ['S13']),
    'app-card':    ('index.php', '<input type="checkbox" id="viewOptionWatermark"', '<input type="checkbox" id="viewOptionFooter"><div class="view-option-text"><strong>Footer</strong></div></label></div><div><label><input type="checkbox" id="viewOptionWatermark"', ['D3c', 'S14']),
    'app-empty':   ('index.php', '<option value="na">the N/A marker only</option>', '<option value="na">the N/A marker only</option><option value="zero">a zero</option>', ['D3d']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
app = opt('--app', LIVE)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
keep = flag('--keep')
only = opt('--only', '')

def pick(rel):
    p = os.path.join(app, rel)
    return p if os.path.isfile(p) else os.path.join(LIVE, rel)
def read(p): return open(p, 'rb').read().decode('utf-8')

def edited(name, src, edits):
    for old, new in edits:
        if src.count(old) != 1: raise SystemExit('mutant %s: anchor count %d: %r' % (name, src.count(old), old[:80]))
        src = src.replace(old, new)
    return src

def lift_main_crypto():
    src = read(pick('js/main.js'))
    a = src.find('    async function deriveGcmKey(')
    b = src.find('    // --- Snapshot-at-rest codec')
    if a < 0 or b < 0 or b < a: raise SystemExit('main.js crypto anchors not found')
    body = src[a:b]
    return ('try { window.__mainCrypto = (function () {\n' + body +
            '\nreturn { deriveGcmKey: deriveGcmKey, encryptState: encryptState, decryptState: decryptState }; })(); }'
            ' catch (e) { window.__mainCryptoErr = String(e); }\n')

def twins(changed=None):
    """changed: {file: its text}, in place of the app's own (APP_MUTANTS)."""
    of = lambda rel: (changed or {}).get(rel) or read(pick(rel))
    main_js, index = of('js/main.js'), of('index.php')
    out = ['window.__twin = {};', '(function () {']
    for name, kind in (('_pnbAccessKeyB64', 'fn'), ('_pnbAccessFields', 'fn'), ('_tagNormalize', 'fn'), ('_PNB_SC_VO', 'var'), ('_PNB_SC_KEYS', 'var'),
                       ('_spDensityLabels', 'var'), ('_pnbLookRowsWord', 'fn')):
        out += [pnblift.lift(main_js, name, lang='js', kind=kind), 'window.__twin.%s = %s;' % (name, name)]
    # how the report card and the list of reports name a theme (C1)
    out += [pnblift.lift(of('js/penumbra_repository.js'), 'dTheme', lang='js', kind='fn'), 'window.__twin.dTheme = dTheme;']
    out.append('})();')
    tell = lambda name, v: out.append('window.__twin.%s = %s;' % (name, json.dumps(v)))
    # what a save writes: the settings buildStateObject() gives a report and its View Options, and what the Save dialog sets on top
    save = re.sub(r'//.*', '', pnblift.lift(main_js, 'buildStateObject', lang='js', kind='fn'))   # without its comments
    first = re.search(r'\bconst state = \{(.*?)^\s*\};', save, re.S | re.M)
    tell('saved', sorted(set(re.findall(r'(?:^|, )\s*(\w+)(?=\s*(?::|,\s*$))', first.group(1) if first else '', re.M) +
                             re.findall(r'\bstate\.(\w+) = ', save) + re.findall(r'\bstateObject\.(\w+) = ', main_js))))
    tell('savedView', sorted(set(re.findall(r'\bviewOptions\.(\w+) = ', save))))
    # what stands in for a theme or a density that is not stored, everywhere in main.js
    none = re.findall(r"\bcurrentReport(Theme|Density) (?:=|\|\|) '([^']+)'", main_js)
    tell('none', dict((k.lower(), sorted(set(v for w, v in none if w == k))) for k in ('Density', 'Theme')))
    # the choices, as the page has them
    def options(select):
        m = re.search(r'<select id="%s"[^>]*>(.*?)</select>' % select, index, re.S)
        return re.findall(r'<option value="([^"]*)"', m.group(1)) if m else []
    tell('rows', options('rowsPerPageSelector'))
    tell('emptyCols', options('viewOptionHideEmptyMode'))
    tell('layouts', re.findall(r'<input type="radio" name="headerLayout" value="([^"]*)"[^>]*>\s*<strong>(.*?)</strong>', index, re.S))
    # what the Save dialog writes for a report with a password
    m = re.search(r'stateDataJson = JSON\.stringify\(\{(.*?)\}\);\s*savedPassword = pass;', main_js, re.S)
    out.append('window.__twin.envelope = %s;' % json.dumps(re.findall(r'^\s*(\w+):', m.group(1), re.M) if m else []))
    # the View Options tab: its cards, in order, under their names
    cards = re.findall(r'<input type="checkbox" id="viewOption\w+"[^>]*>\s*<div class="view-option-text">\s*<strong>(.*?)</strong>', index, re.S)
    tell('cards', [re.sub(r'\s*/\s*', ' / ', html.unescape(re.sub(r'<[^>]+>', '', c))).strip() for c in cards])
    tell('lists', LISTS); tell('entries', ENTRIES)
    tell('php', server_says())
    return '\n'.join(out)

SAID = []
def server_says():
    """Who a list lets in, and which identifier an entry is (LISTS, ENTRIES), by the server's own functions. Asked once."""
    if SAID: return SAID[0]
    php = '<?php\n%s\n%s\necho json_encode(array("lists" => array_map("penumbraAuthListIsPublic", %s), "keys" => array_map("extractAuthIdentifier", %s)));' % (
        pnblift.lift_file(pick('db_connection.php'), 'penumbraAuthListIsPublic'), pnblift.lift_file(pick('report_auth.php'), 'extractAuthIdentifier'),
        'json_decode(%s)' % php_str(json.dumps(LISTS)), 'json_decode(%s)' % php_str(json.dumps(ENTRIES)))
    f = os.path.join(tempfile.gettempdir(), 'pnb_bulkset_%d.php' % os.getpid())
    open(f, 'w', encoding='utf-8').write(php)
    try: said = subprocess.run([PHP, '-n', f], capture_output=True, text=True).stdout
    finally: os.remove(f)
    SAID.append(json.loads(said) if said.startswith('{') else said[:200])
    return SAID[0]
def php_str(s): return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

class Edge:
    def __init__(self, stage):
        self.hp, self.dp = free_port(), free_port()
        self.srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(self.hp), '--bind', '127.0.0.1', '--directory', stage],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
                                      '--disable-sync', '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1400,900',
                                      '--remote-debugging-port=%d' % self.dp, '--remote-allow-origins=*', 'about:blank'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ws_url = None
        for _ in range(100):
            try:
                tg = json.loads(urllib.request.urlopen('http://127.0.0.1:%d/json' % self.dp, timeout=2).read())
                pages = [t for t in tg if t.get('type') == 'page' and t.get('url', '').startswith('about:blank')]
                if pages: ws_url = pages[0]['webSocketDebuggerUrl']; break
            except Exception: pass
            time.sleep(0.2)
        if not ws_url: raise SystemExit('no Edge page target')
        self.ws = websocket.create_connection(ws_url, timeout=120)
        self.n = 0
        self.errors = []
        self.cmd('Runtime.enable'); self.cmd('Network.enable'); self.cmd('Network.setCacheDisabled', {'cacheDisabled': True})
    def cmd(self, method, params=None):
        self.n += 1; mid = self.n
        self.ws.send(json.dumps({'id': mid, 'method': method, 'params': params or {}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('method') == 'Runtime.exceptionThrown':
                self.errors.append(m['params']['exceptionDetails'].get('exception', {}).get('description') or m['params']['exceptionDetails'].get('text'))
            if m.get('id') == mid: return m
    def run_page(self, name):
        self.errors = []
        self.cmd('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (self.hp, name)})
        for _ in range(100):
            # its own address: the page of the run before still answers for a moment
            r = self.cmd('Runtime.evaluate', {'expression': "location.pathname === '/%s' && typeof window.__run" % name, 'returnByValue': True})
            if r.get('result', {}).get('result', {}).get('value') == 'function': break
            time.sleep(0.1)
        r = self.cmd('Runtime.evaluate', {'expression': 'window.__run()', 'awaitPromise': True, 'returnByValue': True})
        return r.get('result', {}).get('result', {}).get('value') or [{'id': 'Z no result', 'ok': False, 'info': json.dumps(r)[:400]}]
    def close(self):
        # asked to close: a killed Edge leaves its helpers for a moment, and they hold files in the stage folder
        for f in (lambda: self.cmd('Browser.close'), lambda: self.edge.wait(15), self.ws.close, self.edge.kill, self.srv.kill, lambda: self.srv.wait(5)):
            try: f()
            except Exception: pass

def clear(folder):
    for _ in range(50):
        shutil.rmtree(folder, ignore_errors=True)
        if not os.path.isdir(folder): return
        time.sleep(0.1)
    print('left behind: ' + folder)

def stage_page(stage, name, module_src, twin='twins.js'):
    open(os.path.join(stage, name + '_bulkset.js'), 'wb').write(module_src.encode('utf-8'))
    html = ('<!doctype html><html><head><meta charset="utf-8"><title>bulkset</title>'
            '<link rel="stylesheet" href="jquery-ui.css"><link rel="stylesheet" href="penumbra_people.css"><link rel="stylesheet" href="penumbra_bulkset.css"></head><body>'
            '<script src="jquery.js"></script><script src="jquery-ui.js"></script><script src="penumbra_people.js"></script>'
            '<script src="crypto_main.js"></script><script src="%s"></script>'
            '<script src="%s_bulkset.js"></script><script src="tests.js"></script></body></html>') % (twin, name)
    open(os.path.join(stage, name + '.html'), 'w', encoding='utf-8').write(html)
    return name + '.html'

def php_half():
    out = []
    cmd = [PHP, '-n', '-d', 'date.timezone=America/New_York', os.path.join(HERE, 'test_bulkset.php'),
           pick('bulk_settings_read.php'), pick('save_server_state.php'), pick(os.path.join('js', 'penumbra_repository.js')), pick('index.php'),
           pick(os.path.join('js', 'penumbra_bulkset.js'))]
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    for line in p.stdout.splitlines():
        m = re.match(r'\s*(PASS|FAIL)\s+(\S+)\s*(.*)', line)
        if m: out.append(('H-' + m.group(2), m.group(1) == 'PASS', m.group(3)))
    # it ends with its own count: a script that died on the way would leave its last checks out, and the run green
    if not re.search(r'^PASS: \d+ +FAIL: \d+', p.stdout, re.M): out.append(('H-died', False, (p.stdout + p.stderr)[-400:]))
    for f in ('bulk_settings_read.php', 'save_server_state.php', 'index.php'):
        l = subprocess.run([PHP, '-n', '-l', pick(f)], capture_output=True, text=True).stdout
        out.append(('H-lint-' + f, 'No syntax errors' in l, l.strip()[:200]))
    return out

def main():
    stage = tempfile.mkdtemp(prefix='pnb_bulkset_')
    shutil.copy(os.path.join(LIVE, 'js', 'jquery-3.7.1.min.js'), os.path.join(stage, 'jquery.js'))
    shutil.copy(os.path.join(LIVE, 'js', 'jquery-ui.min.js'), os.path.join(stage, 'jquery-ui.js'))
    shutil.copy(os.path.join(LIVE, 'css', 'jquery-ui.css'), os.path.join(stage, 'jquery-ui.css'))
    shutil.copy(pick(os.path.join('js', 'penumbra_people.js')), os.path.join(stage, 'penumbra_people.js'))
    shutil.copy(pick(os.path.join('css', 'penumbra_people.css')), os.path.join(stage, 'penumbra_people.css'))
    # A candidate without the module (live before the deploy) must come out RED, not crash.
    css = pick(os.path.join('css', 'penumbra_bulkset.css'))
    open(os.path.join(stage, 'penumbra_bulkset.css'), 'wb').write(open(css, 'rb').read() if os.path.isfile(css) else b'')
    shutil.copy(os.path.join(HERE, 'tests.js'), os.path.join(stage, 'tests.js'))
    open(os.path.join(stage, 'crypto_main.js'), 'w', encoding='utf-8').write(lift_main_crypto())
    open(os.path.join(stage, 'twins.js'), 'w', encoding='utf-8').write(twins())
    mod = pick(os.path.join('js', 'penumbra_bulkset.js'))
    module = read(mod) if os.path.isfile(mod) else ''
    print('candidate: %s' % app)
    edge = Edge(stage)
    rc = 0
    try:
        if one_mutant or all_mutants:
            names = one_mutant.split(',') if one_mutant else list(MUTANTS) + list(APP_MUTANTS)
            bad = 0
            for nm in names:
                if nm in APP_MUTANTS:
                    rel, old, new, want = APP_MUTANTS[nm]
                    src, twin = module, 't_%s.js' % nm
                    open(os.path.join(stage, twin), 'w', encoding='utf-8').write(twins({rel: edited(nm, read(pick(rel)), [(old, new)])}))
                else:
                    edits, want = MUTANTS[nm]
                    src, twin = edited(nm, module, edits), 'twins.js'
                res = edge.run_page(stage_page(stage, 'm_' + nm, src, twin))
                red = sorted(set(r['id'].split(' ')[0] for r in res if not r['ok']))
                good = red == sorted(want)
                bad += 0 if good else 1
                print('  %-14s %s  red=%s%s' % (nm, 'OK  ' if good else 'MISS', ','.join(red), '' if good else '   want=' + ','.join(sorted(want))))
            print('MUTANTS: %d of %d as expected' % (len(names) - bad, len(names)))
            rc = 1 if bad else 0
        else:
            page, rows = stage_page(stage, 'cand', module), []
            if only in ('', 'browser'):
                rows += [(r['id'], r['ok'], r.get('info', '')) for r in edge.run_page(page)]
                rows.append(('E-page-errors', not edge.errors, '; '.join(map(str, edge.errors))[:400]))
            if only in ('', 'look'): rows += look.run(edge, stage, read, pick, PHP)
            if only in ('', 'php'): rows += php_half()
            p = sum(1 for r in rows if r[1]); f = len(rows) - p
            for rid, okk, info in rows:
                if not okk: print('  FAIL  %s   %s' % (rid, info))
            print('PASS: %d   FAIL: %d' % (p, f))
            print('RESULT: %s' % ('GREEN' if f == 0 else 'RED'))
            rc = 0 if f == 0 else 1
    finally:
        edge.close()
        if not keep: clear(stage)
        else: print('kept ' + stage)
    sys.exit(rc)

main()

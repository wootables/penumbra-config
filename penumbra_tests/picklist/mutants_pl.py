"""picklist suite, lookup columns (2026-12-19, TEXT_LOOKUP_SPEC.md part B): each mutant a single-point revert of a build
(--dir: js/main.js, js/penumbra_fields.js, css/penumbra_fields.css; a file it lacks comes from the live webroot), run
through run.py's lookup scenarios that should catch it: exactly its `must` checks go red.

    py -3 mutants_pl.py --dir DIR [NAME,NAME]

Not here, and why: main.js's journalHost.encrypted() (lookupsetup stubs it: LS-enc tests the page's use of it), the trim in
journalHost.parseAutofill (both callers trim first: equivalent), lkAuthFailed's HTML test (an HTML answer to a JSON request
is a parsererror, caught first: equivalent).
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
_a = sys.argv[1:]
if '--dir' not in _a: sys.exit('usage: mutants_pl.py --dir DIR [NAME,NAME]')
_i = _a.index('--dir'); STAGE = _a[_i + 1]; del _a[_i:_i + 2]
FILES = ['js/penumbra_fields.js', 'css/penumbra_fields.css', 'js/penumbra_colmenu.js', 'js/penumbra_cards.js', 'js/main.js']
MJ, PF, PC = 'js/main.js', 'js/penumbra_fields.js', 'css/penumbra_fields.css'
LC = ['LC-head', 'LC-cells', 'LC-safe', 'LC-readers', 'LC-resolver', 'LC-hist', 'LC-click', 'LC-search', 'LC-pick', 'LC-save', 'LC-same', 'LC-rowmenu', 'LC-headbulk']
LB = ['LB-typed', 'LB-exact', 'LB-strict', 'LB-strict-pick', 'LB-many', 'LB-refused', 'LB-signin', 'LB-busy', 'LB-abort', 'LB-escape', 'LB-long', 'LB-conflict', 'LB-parts']
LU = ['LU-box', 'LU-confirm', 'LU-post', 'LU-undo']
LS = ['LS-render', 'LS-add', 'LS-from', 'LS-keep', 'LS-try', 'LS-custom', 'LS-custom-no', 'LS-named', 'LS-custom-keep', 'LS-strict', 'LS-rename', 'LS-save',
      'LS-saved', 'LS-saved-only', 'LS-caps', 'LS-kept', 'LS-enc', 'LS-remove', 'LS-cap-btn', 'LS-parse', 'LS-dateprompt']   # (2026-12-20, sweepfix) as run.py's
CLEAN_GATE = "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'text' && f.type !== 'lookup') || per[f.type] >= 4) return;"
CLEAN_LK = "var lk = { key: key, type: 'lookup', label: clip(f.label, 'Reviewer'), source: typeof f.source === 'string' ? f.source.trim() : '', strict: !!f.strict };"
BULK_TYPED = "        if (isTyped(def)) return [{ act: 'bulk-text',"

M = {
    # main.js: the cleaner, the kept types, the save, the heading, who / when, the editor's prompts
    'lclean': (MJ, CLEAN_GATE, "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'text') || per[f.type] >= 4) return;", 'lookup', LC + ['E-lookup']),
    'lcap': (MJ, CLEAN_GATE, "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'text' && f.type !== 'lookup') || (f.type !== 'lookup' && per[f.type] >= 4)) return;",
             'lookupsetup', ['LS-caps']),
    'lclip': (MJ, CLEAN_LK, CLEAN_LK.replace("clip(f.label, 'Reviewer')", "clip(f.label, 'Next step')"), 'lookupsetup', ['LS-caps']),
    'lsrc': (MJ, CLEAN_LK, CLEAN_LK.replace("typeof f.source === 'string' ? f.source.trim() : ''", "f.source"), 'lookupsetup', ['LS-caps']),
    'lstrictc': (MJ, CLEAN_LK, CLEAN_LK.replace("strict: !!f.strict", "strict: f.strict === true"), 'lookupsetup', ['LS-caps']),
    'lfromc': (MJ, "                if (typeof f.fromPrompt === 'string' && penumbraClipFromPrompt(f.fromPrompt)) lk.fromPrompt = penumbraClipFromPrompt(f.fromPrompt);   // (sweepfix MD5)\n", "", 'lookupsetup', ['LS-caps']),
    'loldc': (MJ, "                if (lol.length) lk.oldLabels = lol;\n", "", 'lookup,lookupfilter', ['LC-resolver', 'LC-readers', 'LF-oldname']),
    'lkept': (MJ, "f.type === 'pick' || f.type === 'date' || f.type === 'text' || f.type === 'lookup' || out.length >= 8) return;",
              "f.type === 'pick' || f.type === 'date' || f.type === 'text' || out.length >= 8) return;", 'lookupsetup', ['LS-kept']),
    'lsaveb': (MJ, "                if (f.type === 'lookup') {   // (2026-12-19, TEXT_LOOKUP_SPEC.md part B) a lookup column: its source as the editor set it",
               "                if (false) {   // (2026-12-19, TEXT_LOOKUP_SPEC.md part B) a lookup column: its source as the editor set it", 'lookupsetup', ['LS-save']),
    'ltitle': (MJ, "def.type === 'lookup' ? ' (shared lookup column)' : ' (shared pick list)'", "' (shared pick list)'", 'lookup', ['LC-head']),
    'lsetby': (MJ, "var fset = (fdefs[fi].type === 'date' || fdefs[fi].type === 'text' || fdefs[fi].type === 'lookup') ? ' set' : '';",
               "var fset = (fdefs[fi].type === 'date' || fdefs[fi].type === 'text') ? ' set' : '';", 'lookupwho', ['LW-search']),
    'lsethead': (MJ, "paintWhoHead(fwth, fields[i].label, fwh ? 'on' : 'by', fields[i].type === 'date' || fields[i].type === 'text' || fields[i].type === 'lookup');",
                 "paintWhoHead(fwth, fields[i].label, fwh ? 'on' : 'by', fields[i].type === 'date' || fields[i].type === 'text');", 'lookupwho', ['LW-heads']),
    'lsnap': (MJ, "var sfx = (f.type === 'date' || f.type === 'text' || f.type === 'lookup') ? ' SET' : '';", "var sfx = (f.type === 'date' || f.type === 'text') ? ' SET' : '';",
              'lookupwho', ['LW-snap']),
    'lprompts': (MJ, "            lookupPrompts: function () { return _pnbLookupPrompts(); },", "            lookupPrompts: function () { return []; },", 'lookupsetup',
                 ['LS-render', 'LS-add', 'LS-from', 'LS-keep', 'LS-try', 'LS-custom', 'LS-custom-no', 'LS-rename', 'LS-save', 'LS-saved', 'LS-saved-only', 'LS-dateprompt']),
    'lnamed': (MJ, "named: /\\{[a-zA-Z0-9_-]+\\}/.test(String(af.condition || ''))", "named: false", 'lookupsetup', ['LS-render']),
    # penumbra_fields.js: what main.js reads
    'ltextcol': (PF, "isTextCol: function (name) { return isTyped(defByName(name)); },", "isTextCol: function (name) { return isText(defByName(name)); },",
                 'lookupgroup', ['LG-bands']),   # (the sort reads the label through labelOf, not isTextCol)
    'llabel': (PF, "        if (isLookup(def)) return lkParts(v).label;   // (2026-12-19, part B) a lookup column's text is its label\n", "",
               'lookup,lookupfilter', ['LC-resolver', 'LC-readers', 'LF-equals', 'LF-contains', 'LF-noid', 'LF-oldname', 'LF-empty']),
    'lcounts': (PF, "if (v && lk) v = lkParts(v).label;", "", 'lookup,lookupfilter', ['LC-resolver', 'LF-values']),
    'lvalues': (PF, "        if (isTyped(def)) return textValues(def.key, 200);", "        if (isText(def)) return textValues(def.key, 200);", 'lookup,lookupfilter',
                ['LC-resolver', 'LF-values', 'LF-sort', 'LC-hist', 'LC-click', 'LC-search', 'LC-pick', 'LC-save', 'LC-same', 'LC-rowmenu', 'LC-headbulk', 'E-lookup', 'E-lookupfilter']),
                # a lookup falls to the pick-list values: it has no options, and the resolver, the box and the sort throw
    # the cell, its history, the click
    'lcell': (PF, "        if (isLookup(def)) {   // (2026-12-19, part B, 4.1) a lookup column", "        if (false) {   // (2026-12-19, part B, 4.1) a lookup column", 'lookup', ['LC-cells', 'LC-safe', 'LC-readers', 'LC-save']),
    'laria': (PF, "ariaFor(def, rk, v ? lkSays(v) : '', meta, why)", "ariaFor(def, rk, v ? lp.label : '', meta, why)", 'lookup', ['LC-cells', 'LC-save']),
    'lhisthead': (PF, "isLookup(def) ? lkSays(cur) : ", "", 'lookup', ['LC-hist']),
    'lhistlbl': (PF, "        if (isLookup(def)) return lkParts(id).label;   // (2026-12-19, part B) a lookup's label\n", "", 'lookup', ['LC-hist']),
    'lhistq': (PF, "return (isTyped(def) && id) ? '\\u201C' + s + '\\u201D' : s; }", "return (isText(def) && id) ? '\\u201C' + s + '\\u201D' : s; }", 'lookup', ['LC-hist']),
    'lshown': (PF, "        if (isLookup(def)) return lkParts(v).label;   // (2026-12-19, part B) a lookup's label\n", "", 'lookup,lookupbox', ['LC-rowmenu', 'LB-conflict']),
    'lpicker': (PF, "        if (isTyped(def)) { openTextBox(fk, rk, btn); return; }", "        if (isText(def)) { openTextBox(fk, rk, btn); return; }", 'lookup', LC[6:] + ['E-lookup']),
    'lboxguard': (PF, "if (!isTyped(def) || !h || (rk == null && !bulk)) return;", "if (!isText(def) || !h || (rk == null && !bulk)) return;", 'lookup', LC[6:] + ['E-lookup']),
    'lempty': (PC, ".journal-field-cell.is-lookup.is-empty:not([disabled]):not([aria-disabled=\"true\"])::after { content: 'Add ' attr(data-field-label); }\n", "", 'lookup', ['LC-cells']),
    # the search: by the saved lookup's key, the answer as items
    'ljfield': (PF, "        if (sid && srcSaved(def.key, src)) return { short_id: sid, jfield: def.key, term: term };\n", "", 'lookup,lookupsetup', ['LC-search', 'LS-keep', 'LS-saved']),
    'lsavedsrc': (PF, "        defs().forEach(function (f) { if (isLookup(f) && f.key) _savedSrc[f.key] = String(f.source || '').trim(); });\n", "", 'lookup,lookupsetup',
                  ['LC-search', 'LS-keep', 'LS-saved']),
    'lsavedany': (PF, "return Object.prototype.hasOwnProperty.call(_savedSrc, fk) && _savedSrc[fk] === src; }", "return Object.prototype.hasOwnProperty.call(_savedSrc, fk); }",
                  'lookupsetup', ['LS-keep']),
    'lsavedhook': (PF, "/(^|\\/)save_server_state\\.php/.test(String(s.url || ''))", "/(^|\\/)save_server_stateX\\.php/.test(String(s.url || ''))", 'lookupsetup', ['LS-saved']),
    'lsavedno': (PF, " || (data && (data.status === 'error' || data.success === false))) return;   // (2026-12-19) a refusal saved nothing", ") return;   // (2026-12-19) a refusal saved nothing", 'lookupsetup', ['LS-saved', 'LS-saved-only']),
    'ldup': (PF, "out.forEach(function (o) { if (twins[o.label] > 1) o.pnbDup = true; });", "", 'lookup,lookupbox', ['LC-search', 'LB-parts']),
    'lseen': (PF, "            if (seen[k]) return;\n", "", 'lookupbox', ['LB-parts']),
    'lidlabel': (PF, "            if (id === label) id = '';\n", "", 'lookupbox', ['LB-parts']),
    # the box: refusals, the sign-in, aborts, busy
    'lauth0': (PF, "if (xhr.status === 0 || ts === 'parsererror') return true;", "if (ts === 'parsererror') return true;", 'lookupbox', ['LB-signin']),
    'lauth403': (PF, "        if (xhr.status === 403) { var j = xhr.responseJSON; return !(j && typeof j.error === 'string' && j.error !== '' && j.error !== 'Access Denied.'); }\n", "",
                 'lookupbox', ['LB-signin']),
    'lauthpay': (PF, "var au = pe.message === 'Access Denied.';", "var au = false;", 'lookupbox', ['LB-signin']),
    'lauthclose': (PF, "                    try { resp([]); } catch (e0) { }\n                    closeDateBox(false);\n", "                    try { resp([]); } catch (e0) { }\n", 'lookupbox', ['LB-signin']),
    'labort': (PF, "if (holder.xhr !== x || ts === 'abort' || (xhr && (xhr.statusText === 'abort' || xhr.statusText === 'canceled'))) { cb({ items: [], aborted: true }); return; }",
               "if (false) { cb({ items: [], aborted: true }); return; }", 'lookupbox', ['LB-abort', 'LB-busy', 'LB-escape', 'LB-long', 'LB-conflict', 'LB-parts', 'E-lookupbox']),
               # an aborted search reads as a sign-out (status 0): the box closes, the page asks to sign in, the rest has no box
    'lprevabort': (PF, "        if (holder.xhr) { var old = holder.xhr; holder.xhr = null; try { old.abort(); } catch (e) { } }\n", "", 'lookupbox', ['LB-abort']),
    'lcloseabort': (PF, "            if (b.lk && b.lk.xhr) { var lx = b.lk.xhr; b.lk.xhr = null; try { lx.abort(); } catch (e) { } }   // (part B) a search on its way\n", "", 'lookupbox', ['LB-abort']),
    'lbusy': (PF, "        b.$el.addClass('is-busy');\n", "", 'lookupbox', ['LB-busy']),
    'lspin': (PC, "#pnbTextBox.is-busy .pnb-lookup-spin { display: block; }\n", "", 'lookupbox', ['LB-busy']),
    'lmore': (PF, "b.lk.more = r.items.length > LK_SHOW ? r.items.length : 0;", "b.lk.more = 0;", 'lookupbox', ['LB-many']),
    'lshow': (PF, "try { resp((r.aborted || go) ? [] : r.items.slice(0, LK_SHOW)); } catch (e) { }", "try { resp((r.aborted || go) ? [] : r.items); } catch (e) { }", 'lookupbox', ['LB-many']),
    'lhint': (PF, "            if (m && !data.jfield && xhr.status === 403) m += ' A lookup not saved yet is checked against the report as saved: save the report, then try again.';\n", "",
              'lookupsetup', ['LS-try']),
    # the box: what it says, strict, the pick, the row's own value
    'ltwins': (PF, "        else if (twins > 1) { msg = 'More than one match reads that: pick one from the list.'; bad = L.strict; }\n", "", 'lookup,lookupbox', ['LC-pick', 'LB-strict']),
    'lmin3': (PF, "        else if (v.length < LK_MIN) msg = LK_TYPE3;\n", "", 'lookup', ['LC-click']),
    'lminlen': (PF, "minLength: lk ? LK_MIN : 1,", "minLength: 1,", 'lookup', ['LC-click']),
    'lph': (PF, "(lk ? ' spellcheck=\"false\" placeholder=\"' + esc(LK_TYPE3) + '\"' : '')", "''", 'lookup', ['LC-click']),
    'lsaysnow': (PF, "        if (_box.lk && !bad) { lookupSaysNow(v, name, where); return; }   // (2026-12-19, part B) a lookup's line\n", "", 'lookup', ['LC-click', 'LC-search', 'LC-pick', 'LC-same']),
    'lstrictbtn': (PF, "        _box.$el.find('.pnb-textbox-save').prop('disabled', L.strict && !!v && !pk);   // (TL4) strict: Save waits for a pick\n", "", 'lookupbox', ['LB-strict']),
    'lstrictsave': (PF, "        if (v && !pk && b.lk.strict) { textSaysNow(); return; }   // (TL4) only a value picked from the list\n", "", 'lookupbox', LB[2:] + ['E-lookupbox']),
    'lpick': (PF, "if (_box && _box.lk && ui && ui.item) _box.lk.pick = { id: ui.item.pnbId || '', label: ui.item.label };", "", 'lookup,lookupbox,lookupbulk',
              ['LC-pick', 'LC-save', 'LB-strict-pick', 'LU-box', 'LU-confirm', 'LU-post', 'LU-undo']),
    'lexact': (PF, "        (L.items || []).forEach(function (it) { if (it.label === v) { n++; hit = it; } });\n", "", 'lookupbox,lookupgroup,lookupcards', ['LB-exact', 'LB-conflict', 'LG-moves', 'LD-box']),
    'lheld': (PF, "pick: start ? (again !== null ? { id: lp.id, label: lp.label, again: true } : { id: lp.id, label: lp.label, held: true }) : null", "pick: null", 'lookup', ['LC-same']),
    'lboxval': (PF, "value=\"' + esc(lk ? lp.label : start) + '\"", "value=\"' + esc(start) + '\"", 'lookup', ['LC-same']),
    'lsavebranch': (PF, "        if (_box.lk) { lookupSave(clear); return; }   // (2026-12-19, part B) a lookup column's\n", "", 'lookup', ['LC-save', 'LC-same']),
                    # the text path writes the label alone, the ID dropped, and an unchanged pick as a change
    'lvalid': (PF, "if (!id || id === label || utf8Len(id) > 200 || utf8Len(id) + 1 + utf8Len(label) > MAX_TEXT_BYTES) return label;", "if (!id) return label;", 'lookupbox', ['LB-parts']),
    'lvalclean': (PF, "id = cleanText(id); label = cleanText(label);", "id = String(id == null ? '' : id); label = String(label == null ? '' : label);", 'lookupbox', ['LB-parts']),
    'lconflictq': (PF, "                    if (isTyped(def)) heldLbl = held ?", "                    if (isText(def)) heldLbl = held ?", 'lookupbox', ['LB-conflict']),
    'lanyway': (PF, "(value ? (isTyped(def) ? 'Use mine anyway'", "(value ? (isText(def) ? 'Use mine anyway'", 'lookupbox', ['LB-conflict']),
    # the heading's bulk set
    'lbulk': (PF, BULK_TYPED, "        if (isText(def)) return [{ act: 'bulk-text',", 'lookupbulk', LU + ['E-lookupbulk']),
    'lbulkq': (PF, "label: '\\u201C' + cut(pk ? pk.label : v, 60) + '\\u201D' }", "label: pk ? pk.label : v }", 'lookupbulk', ['LU-confirm', 'LU-post']),
    'ldt': (PF, "var dt = (isDate(def) || isTyped(def)) && !!opt;", "var dt = (isDate(def) || isText(def)) && !!opt;", 'lookupbulk', ['LU-confirm']),
    # the editor
    'lrender': (PF, "            if (isLookup(d[i])) { html += lookupDefHtml(d[i]); continue; }   // (2026-12-19, part B) a lookup column\n", "", 'lookupsetup', LS + ['E-lookupsetup']),
    'lclone': (PF, "        if (isLookup(f)) {   // (2026-12-19, part B) never a pick list", "        if (false) {   // (2026-12-19, part B) never a pick list", 'lookupsetup',
               [x for x in LS if x not in ('LS-render', 'LS-add')] + ['E-lookupsetup']),   # every edit clones: the first one makes it a pick list
    'ladd': (PF, "source: first ? first.source : ''", "source: ''", 'lookupsetup', ['LS-add']),
    'laddcap': (PF, "$('#journalAddLookupBtn').prop('disabled', lock || defsOf('lookup').length >= MAX_FIELDS)", "$('#journalAddLookupBtn').prop('disabled', lock)", 'lookupsetup', ['LS-cap-btn']),
    'laddenc': (PF, "function lookupAddWhy() { var h = H(); try { return (h && typeof h.encrypted === 'function' && h.encrypted()) ? LK_ENC : ''; } catch (e) { return ''; } }",
                "function lookupAddWhy() { return ''; }", 'lookupsetup', ['LS-enc']),   # (the cap's button reads the count, not this)
    'lgrant': (PF, "return Array.isArray(v.sqlGrantTables) && v.sqlGrantTables.some(function (t) { return lkNorm(t) === want; });", "return true;", 'lookupsetup', ['LS-custom-no', 'LS-custom-keep']),
    'lnorm': (PF, ".trim().replace(/^(DBO|NC_REPORTING|FS)\\./i, '').toUpperCase(); }", ".trim().toUpperCase(); }", 'lookupsetup', ['LS-custom']),
    'loffer': (PF, "function customOffered() { var v = pvars(); return v.isGlobalAdmin === true || v.sqlGrantTables === null || (Array.isArray(v.sqlGrantTables) && v.sqlGrantTables.length > 0); }",
               "function customOffered() { return true; }", 'lookupsetup', ['LS-custom-no']),
    'lnamedc': (PF, "        if (/\\{[a-zA-Z0-9_-]+\\}/.test(String(af.condition || ''))) { back(LK_NAMED); return; }\n", "", 'lookupsetup', ['LS-named', 'LS-custom-keep']),
    'lkeep': (PF, "(held ? esc(LK_KEEP) + ' ' : '')", "''", 'lookupsetup', ['LS-keep']),
    'lfrom': (PF, "if (p) c.fromPrompt = fpClip(p.label); else delete c.fromPrompt;", "delete c.fromPrompt;", 'lookupsetup', ['LS-from', 'LS-custom', 'LS-rename', 'LS-save', 'LS-remove']),
    'lstrictedit': (PF, "        editDef(fk, function (c) { c.strict = on; });\n", "", 'lookupsetup', ['LS-strict', 'LS-rename', 'LS-save']),
    'ltrylist': (PF, "if (it.pnbId) { var s = document.createElement('span'); s.className = 'pnb-lookup-id'; s.textContent = ' (ID ' + it.pnbId + ')'; li.appendChild(s); }", "", 'lookupsetup', ['LS-keep']),
}


def run(name):
    f, old, new, scns, must = M[name]
    d = tempfile.mkdtemp(prefix='pnb_plm_')
    try:
        for rel in FILES:
            os.makedirs(os.path.join(d, os.path.dirname(rel)), exist_ok=True)
            src_f = os.path.join(STAGE, rel)
            shutil.copyfile(src_f if os.path.isfile(src_f) else os.path.join(APP, rel), os.path.join(d, rel))
        p = os.path.join(d, f)
        src = open(p, 'rb').read().decode('utf-8', 'surrogateescape')
        n = src.count(old.replace('\n', '\r\n') if f == MJ else old)
        if n != 1:
            return False, 'anchor found %d times' % n
        if f == MJ: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
        open(p, 'wb').write(src.replace(old, new).encode('utf-8', 'surrogateescape'))
        r = subprocess.run([sys.executable, '-u', os.path.join(HERE, 'run.py'), '--dir', d, '--scn', scns], capture_output=True, cwd=HERE,
                           env=dict(os.environ, PYTHONIOENCODING='utf-8'), timeout=1500)
        out = r.stdout.decode('utf-8', 'replace')
        red = sorted(set(re.findall(r'^\s+FAIL\s+(\S+)', out, re.M)))
        ok = sorted(must) == red
        return ok, 'red: %s' % ' '.join(red)
    finally:
        shutil.rmtree(d, ignore_errors=True)


if __name__ == '__main__':
    names = _a[0].split(',') if _a else list(M)
    good = bad = 0
    for nm in names:
        ok, why = run(nm)
        good += ok
        bad += (not ok)
        print('  %s  mutant %-11s turns %s red   [%s]' % ('PASS' if ok else 'FAIL', nm, ' '.join(M[nm][4]), why), flush=True)
    print('SUMMARY mutants ok=%d bad=%d' % (good, bad))
    print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')

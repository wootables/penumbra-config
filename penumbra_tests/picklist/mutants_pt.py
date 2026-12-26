"""picklist suite, text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A): each mutant a single-point revert of a build
(--dir: js/main.js, js/penumbra_fields.js, css/penumbra_fields.css; a file it lacks comes from the live webroot), run
through run.py's text scenarios that should catch it: exactly its `must` checks go red. (2026-12-19, part B) Anchored on
the build with lookup columns (the lines part B widened); mutants_pl.py has the lookup column's own.

    py -3 mutants_pt.py --dir DIR [NAME,NAME]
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
if '--dir' not in _a: sys.exit('usage: mutants_pt.py --dir DIR [NAME,NAME]')
_i = _a.index('--dir'); STAGE = _a[_i + 1]; del _a[_i:_i + 2]
FILES = ['js/penumbra_fields.js', 'css/penumbra_fields.css', 'js/penumbra_colmenu.js', 'js/penumbra_cards.js', 'js/main.js']
MJ, PF, PC = 'js/main.js', 'js/penumbra_fields.js', 'css/penumbra_fields.css'
TX_ALL = ['TX-head', 'TX-cells', 'TX-safe', 'TX-resolver', 'TX-hlkind', 'TX-hist', 'TX-click', 'TX-save', 'TX-same', 'TX-edit', 'TX-rowmenu', 'TX-headbulk']
CLEAN_GATE = "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'text' && f.type !== 'lookup') || per[f.type] >= 4) return;"
SAYS_BAD = "var bad = v.length > MAX_TEXT || bytes > MAX_TEXT_BYTES;"

M = {
    # main.js
    'tclean': (MJ, CLEAN_GATE, "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'lookup') || per[f.type] >= 4) return;",
               'text', TX_ALL[:4] + TX_ALL[5:] + ['E-text']),   # no column: the history's focus throws, the rest unrecorded
    'tcap': (MJ, CLEAN_GATE, "if (!f || (f.type !== 'pick' && f.type !== 'date' && f.type !== 'text' && f.type !== 'lookup') || (f.type !== 'text' && per[f.type] >= 4)) return;",
             'textsetup', ['TS-caps']),
    'tkept': (MJ, "f.type === 'pick' || f.type === 'date' || f.type === 'text' || f.type === 'lookup' || out.length >= 8) return;",
              "f.type === 'pick' || f.type === 'date' || f.type === 'lookup' || out.length >= 8) return;",
              'textsetup', ['TS-kept']),
    'ttitle': (MJ, "def.type === 'text' ? ' (shared text column)' : def.type === 'lookup' ? ' (shared lookup column)' : ' (shared pick list)'",
               "def.type === 'lookup' ? ' (shared lookup column)' : ' (shared pick list)'", 'text', ['TX-head']),
    'tsetby': (MJ, "var fset = (fdefs[fi].type === 'date' || fdefs[fi].type === 'text' || fdefs[fi].type === 'lookup') ? ' set' : '';",
               "var fset = (fdefs[fi].type === 'date' || fdefs[fi].type === 'lookup') ? ' set' : '';",
               'textwho', ['TW-search']),
    'tsethead': (MJ, "paintWhoHead(fwth, fields[i].label, fwh ? 'on' : 'by', fields[i].type === 'date' || fields[i].type === 'text' || fields[i].type === 'lookup');",
                 "paintWhoHead(fwth, fields[i].label, fwh ? 'on' : 'by', fields[i].type === 'date' || fields[i].type === 'lookup');", 'textwho', ['TW-heads']),
    'tsnap': (MJ, "var sfx = (f.type === 'date' || f.type === 'text' || f.type === 'lookup') ? ' SET' : '';", "var sfx = (f.type === 'date' || f.type === 'lookup') ? ' SET' : '';",
              'textwho', ['TW-snap']),
    'tsave': (MJ, "                if (f.type === 'text') {   // (2026-12-19, TEXT_LOOKUP_SPEC.md) a text column\n                    var td = { key: f.key, type: 'text', label: f.label || 'Next step' };",
              "                if (false) {   // (2026-12-19, TEXT_LOOKUP_SPEC.md) a text column\n                    var td = { key: f.key, type: 'text', label: f.label || 'Next step' };", 'textsetup', ['TS-save']),
    'tcmp': (MJ, "&& window.Penumbra.fields.isTextCol((_csSf && _csSf.delim) ? _csSf.base : cacheKey)) {", "&& false) {", 'textgroup', ['TG-bands']),
    # penumbra_fields.js: the cell, the click, the menus
    'tprint': (PC, "    .journal-field-cell.is-text > .pnb-text-val { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: break-word; }\n", "",
               'text', ['TX-print']),   # the cut stays on paper
    'tcell': (PF, "        if (isText(def)) {   // (2026-12-19, TEXT_LOOKUP_SPEC.md 4.1) a text column: its text, one line",
              "        if (false) {   // (2026-12-19, TEXT_LOOKUP_SPEC.md 4.1) a text column: its text, one line", 'text', ['TX-cells', 'TX-safe', 'TX-save']),
    'tpicker': (PF, "        if (isTyped(def)) { openTextBox(fk, rk, btn); return; }   // (2026-12-19, TL12) a text column: the box at once, no menu; (part B) a lookup column too\n", "",
                'text', ['TX-click', 'TX-save', 'TX-same', 'TX-edit', 'TX-rowmenu', 'TX-headbulk']),   # TX-click fails: the rest unrecorded
    # (no 'titems': itemsFor's text line is backed by pickItems' own, and seenCell finds the cell either way: an equivalent mutant)
    'thist': (PF, r"function histLbl(def, id, given) { var s = lblFor(def, id, given); return (isTyped(def) && id) ? '\u201C' + s + '\u201D' : s; }",
              "function histLbl(def, id, given) { return lblFor(def, id, given); }", 'text', ['TX-hist']),   # (2026-12-20, sweepfix FU4) whole
    'tvalues': (PF, "        if (isTyped(def)) return textValues(def.key, 200);", "        if (isTyped(def)) return null;", 'text,textfilter', ['TX-resolver', 'TF-values']),
    # the box
    'tsays': (PF, "v.length + ' of ' + MAX_TEXT + ' characters').toggleClass('is-bad', bad);", "'').toggleClass('is-bad', bad);",
              'textbox', ['TB-opens', 'TB-count', 'TB-order', 'TB-paste']),   # (2026-12-20, sweepfix FU3) after "Not saved yet"
    'tmax': (PF, SAYS_BAD, "var bad = bytes > MAX_TEXT_BYTES;", 'textbox,textbulk', ['TB-count', 'TU-long']),
    'tbytes': (PF, SAYS_BAD, "var bad = v.length > MAX_TEXT;", 'textbox', ['TB-bytes']),
    'tsave500': (PF, "if (v.length > MAX_TEXT || utf8Len(v) > MAX_TEXT_BYTES) { textSaysNow(); return; }", "if (false) { textSaysNow(); return; }",
                 'textbox', ['TB-count', 'E-textbox', 'TB-anyway', 'TB-bytes', 'TB-cancel', 'TB-clear', 'TB-clear-off', 'TB-conflict', 'TB-eight', 'TB-escape', 'TB-fold', 'TB-ime',
                             'TB-order', 'TB-outside', 'TB-paste', 'TB-pick', 'TB-suggest', 'TB-tab', 'TB-trim']),   # the 501st character saved: the box gone, the rest after it
    'ttrim': (PF, r".replace(/[\u202a-\u202e\u2066-\u2069]+/g, '').trim();", r".replace(/[\u202a-\u202e\u2066-\u2069]+/g, '');", 'textbox', ['TB-trim']),   # (2026-12-20, sweepfix SJ3)
    'tsuggest': (PF, "if (at === 0) starts.push(e.v); else if (at > 0) holds.push(e.v);", "if (at >= 0) starts.push(e.v);", 'textbox', ['TB-order', 'TB-eight', 'TB-fold']),
    'tfold': (PF, "var fold = window.penumbraFold || function (x) { return String(x).toLowerCase(); };", "var fold = function (x) { return String(x).toLowerCase(); };",
              'textbox', ['TB-fold']),
    'tlistesc': (PF, "            if (_box.kind === 'text' && textListOpen()) { textListClose(); return; }   // (2026-12-19) the suggestions first, then the box\n", "",
                 'textbox', ['TB-escape']),
    'tlistterm': (PF, "            if (t !== null) _box.$in.val(t);\n", "",
                  'textbox', ['TB-escape']),   # (2026-12-20, sweepfix FU9) the box's own record of what was typed
    'tenter': (PF, "        if (e.isDefaultPrevented()) return;   // the list's own key: Enter picks the suggestion the arrows reached\n", "", 'textbox', ['TB-pick']),
    'timeenter': (PF, "        if (oe.isComposing || e.keyCode === 229) return;   // an input method's Enter ends its word (Chinese, Japanese, Korean), not the box\n", "",
                  'textbox', ['TB-ime']),
    'timeesc': (PF, "            if (_box.kind === 'text' && (e.isComposing || e.keyCode === 229)) { e.stopPropagation(); return; }\n", "", 'textbox', ['TB-ime']),
    'tpaste': (PF, "    $(document).on('paste', '#pnbTextBoxIn', function (e) {", "    $(document).on('pasteX', '#pnbTextBoxIn', function (e) {", 'textbox', ['TB-paste', 'TB-trim']),
    'ttab': (PF, "    $(document).on('keydown', '#pnbDateBox, #pnbTextBox', function (e) {", "    $(document).on('keydown', '#pnbDateBox', function (e) {", 'textbox', ['TB-tab']),
    'tquote': (PF, "heldLbl = held ? quoted(def, sp[0], 80) : 'not set'", "heldLbl = held ? sp[0] : 'not set'",
               'textbox', ['TB-conflict']),
    'tanyway': (PF, "value ? (isTyped(def) ? 'Use mine anyway' : 'Set ' + esc(want) + ' anyway') : 'Clear it anyway'", "value ? 'Set ' + esc(want) + ' anyway' : 'Clear it anyway'",
                'textbox', ['TB-conflict']),
    # the heading's bulk set
    'tbulk': (PF, "        if (isTyped(def)) return [{ act: 'bulk-text',", "        if (false) return [{ act: 'bulk-text',", 'textbulk',
              ['TU-sub', 'E-textbulk', 'TU-already', 'TU-box', 'TU-clear', 'TU-confirm', 'TU-escape', 'TU-long', 'TU-post', 'TU-toast', 'TU-undo']),   # no Set...: nothing after it
    'tbulkq': (PF, r"if (b.bulk) { bulkSet(b.fk, b.bulk, v ? { id: v, label: '\u201C' + cut(v, 60) + '\u201D' } : null, b.back); return; }",
               "if (b.bulk) { bulkSet(b.fk, b.bulk, v ? { id: v, label: v } : null, b.back); return; }", 'textbulk', ['TU-confirm', 'TU-toast', 'TU-already', 'TU-escape']),
    'tdt': (PF, "var dt = (isDate(def) || isTyped(def)) && !!opt;", "var dt = isDate(def) && !!opt;", 'textbulk', ['TU-already']),
    # the editor
    'taddcap': (PF, "['Text', 'text', 'text columns']", "['Text', 'txt', 'text columns']",   # (2026-12-24, jopts) one loop for the four buttons: this one counts nothing
               
                'textsetup', ['TS-cap-btn']),
    'tclone': (PF, "        if (isText(f)) return { key: f.key, type: 'text', label: f.label, oldLabels: (f.oldLabels || []).slice() };   // (2026-12-19) never a pick list\n", "",
               'textsetup', ['TS-rename', 'TS-save', 'TS-caps', 'TS-kept', 'TS-remove', 'TS-cap-btn', 'E-textsetup']),
    'trender': (PF, "pick = !isDate(f) && !isText(f) && !isLookup(f), more", "pick = !isDate(f) && !isLookup(f), more",   # (2026-12-24, jopts) one function draws the four kinds: this one is taken for a pick list
                'textsetup', ['TS-render', 'TS-add', 'TS-rename', 'TS-save', 'TS-caps', 'TS-kept', 'TS-remove', 'TS-cap-btn', 'E-textsetup']),
    # css
    'tempty': (PC, "    content: 'Add text'; padding: 0;", "    padding: 0;", 'text', ['TX-cells']),
}


def run(name):
    f, old, new, scns, must = M[name]
    d = tempfile.mkdtemp(prefix='pnb_ptm_')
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


names = _a[0].split(',') if _a else list(M)
good = bad = 0
for nm in names:
    ok, why = run(nm)
    good += ok
    bad += (not ok)
    print('  %s  mutant %-10s turns %s red   [%s]' % ('PASS' if ok else 'FAIL', nm, ' '.join(M[nm][4]), why), flush=True)
print('SUMMARY mutants ok=%d bad=%d' % (good, bad))
print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')

# (2026-12-26, addfiles) The rows a file can go on (js/main.js, window.Penumbra.journalRows: "Add files" on the journal's Files tab asks it), lifted
# from an app tree with the app's own functions they are read by: the key, its checks, the folding, a row's snapshot. script(app) goes into a page after
# jQuery and the page's own window.Penumbra. It gives the checks
#   setRows(cols, rows, key)   the table on the page: its columns ('-NAME': a hidden one), its rows (arrays), the columns of its key (default: the first)
#   setPasted(i)               the rows from i on are pasted ones;  setKeyDirty(true): the key's columns are not the ones the report is saved with
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(os.path.dirname(HERE), '_lib')); sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib')
import pnblift, notecols_lift
def rd(p): return open(p, 'rb').read().replace(b'\0', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b):
    i = s.find(a); j = s.find(b, i) if i >= 0 else -1
    if j < 0: sys.exit('RESULT: RED (js/main.js has no "%s" ... "%s")' % (a.strip()[:60], b.strip()[:60]))
    return s[i:j]
FUNCS = ('rowFeaturesBlocked', 'cleanKeyValue', 'rowKeyBlank', 'keyCols', 'keyDirty', 'rowKeyTooLong', 'rowKeyFromMap', 'validateKey', 'computeValidity', 'rowIsPasted',
         'rowSnapValue', 'snapBytes', 'buildRowSnapshot', 'sharedOn', 'sharedNoteIn', 'rowNotesOneKeyParam', 'sharedRootIdNow')
PAGE = r'''
function jReportId() { return window.Penumbra.journalReportId; }
function noteIsPrivate(n) { return !!n && +n.IS_PRIVATE === 1; }
function _pnbScratchOn() { return _pnbScratchFrom < Infinity; }
window._penumbraJournalRowNotes = true;
window.setRows = function (cols, rows, key) {
    var names = cols.map(function (c) { return c.replace(/^-/, ''); }), tr = document.getElementById('tableHeader');
    if (!tr) { $('<table hidden><thead><tr id="tableHeader"></tr></thead></table>').appendTo(document.body); tr = document.getElementById('tableHeader'); }
    tr.innerHTML = '<th data-colname="#"></th>' + cols.map(function (c, i) { return '<th data-colname="' + names[i] + '"' + (c.charAt(0) === '-' ? ' style="display: none;"' : '') + '></th>'; }).join('');
    masterRowData = rows.map(function (r, n) { var m = new Map([['#', String(n + 1)]]); names.forEach(function (c, i) { m.set(c, r[i]); }); return m; });
    window._penumbraJournalKeyColumns = key || [names[0]];
    _pnbScratchFrom = Infinity; _jKeyAtLoad = null;
};
window.setPasted = function (i) { _pnbScratchFrom = i; };
window.setKeyDirty = function (on) { _jKeyAtLoad = on ? 'ANOTHER' : null; };
'''
def script(app):
    mj = rd(os.path.join(app, 'js', 'main.js'))
    lift = lambda n: pnblift.find(mj, n, lang='js')['text']
    return ('(function () {\nvar masterRowData = null, _pnbScratchFrom = Infinity, _jKeyAtLoad = null, KEY_SEP = "\\u241F", ROW_KEY_MAX_BYTES = 1000;\n' + notecols_lift.js(mj)
            + cut(mj, "        var KEY_DIRTY_TIP = '", '\n') + '\n' + cut(mj, '        var SNAP_VAL_MAX = ', '\n') + '\n' + cut(mj, '        var _validCache = {', '\n') + '\n'
            + cut(mj, "    var _PNB_FOLD_PAIRS = '", '    // The same with the combining accents kept') + '\n' + '\n'.join(lift(n) for n in FUNCS) + '\n'
            + cut(mj, '        // ---- (2026-12-26, addfiles) The table\'s rows', '        // (2026-12-23, fsweep) A post that got no answer') + PAGE + '})();\n')
if __name__ == '__main__': sys.stdout.buffer.write(script(sys.argv[1]).encode('utf-8'))

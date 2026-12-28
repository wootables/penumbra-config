# =============================================================================
# PICK LISTS SUITE "picklist" - BROWSER HALF (2026-11-11, PICKLIST_SPEC.md section 6)
#
# The REAL main.js and js/penumbra_fields.js through the real run path, on jrowfeat's 36-row fixture
# (stubbed query.php + manage_journal.php: harness.html is built from jrowfeat's at run time - see
# build_harness - so the fixture and the fake server stay that suite's), with a "Status" pick list.
# (2026-12-19) The text* scenarios add a "Next step" text column (TEXT_LOOKUP_SPEC.md part A); the lookup* scenarios a
# "Reviewer" lookup column (part B), with a fake get_autofill_values.php for its searches.
# (2026-12-20) textfix / lookupfix / datefix: the sweep's fixes (TEXT_LOOKUP_SPEC.md section 16).
# driver.js runs one scenario per page and records its asserts.
#
#   py -3 run.py                                   candidate = the live webroot
#   py -3 run.py --dir D                           a build laid out like the webroot (js\main.js,
#                                                  js\penumbra_fields.js, css\penumbra_fields.css,
#                                                  index.php); a file D lacks comes from the live app
#   py -3 run.py --control --dir D                 the build BEFORE pick lists (main.js / index.php without
#                                                  them, no add-on): EXACTLY CONTROL_GREEN pass
#   py -3 run.py --scn a,b    --keep    --verbose
#   py -3 run.py --lkcases F                       the autofill= readings LS-parse checks (default: the lookupsrv
#                                                  suite's autofill_cases.json, beside this suite's folder)
#
# Headless Edge over CDP (jrowfeat's flags); stages into %TEMP%; writes nothing to the webroot.
# Needs Python 3 + websocket-client.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

S2_ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # penumbra_tests
sys.path.append(os.path.join(S2_, '_lib')); import pnbserve   # the test page's web server, and the end of its browser (_lib\README.md)
HERE = os.path.join(S2_, 'picklist')
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
JRF = os.path.join(S2_, 'jrowfeat')
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_daybox.js', 'penumbra_colmenu.js']
ALL_SCN = ['flat', 'pick', 'conflict', 'failure', 'filter', 'group', 'sort', 'hist', 'kbd', 'who', 'notready', 'nofields', 'setup',
           'rowmenu', 'bulk', 'cards']   # (phase 2, 2026-11-11) the row's menu, a heading's bulk set, cards
ALL_SCN = ALL_SCN + ['date', 'datebox', 'datefilter', 'dategroup', 'datesetup', 'datewho']   # (2026-11-12) date columns, DATE_SPEC.md 3a
ALL_SCN = ALL_SCN + ['datebulk', 'datebands', 'datenest', 'datecards']   # (2026-11-12) 3b: the heading's bulk set, period bands, cards
ALL_SCN = ALL_SCN + ['text', 'textbox', 'textbulk', 'textfilter', 'textgroup', 'textsetup', 'textwho', 'textcards']   # (2026-12-19) text columns
ALL_SCN = ALL_SCN + ['lookup', 'lookupbox', 'lookupbulk', 'lookupfilter', 'lookupgroup', 'lookupsetup', 'lookupwho', 'lookupcards']   # (2026-12-19) lookup columns
ALL_SCN = ALL_SCN + ['textfix', 'lookupfix', 'datefix']   # (2026-12-20) the sweep's fixes (TEXT_LOOKUP_SPEC.md section 16)
EXPECT = {
    'flat': ['F-head', 'F-cells', 'F-pill', 'F-toggles', 'F-resolver', 'F-labeller', 'F-values', 'F-friendly', 'F-export', 'F-isolation'],
    'pick': ['P-menu', 'P-save', 'P-shows', 'P-clear', 'P-checked', 'P-same'],
    'conflict': ['C-refused', 'C-toast', 'C-anyway'],
    'failure': ['X-revert'],
    'filter': ['S-equals', 'S-oldlabel', 'S-empty', 'S-notequals'],
    'group': ['G-order', 'G-cell', 'G-moves'],
    'sort': ['O-order'],
    'hist': ['H-pop', 'H-asked'],
    'kbd': ['K-down', 'K-open'],
    'who': ['W-cells', 'W-toggle'],
    'notready': ['N-cell', 'N-add', 'N-addtext'],
    'nofields': ['Z-none'],
    'setup': ['E-render', 'E-add', 'E-rename', 'E-retire', 'E-remove-saved', 'E-remove', 'E-save', 'E-clean'],
    # (phase 2) a table row's right-click: Progress > its options; a heading: Set Progress for N shown rows > (the
    # confirmation, every kept row's key, the toast, Undo, a filtered count, a name with markup escaped); cards: the pill
    # and a field are the cell's button (the picker), the card's menu and the details window carry it
    'rowmenu': ['R-item', 'R-sub', 'R-save', 'R-head'],
    'bulk': ['B-item', 'B-sub', 'B-confirm', 'B-post', 'B-toast', 'B-undo', 'B-filtered', 'B-escape'],
    'cards': ['D-pill', 'D-pick', 'D-shows', 'D-field', 'D-empty', 'D-menu', 'D-details', 'D-label'],
    # (2026-11-12, DATE_SPEC.md 3a) a "Due" date column: the cell, its menu and save; the date box; the filters' date
    # rules and the sort; day bands; the editor, the save by type, the caps, the kept unknown type; "Due set by / on"
    'date': ['T-head', 'T-cells', 'T-resolver', 'T-hlkind', 'T-resolve', 'T-menu', 'T-save', 'T-shows', 'T-checked', 'T-clear', 'T-headbulk', 'T-rowmenu'],
    'datebox': ['X-opens', 'X-keys', 'X-phrase', 'X-bad', 'X-nextfri', 'X-save', 'X-current', 'X-escape', 'X-clear', 'X-outside', 'X-calendar', 'X-centred'],
    'datefilter': ['Y-overdue', 'Y-soon', 'Y-oldname', 'Y-later', 'Y-empty', 'Y-month', 'Y-bucket', 'Y-bucketvars', 'Y-calendar', 'Y-bucketlist', 'Y-sort'],
    'dategroup': ['Q-bands', 'Q-moves'],
    'datesetup': ['V-render', 'V-add', 'V-rename', 'V-save', 'V-caps', 'V-kept', 'V-remove', 'V-cap-btn'],
    'datewho': ['W2-heads', 'W2-search'],
    # (3b) the heading's bulk set; grouped by Due:ym; a card's pill, field and menu
    'datebulk': ['L-item', 'L-sub', 'L-confirm', 'L-post', 'L-toast', 'L-undo', 'L-box', 'L-already', 'L-clear'],
    'datebands': ['M-variants', 'M-bands', 'M-rows', 'M-moves'],
    'datenest': ['N-nested'],
    'datecards': ['DC-pill', 'DC-pick', 'DC-menu'],
    # (2026-12-19, TEXT_LOOKUP_SPEC.md part A) a "Next step" text column: the cell, its box at once, the save, the row menu,
    # history; the box (count, caps, suggestions, keys, paste, Clear / Cancel, a conflict); the heading's Set... and Clear;
    # the filters and the sort; bands; the editor, the save, the caps; "Next step set by / on"; a card's pill and menu
    'text': ['TX-head', 'TX-cells', 'TX-print', 'TX-safe', 'TX-resolver', 'TX-hlkind', 'TX-hist', 'TX-click', 'TX-save', 'TX-same', 'TX-edit', 'TX-rowmenu', 'TX-headbulk'],
    'textbox': ['TB-opens', 'TB-count', 'TB-bytes', 'TB-order', 'TB-fold', 'TB-suggest', 'TB-eight', 'TB-pick', 'TB-escape', 'TB-ime', 'TB-paste', 'TB-trim', 'TB-clear',
                'TB-clear-off', 'TB-cancel', 'TB-outside', 'TB-tab', 'TB-conflict', 'TB-anyway'],
    'textbulk': ['TU-item', 'TU-sub', 'TU-box', 'TU-confirm', 'TU-post', 'TU-toast', 'TU-undo', 'TU-already', 'TU-long', 'TU-clear', 'TU-escape'],
    'textfilter': ['TF-equals', 'TF-contains', 'TF-fold', 'TF-markup', 'TF-oldname', 'TF-empty', 'TF-notequals', 'TF-values', 'TF-sort'],
    'textgroup': ['TG-bands', 'TG-safe', 'TG-moves'],
    'textsetup': ['TS-render', 'TS-add', 'TS-rename', 'TS-save', 'TS-caps', 'TS-kept', 'TS-remove', 'TS-cap-btn'],
    'textwho': ['TW-heads', 'TW-cells', 'TW-search', 'TW-snap'],
    'textcards': ['TC-pill', 'TC-box', 'TC-menu'],
    # (2026-12-19, TEXT_LOOKUP_SPEC.md part B) a "Reviewer" lookup column: the cell (the label; its ID in its name and
    # history, never its text), what main.js's readers get, the box at once, a search by the saved lookup's key, a pick of
    # one of two people of one name, the row menu; the box (typed, exact, strict, 50 of more, refusals, the sign-in run
    # out, aborts, Escape, too long, a conflict); the heading's Set...; the filters, values and sort (labels); bands; the
    # editor (Look up from, Add lookup, Custom... by grant, {name}, strict, Try it, the save, the caps, encrypted, remove,
    # the parse the server's); "Reviewer set by / set on"; a card's pill
    'lookup': ['LC-head', 'LC-cells', 'LC-safe', 'LC-readers', 'LC-resolver', 'LC-hist', 'LC-click', 'LC-search', 'LC-pick', 'LC-save', 'LC-same', 'LC-rowmenu', 'LC-headbulk'],
    'lookupbox': ['LB-typed', 'LB-exact', 'LB-strict', 'LB-strict-pick', 'LB-many', 'LB-refused', 'LB-signin', 'LB-busy', 'LB-abort', 'LB-escape', 'LB-long', 'LB-conflict', 'LB-parts'],
    'lookupbulk': ['LU-box', 'LU-confirm', 'LU-post', 'LU-undo'],
    'lookupfilter': ['LF-equals', 'LF-contains', 'LF-noid', 'LF-oldname', 'LF-empty', 'LF-values', 'LF-sort'],
    'lookupgroup': ['LG-bands', 'LG-moves'],
    'lookupsetup': ['LS-render', 'LS-add', 'LS-from', 'LS-keep', 'LS-try', 'LS-custom', 'LS-custom-no', 'LS-named', 'LS-custom-keep', 'LS-strict', 'LS-rename', 'LS-save', 'LS-saved',
                    'LS-saved-only', 'LS-caps', 'LS-kept', 'LS-enc', 'LS-remove', 'LS-cap-btn', 'LS-parse', 'LS-dateprompt'],
    'lookupwho': ['LW-heads', 'LW-cells', 'LW-search', 'LW-snap'],
    'lookupcards': ['LD-pill', 'LD-box'],
    # (2026-12-20, TEXT_LOOKUP_SPEC.md section 16) the sweep's fixes. A text column: direction controls and text that shows
    # nothing, the box's prev, Undo (and when not), history whole, Edit it again, the sign-in, the list's typed text, the
    # sort's dates, the heading's focus, a heading's Set... that failed. A lookup column: twins read out, the line past the
    # list, Enter before the matches, a report with a password, Edit it again, the editor under a load, the prompt's name
    # clipped, Try it each, the Save refusal. A date column: the box's prev, the heading's focus.
    'textfix': ['XF-clean', 'XF-clean-box', 'XF-prev', 'XF-undo', 'XF-undo-clear', 'XF-undo-not', 'XF-hist', 'XF-again', 'XF-signin', 'XF-signin-save', 'XF-arrows',
                'XF-sort', 'XF-head', 'XF-again-bulk'],
    'lookupfix': ['KF-twins', 'KF-arrows', 'KF-early', 'KF-early-now', 'KF-early-typed', 'KF-early-strict', 'KF-enc', 'KF-again', 'KF-editor', 'KF-fromprompt', 'KF-try-each',
                  'KF-pwsave', 'KF-pwsave-off'],
    'datefix': ['DF-prev', 'DF-head'],
}
# The build before pick lists: only the toggle-only checks pass - the toggles' marks, the toggle's who column, no
# field column on a report without one. (Every E-* is red there: the hook cannot find penumbraCleanJournalFields.)
CONTROL_GREEN = ['F-toggles', 'W-toggle', 'Z-none']

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
build_dir = opt('--dir', APP)
scn_arg = opt('--scn')
control = flag('--control')
keep = flag('--keep')
verbose = flag('--verbose')
probes = opt('--probes')
mutfile = opt('--mutants')
mutonly = opt('--mutant')
shots = opt('--shots')
lk_cases = opt('--lkcases', os.path.join(os.path.dirname(HERE), 'lookupsrv', 'autofill_cases.json'))   # (2026-12-19, part B)
if args: raise SystemExit('unknown arguments: ' + ' '.join(args))

def pick_file(rel):
    p = os.path.join(build_dir, rel)
    return p if os.path.isfile(p) else os.path.join(APP, rel)
def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')
# (2026-12-19, part B) the readings LS-parse checks; none found: null, and LS-parse is red
LKCASES_JS = (json.dumps(json.load(open(lk_cases, encoding='utf-8'))) if os.path.isfile(lk_cases) else 'null').replace('</', '<\\/')

def lift_panel(index_text):
    a = index_text.find('<div id="journalRowConfig"')
    if a < 0: raise SystemExit('index.php: no #journalRowConfig')
    depth, i = 0, a
    while True:
        o = index_text.find('<div', i); c = index_text.find('</div>', i)
        if c < 0: raise SystemExit('index.php: #journalRowConfig never closes')
        if o != -1 and o < c: depth += 1; i = o + 4
        else:
            depth -= 1; i = c + 6
            if depth == 0: break
    block = index_text[a:i]
    if '<?' in block: raise SystemExit('index.php: PHP inside #journalRowConfig')
    return block

def hook(src):
    """jrowfeat's hook, with the save builder and the pick lists' cleaner exported too."""
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = ['runTableSearch', 'rebuildTableFromMasterData', 'removeGrouping', 'applyPagination', 'buildStateObject', 'penumbraCleanJournalFields',
             '_pnbHlKind', 'penumbraKeptJournalFields']   # (2026-11-12) date columns
    h = ('\r\n;try { window.__JR = { master: function () { try { return eval("masterRowData"); } catch (e) { return null; } }, get: function (n) { return eval(n); }, put: function (n, v) { window.__put = v; eval(n + " = window.__put"); } }; } catch (e) { window.__JR_ERR = String(e); }\r\n'
         'try { [' + ','.join('"%s"' % n for n in names) + '].forEach(function (k) { try { window.__JR[k] = eval(k); } catch (e) { (window.__JR_MISSING = window.__JR_MISSING || []).push(k); } }); } catch (e) { window.__JR_ERR2 = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__JR_HIDES = (window.__JR_HIDES || 0) + 1;\r\n')

PICK = ("{ key: 'status', type: 'pick', label: 'Progress', options: ["
        "{ id: 'o1', label: 'Not started', color: 'grey' }, { id: 'o2', label: 'Waiting on PI', color: 'amber', oldLabels: ['Waiting'] }, "
        "{ id: 'o3', label: 'Done', color: 'green' }, { id: 'o4', label: 'Withdrawn', retired: true }] }")
FIELDS_JS = r"""
  // index.php defines the theme resolver inline (main.js calls it while restoring a report); jrowfeat's harness predates it.
  window.penumbraResolveTheme = window.penumbraResolveTheme || function (t) { return t; };
  // picklist suite: the pick list's server values, the scenario's state, the fake field actions.
  (function () {
    var S = window.__SCN, rows = window.__rowsFixture, K = function (i) { return window.__keyOf(rows[i]); };
    window.__J.fields = { status: {} };
    window.__J.fields.status[K(2)] = { v: 'o2', by: 'lee', at: '2026-11-11 09:00:00' };
    window.__J.fields.status[K(22)] = { v: 'o3', by: 'kim', at: '2026-11-11 09:30:00' };
    window.__J.fields.status[K(6)] = { v: 'o4', by: 'pat', at: '2026-11-10 15:00:00' };
    window.__J.fieldPosts = [];
    var st = window.__STORED;
    if (S !== 'nofields') st.viewOptions.journalFields = [ %PICK% ];
    if (S === 'group') { st.groupBy = 'Progress'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (S === 'who') st.viewOptions.journalToggleWho = true;
    if (S === 'notready') window.__FIELD_READY = false;
    // (2026-11-12, DATE_SPEC.md) the date scenarios: a "Due" date column (once "Deadline") beside the pick list; K3 three
    // days ago, K23 in two days, K7 in nine, K10 a value that is not a day
    if (/^date/.test(S)) {
      var dIso = function (n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); var p = function (x) { return (x < 10 ? '0' : '') + x; };
                                return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
      window.__dIso = dIso;
      st.viewOptions.journalFields.push({ key: 'due', type: 'date', label: 'Due', oldLabels: ['Deadline'] });
      window.__J.fields.due = {};
      window.__J.fields.due[K(2)] = { v: dIso(-3), by: 'lee', at: '2026-11-11 09:00:00' };
      window.__J.fields.due[K(22)] = { v: dIso(2), by: 'kim', at: '2026-11-11 09:30:00' };
      window.__J.fields.due[K(6)] = { v: dIso(9), by: 'pat', at: '2026-11-10 15:00:00' };
      window.__J.fields.due[K(9)] = { v: '2026-02-30', by: 'odd', at: '2026-11-10 15:00:00' };
      if (S === 'datesetup') st.viewOptions.journalFields.push({ key: 'owner', type: 'multi', label: 'Owner', autofill: 'PEOPLE.NAME' });   // (2026-12-19) a type no build knows
      if (S === 'dategroup') { st.groupBy = 'Due'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (S === 'datebands') { st.groupBy = 'Due:ym'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (S === 'datenest') { st.groupBy = 'PROTOCOL TYPE,Due:ym'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (S === 'datewho') st.viewOptions.journalToggleWho = true;
    }
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part A) the text scenarios: a "Next step" text column (once "Todo") beside the pick
    // list; K3 and K23 "Call the PI" (lee, kim), K7 an accented text (pat), K10 a text with markup in it (odd)
    if (/^text/.test(S)) {
      st.viewOptions.journalFields.push({ key: 'nextstep', type: 'text', label: 'Next step', oldLabels: ['Todo'] });
      window.__J.fields.nextstep = {};
      window.__J.fields.nextstep[K(2)] = { v: 'Call the PI', by: 'lee', at: '2026-12-18 09:00:00' };
      window.__J.fields.nextstep[K(22)] = { v: 'Call the PI', by: 'kim', at: '2026-12-18 09:30:00' };
      window.__J.fields.nextstep[K(6)] = { v: 'R\u00e9sum\u00e9 review with the dean', by: 'pat', at: '2026-12-17 15:00:00' };
      window.__J.fields.nextstep[K(9)] = { v: 'Wait for the <b>sponsor</b> & reply', by: 'odd', at: '2026-12-17 16:00:00' };
      if (S === 'textsetup') st.viewOptions.journalFields.push({ key: 'owner', type: 'multi', label: 'Owner', autofill: 'PEOPLE.NAME' });
      if (S === 'textgroup') { st.groupBy = 'Next step'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (S === 'textwho') st.viewOptions.journalToggleWho = true;
    }
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part B) the lookup scenarios: a "Reviewer" lookup column (once "Owner") beside the
    // pick list, looking up from the report's "PI Name" prompt (a value column: each pick its ID, U+001F, its label); K3
    // Smith, Jane (lee), K23 and K7 two people called Smith, John (kim, pat), K10 a label typed by hand, markup in it (odd)
    if (/^lookup/.test(S)) {
      st.viewOptions.journalFields.push({ key: 'reviewer', type: 'lookup', label: 'Reviewer', source: "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", strict: false,
                                         fromPrompt: 'PI Name', oldLabels: ['Owner'] });
      window.__J.fields.reviewer = {};
      window.__J.fields.reviewer[K(2)] = { v: '001234\u001fSmith, Jane', by: 'lee', at: '2026-12-18 09:00:00' };
      window.__J.fields.reviewer[K(22)] = { v: '004321\u001fSmith, John', by: 'kim', at: '2026-12-18 09:30:00' };
      window.__J.fields.reviewer[K(6)] = { v: '009999\u001fSmith, John', by: 'pat', at: '2026-12-17 15:00:00' };
      window.__J.fields.reviewer[K(9)] = { v: 'Dr. <b>Who</b> & co', by: 'odd', at: '2026-12-17 16:00:00' };
      if (S === 'lookupgroup') { st.groupBy = 'Reviewer'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (S === 'lookupwho') st.viewOptions.journalToggleWho = true;
      window.__LK_CASES = %LKCASES%;   // the lookupsrv suite's autofill_cases.json (run.py --lkcases)
    }
  })();
""".replace('%PICK%', PICK).replace('%LKCASES%', LKCASES_JS)
SERVER_JS = r"""
    // picklist suite: the field actions (manage_journal.php's set_field / set_fields_bulk / field_history / field_status)
    var FM = (J.fields = J.fields || {});
    if (action === 'set_field' && body) {
      J.fieldPosts.push(body);
      if (window.__FIELD_FAIL) return { status: 'error', message: 'Pick lists need an update to the journal tables first.' };
      var fm = FM[body.toggle_key] = FM[body.toggle_key] || {}, cur = fm[body.row_key] ? fm[body.row_key].v : null, held = fm[body.row_key] || {};
      if ((body.prev || null) !== cur) return { status: 'success', conflict: true, v: cur, by: held.by || null, at: held.at || null };
      if ((body.value || null) === cur) return { status: 'success', unchanged: true, v: cur, by: held.by || null, at: held.at || null };
      if (body.value) fm[body.row_key] = { v: body.value, by: 'harness', at: '2026-11-11 12:00:00' }; else delete fm[body.row_key];
      return { status: 'success', unchanged: false, v: body.value || null, by: 'harness', at: '2026-11-11 12:00:00' };
    }
    if (action === 'set_fields_bulk' && body) {
      J.fieldPosts.push(body);
      if (window.__BULK_FAIL) return { status: 'error', message: 'The values could not be saved (harness).' };   // (2026-12-20, sweepfix FU3)
      var bm = FM[body.toggle_key] = FM[body.toggle_key] || {}, ch = [];
      Object.keys(body.values || {}).forEach(function (rk) {
        var c = bm[rk] ? bm[rk].v : null, v = body.values[rk] || null;
        if (c === v) return;
        if (v) bm[rk] = { v: v, by: 'harness', at: '2026-11-11 12:00:00' }; else delete bm[rk];
        ch.push({ row_key: rk, prev: c });
      });
      return { status: 'success', count: ch.length, skipped: Object.keys(body.values || {}).length - ch.length, changed: ch, by: 'harness' };
    }
    // (2026-12-20, sweepfix FU4) a scenario's own history for a column: window.__HIST_EVENTS = {toggle_key: [events]}
    if (action === 'field_history' && window.__HIST_EVENTS) {
      var hkm = /[?&]toggle_key=([^&]*)/.exec(url), hev = hkm ? window.__HIST_EVENTS[decodeURIComponent(hkm[1])] : null;
      if (hev) return { status: 'success', events: hev };
    }
    // (2026-12-19) a text column's history: from / to are the texts, no labels (TEXT_LOOKUP_SPEC.md 6.3)
    if (action === 'field_history' && /[?&]toggle_key=nextstep(&|$)/.test(url)) return { status: 'success', events: [
      { by: 'kim', at: '2026-12-17 09:00:00', from: null, to: 'Email the dept', from_label: null, to_label: null, bulk: false },
      { by: 'lee', at: '2026-12-18 09:00:00', from: 'Email the dept', to: 'Call the PI', from_label: null, to_label: null, bulk: false }] };
    // (2026-12-19, part B) a lookup column's history: from / to are the values (an ID, U+001F, its label), no labels
    if (action === 'field_history' && /[?&]toggle_key=reviewer(&|$)/.test(url)) return { status: 'success', events: [
      { by: 'kim', at: '2026-12-17 09:00:00', from: null, to: '002222\u001fDoe, Pat', from_label: null, to_label: null, bulk: false },
      { by: 'lee', at: '2026-12-18 09:00:00', from: '002222\u001fDoe, Pat', to: '001234\u001fSmith, Jane', from_label: null, to_label: null, bulk: false }] };
    if (action === 'field_history') return { status: 'success', events: [{ by: 'lee', at: '2026-11-11 09:00:00', from: null, to: 'o2', from_label: null, to_label: 'Waiting', bulk: false }] };
    if (action === 'field_status') return { status: 'success', ready: window.__FIELD_READY !== false, known: true, can_install: true };
"""
# (2026-12-19, TEXT_LOOKUP_SPEC.md part B) get_autofill_values.php: the lookup columns' searches, from six people (an ID
# each; two called Smith, John). Each ask's data is kept (window.__J_LOOKUPS); window.__LOOKUP_MODE gives a refusal
# ('404': the column gone; '403scope': a table out of scope; '403': "Access Denied."), the sign-in run out ('signin': no
# answer; 'html': the sign-in page; 'payload': "Access Denied." in a good answer), a slow answer ('slow', 700 ms) or 60
# matches ('many'). An abort rejects as jQuery's does, and is counted (window.__J_LOOKUP_ABORTS).
LOOKUP_JS = r"""
  window.__J_LOOKUPS = []; window.__J_LOOKUP_ABORTS = 0;
  (function () {
    var PEOPLE = [['Smith, Jane', '001234'], ['Smith, John', '004321'], ['Smith, John', '009999'], ['Smithers, Waylon', '007777'], ['Doe, Pat', '002222'], ['Jones, Ann', '003333']];
    var base = jQuery.ajax;
    jQuery.ajax = function (a, b) {
      var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
      if (!/get_autofill_values\.php/.test(String(opts.url || ''))) return base.apply(this, arguments);
      window.__ajaxLog.push(String(opts.url));
      var data = (opts.data && typeof opts.data === 'object') ? opts.data : {}, mode = window.__LOOKUP_MODE || '', d = jQuery.Deferred(), over = false;
      window.__J_LOOKUPS.push(JSON.parse(JSON.stringify(data)));
      var term = String(data.term || '').toLowerCase(), ids = !!data.jfield || !!data.valueColumn, rows = [];
      if (mode === 'many') for (var i = 1; i <= 60; i++) rows.push({ label: 'Smith ' + (i < 10 ? '0' : '') + i, value: 'S' + i });
      else PEOPLE.forEach(function (p) { if (p[0].toLowerCase().indexOf(term) >= 0) rows.push(ids ? { label: p[0], value: p[1] } : p[0]); });
      var no = function (status, json, text, ts) { return { xhr: { status: status, statusText: ts || 'error', responseJSON: json, responseText: text != null ? text : (json ? JSON.stringify(json) : '') }, ts: ts || 'error' }; };
      var bad = mode === '404' ? no(404, { error: 'This lookup column is not available on this report now. Reload the page.' })
              : mode === '403scope' ? no(403, { error: 'Access Denied: this table is not in your report or grant scope.' })
              : mode === '403' ? no(403, { error: 'Access Denied.' })
              : mode === 'signin' ? no(0, null, '')
              : mode === 'html' ? no(200, null, '<!DOCTYPE html><html><body>Sign in</body></html>', 'parsererror') : null;
      var resp = mode === 'payload' ? { error: 'Access Denied.' } : rows;
      var t = setTimeout(function () {
        over = true;
        if (bad) { try { if (opts.error) opts.error(bad.xhr, bad.ts, 'error'); } catch (e) { } d.reject(bad.xhr, bad.ts, 'error'); return; }
        try { if (opts.success) opts.success(resp, 'success', { status: 200 }); } catch (e) { window.__errors.push('lookup success threw: ' + String(e)); }
        d.resolve(resp, 'success', { status: 200 });
      }, mode === 'slow' ? 700 : 20);
      var p = d.promise();
      p.abort = function () { if (over) return; over = true; clearTimeout(t); window.__J_LOOKUP_ABORTS++; d.reject({ status: 0, statusText: 'abort' }, 'abort', 'abort'); };
      return p;
    };
  })();
"""

def build_harness(panel, index_text=''):
    # (phase 2) the card view's host, as the index.php under test draws it
    m = re.search(r'<div id="pnbCardsHost"[^\n]*', index_text or '')
    host = m.group(0) if m else ''
    h = open(os.path.join(JRF, 'harness.html'), encoding='utf-8').read()
    edits = [
        ('<link rel="stylesheet" href="main.css">', '<link rel="stylesheet" href="main.css">\n<link rel="stylesheet" href="penumbra_fields.css">'),
        ("    window.__queryResponse = { data: rows };\n  })();", "    window.__queryResponse = { data: rows };\n  })();" + FIELDS_JS),
        ("    if (!action && opts.data) { try { body = JSON.parse(opts.data); action = body.action; } catch (e) { } }",
         "    if (opts.data && typeof opts.data === 'string') { try { body = JSON.parse(opts.data); if (!action) action = body.action; } catch (e) { } }"),
        ("    if (action === 'toggles') return { status: 'success', installed: true, toggles: JSON.parse(JSON.stringify(J.toggles)) };",
         "    if (action === 'toggles') return { status: 'success', installed: true, toggles: JSON.parse(JSON.stringify(J.toggles)),"
         " fields: JSON.parse(JSON.stringify(J.fields || {})), field_ready: window.__FIELD_READY === false ? false : true };" + SERVER_JS),
        # (2026-12-19, part B) the lookup columns' searches, before jQuery.getJSON and the rest call jQuery.ajax
        ("  jQuery.getJSON = function (u, x, cb) {", LOOKUP_JS + "  jQuery.getJSON = function (u, x, cb) {"),
        # (phase 2) the card view for the cards scenario alone, before the menu engine, as index.php loads them
        ('<script src="main_jr.js"></script>', '<script>window.__MU = (/[?&]mu=([^&]*)/.exec(location.search) || [])[1] || "";'
         'function __src(n, x) { return (window.__MUF && window.__MUF[window.__MU] && window.__MUF[window.__MU][n + "." + x]) ? "mu_" + window.__MU + "_" + n + "." + x : n + "." + x; }</script>\n'
         '<script src="muf.js"></script>\n'
         '<script>if (/hl/.test(window.__SCN)) document.write(\'<script src="penumbra_colfmt.js"></scr\' + \'ipt>\');</script>\n'
         '<script>document.write(\'<script src="\' + __src("main_jr", "js") + \'"></scr\' + \'ipt>\');</script>\n'
         '<script>if (/list/i.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_grouplist.css"><script src="\' + __src("penumbra_grouplist", "js") + \'"></scr\' + \'ipt>\');</script>\n'
         '<script>if (/pdf/i.test(window.__SCN)) document.write(\'<script src="jspdf-2.5.1.umd.min.js"></scr\' + \'ipt><script src="jspdf-autotable-3.5.23.min.js"></scr\' + \'ipt>\');</script>\n'
         '<script>if (/cards/.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_colmenu.css"><link rel="stylesheet" href="\' + __src("penumbra_cards", "css") + \'"><script src="\' + __src("penumbra_cards", "js") + \'"></scr\' + \'ipt>\');</script>\n'
         '<script src="penumbra_colmenu.js"></script>\n<script src="penumbra_fields.js"></script>'),
        ('<div id="groupedResultsContainer" style="display:none"></div>', '<div id="groupedResultsContainer" style="display:none"></div>' + host),
        ('<!--JR_VIEW_OPTIONS-->', panel),
        ("    setTimeout(function () {\n", "    setTimeout(function __ans() {\n      if (document.readyState === 'loading') { setTimeout(__ans, 5); return; }   // cards probes: no answer before the page's scripts are in\n"),
    ]
    for old, new in edits:
        if h.count(old) != 1: raise SystemExit('harness: jrowfeat anchor found %d times: %r' % (h.count(old), old[:80]))
        h = h.replace(old, new)
    return h

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_nt_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
shutil.copyfile(pick_file(os.path.join('css', 'main.css')), os.path.join(stage, 'main.css'))   # (2026-12-25, notebtns) the build's own, not live's: --dir tested the page with another style sheet
drv = open(os.path.join(HERE, 'driver.js'), encoding='utf-8').read()
anchor = "  (async function () {\n    try {\n      await boot();"
assert drv.count(anchor) == 1, drv.count(anchor)
drv = drv.replace(anchor, "  // ---- probes ----\n" + re.sub(r'//FIXTURE-BEGIN.*?//FIXTURE-END', '', open(probes, encoding='utf-8').read(), flags=re.S) + "\n" + anchor)
open(os.path.join(stage, 'driver.js'), 'w', encoding='utf-8', newline='').write(drv)
fjs, fcss = os.path.join(build_dir, 'js', 'penumbra_fields.js'), os.path.join(build_dir, 'css', 'penumbra_fields.css')
open(os.path.join(stage, 'penumbra_fields.js'), 'w', encoding='utf-8').write(read_b(fjs) if (os.path.isfile(fjs) and not control) else '/* no add-on in this build */')
open(os.path.join(stage, 'penumbra_fields.css'), 'w', encoding='utf-8').write(read_b(fcss) if (os.path.isfile(fcss) and not control) else '')
# (phase 2) the menu engine and the card view under test (the LIBS copy of the engine is live's)
for _rel, _name in ((os.path.join('js', 'penumbra_colmenu.js'), 'penumbra_colmenu.js'), (os.path.join('js', 'penumbra_cards.js'), 'penumbra_cards.js'),
                    (os.path.join('css', 'penumbra_cards.css'), 'penumbra_cards.css'), (os.path.join('css', 'penumbra_colmenu.css'), 'penumbra_colmenu.css'),
                    (os.path.join('js', 'penumbra_colfmt.js'), 'penumbra_colfmt.js'),
                    (os.path.join('js', 'penumbra_grouplist.js'), 'penumbra_grouplist.js'), (os.path.join('css', 'penumbra_grouplist.css'), 'penumbra_grouplist.css'),
                    (os.path.join('js', 'jspdf-2.5.1.umd.min.js'), 'jspdf-2.5.1.umd.min.js'), (os.path.join('js', 'jspdf-autotable-3.5.23.min.js'), 'jspdf-autotable-3.5.23.min.js')):
    _p = os.path.join(build_dir, _rel)
    open(os.path.join(stage, _name), 'w', encoding='utf-8').write(read_b(_p if os.path.isfile(_p) else os.path.join(APP, _rel)))

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
                         '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling', '--user-data-dir=' + os.path.join(stage, 'profile'), '--window-size=1500,900',
                         '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

import base64
MUT = []
if mutfile:
    ns = {}
    exec(compile(open(mutfile, encoding='utf-8').read(), mutfile, 'exec'), ns)
    MUT = [m for m in ns['MUTANTS'] if not mutonly or m[0] in mutonly.split(',')]
def run_page(scn, mu=''):
    t = jget('/json/new?about:blank', 'PUT')
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=300, suppress_origin=True)
    n = [0]
    def call(m, p=None):
        n[0] += 1; mid = n[0]
        ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    try:
        call('Network.enable')
        call('Network.setCacheDisabled', {'cacheDisabled': True})
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        call('Page.bringToFront')
        url_ = 'http://127.0.0.1:%d/harness.html?id=jrfix&scn=%s&mu=%s' % (hp, scn, mu)
        pnbserve.open_page(call, url_)
        t0 = t1 = time.time(); began = False; tries = 0
        while time.time() - t0 < 150:
            time.sleep(0.05)
            # (a script the small server dropped on a busy machine: the driver never ran, and the scenario stood until its time was up)
            if not began and time.time() - t1 > 12:
                began = bool(call('Runtime.evaluate', {'expression': '!!window.__R', 'returnByValue': True}).get('result', {}).get('value'))
                if not began and tries < 4:
                    tries += 1; print('   (%s: a script did not load, the page is opened again)' % scn, flush=True)
                    call('Page.navigate', {'url': url_}); t0 = t1 = time.time()
            q = call('Runtime.evaluate', {'expression': 'window.__CDPREQ ? JSON.stringify(window.__CDPREQ) : null', 'returnByValue': True}).get('result', {}).get('value')
            if q:
                for m_, p_ in json.loads(q):
                    if m_ == 'shot':
                        d_ = call('Page.captureScreenshot', {'format': 'png'}).get('data')
                        if d_ and shots:
                            os.makedirs(shots, exist_ok=True)
                            open(os.path.join(shots, p_ + (('_' + mu) if mu else '') + '.png'), 'wb').write(base64.b64decode(d_))
                    else:
                        tc_ = time.time(); call(m_, p_)
                        if time.time() - tc_ > 5: print('   (slow: %s %s %.0f s)' % (m_, json.dumps(p_)[:120], time.time() - tc_), flush=True)
                call('Runtime.evaluate', {'expression': 'window.__CDPREQ = null'})
                continue
            v = call('Runtime.evaluate', {'expression': 'window.__JRDONE ? JSON.stringify(window.__JRRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        st = call('Runtime.evaluate', {'expression': 'JSON.stringify({scn: window.__SCN, ready: document.readyState, q: window.__queryDone, hides: window.__JR_HIDES, pend: window.__jPending, errs: (window.__errors || []).slice(0, 5), hook: window.__JR_ERR || null, jq: typeof jQuery, pen: typeof (window.Penumbra || {}).cards, vis: document.visibilityState, done: window.__R ? window.__R.asserts.map(function (a) { return a.id + (a.ok ? "" : "!"); }).join(" ") : null})', 'returnByValue': True}).get('result', {}).get('value')
        return {'fatal': 'timeout (180 s) ' + str(st)}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

try:
    main_path, index_path = pick_file(os.path.join('js', 'main.js')), pick_file('index.php')
    print('main.js:   %s%s\nindex.php: %s\nadd-on:    %s' % (main_path, '   (CONTROL)' if control else '', index_path, 'none' if control else fjs))
    open(os.path.join(stage, 'main_jr.js'), 'wb').write(hook(read_b(main_path)).encode('utf-8', 'surrogateescape'))
    _ptxt = open(probes, encoding='utf-8').read()
    _m = re.search(r'//FIXTURE-BEGIN(.*?)//FIXTURE-END', _ptxt, re.S)
    if _m:
        _end = FIELDS_JS.rindex('  })();')
        FIELDS_JS = FIELDS_JS[:_end] + _m.group(1) + FIELDS_JS[_end:]
    open(os.path.join(stage, 'harness.html'), 'w', encoding='utf-8').write(build_harness(lift_panel(read_b(index_path)), read_b(index_path)))
    muf = {}
    base = {'main_jr.js': (hook(read_b(main_path))), 'penumbra_cards.js': None, 'penumbra_cards.css': None, 'penumbra_grouplist.js': None}
    for n_ in ('penumbra_cards.js', 'penumbra_cards.css', 'penumbra_grouplist.js'): base[n_] = open(os.path.join(stage, n_), encoding='utf-8').read()
    for m_ in MUT:
        name_, file_, old_, new_ = m_[0], m_[1], m_[2], m_[3]
        fn_ = 'main_jr.js' if file_.endswith('main.js') else os.path.basename(file_)
        src_ = base[fn_]; o_, w_ = old_, new_
        if src_.count(o_) != 1 and '\r\n' in src_: o_, w_ = old_.replace('\n', '\r\n'), new_.replace('\n', '\r\n')
        if src_.count(o_) != 1: raise SystemExit('mutant %s: %d matches' % (name_, src_.count(o_)))
        open(os.path.join(stage, 'mu_' + name_ + '_' + fn_), 'wb').write(src_.replace(o_, w_).encode('utf-8', 'surrogateescape'))
        muf[name_] = {fn_: 1}
    open(os.path.join(stage, 'muf.js'), 'w').write('window.__MUF = ' + json.dumps(muf) + ';')
    if MUT:
        killed = 0
        for m_ in MUT:
            want_ = set(m_[4]); scns_ = m_[5]; red_ = set(); fat_ = []
            for s_ in scns_:
                r_ = run_page(s_, m_[0])
                if r_.get('fatal'): fat_.append(str(r_.get('fatal'))[:160])
                red_ |= set(a['id'] for a in (r_.get('asserts') or []) if not a['ok'])
                if verbose: print('   ' + s_ + ': ' + ' | '.join(a['id'] + ' ' + a['detail'][:300] for a in (r_.get('asserts') or []) if not a['ok']))
            ok_ = want_ <= red_
            killed += ok_
            print('  %s %-34s red: %s%s%s' % ('killed  ' if ok_ else 'SURVIVED', m_[0], ' '.join(sorted(red_)) or '-', '   wanted: ' + ' '.join(sorted(want_)) if not ok_ else '', '   ' + ' '.join(fat_) if fat_ else ''))
        print('MUTANTS killed=%d of %d' % (killed, len(MUT)))
        raise SystemExit(0 if killed == len(MUT) else 1)
    names = scn_arg.split(',') if scn_arg else re.findall(r'^\s*S\.(\w+) = async function', open(probes, encoding='utf-8').read(), re.M)
    p = f = 0; passed = []; failed = []
    for s in names:
        t_ = time.time(); r = run_page(s)
        print('=== ' + s + ' (%.0f s)' % (time.time() - t_) + ('  FATAL ' + str(r.get('fatal'))[:600] if r.get('fatal') else ''))
        if r.get('fatal'): f += 1; failed.append('FATAL-' + s)
        if r.get('errors'): print('   page errors: ' + str(r.get('errors'))[:600])
        if r.get('missing') or r.get('hookErr'): print('   hook: ' + str(r.get('missing')) + ' ' + str(r.get('hookErr')))
        for a in (r.get('asserts') or []):
            print('  %s %s: %s' % ('ok ' if a['ok'] else 'BUG', a['id'], a['detail'][:1800]))
            if a['ok']: p += 1
            else: f += 1; failed.append(a['id'])
    print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
    if control:
        want = [a for a in CONTROL_GREEN if any(a in EXPECT[s] or a == 'E-' + s for s in names)]
        good = sorted(passed) == sorted(want)
        print('CONTROL: %s (expected green only: %s)' % ('as expected' if good else 'NOT as expected', ' '.join(want)))
        print('RESULT: GREEN' if good else 'RESULT: RED')
    else:
        print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv, keep=keep)

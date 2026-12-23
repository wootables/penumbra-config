# =============================================================================
# ACTLIST SUITE (2026-12-18) - the action list: a reader's view changes from a fixed list of steps (js/penumbra_actions.js,
# the checks and the steps), main.js's window.Penumbra.actions (the lazy loader) and window.Penumbra.actionsApi (the
# Stacked layout's open groups, as a view link keeps them), index.php's PENUMBRA_ACTIONS_ASSETS. The REAL main.js on the
# pvshade harness, as the groupapply suite builds it (the REAL grouping dialog and pivot builder lifted from the index.php
# under test, js/search_builder.js, the List layout), PLUS what the steps run through: the column menu
# (js/penumbra_colmenu.js), the card view (js/penumbra_cards.js, its status bar segment and host lifted), Quick actions
# (js/penumbra_palette_boot.js; the filter step writes the filter box itself since raifix 12-20), the chart builder (#visualizationLightbox
# lifted, Chart.js and js/penumbra_charts.js loaded by main.js from js/), the clear-filter button, the real pager and
# density lists, and the grouping / pivot modules (loaded on first use). See driver.js. Headless Edge over CDP; stages
# into %TEMP%\pnb_al_*; writes nothing to the webroot.
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn a,b]
# --control = live: the checks in LIVE_RED red (fixes not live yet), every other check green. Empty LIVE_RED once its
#   fix is deployed (32911ad put the action list live, b84eb14 its density-undo fix; raifix 12-20: a filter over a pivot,
#   a query written again condition by condition).
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js',
        'penumbra_colwidths.js', 'penumbra_presets.js', 'penumbra_grouplist.js', 'search_builder.js',
        'penumbra_keys.js', 'penumbra_colmenu.js', 'penumbra_cards.js', 'penumbra_palette_boot.js', 'penumbra_palette.js',
        'penumbra_groupapply.js', 'penumbra_pivotapply.js']
CSSF = ['density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_colmenu.css', 'penumbra_cards.css', 'penumbra_palette.css']
# main.js loads these itself, from js/ (the chart builder's first open)
JSDIR = ['chart-4.5.1.min.js', 'chartjs-plugin-datalabels-2.0.0.min.js', 'chartjs-chart-treemap-3.1.0.min.js', 'chartjs-chart-sankey-0.19.1.min.js', 'penumbra_charts.js', 'penumbra_geo_us.js']
# x*: the flat table (the report offers cards); g*: grouped by H_GROUP, every level open; p*: the harness's saved pivot
SCN = ['xdesc', 'xcheck', 'xapply', 'xfail', 'xdens', 'xcards', 'xchart', 'xrestrict', 'gstep', 'pstep']
CHK = {
    'xdesc': ['lazyBefore', 'lazyAfter', 'descList', 'descAvail', 'descCols', 'descNow', 'descHook', 'checkNoApply'],
    'xcheck': ['ckNotList', 'ckTooMany', 'ckNotObj', 'ckNoAction', 'ckUnknown', 'ckSetting', 'ckNoSettings', 'ckNeed', 'ckDir', 'ckThen',
               'ckCol', 'ckHidden', 'ckCase', 'ckChainShow', 'ckChainHide', 'ckNotGrouped', 'ckChainGroup', 'ckGroupBad', 'ckChartLast',
               'ckAlready', 'ckValues', 'ckNoPivot', 'ckFreezeCards', 'ckSummary', 'ckShowOnly', 'ckNothing'],
    'xapply': ['apSort', 'apUndo', 'apUndoOnce', 'apCols', 'apColsUndo', 'apShowUndo', 'apLook', 'apLookUndo', 'apFilter', 'apFilterUndo',
               'apClear', 'apClearUndo', 'apStale', 'apBusy', 'apTwice', 'apFilterText', 'apFilterQuery'],
    'xfail': ['fRun', 'fBack', 'fNoUndo', 'fCheckFirst'],
    'xdens': ['dnSetup', 'dnApply', 'dnUndo'],
    'xcards': ['cdOn', 'cdUndoView', 'cdUndoSize', 'cdFreeze'],
    'xchart': ['chApply', 'chOpenRefused', 'chUndo'],
    'xrestrict': ['rsDesc', 'rsHide', 'rsSort', 'rsClosed', 'rsOpen'],   # rsClosed, rsOpen, pKept: (2026-12-22, viewfix)
    'gstep': ['gDesc', 'gLayout', 'gLayoutUndo', 'gCollapse', 'gCollapseUndo', 'gExpandUndo', 'gSort', 'gSortUndo', 'gUngroup', 'gUngroupUndo',
              'gGroup', 'gGroupUndo', 'gFreeze'],
    'pstep': ['pRefuse', 'pChain', 'pLeave', 'pLeaveUndo', 'pFilter', 'pFilterUndo', 'pClear', 'pKept'],
}
QS = {}
# the checks live fails until their fix is deployed (see --control). Empty: raifix (12-20) is live (before it, the step
# went through Quick actions, which wrote (A = x or A = y) and B > 0 as ONE quoted phrase, kept 0 rows and said ok)
# live too, viewfix 2026-12-22: a viewer's question first in Quick actions; the day, the years and what is closed told to the plan
LIVE_RED = []
STATIC = ['S-asset', 'S-loader', 'S-hook', 'S-doc', 'S-emdash']
NEW = None   # every check is new: live has no action list
M_LOAD = "                    var src = (window.PENUMBRA_ACTIONS_ASSETS && window.PENUMBRA_ACTIONS_ASSETS.js) || 'js/penumbra_actions.js';"
MUTANTS = {
    # the loader, the asset line, the hook
    'm-lazy': ([('main', M_LOAD, "                    var src = 'js/penumbra_actions.js';")], ['L-xdesc-lazyAfter', 'S-loader'], ['xdesc']),
    'm-asset': ([('index', "    window.PENUMBRA_ACTIONS_ASSETS = {\n", "    window.PENUMBRA_ACTIONS_ASSETS_OFF = {\n")], ['S-asset'], []),
    'm-open': ([('main', "            openNow: function () { try { return _pnbViewLinkStackNow(); } catch (eAo) { return null; } },", "            openNow: function () { return null; },")],
               ['L-gstep-gCollapseUndo', 'L-gstep-gExpandUndo'], ['gstep']),
    # check: the page as the list leaves it, the hidden column, the settings, a chart last
    'm-chain': ([('mod', "                    out.push(f);\n                    f.next(S);\n", "                    out.push(f);\n")],
                ['L-xcheck-ckChainShow', 'L-xcheck-ckChainHide', 'L-xcheck-ckChainGroup', 'L-xcheck-ckFreezeCards', 'L-pstep-pChain'], ['xcheck', 'pstep']),
    'm-hidden': ([('mod', "        if (!c.visible) return c.colName + ' is hidden: show it first, then ' + verb + ' it.';\n", "")], ['L-xcheck-ckHidden', 'L-xcheck-ckChainHide'], ['xcheck']),
    'm-keys': ([('mod', "            if (allowed.indexOf(keys[k]) < 0) return", "            if (false) return")], ['L-xcheck-ckSetting', 'L-xcheck-ckNoSettings'], ['xcheck']),
    'm-chartlast': ([('mod', "        if (a.id === 'chart' && i < n - 1) return", "        if (false) return")], ['L-xcheck-ckChartLast'], ['xcheck']),
    # (2026-12-22, viewfix) what the report closes to its viewers
    'm-shutgroup': ([('mod', "(closed(W().groupApi) ? CLOSED_GROUPS : true)", "true")], ['L-xrestrict-rsClosed'], ['xrestrict']),
    'm-shutpivot': ([('mod', "(closed(W().pivotApi) ? CLOSED_PIVOTS : true)", "true")], ['L-xrestrict-rsClosed', 'L-pstep-pKept'], ['xrestrict', 'pstep']),
    'm-shutleave': ([('mod', "(closed(W().pivotApi) ? KEPT_PIVOT + '.' : true)", "true")], ['L-pstep-pKept'], ['pstep']),
    'm-shutsay': ([('mod', "(closed(W().pivotApi) ? KEPT_PIVOT + ': ' : 'Leave the pivot first: ')", "'Leave the pivot first: '")], ['L-pstep-pKept'], ['pstep']),
    'm-shutall': ([('mod', "    function closed(api) { try { return !!(api && api.state().restricted); }", "    function closed(api) { try { return true; }")], ['L-xrestrict-rsOpen', 'L-pstep-pRefuse'], ['xrestrict', 'pstep']),
    'm-pivotgate': ([('mod', "    function notPivot(S, what) { return S.mode === 'pivot' ?", "    function notPivot(S, what) { return false ?")], ['L-pstep-pRefuse'], ['pstep']),
    'm-restrict': ([('mod', "    function columnsOpen() { var H = W().headerMenu; try { return !(H && H.restricted && H.restricted()); } catch (e) { return true; } }",
                    "    function columnsOpen() { return true; }")], ['L-xrestrict-rsDesc', 'L-xrestrict-rsHide'], ['xrestrict']),
    # apply: busy, one at a time, a refused step takes the ones before it back
    'm-busy': ([('mod', "        if (busy()) return Promise.resolve(no('Penumbra is busy: try again when it is done.', 0));\n", "")], ['L-xapply-apBusy'], ['xapply']),
    'm-working': ([('mod', "        if (working) return Promise.resolve(no('Another change is still being applied.', 0));\n", "")], ['L-xapply-apTwice'], ['xapply']),
    'm-takeback': ([('mod', "                return takeBack(backs).then(function (t) {", "                return Promise.resolve({}).then(function (t) {")], ['L-xfail-fBack'], ['xfail']),
    # undo: stale refused; each step's way back
    'm-sig': ([('mod', "        if (sig() !== last.sig) { last = null;", "        if (false) { last = null;")], ['L-xapply-apStale'], ['xapply']),
    'm-sortback': ([('mod', "                    if (th) H.sort(th, null);\n", "")], ['L-xapply-apUndo'], ['xapply']),
    'm-hideback': ([('mod', "              it.run();\n              return settle(30).then(function (r) { return r.error ? r : { ok: true, back: function () { H.applyLayout(before); return settle(30); } }; });",
                     "              it.run();\n              return settle(30).then(function (r) { return r.error ? r : { ok: true, back: function () { return settle(30); } }; });")], ['L-xapply-apColsUndo'], ['xapply']),
    'm-showback': ([('mod', "            return r.error ? r : { ok: true, back: function () { H.applyLayout(before); return settle(30); } };\n        });\n    }",
                     "            return r.error ? r : { ok: true, back: function () { return settle(30); } };\n        });\n    }")], ['L-xapply-apShowUndo'], ['xapply']),
    'm-freezeback': ([('mod', "              H.setFrozen(p.pos);   // the column menu's Freeze up to this column (penumbra_colmenu.js: A.setFrozen(pos))\n              return settle(30).then(function (r) { return r.error ? r : { ok: true, back: function () { H.setFrozen(b); return settle(30); } }; });",
                       "              H.setFrozen(p.pos);\n              return settle(30).then(function (r) { return r.error ? r : { ok: true, back: function () { return settle(30); } }; });")], ['L-xapply-apColsUndo'], ['xapply']),
    'm-densityraw': ([('mod', "$s.val(d0).trigger('change'); lsPut(DENSITY_KEY, raw); $s.val(bv);", "$s.val(d0).trigger('change'); $s.val(bv);")], ['L-xapply-apLookUndo'], ['xapply']),
    # (12-18 fix) undo picks the density that SHOWED, not the list's stale row; then the list as it was
    'm-densityshown': ([('mod', "$s.val(d0).trigger('change'); lsPut(DENSITY_KEY, raw); $s.val(bv);", "$s.val(bv).trigger('change'); lsPut(DENSITY_KEY, raw);")], ['L-xdens-dnUndo'], ['xdens']),
    'm-densitylist': ([('mod', "lsPut(DENSITY_KEY, raw); $s.val(bv); return", "lsPut(DENSITY_KEY, raw); return")], ['L-xdens-dnUndo'], ['xdens']),
    'm-rowsraw': ([('mod', "$s.val(b).trigger('change'); lsPut(ROWS_KEY, raw);", "$s.val(b).trigger('change');")], ['L-xapply-apLookUndo'], ['xapply']),
    'm-filterback': ([('mod', "        if (now.applied === b.applied && now.box === b.box) return Promise.resolve({ ok: true });", "        return Promise.resolve({ ok: true });")],
                     ['L-xapply-apFilterUndo', 'L-xapply-apClearUndo'], ['xapply']),
    'm-viewback': ([('mod', "                      C.set(b ? 'cards' : 'table');\n", "")], ['L-xcards-cdUndoView'], ['xcards']),
    'm-sizeback': ([('mod', "back: function () { C.setSize(b); try { if (CH && CH.sizeSet) CH.sizeSet(stored); } catch (e) { } return settle(30); }", "back: function () { return settle(30); }")],
                   ['L-xcards-cdUndoSize'], ['xcards']),
    'm-layoutback': ([('mod', "                      GM.layout(b, null);\n", "")], ['L-gstep-gLayoutUndo'], ['gstep']),
    'm-groupback': ([('mod', "                  return r.error ? r : { ok: true, back: function () { return groupBack(b); } };", "                  return r.error ? r : { ok: true, back: function () { return Promise.resolve({ ok: true }); } };")],
                    ['L-gstep-gUngroupUndo'], ['gstep']),
    'm-pivotback': ([('mod', "return { ok: true, back: function () { return pivotBack(b); } };", "return { ok: true, back: function () { return Promise.resolve({ ok: true }); } };")], ['L-pstep-pLeaveUndo'], ['pstep']),
    'm-chartclose': ([('mod', "                      return { ok: true, back: function () { close(); return", "                      return { ok: true, back: function () { return")], ['L-xchart-chUndo'], ['xchart']),
    'm-chartopen': ([('mod', "              if ($('#visualizationLightbox').is(':visible')) return 'The chart builder is open:", "              if (false) return 'The chart builder is open:")], ['L-xchart-chOpenRefused'], ['xchart']),
    # (2026-12-20, raifix) a filter over a pivot; a query written again condition by condition
    'm-pivfilter': ([('mod', "          avail: function () { return el('tableSearch') ? true : 'This report has no filter box.'; },\n",
                      "          avail: function (S) { return el('tableSearch') ? (notPivot(S, 'filtering the rows') || true) : 'This report has no filter box.'; },\n")],
                    ['L-pstep-pFilter', 'L-pstep-pFilterUndo', 'L-pstep-pClear'], ['pstep']),
    'm-pivclear': ([('mod', "          avail: function () { return el('clearTableSearch') ? true : 'This report has no filter box.'; },   // over a pivot too (raifix)\n",
                     "          avail: function (S) { return el('clearTableSearch') ? (notPivot(S, 'clearing the filter') || true) : 'This report has no filter box.'; },\n")],
                   ['L-pstep-pClear'], ['pstep']),
    'm-leaf': ([('mod', "        return s || t;\n    }\n    function rewrite(", "        return t;\n    }\n    function rewrite(")], ['L-xapply-apFilterText'], ['xapply']),
    'm-wrapped': ([('mod', "        if (wrapped(t)) return '(' + rewrite(g, t.slice(1, -1).trim()) + ')';\n", "")], ['L-xapply-apFilterText'], ['xapply']),
    'm-joins': ([('mod', "out += ' ' + sp.joins[i - 1] + ' ' + rewrite(g, sp.parts[i]);", "out += ' and ' + rewrite(g, sp.parts[i]);")], ['L-xapply-apFilterText'], ['xapply']),
    'm-quotes': ([('mod', "{ q = c; continue; }   // not O'Brien's", "{ continue; }   // not O'Brien's")], ['L-xapply-apFilterText'], ['xapply']),
    'm-orwrap': ([('mod', "return orWrap(cur) + ' and ' + orWrap(cond);", "return cur + ' and ' + cond;")], ['L-xapply-apFilterText'], ['xapply']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_actions.js'), 'css': os.path.join('css', 'main.css'), 'index': 'index.php'}
cand = {k: pick(v) for k, v in RELS.items()}
if control: cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
def read_b(p):
    if not os.path.exists(p): return ''   # the control run: the module is not live yet
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        hit = None
        for o, n in ((old, new), (old.replace('\n', '\r\n'), new.replace('\n', '\r\n'))):
            if t[f].count(o) == 1: hit = (o, n); break
        if not hit: raise SystemExit("mutant '%s': %s anchor not found once: %r" % (name, f, old[:90]))
        t[f] = t[f].replace(hit[0], hit[1])
    return t

def static_checks(texts):
    out = []
    want = ("    window.PENUMBRA_ACTIONS_ASSETS = {\n"
            "      js: 'js/penumbra_actions.js?v=<?php echo filemtime('js/penumbra_actions.js'); ?>'\n"
            "    };\n")
    idx = texts['index'].replace('\r\n', '\n')
    tel = idx.find('<?php /* --- CLIENT ERROR TELEMETRY')
    out.append(('S-asset', idx.count(want) == 1 and 0 <= idx.index(want) < tel, 'the asset line x%d' % idx.count(want)))
    m = texts['main'].replace('\r\n', '\n')
    out.append(('S-loader', m.count(M_LOAD) == 1, 'the loader line x%d' % m.count(M_LOAD)))
    hk = ["        window.Penumbra.actionsApi = {\n",
          "            openNow: function () { try { return _pnbViewLinkStackNow(); } catch (eAo) { return null; } },\n",
          "            openTo: function (v) { try { if (v) _pnbViewLinkStackTo(v); return true; } catch (eAt) { return false; } }\n",
          "            window.Penumbra.actions = { describe: actCall('describe'), check: actCall('check'), apply: actCall('apply'), undo: actCall('undo') };\n"]
    out.append(('S-hook', all(m.count(h) == 1 for h in hk), 'the hook lines %s' % [m.count(h) for h in hk]))
    # the module's head lists every action it has (the AI's brief is written from it)
    md = texts['mod'].replace('\r\n', '\n')
    head = md.split('(function () {', 1)[0]
    ids = re.findall(r"^        \{ id: '(\w+)'", md, re.M)
    miss = [i for i in ids if not re.search(r'(^|[\s/])' + re.escape(i) + r'\b', head)]
    out.append(('S-doc', len(ids) >= 20 and not miss, 'actions %d, not in the head: %s' % (len(ids), miss)))
    out.append(('S-emdash', bool(md) and '\u2014' not in md and '\u2013' not in md, 'dashes %d' % (md.count('\u2014') + md.count('\u2013'))))
    return out

sys.path.insert(0, os.path.join(TESTS, 'pivmenu'))
import mk_harness as pm
def strip_php(b):
    b = re.sub(r'<\?php\s*/\*.*?\*/\s*\?>', '', b, flags=re.S)
    return re.sub(r'<\?php.*?\?>', '', b, flags=re.S)
def lift_block(index_src, start, end_rx, what):
    s = index_src.replace('\r\n', '\n')
    i = s.find(start)
    if i < 0: raise SystemExit('lift: %s not found in index.php' % what)
    m = re.compile(end_rx).search(s, i)
    if not m: raise SystemExit('lift: %s has no end' % what)
    return s[i:m.end()]
# index.php's grouping dialog, as the page gives it (the groupapply suite's lift): its PHP comments out, the admin-only
# Snippet button kept
def lift_grouping(index_src):
    s = index_src.replace('\r\n', '\n')
    start = '<div id="groupingLightbox" class="help-lightbox">'
    i = s.find(start)
    if i < 0: raise SystemExit('lift: the grouping dialog not found in index.php')
    j = s.find('\n</div>\n', i)
    if j < 0: raise SystemExit('lift: the grouping dialog has no end')
    b = s[i:j + 7]
    b = re.sub(r'<\?php\s*/\*.*?\*/\s*\?>', '', b, flags=re.S)
    b = b.replace('<?php if ($isAdmin): ?>', '').replace('<?php endif; ?>', '')
    if '<?' in b:
        k = b.index('<?')
        raise SystemExit('lift: PHP left in the grouping dialog: %r' % b[k:k + 120])
    for need in ('id="groupAggType"', 'id="groupDialogErr"', 'id="confirmGroupingBtn"', 'id="groupStartDepth"', 'id="groupLimitMinRows"'):
        if need not in b: raise SystemExit('lift: %s missing from the grouping dialog' % need)
    return b.replace(start, '<div id="groupingLightbox" class="help-lightbox" style="display:none">', 1)
def build_page(index_src):
    src = open(pm.PVSHADE, encoding='utf-8').read()
    def rep(old, new):
        nonlocal src
        if src.count(old) != 1: raise SystemExit('page anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)
    # the toolbar's Pivot, Group and Chart buttons, the way back from a pivot, the pivot builder
    rep('<table id="pivot-agg-table"><thead><tr><th class="pat-opt"></th></tr></thead><tbody id="pivot-agg-table-body"></tbody></table>\n',
        '<button id="pivotBtn" type="button">Pivot</button>\n'
        + '<button id="groupTableBtn" type="button">Group</button>\n'
        + '<button id="visualizeBtn" type="button">Chart</button>\n'
        + '<button id="exitPivotModeBtn" class="themed-link-button" style="display: none;">Restore Transaction List</button>\n'
        + pm.lift_builder(index_src) + '\n')
    # the real grouping dialog in place of the hand-built one; the chart builder (index.php's, its PHP out)
    a = src.find("<!-- The grouping dialog's fields (hand-built, as in the groupmode harness). -->")
    z = src.find('<div id="settingsPanelOverlay"></div>')
    if a < 0 or z < a: raise SystemExit('page anchor: the hand-built grouping dialog')
    viz = strip_php(lift_block(index_src, '<div id="visualizationLightbox" class="help-lightbox">', r'\n</div>\n', 'the chart builder'))
    for need in ('id="vizXAxis"', 'id="downloadChart"', 'id="vizResetBtn"', 'id="vizChart"'):
        if need not in viz: raise SystemExit('lift: %s missing from the chart builder' % need)
    viz = viz.replace('<div id="visualizationLightbox" class="help-lightbox">', '<div id="visualizationLightbox" class="help-lightbox" style="display:none">', 1)
    src = src[:a] + lift_grouping(index_src) + '\n' + viz + '\n' + src[z:]
    rep('<script src="help_stub.js"></script>\n', '<script src="penumbra_tiles.js"></script>\n<script src="help_stub.js"></script>\n')
    # the asset lines as the page gives them (S-asset checks the real one); Quick actions' stub before main.js, as
    # index.php orders it; after main.js the search builder, the List layout, then the card view and the column menu
    # (deferred, as index.php loads them)
    rep('<script src="main_hc.js"></script>\n',
        '<script>window.PENUMBRA_GROUPAPPLY_ASSETS = { js: "penumbra_groupapply.js?v=1" }; window.PENUMBRA_PIVOTAPPLY_ASSETS = { js: "penumbra_pivotapply.js?v=1" };'
        ' window.PENUMBRA_ACTIONS_ASSETS = { js: "penumbra_actions.js?v=1" };</script>\n'
        '<script src="penumbra_keys.js"></script>\n<script src="penumbra_presets.js"></script>\n'
        '<script src="penumbra_palette_boot.js" data-js="penumbra_palette.js?v=1" data-css="penumbra_palette.css?v=1" data-fn=""></script>\n'
        '<script src="main_hc.js"></script>\n<script src="search_builder.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_grouplist.css">\n<script src="penumbra_grouplist.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_cards.css">\n<script defer src="penumbra_cards.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_colmenu.css">\n<script defer src="penumbra_colmenu.js"></script>\n')
    # the filter box's clear button; the pager's and the Settings panel's lists as index.php has them
    clr = re.search(r'<span class="search-clear pnb-sbox-seg" id="clearTableSearch"[^\n]*?</span>', index_src)
    if not clr: raise SystemExit('lift: the clear-filter button')
    rep('<div id="tableSearchContainer"><input id="tableSearch" value=""></div>', '<div id="tableSearchContainer"><input id="tableSearch" value="">' + clr.group(0) + '</div>')
    rps = strip_php(lift_block(index_src, '<select id="rowsPerPageSelector"', r'</select>', 'the pager list'))
    rep('<select id="rowsPerPageSelector"><option value="25">25</option><option value="50">50</option><option value="200">200</option><option value="all">All</option><option value="none">None</option></select>', rps)
    dns = strip_php(lift_block(index_src, '<select id="spDensitySelector"', r'</select>', 'the density list'))
    rep('<select id="spDensitySelector"><option value="report-default">Report Default</option><option value="standard">Standard</option></select>', dns)
    # the card view: its status bar segment (the Table / Cards switch, the size) and its host after the pivot's box
    seg = re.search(r'\n([ \t]*)<div class="sb-seg sb-click sb-cards-seg" id="sbCardsSeg".*?\n\1</div>', index_src.replace('\r\n', '\n'), re.S)
    host = re.search(r'<div id="pnbCardsHost"[^\n]*', index_src)
    if not seg or not host: raise SystemExit('lift: the cards segment / host')
    rep('  <div class="sb-seg" id="sbUserSeg"></div>', strip_php(seg.group(0)).strip('\n') + '\n  <div class="sb-seg" id="sbUserSeg"></div>')
    rep('<div id="pivot-output-container" style="display:none"></div></div>', '<div id="pivot-output-container" style="display:none"></div>' + host.group(0) + '</div>')
    # the stored report offers cards (on, with its guesses)
    rep('    window.__STORED = st;\n', '    st.viewOptions = Object.assign({}, st.viewOptions || {}, { cards: {} });\n'
        + '    if (S === "xdens") { st.density = "compact"; try { localStorage.setItem("penumbra_pref_density", JSON.stringify({ lrfix: "standard" })); } catch (e) { } }\n'
        + '    window.__STORED = st;\n')
    return src

stage = tempfile.mkdtemp(prefix='pnb_al_')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in CSSF: shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
os.makedirs(os.path.join(stage, 'js'))
for f in JSDIR: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, 'js', f))
# help_content.php's answer holds #searchHelpLightbox, as the real one does (an empty one reads as a sign-in page)
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "<div id=\\"searchHelpLightbox\\"></div>";\n')
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

def run_page(path):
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
        call('Network.enable'); call('Network.setCacheDisabled', {'cacheDisabled': True})
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (hp, path)})
        t0 = time.time()
        while time.time() - t0 < 300:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (300 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def write_stage(texts):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    w('harness.html', build_page(texts['index']))
    w('main_hc.js', hook(texts['main']))
    w('main.css', texts['css'])
    w('penumbra_actions.js', texts['mod'])

FULL = bool(os.environ.get('PNB_INFO'))
def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, QS.get(s, '')))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400]))
            if not r.get('chk'): 
                for c in CHK[s]: out.append(('L-%s-%s' % (s, c), False, 'not reached'))
                continue
        else:
            out.append(('E-' + s, not r.get('errors'), 'errors %s' % r.get('errors')))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c, 'not reached' if r.get('fatal') else None)
            inf = r.get('info', {}).get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(inf)[:None if FULL else 900]) if (v is not True or FULL) else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):   # (viewfix) --mutant a,b
            edits, must, scns = MUTANTS[m]
            mt = mutate(texts, m)
            write_stage(mt)
            res = static_checks(mt) + run_browser(scns)
            red = [a for a, p, _ in res if not p]
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-13s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = static_checks(texts) + run_browser(SCN)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-28s %s' % ('PASS' if passed else 'FAIL', a, d if FULL else d[:900]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            red = [a for a, passed, _ in res if not passed]
            stays = [a for a in LIVE_RED if a not in red]
            other = [a for a in red if a not in LIVE_RED]
            print('CONTROL: red on live as expected: %s' % (' '.join(a for a in LIVE_RED if a in red) or 'none'))
            print('CONTROL: expected red but green on live: %s   other reds on live: %s' % (' '.join(stays) or 'none', ' '.join(other) or 'none'))
            print('RESULT: GREEN' if not stays and not other else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    try: edge.kill()
    except Exception: pass
    try: srv.kill()
    except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)

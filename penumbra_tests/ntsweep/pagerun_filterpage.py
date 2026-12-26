# My browser runner: the shared ag/run_probe.py with more of the page loaded. The strip library, the filter builder, the
# cell formats, Find and Quick actions come from the build under test, in index.php's order; the status bar's grouping chip and
# the search box's builder icon are lifted from its index.php; search_builder_content.php is answered with the real markup.
#   py -3 S2/ag/lane.py py -3 S2/ag/filterpage/runp.py --dir <build> --probes <file.js> [--scn a,b] [--keep]
import json, os, re, sys
HERE_ = os.path.dirname(os.path.abspath(__file__))
SHARED = os.path.join(HERE_, 'pagerun.py')
t = open(SHARED, encoding='utf-8').read()

def sub(old, new, n=1):
    global t
    if t.count(old) != n: raise SystemExit('runp.py: run_probe.py changed, %d of %r' % (t.count(old), old[:90]))
    t = t.replace(old, new)

EXTRA_BEFORE = ['penumbra_tiles.js']
EXTRA_AFTER = ['search_builder.js', 'penumbra_colfmt.js', 'penumbra_find.js', 'penumbra_palette.js']
NAMES = ['_pnbFsGroups', '_pnbFsColumns', '_pnbFsAuthoredCounts', 'penumbraHeaderFilterInfo', 'penumbraHeaderFilterItems', 'penumbraHeaderFilterBuckets',
         'penumbraHeaderFilterCopiesOn', 'parseAdvancedQuery', 'evaluateParsedQuery', '_previewGroupedAggMatch', '_pnbCellFilter', '_copyQuoteForAction',
         'penumbraFlatSearchColumns', 'penumbraGroupByColumn', '_gmApply', '_gmSnapshot', '_gmLevels', '_sbRenderGrpPop', 'currentGroupingLevels']

# the names main.js's closure hands to the scenarios
sub("'refreshToggleWarn', 'penumbraInheritedSummaryForName']", "'refreshToggleWarn', 'penumbraInheritedSummaryForName'] + " + repr(NAMES))
# (values that change: read each time)
sub("master: function () { try { return eval(\"masterRowData\"); } catch (e) { return null; } } }",
    "master: function () { try { return eval(\"masterRowData\"); } catch (e) { return null; } }, "
    "get: function (n) { try { return eval(n); } catch (e) { return undefined; } } }")
# the extra scripts, from the build under test
sub("""def free_port():""", """for _x in %r:
    open(os.path.join(stage, _x), 'w', encoding='utf-8').write(read_b(pick_file(os.path.join('js', _x))))
for _x in ('search_builder.css', 'penumbra_find.css'):
    open(os.path.join(stage, _x), 'w', encoding='utf-8').write(read_b(pick_file(os.path.join('css', _x))))
def free_port():""" % (EXTRA_BEFORE + EXTRA_AFTER,))
# the markup: the grouping chip and its popover, the builder's icon and container
sub("""def build_harness(panel, index_text=''):""", """def lift_el(index_text, start, tag):
    a = index_text.find(start)
    if a < 0: raise SystemExit('index.php: no ' + start)
    depth, i = 0, a
    while True:
        o = index_text.find('<' + tag, i); c = index_text.find('</' + tag + '>', i)
        if o != -1 and o < c: depth += 1; i = o + 1
        else:
            depth -= 1; i = c + len(tag) + 3
            if depth == 0: break
    return re.sub(r'<\\?.*?\\?>', '', index_text[a:i], flags=re.S)

def build_harness(panel, index_text=''):""")
sub("""    for old, new in edits:
        if h.count(old) != 1: raise SystemExit('harness: jrowfeat anchor""", """    _sbc = read_b(pick_file('search_builder_content.php')); _sbc = _sbc[_sbc.index('?>') + 2:]
    edits += [
        ('  <div class="sb-seg" id="sbUserSeg"></div>', lift_el(index_text, '<span class="sb-chip" id="sbGroup"', 'span') + lift_el(index_text, '<div class="sb-pop sb-grp-pop" id="sbGroupPop"', 'div')
         + '\\n  <div class="sb-seg" id="sbUserSeg"></div>'),
        ('<div id="tableSearchContainer"><input id="tableSearch" value=""></div>', '<div id="tableSearchContainer"><span id="searchBuilderIcon"></span><input id="tableSearch" value=""></div><div id="searchBuilderContainer"></div>'),
    ]
    for old, new in edits:
        if h.count(old) != 1: raise SystemExit('harness: jrowfeat anchor""")
sub("""    return h

stage = """, """    h = h.replace('<script src="main_jr.js"></script>', ''.join('<script src="%%s"></script>\\n' %% x for x in %r)
        + '<script>window.__SBC = ' + json.dumps(_sbc, ensure_ascii=True).replace('</', '<\\\\/') + '; (function () { var g = jQuery.get; jQuery.get = function (u, x, cb) { '
          'if (/search_builder_content/.test(String(u))) { var f = (typeof x === "function") ? x : cb, d = jQuery.Deferred(); setTimeout(function () { f(window.__SBC); d.resolve(window.__SBC); }, 0); return d.promise(); } '
          'return g.apply(this, arguments); }; })();</script>\\n<link rel="stylesheet" href="search_builder.css"><link rel="stylesheet" href="penumbra_find.css">\\n<script src="main_jr.js"></script>\\n'
        + ''.join('<script src="%%s"></script>\\n' %% x for x in %r), 1)
    return h

stage = """ % (EXTRA_BEFORE, EXTRA_AFTER))

g = {'__name__': '__main__', '__file__': SHARED}
exec(compile(t, 'run_probe.py (filterpage)', 'exec'), g)

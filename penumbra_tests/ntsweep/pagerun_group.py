# My browser runner: the shared ag/run_probe.py with the filter library (js/penumbra_tiles.js), the filter builder and the cell
# formats of the build under test loaded too, the status bar's grouping chip lifted from its index.php, and __JR.get(name) to
# read any name of main.js's closure.
#   py -3 S2/ag/lane.py py -3 S2/ag/group/runp.py --dir <build> --probes <file.js> [--scn a,b] [--keep]
import json, os, re, sys
HERE_ = os.path.dirname(os.path.abspath(__file__))
SHARED = os.path.join(HERE_, 'pagerun.py')
t = open(SHARED, encoding='utf-8').read()

def sub(old, new, n=1):
    global t
    if t.count(old) != n: raise SystemExit('runp.py: run_probe.py changed, %d of %r' % (t.count(old), old[:90]))
    t = t.replace(old, new)

BEFORE = ['penumbra_tiles.js']
AFTER = ['search_builder.js', 'penumbra_colfmt.js']
sub("master: function () { try { return eval(\"masterRowData\"); } catch (e) { return null; } } }",
    "master: function () { try { return eval(\"masterRowData\"); } catch (e) { return null; } }, "
    "get: function (n) { try { return eval(n); } catch (e) { return undefined; } } }")
sub("""def free_port():""", """for _x in %r:
    open(os.path.join(stage, _x), 'w', encoding='utf-8').write(read_b(pick_file(os.path.join('js', _x))))
def free_port():""" % (BEFORE + AFTER,))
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
        if h.count(old) != 1: raise SystemExit('harness: jrowfeat anchor""", """    edits += [
        ('  <div class="sb-seg" id="sbUserSeg"></div>', lift_el(index_text, '<span class="sb-chip" id="sbGroup"', 'span') + lift_el(index_text, '<div class="sb-pop sb-grp-pop" id="sbGroupPop"', 'div')
         + '\\n  <div class="sb-seg" id="sbUserSeg"></div>'),
    ]
    for old, new in edits:
        if h.count(old) != 1: raise SystemExit('harness: jrowfeat anchor""")
sub("""    return h

stage = """, """    h = h.replace('<script src="main_jr.js"></script>', ''.join('<script src="%%s"></script>\\n' %% x for x in %r) + '<script src="main_jr.js"></script>\\n'
        + ''.join('<script src="%%s"></script>\\n' %% x for x in %r), 1)
    return h

stage = """ % (BEFORE, AFTER))
g = {'__name__': '__main__', '__file__': SHARED}
exec(compile(t, 'run_probe.py (group)', 'exec'), g)

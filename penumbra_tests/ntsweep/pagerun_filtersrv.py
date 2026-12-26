# My browser runner: the shared ag/run_probe.py with __JR.get(expression), which reads any name of main.js's closure.
#   py -3 S2/ag/lane.py py -3 S2/ag/filtersrv/runp.py --dir <build> --probes <file.js> [--scn a,b] [--keep]
import os, sys
HERE_ = os.path.dirname(os.path.abspath(__file__))
SHARED = os.path.join(HERE_, 'pagerun.py')
t = open(SHARED, encoding='utf-8').read()
old = "master: function () { try { return eval(\"masterRowData\"); } catch (e) { return null; } } }"
if t.count(old) != 1: raise SystemExit('runp.py: run_probe.py changed')
t = t.replace(old, old[:-2] + ", get: function (n) { try { return eval(n); } catch (e) { return undefined; } } }")
# ...and the cell formats of the build under test (the highlight rules need them), and the tiles' file (a filter_strip() needs it)
old = ', \'<script src="main_jr.js"></script>\\n\''   # before main.js, as in index.php: it reads the report's rules as it loads
if t.count(old) != 1: raise SystemExit('runp.py: run_probe.py changed (2): %d' % t.count(old))
t = t.replace(old, old.replace("'<script", "'<script src=\"penumbra_colfmt.js\"></script>\\n<script src=\"penumbra_tiles.js\"></script>\\n<script"))
old = "def free_port():"
t = t.replace(old, ''.join("open(os.path.join(stage, '%s'), 'w', encoding='utf-8').write(read_b(pick_file(os.path.join('js', '%s'))))\n" % (n, n) for n in ('penumbra_colfmt.js', 'penumbra_tiles.js')) + old, 1)
g = {'__name__': '__main__', '__file__': SHARED}
exec(compile(t, 'run_probe.py (filtersrv)', 'exec'), g)

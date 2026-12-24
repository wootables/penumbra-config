# ROWSAVE, all of it (2026-12-23): the helper, both saving endpoints, the OCC scripts on a private MySQL, the page, end to end.
#   py -3 run.py [--src BUILD_DIR] [--app APP_DIR] [--mutants]     against the live files by default; options go to every part
# OCC's database and Oracle are never opened. What each part does stands at the top of it.
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'; red = []
for part in (['srv.py'], ['saverule.py'], ['occ.py'], ['page.py'], ['page.py', '--e2e', PHP]):
    if '--mutants' in sys.argv and '--e2e' in part: continue   # the page's faults have run already
    print('== ' + ' '.join(part[:2]), flush=True)
    if subprocess.call([sys.executable, os.path.join(HERE, part[0])] + part[1:] + sys.argv[1:]): red.append(' '.join(part[:2]))
print('RESULT: ' + ('RED: ' + ', '.join(red) if red else 'GREEN')); sys.exit(1 if red else 0)

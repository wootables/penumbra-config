# t_dateopts.py <build>: a date column's options on the page (2026-12-28, dateopts): p_dateopts.js in the browser, with what the build's server
# reads the same phrases as (t_dateopts.php --phrases), so the two readers are held together on the day of the run.
import json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1]
P = os.environ.get('NT_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
r = subprocess.run([os.path.join(P, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(P, 'ext').replace('\\', '/'), '-d', 'extension=mbstring', os.path.join(HERE, 't_dateopts.php'), D.replace('\\', '/'), '--phrases'], capture_output=True)
try: said = json.loads(r.stdout)
except ValueError: print('BUG phrases: ' + (r.stdout + r.stderr).decode('utf-8', 'replace')[:300]); sys.exit(1)
js = open(os.path.join(HERE, 'p_dateopts.js'), encoding='utf-8').read().replace('window.__DO_PHP || {}', json.dumps(said))
fd, f = tempfile.mkstemp(suffix='_p_dateopts.js'); os.write(fd, js.encode('utf-8')); os.close(fd)
try: sys.exit(subprocess.call([sys.executable, os.path.join(HERE, 'pagerun.py'), '--dir', D, '--probes', f] + sys.argv[2:]))
finally: os.unlink(f)

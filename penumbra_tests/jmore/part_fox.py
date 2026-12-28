# tests.js in the installed Firefox, on its real clock (run.py runs it in Edge under virtual time):   py -3 part_fox.py --app <folder> [--only ABC]
import os, sys, tempfile, time
import lab
sys.path.append(os.path.join(lab.TESTS, 'daybox')); import keys
sys.stdout.reconfigure(encoding='utf-8')
a = sys.argv[1:]; app = a[a.index('--app') + 1] if '--app' in a else lab.LIVE; only = a[a.index('--only') + 1] if '--only' in a else ''
d = lab.pnbserve.watch(tempfile.mkdtemp(prefix='pnbjx_'))
try:
    p = os.path.join(d, 'p.html'); open(p, 'w', encoding='utf-8').write(lab.page(app, ('var ONLY = "%s";\n' % only if only else '') + lab.text('tests.js')))
    b = keys.open_browser('firefox', 'file:///' + p.replace('\\', '/'), 1364, 860)
    try:
        t = time.time()
        while b.ev('document.title') != 'DONE' and time.time() - t < 240: time.sleep(0.5)
        o = b.ev("document.getElementById('out').textContent")
        print(o if b.ev('document.title') == 'DONE' else o + '\nTIMED OUT')
    finally: b.close()
finally: lab.pnbserve.end(d)

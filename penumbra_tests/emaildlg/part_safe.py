"""The pass over the finished body, penumbraEmailSafeHtml: its block cut out of main.js between its own start and end lines and run in
headless Edge (runjs.py), with its internals exposed as window.__eshT. Called by run.py."""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
START = '    // ==== (emailplus) penumbraEmailSafeHtml: one pass over the finished email body'
END = '    // ==== (emailplus) end of penumbraEmailSafeHtml'


def run(app, m):
    """[(name, ok, info)] for m as main.js's text"""
    if m.count(START) != 1 or m.count(END) != 1:
        return [('the pass has one start line and one end line', False, [m.count(START), m.count(END)])]
    a = m.index(START)
    b = m.index('\n', m.index(END, a)) + 1
    block = m[a:b].replace('\r\n', '\n')
    expose = ('\nwindow.__eshT = { col: _pnbEshCol, run: _pnbEshRun, readable: _pnbEshReadable, ratio: _pnbEshRatio, '
              'tidy: _pnbEshTidy, named: _PNB_ESH_NAMED, hex: _pnbEshHex, '
              'parse: function (s) { _pnbEshStyles = new Map(); try { return _pnbEshParse(s); } finally { _pnbEshStyles = null; } }, '
              'vars: _pnbEshVars };\n')
    # the same block with every element worked out anew (window.__eshPlain): what is kept for the next one alike must give the same;
    # and the block itself counting its work (window.__eshWorks)
    plain = block.replace('let r = ctx.memo.get(key);', 'let r = null;')
    counted = block.replace('r = _pnbEshWork(', 'r = (window.__eshWorks = (window.__eshWorks || 0) + 1, _pnbEshWork)(')
    wrapped = ('(function () {\n' + plain + '\nwindow.__eshPlain = _pnbEshRun;\n})();\n'
               '(function () {\n' + counted + expose + '})();\n')
    work = tempfile.mkdtemp(prefix='pnb_emaildlg_')
    try:
        wp = os.path.join(work, 'block.js')
        with open(wp, 'w', encoding='utf-8', newline='\n') as f:
            f.write(wrapped)
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'runjs.py'), wp, os.path.join(HERE, 'safe_tests.js')],
                           capture_output=True, timeout=600)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    out = r.stdout.decode('utf-8', 'replace')
    try:
        res = json.loads(out)
    except Exception:
        return [('the page ran', False, (out + r.stderr.decode('utf-8', 'replace'))[:600])]
    R = (res.get('out') or {})
    rows = [(k, bool(v), (R.get('info') or {}).get(k)) for k, v in (R.get('checks') or {}).items()]
    rows.append(('no page errors, run to the end', bool(R.get('done')) and not res.get('errs') and not R.get('fatal'), [res.get('errs'), R.get('fatal')]))
    return rows

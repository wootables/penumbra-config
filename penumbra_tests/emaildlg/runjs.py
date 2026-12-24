"""Run JavaScript in a headless Edge page and print what it leaves in window.__OUT (JSON).

Usage: py -3 -I runjs.py [--vt MS] [--html FILE] file1.js [file2.js ...]
Each .js file is inlined (in order) into its own <script>. The last script should set window.__OUT (any JSON value)
or a Promise in window.__OUTP; the page writes JSON.stringify(...) into <pre id="out"> which --dump-dom returns.
--vt MS adds --virtual-time-budget=MS (needed when the result is async).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)

EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
HERE = os.path.dirname(os.path.abspath(__file__))
BS = chr(92)


def safe(s):
    return re.sub(r'(?i)</script', lambda m: BS + 'x3C' + m.group(0)[1:], s).replace('<!--', BS + 'x3C!--')


def edge(work, page, *args, query=''):
    """Headless Edge on a page file; its --dump-dom output is .stdout. With several started at once one now and then hangs at its start
    (2026-12-06, twice, the full five minutes): after 90 s it is started once more, with a new profile."""
    for i, wait in enumerate((90, 300)):
        try:
            return subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
                                   '--user-data-dir=' + os.path.join(work, 'prof%d' % i)] + list(args)
                                  + ['--dump-dom', 'file:///' + page.replace(BS, '/') + query], capture_output=True, timeout=wait)
        except subprocess.TimeoutExpired:
            pnbserve.end(os.path.join(work, 'prof%d' % i))
            if i:
                raise


def rows(page, vt, query='', what=''):
    """[(name, ok, info)] of a page whose test leaves { R: [{ name, ok, info }], errs } in <pre id="out">"""
    work = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_emaildlg_'))
    try:
        hp = os.path.join(work, 'p.html')
        with open(hp, 'w', encoding='utf-8', newline='') as f:
            f.write(page)
        r = edge(work, hp, '--window-size=1400,1000', '--virtual-time-budget=%d' % vt, query=query)
        out = r.stdout.decode('utf-8', 'replace')
        m = re.search(r'<pre id="out">(.*?)</pre>', out, re.S)
        if not m or m.group(1) == 'NOTRUN':
            return [(what + 'the page ran', False, (r.stderr.decode('utf-8', 'replace') + out)[:700])]
        res = json.loads(m.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&'))
        return [(what + x['name'], bool(x['ok']), x.get('info')) for x in res['R']] + [(what + 'no page errors', not res.get('errs'), res.get('errs'))]
    finally:
        pnbserve.end(work)


def main(argv):
    vt = None
    body = ''
    if '--vt' in argv:
        i = argv.index('--vt')
        vt = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    if '--html' in argv:
        i = argv.index('--html')
        with open(argv[i + 1], encoding='utf-8') as f:
            body = f.read()
        argv = argv[:i] + argv[i + 2:]
    scripts = []
    for p in argv:
        with open(p, encoding='utf-8', newline='') as f:
            scripts.append(f.read())
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><title>t</title></head><body>' + body +
            '<pre id="out">NOTRUN</pre>'
            '<script>window.__errs=[];window.onerror=function(m,s,l,c){window.__errs.push(m+" @"+l+":"+c);};'
            'window.addEventListener("unhandledrejection",function(e){window.__errs.push("unhandled: "+(e.reason&&e.reason.stack||e.reason));});</script>')
    for s in scripts:
        page += '<script>' + safe(s) + '</script>'
    page += ('<script>(function(){var o=document.getElementById("out");'
             'function fin(v){o.textContent=JSON.stringify({out:v,errs:window.__errs});}'
             'if(window.__OUTP&&typeof window.__OUTP.then==="function"){o.textContent="PENDING";'
             'window.__OUTP.then(fin,function(e){window.__errs.push("rejected: "+(e&&e.stack||e));fin(null);});}'
             'else fin(window.__OUT);})();</script></body></html>')
    work = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_emaildlg_'))
    try:
        hp = os.path.join(work, 'p.html')
        with open(hp, 'w', encoding='utf-8', newline='') as f:
            f.write(page)
        r = edge(work, hp, '--window-size=1400,1000', *(['--virtual-time-budget=' + vt] if vt else []))
        out = r.stdout.decode('utf-8', 'replace')
        m = re.search(r'<pre id="out">(.*?)</pre>', out, re.S)
        if not m:
            print('NO OUTPUT', out[:500], r.stderr.decode('utf-8', 'replace')[:800])
            return 1
        raw = m.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&')
        if raw in ('NOTRUN', 'PENDING'):
            print(raw)
            return 1
        try:
            res = json.loads(raw)
        except Exception:
            print(raw[:3000])
            return 1
        sys.stdout.buffer.write((json.dumps(res, indent=1, ensure_ascii=False) + '\n').encode('utf-8', 'replace'))
        return 0 if not res.get('errs') else 1
    finally:
        pnbserve.end(work)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

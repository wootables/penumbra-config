"""js/penumbra_people.js on its own, in headless Edge: once on a page with jQuery (the report page, the dashboards) and once on a
page without (Grants, Tags). The directory is a stub that answers as get_email_recipients.php does. Called by run.py."""
import os

import runjs

HERE = os.path.dirname(os.path.abspath(__file__))


def text(name):
    with open(os.path.join(HERE, name), encoding='utf-8', newline='') as f:
        return f.read()


def page(scripts, body='', css=''):
    return ('<!DOCTYPE html><html><head><meta charset="utf-8"><title>p</title><style>'
            '.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }' + css + '</style></head><body>' + body +
            '<pre id="out">NOTRUN</pre><script>window.__errs = []; window.onerror = function (m, s, l, c) { window.__errs.push(m + " @" + l + ":" + c); };'
            'window.addEventListener("unhandledrejection", function (e) { window.__errs.push("unhandled " + String(e.reason && e.reason.stack || e.reason)); });</script>'
            + ''.join('<script>' + runjs.safe(s) + '</script>' for s in scripts) + '</body></html>')


def edge(html, what, ms=240000):
    return runjs.rows(html, ms, what=what)


def run(app):
    pp, dir_js, tests = app.read('js/penumbra_people.js'), text('directory.js'), text('helper_tests.js')
    jq = app.read('js/jquery-3.7.1.min.js')
    rows = [('the script is plain ASCII (it is served without a charset of its own)', all(ord(c) < 127 for c in pp), [hex(ord(c)) for c in pp if ord(c) > 126][:5])]
    rows += edge(page([jq, 'window.__JQ = true;' + dir_js, pp, tests]), 'jQuery: ')
    rows += edge(page(['window.__JQ = false;' + dir_js, pp, tests]), 'plain: ')
    return rows

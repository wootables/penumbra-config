"""Sending: the helpers, the open handler, the Send handler's checks before the build and share.php's answers, lifted from
main.js and run against send_stubs.js in headless Edge (nothing is served, nothing is sent). Called by run.py."""
import json
import os
import re
import tempfile

import runjs

HERE = os.path.dirname(os.path.abspath(__file__))
BS = chr(92)
CRLF = chr(13) + chr(10)


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def safe(s):
    return re.sub(r'(?i)</script', lambda m: BS + 'x3C' + m.group(0)[1:], s).replace('<!--', BS + 'x3C!--')


def cut(text, start, end, include_end=False):
    a = text.index(start)
    b = text.index(end, a + len(start))
    return text[a:b + (len(end) if include_end else 0)]


def fn(text, head):
    a = text.index(head)
    b = text.index(CRLF + '    }' + CRLF, a)
    return text[a:b + len(CRLF + '    }' + CRLF)]


def run(app, m):
    """[(name, ok, info)] for the app folder, with m as main.js's text (a mutant's, or the file's own)"""
    state = cut(m, '    let _pnbEmailFreshNext = false;', '    // The rows there are to email, counted as this handler always has')
    open_h = cut(m, '    $("#emailTableBtn").on("click", function () {', CRLF + '    });' + CRLF, True)
    helpers = cut(m, '    // ---- (emailplus) Send once', "    $('#sendEmailBtn').on('click', async function () {")
    handler = cut(m, "    $('#sendEmailBtn').on('click', async function () {", CRLF + '    });' + CRLF, True)
    callbacks = cut(handler, '                success: function (response, _textStatus, jqXhr) {', '                complete: function () {')
    hook = cut(m, "        if (typeof _pnbEmailNotesDraw === 'function')", CRLF)
    strip = fn(m, '    function penumbraStripInvisible(s) {')
    sync = fn(m, '    function syncEmailHiddenInput() {')
    clean = fn(m, '    function penumbraCleanRecipient(addr) {')
    jq = read(os.path.join(app, 'js', 'jquery-3.7.1.min.js'))
    stubs = read(os.path.join(HERE, 'send_stubs.js'))
    tests = read(os.path.join(HERE, 'send_tests.js'))
    scope = ('(function () {\n var emailSettingsInitialized = false;\n' + strip + clean + state + open_h
             + ' function updateEmailWarnings(force) {\n  window.__uew = (window.__uew || 0) + 1;\n  const $warn = $("#emailWarnings");\n'
             + '  if (!force && !$("#emailLightbox").is(":visible")) return;\n' + hook + '\n'
             + '  $warn.html(\'<div class="base-note">base notice</div>\').show();\n }\n'
             + helpers + sync + handler + ' window.syncEmailHiddenInput = syncEmailHiddenInput;\n'
             + ' window.__mkCb = function (_copyMode, _postTo, recipients) {\n'
             + '  var _emailAudit = { recipients: _postTo, subject: "S" }, _emailProbing = false, _sendId = "SID";\n'
             + '  var _sendDone = function () { window.__sendDone = (window.__sendDone || 0) + 1; };\n'
             + '  var _emailSignInLapsed = function () { return Promise.resolve(window.__lapsed); };\n'
             + '  return ({\n' + callbacks + '   complete: function () { } });\n };\n'
             + ' window.__T = { ev: function (s) { return eval(s); } };\n})();\n')
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><title>u</title></head><body>'
            '<div id="emailLightbox" style="display:none"><div id="emailWarnings" style="display:none"></div>'
            '<div id="emailRecipientContainer"><input id="emailInputReal"></div><input type="hidden" id="emailRecipient">'
            '<input id="emailSubject" value="Monthly report"><textarea id="emailBodyPreamble"></textarea>'
            '<label><input type="checkbox" id="emailInsertData"></label><input type="checkbox" id="emailAttachPDF">'
            '<input type="checkbox" id="emailAttachCSV"><input type="checkbox" id="emailAttachXLS"><input type="checkbox" id="emailIncludeSnippet">'
            '<input type="checkbox" id="emailIncludeLink"><input type="checkbox" id="emailLinkAsView"><input type="checkbox" id="emailShowRecipients">'
            '<button id="resetEmailSettingsBtn">Reset</button><button id="sendEmailCopyBtn">Send me a copy first</button>'
            '<button id="sendEmailBtn">Send Email</button></div><button id="emailTableBtn">Email</button>'
            '<div id="table-wrap"><table id="resultsTable"><thead id="tableHeader"><tr></tr></thead><tbody></tbody></table></div>'
            '<div id="pivot-output-container" style="display:none"><table id="pivotResultTable"><thead></thead><tbody></tbody></table></div>'
            '<div id="groupedResultsContainer" style="display:none"></div><pre id="out">NOTRUN</pre>'
            '<script>window.__errs = []; window.onerror = function (m, s, l, c) { window.__errs.push(m + " @" + l + ":" + c); };</script>'
            '<script>' + safe(jq) + '</script>'
            '<script>const penumbra_vars = { currentUserKey: "jdoe", shibboleth: { email: "Jane Doe <JDoe@ncsu.edu>" } };</script>'
            '<script>' + safe(stubs) + '</script><script>' + safe(scope) + '</script><script>' + safe(tests) + '</script>'
            '</body></html>')
    work = runjs.pnbserve.watch(tempfile.mkdtemp(prefix='pnb_emaildlg_'))
    try:
        hp = os.path.join(work, 'u.html')
        with open(hp, 'w', encoding='utf-8', newline='') as f:
            f.write(page)
        r = runjs.edge(work, hp, '--virtual-time-budget=60000')
        out = r.stdout.decode('utf-8', 'replace')
        mm = re.search(r'<pre id="out">(.*?)</pre>', out, re.S)
        if not mm or mm.group(1) == 'NOTRUN':
            return [('the page ran', False, (out + r.stderr.decode('utf-8', 'replace'))[:600])]
        raw = mm.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&')
        res = json.loads(raw)
        rows = [(x['name'], bool(x['ok']), x.get('info')) for x in res['R']]
        rows.append(('no page errors', not res.get('errs') and not res.get('unhandled'), [res.get('errs'), res.get('unhandled')]))
        return rows
    finally:
        runjs.pnbserve.end(work)       # its browser is gone, and the folder

"""Recipients and Make this recurring: the chips, the suggestion list, the marks, the hover card, the splitter and the Scheduler
form filled in, lifted from main.js with the dialog's own markup from index.php and run against stubs in headless Edge.
The filter's column names are read by the app's own parser (parseAdvancedQuery). Called by run.py."""
import json
import os
import re
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '_lib'))
import pnblift
import runjs

HERE = os.path.dirname(os.path.abspath(__file__))
BS = chr(92)
CRLF = chr(13) + chr(10)

# main.js functions the page needs as they are: what reads a filter's columns, what compares two groupings, what weighs the body
FNS = ['escapeHtml', '_pnbMailList', '_pnbEmailBack', 'parseAdvancedQuery', 'penumbraTrimLogicals', 'penumbraSplitParenTokens',
       'penumbraParenNameMask', 'penumbraParenUnmask', 'penumbraSearchBucketOf', 'penumbraSearchBucketSuffix', 'groupDelimDef',
       'pivotNormalizeBinEdges', '_pnbMyViewGroupParts', '_pnbMyViewGroupOf', '_pnbMyViewStable', '_groupLayoutNorm',
       '_groupNormalizeLimit', '_emailBodyBudgetBytes', '_pnbEmailFits', '_pnbEmailWire', '_pnbEmailMoreRows', '_pnbEmailRowBytes']
VARS = ['PENUMBRA_SEARCH_DATE_BUCKETS', 'PENUMBRA_PIVOT_MAX_BIN_EDGES', 'PENUMBRA_EMAIL_SHELL_RESERVE', 'PENUMBRA_EMAIL_ENCODING_FACTOR']


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def safe(s):
    return re.sub(r'(?i)</script', lambda m: BS + 'x3C' + m.group(0)[1:], s).replace('<!--', BS + 'x3C!--')


def cut(text, start, end, include_end=False):
    a = text.index(start)
    b = text.index(end, a + len(start))
    return text[a:b + (len(end) if include_end else 0)]


def run(app, m):
    """[(name, ok, info)] for the app folder, with m as main.js's text (a mutant's, or the file's own)"""
    ix = read(os.path.join(app, 'index.php'))
    # updateEmailWarnings is a stub here: the line it draws for the marks, in its place
    hook = ("        const _pnbRecipLine = _pnbRecipFlagSummary();" + CRLF +
            "        if (_pnbRecipLine) messages.push({ kind: 'warn', text: _pnbRecipLine });" + CRLF + CRLF +
            "        // 6. PDF disabled")
    rows = [('updateEmailWarnings reads the flag line once, before "6. PDF disabled"', m.count(hook) == 1, m.count(hook))]

    card = cut(m, '    var _pnbHoverCard = (function () {', 'esc: esc, refresh: refresh };' + CRLF + '    })();' + CRLF, True)
    a = cut(m, '    // ===== GMAIL-STYLE EMAIL AUTOCOMPLETE LOGIC =====',
            '    // =========================================================================' + CRLF + '    // --- ACCESS LIST PILL SYSTEM')
    b = cut(m, '    function syncEmailHiddenInput() {', '    // --- START: SERVER REPORTS LIST (lazy-loaded) ---')
    r4 = cut(m, '    // --- (emailplus R4) "Make this recurring"', '    // Themed palette for the manual-email header block.')
    # what the real openSchedulerForm does first with the line "Make this recurring" left
    forget = cut(m, "        $('#schedMsgContainer .pnb-recur-note').remove();", "        $('#schedulerPlaceholder').hide();")
    osf = pnblift.lift(m, 'openSchedulerForm')
    rows.append(('openSchedulerForm takes out the line of the event filled in before', forget in osf, None))
    # (emailnine) Send's own steps around the table: built at the room there is, put together, built again when it was cut
    part_a = cut(m, '            let _cutAt = 0;', '            // -- Part C: The Header')
    put = cut(m, '            const _finishBody = function (table) {', '            // (2026-11-18, chartsweep BM-1)')
    rows.append(('the dialog\'s estimate asks what a row weighs', m.count('Math.floor(_budget / _pnbEmailRowBytes(isPivotMode, isGroupedMode))') == 1, None))
    # (emailnine) every box of chips (Backspace in the empty box takes the last one): a held Backspace stops at them
    chips = []
    for f in ('main.js', 'penumbra_dashboard.js', 'penumbra_repository.js'):
        src = m if f == 'main.js' else read(os.path.join(app, 'js', f))
        chips += [(f + ':' + str(src.count(chr(10), 0, k.start()) + 1), '.repeat' in k.group(0))
                  for k in re.finditer(r"=== 'Backspace' && (?:val === ''|!this[.]value|![$]input[.]val[(][)])[^\r\n]*", src)]
    rows.append(('every box of chips lets a held Backspace stop at them (7 boxes)', len(chips) == 7 and all(c[1] for c in chips), chips))
    lifted = ''.join(' ' + pnblift.lift(m, n, kind='var') + '\n' for n in VARS) + ''.join(' ' + pnblift.lift(m, n) + '\n' for n in FNS)
    dlg = cut(ix, '<div id="emailLightbox" class="help-lightbox">', '<div id="visualizationLightbox"')
    dlg = re.sub(r'(?s)<\?(php|=).*?\?>', '', dlg)
    jq = read(os.path.join(app, 'js', 'jquery-3.7.1.min.js'))
    jui = read(os.path.join(app, 'js', 'jquery-ui.min.js'))
    tests = 'window.__splitCases = ' + read(os.path.join(HERE, 'split_cases.json')).strip() + ';' + chr(10) + read(os.path.join(HERE, 'recip_tests.js'))

    stubs = r'''
window.__toasts = []; window.__ajaxLog = []; window.__dir = {}; window.__uew = 0; window.__changed = 0;
function show_text(h) { __toasts.push(String(h)); }
function autofillAuthFailed() { return false; }
function handleSessionExpiredError() { window.__sso = (window.__sso || 0) + 1; }
function checkSchedulerExternalWarning() { window.__ext = (window.__ext || 0) + 1; }
'''
    scope = ('(function () {\n var _pnbReportDirty = false;\n window.__setDirty = function (v) { _pnbReportDirty = v; };'
             + ' var _pnbCcRowsNow = []; window.__setMine = function (a) { _pnbCcRowsNow = a.map(function (l) { return { label: l }; }); };\n'
             + ' var schedFilterTimer = 0, _pnbEmailPressed = "sendEmailBtn"; function updateSchedFilterHint() { window.__hint = (window.__hint || 0) + 1; }\n'
             # what is on screen: the rows' columns, a snapshot or a comparison, the grouping now and the saved report
             + ' var masterRowData = [new Map([["PROPOSAL", 1], ["DEPT", 1], ["START_DATE", 1], ["AMOUNT", 1], ["NAME", 1], ["OWNER", 1], ["OUC", 1]])];\n'
             + ' var isViewingSnapshot = false, __cmp = false, __now = { m: "flat" }, __base = { state: {} };\n'
             + ' window.__screen = function (o) { isViewingSnapshot = !!o.snap; __cmp = !!o.cmp; __now = o.now === undefined ? { m: "flat" } : o.now; __base = o.base === undefined ? { state: {} } : o.base; };\n'
             + ' function buildVirtualColumnNames() { return (window.__nested || []).slice(); }\n'
             + ' function _pnbCmpOnScreen() { return __cmp; }\n'
             + ' function _pnbMyViewNow() { return __now; }\n'
             + ' function _pnbSaveBaseNow() { return __base; }\n'
             + ' function _pnbEmailDraftChanged() { window.__changed++; }\n'
             + lifted
             # (emailnine) __build: those steps on a table of o.rows rows (o.row(i)); .builds: [budget, rows] a build
             + ' window.__build = function (o) {\n'
             + '  var headerHtml = "HEAD", preambleHtml = "", linkHtml = "", attachments = o.attachments || [], _emailAudit = { bodyCards: !!o.cards };\n'
             + '  var out = { builds: [], budget: -1, mail: [], err: "", body: "" }, run = { truncated: !!o.ran }, budget = 0;\n'
             + '  var setWysiwygBudget = function (b, mail) { budget = out.budget = b; if (b) out.mail.push(!!mail); };\n'
             + '  var lastWysiwygRun = function () { return run; };\n'
             + '  var getExportData = function () { if (o.breakAt === out.builds.length + 1) throw new Error("ZZ_BREAK");\n'
             + '   var h = "", i = 0, n = 0; for (; i < o.rows; i++) { var r = o.row(i), w = i < (o.free || 0) ? r.length : o.free ? 1000 : r.length; if (budget > 0 && n + w > budget) break; n += w; h += r; }\n'
             + '   run = { truncated: i < o.rows }; out.builds.push([Math.round(budget), i]); return { content: h }; };\n'
             + '  var penumbraEmailSafeHtml = function (h) { return o.noPass ? h : h.split("k".repeat(500)).join(""); }, currentThemeId = function () { return ""; };\n'
             + '  var keepP = window.Penumbra; if (o.cards) window.Penumbra = { cards: { mailable: function () { return true; }, emailHtml: function () { return o.cards; } } };\n'
             + '  var $ = function () { return { is: function () { return true; } }; };\n'
             + '  try {\n   let tableHtml = "";\n' + part_a + put + '   out.body = htmlBody;\n  } catch (e) { out.err = String(e); } finally { window.Penumbra = keepP; }\n'
             + '  out.mail = out.mail.join(); return out;\n };\n'
             + ' function _pnbAsOfActive() { return window.__asof === true; }\n'
             + ' function _pnbMailAppliedSearch() { return window.__filter || ""; }\n'
             + ' function confirmLeaveScheduler() { window.__confirms = (window.__confirms || 0) + 1; return window.__confirmAns !== false; }\n'
             + ' function updateEmailWarnings() { window.__uew++; if (!$("#emailLightbox").is(":visible")) return; var l = _pnbRecipFlagSummary();'
             + ' if (l) $("#emailWarnings").text(l).show(); else $("#emailWarnings").empty().hide(); }\n'
             + ' function openSchedulerForm(task, type) { window.__osf = (window.__osf || []).concat([[task, type]]);\n'
             + forget
             + '  window.__noteAtOpen = $("#schedMsgContainer").text() + "|" + $("#schedMsgContainer").is(":visible");\n'
             + '  $("#schedEmailContainer .email-capsule").remove(); $("#schedSubject").val("Report ({ROW_COUNT})"); $("#schedBodyPreamble").val("");\n'
             + '  $("#schedAttachCsv").prop("checked", true); $("#schedAttachXlsx").prop("checked", false);\n'
             + '  $("#schedAttachPdf").prop("checked", false).prop("disabled", !!window.__pdfOff);\n'
             + '  $("#schedIncludeBody").prop("checked", true); $("#schedIncludeLink").prop("checked", true); $("#schedIncludeSnippet").prop("checked", false);\n'
             + '  $("#schedMsgContainer").html(window.__promptWarn || "").hide();\n'
             + '  addEmailCapsule(penumbra_vars.shibboleth.email, null, "#schedEmailContainer", "#schedEmailInput"); }\n'
             + card + a + b + r4
             + ' window.__openSched = openSchedulerForm;\n'
             + ' window.__T = { ev: function (s) { return eval(s); } };\n})();\n')
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><title>r</title><style>.help-lightbox { display: none; }'
            '.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }</style></head><body>'
            '<button id="emailTableBtn">Email</button><button id="toggleAdminViewBtn">Console</button>'
            '<div id="admWrapper" style="display:none"><ul><li><a href="#scheduler-tab">Scheduler</a></li></ul>'
            '<div id="scheduler-tab"><div class="scheduler-config-panel"><div id="schedEmailContainer"><input type="text" id="schedEmailInput"></div>'
            '<input id="schedSubject"><textarea id="schedBodyPreamble"></textarea><input type="checkbox" id="schedAttachCsv">'
            '<input type="checkbox" id="schedAttachXlsx"><input type="checkbox" id="schedAttachPdf"><input type="checkbox" id="schedIncludeBody">'
            '<input type="checkbox" id="schedIncludeSnippet"><input type="checkbox" id="schedIncludeLink"><div><input id="schedSearchFilter"></div><input id="schedCron">'
            '<div id="schedMsgContainer" style="display:none"></div></div></div></div><div id="authAccessContainer"></div>'
            + dlg + '<pre id="out">NOTRUN</pre>'
            '<script>window.__errs = []; window.onerror = function (m, s, l, c) { window.__errs.push(m + " @" + l + ":" + c); };'
            'window.addEventListener("unhandledrejection", function (e) { window.__errs.push("unhandled " + String(e.reason && e.reason.stack || e.reason)); });</script>'
            '<script>' + safe(jq) + '</script><script>' + safe(jui) + '</script>'
            '<script>const penumbra_vars = { currentUserKey: "jsmith", canScheduleReport: true, shibboleth: { fname: "Jan", lname: "Smith", email: "jsmith@ncsu.edu", dept: "Research Admin", unityid: "jsmith" } };</script>'
            '<script>' + safe(stubs) + '</script><script>' + safe(scope) + '</script><script>' + safe(tests) + '</script></body></html>')
    work = tempfile.mkdtemp(prefix='pnb_emaildlg_')
    try:
        hp = os.path.join(work, 'r.html')
        with open(hp, 'w', encoding='utf-8', newline='') as f:
            f.write(page)
        r = runjs.edge(work, hp, '--window-size=1400,1000', '--virtual-time-budget=240000', query='?id=zzconf')
        out = r.stdout.decode('utf-8', 'replace')
        mm = re.search(r'<pre id="out">(.*?)</pre>', out, re.S)
        if not mm or mm.group(1) == 'NOTRUN':
            return rows + [('the page ran', False, (out + r.stderr.decode('utf-8', 'replace'))[:600])]
        raw = mm.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&')
        res = json.loads(raw)
        rows += [(x['name'], bool(x['ok']), x.get('info')) for x in res['R']]
        rows.append(('no page errors', not res.get('errs'), res.get('errs')))
        return rows
    finally:
        shutil.rmtree(work, ignore_errors=True)

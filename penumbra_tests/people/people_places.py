"""Every box that searches the directory, each with the app's own code and markup on a stub directory, in headless Edge: the Email
dialog's To, the Scheduler's Recipients, the Save dialog's Access List and the notes' @ list (main.js), a dashboard's access list
(penumbra_dashboard.js), a report's new owner (penumbra_repository.js), Grants and Tags. They have to draw a person alike. Also, from
the files alone: each page loads the two files before what needs them, and nobody asks the directory past the helper. Called by run.py."""
import os
import re

import pnblift
import runjs
from people_helper import edge, page, text

NL = chr(10)


def cut(t, start, end, include_end=False):
    a = t.index(start)
    b = t.index(end, a + len(start))
    return t[a:b + (len(end) if include_end else 0)]


def lf(t):
    return t.replace(chr(13) + NL, NL)


def tag(html, start):
    """the element whose opening tag begins with `start`, whole (divs inside are counted)"""
    a = html.index(start)
    depth, i = 0, a
    for m in re.finditer(r'<(/?)div\b', html[a:]):
        depth += -1 if m.group(1) else 1
        i = a + m.end()
        if depth == 0:
            return html[a:html.index('>', i) + 1]
    raise ValueError(start)


def static(app):
    rows = []
    # (page, what must come after the helper there)
    for p, user in (('index.php', 'js/main.js'), ('dashboard.php', 'js/penumbra_dashboard.js'), ('grants_admin.php', 'window.PenumbraPeople'), ('tags_admin.php', 'window.PenumbraPeople'),
                    ('system_notice.php', 'window.PenumbraPeople')):   # (2026-12-11, whoscope) its People box
        t = app.read(p)
        js = re.search(r'<script[^>]* src="js/penumbra_people\.js\?v=<\?php echo @?filemtime\(\'js/penumbra_people\.js\'\); \?>"></script>', t)
        css = re.search(r'<link rel="stylesheet" href="css/penumbra_people\.css\?v=<\?php echo @?filemtime\(\'css/penumbra_people\.css\'\); \?>">', t)
        first = re.search(r'<script[^>]*src="' + re.escape(user), t) if user.startswith('js/') else re.search(re.escape(user), t)
        rows.append((p + ' loads the stylesheet and, before its first use, the script, each under its own version', bool(js and css and first) and js.start() < first.start(),
                     [bool(js), bool(css), bool(first), js and js.start(), first and first.start()]))
        # after main.css, which has the buttons and the tags' own colours
        main = [m.start() for m in re.finditer(r'href="css/main\.css', t)]
        rows.append((p + ': its stylesheet comes after main.css', bool(css) and all(css.start() > x for x in main), [css and css.start(), main]))
    # nobody but the helper asks the directory for a list (the card on a report's author asks for one name)
    ask = []
    for f in ('js/main.js', 'js/penumbra_dashboard.js', 'js/penumbra_repository.js', 'js/penumbra_journal.js', 'js/penumbra_palette.js', 'grants_admin.php', 'tags_admin.php', 'dashboard.php', 'index.php', 'system_notice.php'):
        code = re.sub(r'//[^\r\n]*', '', re.sub(r'(?s)/\*.*?\*/', '', app.read(f)))
        ask += [f + ': ' + m.group(0).strip()[:90] for m in re.finditer(r'[^\r\n]*get_email_recipients\.php[^\r\n]*', code) if 'settings.url' not in m.group(0)]
    rows.append(('no page searches the directory past the helper', ask == [], ask))
    old = []
    for f in ('js/main.js', 'js/penumbra_dashboard.js', 'js/penumbra_repository.js', 'css/main.css', 'css/penumbra_dashboard.css', 'css/penumbra_journal.css', 'grants_admin.php', 'tags_admin.php', 'system_notice.php'):
        old += [f + ': ' + x for x in re.findall(r'\b(?:pnb-recip-[a-z-]+|email-item-[a-z]+|pnb-email-ac|dash-ac-name|dash-ac-email|au-pill|au-name|journal-mention-dd-[a-z]+)\b', app.read(f))]
    rows.append(('no look of an earlier kind is left', old == [], old[:8]))
    # no other stylesheet has a say in a person's pill or suggestion (a tag's pill and where a list stands are theirs)
    other = []
    for f in sorted(os.listdir(os.path.join(app.root, 'css'))):
        if not f.endswith('.css') or f == 'penumbra_people.css':
            continue
        css = re.sub(r'(?s)/\*.*?\*/', '', app.read('css/' + f))
        for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
            if re.search(r'\.(?:pnb-pill|pnb-person|email-capsule|access-capsule|capsule-suppress|remove-email|remove-access|pnb-people)\b', m.group(1)) and \
                    not re.search(r'report-tag|repo-tag-editor|dash-home-tags', m.group(1)):
                other.append(f + ': ' + ' '.join(m.group(1).split()) + ' {' + ' '.join(m.group(2).split())[:80] + '}')
    rows.append(('a person\'s look is in one stylesheet', other == [], other))
    return rows


def run(app):
    rows = static(app)
    pp, dir_js, common = app.read('js/penumbra_people.js'), text('directory.js'), text('places_common.js')
    jq, jui = app.read('js/jquery-3.7.1.min.js'), app.read('js/jquery-ui.min.js')
    m, ix = app.read('js/main.js'), app.read('index.php')
    strip = lambda h: re.sub(r'(?s)<\?(php|=).*?\?>', '', h)

    # ---- the report page: To, Recipients, the Access List, the notes' @ list
    card = cut(m, '    var _pnbHoverCard = (function () {', 'esc: esc, refresh: refresh };' + '\r\n' + '    })();' + '\r\n', True)
    block = cut(m, '    // ===== GMAIL-STYLE EMAIL AUTOCOMPLETE LOGIC =====', '    // --- START: SERVER REPORTS LIST (lazy-loaded) ---')
    alerts = pnblift.lift(m, '_schedRecipListHtml') + NL + pnblift.lift(m, '_schedRecipientAlerts')
    notes = cut(m, '        var _$mPop = null, _mHideTimer = null, _mAskTimer = null;', '        window.Penumbra.mentionField = function (el, opts) {')
    field = cut(m, '        window.Penumbra.mentionField = function (el, opts) {', '            $el.on(\'keydown\', function (e) {')
    scope = ('(function () {\n' + pnblift.lift(m, 'escapeHtml') + NL +
             'function autofillAuthFailed(x) { return !!x && x.status === 401; } function handleSessionExpiredError() { window.__sso = (window.__sso || 0) + 1; }\n'
             'function updateEmailWarnings() { window.__uew = (window.__uew || 0) + 1; } function _pnbEmailDraftChanged() { window.__draft = (window.__draft || 0) + 1; }\n'
             'function checkSchedulerExternalWarning() { window.__sew = (window.__sew || 0) + 1; } window.checkSchedulerExternalWarning = checkSchedulerExternalWarning;\n'
             + card + block + alerts +
             '\nwindow.Penumbra = window.Penumbra || {}; window.Penumbra.journalNameCache = {}; window.Penumbra.resolveJournalNames = function (u, a, done) { setTimeout(function () { done(window.Penumbra.journalNameCache); }, 10); };\n'
             + notes + field + '            $el.on("keydown", function (e) { if (e.key === "Enter" && items.length) { e.preventDefault(); pick(active); } });\n'
             '            return { getText: getText, clear: clear };\n        };\n'
             'window.__T = { ev: function (s) { return eval(s); } };\n})();\n')
    body = ('<div id="dlgTo" class="email-header-row">' + strip(cut(ix, '            <input type="hidden" id="emailRecipient">', '<div id="emailRecipLive"')) +
            '<div id="emailRecipLive" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div></div>'
            '<select id="schedEventType"><option>EMAIL</option><option>SNAPSHOT</option></select><input type="checkbox" id="schedIncludeLink">'
            '<div id="dlgSched">' + strip(tag(ix, '<div id="schedEmailContainer"')) + '</div>'
            '<div id="dlgAccess"><input type="hidden" id="serverSaveAuthorized">' + strip(tag(ix, '<div id="authAccessContainer"')) + '</div>'
            '<div id="note" contenteditable="true"></div><span class="journal-mention-chip" id="chip1" data-uid="kpark" title="@kpark">@kpark</span><button id="elsewhere">x</button>')
    vars_js = ('const penumbra_vars = { currentUserKey: "jsmith", authorizedList: "public", isGlobalAdmin: true, tagVocabulary: [], '
               'shibboleth: { fname: "Jan", lname: "Smith", email: "jsmith@ncsu.edu", dept: "Research Admin", unityid: "jsmith", ouc: "060401" } };')
    rows += edge(page([jq, jui, 'window.__JQ = true;' + dir_js, pp, vars_js, scope, common, text('places_report.js')], body), 'report page: ')

    # ---- a dashboard's settings
    d = app.read('js/penumbra_dashboard.js')
    dash = ('(function ($) {\n var PP = window.PenumbraPeople, _dashOucCache = {};\n' + pnblift.lift(app.read('js/penumbra_tiles.js'), 'escapeHtml') + NL + pnblift.lift(d, 'dashRuleTitle') + NL + pnblift.lift(d, 'buildAccessPillbox') + NL +
            ' window.__build = buildAccessPillbox;\n})(jQuery);\n')
    made = re.search(r"'(<div class=\"dash-access-box\" id=\"dsAuthBox\">)' \+\r?\n\s*'(<input [^']*</div>)'", d)
    rows.append(('dashboard: its settings still have the box', bool(made), None))
    if made:
        rows += edge(page([jq, 'window.__JQ = true;' + dir_js, pp, dash, common, text('places_dash.js')],
                          '<div class="dash-field">' + made.group(1) + made.group(2) + '</div><button id="elsewhere">x</button>'), 'dashboard: ')

    # ---- a report's new owner
    r = app.read('js/penumbra_repository.js')
    owner = '(function ($) {\n' + pnblift.lift(r, 'askNewOwner') + NL + ' window.__askOwner = askNewOwner;\n})(jQuery);\n'
    rows += edge(page([jq, jui, 'window.__JQ = true;' + dir_js, pp, owner, common, text('places_owner.js')]), 'new owner: ')

    # ---- Grants and Tags: no jQuery
    g = app.read('grants_admin.php')
    au = cut(g, '  // ---- Add user: directory picker', '  // ---- Save flow (OTP) ----')
    esc_g = re.search(r'(?m)^  function esc\(.*$', g).group(0)
    grants = ('(function () {\n' + esc_g + NL + 'var ADMIN_IDS = ["root1"], model = { KPark: [] }, log = window.__log = []; function setDirty() { log.push("dirty"); } function render() { log.push("render"); }\n'
              'function refocus(u, s) { log.push("focus " + u + " " + s); } window.alert = function (t) { log.push("alert " + t); }; window.__model = model;\n' + au + '})();\n')
    au_html = tag(g, '<div class="adduser">')
    rows += edge(page(['window.__JQ = false;' + dir_js, pp, grants, common, text('places_grants.js')], au_html), 'Grants: ')
    t = app.read('tags_admin.php')
    esc_t = re.search(r'(?m)^    function esc\(.*$', t).group(0)
    tags = '(function () {\n function byId(i) { return document.getElementById(i); }\n' + esc_t + NL + cut(t, '    /* ---- directory search: tick people', '    /* ---- repository search: tick reports') + '})();\n'
    rows += edge(page(['window.__JQ = false;' + dir_js, pp, tags, common, text('places_tags.js')],
                      '<input type="search" id="peopleSearch"><div id="searchResults" class="results" aria-live="polite"><p class="meta">Type to search.</p></div>'), 'Tags: ')
    return rows

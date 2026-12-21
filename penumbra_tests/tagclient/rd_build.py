"""T13 proof page for the repository pencil and the dashboard Tags row: the real functions cut out of
js/penumbra_repository.js and js/penumbra_dashboard.js, jQuery, a stub $.ajax (no network).
  py -3 -I rd_build.py   -> rd_lane.html, rd_base.html (control)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
TF = os.path.dirname(os.path.dirname(HERE))
def uri(p): return 'file:///' + p.replace('\\', '/')
def cut(src, start, end):
    a = src.find(start); b = src.find(end, a)
    if a < 0 or b < 0: raise SystemExit('marker not found: ' + (start if a < 0 else end))
    return src[a:b]
TESTS = r'''
var R = { checks: [] };
function ck(name, ok, got) { R.checks.push((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' :: ' + got)); }
function key(el, k) { $(el).trigger($.Event('keydown', { key: k })); }
try {
    // ------------------------------------------------ the repository pencil
    penumbra_vars = { isGlobalAdmin: true, tagGrants: [], tagVocabulary: ['A', 'B'], currentUserKey: 'me' };
    var rep = { SHORT_ID: 'r1', TAGS: ['A'], OWNER_ID: 'me' };
    _srDetailReport = rep;
    var $cell = $('#repoCell');
    function rpills() { return $cell.find('.access-capsule.report-tag').map(function () { return String($(this).attr('data-value')); }).get().join(','); }
    openRepoTagEditor($cell, rep);
    $cell.find('.repo-tag-input').val('made since'); key($cell.find('.repo-tag-input'), 'Enter');
    ck('repo a admin: a name the page\'s list lacks becomes a pill', rpills() === 'A,MADE_SINCE', rpills() + ' / ' + $cell.find('.repo-tag-hint').text());
    ck('repo a2 ...with a note', /not in the tag list this page read/.test($cell.find('.repo-tag-hint').text()), $cell.find('.repo-tag-hint').text());
    $cell.find('.repo-tag-input').val('b'); key($cell.find('.repo-tag-input'), 'Enter');
    ck('repo b a listed name: pill, hint cleared', rpills() === 'A,MADE_SINCE,B' && $cell.find('.repo-tag-hint').text() === '', $cell.find('.repo-tag-hint').text());
    AJAX = { status: 400, body: { status: 'error', message: 'No tag called MADE_SINCE exists yet. New tags start in the Tags tool.', tags: ['A'] } };
    $cell.find('.repo-tag-save').trigger('click');
    ck('repo c Save posts the pills and the list the editor opened with', SENT && SENT.url === 'manage_report_tags.php' && SENT.data.tags.join(',') === 'A,MADE_SINCE,B' && SENT.data.tags_base.join(',') === 'A', JSON.stringify(SENT));
    ck('repo c2 the server\'s "No tag called" answer is shown and the pills are kept as edited', rpills() === 'A,MADE_SINCE,B' && $cell.find('.repo-tag-hint').text() === 'No tag called MADE_SINCE exists yet. New tags start in the Tags tool.', rpills() + ' / ' + $cell.find('.repo-tag-hint').text());
    ck('repo c3 ...Save is usable again', $cell.find('.repo-tag-save').prop('disabled') === false, 'disabled');
    AJAX = { status: 403, body: { status: 'error', message: 'Permission denied: you may not change the tags B on this report (you hold no grant on them).', tags: ['A', 'Z'] } };
    $cell.find('.repo-tag-save').trigger('click');
    ck('repo d a 403 against a stale list still re-seats the editor on the server\'s list', rpills() === 'A,Z' && /The list was refreshed; try again\.$/.test($cell.find('.repo-tag-hint').text()), rpills() + ' / ' + $cell.find('.repo-tag-hint').text());
    penumbra_vars = { isGlobalAdmin: false, tagGrants: ['CALS'], tagVocabulary: ['OTHER'], currentUserKey: 'me' };
    rep.TAGS = [];
    openRepoTagEditor($cell, rep);
    $cell.find('.repo-tag-input').val('fin'); key($cell.find('.repo-tag-input'), 'Enter');
    ck('repo e a holder, a name not held: refused as before', rpills() === '' && /You hold no grant on FIN/.test($cell.find('.repo-tag-hint').text()), $cell.find('.repo-tag-hint').text());
    $cell.find('.repo-tag-input').val('cals'); key($cell.find('.repo-tag-input'), 'Enter');
    ck('repo f a holder, a held name the list lacks: pill and note', rpills() === 'CALS' && /not in the tag list/.test($cell.find('.repo-tag-hint').text()), rpills() + ' / ' + $cell.find('.repo-tag-hint').text());

    // ------------------------------------------------ the dashboard Tags row
    V = { isAdmin: true, tagGrants: [], tagVocabulary: ['A', 'B'] };
    var box = buildTagPillbox($('#dsTagBox'), ['A']);
    var $di = $('#dsTagBox input'), dhint = function () { return $('.dash-tag-hint').last().text(); };
    $di.val('made-since, b'); key($di, 'Enter');   // (the dashboard box splits on commas AND spaces, as before)
    ck('dash a admin: an unlisted name and a listed one both become pills', box.value().join(',') === 'A,MADE_SINCE,B', box.value().join(',') + ' / ' + dhint());
    $di.val('newer'); key($di, 'Enter');
    ck('dash a2 the unlisted name gets a note, not a refusal', box.value().join(',') === 'A,MADE_SINCE,B,NEWER' && /not in the tag list this page read/.test(dhint()) && !/not an existing tag/.test(dhint()), dhint());
    $('#dsTagBox').empty().append('<input type="text">').off(); $('.dash-tag-hint').remove();
    V = { isAdmin: false, tagGrants: ['CALS'], tagVocabulary: ['OTHER'] };
    box = buildTagPillbox($('#dsTagBox'), []); $di = $('#dsTagBox input');
    $di.val('fin'); key($di, 'Enter');
    ck('dash b a holder, a name not held: refused as before', box.value().join(',') === '' && /You do not hold a grant on FIN/.test(dhint()), dhint());
    $di.val('cals'); key($di, 'Enter');
    ck('dash c a holder, a held name the list lacks: pill and note', box.value().join(',') === 'CALS' && /not in the tag list/.test(dhint()), box.value().join(',') + ' / ' + dhint());
    ck('dash d the save failure for an unknown tag says where the pill is', /Take that tag off in Settings \(the Tags row\)/.test(DASHSRC) && /\^No tag called /.test(DASHSRC), 'not in the source');
    // ------------------------------------------------ the Undo link's toast (T4)
    penumbra_vars = { isGlobalAdmin: true, tagGrants: [], tagVocabulary: [], currentUserKey: 'me' };
    var $undo = $('<a href="#" class="restore-report-list-btn">Restore</a>').appendTo(document.body).data('deleted-report', { short_id: 'r1' });
    AJAX = { status: 200, body: { status: 'success', message: 'Report restored (Re-inserted). Its tags: Renamed since: OSP is SPONSORED now.', tags: ['SPONSORED'] } };
    TOASTS = []; $undo.trigger('click');
    ck('undo a the toast is the server\'s message, with what became of the tags', TOASTS.length === 1 && TOASTS[0].html.indexOf('Report restored (Re-inserted). Its tags: Renamed since: OSP is SPONSORED now.') !== -1 && TOASTS[0].ms === 12000, JSON.stringify(TOASTS));
    AJAX = { status: 200, body: { status: 'success', message: 'Report restored as a copy named "r1_restored_x" (the ID "r1" is in use). <b>' } };
    TOASTS = []; $undo.trigger('click');
    ck('undo b any other message too, escaped, for the usual time', TOASTS.length === 1 && TOASTS[0].html.indexOf('Report restored as a copy named &quot;r1_restored_x&quot;') !== -1 && TOASTS[0].html.indexOf('&lt;b&gt;') !== -1 && TOASTS[0].ms === undefined, JSON.stringify(TOASTS));
    AJAX = { status: 200, body: { status: 'success' } };
    TOASTS = []; $undo.trigger('click');
    ck('undo c no message: the old words', TOASTS.length === 1 && /Report restored successfully\./.test(TOASTS[0].html), JSON.stringify(TOASTS));

    // ------------------------------------------------ the dashboard's 409 {case_twin} (T1)
    V = { shortId: 'Foo', currentUserKey: 'me', canCreate: true }; META = { short_id: 'Foo', title: 'T', authorized: 'me', tags: [] }; DASH = { tiles: [] }; IS_NEW = true;
    var twinMsg = 'An ID that differs from foo only in letter case is taken. Pick another.';
    function dsave(body) { DTOASTS = []; SPY = { conflict: 0, deleted: 0 }; AJAX = { status: 409, body: body }; saveDashboard(); return DTOASTS.map(function (t) { return $('<div>').html(t.html).text(); }).join(' || '); }
    var d1 = dsave({ status: 'error', case_twin: 'foo', short_id: 'Foo', message: twinMsg });
    ck('dash e 409 case_twin: the message, and neither the deleted nor the conflict flow', d1.indexOf('NOT SAVED: ' + twinMsg) !== -1 && SPY.conflict === 0 && SPY.deleted === 0 && $('#dashSaveBtn').prop('disabled') === false, d1 + ' / ' + JSON.stringify(SPY));
    var d2 = dsave({ status: 'error', case_twin: 'foo', deleted: true, conflict: true, message: twinMsg });
    ck('dash e2 ...even beside other keys: the twin is tested first', d2.indexOf(twinMsg) !== -1 && SPY.conflict === 0 && SPY.deleted === 0, d2 + ' / ' + JSON.stringify(SPY));
    dsave({ status: 'error', deleted: true, message: 'gone' });
    ck('dash f 409 deleted still starts the deleted flow', SPY.deleted === 1 && SPY.conflict === 0, JSON.stringify(SPY));
    dsave({ status: 'error', conflict: true });
    ck('dash g 409 conflict still starts the conflict flow', SPY.conflict === 1 && SPY.deleted === 0, JSON.stringify(SPY));
} catch (e) { R.checks.push('FAIL threw: ' + (e && e.stack ? e.stack : e)); }
R.errs = window.__errs;
document.body.setAttribute('data-result', JSON.stringify(R));
'''
import json
def make(js_root, lib_root, out_html):
    root = js_root
    repo = open(os.path.join(root, 'penumbra_repository.js'), 'rb').read().decode('utf-8', errors='replace')
    dash = open(os.path.join(root, 'penumbra_dashboard.js'), 'rb').read().decode('utf-8', errors='replace').replace('\r\n', '\n')
    rblock = cut(repo, '    var _srDetailReport = null;', "    $(document).on('click', '.repo-tag-edit', function (e) {")
    dblock = cut(dash, '    function buildTagPillbox($box, initial) {', '    function openSettings() {')
    dsave = cut(dash, '    function saveDashboard() {', '    // ---------------- SSO expiry recovery ----------------')
    undo = cut(repo, "    $(document).on('click', '.restore-report-list-btn', function (e) {", '    // =========================================================================\n    // MANAGE MODE')
    page = ('<!doctype html><html><head><meta charset="utf-8"><title>rd proof</title></head><body>\n'
            '<table><tr><td id="repoCell"></td><td class="repo-kv-link"></td></tr></table><table id="serverReportListTable"><tbody></tbody></table>\n'
            '<div id="dsTagBox"><input type="text"></div><button type="button" id="dashSaveBtn">Save</button>\n'
            '<script>window.__errs = []; window.onerror = function (m, s, l) { window.__errs.push(m + " line " + l); };</script>\n'
            '<script src="' + uri(os.path.join(lib_root, 'jquery-3.7.1.min.js')) + '"></script>\n'
            '<script>\n$(function () {\n'
            '    var penumbra_vars = {}, V = {}, SENT = null, AJAX = { status: 200, body: {} }, _srPreSearchRows = null;\n'
            '    var DASHSRC = ' + json.dumps(dsave) + ';\n'
            '    function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>"\']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;", "\'": "&#39;" }[c]; }); }\n'
            '    var TOASTS = [], DTOASTS = [], SPY = { conflict: 0, deleted: 0 }, META = {}, DASH = {}, IS_NEW = false, dirty = false, _dashSaveForce = false, _srLoadedCount = 0, _srTotalCount = 0, _srCurrentSearch = "";\n'
            '    function loadServerReportsList() { }\n    function dashShowText(h, ms) { DTOASTS.push({ html: h, ms: ms }); }\n    function _dashShowSaveConflict() { SPY.conflict++; }\n    function _dashShowSaveDeleted() { SPY.deleted++; }\n'
            # (2026-12-20, suitefix) saveDashboard now reads module state defined above the cut: dashfix #8 (b4e326d, 2026-12-17)
            # refuses a second save while one is on its way (_dashSaving), and dashclick (a7cc648, 2026-12-18) checks the tiles'
            # columns first (_dashSaveUnchecked + three helpers). Neither is under test here: no save in flight, no column problem.
            '    var _dashSaving = false, _dashSaveUnchecked = false;\n    function dashColumnProblems() { return []; }\n    function _dashCloseColumnNotes() { }\n    function _dashShowColumnProblems() { SPY.cols = (SPY.cols || 0) + 1; }\n'
            '    function renderServerReportDetails() { }\n    function show_text(h, ms) { TOASTS.push({ html: h, ms: ms }); }\n    function _repoTagPill(t) { return "<b>" + escapeHtml(t) + "</b>"; }\n'
            '    $.ajax = function (o) { SENT = { url: o.url, data: JSON.parse(o.data) }; var d = $.Deferred(); var xhr = { status: AJAX.status, responseText: JSON.stringify(AJAX.body), responseJSON: AJAX.body };\n'
            '        if (AJAX.status === 200) { if (o.success) { o.success(AJAX.body); } d.resolve(AJAX.body); } else { if (o.error) { o.error(xhr); } d.reject(xhr); } return d.promise(); };\n'
            + rblock + '\n' + undo + '\n' + dblock + '\n' + dsave + '\n' + TESTS + '\n});\n</script></body></html>\n')
    open(out_html, 'w', encoding='utf-8').write(page)

if __name__ == '__main__':
    for name in ('lane', 'base'):
        make(os.path.join(TF, 'lane_client' if name == 'lane' else 'base', 'js'), os.path.join(TF, 'full_client', 'js'), os.path.join(HERE, 'rd_%s.html' % name))
    print('built')

"""T1 / T7 / T13 / T16 / T19 proof page: the real blocks of js/main.js, cut out by their own first lines, run with jQuery
on a stub Save dialog (checkServerId and the copy-mode switch are stubs; nothing reaches a network).
  py -3 -I main_build.py   -> main_lane.html, main_base.html (control: the base must FAIL the checks the fixes are about)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
TF = os.path.dirname(os.path.dirname(HERE))
def uri(p): return 'file:///' + p.replace('\\', '/')

def cut(src, start, end, required=True):
    a = src.find(start)
    if a < 0:
        if required: raise SystemExit('start not found: ' + start)
        return ''
    b = src.find(end, a)
    if b < 0: raise SystemExit('end not found: ' + end)
    return src[a:b]

TESTS = r'''
var R = { checks: [] };
function ck(name, ok, got) { R.checks.push((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' :: ' + got)); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function pills() { return collectReportTags().join(','); }
function locked() { return $('#reportTagsContainer .access-capsule.report-tag.locked').map(function () { return String($(this).data('value')); }).get().join(','); }
function typeId(v) { $('#serverSaveIdInput').val(v).trigger('input'); return wait(700); }
function status() { return $('#serverSaveStatus').text(); }
function saveOff() { return $('#confirmServerSaveBtn').prop('disabled') === true; }
function who(admin, grants, pats, tags, vocab) {
    penumbra_vars.isGlobalAdmin = !!admin; penumbra_vars.tagGrants = grants || []; penumbra_vars.reportGrantPatterns = pats || [];
    penumbra_vars.reportTags = tags || []; penumbra_vars.tagVocabulary = vocab || [];
    populateReportTags(penumbra_vars.reportTags); _tagHint('');
}
var HAS_T7 = (typeof _pnbTagsForCreate === 'function'), HAS_T19 = (typeof _auditTagRowNote === 'function');
(async function () {
    try {
        // ---------------------------------------------------------------- T1
        who(true, [], [], ['X'], ['X', 'Y']);
        SERVER = { awdspon: { exists: true }, AwdSpon: { exists: true, tags: ['Y'] }, AWDSPON: { exists: false, case_twin: 'awdspon' }, fresh: { exists: false } };
        await typeId('awdspon');
        ck('T1 a the exact ID is the current report', status() === 'This will update the current report.' && !saveOff() && $('#serverSaveOverwriteCheckbox').prop('checked'), status());
        await typeId('AwdSpon');
        ck('T1 b another report whose ID differs only in case is ANOTHER report (overwrite asked, unticked, Save off)', status() === 'This ID is already in use. Confirm Overwrite.' && saveOff() && !$('#serverSaveOverwriteCheckbox').prop('checked'), status());
        ck('T1 b2 ...and its own tags are seated', pills() === 'Y' && _pnbTagsBaseFor('AwdSpon', penumbra_vars.reportTags).join(',') === 'Y', pills());
        await typeId('AWDSPON');
        ck('T1 c a free ID that is a case twin is refused, by name', status() === 'An ID that differs from awdspon only in letter case is taken. Pick another.' && $('#serverSaveStatus').hasClass('save-error'), status());
        ck('T1 c2 ...Save off, Overwrite hidden and unticked, the box marked invalid', saveOff() && !$('#serverSaveOverwriteContainer').is(':visible') && !$('#serverSaveOverwriteCheckbox').prop('checked') && $('#serverSaveIdInput').attr('aria-invalid') === 'true', saveOff());
        ck('T1 c3 ...the loaded report\'s tags are back (it is not a create either)', pills() === 'X', pills());
        await typeId('fresh');
        ck('T1 d a new ID is available', status() === 'This ID is available.' && !saveOff(), status());
        // Generate and the copy's ID treat a twin as taken
        RND = ['Twin1', 'free1']; SERVER.Twin1 = { exists: false, case_twin: 'twin1' }; SERVER.free1 = { exists: false };
        await generateAndCheckRandomId(); await wait(700);
        ck('T1 e Generate skips an ID that is a case twin', $('#serverSaveIdInput').val() === 'free1' && status() === 'This ID is available.', $('#serverSaveIdInput').val() + ' / ' + status());
        _serverSaveCopySourceId = 'awdspon'; SERVER['awdspon-2'] = { exists: false, case_twin: 'AwdSpon-2' }; SERVER['awdspon-3'] = { exists: false };
        var minted = await _mintCopyShortId();
        ck('T1 e2 the copy\'s ID skips a case twin', minted === 'awdspon-3', minted);

        // ---------------------------------------------------------------- T7
        who(false, ['CALS'], ['osp-*'], ['CALS', 'FIN', 'OSP'], ['CALS', 'FIN', 'OSP', 'ZED']);
        SERVER = { awdspon: { exists: true }, 'osp-new': { exists: false }, zzz: { exists: false }, zzz2: { exists: false }, other: { exists: true, tags: ['FIN', 'ZED'] }, TWIN: { exists: false, case_twin: 'twin' } };
        ck('T7 0 loaded: FIN and OSP sit locked', pills() === 'CALS,FIN,OSP' && locked() === 'FIN,OSP', pills() + ' / ' + locked());
        await typeId('osp-new');
        ck('T7 a a new ID: the locked pills are off', pills() === 'CALS' && locked() === '', pills());
        ck('T7 a2 ...said in the hint, in its own colour', /FIN, OSP are left off/.test($('#reportTagsHint').text()) && !/danger/.test($('#reportTagsHint').attr('style') || ''), $('#reportTagsHint').text() + ' / ' + $('#reportTagsHint').attr('style'));
        await typeId('awdspon');
        ck('T7 b the ID names the report again: they are back, in place', pills() === 'CALS,FIN,OSP' && locked() === 'FIN,OSP', pills());
        ck('T7 b2 ...and the save\'s base is still the loaded list', _pnbTagsBaseFor('awdspon', penumbra_vars.reportTags).join(',') === 'CALS,FIN,OSP' && _pnbTagSeatId === null, _pnbTagSeatBase);
        // an edit made while the ID was new is kept: ZED is not held, so add a held one - make CALS the test: remove it
        await typeId('osp-new');
        $('#reportTagsContainer .access-capsule.report-tag').filter(function () { return String($(this).data('value')) === 'CALS'; }).find('.remove-tag').trigger('click');
        ck('T7 c CALS taken off while the ID is new', pills() === '', pills());
        await typeId('awdspon');
        ck('T7 c2 back on the report: FIN and OSP return, the removal of CALS stays', pills() === 'FIN,OSP', pills());
        // a case twin is not a create
        populateReportTags(penumbra_vars.reportTags);
        await typeId('TWIN');
        ck('T7 d a case twin strips nothing', pills() === 'CALS,FIN,OSP', pills());
        // new ID, then another existing report the user may edit: its own tags, nothing "removed here"
        await typeId('zzz');
        ck('T7 e new ID outside the pattern: locked off, CALS is there (held), nothing seeded', pills() === 'CALS', pills());
        await typeId('other');
        ck('T7 e2 then another report: ITS tags whole (the cut pills did not count as removed here)', pills() === 'FIN,ZED' && _pnbTagsBaseFor('other', penumbra_vars.reportTags).join(',') === 'FIN,ZED', pills());
        await typeId('zzz2');
        ck('T7 e3 and a new ID again: the loaded list minus the locked', pills() === 'CALS', pills());
        // a tag-only maker (no pattern), none of the report's tags held: one held tag is seeded, once
        who(false, ['CALS'], [], ['FIN'], ['CALS', 'FIN']);
        SERVER = { awdspon: { exists: true }, n1: { exists: false }, n2: { exists: false } };
        await typeId('n1');
        ck('T7 f tag-only maker: FIN off, CALS seeded', pills() === 'CALS', pills());
        $('#reportTagsContainer .access-capsule.report-tag .remove-tag').trigger('click');
        await typeId('n2');
        ck('T7 f2 taken off again, it stays off (seeded once)', pills() === '', pills());
        who(false, ['CALS'], [], ['FIN'], ['CALS', 'FIN']);
        await typeId('n1');
        await typeId('awdspon');
        ck('T7 f3 back on the report: FIN returns and the seeded CALS goes', pills() === 'FIN', pills());
        // a pattern covers the ID: nothing is seeded
        who(false, ['CALS'], ['osp-*'], ['FIN'], ['CALS', 'FIN']);
        SERVER = { 'osp-x': { exists: false } };
        await typeId('osp-x');
        ck('T7 g pattern covers the new ID: no tag seeded', pills() === '', pills());
        // (2026-11-28, tagfix B1) the dialog's first, uncovered ID seeds; a covered ID typed next takes the seed off
        who(false, ['CALS'], ['osp-*'], ['FIN'], ['CALS', 'FIN']);
        SERVER = { r1: { exists: false }, 'osp-y': { exists: false }, r2: { exists: false } };
        await typeId('r1');
        ck('B1 a an uncovered new ID: CALS seeded', pills() === 'CALS', pills());
        await typeId('osp-y');
        ck('B1 b a covered ID typed next: the seed comes off', pills() === '', pills());
        await typeId('r2');
        ck('B1 c uncovered again: seeded again', pills() === 'CALS', pills());
        // (2026-11-28, tagfix B2) the seed is a held tag the page's list still has
        who(false, ['GONE', 'CALS'], [], ['FIN'], ['CALS', 'FIN']);
        SERVER = { n9: { exists: false } };
        await typeId('n9');
        ck('B2 a the seed skips a held tag nothing carries any more', pills() === 'CALS', pills());
        // "Save as a new report" after a 409 gone
        who(false, ['CALS'], ['osp-*'], ['CALS', 'FIN', 'OSP'], ['CALS', 'FIN', 'OSP']);
        _pnbShowSaveConflict($('#serverSaveStatus'), { conflict: true, gone: true }, 'awdspon');
        ck('T7 h gone: the locked pills are off before "Save as a new report"', pills() === 'CALS' && $('#serverSaveStatus .pnb-save-conflict-force').length === 1, pills());
        ck('T7 h2 ...and the notice names them', /without the tags you hold no grant on \(FIN, OSP\)/.test($('#serverSaveStatus').text()), $('#serverSaveStatus').text());
        // an admin: nothing moves
        who(true, [], [], ['CALS', 'FIN'], ['CALS', 'FIN']);
        SERVER = { adm1: { exists: false } };
        await typeId('adm1');
        ck('T7 i admin: a new ID keeps every pill', pills() === 'CALS,FIN', pills());
        _pnbShowSaveConflict($('#serverSaveStatus'), { conflict: true, gone: true }, 'awdspon');
        ck('T7 i2 admin, gone: every pill stays, no tag sentence', pills() === 'CALS,FIN' && !/hold no grant/.test($('#serverSaveStatus').text()), pills());
        // copy mode after a new ID, and out of it
        who(false, ['CALS'], ['osp-*'], ['CALS', 'FIN'], ['CALS', 'FIN']);
        SERVER = { 'osp-c': { exists: false } };
        await typeId('osp-c');
        populateReportTags(penumbra_vars.reportTags);   // what leaving copy mode / opening the dialog does
        ck('T7 j a fresh seat forgets the cut', pills() === 'CALS,FIN' && (!HAS_T7 || _pnbTagsCreate === null), pills());

        // ---------------------------------------------------------------- T13
        who(true, [], [], ['X'], ['X', 'Y']);
        $('#reportTagsInput').val('made since'); _commitTypedTag();
        ck('T13 a admin: a name the page\'s list lacks becomes a pill', pills() === 'X,MADE_SINCE' && $('#reportTagsInput').val() === '', pills());
        ck('T13 a2 ...with a note, not a refusal', /not in the tag list this page read/.test($('#reportTagsHint').text()) && !/No tag called/.test($('#reportTagsHint').text()) && !/danger/.test($('#reportTagsHint').attr('style') || ''), $('#reportTagsHint').text());
        $('#reportTagsInput').val('Y'); _commitTypedTag();
        ck('T13 b a listed name: pill, hint cleared', pills() === 'X,MADE_SINCE,Y' && !/not in the tag list/.test($('#reportTagsHint').text()), $('#reportTagsHint').text());
        who(false, ['CALS'], [], [], ['OTHER']);
        $('#reportTagsInput').val('fin'); _commitTypedTag();
        ck('T13 c a holder, a name they do not hold: refused as before', pills() === '' && /You hold no grant on FIN/.test($('#reportTagsHint').text()), $('#reportTagsHint').text());
        $('#reportTagsInput').val('cals'); _commitTypedTag();
        ck('T13 d a holder, a held name the list lacks: pill and note', pills() === 'CALS' && /not in the tag list this page read/.test($('#reportTagsHint').text()), pills() + ' / ' + $('#reportTagsHint').text());
        $('#reportTagsInput').val('9bad'); _commitTypedTag();
        ck('T13 e not a tag name: refused as before', pills() === 'CALS' && /That is not a tag name/.test($('#reportTagsHint').text()), $('#reportTagsHint').text());
        who(true, [], [], [], []);
        for (var i = 0; i < 20; i++) addReportTagPill('T' + i);
        $('#reportTagsInput').val('extra'); _commitTypedTag();
        ck('T13 f the cap of 20 still holds and its hint stays', collectReportTags().length === 20 && /at most 20/.test($('#reportTagsHint').text()), collectReportTags().length + ' / ' + $('#reportTagsHint').text());

        // ---------------------------------------------------------------- T19
        if (HAS_T19) {
            var notes = {
                save: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged Awards (awdspon) [Save As]'),
                save2: _auditTagRowNote('REPORT_TAG_REMOVE', 'CALS: removed from Awards (awdspon) [Save]'),
                bulk: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged Awards (awdspon) [Bulk settings]'),
                repo: _auditTagRowNote('REPORT_TAG_REMOVE', 'CALS: removed from Awards (awdspon) [Repository]'),
                tool: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged Awards (awdspon) [Tags tool]'),
                tooldel: _auditTagRowNote('REPORT_TAG_REMOVE', 'CALS: removed from Awards (awdspon) [Tags tool, tag deleted]'),
                vrest: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged awdspon [version restore]'),
                vrest2: _auditTagRowNote('REPORT_TAG_REMOVE', 'CALS: removed from awdspon [version restore]'),
                rest: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged Awards (awdspon) [Restore]'),
                del: _auditTagRowNote('REPORT_TAG_REMOVE', 'CALS: removed from Awards (awdspon) [Report deleted]'),
                none: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged awdspon'),
                empty: _auditTagRowNote('REPORT_TAG_REMOVE', ''),
                title: _auditTagRowNote('REPORT_TAG_ADD', 'CALS: tagged Awards [draft] (awdspon) [Repository]')
            };
            var all = Object.keys(notes).map(function (k) { return notes[k]; }).join(' || ');
            ck('T19 a no note says "outside the Save dialog"', all.indexOf('outside the Save dialog') === -1, all);
            ck('T19 b [Save As] and [Save]: in the Save dialog', /^A tag added in the Save dialog/.test(notes.save) && /^A tag removed in the Save dialog/.test(notes.save2), notes.save + ' || ' + notes.save2);
            ck('T19 c [Bulk settings]', /^A tag added by a Bulk settings run/.test(notes.bulk), notes.bulk);
            ck('T19 d [Repository], also behind a title with brackets', /^A tag removed in the repository/.test(notes.repo) && /^A tag added in the repository/.test(notes.title), notes.repo + ' || ' + notes.title);
            ck('T19 e [Tags tool] and the tag deleted', /^A tag added in the Tags tool\./.test(notes.tool) && /^The tag itself was deleted in the Tags tool/.test(notes.tooldel), notes.tool + ' || ' + notes.tooldel);
            ck('T19 f [version restore] both ways, [Restore], [Report deleted]', /^A tag put back when a version/.test(notes.vrest) && /^A tag taken off when a version/.test(notes.vrest2) && /brought back from the Deleted list/.test(notes.rest) && /went with the report/.test(notes.del), notes.vrest + ' || ' + notes.rest + ' || ' + notes.del);
            ck('T19 h the entry\'s note is the one painted, and the old sentence is gone', WIRED === true, 'not wired');
            ck('T19 g no source: only what happened', /^A tag added\. To undo it/.test(notes.none) && /^A tag removed\. To undo it/.test(notes.empty), notes.none + ' || ' + notes.empty);
        } else { R.checks.push('FAIL T19 _auditTagRowNote is not in this file (the base says "outside the Save dialog" for every source)'); }

        // ---------------------------------------------------------------- T3 / T4 (restore: the question, the note, the follow-up's answer)
        var SAID = [], _rtCap = [];
        var _fuSay = function (m) { SAID.push(String(m)); };
        window.confirm = function (m) { _rtCap.push(String(m)); return false; };
        window.alert = function (m) { _rtCap.push(String(m)); };
        _rtAsk({ tags_now: ['SPONSORED', 'X'], tags_then: ['SPONSORED'], tags_then_recorded: ['OSP', 'OLD'] });
        ck('T3 a the question shows the names as recorded AND the list a yes makes, when they differ', /as recorded then\):\n\n    OSP, OLD/.test(_rtCap[0]) && /putting them back gives:\n\n    SPONSORED\n/.test(_rtCap[0]) && /left as they are now:\n\n    SPONSORED, X/.test(_rtCap[0]), _rtCap[0]);
        _rtAsk({ tags_now: ['A'], tags_then: ['A', 'B'] });
        ck('T3 b no recorded list (or the same one): the question as before', /That version had:\n\n    A, B\n\nPut the tags back/.test(_rtCap[1]) && !/as recorded/.test(_rtCap[1]), _rtCap[1]);
        _rtAsk({ tags_now: ['A'], tags_then: ['A', 'B'], tags_then_recorded: ['A', 'B'] });
        ck('T3 b2 the same list recorded: the question as before', /That version had:\n\n    A, B\n\nPut the tags back/.test(_rtCap[2]) && !/as recorded/.test(_rtCap[2]), _rtCap[2]);
        _rtTell({ tags_now: ['SPONSORED'], tags_then: [], tags_then_recorded: ['OLD'] });
        ck('T3 c the note for someone who may not change tags shows both too', /as recorded then\):\n\n    OLD/.test(_rtCap[3]) && /that is:\n\n    \(none\)/.test(_rtCap[3]) && /Only an admin/.test(_rtCap[3]), _rtCap[3]);
        var fuCase = function (fu) { SAID = []; FU_DONE(fu, _fuSay); return SAID.join(' || '); };
        ck('T4 a a plain "put back": nothing more is said', fuCase({ status: 'success', message: "The tags were put back to that version's.", tags_skipped: [], tags_refused: [] }) === '' && fuCase({ status: 'success', message: "The access list was put back to that version's. The tags were put back to that version's.", tags_skipped: [], tags_refused: [] }) === '', SAID.join(' || '));
        ck('T4 b a renamed tag: the server\'s sentence is shown', fuCase({ status: 'success', message: "The tags were put back to that version's. Renamed since: OSP is SPONSORED now.", tags_skipped: [], tags_refused: [], tags_renamed: { OSP: 'SPONSORED' } }) === "The tags were put back to that version's. Renamed since: OSP is SPONSORED now.", SAID.join(' || '));
        ck('T4 c "is a tag again" (no key names it): shown from the message alone', /PILOT, which nothing else carried any more, is a tag again\./.test(fuCase({ status: 'success', message: "The access list was put back to that version's. The tags were put back to that version's. PILOT, which nothing else carried any more, is a tag again.", tags_skipped: [], tags_refused: [] })), SAID.join(' || '));
        ck('T4 d a yes that changed nothing says so', /already match/.test(fuCase({ status: 'success', message: "The tags already match that version's.", tags_skipped: [], tags_refused: [] })), SAID.join(' || '));
        ck('T4 e skipped, refused and a failed answer as before', /stays off/.test(fuCase({ status: 'success', message: "The tags were put back to that version's. OLD was deleted in the Tags tool since and stays off.", tags_skipped: ['OLD'], tags_refused: [] })) && /NOT put back/.test(fuCase({ status: 'success', message: 'The tags were NOT put back: that change needs a tag grant you do not hold (FIN).', tags_skipped: [], tags_refused: ['FIN'] })) && /^The version is restored, but nope/.test(fuCase({ status: 'error', message: 'nope' })), SAID.join(' || '));
        ck('T1 f a create the server refuses as a case twin marks the ID box', TWINCATCH === true, 'not in the source');

        // ---------------------------------------------------------------- T16
        var dirOk = { ok: true, matches: 3, active: 10, samples: [] };
        function render(sub) { _schedSubsCondRender({ status: 'success', valid: true, directory: dirOk, you: {}, subscribers: sub }); return { cls: STATUS.cls, txt: $('<div>').html(STATUS.html).text() }; }
        var allWhy = 'held because it would remove all 2 subscribers at once - remove them in the subscriber list if that is meant';
        var r1 = render({ checked: true, reason: allWhy, total: 2, removed: [], held: ['a@ncsu.edu', 'b@ncsu.edu'], hold_reason: allWhy });
        ck('T16 a the all-at-once hold (new server): a warning, "2 current subscribers are kept for now"', r1.cls === 'is-warn' && r1.txt.indexOf('2 current subscribers are kept for now: ' + allWhy + '.') !== -1 && r1.txt.indexOf('could not be checked') === -1, r1.cls + ' :: ' + r1.txt);
        var r2 = render({ checked: false, reason: allWhy, total: 2, removed: [], held: [], hold_reason: allWhy });
        ck('T16 b the same hold as the server answers today (no names, checked false): still a warning, never "could not be checked"', r2.cls === 'is-warn' && r2.txt.indexOf('Current subscribers are kept for now: ' + allWhy + '.') !== -1 && r2.txt.indexOf('could not be checked') === -1, r2.cls + ' :: ' + r2.txt);
        var r3 = render({ checked: false, reason: 'the employee directory could not be read', total: 2, removed: [], held: [], hold_reason: '' });
        ck('T16 c a check that did not run: "could not be checked (reason)"', r3.txt.indexOf('Current subscribers could not be checked (the employee directory could not be read).') !== -1 && r3.txt.indexOf('kept for now') === -1, r3.cls + ' :: ' + r3.txt);
        var r4 = render({ checked: true, reason: '', total: 3, removed: ['c@ncsu.edu'], held: ['a@ncsu.edu'], hold_reason: 'kept because the condition still names OLD (renamed to NEW in the Tags tool) - change it to the new name' });
        ck('T16 d a partial hold beside removals: both said', r4.cls === 'is-warn' && /1 current subscriber does not match and will be removed/.test(r4.txt) && /1 more current subscriber is kept for now: kept because/.test(r4.txt), r4.cls + ' :: ' + r4.txt);
        var r5 = render({ checked: true, reason: '', total: 3, removed: [], held: [], hold_reason: '' });
        ck('T16 e nothing held, nothing removed: OK colour, no subscriber sentence', r5.cls === 'is-ok' && !/kept for now|could not be checked|removed/.test(r5.txt), r5.cls + ' :: ' + r5.txt);
        var r6 = render({ checked: true, reason: '', total: 1, removed: [], held: ['a@ncsu.edu'], hold_reason: 'x <b>y</b>' });
        ck('T16 f the reason is escaped', STATUS.html.indexOf('x &lt;b&gt;y&lt;/b&gt;') !== -1, STATUS.html);
    } catch (e) { R.checks.push('FAIL threw: ' + (e && e.stack ? e.stack : e)); }
    R.errs = window.__errs;
    document.body.setAttribute('data-result', JSON.stringify(R));
})();
'''

def make(main_js, lib_root, out_html):
    src = open(main_js, 'rb').read().decode('utf-8', errors='replace').replace('\r\n', '\n')
    # (2026-12-16, vhmod) the version list, the diffs and the restores moved to js/penumbra_versions.js
    vh = os.path.join(os.path.dirname(main_js), 'penumbra_versions.js')
    if os.path.isfile(vh): src += '\n' + open(vh, 'rb').read().decode('utf-8').replace('\r\n', '\n')
    makers = cut(src, '    async function generateAndCheckRandomId() {', '    /**\n     * Arm / disarm copy mode')
    grant = cut(src, '    function _grantPatternMatches(pattern, shortId) {', '    function _derivedCopyIds(sourceId) {')
    idbox = cut(src, '    let serverIdCheckTimeout;', '    // --- Enable save button when server overwrite is confirmed ---')
    conflict = cut(src, '    function _pnbShowSaveConflict($box, c, shortId) {', "    $(document).on('click', '.pnb-save-conflict-force'")
    note = cut(src, '    function _auditTagRowNote(action, msg) {', '    // $chg = the .audit-chg block to paint into.', required=False)
    tags = cut(src, '    function _tagVocab() {', '    function initReportTagsAutocomplete() {')
    tagclicks = cut(src, "    $(document).on('click', '#reportTagsContainer .remove-tag', function (e) {", "    $(document).on('keydown', '#reportTagsInput', function (e) {")
    sched = cut(src, '    function _schedSubsCondRender(resp) {', '    function _schedSubsCondCheck(')   # (2026-11-29) subfix 2f8789c gave it a (cb) parameter
    rtask = cut(src, '                        var _rtAsk = function (resp) {', '                        var _rtMay = function (resp) {')
    rttell = cut(src, '                        var _rtTell = function (resp) {', "                        if (restoreResponse && restoreResponse.status === 'success' && (restoreResponse.access_kept")
    fu_at = src.index("data: JSON.stringify({ followup: true,")
    fudone = cut(src[fu_at:], '}).done(function (fu) {', '}).fail(function (xhr) {')
    fudone = '    function FU_DONE(fu, _fuSay) {' + fudone[len('}).done(function (fu) {'):] + '}\n'
    twincatch = 'true' if "if (/only in letter case is taken/.test(String(errorMsg))) { try { fieldErr('#serverSaveIdInput'); focusFirstBad(); } catch (eCt) { } }" in src else 'false'
    # the grant block ends inside a doc comment of the next function: keep whole functions only
    grant = grant[:grant.rfind('    // A copy')] if '    // A copy' in grant else grant
    k = grant.rfind('\n    }\n')
    grant = grant[:k + 7]
    page = ('<!doctype html><html><head><meta charset="utf-8"><title>main proof</title></head><body>\n'
            '<div id="saveStateLightbox"><input type="text" id="serverSaveIdInput"><div id="serverSaveStatus"></div>\n'
            '<div id="serverSaveOverwriteContainer" style="display:none"><strong></strong><input type="checkbox" id="serverSaveOverwriteCheckbox"></div>\n'
            '<button type="button" id="confirmServerSaveBtn">Save to Server</button><button type="button" id="generateRandomIdBtn">Generate</button>\n'
            '<div id="reportTagsContainer"><input type="text" id="reportTagsInput"></div><div id="reportTagsHint">Tags hint</div><input type="hidden" id="serverSaveTags"></div>\n'
            '<script>window.__errs = []; window.onerror = function (m, s, l) { window.__errs.push(m + " line " + l); };</script>\n'
            '<script src="' + uri(os.path.join(lib_root, 'jquery-3.7.1.min.js')) + '"></script>\n'
            '<script>\n$(function () {\n'
            '    var penumbra_vars = { isGlobalAdmin: true, tagGrants: [], reportGrantPatterns: [], reportTags: [], tagVocabulary: [] };\n'
            '    var SERVER = {}, STATUS = { cls: "", html: "" };\n'
            '    var vhTarget = "demo", vhRemote = false; function _auditWhose(sid, remote) { return remote ? "Report " + sid + ": " : ""; }\n'   # (2026-12-16, closesweep) the questions name a report that is not the one on the page
            '    function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>"\']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;", "\'": "&#39;" }[c]; }); }\n'
            '    var RND = [];\n    function generateRandomShortId() { return RND.length ? RND.shift() : "rnd" + Math.random().toString(36).slice(2, 8); }\n'
            '    async function checkServerId(id) { return Object.prototype.hasOwnProperty.call(SERVER, id) ? JSON.parse(JSON.stringify(SERVER[id])) : { exists: false }; }\n'
            '    var _serverSaveCopyMode = false, _serverSaveCopySourceId = "";\n'
            '    function _serverSaveSetCopyMode(on) { _serverSaveCopyMode = !!on; }\n'
            '    var _schedSubsCondRemoved = {};\n'
            '    function _schedSubsCondStatus(cls, html) { STATUS = { cls: cls, html: html }; }\n'
            '    function updateSubscriptionCardUI() { }\n'
            '    var WIRED = ' + ('true' if ('escapeHtml(_auditTagRowNote(row.ACTION, _meMsg))' in src and 'outside the Save dialog.' not in src.split('function _auditTagRowNote')[-1].split('function _auditLoadDiff')[-1][:6000]) else 'false') + ';\n'
            + '    var TWINCATCH = ' + twincatch + ';\n' + rtask + '\n' + rttell + '\n' + fudone + '\n' + makers + '\n' + idbox + '\n' + conflict + '\n' + note + '\n' + tags + '\n' + tagclicks + '\n' + sched + '\n' + TESTS + '\n});\n</script></body></html>\n')
    open(out_html, 'w', encoding='utf-8').write(page)

if __name__ == '__main__':
    for name in ('lane', 'base'):
        make(os.path.join(TF, 'lane_client' if name == 'lane' else 'base', 'js', 'main.js'), os.path.join(TF, 'full_client', 'js'), os.path.join(HERE, 'main_%s.html' % name))
    print('built')

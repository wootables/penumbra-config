# =============================================================================
# Run the REPORT tags tests (2026-10-08): the pure half (penumbra_report_tags.php),
# the grant side of db_connection.php (penumbraNormalizeGrants /
# penumbraReportTagMap / penumbraReportGrantMatches / ...AllowsScheduler /
# penumbraIsConsoleAudience, and the audit change summary), the Grants tool's
# validator + picker (grants_admin.php), the Tags tool page (tags_admin.php,
# step 2), and step 3: Save As (index.php + js/main.js), the save endpoint
# (save_server_state.php) and the delete / restore snapshots.
#   powershell -File run.ps1                 # normal run, against the LIVE app
#   powershell -File run.ps1 -App <dir>      # against a staged copy (flat, or
#                                            # app-shaped with js\ beside; a file it
#                                            # lacks comes from live)
#   powershell -File run.ps1 -Mutant         # targeted mutants; each MUST go RED
#                                            # with the exact fail count named below
#
# WHAT IS UNDER TEST. The pasted-id parser, the tag-list cleaner, the NARROW rule
# for who may change a report's tags (admin: any; a non-admin: only tags they hold
# a grant on), the SQL text of every read and write (numeric report id, idempotent
# MERGE, rename = merge, the caps, the shared vocabulary = the UNION of both tag
# tables); the resolver parsing ['tag' => NAME (, 'scheduler')], both matchers
# answering tag grants through the injected tag map and FAILING CLOSED with no
# database; the console audience; the validator writing upper-cased names and
# refusing malformed ones; text pins on the picker; the Tags tool page's report
# side; the change summary naming "tags"; pins on Save As, the save endpoint's
# narrow rule and create gate, and the delete / restore snapshots. Offline, php -n.
#
# EXPECTED TAIL: "PASS: N   FAIL: 0" then "RESULT: GREEN" (N = 442 as of 2026-10-09: section 23 + the named audit rows; sixty-eight mutants;
# 2026-10-15: section 24, the WCAG moderate fixes, +8 asserts and +8 mutants).
#
# UNC .ps1 files are GPO-blocked here ("not digitally signed") - run the body as
# a scriptblock rather than with -File. Never add a bare `exit` for the same
# reason: it would kill the caller.
# =============================================================================
param(
    [string]$App = '\' + '\oitras\c$\inetpub\wwwroot\sponsor_migration\penumbra',
    [switch]$Mutant
)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false   # (2026-12-29, conscp) read what PHP and Edge print as UTF-8: a new console has code page 437, and there each sign outside ASCII came garbled
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; if (-not $here) { $here = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\reporttags' }   # empty when run as a scriptblock: never fall back to the caller's cwd
$live = '\' + '\oitras\c$\inetpub\wwwroot\sponsor_migration\penumbra'
$php  = '\' + '\oitras\d$\Utilities\PHP_penumbra\php.exe'
$test = Join-Path $here 'test_reporttags.php'
# A staged file by its app-relative name: flat (main.js beside) or app-shaped (js\main.js); live otherwise.
function Pick($name) {
    $p = Join-Path $App $name; if (Test-Path $p) { return $p }
    $flat = Join-Path $App (Split-Path -Leaf $name); if (Test-Path $flat) { return $flat }
    return (Join-Path $live $name)
}
$files = [ordered]@{
    lib = Pick 'penumbra_report_tags.php'
    dbc = Pick 'db_connection.php'
    ga  = Pick 'grants_admin.php'
    pt  = Pick 'tags_admin.php'
    ss  = Pick 'save_server_state.php'
    del = Pick 'delete_server_report.php'
    res = Pick 'restore_server_report.php'
    idx = Pick 'index.php'
    mjs = Pick 'js\main.js'
    gsr = Pick 'get_server_reports.php'
    rep = Pick 'js\penumbra_repository.js'
    aa  = Pick 'analytics_all.php'
    pin = Pick 'js\pinned_reports.js'
    chr = Pick 'penumbra_admin_chrome.php'
    mdb = Pick 'manage_dashboard.php'
    dsh = Pick 'dashboard.php'
    djs = Pick 'js\penumbra_dashboard.js'
    mrt = Pick 'manage_report_tags.php'
    mcs = Pick 'css\main.css'
    rcs = Pick 'css\penumbra_repository.css'
    lnd = Pick 'js\landing.js'
    csi = Pick 'check_short_id.php'           # (tagfix T1) argv 22
    gad = Pick 'get_audit_data.php'           # (tagfix T17) argv 23
    rnm = Pick 'rename_report_short_id.php'   # (tagfix T1) argv 24
}
$ppl = Pick 'penumbra_people_tags.php'   # the pure half requires it from ITS OWN folder
if (-not $Mutant) {
    & $php -n $test @($files.Values)
    return
}
# --- targeted mutants -------------------------------------------------------
# Each reverts ONE rule. The expected fail count is exact: a mutant that stays
# GREEN, or that goes red in more places than named, means the suite no longer
# pins what it claims to pin. 'File' names which source it edits.
$tmp = Join-Path $env:TEMP ('pnb_reporttags_mut_' + $PID)
New-Item -ItemType Directory -Force $tmp | Out-Null
Copy-Item $ppl (Join-Path $tmp 'penumbra_people_tags.php') -Force   # beside a mutated pure half, its require_once resolves
$mutants = @(
    @{ File = 'dbc'; Name = 'the resolver no longer upper-cases a tag name (a lower-case grant is silently skipped)';
       From = "`$tag = strtoupper(trim((string)`$grant['tag']));";   To = "`$tag = trim((string)`$grant['tag']);";   Expect = 5 },
    @{ File = 'dbc'; Name = 'the matcher ignores tag grants';
       From = "if (isset(`$tg['tag']) && in_array(`$tg['tag'], `$have, true)) return true;";   To = 'if (false) return true;';   Expect = 3 },
    @{ File = 'dbc'; Name = 'a plain tag grant leaks the scheduler verb';
       From = "if (!empty(`$tg['scheduler']) && isset(`$tg['tag']) && in_array(`$tg['tag'], `$have, true)) return true;";
       To   = "if (isset(`$tg['tag']) && in_array(`$tg['tag'], `$have, true)) return true;";   Expect = 2 },
    @{ File = 'dbc'; Name = '(tagfix T1) the report lookup folds the short id again (a tag on "budget" counts for "BUDGET")';
       From = "`$sid = trim((string)`$shortId);`n        if (`$sid === '') return array();`n        `$map = penumbraReportTagMap();";
       To   = "`$sid = strtolower(trim((string)`$shortId));`n        if (`$sid === '') return array();`n        `$map = penumbraReportTagMap();";   Expect = 3 },
    @{ File = 'dbc'; Name = '(tagfix T1) the dashboard lookup folds the short id again';
       From = "`$sid = trim((string)`$shortId);`n        if (`$sid === '') return array();`n        `$map = penumbraDashboardTagMap();";
       To   = "`$sid = strtolower(trim((string)`$shortId));`n        if (`$sid === '') return array();`n        `$map = penumbraDashboardTagMap();";   Expect = 1 },
    @{ File = 'dbc'; Name = 'the console audience forgets tag holders';
       From = "|| !empty(`$grants['reports']) || !empty(`$grants['tags'])))";   To = "|| !empty(`$grants['reports'])))";   Expect = 1 },
    @{ File = 'dbc'; Name = 'the change summary files a tag change under "other settings"';
       From = "elseif (`$k === 'tags') `$cats['tags'] = 1;";   To = "elseif (`$k === 'tags') `$stateN++;";   Expect = 3 },
    @{ File = 'ga';  Name = 'the validator accepts any tag name';
       From = "if (!preg_match('/^[A-Z][A-Z0-9_]{0,59}$/', `$tag)) { `$err = `"invalid tag name";   To = "if (false) { `$err = `"invalid tag name";   Expect = 4 },
    @{ File = 'lib'; Name = 'the narrow rule lets a non-admin change any tag';
       From = 'if (!$changed || $isAdmin) return array();';   To = 'return array();';   Expect = 5 },
    @{ File = 'pt';  Name = 'the Tags tool audits an add without the report id (the report''s own log would not show it)';
       From = "@logPenumbraAudit(`$rep['id'], 'REPORT_TAG_ADD'";   To = "@logPenumbraAudit(null, 'REPORT_TAG_ADD'";   Expect = 1 },
    @{ File = 'pt';  Name = 'the Tags tool renames people but leaves the reports behind (the two kinds drift apart)';
       From = '$rs = penumbraReportTagsSqlRename();';   To = '$rs = array("SELECT 1 FROM DUAL", "SELECT 1 FROM DUAL");';   Expect = 3 },
    @{ File = 'ss';  Name = 'the save endpoint stops refusing tags the saver does not hold';
       From = '$tags_refused = penumbraReportTagsRefused($isAdmin, $userGrants, $tags_before, $tags);';   To = '$tags_refused = array();';   Expect = 1 },
    @{ File = 'ss';  Name = 'the create gate ignores a tag-only holder''s tags';
       From = '&& !$tagCreateOk) {';   To = ') {';   Expect = 1 },
    @{ File = 'aa';  Name = 'Platform Metrics drops the tag from the aliased report filter (half the queries ignore it)';
       From = '$reportFilterA .= " AND r.ID IN (SELECT REPORT_ID FROM PENUMBRA_REPORT_TAGS WHERE TAG = :rtag)";';   To = '$reportFilterA .= "";';   Expect = 1 },
    @{ File = 'gsr'; Name = 'the repository list drops TAGS from its whitelist (the column would show nothing)';
       From = "? array_values(array_filter(explode('|', (string)`$row['TAGS']), 'strlen')) : array(),";   To = '? array() : array(),';   Expect = 1 },
    @{ File = 'ga';  Name = 'the Grants tool''s reach ignores tag grants (a tag holder would read as reaching nothing)';
       From = "rep.tags.indexOf(String(gr.tag).toUpperCase()) !== -1) { via.push('tag ' + gr.tag);";   To = "rep.tags.indexOf(String(gr.tag).toUpperCase()) !== -2) { via.push('tag ' + gr.tag);";   Expect = 1 },
    @{ File = 'lib'; Name = 'look-alikes pair up three-letter names (every short tag would read as a duplicate)';
       From = 'max(strlen($a), strlen($b)) >= 5';   To = 'max(strlen($a), strlen($b)) >= 1';   Expect = 2 },
    @{ File = 'lib'; Name = 'the grant holders lose the scheduler add-on';
       From = "'scheduler' => !empty(`$g['scheduler'])";   To = "'scheduler' => false";   Expect = 1 },
    @{ File = 'lib'; Name = 'a re-point counts the grants but changes none of them';
       From = '{ $grantsByUser[$uid][$k][''tag''] = $new; $changed++; }';   To = '{ $changed++; }';   Expect = 3 }   # 3 since the sweep's unit test on the repoint (2026-10-09),
    @{ File = 'pt';  Name = 'the untagged list forgets to leave the system pages out';
       From = 'pnbTagsRead(penumbraReportTagsSqlUntagged($sysPh, 300), $sysBinds)';   To = 'pnbTagsRead(penumbraReportTagsSqlUntagged(array(), 300), array())';   Expect = 1 },
    @{ File = 'pt';  Name = 'a rename never re-points the grants that name the tag (its holders silently stranded)';
       From = "if (!empty(`$_POST['repoint'])) {";   To = 'if (false) {';   Expect = 2 },
    # (2026-11-28, tagfix T12 / T15 / T18) the Tags tool's write paths
    @{ File = 'pt'; Name = 'tagfix T12: the report adds write their audit rows before the commit again (each audit insert commits the adds before it)';
       From = "            oci_commit(`$oci);`n            `$pnbCommitted = array('what' => implode(', ', `$tagsToApply) . ' on reports'";
       To   = "            foreach (`$auditQ as `$auditRow) { `$auditRow(); }`n            oci_commit(`$oci);`n            `$pnbCommitted = array('what' => implode(', ', `$tagsToApply) . ' on reports'";   Expect = 1 },
    @{ File = 'pt'; Name = 'tagfix T15: an error after the commit is reported as rolled back again';
       From = 'if (is_array($pnbCommitted)) {';   To = 'if (false) {';   Expect = 1 },
    @{ File = 'pt'; Name = 'tagfix T15: the clashing names are read after the commit again (a failed read costs the audit rows)';
       From = "            `$clL = `$pPlan['conflicts'] ? pnbTagsLabels(`$pPlan['conflicts']) : array();";   To = '            $clL = array();';   Expect = 1 },
    @{ File = 'pt'; Name = 'tagfix T15: the notice scopes are re-pointed by the scan again, after the look-alike list';
       From = '            pnbTagsNoticeRetag($tag, $new, count($rRows), $rmoved);';   To = '';   Expect = 1 },
    @{ File = 'pt'; Name = 'tagfix T18: a rename onto a name under a maintenance window says nothing again';
       From = 'if ($under && (int)$moved > 0) {';   To = 'if (false) {';   Expect = 1 },
    @{ File = 'pt';  Name = 'the three-way sort loses its third state (a column can never be un-sorted)';
       From = 'else crit.splice(at, 1); }';   To = 'else crit[at] = { th: th, dir: ''asc'' }; }';   Expect = 1 },
    @{ File = 'lib'; Name = 'the dashboard summary says reports (the flash would lie about what was tagged)';
       From = "(`$n === 1 ? 'dashboard' : 'dashboards')";   To = "(`$n === 1 ? 'report' : 'reports')";   Expect = 1 },
    @{ File = 'dbc'; Name = 'the dashboard tag matcher ignores held tags (a tag grant reaches no dashboard)';
       From = "if (isset(`$tg['tag']) && in_array(`$tg['tag'], `$have, true)) { return true; }   // a held tag the dashboard carries";   To = "if (false) { return true; }   // a held tag the dashboard carries";   Expect = 2 },
    @{ File = 'mdb'; Name = 'the dashboard save stops refusing tags the saver does not hold';
       From = '$tagsRefused = penumbraReportTagsRefused($isAdmin, $userGrants, $tagsBefore, $tags);';   To = '$tagsRefused = array();';   Expect = 1 },
    @{ File = 'djs'; Name = 'the dashboard home loses tag:NAME (a tag pill would filter by text, not by tag)';
       From = 'm = /^tag:\s*([a-z0-9_]+)$/i.exec(q)';   To = 'm = null';   Expect = 1 },
    @{ File = 'pt'; Name = 'the heading button loses the specificity that beats the themes'' button rule (dark headings turn into pills again)';
       From = 'table.tags th[data-sortable] .dt-sort-btn, table.members th[data-sortable] .dt-sort-btn, table.hist th[data-sortable] .dt-sort-btn { background: none; border: 0; box-shadow: none;';   To = '.dt-sort-btn { background: none; border: 0; box-shadow: none;';   Expect = 1 },
    @{ File = 'pt'; Name = 'the untagged tab''s tag-the-ticked row centres again (the button floats above the inputs)';
       From = '.untagged-form { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: flex-end;';   To = '.untagged-form { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center;';   Expect = 1 },
    @{ File = 'pt'; Name = 'the headings lose their grip (resizing is back to an invisible edge)';
       From = 'th.appendChild(grip);';   To = 'void grip;';   Expect = 1 },
    @{ File = 'pt'; Name = 'an account edit drops the tags it should add (the field only ever removes)';
       From = '$toAdd = array_values(array_diff($want, $have)); $toDrop = array_values(array_diff($have, $want));';   To = '$toAdd = array(); $toDrop = array_values(array_diff($have, $want));';   Expect = 1 },
    @{ File = 'lib'; Name = 'the untagged-dashboards list forgets the NOT EXISTS (every dashboard would be listed as untagged)';
       From = '" FROM PENUMBRA_DASHBOARDS D WHERE NOT EXISTS (SELECT 1 FROM PENUMBRA_DASHBOARD_TAGS T WHERE T.DASHBOARD_ID = D.ID)"';   To = '" FROM PENUMBRA_DASHBOARDS D"';   Expect = 1 },
    @{ File = 'pt'; Name = 'the Untagged tab''s badge counts reports only (an untagged dashboard would hide behind a zero)';
       From = 'pnbTagsBadge($untaggedCount + $untaggedDashCount)';   To = 'pnbTagsBadge($untaggedCount)';   Expect = 1 },
    @{ File = 'pt'; Name = 'tagging from the untagged dashboards list lands on the tag page instead of the list';
       From = '''tags_admin.php?view=untagged#dashboards'' : $back . ''#dashboards''';   To = '$back . ''#dashboards'' : $back . ''#dashboards''';   Expect = 1 },
    @{ File = 'pt'; Name = 'the toolbar paints over the tab strip again (its bottom border vanishes on the Tags tab)';
       From = 'margin: 0 -22px 14px; padding: 0 22px 8px; }';   To = 'margin: -22px -22px 14px; padding: 22px 22px 8px; }';   Expect = 1 },
    @{ File = 'pt'; Name = 'Escape no longer closes the New tag lightbox';
       From = "if (e.key === 'Escape' && newBox && !newBox.hidden) { e.preventDefault(); e.stopPropagation(); closeNew(); }";   To = "if (false) { closeNew(); }";   Expect = 1 },
    @{ File = 'pt'; Name = 'a write from the lightbox lands on the new tag''s page instead of the list it came from';
       From = "if (`$backView === 'catalog') `$back = 'tags_admin.php';";   To = "if (false) `$back = 'tags_admin.php';";   Expect = 1 },
    @{ File = 'pt'; Name = 'a banner with an open tip stays under the sticky row below it';
       From = '.tags-banner:hover, .tags-banner:focus-within { z-index: 6; }';   To = '.tags-banner:hover, .tags-banner:focus-within { z-index: 3; }';   Expect = 1 },
    @{ File = 'pt'; Name = 'an activity shortcut fills the box but never filters the list';
       From = "filt.dispatchEvent(new Event('input', { bubbles: true }));   // the list filters itself";   To = "/* no filter */";   Expect = 1 },
    @{ File = 'pt'; Name = 'the strip stops sticking (the tabs, the search and New tag scroll away)';
       From = '.tabs[role="navigation"] { position: sticky; top: var(--pnb-adm-offset, 0px); z-index: 8;';   To = '.tabs[role="navigation"] { position: static; top: var(--pnb-adm-offset, 0px); z-index: 8;';   Expect = 1 },
    @{ File = 'pt'; Name = 'the search box forgets its text between tabs';
       From = 'sessionStorage.setItem(FIND_KEY, find.value)';   To = 'void 0';   Expect = 1 },
    @{ File = 'pt'; Name = 'the search box filters the catalog only (the other tabs ignore it)';
       From = "var findTables = ['accountTable', 'untaggedTable', 'untaggedDashTable', 'activityTable'];";   To = "var findTables = [];";   Expect = 1 },
    @{ File = 'pt'; Name = 'the banners forget the strip''s height (they would stick under it, hidden)';
       From = 'top: calc(var(--pnb-adm-offset, 0px) + var(--pnb-tabs-h, 0px) + var(--pnb-banner-top, 0px))';   To = 'top: calc(var(--pnb-adm-offset, 0px) + var(--pnb-banner-top, 0px))';   Expect = 1 },
    @{ File = 'pt'; Name = 'the counts endpoint ignores the catalog''s kind prefixes (people: would count every tag)';
       From = "if (preg_match('/^(people|reports|dashboards|both|values):\s*(.*)$/', `$tq, `$m)) { `$tk = `$m[1]; `$tq = `$m[2]; }";   To = "if (false) { `$tk = `$m[1]; `$tq = `$m[2]; }";   Expect = 1 },
    @{ File = 'pt'; Name = 'an emptied search box never puts the badge totals back';
       From = "if (!q) { each(['tags', 'accounts', 'untagged', 'activity'], function (k) { setBadge(k, null); });";   To = "if (!q) { each([], function (k) { setBadge(k, null); });";   Expect = 1 },
    @{ File = 'pt'; Name = 'the pill box takes any word (the closed vocabulary leaks)';
       From = "if (TAG_VOCAB.indexOf(t) === -1) { say('No tag called ' + t + ' exists yet. Start it with + New tag.'); return false; }";   To = "if (false) { return false; }";   Expect = 1 },
    @{ File = 'pt'; Name = 'radd applies only the first of several tags';
       From = '$tagsToApply = $tagsPosted ? $tagsPosted : array($tag);   // every posted tag, reports (2026-10-10)';   To = '$tagsToApply = array($tag);   // every posted tag, reports (2026-10-10)';   Expect = 1 },
    @{ File = 'mrt'; Name = 'the tags endpoint skips the narrow rule (a non-admin could change any tag from the pane)';
       From = '$refused = penumbraReportTagsRefused($isAdmin, $userGrants, $have, $want);';   To = '$refused = array();';   Expect = 1 },
    @{ File = 'mrt'; Name = 'the tags endpoint lets anyone edit (the editor gate is gone)';
       From = "if (!`$isAdmin && !penumbraIsReportOwner(`$rep['OWNER_ID'], `$currentUserKey) && !penumbraReportGrantMatches(`$userGrants, `$rep['SHORT_ID'])) {";   To = "if (false) {";   Expect = 1 },
    @{ File = 'rep'; Name = 'the pane editor re-seats on a 400 again (a mistyped name would cost every other pill edit; tagfix T13)';
       From = "if (j && Array.isArray(j.tags) && xhr.status !== 400 && _srDetailReport === report) {";   To = "if (j && Array.isArray(j.tags) && _srDetailReport === report) {";   Expect = 1 },
    @{ File = 'rep'; Name = 'the pencil shows for everyone (a viewer would get an editor the server then refuses)';
       From = 'var _tagsPencil = _repoCanEditTags(report)';   To = 'var _tagsPencil = true';   Expect = 1 },
    @{ File = 'pt'; Name = 'a kind pill stops toggling (once on, People could never be switched off)';
       From = 'kinds[kk] = !kinds[kk];';   To = 'kinds[kk] = true;';   Expect = 1 },
    @{ File = 'pt'; Name = 'both: stops meaning People and Reports';
       From = "if (m) { q = m[2]; if (m[1] === 'both') { k.people = true; k.reports = true; } else { k[m[1]] = true; } }";   To = "if (m) { q = m[2]; if (false) { k.people = true; k.reports = true; } else { k[m[1]] = true; } }";   Expect = 1 },
    @{ File = 'pt'; Name = 'the shortcut handler ignores the Untagged owner links (only the activity lists would answer a click)';
       From = "e.target.closest('table a.flt')";   To = "e.target.closest('table.hist a.flt')";   Expect = 1 },
    @{ File = 'pt'; Name = 'the kind strip loses its segmented border (three loose buttons again)';
       From = '#kindSeg { display: inline-flex; gap: 0; flex-wrap: nowrap; border: 1px solid var(--border-color); border-radius: 999px;';   To = '#kindSeg { display: inline-flex; gap: 0; flex-wrap: nowrap; border: 0; border-radius: 999px;';   Expect = 1 },
    @{ File = 'pt'; Name = 'an Edit link no longer opens the account lightbox on load (the edit form would sit hidden)';
       From = "if (ACCT_EDIT || window.location.hash === '#register') openAcct();";   To = "if (false) openAcct();";   Expect = 1 },
    @{ File = 'pt'; Name = 'Escape no longer closes the account lightbox';
       From = "if (e.key === 'Escape' && acctBox && !acctBox.hidden)";   To = "if (false)";   Expect = 1 },
    @{ File = 'rep'; Name = 'the editor seats the held tags before its input exists (they vanish, and a Save drops them)';
       From = "`$ed.append(`$in);   // the input FIRST: addPill() seats each pill before it, so a detached input swallowed the held tags and a Save then dropped them (2026-10-09)`n        have.forEach(addPill);";   To = "have.forEach(addPill);`n        `$ed.append(`$in);";   Expect = 1 },
    # (2026-12-20, suitefix) the reviewers' pill editor (e42def4) seats its pills the same way
    @{ File = 'rep'; Name = 'the reviewers editor seats its pills before its input exists';
       From = "`$ed.append(`$in);`n        have.forEach(addPill);`n";   To = "have.forEach(addPill);`n        `$ed.append(`$in);`n";   Expect = 1 },
    @{ File = 'rep'; Name = 'the open editor stays inside the ~90px value column (Save and Cancel crushed to a letter a line)';
       From = "`$cell.attr('colspan', 2).siblings('td.repo-kv-link').hide();";   To = "void 0;";   Expect = 1 },
    @{ File = 'mcs'; Name = 'the list pill can break mid-word again';
       From = 'letter-spacing: .02em; line-height: 1.35; white-space: nowrap; cursor: pointer;';   To = 'letter-spacing: .02em; line-height: 1.35; cursor: pointer;';   Expect = 1 },
    @{ File = 'rcs'; Name = 'the pane pill grows back to the list size';
       From = '#serverReportDetailsPane .repo-tag-pill { font-size: 9.5px;';   To = '#serverReportDetailsPane .repo-tag-pill { font-size: 10px;';   Expect = 1 },
    @{ File = 'lib'; Name = 'the merge forgets a tag someone else added meanwhile (the stale list wins again)';
       From = '    foreach ($current as $t) { if (!in_array($t, $drops, true)) $out[] = $t; }';   To = '    foreach ($current as $t) { if (!in_array($t, $drops, true) && in_array($t, $posted, true)) $out[] = $t; }';   Expect = 1 },
    @{ File = 'lib'; Name = 'the cap signal never fires (the 21st tag is dropped in silence again)';
       From = '    return count(penumbraReportTagsClean($list, PHP_INT_MAX)) > (int)$cap;';   To = '    return false;';   Expect = 1 },
    @{ File = 'lib'; Name = 'a rename leaves a holder of both names with two grants on the new one';
       From = "            if (isset(`$seen[`$t])) { if (!empty(`$g['scheduler'])) { `$keep[`$seen[`$t]]['scheduler'] = true; } continue; }";   To = '            if (false) { continue; }';   Expect = 1 },
    @{ File = 'mdb'; Name = 'a tag-grant editor is hidden the dashboard they may save';
       From = '    return $grants !== null && dashCanEdit($row, $userKey, $isAdmin, $grants);';   To = '    return false;';   Expect = 1 },
    @{ File = 'del'; Name = 'the delete handback forgets the tags (an Undelete brings the report back untagged)';
       From = "            'tags'       => `$before_tags,";   To = "            'tags'       => array(),";   Expect = 1 },
    @{ File = 'mjs'; Name = 'Enter in the Tags box saves the report instead of adding the tag';
       From = "        if (e.target.id === 'reportTagsInput') {";   To = '        if (false) {';   Expect = 1 },
    @{ File = 'res'; Name = 'a restore takes the tags from the payload again, never from the snapshot';
       From = "                if (is_array(`$rtSnap) && isset(`$rtSnap['tags']) && is_array(`$rtSnap['tags'])) {";   To = '                if (false) {';   Expect = 1 },
    @{ File = 'gsr'; Name = 'the repository hides the reports a held tag reaches';
       From = '            $sql .= " OR EXISTS (SELECT 1 FROM PENUMBRA_REPORT_TAGS gt WHERE gt.REPORT_ID = r.ID AND gt.TAG IN (" . implode('', '', $ph) . "))";';   To = '            $sql .= "";';   Expect = 1 },
    @{ File = 'ss'; Name = 'a Save As audit row stops naming the report (the Tags tool shows "tagged on save" and nothing else)';
       # re-anchored 2026-11-17: since bulkset (2026-10-13) the bracket is [$via] ('Save As' by default, 'Bulk settings' for a bulk run)
       From = '"$t: tagged $label [$via]"';   To = '"$t: tagged on save [$via]"';   Expect = 1 },
    @{ File = 'ga';  Name = 'the validator gives an administrator grants (10-09: refused - they reach everything already)';
       From = 'if (in_array(strtolower($uid), pnb_admin_ids(), true)) {';   To = 'if (false) {';   Expect = 3 },
    # section 24, WCAG moderate fixes (2026-10-15): one mutant per fix, each exactly one red
    @{ File = 'pt'; Name = 'a pill box error is no longer an alert (written, never announced)';
       From = "hint.setAttribute('role', 'alert');";   To = '';   Expect = 1 },
    @{ File = 'pt'; Name = 'the New tag preview is not live (the will-be-saved-as line and its warning stay silent)';
       From = '<div class="preview" id="newTagPreview" aria-live="polite">';   To = '<div class="preview" id="newTagPreview">';   Expect = 1 },
    @{ File = 'pt'; Name = 'a failed New tag submit leaves focus on the button';
       From = 'if (empty) empty.focus(); }';   To = '}';   Expect = 1 },
    @{ File = 'pt'; Name = 'a tag-page list filter reports no count';
       From = "fnote.setAttribute('role', 'status');";   To = '';   Expect = 1 },
    @{ File = 'rep'; Name = 'a locked tag is opacity only again (no "(locked)" for a screen reader)';
       From = '<span class="sr-only"> (locked)</span>';   To = '';   Expect = 1 },
    @{ File = 'rep'; Name = 'the chooser grows a second reset button (Reset column widths) beside Reset to defaults again';
       From = '<button type="button" id="repoColsReset" class="rc-reset">Reset to defaults</button>';   To = '<button type="button" id="repoColWidthsReset" class="rc-reset">Reset column widths</button><button type="button" id="repoColsReset" class="rc-reset">Reset to defaults</button>';   Expect = 1 },
    @{ File = 'rcs'; Name = 'the pencils rest at .55 opacity again';
       From = "    border-radius: 4px;`n}`n#serverReportDetailsPane .repo-owner-edit:hover";   To = "    border-radius: 4px;`n    opacity: 0.55;`n}`n#serverReportDetailsPane .repo-owner-edit:hover";   Expect = 1 },
    @{ File = 'chr'; Name = 'the chrome bar is one live region round the popover again';
       From = '<div id="pnbStatusBar" role="region" aria-label="Status bar">';   To = '<div id="pnbStatusBar" role="status" aria-label="Status bar">';   Expect = 1 },
    # section 25, tagfix T1 / T3 / T4 / T9 / T17 (2026-11-28)
    @{ File = 'ss'; Name = '(tagfix T1) a new report takes an ID that differs from an existing one only in letter case again';
       From = "if (`$pnbCaseTwin !== '') {";   To = "if (false) {";   Expect = 1 },
    @{ File = 'ss'; Name = '(tagfix T1) the existence read reports a case twin as the ID itself (a save under BUDGET overwrites budget)';
       From = "if (`$have === `$sid) { `$exact = true; } elseif (`$twin === '') { `$twin = `$have; }";   To = "`$exact = true;";   Expect = 1 },
    @{ File = 'mdb'; Name = '(tagfix T1) a new dashboard takes a case twin again';
       From = "if (`$dashCaseTwin !== '') {";   To = "if (false) {";   Expect = 1 },
    @{ File = 'mdb'; Name = '(tagfix T9) a viewer''s hop reads the dashboard''s tags again';
       From = "`$dgTags = `$dgCanEdit ? dashTagsOf(`$oracleConn, (int)`$row['ID']) : array();";   To = "`$dgTags = dashTagsOf(`$oracleConn, (int)`$row['ID']);";   Expect = 1 },
    @{ File = 'csi'; Name = '(tagfix T1) check_short_id answers a case twin''s rows as the typed ID''s (exists: true, the twin''s tags)';
       From = "if (`$sid === `$shortId) { `$exact[] = `$r; } elseif (`$twin === '' && `$sid !== '') { `$twin = `$sid; }";   To = "`$exact[] = `$r;";   Expect = 2 },
    @{ File = 'rnm'; Name = '(tagfix T1) a rename refuses the report''s own ID in other letter case';
       From = "WHERE UPPER(TRIM(SHORT_ID)) = UPPER(:sid) AND ID <> :rid";   To = "WHERE UPPER(TRIM(SHORT_ID)) = UPPER(:sid)";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T3) a renamed tag is no longer followed to its new name (a yes takes it off again)';
       From = "if (`$e['action'] === 'PEOPLE_TAG_RENAME' && `$e['new'] !== '' && `$e['new'] !== `$cur) { `$cur = `$e['new']; `$pos = (int)`$e['id']; }";   To = "";   Expect = 2 },
    @{ File = 'res'; Name = '(tagfix T4) a name that left with its last carrier stays off again';
       From = "if (!isset(`$known[`$cur]) && !in_array(`$cur, `$back, true)) { `$back[] = `$cur; }";   To = "if (!isset(`$known[`$cur])) { `$gone[] = `$t; continue; }";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T3 / T4) a name the Tags tool deleted since comes back';
       From = "if (`$e['action'] === 'PEOPLE_TAG_DELETE') { `$dead = true; break; }";   To = "";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T3 / T4) with the history unread, the report''s other tags are taken off again';
       From = "if (`$unsure) {`n        `$target = array_values(`$now);";   To = "if (false) {`n        `$target = array_values(`$now);";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T4) the undelete is silent about its tags again';
       From = "if (isset(`$rtNote) && `$rtNote !== '') { `$message .= ' Its tags: ' . `$rtNote; }";   To = "";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T1) an undelete beside a case twin re-creates the pair (the conflict check is exact again)';
       From = "WHERE UPPER(TRIM(SHORT_ID)) = UPPER(:short_id)`"`n                  . `" ORDER BY CASE WHEN TRIM(SHORT_ID) = :short_id THEN 0 ELSE 1 END FETCH FIRST 1 ROWS ONLY`";";
       To   = "WHERE TRIM(SHORT_ID) = :short_id`";";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix T4) a _restored_ copy looks its DELETE snapshot up under its new ID again (its tags come from the payload)';
       From = "pnbRestoreDeleteSnapshot(`$oracleConn, isset(`$original_short_id) ? `$original_short_id : `$short_id,";   To = "pnbRestoreDeleteSnapshot(`$oracleConn, `$short_id,";   Expect = 1 },
    @{ File = 'gad'; Name = '(tagfix T17) a deleted report''s audit row asks the live tag map again';
       From = "if (`$shortId && `$pnbRowLive && penumbraReportGrantMatches(`$userGrants, `$shortId)) return true;";   To = "if (`$shortId && penumbraReportGrantMatches(`$userGrants, `$shortId)) return true;";   Expect = 1 },
    @{ File = 'gad'; Name = '(tagfix T17) an orphaned row opens for any tag grant';
       From = "if (is_array(`$tg) && isset(`$tg['tag']) && isset(`$have[strtoupper(trim((string)`$tg['tag']))])) return true;";   To = "if (is_array(`$tg) && isset(`$tg['tag'])) return true;";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix A1) the undelete gate asks the live tag map again';
       From = "if (!`$priorOwner && !`$pnbPatternOk) {";   To = "if (!`$priorOwner && !penumbraReportGrantMatches(`$userGrants, `$short_id)) {";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix A4) an undelete advises trying again (a second copy)';
       From = ": '. Put them on by hand in the repository: restoring the report again would make a second copy.');";   To = ": '. Try again in a moment, or set the tags by hand.');";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix A4) a version restore is silent about names it could not check';
       From = "} elseif (is_array(`$tbPlan) && `$tbPlan['unsure']) {";   To = "} elseif (false) {";   Expect = 1 },
    @{ File = 'res'; Name = '(tagfix A5) an undelete drops the tags its maker holds no grant on unsaid';
       From = "`$rtSkipped = array_values(array_unique(array_merge(`$rtSkipped, `$rtRefused)));";   To = "";   Expect = 1 },
    @{ File = 'ss'; Name = '(tagfix A2) a stale tab after a case-only rename is told to pick another ID again';
       From = "'case_twin' => `$pnbCaseTwin,";   To = "";   Expect = 1 },
    # (2026-11-28) "home: the hint says so", restated after f10b5e1 shortened the admin hint: one mutant per half
    @{ File = 'idx'; Name = 'the home hint no longer says the search covers tags';
       From = 'by title, ID and tag.';   To = 'by title and ID.';   Expect = 1 },
    @{ File = 'idx'; Name = "the admin hint's list no longer names tags";
       From = '(by title, ID, owner, reviewers, access list, tags, email recipients';   To = '(by title, ID, owner, reviewers, access list, email recipients';   Expect = 1 },
    # (2026-12-20, suitefix) dashfix3 (529dda1): the twin is named only to who may create; the held tags reach the page
    @{ File = 'mdb'; Name = '(dashfix3 #6) the case twin is named before the create gate again, to anyone';
       From = '        $tagCreateOk = !$isAdmin && $tagsPosted && !empty($tags) && !penumbraReportTagsRefused(false, $userGrants, array(), $tags);';
       To   = "        if (`$dashCaseTwin !== '') { http_response_code(409); exit; }`n        `$tagCreateOk = !`$isAdmin && `$tagsPosted && !empty(`$tags) && !penumbraReportTagsRefused(false, `$userGrants, array(), `$tags);";   Expect = 1 },
    @{ File = 'dsh'; Name = '(dashfix3 #10) the page no longer carries the held tags';
       From = 'tagGrants: <?php echo json_encode($heldTags, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>';   To = 'tagGrants: <?php echo json_encode(array()); ?>';   Expect = 1 }
)
$leaves = @{ csi = 'check_short_id.php'; gad = 'get_audit_data.php'; rnm = 'rename_report_short_id.php'; lib = 'penumbra_report_tags.php'; dbc = 'db_connection.php'; ga = 'grants_admin.php'; pt = 'tags_admin.php'; ss = 'save_server_state.php'; del = 'delete_server_report.php'; res = 'restore_server_report.php'; idx = 'index.php'; mjs = 'main.js'; gsr = 'get_server_reports.php'; rep = 'penumbra_repository.js'; aa = 'analytics_all.php'; pin = 'pinned_reports.js'; chr = 'penumbra_admin_chrome.php'; mdb = 'manage_dashboard.php'; dsh = 'dashboard.php'; djs = 'penumbra_dashboard.js'; mrt = 'manage_report_tags.php'; mcs = 'main.css'; rcs = 'penumbra_repository.css'; lnd = 'landing.js' }
$allGood = $true
foreach ($m in $mutants) {
    $srcPath = $files[$m.File]
    $text = [IO.File]::ReadAllText($srcPath)
    if ($text.IndexOf($m.From) -lt 0) { Write-Host ("MUTANT NOT APPLICABLE (anchor missing): " + $m.Name); $allGood = $false; continue }
    $mutated = $text.Replace($m.From, $m.To)
    $file = Join-Path $tmp $leaves[$m.File]
    [IO.File]::WriteAllText($file, $mutated)
    # NOT $args: that is PowerShell's automatic variable, and assigning to it inside
    # this scriptblock handed php.exe nothing (every mutant read as FATAL, 2026-10-08).
    $phpArgs = @($files.Values)
    $i = 0; foreach ($k in $files.Keys) { if ($k -eq $m.File) { $phpArgs[$i] = $file }; $i++ }
    $out  = & $php -n $test @phpArgs 2>&1 | Out-String
    $fail = 0
    if ($out -match 'FAIL:\s+(\d+)') { $fail = [int]$Matches[1] }
    # -cmatch: case-SENSITIVE, because a pin label says "never fatal" and -match would read it as the harness's FATAL.
    if ($out -cmatch 'FATAL') { $fail = -1; Write-Host ('     ' + (($out -split "`n") | Where-Object { $_ -cmatch 'FATAL' } | Select-Object -First 1)) }
    $verdict = if ($fail -eq $m.Expect) { 'OK  ' } else { 'BAD ' }
    if ($fail -ne $m.Expect) { $allGood = $false }
    Write-Host ("{0} mutant '{1}' -> FAIL: {2} (expected {3})" -f $verdict, $m.Name, $fail, $m.Expect)
}
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Write-Host ('MUTANTS: ' + $(if ($allGood) { 'ALL BITE' } else { 'PROBLEM' }))

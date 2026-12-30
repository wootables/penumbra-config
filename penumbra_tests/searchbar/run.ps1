# =============================================================================
# SEARCH BAR SUITE (2026-09-25): the End-User UI option "Search Bar" (on by
# default) and the empty control bar that gives its row back.
#
#   static    S1 the card (first in the grid, checked by default)  S2 saved as
#             viewOptions.hideSearch and restored from it  S3 the admin marker +
#             the live toggle  S4 "/" does not reach for a hidden box  S5 the CSS
#             (restrict-search keeps an ACTIVE search's box; pnb-no-controlbar)
#             S6 the help row
#   browser   sb.html: #resultsHeader LIFTED from the index.php under test, under
#             the css\main.css under test, driven by the REAL
#             applyUserViewRestrictions / penumbraSyncControlBar /
#             updateStickyHeaderOffset / markers sliced from the main.js under test:
#             V1-V2 every bar option off = the bar goes and everything re-anchors;
#             V3 only search on = bar + box; V4 search off alone = box gone,
#             icons stay; V5 an active search brings box + bar back, clearing it
#             takes them away; V6 a grouped report keeps the bar (Expand/Collapse);
#             V7 any option on = never collapses, not even mid-reload; V8 admins
#             keep the bar + the marker; V9 &noadm = the viewer's view; V10 the
#             grouped view's sticky header re-anchors to the report header alone.
#             V11 &noadm: live toggles take effect at once (box, icons, no markers,
#             the bar goes with the last one, comes back with Email); V12 an admin
#             unticking Search Bar live: box stays, dashed ring at once, no viewer
#             class. (Both 2026-09-25 night - the owner's findings.)
#             V13-V19 (2026-10-01, the paginator arrows looked inert): an enabled
#             arrow shows a pointer and a disabled one keeps not-allowed, in every
#             registry theme (V13/V14), both densities (V15), under the admin's
#             Pagination marker (V16) and in both embed views (V17); #pageInfo is
#             never a pointer (V18); V19 = a REAL mouse hover over each arrow
#             (cdp.py's "hover" pass). The pre-fix main.css (-MainCss <its .bak>)
#             turns V13 V15 V16 V17 V19 RED; V14 + V18 are guards.
#
#   run.ps1                live files                 EXPECTED: GREEN 25 / 0
#   run.ps1 -Control       each file's .bak-20260925-searchbar, from the webroot or (since
#                          the 09-29 de-bloat) c:\inetpub\penumbra_debloat_20260929
#                          EXPECTED: RED 4 / 21 (V3 V7 + the V14 V18 guards pass)
#   run.ps1 -MainCss <the main.css before the arrows' pointer>   EXPECTED: RED 20 / 5
#   run.ps1 -MainCss <p> -MainJs <p> -IndexPhp <p> -HelpPhp <p>
#   run.ps1 -Mutant <name> / -Mutants    anchors checked first (-CheckAnchors)
#
# UNC NOTE: -File against a UNC path is GPO-blocked on this box. Run the body:
#   $d = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\searchbar'
#   & ([scriptblock]::Create([IO.File]::ReadAllText("$d\run.ps1"))) -Mutants
# Prints RESULT: GREEN/RED instead of exiting. Needs py -3 + websocket-client and
# the PHP 8.2 CLI. Writes nothing to the webroot.
# =============================================================================
param([string]$MainCss = '', [string]$MainJs = '', [string]$IndexPhp = '', [string]$HelpPhp = '',
      [string]$App = '', [string]$Here = '',
      [string]$Mutant = '', [switch]$Mutants, [switch]$CheckAnchors, [switch]$Control, [switch]$Keep)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false   # (2026-12-29, conscp) read what PHP and Edge print as UTF-8: a new console has code page 437, and there each sign outside ASCII came garbled
$ErrorActionPreference = 'Stop'
$here = if ($Here) { $Here } elseif ($PSScriptRoot) { $PSScriptRoot } else { '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\searchbar' }
$app  = if ($App) { $App } else { '\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra' }
$php  = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($Control) {
  # De-bloats moved the webroot's .bak files out; Resolve-Bak finds them in git / the de-bloat folders.
  . ([scriptblock]::Create([IO.File]::ReadAllText('\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_oldver\oldver.ps1')))   # .bak copies come from git since 2026-10-14
  $MainCss = Resolve-Bak "$app\css\main.css.bak-20260925-searchbar"; $MainJs = Resolve-Bak "$app\js\main.js.bak-20260925-searchbar"
  $IndexPhp = Resolve-Bak "$app\index.php.bak-20260925-searchbar"; $HelpPhp = Resolve-Bak "$app\help_content.php.bak-20260925-searchbar"
  foreach ($p in @($MainCss, $MainJs, $IndexPhp, $HelpPhp)) { if (-not $p) { throw "-Control: a .bak-20260925-searchbar file is missing" } }
}
$paths = @{ css = $(if ($MainCss) { $MainCss } else { "$app\css\main.css" }); js = $(if ($MainJs) { $MainJs } else { "$app\js\main.js" })
            idx = $(if ($IndexPhp) { $IndexPhp } else { "$app\index.php" }); help = $(if ($HelpPhp) { $HelpPhp } else { "$app\help\topics\viewoptionsHelpLightbox.php" }) }
$src0 = @{}; foreach ($k in @($paths.Keys)) { $src0[$k] = [IO.File]::ReadAllText($paths[$k], $utf8) }

# --- mutants. main.css / main.js / help CRLF, index.php LF.
$C = "`r`n"; $L = "`n"
# (2026-11-15) main.css went LF in e65935d (main.js / help stay CRLF): CSS anchors use the EOL of the file under test.
$CC = $(if ($src0.css.Contains("`r`n")) { $C } else { $L })
# (2026-11-15) 68221c5 (2026-11-11, page-wide lookups) spells the body lookup $(document.body); older builds (-Control) $('body').
$BODY = $(if ($src0.js.Contains("`$(document.body).addClass('restrict-search');")) { '$(document.body)' } else { "`$('body')" })
$mActive  = 'body.restrict-search #tableSearchContainer:not(.has-text) .search-wrapper {'
$mActive0 = 'body.restrict-search #tableSearchContainer .search-wrapper {'
$mBarCss  = 'body.pnb-no-controlbar #resultsHeader {' + $CC + '    display: none !important;' + $CC + '}' + $CC
$mFlags   = 'if ((!penumbra_vars.isAdmin || isNoAdmView) && _pnbBarAllOff) {'
$mFlags0  = 'if (!penumbra_vars.isAdmin || isNoAdmView) {'
$mAdmin0  = 'if (_pnbBarAllOff) {'
$mObs     = "                _pnbBarObserver.observe(rh, { attributes: true, attributeFilter: ['style', 'class', 'hidden'], childList: true, subtree: true });" + $C
$mRet     = "        if (!`$('#resultsHeader').is(':visible') && !barGone)"
$mRet0    = "        if (!`$('#resultsHeader').is(':visible'))"
# (2026-12-20, suitefix) phonefix (0b57a27, 2026-12-05) added the phone's unpinned header to the same test: the mutant still
# takes out barGone alone and leaves the phone's half as it is.
$PF = $src0.js.Contains('((barGone || _pfFreeS) ? 0 : $resultsHeader.outerHeight())')
$mHeight  = $(if ($PF) { '((barGone || _pfFreeS) ? 0 : $resultsHeader.outerHeight())' } else { '(barGone ? 0 : $resultsHeader.outerHeight())' })
$mHeight0 = $(if ($PF) { '(_pfFreeS ? 0 : $resultsHeader.outerHeight())' } else { '$resultsHeader.outerHeight()' })
$mClass   = "            $($BODY).addClass('restrict-search');" + $C
# (2026-11-15) the 2026-11-14 readerrows work put _pnbPaginationShown between the re-anchor's close and the old comment: anchor on what follows today.
$mReTail  = $(if ($src0.js.Contains('    }' + $C + '    // (2026-11-14, readerrows) Does this report show its pager?')) { '    // (2026-11-14, readerrows) Does this report show its pager?' } else { '    // Every control-bar option unchecked' })
$mReanchor = '        updateStickyHeaderOffset();' + $C + '        updateContainerHeight();' + $C + '    }' + $C + $mReTail
# (2026-12-07, marksweep) the entry names the Copy / Download / Email dialogs' link to the builder too; older builds have the box alone.
$mMarker  = $(if ($src0.js.Contains("viewOptionSearch:     '#tableSearchContainer .search-wrapper, #copyActionsLightbox")) {
    "        viewOptionSearch:     '#tableSearchContainer .search-wrapper, #copyActionsLightbox .pnb-subset-tip-link, ' +" + $C + "            '#downloadActionsLightbox .pnb-subset-tip-link, #emailLightbox .pnb-subset-tip-link'," + $C
  } else { "        viewOptionSearch:     '#tableSearchContainer .search-wrapper'," + $C })
$mSlash   = "            if ($($BODY).hasClass('restrict-search') && !`$('#tableSearchContainer').hasClass('has-text')) return;" + $C
$mSave    = "        if (!`$('#viewOptionSearch').is(':checked')) {" + $C + '            viewOptions.hideSearch = true;' + $C + '        }' + $C
$mRing    = '#tableSearchContainer .search-wrapper.pnb-user-hidden {' + $CC + '    outline: 1px dashed var(--pnb-user-hidden);' + $CC + '    outline-offset: 3px;' + $CC + '    border-radius: 4px;' + $CC + '}' + $CC
$mPreview  = '                if (isNoAdmView) penumbraPreviewViewerOption(optionId, isChecked);' + $C + '                else penumbraMarkUserHidden'
$mPreview0 = '                penumbraMarkUserHidden'
$mLiveFlags = "        if (isNoAdmView && document.getElementById('viewOptionSearch')) _pnbBarAllOff = _pnbBarFlagsFromCheckboxes();" + $C
# (the card reads "Search Bar", or "Filter Bar" since penumbra_tests\filterword 2026-10-19: the anchor stops before the name)
$mCard    = '                <div class="view-option-item"><label><input type="checkbox" id="viewOptionSearch" checked><div class="view-option-text"><strong>'
$mPageBtn  = '.page-nav-btn {' + $CC + '    padding: 5px 10px;' + $CC + '    font-size: 11px;' + $CC + '    margin-top: 0;' + $CC + '    cursor: pointer;' + $CC + '}' + $CC
$mPageBtn0 = '.page-nav-btn {' + $CC + '    padding: 5px 10px;' + $CC + '    font-size: 11px;' + $CC + '    margin-top: 0;' + $CC + '}' + $CC
$mutantDefs = [ordered]@{
  'noactive'      = @{ t = 'css'; edits = @(,@($mActive, $mActive0)); red = @('S5', 'V5') }
  'nobarcss'      = @{ t = 'css'; edits = @(,@($mBarCss, '')); red = @('S5', 'V1', 'V9') }
  'noflags'       = @{ t = 'js';  edits = @(,@($mFlags, $mFlags0)); red = @('V7') }
  'admincollapse' = @{ t = 'js';  edits = @(,@($mFlags, $mAdmin0)); red = @('V8') }
  'noobserver'    = @{ t = 'js';  edits = @(,@($mObs, '')); red = @('V5', 'V6') }
  'stickyreturn'  = @{ t = 'js';  edits = @(,@($mRet, $mRet0)); red = @('V10') }
  'barheight'     = @{ t = 'js';  edits = @(,@($mHeight, $mHeight0)); red = @('V10') }
  'nosearchclass' = @{ t = 'js';  edits = @(,@($mClass, '')); red = @('V1', 'V4') }
  'noreanchor'    = @{ t = 'js';  edits = @(,@($mReanchor, ('    }' + $C + $mReTail))); red = @('V2', 'V10') }
  'nomarker'      = @{ t = 'js';  edits = @(,@($mMarker, '')); red = @('S3', 'V8') }
  'noslash'       = @{ t = 'js';  edits = @(,@($mSlash, '')); red = @('S4') }
  'nosave'        = @{ t = 'js';  edits = @(,@($mSave, '')); red = @('S2') }
  'nocard'        = @{ t = 'idx'; edits = @(,@($mCard, '')); red = @('S1') }
  'noring'        = @{ t = 'css'; edits = @(,@($mRing, '')); red = @('V8', 'V12') }
  'nopreview'     = @{ t = 'js';  edits = @(,@($mPreview, $mPreview0)); red = @('V11') }
  'noliveflags'   = @{ t = 'js';  edits = @(,@($mLiveFlags, '')); red = @('V11') }
  # The arrows' cursor: the declaration gone; a pointer that outranks .page-nav-btn:disabled
  # (an id in the selector); the pointer put on the whole pager, counter text included.
  'nopagecursor'  = @{ t = 'css'; edits = @(,@($mPageBtn, $mPageBtn0)); red = @('V13', 'V15', 'V16', 'V17', 'V19') }
  'pagecursorrank' = @{ t = 'css'; edits = @(,@($mPageBtn, ($mPageBtn + $CC + '#paginationControls .page-nav-btn {' + $CC + '    cursor: pointer;' + $CC + '}' + $CC))); red = @('V14', 'V15', 'V16', 'V17', 'V19') }
  'pagerwide'     = @{ t = 'css'; edits = @(,@($mPageBtn, ($mPageBtn + $CC + '#paginationControls {' + $CC + '    cursor: pointer;' + $CC + '}' + $CC))); red = @('V18') }
  # (2026-12-20, suitefix) the harness draws the reader AI icon's one conditional (a0e9029) and still refuses any other PHP in the bar
  'barphp'        = @{ t = 'idx'; edits = @(,@('<?php if (!empty($readerAiOn)): ?>', '<?php if (!empty($readerAiOn) || !empty($pnbX)): ?>')); red = @('Z0') }
}
function Apply-Mutant([string]$text, [string]$name) {
  foreach ($e in $mutantDefs[$name].edits) {
    $n = ([regex]::Matches($text, [regex]::Escape($e[0]))).Count
    if ($n -ne 1) { throw "mutant '$name' anchor found $n times, expected 1 (needs the FEATURE build): $($e[0])" }
    $text = $text.Replace($e[0], $e[1])
  }
  return $text
}

function Get-Static($s) {
  $out = @()
  $idx = $s.idx; $js = $s.js; $css = $s.css; $help = $s.help
  $g = $idx.IndexOf('<div class="view-options-grid">', [Math]::Max(0, $idx.IndexOf('<div class="view-options-eu">')))
  $first = if ($g -ge 0) { [regex]::Match($idx.Substring($g), 'id="viewOption(\w+)"( checked)?') } else { $null }
  $out += [pscustomobject]@{ id = 'S1'; name = 'the Search Bar card is the End-User grid''s first, checked by default'; pass = ($null -ne $first) -and $first.Success -and ($first.Groups[1].Value -eq 'Search') -and ($first.Groups[2].Value -ne '') -and ($idx.Contains('<strong>Search Bar</strong>') -or $idx.Contains('<strong>Filter Bar</strong>')); detail = $(if ($first) { "first=$($first.Value)" } else { 'no grid' }) }
  $sv = $js.Contains("if (!`$('#viewOptionSearch').is(':checked')) {" + $C + '            viewOptions.hideSearch = true;')
  $ld = $js.Contains("`$('#viewOptionSearch').prop('checked', !vo.hideSearch);")
  $out += [pscustomobject]@{ id = 'S2'; name = 'saved as viewOptions.hideSearch (absent = on) and restored from it'; pass = $sv -and $ld; detail = "save=$sv load=$ld" }
  $mk = $js.Contains("viewOptionSearch:     '#tableSearchContainer .search-wrapper',") -or $js.Contains("viewOptionSearch:     '#tableSearchContainer .search-wrapper, #copyActionsLightbox")
  $tg = $js.Contains("            case 'viewOptionSearch':" + $C + "            case 'viewOptionSnapshots':")
  $out += [pscustomobject]@{ id = 'S3'; name = 'admins: the "hidden from users" marker covers the box, and the live toggle paints it'; pass = $mk -and $tg; detail = "marker=$mk toggle=$tg" }
  $sl = $js.Contains("            if ($($BODY).hasClass('restrict-search') && !`$('#tableSearchContainer').hasClass('has-text')) return;" + $C + "            const searchInput = `$('#tableSearch');")
  $out += [pscustomobject]@{ id = 'S4'; name = '"/" does not reach for a hidden search box'; pass = $sl; detail = "guard=$sl" }
  $c1 = $css.Contains('body.restrict-search #tableSearchContainer:not(.has-text) .search-wrapper {' + $CC + '    display: none !important;')
  $c2 = $css.Contains('body.pnb-no-controlbar #resultsHeader {' + $CC + '    display: none !important;')
  # (2026-11-15) 862d72c (2026-10-22, Preset Sharing) made it thirteen cards: the top step moved 1623px -> 1759px (13 x 128 + 12 x 8 - 1).
  # (2026-11-30) bc56538 (2026-11-29): fourteen cards since Watermark (c496930), so the top step is 1895px (14 x 128 + 13 x 8 - 1).
  # (2026-12-04, optsplit) seventeen cards since Column Options: the top step is 2303px (17 x 128 + 16 x 8 - 1). This check
  # had read 1895 / 1759 only, so it was red on live since addrowsopt moved the step to 2031px (2026-12-01), then 2167px (orgsplit).
  $c3 = $css.Contains('@container pnb-vo-eu (max-width: 2303px) {') -or $css.Contains('@container pnb-vo-eu (max-width: 1895px) {') -or $css.Contains('@container pnb-vo-eu (max-width: 1759px) {') -or ($Control -and $css.Contains('@container pnb-vo-eu (max-width: 1623px) {'))
  $out += [pscustomobject]@{ id = 'S5'; name = 'CSS: an active search keeps its box, the empty bar goes, the grid''s top step (2303px, 17 cards since optsplit; 1895px for 14 before; 1759px for 13 before bc56538; 1623px for 12 before 862d72c)'; pass = $c1 -and $c2 -and $c3; detail = "restrict-search=$c1 no-controlbar=$c2 step1623=$c3" }
  $hp = ($help.Contains('<strong>Search Bar</strong></td>') -or $help.Contains('<strong>Filter Bar</strong></td>')) -and $help.Contains('viewers get the table without the control bar at all')
  $out += [pscustomobject]@{ id = 'S6'; name = 'the help documents the option and the reclaimed bar'; pass = $hp; detail = "help=$hp" }
  return ,$out
}

function Invoke-Browser($s) {
  $run = Join-Path $env:TEMP ('pnb_sb_' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Force "$run\css", "$run\js" | Out-Null
  if (-not $Keep) { & py -3 -I '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib\pnbserve.py' for $run $PID }      # should this script stop on the way, the folder goes all the same (_lib\README.md)
  foreach ($f in @('jquery-ui.css', 'penumbra_tiles.css', 'density.css', 'search_builder.css', 'penumbra_presets.css', 'penumbra_colwidths.css')) { Copy-Item "$app\css\$f" "$run\css\$f" -Force }
  Copy-Item "$app\js\jquery-3.7.1.min.js" "$run\js\jquery-3.7.1.min.js" -Force
  [IO.File]::WriteAllText("$run\main.css", $s.css, $utf8); [IO.File]::WriteAllText("$run\main.js", $s.js, $utf8); [IO.File]::WriteAllText("$run\index.php", $s.idx, $utf8)
  foreach ($f in @('sb.html', 'cdp.py', 'gen.php')) { Copy-Item "$here\$f" "$run\$f" -Force }
  $gen = & $php -n "$run\gen.php" $run $app 2>&1
  if (-not (Test-Path "$run\themes.js")) { throw "gen.php wrote no themes.js: $gen" }
  $cases = New-Object System.Collections.ArrayList
  foreach ($cs in @(@('alloff', ''), @('searchon', ''), @('searchoff', ''), @('active', ''), @('grouped', ''), @('reload', ''), @('admin', '&admin=1'), @('noadm', '&admin=1&noadm=1'), @('offset', '&grouped=1'), @('noadmlive', '&admin=1&noadm=1'), @('adminlive', '&admin=1'))) {
    [void]$cases.Add(@{ name = $cs[0]; query = "case=$($cs[0])$($cs[1])" })
  }
  [void]$cases.Add(@{ name = 'cursor'; query = 'case=cursor'; hover = $true })
  $base = 'file:///' + ($run -replace '\\', '/')
  [IO.File]::WriteAllText("$run\jobs.json", (@{ base = "$base/sb.html"; viewport = @(1700, 900); cases = $cases } | ConvertTo-Json -Depth 5), $utf8)
  $pyOut = & py -3 "$run\cdp.py" "$run\jobs.json" "$run\results.json" 2>&1
  if (-not (Test-Path "$run\results.json")) { throw "cdp.py wrote no results: $pyOut" }
  $out = @()
  foreach ($rec in ([IO.File]::ReadAllText("$run\results.json", $utf8) | ConvertFrom-Json)) {
    $as = @($rec.result.asserts)
    if (-not $as.Count -or $null -eq $as[0]) { $out += [pscustomobject]@{ id = "Z-$($rec.name)"; name = "case $($rec.name) produced no asserts"; pass = $false; detail = [string]$rec.result.error }; continue }
    foreach ($a in $as) { $out += [pscustomobject]@{ id = $a.id; name = $a.name; pass = [bool]$a.pass; detail = $a.detail } }
  }
  if (-not $Keep) { try { [IO.Directory]::Delete($run, $true) } catch { } } else { Write-Host "kept: $run" }
  return ,$out
}

# Assign first: `@(fn)` wraps a `return ,$arr` as ONE element (the PS comma trap).
function Get-All($s) { $a = Get-Static $s; $b = Invoke-Browser $s; return (@($a) + @($b)) }

foreach ($k in @('css', 'js', 'idx', 'help')) { Write-Host ("{0,-5} {1}" -f $k, $paths[$k]) }
if ($CheckAnchors -or $Mutants) {
  $stale = @()
  foreach ($nm in $mutantDefs.Keys) { try { [void](Apply-Mutant $src0[$mutantDefs[$nm].t] $nm) } catch { $stale += $_.Exception.Message } }
  if ($stale.Count) { $stale | ForEach-Object { Write-Host "ANCHOR $_" }; Write-Host 'RESULT: RED'; return }
  Write-Host "ANCHORS all $($mutantDefs.Count) mutants apply exactly once"
  if ($CheckAnchors) { Write-Host 'RESULT: GREEN'; return }
}
if ($Mutant -or $Mutants) {
  $names = if ($Mutants) { @($mutantDefs.Keys) } else { @($Mutant) }
  $bite = 0
  foreach ($nm in $names) {
    if (-not $mutantDefs.Contains($nm)) { throw "unknown mutant '$nm'" }
    $sx = @{}; foreach ($k in $src0.Keys) { $sx[$k] = $src0[$k] }
    $tk = $mutantDefs[$nm].t; $sx[$tk] = Apply-Mutant $src0[$tk] $nm
    $red = @(Get-All $sx | Where-Object { -not $_.pass } | ForEach-Object { $_.id })
    $miss = @($mutantDefs[$nm].red | Where-Object { $red -notcontains $_ })
    if ($miss.Count -eq 0) { $bite++; Write-Host ("MUTANT {0,-14} BITES   red: {1}" -f $nm, ($red -join ' ')) }
    else { Write-Host ("MUTANT {0,-14} MISSED  {1} stayed green; red: {2}" -f $nm, ($miss -join ' '), ($red -join ' ')) }
  }
  Write-Host "MUTANTS $bite / $($names.Count) bite"
  Write-Host $(if ($bite -eq $names.Count) { 'RESULT: GREEN' } else { 'RESULT: RED' })
  return
}
$all = Get-All $src0
foreach ($x in $all) { $d = [string]$x.detail; if ($d.Length -gt 300) { $d = $d.Substring(0, 300) + '...' }; Write-Host ('  {0}  {1} {2}  [{3}]' -f $(if ($x.pass) { 'PASS' } else { 'FAIL' }), $x.id, $x.name, $d) }
$p = @($all | Where-Object { $_.pass }).Count; $f = @($all | Where-Object { -not $_.pass }).Count
Write-Host "TOTAL pass=$p fail=$f"
if ($f) { Write-Host ('FAILED: ' + (@($all | Where-Object { -not $_.pass } | ForEach-Object { $_.id }) -join ' ')) }
Write-Host $(if ($f -eq 0) { 'RESULT: GREEN' } else { 'RESULT: RED' })

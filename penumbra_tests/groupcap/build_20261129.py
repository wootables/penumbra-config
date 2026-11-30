# groupcap: build the candidate copies of the four existing files from the LIVE ones.
# Usage: py -3 -I build.py   (writes out/..., prints sha256 of every source and result)
import hashlib, os, re, sys

LIVE = r'R:\inetpub\wwwroot\sponsor_migration\penumbra'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')

def sha(b):
    return hashlib.sha256(b).hexdigest()[:16]

def rd(rel):
    with open(os.path.join(LIVE, rel), 'rb') as f:
        return f.read()

def wr(rel, b):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f:
        f.write(b)

def once(b, old, new, what, count=1):
    n = b.count(old)
    if n != count:
        sys.exit('ANCHOR %s: found %d, wanted %d' % (what, n, count))
    return b.replace(old, new)

report = []

# ---- js/main.js (CRLF) -------------------------------------------------------
src = rd('js/main.js')
b = src
assert b.count(b'\n') == b.count(b'\r\n'), 'main.js is not all CRLF'
for name in (b'_pnbViewLinkCapReveal', b'_gcR', b'_pnbGcapB', b'ePnbGcapB', b'groupcap'):
    assert b.count(name) == 0, 'name already in main.js: %r' % name
# 1. the app's own URL parameters
b = once(b, b'schedtaskid: 1, grouplist: 1, lazycells: 1, shade: 1, kiosk: 1,\r\n',
         b'schedtaskid: 1, grouplist: 1, lazycells: 1, shade: 1, kiosk: 1, groupcap: 1,\r\n', 'main reserved')
# 2. a view link's kept scroll row
b = once(b, b'    function _pnbViewLinkBoxRows(box) {\r\n',
         b'    // (2026-11-29, groupcap) a row past the rows its group shows (js/penumbra_groupcap.js): the group shows that far\r\n'
         b'    function _pnbViewLinkCapReveal(tr) {\r\n'
         b'        try { var g = window.Penumbra && window.Penumbra.groupCap; if (g && tr && typeof g.reveal === \'function\') g.reveal(tr); } catch (e) { }\r\n'
         b'    }\r\n'
         b'    function _pnbViewLinkBoxRows(box) {\r\n', 'main vl helper')
old = b'if (tr && tr.getClientRects().length) box.scrollTop += Math.round(tr.getBoundingClientRect().top - _pnbViewLinkBoxHead(box));'
pat = re.compile(rb'(\r\n)( +)' + re.escape(old))
assert len(pat.findall(b)) == 2, 'main vl scroll: %d' % len(pat.findall(b))
b = pat.sub(lambda mo: mo.group(1) + mo.group(2) + b'_pnbViewLinkCapReveal(tr);   // (groupcap)' + mo.group(1) + mo.group(2) + old, b)
# 3. a journal row reference
b = once(b,
         b"                    try { if (typeof _groupSyncLeafHeader === 'function') _groupSyncLeafHeader(); } catch (e) { }\r\n"
         b"                }\r\n"
         b"            } else if ($target.hasClass('search-hidden') && $('#tableSearch').length) {\r\n",
         b"                    try { if (typeof _groupSyncLeafHeader === 'function') _groupSyncLeafHeader(); } catch (e) { }\r\n"
         b"                }\r\n"
         b"                // (2026-11-29, groupcap) past the rows its group shows: the group shows that far\r\n"
         b"                try { var _gcR = window.Penumbra && window.Penumbra.groupCap; if (_gcR && typeof _gcR.reveal === 'function') _gcR.reveal($target[0]); } catch (eGc) { }\r\n"
         b"            } else if ($target.hasClass('search-hidden') && $('#tableSearch').length) {\r\n", 'main rowref')
# 4. a group being built: its cap from its first layout
b = once(b,
         b"            $groupContent[0].appendChild($groupTable[0]);\r\n"
         b"            $groupWrapper.append($groupHeader);\r\n",
         b"            $groupContent[0].appendChild($groupTable[0]);\r\n"
         b"            // (2026-11-29, groupcap) a big group shows its first rows (js/penumbra_groupcap.js): the cap goes on\r\n"
         b"            // BEFORE the group is in the page, so the measures this build takes never lay it out whole\r\n"
         b"            try { var _pnbGcapB = window.Penumbra && window.Penumbra.groupCap; if (_pnbGcapB && typeof _pnbGcapB.prep === 'function') _pnbGcapB.prep($groupContent[0], pathKey, rows.length); } catch (ePnbGcapB) { }\r\n"
         b"            $groupWrapper.append($groupHeader);\r\n", 'main renderLeafGroup')
assert b.count(b'\n') == b.count(b'\r\n'), 'candidate main.js is not all CRLF'
wr('js/main.js', b); report.append(('js/main.js', sha(src), sha(b), len(b) - len(src)))

# ---- js/penumbra_tiles.js (LF) ----------------------------------------------
src = rd('js/penumbra_tiles.js'); b = src
assert b.count(b'\r') == 0
b = once(b, b'schedtaskid: 1, grouplist: 1, lazycells: 1, shade: 1, kiosk: 1,\n',
         b'schedtaskid: 1, grouplist: 1, lazycells: 1, shade: 1, kiosk: 1, groupcap: 1,\n', 'tiles reserved')
wr('js/penumbra_tiles.js', b); report.append(('js/penumbra_tiles.js', sha(src), sha(b), len(b) - len(src)))

# ---- js/penumbra_find.js (LF) -----------------------------------------------
src = rd('js/penumbra_find.js'); b = src
assert b.count(b'\r') == 0
b = once(b,
         b"            if (opened && host && typeof host.afterToggle === 'function') { try { host.afterToggle(); } catch (e) { } }\n"
         b"            return;\n",
         b"            if (opened && host && typeof host.afterToggle === 'function') { try { host.afterToggle(); } catch (e) { } }\n"
         b"            // (2026-11-29, groupcap) a row past the rows its group shows (js/penumbra_groupcap.js): the group shows that far\n"
         b"            var gcap = window.Penumbra.groupCap;\n"
         b"            if (gcap && hit.tr && hit.kind !== 'band' && typeof gcap.reveal === 'function') { try { gcap.reveal(hit.tr); } catch (e) { } }\n"
         b"            return;\n", 'find showHit')
assert b.count(b'pastCap') == 0
b = once(b,
         b"    function showHit(hit) {\n",
         b"    // (2026-11-29, groupcap) the match is past the rows its group shows, in a group that is drawn\n"
         b"    function pastCap(hit) {\n"
         b"        var g = window.Penumbra.groupCap, tr = hit && hit.tr, box = (tr && tr.closest) ? tr.closest('.group-content') : null;\n"
         b"        try { return !!(g && box && hit.view === 'grouped' && hit.kind !== 'band' && typeof g.capped === 'function' && shown(box) && g.capped(tr)); } catch (e) { return false; }\n"
         b"    }\n"
         b"    function showHit(hit) {\n", 'find pastCap')
b = once(b,
         b"            where = closedAt ? (hits[cur].view === 'pivot' ? 'Enter opens its group' : (gp ? 'In ' + gp + ' (closed): Enter opens it' : 'In a closed group: Enter opens it'))\n"
         b"                : [gp, cl, rn ? 'row ' + rn : ''].filter(Boolean).join(' \\u00b7 ');\n"
         b"            if (closedAt) { say += gp ? ', closed: Enter opens it' : ', in a closed group: Enter opens it'; }\n",
         b"            var capd = closedAt && pastCap(hits[cur]);   // (groupcap) its group is open: the row is past the rows shown\n"
         b"            where = capd ? ((gp ? 'In ' + gp + ', past' : 'Past') + ' the rows shown: Enter shows it')\n"
         b"                : closedAt ? (hits[cur].view === 'pivot' ? 'Enter opens its group' : (gp ? 'In ' + gp + ' (closed): Enter opens it' : 'In a closed group: Enter opens it'))\n"
         b"                : [gp, cl, rn ? 'row ' + rn : ''].filter(Boolean).join(' \\u00b7 ');\n"
         b"            if (capd) { say += ', past the rows shown: Enter shows it'; }\n"
         b"            else if (closedAt) { say += gp ? ', closed: Enter opens it' : ', in a closed group: Enter opens it'; }\n", 'find where')
wr('js/penumbra_find.js', b); report.append(('js/penumbra_find.js', sha(src), sha(b), len(b) - len(src)))

# ---- index.php (LF) ----------------------------------------------------------
src = rd('index.php'); b = src
assert b.count(b'\r') == 0
anchor = (b"<script defer src=\"js/penumbra_grouplist.js?v=<?php echo filemtime(__DIR__ . '/js/penumbra_grouplist.js'); ?>\"></script>\n"
          b"<?php endif; ?>\n")
block = (b"<?php /* AFTER main.js: a big group shows its first 500 rows, with \"Show 500 more / Show all\" at its foot\n"
         b"         (2026-11-29, groupcap) - js/penumbra_groupcap.js + css/penumbra_groupcap.css. Nothing is taken out of\n"
         b"         the page: one stylesheet rule hides the rows past the cap, so exports, totals and Find read every row.\n"
         b"         ROLLBACK SWITCH, no deploy and no restore: an empty js/penumbra_groupcap.off stops both files loading -\n"
         b"         every group draws all of its rows again. Deleting the file switches it back on. &groupcap=off does the\n"
         b"         same for one page. */\n"
         b"if (!file_exists(__DIR__ . '/js/penumbra_groupcap.off')\n"
         b"    && is_file(__DIR__ . '/js/penumbra_groupcap.js') && is_file(__DIR__ . '/css/penumbra_groupcap.css')): ?>\n"
         b"<link rel=\"stylesheet\" href=\"css/penumbra_groupcap.css?v=<?php echo filemtime(__DIR__ . '/css/penumbra_groupcap.css'); ?>\">\n"
         b"<script defer src=\"js/penumbra_groupcap.js?v=<?php echo filemtime(__DIR__ . '/js/penumbra_groupcap.js'); ?>\"></script>\n"
         b"<?php endif; ?>\n")
b = once(b, anchor, anchor + block, 'index grouplist block')
wr('index.php', b); report.append(('index.php', sha(src), sha(b), len(b) - len(src)))

# ---- help/topics/groupingHelpLightbox.php (LF) --------------------------------
src = rd('help/topics/groupingHelpLightbox.php'); b = src
assert b.count(b'\r') == 0
anchor = (b'        </ul>\n'
          b'        <p style="font-size: 11px; margin: 10px 0 4px;"><strong>Group order</strong></p>\n')
block = (b'        </ul>\n'
         b'        <p style="font-size: 11px; margin: 10px 0 4px;"><strong>Big groups</strong></p>\n'
         b'        <p style="font-size: 11px; margin: 0 0 8px;">A group with more than 600 rows shows its first 500. The bar at the foot of the group has <em>Show 500 more</em> and <em>Show all</em>. Every row still counts: totals, summaries, downloads, copies, emails and printing use all of the group&rsquo;s rows. Sorting or filtering shows the first 500 of the new order. Find (<kbd>Ctrl</kbd>+<kbd>F</kbd>) reads every row and shows the one it steps to. Selecting cells takes the rows shown.</p>\n'
         b'        <p style="font-size: 11px; margin: 10px 0 4px;"><strong>Group order</strong></p>\n')
b = once(b, anchor, block, 'help group order')
wr('help/topics/groupingHelpLightbox.php', b); report.append(('help/topics/groupingHelpLightbox.php', sha(src), sha(b), len(b) - len(src)))

# ---- README.md (LF) -----------------------------------------------------------
src = rd('README.md'); b = src
assert b.count(b'\r') == 0
anchor = b'### "Nested table column grips are misbehaving - switch them off"\n'
block = (b'### "Big groups show only 500 rows - switch that off"\n'
         b'\n'
         b'Rows shown per group (2026-11-29, groupcap): a group with more than 600 rows draws its first 500, with\n'
         b'"Show 500 more / Show all" in a bar at the foot of its box (`js/penumbra_groupcap.js` +\n'
         b'`css/penumbra_groupcap.css`). Why: a 6,223-row group (coi-flag, Validation Check) is 6,223 table rows laid\n'
         b'out again on every measure the grouped view takes, about a dozen per pick in the List layout - tens of\n'
         b'seconds of a frozen page. No row leaves the page: the group\'s box gets `data-pnb-gcap="N"` and one\n'
         b'stylesheet rule per N (`#pnbGroupCapCss`, `tr:nth-child(n+N+1 of :not(.search-hidden))`, screen only) hides\n'
         b'the rest, so exports, emails, totals, Hide Empty Columns and Find read every row and a sort or a search\n'
         b'needs no work. Callers: main.js `renderLeafGroup` (`prep`, so a new group is capped from its first\n'
         b'layout), a view link\'s kept row and a journal row reference (`reveal`), `js/penumbra_find.js` `showHit`\n'
         b'(`reveal`). Not capped: the card view, a snapshot comparison.\n'
         b'\n'
         b'Create an empty `js\\penumbra_groupcap.off` in the app folder: the next page load no longer loads the\n'
         b'module or its stylesheet and every group draws all of its rows, as before. Delete the file to switch it\n'
         b'back on. `&groupcap=off` does the same for one page; `&groupcap=200` sets the cap for one page (50 to\n'
         b'5000). The hooks in main.js and Find do nothing without the module. Suite: `penumbra_tests\\groupcap`.\n'
         b'\n')
b = once(b, anchor, block + anchor, 'readme section')
wr('README.md', b); report.append(('README.md', sha(src), sha(b), len(b) - len(src)))

for r in report:
    print('%-24s live %s -> cand %s  (%+d bytes)' % r)
for rel in ('js/penumbra_groupcap.js', 'css/penumbra_groupcap.css'):
    with open(os.path.join(OUT, rel), 'rb') as f:
        nb = f.read()
    assert nb.count(b'\r') == 0, rel + ' has CR'
    print('%-24s new  %s  (%d bytes)' % (rel, sha(nb), len(nb)))

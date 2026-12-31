# Planted breaks for the five small fixes of 2026-12-27 (ftidy): the tabs and the toolbar that stay in sight, a download that can be cancelled, the list on paper,
# the shorter words, what was said of a refused file. Each must turn its page red (tidy: client_panel.py --tests client_tidy_tests.js; stops: client_big.py --part
# stops; forms: client_forms.py; doc: client_doc.py; add*: client_add.py's pages). A row's note box and the Shared note: the suite sharednote (mutants_fsweep_card.py).
# The pages run unbroken first: they must be GREEN, or nothing is judged.
#   py -3 mutants_tidy.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes, 3 at most)
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import mutants_fsweep_filestab as F   # its pages, several in one browser
F.COPY['tidy'], F.RUN['tidy'] = F.COPY['panel'], ['client_panel.py', '--tests', 'client_tidy_tests.js']
ONE = {'stops': ['client_big.py', '--part', 'stops'], 'sending': ['client_big.py', '--part', 'sending'], 'forms': ['client_forms.py'], 'doc': ['client_doc.py'], 'rows': ['client_panel.py', '--tests', 'client_rows_tests.js']}   # each in a browser of its own
FILES = sorted(set(F.COPY['panel'] + F.COPY['text']))
MJ, PJ, MC, PC = 'js/main.js', 'js/penumbra_journal.js', 'css/main.css', 'css/penumbra_journal.css'
M = [
    # ---- the tabs and the toolbar: when they are pinned
    ('pins-not-looked-at', 'tidy', PJ, "            flPinsWatch();\n", ""),
    ('pins-in-a-low-box', 'tidy', PJ, "var tabs = h * 3.2 <= room, both", "var tabs = true, both"),
    ('pins-both-in-a-low-box', 'tidy', PJ, "both = tabs && (h + high(bars.firstChild) + 12) * 3.2 <= room && ", "both = tabs && "),
    ('pins-any-number-of-lines', 'tidy', PJ, " * 3.2 <= room && (h + high(bars) + 12) * 1.6 <= room;", " * 3.2 <= room;"),
    ('pins-loose-by-a-zip', 'tidy', PJ, "(h + high(bars) + 12) * 1.6 <= room;", "(h + high(bars) + 12) * 2.2 <= room;"),
    ('pins-no-line-at-all', 'tidy', PJ, "both = tabs && (h + high(bars.firstChild) + 12) * 3.2 <= room && (h + high(bars) + 12) * 1.6 <= room;", "both = tabs && (h + high(bars) + 12) * 3.2 <= room;"),
    ('pins-notes-too', 'tidy', PJ, "class=\"jf-upline\"></div></div>'   // (jfdoc) a new version on its way\n            + '<p id=\"jfPartsNote\" class=\"jf-intro jf-parts\" hidden></p>'", "class=\"jf-upline\"></div>'   // (jfdoc) a new version on its way\n            + '<p id=\"jfPartsNote\" class=\"jf-intro jf-parts\" hidden></p></div>'"),
    ('pins-pad-of-the-tabs', 'tidy', PJ, "both ? at(bars).bottom - from : $(b)", "$(b)"),
    ('pins-pad-where-nothing-is', 'tidy', PJ, "$(b).hasClass('is-top-pinned') ? end - from : 0) /", "end - from) /"),
    ('pins-pad-zoom-forgotten', 'tidy', PJ, ": 0) / flPinZoom(b)) + 'px';", ": 0)) + 'px';"),
    ('pins-pad-not-by-view', 'tidy', PJ, "var both = _fl.view === 'live' && $(b)", "var both = $(b)"),
    ('pins-few-files-as-a-low-box', 'tidy', PJ, "var room = b.scrollHeight > b.clientHeight + 1 ? b.clientHeight : parseFloat(getComputedStyle(b).maxHeight) || b.clientHeight;", "var room = b.clientHeight;"),
    ('pins-box-not-watched', 'tidy', PJ, "$('#journalFilesBody, #journalFilesBody > .jf-top, #jfAddSlot, #jfBars').each(", "$('#journalFilesBody > .jf-top, #jfAddSlot, #jfBars').each("),
    ('pins-lines-not-watched', 'tidy', PJ, "$('#journalFilesBody, #journalFilesBody > .jf-top, #jfAddSlot, #jfBars').each(", "$('#journalFilesBody, #journalFilesBody > .jf-top, #jfAddSlot').each("),
    ('pins-form-not-watched', 'tidy', PJ, "$('#journalFilesBody, #journalFilesBody > .jf-top, #jfAddSlot, #jfBars').each(", "$('#journalFilesBody, #journalFilesBody > .jf-top, #jfBars').each("),
    ('pins-old-browser', 'tidy', PJ, "if (!_flPinEye) flPins(); else $(", "if (_flPinEye) $("),
    ('pins-watched-twice', 'tidy', PJ, "_flPinEye = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(flPins);", "_flPinEye = new ResizeObserver(flPins);"),
    # ...where
    ('pins-tabs-go', 'tidy', PC, ".jf-body.is-top-pinned > .jf-top { position: sticky;", ".jf-body.is-top-pinned > .jf-top { position: relative;"),
    ('pins-toolbar-goes', 'tidy', PC, ".jf-body.is-bars-pinned .jf-bars { position: sticky;", ".jf-body.is-bars-pinned .jf-bars { position: relative;"),
    ('pins-toolbar-over-the-tabs', 'tidy', PC, "top: var(--jf-top-h, 0px); z-index: 3;", "top: 0; z-index: 3;"),
    ('pins-under-the-files', 'tidy', PC, "position: sticky; top: 0; z-index: 6; background-color: inherit; }", "position: sticky; top: 0; z-index: -1; background-color: inherit; }"),
    ('pins-files-show-through', 'tidy', PC, "z-index: 3; background-color: inherit; }", "z-index: 3; }"),
    ('pins-tabs-show-through', 'tidy', PC, "z-index: 6; background-color: inherit; }", "z-index: 6; }"),
    ('pins-ground-not-handed-down', 'tidy', PC, "#journalTabFiles,\n.jf-body,\n.jf-live { background-color: inherit; }", ".jf-body,\n.jf-live { background-color: inherit; }"),
    ('pins-move-as-they-are-pinned', 'tidy', PC, ".jf-body.is-bars-pinned .jf-bars { position: sticky;", ".jf-body.is-bars-pinned .jf-bars { padding-top: 7px; position: sticky;"),
    ('pins-gap', 'tidy', PJ, "h = tabs ? Math.floor(h + 0.02) : 0;", "h = tabs ? Math.floor(h + 2) : 0;"),
    ('pins-zoom-forgotten', 'tidy', PJ, "function flPinZoom(b) { return window.pnbZoomOf ? window.pnbZoomOf(b) : 1; }", "function flPinZoom(b) { return 1; }"),
    # ...the line under them
    ('line-not-as-one-scrolls', 'tidy', PJ, ".insertAfter('#journalTabHistory').children().on('scroll', flPinLine);", ".insertAfter('#journalTabHistory');"),
    ('line-not-in-another-view', 'tidy', PJ, "        b.scrollTop = _fl.at[v] || 0;\n        flPinLine();\n", "        b.scrollTop = _fl.at[v] || 0;\n"),
    ('line-under-both', 'tidy', PJ, "at(document.getElementById(v[2])).top < end - 1 && !both);", "at(document.getElementById(v[2])).top < end - 1);"),
    ('line-with-nothing-under-it', 'tidy', PJ, "'is-over', at(flUnderBars()).top < at(bars).bottom - 1);", "'is-over', both);"),
    ('line-not-by-a-note', 'tidy', PJ, "function flUnderBars() { return $('#jfBars').nextAll(':visible')[0] || document.getElementById('jfLiveList'); }", "function flUnderBars() { return document.getElementById('jfLiveList'); }"),
    ('line-by-a-note-that-is-not-there', 'tidy', PJ, "$('#jfBars').nextAll(':visible')[0]", "$('#jfBars').next()[0]"),
    ('line-tabs-with-nothing-under-them', 'tidy', PJ, "'is-over', at(document.getElementById(v[2])).top < end - 1 && !both);", "'is-over', !both);"),
    ('line-toolbar-further-down', 'tidy', PJ, " && $(b).hasClass('is-bars-pinned') && at(bars).top < end + 1;", " && $(b).hasClass('is-bars-pinned');"),
    ('line-toolbar-not-pinned', 'tidy', PJ, "_fl.view === 'live' && $(b).hasClass('is-bars-pinned') && at(bars)", "_fl.view === 'live' && at(bars)"),
    ('line-with-no-view-yet', 'tidy', PJ, "if (!v || !top || !bars || !top.offsetHeight) return;", "if (!top || !bars || !top.offsetHeight) return;"),
    ('line-not-drawn', 'tidy', PC, ".jf-top.is-over::after,\n.jf-bars.is-over::after { content: \"\";", ".jf-top.is-over::after,\n.jf-bars.is-over::after { content: none;"),
    # ...where another order or a search begins
    ('start-not-by-order', 'tidy', PJ, "_fl.sort = this.value; flPaintList(); flToStart(); });", "_fl.sort = this.value; flPaintList(); });"),
    ('start-not-by-search', 'tidy', PJ, "                flPaintList();\n                flToStart();\n", "                flPaintList();\n"),
    ('start-not-by-show', 'tidy', PJ, "            flPaintList();\n            flToStart();\n", "            flPaintList();\n"),
    ('start-by-whatever-is-drawn', 'tidy', PJ, "        flZipUi();\n        flGets();\n", "        flZipUi();\n        flToStart();\n        flGets();\n"),
    ('start-at-the-very-top', 'tidy', PJ, "b.scrollTop -= over / flPinZoom(b);", "b.scrollTop = 0;"),
    ('start-with-no-panel', 'tidy', PJ, "        if (!bars) return;   // the panel was closed", "        // the panel was closed"),
    ('start-zoom-forgotten', 'tidy', PJ, "b.scrollTop -= over / flPinZoom(b);", "b.scrollTop -= over;"),
    # ...what gets the keyboard's focus
    ('focus-behind-what-is-pinned', 'tidy', PC, ".jf-body { scroll-padding-top: calc(var(--jf-pad, 0px) + 12px); }", ""),
    ('focus-tabs-scroll', 'tidy', PC, ".jf-body.is-top-pinned > .jf-top :is(button, input),\n.jf-body.is-bars-pinned .jf-bars :is(", ".jf-body.is-bars-pinned .jf-bars :is("),
    ('focus-toolbar-scrolls', 'tidy', PC, ",\n.jf-body.is-bars-pinned .jf-bars :is(button, input, select) { scroll-margin:", " { scroll-margin:"),
    ('focus-toolbar-off-the-tabs', 'tidy', PC, "\n.jf-body.is-bars-pinned .jf-bars :is(button, input, select) { scroll-margin:", "\n.jf-body .jf-bars :is(button, input, select) { scroll-margin:"),
    ('focus-search-for-its-caret', 'tidy', PC, ".jf-body.is-bars-pinned:not(.is-paging):has(#jfFilter:focus) { scroll-padding-top: 0; }\n", ""),
    ('focus-search-behind-the-tabs', 'tidy', PC, ".jf-body.is-bars-pinned:not(.is-paging):has(#jfFilter:focus)", ".jf-body:not(.is-paging):has(#jfFilter:focus)"),
    ('focus-search-pages-too-far', 'tidy', PC, ".jf-body.is-bars-pinned:not(.is-paging):has(", ".jf-body.is-bars-pinned:has("),
    ('focus-search-page-keys-unheard', 'tidy', PJ, "$('#journalFilesBody').toggleClass('is-paging', /^Page(?:Up|Down)$/.test(e.key || ''));", ""),
    ('focus-search-paging-stays', 'tidy', PJ, "$(document).on('keydown focusout', '#jfFilter', function (e) { $('#journalFilesBody')", "$(document).on('keydown', '#jfFilter', function (e) { $('#journalFilesBody')"),
    # ---- the list on paper: which files, and what of them
    ('print-private-too', 'tidy', PJ, "function flPrintRows(rows) { return rows.filter(function (r) { return !r.priv; }); }", "function flPrintRows(rows) { return rows; }"),
    ('print-private-unsaid', 'tidy', PJ, "        if (n < c.rows.length) t += '. Files in private threads are not printed';\n", ""),
    ('print-what-shows', 'tidy', PJ, "        var c = flChosen(), rep = $('#mainReportTitle')", "        var c = flChosen(); c.rows = c.rows.slice(0, _fl.shown); var rep = $('#mainReportTitle')"),
    ('print-all-whatever-is-picked', 'tidy', PJ, "        var c = flChosen(), rep = $('#mainReportTitle')", "        var c = { rows: flSorted(), how: 'all' }, rep = $('#mainReportTitle')"),
    ('print-off-stays-on', 'tidy', PJ, "$(b).attr({ title: t, 'aria-label': t }).prop('disabled', !n);", "$(b).attr({ title: t, 'aria-label': t }).prop('disabled', false);"),
    ('print-unnamed', 'tidy', PJ, "$(b).attr({ title: t, 'aria-label': t }).prop('disabled', !n);", "$(b).attr({ title: t }).prop('disabled', !n);"),
    ('print-picked-unsaid', 'tidy', PJ, "c.how === 'sel' ? 'Print a list of the ' + k + ' selected' : ", ""),
    ('print-button-takes-the-focus-along', 'tidy', PJ, "        if (had && !n) flZipFocus();\n", ""),
    ('print-button-with-the-lists', 'tidy', PC, ".jf-body .jf-out > #jfPrintBtn.jf-btn { flex: 0 0 32px;", ".jf-body .jf-out > #jfPrintBtn.jf-btn { flex: 1 1 32px;"),
    ('print-button-alone-on-a-line', 'tidy', PC, ".jf-out { display: inline-flex; gap: 8px; }", ".jf-out { display: contents; }"),
    ('print-button-breaks-the-line-early', 'tidy', PC, ".jf-toolbar > .jf-filter { flex: 1 1 140px; }", ".jf-toolbar > .jf-filter { flex: 1 1 150px; }"),
    ('print-search-shares-its-line-on-a-phone', 'rows', PC, "    .jf-toolbar > .jf-filter { flex: 1 1 calc(100% - 40px); }\n", ""),
    ('print-short-of-the-end-on-a-phone', 'rows', PC, "    .jf-out, #jfZipBtn { flex: 1 1 auto; }", "    #jfZipBtn { flex: 1 1 auto; }"),
    ('print-name-as-markup', 'tidy', PJ, "return '<b>' + esc(r.n.ATTACH_NAME).replace(", "return '<b>' + String(r.n.ATTACH_NAME).replace("),
    ('print-by-you', 'tidy', PJ, "var by = m && +m.v > 1 && m.up ? flNameOf(m.up) :", "var by = m && +m.v > 1 && m.up ? flName(m.up) :"),
    ('print-by-the-first', 'tidy', PJ, "var by = m && +m.v > 1 && m.up ? flNameOf(m.up) :", "var by ="),
    ('print-version-unsaid', 'tidy', PJ, "(m && +m.v > 1 ? ', version\\u00a0' + (+m.v) : '')", "''"),
    ('print-expired-unsaid', 'tidy', PJ, "(flExpKind(m.e) === 'expired' ? ' (expired)' : '')", "''"),
    ('print-ended-unsaid', 'tidy', PJ, "+ (flKeepOver(m) ? ' (ended)' : '') : ''; }],", "+ '' : ''; }],"),
    ('print-permanently-a-date', 'tidy', PJ, "(m.k === FL_FOREVER ? 'permanently' : day(m.k))", "day(m.k)"),
    ('print-type-without-group', 'tidy', PJ, "esc($('<i>').html(flTypeBadge(m.g, m.t)).text())", "esc(m.t)"),
    ('print-row-with-its-sign', 'tidy', PJ, ".text().replace(/\\s+/g, ' ').replace(/^\\S /, '');", ".text().replace(/\\s+/g, ' ');"),
    ('print-row-whole-text', 'tidy', PJ, "return flCut(v, 80); }).join(", "return v; }).join("),
    ('print-row-cut-as-one', 'tidy', PJ, "flCut(s.split(' \\u00b7 ').map(function (v) { return flCut(v, 80); }).join(' \\u00b7 '), 250);", "flCut(s, 250);"),
    ('print-row-never-ends', 'tidy', PJ, ".join(' \\u00b7 '), 250);", ".join(' \\u00b7 '), 9999);"),
    ('print-row-with-its-blanks', 'tidy', PJ, ".text().replace(/\\s+/g, ' ').replace(/^\\S /, '');", ".text().replace(/^\\S\\s+/, '');"),
    ('print-empty-columns', 'tidy', PJ, "        cols = cols.filter(function (x) { return x.cells.join('') !== ''; });", ""),
    ('print-breaks-anywhere', 'tidy', PJ, "esc(String(t).replace(/ /g, '\\u00a0'));", "esc(String(t));"),
    ('print-name-in-one-piece', 'tidy', PJ, ".replace(/[_-]+/g, '$&<wbr>')", ""),
    ('print-picked-unsaid-on-it', 'tidy', PJ, "(n < all && c.how === 'sel' ? ' (the ones selected)' : '')", "''"),
    ('print-of-how-many-unsaid', 'tidy', PJ, "(n < all ? n + ' of ' + all : n)", "n"),
    ('print-show-unsaid', 'tidy', PJ, "        if (c.how === 'shown' && _fl.show) why.push(", "        if (false) why.push("),
    ('print-search-unsaid', 'tidy', PJ, "        if (c.how === 'shown' && q) why.push(", "        if (false) why.push("),
    ('print-order-unsaid', 'tidy', PJ, "esc($('#jfSort option:selected').text()) + ' \\u00b7 Printed '", "' \\u00b7 Printed '"),
    ('print-always-upright', 'tidy', PJ, "(cols.length > 5 ? 'landscape' : 'portrait')", "'portrait'"),
    ('print-always-on-its-side', 'tidy', PJ, "(cols.length > 5 ? 'landscape' : 'portrait')", "'landscape'"),
    ('print-rows-cut-in-two', 'tidy', PJ, " tr { break-inside: avoid; }'", "'"),
    ('print-headings-plain', 'tidy', PJ, "'<th scope=\"col\"'", "'<th'"),
    ('print-on-an-iphone', 'tidy', PJ, "function flPrints() { return !(/^Apple/.test(navigator.vendor || '') && navigator.maxTouchPoints > 1); }", "function flPrints() { return true; }"),
    ('print-not-on-a-mac', 'tidy', PJ, "/^Apple/.test(navigator.vendor || '') && navigator.maxTouchPoints > 1", "/^Apple/.test(navigator.vendor || '')"),
    ('print-not-on-touch-screens', 'tidy', PJ, "/^Apple/.test(navigator.vendor || '') && navigator.maxTouchPoints > 1", "navigator.maxTouchPoints > 1"),
    # ...the frame
    ('print-as-the-page', 'tidy', PJ, "                document.title = name;", "                document.title = document.title;"),
    ('print-name-stays', 'tidy', PJ, "                document.title = was;\n", ""),
    ('print-in-the-load-event', 'tidy', PJ, "            setTimeout(function () {   // not in the load event itself", "            (function (go) { go(); })(function () {   // not in the load event itself"),
    ('print-one-that-is-gone', 'tidy', PJ, "                if (!f.isConnected) return;   // pressed again meanwhile: that one prints\n", ""),
    ('print-frames-pile-up', 'tidy', PJ, "        flPrintDone();\n        f.id = 'jfPrintFrame';", "        f.id = 'jfPrintFrame';"),
    ('print-frame-stays-for-the-mouse', 'tidy', PJ, "        document.addEventListener('pointerdown', flPrintDone, true);", "        "),
    ('print-frame-stays-for-the-keys', 'tidy', PJ, "        document.addEventListener('keydown', flPrintDone, true);\n", ""),
    ('print-frame-not-laid-out', 'tidy', PJ, "f.style.cssText = 'position: fixed; left: -12000px;", "f.style.cssText = 'display: none; left: -12000px;"),
    ('print-frame-read-out', 'tidy', PJ, "        f.setAttribute('aria-hidden', 'true');\n        f.style.cssText = 'position: fixed; left: -12000px;", "        f.style.cssText = 'position: fixed; left: -12000px;"),
    ('print-frame-in-the-tab-order', 'tidy', PJ, "        f.tabIndex = -1;\n        f.setAttribute('aria-hidden', 'true');\n        f.style.cssText = 'position: fixed; left: -12000px;", "        f.setAttribute('aria-hidden', 'true');\n        f.style.cssText = 'position: fixed; left: -12000px;"),
    ('print-refused-unsaid', 'tidy', PJ, "catch (x) { status('The list could not be printed from this browser.', 'warn'); }", "catch (x) { }"),
    ('print-no-title', 'tidy', PJ, "esc(rep || 'Report')", "esc(rep)"),
    # ---- a download on its way, in the panel's lists
    ('get-another-order', 'tidy', PJ, "        flZipUi();\n        flGets();\n", "        flZipUi();\n"),
    ('get-deleted-drawn-anew', 'tidy', PJ, "        flViewSync();   // (2026-12-24, frows)\n        flGets();\n", "        flViewSync();   // (2026-12-24, frows)\n"),
    ('get-cancel-far-off', 'tidy', PC, ".jf-chipline > .journal-attach-stop.journal-attach-stop,", ".x > .journal-attach-stop.journal-attach-stop,"),
    ('get-large-cancel-late', 'tidy', MJ, "ms < (g.parts ? 600 : 2000)", "ms < 2000"),
    ('get-small-cancel-soon', 'tidy', MJ, "ms < (g.parts ? 600 : 2000)", "ms < 600"),
    ('get-looked-at-seldom', 'tidy', MJ, "setInterval(_jGetsPaint, 150)", "setInterval(_jGetsPaint, 1000)"),
    # ---- ...its chip
    ('stop-at-once', 'stops', MJ, "ms < (g.parts ? 600 : 2000)", "ms < 0"),
    ('stop-never', 'stops', MJ, "if (!_jGetsT) _jGetsT = setInterval(_jGetsPaint, 150);", ""),
    ('stop-nothing', 'stops', MJ, "            g.ctl.abort();\n", ""),
    ('stop-unheard-one', 'stops', MJ, "redirect: 'manual', signal: sig, headers: {", "redirect: 'manual', headers: {"),
    ('stop-unheard-parts', 'stops', MJ, "cache: 'no-store', headers: h, signal: sig })", "cache: 'no-store', headers: h })"),
    ('stop-between-two-tries', 'stops', MJ, "                if (sig && sig.aborted) return Promise.reject(stop('cancelled'));", "                "),
    ('stop-said-as-a-failure', 'stops', MJ, "if (!g.off) _journalChipSay(", "_journalChipSay("),
    ('stop-as-it-is-checked', 'stops', MJ, "                        if (g.off) return;   // cancelled while it was looked at\n", ""),
    ('stop-ends-the-next-one', 'stops', MJ, "            if (_jGets[g.href] !== g) return;", ""),
    ('stop-focus-lost', 'stops', MJ, "                if (c.b === document.activeElement) c.a.focus({ preventScroll: true });\n", ""),
    ('stop-button-stays', 'stops', MJ, "                if (c.b.parentNode) c.b.parentNode.removeChild(c.b);\n", ""),
    ('stop-unnamed', 'stops', MJ, "b.setAttribute('aria-label', 'Cancel the download of ' + g.name);", ""),
    ('stop-old-browser', 'stops', MJ, "typeof window.AbortController === 'function' ? new AbortController() : null", "new AbortController()"),
    ('stop-submits', 'stops', MJ, "                    b.type = 'button';\n                    b.className = 'journal-attach-stop';", "                    b.className = 'journal-attach-stop';"),
    ('get-asked-for-twice', 'stops', MJ, "            if (_jGets[href]) return;   // on its way already\n", ""),
    ('get-only-its-own-chip', 'stops', MJ, "            Object.keys(_jGets).forEach(function (href) {\n                var g = _jGets[href],", "            Object.keys(_jGets).forEach(function (href) {\n                if (_jGets[href].chips.length) return;\n                var g = _jGets[href],"),
    ('get-counted-stays', 'stops', MJ, "c.a.classList.remove('is-loading', 'is-counted');", "c.a.classList.remove('is-loading');"),
    ('get-two-words', 'stops', MC, ".journal-attach-chip.is-counted::after { content: none; }", ""),
    ('stop-look-tall', 'stops', MC, "    margin: 0 0 0 6px;\n    padding: 1px 8px;", "    margin: 0 0 0 6px;\n    padding: 7px 8px;"),
    ('stop-look-at-the-chip', 'stops', MC, "    margin: 0 0 0 6px;\n    padding: 1px 8px;", "    margin: 0;\n    padding: 1px 8px;"),
    ('stop-look-low', 'stops', MC, "    vertical-align: 3px;", "    vertical-align: -4px;"),
    # ---- what was said of the note box's file
    ('said-stays-by-another', 'forms', PJ, "        $(document).on('change', '#journalComposer .journal-attach-input', fileSaidGone);   // (2026-12-27, ftidy)\n", ""),
    ('said-stays-without-it', 'forms', PJ, "        $(document).on('click', '#journalComposer .journal-attach-clear', fileSaidGone);\n", ""),
    ('said-since-goes', 'forms', PJ, "if (_fileSaid && $('#journalStatusLine').html() === _fileSaid) status('');", "if (_fileSaid) status('');"),
    ('said-refused-stays', 'forms', PJ, "esc(no), 'error'); fileSaid(); return; }", "esc(no), 'error'); return; }"),
    ('said-half-day-stays', 'forms', PJ, "'warn'); fileSaid(); flDay().enter(wrong.el);", "'warn'); flDay().enter(wrong.el);"),
    ('said-cancelled-stays', 'forms', PJ, "                fileSaid();\n                _sentBack = null;", "                _sentBack = null;"),
    ('said-type-stays', 'forms', PJ, "                if (here) fileSaid();\n", ""),
    ('said-by-the-server-stays', 'forms', PJ, "            if (file && here && P.journalFileRefused && P.journalFileRefused(xhr)) fileSaid();\n", ""),
    ('said-of-the-note-goes', 'forms', MJ, "return c === 'file' || c === 'upload' || c === 'doc_type' || (!c && (s === 400 || s === 413));", "return true;"),
    ('said-changed-since-stays', 'forms', MJ, "return c === 'file' || c === 'upload' ||", "return c === 'upload' ||"),
    ('said-any-400-goes', 'forms', MJ, "(!c && (s === 400 || s === 413));", "s === 400 || s === 413;"),
    ('said-too-large-stays', 'forms', MJ, "(!c && (s === 400 || s === 413));", "(!c && s === 400);"),
    ('said-send-again-stays', 'forms', MJ, "return c === 'file' || c === 'upload' || c === 'doc_type' ||", "return c === 'file' || c === 'doc_type' ||"),
    ('said-full-by-its-size', 'sending', MJ, "/^(?:cap|nofiles)$/.test(((x && x.responseJSON) || {}).code) ? x.responseJSON.code : '');", "'');"),
    ('said-any-code-of-the-server', 'sending', MJ, "/^(?:cap|nofiles)$/.test(((x && x.responseJSON) || {}).code) ? x.responseJSON.code : '');", "((x && x.responseJSON) || {}).code);"),
    # ---- the document types form: no lines round the cells of its table
    ('types-lines', 'tidy', PC, ".jf-types th, .jf-types td { border: 0; }", ""),
    # ---- the words
    ('words-types', 'doc', PJ, " A file on a note is never deleted by itself.</p>'", "</p>'"),
    ('words-told', 'doc', PJ, " Each hears only of files they can open.</p>'", "</p>'"),
    ('words-off-the-list', 'doc', PJ, "title=\"Take this type off the list: the files that have it keep it\"", "title=\"Take this type off the list\""),
]
def alone(m):   # one page in a browser of its own
    name, kind, rel, old, new = m; d = tempfile.mkdtemp(prefix='pnbtd_')
    try:
        for f in FILES:
            os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True); shutil.copyfile(os.path.join(F.APP, f), os.path.join(d, f))
        if old is not None:
            p = os.path.join(d, rel); b = open(p, 'rb').read()
            if b.count(b'\r\n') > b.count(b'\n') // 2: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            if b.count(old.encode('utf-8')) != 1: return {name: ('ANCHOR %d' % b.count(old.encode('utf-8')), '')}
            open(p, 'wb').write(b.replace(old.encode('utf-8'), new.encode('utf-8')))
        t = o = None
        for _ in range(3):
            o = subprocess.run([sys.executable, os.path.join(HERE, ONE[kind][0]), '--app', d] + ONE[kind][1:], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600).stdout
            t = re.findall(r'TOTAL pass=(\d+) fail=(\d+)', o)
            if t: break
        if not t: return {name: ('NO TOTAL', o[-200:])}
        bad = sum(int(x[1]) for x in t)
        return {name: ('KILLED', ' '.join(l.split('  ')[0][5:] for l in o.splitlines() if l.startswith('FAIL'))) if bad else ('SURVIVED', str(sum(int(x[0]) for x in t)))}
    finally: shutil.rmtree(d, ignore_errors=True)
def judged(ms): return F.judged(ms) if ms[0][1] == 'tidy' else alone(ms[0])
if __name__ == '__main__':
    print('app: ' + F.APP, flush=True); names = F.args
    if '--anchors' in names:
        bad = 0
        for name, kind, rel, old, new in M:
            c = open(os.path.join(F.APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-34s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M))); sys.exit(1 if bad else 0)
    todo = [m for m in M if not names or m[0] in names or m[1] in names]; kinds = sorted(set(m[1] for m in todo)); k = 0
    with cf.ThreadPoolExecutor(F.LANES) as ex:
        for res in ex.map(judged, [[(x, x, '', None, None)] for x in kinds]):
            for kind, (v, n) in res.items():
                if v != 'SURVIVED': print('CONTROL (%s) is not GREEN: %s %s - nothing judged' % (kind, v, n[:300]), flush=True); os._exit(2)
                print('control %s GREEN (%s checks)' % (kind, n), flush=True)
        many = [m for m in todo if m[1] == 'tidy']
        for res in ex.map(judged, [many[i:i + F.BATCH] for i in range(0, len(many), F.BATCH)] + [[m] for m in todo if m[1] != 'tidy']):
            for name, (v, why) in res.items():
                k += v == 'KILLED'; print('%-34s %-9s %s' % (name, v, ' '.join(why.split()[:5])), flush=True)
    print('killed %d of %d' % (k, len(todo))); sys.exit(0 if k == len(todo) else 1)

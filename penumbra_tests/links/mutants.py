# The links suite's breakages: one part of the fix undone at a time, and the checks that must then be red.
# A check is 'case.check' (cases.py), or 'server: NAME' (test_links.php prints FAIL and a line with that name). 'case.ran' and
# 'case.noErrors' count only where they are named here: the page never ended, or ended in an alert.
import re
MUTANTS = {}
M, C, S, K, L, A = 'js/main.js', 'js/penumbra_calc.js', 'js/search_builder.js', 'js/penumbra_cards.js', 'penumbra_link.php', 'penumbra_api.php'


def m(name, must, *edits):
    """edits: (old, new) in main.js, or (file, old, new)"""
    assert name not in MUTANTS, name
    MUTANTS[name] = ([e if len(e) == 3 else (M,) + e for e in edits], re.split(r', (?=server: |[\w-]+[.])', must))


# ---- 1, 18. names ----------------------------------------------------------------------------------------------------------------
m('names-off', 'name-case.used, name-case.sent, name-sep.used, name-typo.why, many-list.both', ("if (_ppPass !== 'test') { try { _pnbLinkPrompts(query); }", 'if (false) { try { _pnbLinkPrompts(query); }'))
m('names-flat', 'name-flat.used', (' || byFlat[_pnbLinkNameFlat(bare)] || null);', ' || null);'))
m('names-code', 'name-code.quiet', ('if (!dash && !reads[p.k] && !_PNB_LINK_QUIET.test(p.k)', 'if (!dash && !_PNB_LINK_QUIET.test(p.k)'))
m('names-quiet', 'name-quiet.quiet', (' && !_PNB_LINK_QUIET.test(p.k) && ', ' && '))
m('names-stamp', 'name-stamp.quiet', (" && !_PNB_LINK_STAMP.test(p.k + '=' + p.v) && ", ' && '))
m('names-stampany', 'name-short.why', ('|nocache|cachebust)=\\d{9,}$/i;', '|nocache|cachebust)=.*$/i;'))
m('names-near', 'name-typo.why', ('near = _pnbLinkClosest(p.k, names), why,', 'near = null, why,'))
m('names-word', 'name-own.why', ("_PNB_LINK_WORDS = { filter: 'search',", "_PNB_LINK_WORDS = { filter: 'sort',"))
m('names-list', 'name-list.why', ("else if (shown.length) why += ' Its prompts: '", "else if (false) why += ' Its prompts: '"))
m('names-amp', 'name-bareamp.why', ("if (p.raw.indexOf('=') < 0) why +=", 'if (false) why +='))
m('many-first', 'many-list.both, many-list.sent, many-form.both', ("if (exact[o.name].type === 'multi-select') {", 'if (false) {'))
m('many-silent', 'many-one.why', ('if (!dash && got.some(function (g) { return g.p.v !== got[0].p.v; })) {', 'if (false) {'))
m('many-own', 'many-own.why', ('(window.pnbLinkTwice || []).forEach(', '[].forEach('))

# ---- 10. a link's answer is for the visit ----------------------------------------------------------------------------------------------
m('visit-store', 'visit.untouched, visit.after, visit-first.nothing, visit-first.after',
  ('else _pnbLinkAnswers[storageKey] = { s: JSON.stringify(dataToSave), n: parsedPrompt.name, f: parsedPrompt.forcedefault !== null };', 'else localStorage.setItem(storageKey, JSON.stringify(dataToSave));'))
m('visit-own', 'visit.link', ('const existingStoredStr = _pnbViewLink ? _pnbPromptStored(storageKey) : localStorage.getItem(storageKey);', 'const existingStoredStr = null;'))
m('visit-button', 'visit.link, visit-first.link, visit-two.two', ('        _pnbLinkKeepButton();   // (2026-12-07, linkfix #10)\n', ''))
m('visit-keep-frame', 'visit-frame.none', ("var n = document.body.classList.contains('embed-view') ? 0 : _pnbLinkKeepable().length", 'var n = _pnbLinkKeepable().length'))
m('visit-keep-same', 'visit-same.link', ('&& (mine === null || _pnbAnswerKey(JSON.parse(mine)) !== _pnbAnswerKey(o));', ';'))
m('visit-keep-nosave', 'visit-nosave.none', ('return !!o && !o.nosave && ', 'return !!o && '))
m('visit-keep-forced', 'visit-forced.none', (' && !_pnbLinkAnswers[k].f && ', ' && '))
m('visit-keep-addr', 'visit-keep.keep, visit-two.keep', ('            _pnbUnlockUrlAnswer(a.n);   // it is theirs now', '            // it is theirs now'))
m('visit-cancel', 'visit-cancel.cancel', ('                    _pcBack();   // (promptfix #2)\n', ''))
m('visit-swap', 'visit-cancel.back', ('_pnbPromptSwap(storageKey, JSON.stringify(data));', ';'))
m('visit-skip', 'visit-skip.untouched, visit-skip.after', ('_pnbPromptSkip(storageKey, parsedPrompt.name, urlParams);', '_pnbPromptRemove(storageKey);'))
m('visit-tip', 'visit.link', ("'Sciences', as its own chip reads, not its code\n", "'Sciences', as its own chip reads, not its code\n                            storedData.savedUserDisplay = '';\n"))

# ---- 11, 9. answers checked -------------------------------------------------------------------------------------------------------------
m('ans-label', 'ans-label.value, ans-label.sent, ans-yes-label.value', ("var ways = [[trim, 'value'], [low, 'value'], [trim, 'display'], [low, 'display']];", "var ways = [[trim, 'value'], [low, 'value']];"))
m('ans-any', 'ans-bad.asked, ans-frame.error, ans-hidden.error, ans-yes-bad.asked, ans-forced.default', ("if (t === '' || !list.length) return v;", 'return v;'))
m('ans-error', 'ans-bad.asked, ans-union.once, date-bad.asked', ('if (!_mayAsk) throw eVlBad;', 'if (!_pnbViewLink || !showPrompts) throw eVlBad;'))
m('ans-frame', 'ans-frame.error', ("(!!_pnbViewLink || (!_inFrame && (", '(!!_pnbViewLink || (true && ('))
m('ans-hidden', 'ans-hidden.error', ('&& (!parsedPrompt.hidden || parsedPrompt.forcedefault !== null)));', '));'))
m('ans-pick', 'ans-part.asked', ('if (bad) { if (multi && picks.length) cfg.linkPick = picks.map(function (p) { return p.value; }); throw bad; }', 'if (bad) throw bad;'))
m('ans-union', 'ans-union.once', ('urlParams.delete(parsedPrompt.name);   // (linkfix #11)', '// (linkfix #11)'))
m('ans-own', 'ans-bad-own.cancel', ('if (userInput === null && parsedPrompt.linkNote) userInput = _pnbLinkOwnAnswer(storageKey, parsedPrompt);', ';'))
m('ans-note', 'ans-bad.asked, ans-part.asked', ("return cfg.linkNote ? '<div", "return false ? '<div"))
m('ans-forced', 'ans-forced-hidden.why', ('if (!_pnbViewLink && parsedPrompt.forcedefault !== null && !parsedPrompt.linkAsk) {', 'if (false) {'))
m('ans-words', 'ans-yes.value, ans-yes.sent', (r"if (/^(?:y|yes|true|on)$/i.test(t)) return String(list[0].value);", 'if (false) return 0;'))
m('ans-address', 'ans-label.value, date-iso.picker', ('if (asText !== urlValue) _pnbLinkFix(parsedPrompt.name, asText);', ''))
m('date-iso', 'date-iso.picker, date-iso.sent', ("if (d) return { text: how.shape === 'date' ? _pnbDateWritten(t) : v, rule:", 'if (d) return { text: v, rule:'))
m('date-bad', 'date-bad.asked, date-none.asked', ("const dateRead = (parsedPrompt.type === 'date') ? _pnbLinkDate(parsedPrompt, urlValue) : null;", 'const dateRead = null;'))

# ---- 2. what a save takes -----------------------------------------------------------------------------------------------------------------
m('save-all', 'save-link.listed, save-link.save, save-copy.save, save-mine.save, save-cards.save', ('_pnbSaveChgLinkNow = _pnbScLinkSync(stateObject);', '_pnbSaveChgLinkNow = {};'))
m('save-limit', 'save-link.save, save-copy.save', ('if (lim !== null && st.noLimit === !lim) out.noLimit = true;', ''))
m('save-rows', 'save-link.save', ('if (rows && String(st.rowsPerPage) === rows) out.rowsPerPage = true;', ''))
m('save-height', 'save-link.save', ('if (u.rowheight !== null && st.rowExpandDefault === u.rowheight) out.rowExpandDefault = true;', ''))
m('save-sort', 'save-link.save', ('&& sig(sort.criteria) === sig(st.sortCriteria)) out.sortCriteria = true;', '&& false) out.sortCriteria = true;'))
m('save-cards', 'save-cards.listed, save-cards.save', ("out['viewOptions.cards'] = true;", ';'))
m('save-copy', 'save-copy.save', ("var off = String(shortId || '') === base.id ? _pnbSaveChgOff : _pnbViewLink ? {} : _pnbSaveChgLinkNow;", "var off = String(shortId || '') === base.id ? _pnbSaveChgOff : {};"))
m('save-tick', 'save-open.listed, save-open.save', ('            _pnbSaveChgLink[k] = 2;   // (2026-12-07, linkfix #2) theirs from now on\n', ''))
m('save-mine', 'save-open.listed, save-open.save', ('if (_pnbSaveChgLink[k] !== 1 || now[k]) return;', 'return;'))
m('save-badge', 'save-link.listed, save-cards.listed', (": r.link ? '<span class=\"pnb-sc-mine\"", ": false ? '<span class=\"pnb-sc-mine\""))
m('save-limit-tick', 'save-link.listed', ("var t = (r.g === 'look' || r.link) && !!r.key", "var t = r.g === 'look' && !!r.key"))
m('save-calcoff', 'save-calcoff.refused', ('const _pnbCalcOffWhy = _pnbSaveCalcOff(shortId);', "const _pnbCalcOffWhy = '';"))
m('save-calc', 'save-calc.listed, save-calc.save', (C, "link = d.src === 'url' || view;", 'link = view;'))

# ---- 3, 4, 13, 17. downloads -----------------------------------------------------------------------------------------------------------------
m('dl-limit', 'dl-limit.said, dl-limit-editor.said, dl-limit-link.said', ('var _said = _pnbDlNotes(_pnbDlLimitNote());', "var _said = _pnbDlNotes('');"))
m('dl-closes', 'dl-limit.stays', ('if (_said) return;   // (linkfix #3)', '// (linkfix #3)'))
m('dl-part', 'dl-limit-part.said', ("var part = $('#pivot-output-container').is(':visible') || $.trim($('#tableSearch').val()) !== '';", 'var part = false;'))
m('dl-way', 'dl-limit-link.said, dl-limit-link.way', ("if (st && st.noLimit === true && _penumbraRowLimitOverride() === true) return 'link';", "if (false) return 'link';"))
m('dl-nolimit', 'dl-nolimit.quiet', ("return liveQueryRowCount === 200 && $b.hasClass('is-active') && !$b.hasClass('is-overridden') && !isViewingSnapshot", 'return liveQueryRowCount === 200 && !isViewingSnapshot'))
m('dl-fewer', 'dl-fewer.quiet', ("return liveQueryRowCount === 200 && $b.hasClass('is-active')", "return $b.hasClass('is-active')"))
m('dl-formats', 'dl-myformat.file', ('|| _pnbDlKey || _pnbAsOfKey(); }', '|| _pnbAsOfKey(); }'))
m('dl-calc', 'dl-mycalc.file', (C, '|| !!(window._pnbDownloadVisit && window._pnbDownloadVisit()); }', '; }'))
m('dl-pins', 'dl-mypin.rows, dl-mygroup.flat', ('function _pnbNoPins() { return !!_pnbViewLink || !!_penumbraUrlOverrides.download || ', 'function _pnbNoPins() { return !!_pnbViewLink || '))
m('fs-pins', 'fs-mypin.rows', (' || _penumbraUrlOverrides.fullscreen === true; }\n    window._pnbNoPins', '; }\n    window._pnbNoPins'))
m('dl-off', 'dl-off.refused, dl-off-noadm.refused', ('if (_penumbraUrlOverrides.download && (!penumbra_vars.isAdmin || isNoAdmView) && decodedState.viewOptions && decodedState.viewOptions.hideExport) {', 'if (false) {'))
m('dl-off-noadm', 'dl-off-grant.refused', ('if (_penumbraUrlOverrides.download && (!penumbra_vars.isAdmin || isNoAdmView) && ', 'if (_penumbraUrlOverrides.download && !penumbra_vars.isAdmin && '))
m('dl-off-editor', 'dl-off-editor.file', ('if (_penumbraUrlOverrides.download && (!penumbra_vars.isAdmin || isNoAdmView) && ', 'if (_penumbraUrlOverrides.download && '))
m('dl-error', 'dl-error.why, dl-none.why', ("if (!fired && !loadingVisible && !dataPresent && $('#errorBox').children().length) { fired = true; _pnbDlEnd(); return; }", ''))
# (2026-12-27, faultfix3) without the two noErrors: since dlempty a download with no rows is a file with the column headers, no longer an alert
m('dl-nomatch', 'dl-nomatch.why, dl-nocol.why', ("if ($('#pnbNoSearchMatches').is(':visible') || ($.trim($('#tableSearch').val()) !== '' && $('#pivot-output-container > .pnb-empty').is(':visible'))) {", 'if (false) {'))
m('dl-noid', 'dl-noid.ran', ("if (!(u.get('id') || '').trim() && !u.get('state')) {", "if (!u.has('id') && !u.has('state')) {"))
m('dl-signin', 'dl-signin.after', ('if (signIn && !promptOpen) {', 'if (false) {'))
m('dl-notes', 'dl-notes.said', ('if (n) _pnbDlSaid.push(n);', ''))
m('bld-limit', 'bld-limit.warns, bld-limit-editor.warns, bld-limit-ask.warns', ('if (!snap && st.noLimit !== true && !own && (n === null', 'if (false && (n === null'))
m('bld-few', 'bld-few.quiet', ('(n === null || n >= SCHED_ROW_WARN_MIN_ROWS || prompts.length)', '(true)'))
m('bld-clean', 'bld-clean.quiet', ('if (!snap && st.noLimit !== true && !own && ', 'if (!snap && !own && '))
m('bld-off', 'bld-off.warns', ('if (st.viewOptions && st.viewOptions.hideExport) out.push(', 'if (false) out.push('))

# ---- 5, 8, 14. filter and sort -----------------------------------------------------------------------------------------------------------------
m('flt-plus', 'flt-plus.reader', (S, "return (new URLSearchParams(window.location.search).get('search') || '').trim();", r"return decodeURIComponent((/[?&]search=([^&]*)/.exec(window.location.search) || ['', ''])[1]).trim();"))
m('flt-again', 'flt-clear.run', ("return !!q && (!_pnbLinkSearchUsed || String($('#tableSearch').val() || '').trim() === q);", 'return !!q;'))
m('flt-fallback', 'flt-clear-pin.run', ("if (window._penumbraSearchPresets && !_penumbraUrlOverrides.search && !$('#tableSearch').val().trim()", "if (window._penumbraSearchPresets && !$('#tableSearch').val().trim()"))
m('flt-none', 'flt-none.said', ("} else if (preFilterMatchSet && !_psc && !$('#groupedResultsContainer').is(':visible')) {", '} else if (false) {'))
m('flt-lacks', 'flt-nocol.said, flt-nocol-typed.said', ('var lacks = _pnbSearchLacks(searchValue);', "var lacks = '';"))
m('flt-lacks-rows', 'flt-nocol-rows.why', ("return _lsLacks ? 'The filter in this link (<b>search</b>) names", "return false ? 'The filter in this link (<b>search</b>) names"))
m('srt-again', 'srt-own.run', ('if (_penumbraUrlOverrides.sort && !_pnbLinkSortUsed && !pendingPivotSettings', 'if (_penumbraUrlOverrides.sort && !pendingPivotSettings'))
m('srt-carry', 'srt-stay.run, srt-own.run', ('&& !isStateLoading && !_urlSortNow) {', '&& !isStateLoading && !_penumbraUrlOverrides.sort) {'))
m('srt-bad', 'srt-bad.own', ('if (_urlSort.clear || _urlSort.criteria.length) {', 'if (true) {'))
m('srt-silent', 'srt-bad.why, srt-part.why', ("return (no.length ? 'The <b>sort</b> in this link skipped column'", "return (false ? 'The <b>sort</b> in this link skipped column'"))
m('srt-group', 'srt-group.why', ('} else if (_penumbraUrlOverrides.sort && !_pnbLinkSortUsed && !_penumbraTablelessEmbed() && ', '} else if (false && '))

# ---- 7. full screen ---------------------------------------------------------------------------------------------------------------------------
m('fs-nocode', 'fs-nocode.ran', ('if (_penumbraUrlOverrides.fullscreen === true && !getSnippet().trim()) _pnbFsNothing();\n', '\n'))
m('fs-unfinished', 'fs-unfinished.ran', ('if (_autoloadEligible && !isLiveEdit) _pnbFsNothing(true);', ''))
m('fs-silent', 'fs-nocode.why, fs-text.why', ("_pnbLinkNote('fullscreen', 'fullscreen=true', ", 'void ('))
m('fs-pages', 'fs-pages.why, fs-pages-none.why', ('if (opts.linkPages) _pnbLinkPagesNote(', 'if (false) _pnbLinkPagesNote('))

# ---- 12. another report's snapshot ----------------------------------------------------------------------------------------------------------------
m('snap-stay', 'snap-other.moved, snap-pair.moved', ('if (!own || !here || own.toLowerCase() === here.toLowerCase()) return false;', 'return false;'))
m('snap-case', 'snap-case.stays', ('if (!own || !here || own.toLowerCase() === here.toLowerCase()) return false;', 'if (!own || !here || own === here) return false;'))
m('snap-silent', 'snap-other.why', ("            if (!mv) return;\n            sessionStorage.removeItem('pnb_snap_moved');", "            return;\n            sessionStorage.removeItem('pnb_snap_moved');"))
m('snap-pair', 'snap-pair.moved', ("return x === y ? x : '';", "return '';"))

# ---- 15. ?state= ------------------------------------------------------------------------------------------------------------------------------------
m('state-spaces', 'state-spaces.rows', ("decompressString(sharedState.replace(/ /g, '+'))", 'decompressString(sharedState)'))
m('state-cut', 'state-cut.said', ("                showQueryFeedback(pnbStateCard({ tone: 'warn', icon: 'unknown', role: 'alert',\n                    kicker: 'Not readable'", "                void (pnbStateCard({ tone: 'warn', icon: 'unknown', role: 'alert',\n                    kicker: 'Not readable'"))
m('state-denied', 'state-denied.said', ("errorMsg === 'Access Denied: No Report ID specified.' && new URLSearchParams(window.location.search).has('state')", 'false'))
# (2026-12-20, suitefix) linkhold (9cc0e05): the hold itself, and that only the reader's own click lets the link run
m('hold-none', 'state-ok.held, state-spaces.held, state-denied.held, state-saved.held', ('if (stateToLoad && !_pnbStateLocalSave && !_pnbLinkPlainTable(stateToLoad) && (stateToLoad.query || stateToLoad.encrypted)) _pnbLinkHold = true;', 'if (false) _pnbLinkHold = true;'))
m('hold-script', 'state-ok.script', ('            if (!(e.originalEvent && e.originalEvent.isTrusted)) return;\n            e.preventDefault();\n            _pnbLinkHold = false;', '            e.preventDefault();\n            _pnbLinkHold = false;'))

# ---- 20. values nothing knows -----------------------------------------------------------------------------------------------------------------------
m('val-rows', 'val-rows.why', ("if (has.length) _pnbLinkNote('rows', ", "if (false) _pnbLinkNote('rows', "))
m('val-theme', 'val-theme.used, val-theme-and.used', ('            id = penumbraNormalizeThemeId(t);\n', "            id = '';\n"))
m('val-theme-silent', 'val-theme-bad.why', ('if (!/^(?:report|inherit|none)$/.test(low)) {', 'if (false) {'))
m('val-theme-report', 'val-theme-own.quiet', ('if (!/^(?:report|inherit|none)$/.test(low)) {', 'if (true) {'))
m('val-density', 'val-density.used', ("return k.replace('-', '') === flat; })[0];", 'return k === d.toLowerCase(); })[0];'))
m('val-density-silent', 'val-density-bad.why', ("if (!hit) _pnbLinkNote('density', ", "if (false) _pnbLinkNote('density', "))
m('val-bool', 'val-height.why', ("_pnbLinkNote(name, _pnbLinkPart(name, u.get(name)), 'use ' + _pnbLinkOr(['true', 'false']) + '.');", ''))
m('val-cards', 'val-cards.why', ("chk('cards', /", "void ('cards', /"))
m('val-cardsize', 'val-cardsize.why', ("chk('cardsize', /", "void ('cardsize', /"))
m('val-snapview', 'val-snapview.why', ("chk('snapview', /", "void ('snapview', /"))
m('val-eview', 'val-eview.why', ("if (val('eview') !== '' && !u.has('embed')) ", 'if (false) '))
m('val-fspages', 'val-fspages.why', ('if (o.fspages && o.fullscreen !== true) ', 'if (false) '))
m('val-download', 'val-dl.why', ("if (u.has('download') && !o.download) ", 'if (false) '))
m('val-shade', 'val-shade.why', ("else _pnbLinkNote('shade:' + col, ", "else if (false) _pnbLinkNote('shade:' + col, "))
m('val-shade-col', 'val-shade-col.why', ('if (!cols.length || !row || _pnbViewLink) return;', 'return;'))
m('note-under', 'fs-pages.seen', ('css/main.css', '#action_overlay:has(.pnb-linknote) { z-index: 2147483647; }', ''))
m('note-level', 'fs-pages.seen', ('css/main.css', '    z-index: 2147483646;   /* above everything', '    z-index: 2147483647;   /* above everything'))   # (2026-12-16, uifast) always one below the top now: no :has() on body
m('note-early', 'val-calm.asked', ('if (_pnbLinkCalm < 4) return;', ''))
m('ask-prompt', 'val-calm.asked, dl-signin.after', ("function _pnbAskOpen() { return $('.modal-prompt-overlay').is(':visible') || ", 'function _pnbAskOpen() { return '))
m('ask-password', 'ask-box.waits, dl-box.waits', (" || $('#passwordPromptOverlay').is(':visible'); }", '; }'))
m('ask-note-all', 'cheap-note.cheap', ("var busy = $('#loadingOverlay').is(':visible') || _pnbAskOpen();\n        _pnbLinkCalm = busy", "var busy = $('#loadingOverlay').is(':visible') || $('.modal-prompt-overlay:visible, #passwordPromptOverlay:visible').length > 0;\n        _pnbLinkCalm = busy"))
m('ask-dl-all', 'cheap-dl.cheap', ('var promptOpen = _pnbAskOpen();', "var promptOpen = $('.modal-prompt-overlay:visible, #passwordPromptOverlay:visible').length > 0;"))
m('note-one', 'val-many.all', ("if (ns.length === 1) return ns[0][0] ?", 'if (ns.length) return ns[0][0] ?'))
m('tile-notes', 'tile.quiet', ('if (_pnbDashHosted() || _pnbReportMissing()) { _pnbLinkNotes = []; stop(); return; }', 'if (_pnbReportMissing()) { _pnbLinkNotes = []; stop(); return; }'))

# ---- the server's half --------------------------------------------------------------------------------------------------------------------------------
m('srv-amp', 'server: put right: amp, server: put right: amp prompt', (L, r"$cut = preg_replace('/^(?:amp(?:;|%3B))+/i', '', $rawName);", '$cut = $rawName;'))
m('srv-case', 'server: put right: case, server: request: $_GET', (L, '$key = strtolower(trim($name));', '$key = $name;'))
m('srv-token', 'server: put right: token', (L, "if ($key === 'token') {", 'if (false) {'))
m('srv-api', 'server: put right: json names only', (L, 'if ($key === null || $api) {', 'if ($key === null) {'))
m('srv-shade', 'server: put right: shade twice', (L, "if ($key !== 'calc' && $key !== 'shade') {", "if ($key !== 'calc') {"))
m('srv-scheduler', 'server: put right: scheduler', (L, "$n['openscheduler'] = 'openScheduler';", ''))
m('srv-value', 'server: put right: value with own name', (L, "|| ($eq === false && in_array(preg_replace('/' . $sp . '$/i', '', $bare), array('noheader', 'noadm', 'fullscreen', 'rowheight', 'rowlimit', 'deeplink', 'kiosk'), true));", '|| ($eq === false && isset($own[$name]));'))
m('srv-own-space', 'server: put right: own name, a space behind it', (L, '$isOwn = isset($own[$key]);', '$isOwn = isset($own[strtolower($name)]);'))
m('srv-switch', 'server: put right: noheader off', (L, "'noheader' => array(null, false),", ''))
m('srv-words', 'server: put right: cards on, server: put right: console off', (L, "|| $v === 'on') return true;", ') return true;'), (L, "|| $v === 'off') return false;", ') return false;'))
m('srv-twice', 'server: twice: twice, server: head: twice', (L, "if ($seen[$key] !== $val) $res['twice'][] = array($key, $seen[$key], $val);", ''))
m('srv-list', 'server: names: main.js, server: names: penumbra_tiles.js, server: names: shared_logic.php, server: help: the reserved names', (L, "'shade', 'kiosk', 'groupcap',", "'shade', 'kiosk',"))
m('srv-script', 'server: head: one script', (L, '$f = JSON_HEX_TAG | JSON_HEX_AMP', '$f = JSON_UNESCAPED_SLASHES | JSON_HEX_AMP'))
m('srv-late', 'server: index.php: first', ('index.php', 'penumbraLinkRequest();', ''))
m('srv-apilist', 'server: API list: form list', (A, 'if (isset($rep[$name])) return implode(', 'if (false) return implode('))
m('srv-apilabel', 'server: API answer: label, server: API answer: list', (A, 'foreach (array(0, 1) as $f) {', 'foreach (array(0) as $f) {'))
m('srv-apitwice', 'server: API repeated: the same twice', (A, '&& count(array_unique($vals)) > 1', '&& count($vals) > 1'))
m('srv-date', 'server: date: 2023-07-01 oracle date', ('shared_logic.php', "if ($fmt !== 'mssql' && strtolower(trim((string)$type)) === 'date' && ", 'if (false && '))
m('srv-date-mssql', 'server: date: 2023-07-01 mssql date', ('shared_logic.php', "if ($fmt !== 'mssql' && strtolower(trim((string)$type)) === 'date' && ", "if (strtolower(trim((string)$type)) === 'date' && "))
m('srv-asof', 'server: asof: "115x", server: asof: ""', ('index.php', '} elseif ($pnbAsOfAsked && $pnbAsOfId < 1) {', '} elseif (false) {'))
m('srv-asof-reader', 'server: asof: a reader, damaged', ('index.php', 'if ($pnbAsOfAsked && !$canEditLoadedReport) {', 'if ($pnbAsOfId > 0 && !$canEditLoadedReport) {'))
m('srv-help', 'server: help: a row for shade', ('help/topics/powerFeaturesHelpLightbox.php', '<code>shade</code></td>', '<code>shading</code></td>'))

# ---- what the two reviews found ----------------------------------------------------------------------------------------------------------
m('rev-kept', 'save-kept-grp.save', ('if (_pnbSaveChgLinkNow.sortCriteria) { if (Array.isArray(st.sortCriteria)', 'if (false) { if (Array.isArray(st.sortCriteria)'))
m('rev-oldcol', 'save-oldcol.save', ('            st.sortCriteria = _pnbStateSortByName(st.sortCriteria, at, -1).kept;\n', ''))
m('rev-switch', 'save-switch.listed, save-switch.save', ("bySize = view === 'cards' && !!rep.open && !!ask.size", 'bySize = !!ask.size'))
m('rev-viz', 'fs-myviz.chart', ('if (!window.PenumbraPresets || _pnbNoPins()) { return null; }', 'if (!window.PenumbraPresets || _pnbViewLink || _pnbDlKey) { return null; }'))
m('rev-calcapp', 'save-calcapp.refused', ("byLink ? 'Open the report without calc=off, then save.' : sent ? ", "byLink ? 'Open the report without calc=off, then save.' : true ? "))
m('rev-1955', 'date-1955.years, date-1955.sent', ("return (d.year() >= 1950 && d.year() < 1970) ? penumbraFormatRangeEnd(d).replace(/(\\d\\d)$/, '19$1') : penumbraFormatRangeEnd(d); }", 'return penumbraFormatRangeEnd(d); }'))
m('rev-min', 'date-min-hid.sent', ("                    if (parsedPrompt.type === 'date' && parsedPrompt.autofill) await resolvePromptDateRange(parsedPrompt, n => promptAnswers.has(n) ? promptAnswers.get(n) : null);\n", ''))
m('rev-review', 'visit-review.review', ("if (newPromptValues.get(storageKey) === 'DELETE_ME' && Object.keys(_pnbLinkAnswers)", "if (false && Object.keys(_pnbLinkAnswers)"))
m('rev-tile', 'name-tile.asked', ("var dash = /^dashboard\\s/i.test(String(_penumbraUrlOverrides.via || ''))", 'var dash = false'))
m('rev-quiet', 'name-quiet.quiet', ('/^(?:_|cb|scn|pv|', '/^(?:_|cb|'))
m('srv-space', 'server: API answer: yes/no: as given', (A, 'if (trim($raw) === $two[0][0] || trim($raw) === $two[1][0]) return $raw;', ''))
m('srv-space-label', 'server: API answer: yes/no: its space, by label', (A, 'trim(substr($params[$k], 0, $c)), substr($params[$k], $c + 1));', 'trim(substr($params[$k], 0, $c)));'))
m('rev-saved', 'state-saved.saved', ("if (oldId === newId && newId !== '__adhoc__') return 0;", 'if (oldId === newId) return 0;'))

import mutants_two   # round two's (linkfix3)

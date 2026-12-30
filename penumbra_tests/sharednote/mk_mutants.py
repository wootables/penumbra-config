import json, sys
# sharednote's browser mutants: each a single-point revert of the stage's main.js. "must": null = EXPLORE
# (print the red set); filled in from that run once each red set is read and makes sense.
out = sys.argv[1]
must = json.load(open(sys.argv[2], encoding='utf-8')) if len(sys.argv) > 2 else {}
M = {
    'nobase': ("                    body = { action: 'edit', note_id: run.id, note_text: text, base_text: base, mentions: mentions };",   # (2026-12-23, fsweep) the save's own id
               "                    body = { action: 'edit', note_id: run.id, note_text: text, mentions: mentions };", ['card', 'conflict', 'clear']),
    'render': ("            if (kind !== 'pivot' && kind !== 'chart' && sharedOn(rowKey)) return sharedViewHtml(rowKey);   // (sharednote) the one note\n", "", ['card', 'conflict', 'inline']),
    'flat': ("            if (sharedOn(nk)) {\n                var sn = sharedNoteIn(notes);\n", "            if (false) {\n                var sn = sharedNoteIn(notes);\n", ['export']),
    'preview': ("            if (sh) t = t.trim().replace(/\\s*[\\r\\n]+\\s*/g, ' · ');   // (sharednote) its lines apart on the one line\n", "", ['cell', 'card', 'blank']),
    'count': ("(n && !shared ? n : '')", "(n ? n : '')", ['cell', 'setup']),
    'conflict': ("                    box._snBase = cur ? String(cur.NOTE_TEXT == null ? '' : cur.NOTE_TEXT) : null;\n", "", ['conflict']),
    'esc': ("            if (sharedEscape()) return true;   // (sharednote) an edit open in the box: cancelled\n", "", ['cancel']),
    'savemode': ("        if (window._penumbraJournalNotesMode === 'shared') viewOptions.journalNotesMode = 'shared';\n", "", ['setup']),
    'restoremode': ("                window._penumbraJournalNotesMode = _jvo.journalNotesMode === 'shared' ? 'shared' : '';   // a Shared note (2026-11-01)\n", "",
                    ['cell', 'card', 'cancel', 'blank', 'mention', 'files', 'filesonly', 'paste', 'layout', 'smallcard', 'conflict', 'clear', 'export', 'setup', 'restore', 'inline', 'discussion']),   # (2026-12-23, fsweep) not the fs ones: their checks are mutants_fsweep_card.py's
    'draft': ("            if (keep && ta && (typed || left.length)) {\n", "            if (false) {\n", ['cancel', 'inline']),   # (2026-12-23, fsweep)
    # (sharedmention) the box without the mention field; the clock rule
    'mentionfield': ("                if (window.Penumbra.mentionField) {\n                    ta._mentionMf = window.Penumbra.mentionField(ta, {", "                if (false) {\n                    ta._mentionMf = window.Penumbra.mentionField(ta, {", ['mention']),
    'clock': ("                    var when = (cur && window.moment && moment(cur.CREATED_AT, 'YYYY-MM-DD HH:mm:ss').isAfter(moment())) ? 'just now' : fmtWhen(cur && cur.CREATED_AT);",
              "                    var when = fmtWhen(cur && cur.CREATED_AT);", ['mention']),
    'blankopen': ("                if (!sharedNoteOf(key) || _snDrafts[snDraftKey(key)]) sharedOpen(_snBox);", "                if (_snDrafts[snDraftKey(key)]) sharedOpen(_snBox);", ['blank', 'card']),
    'compose': ("                if (panel && panel.classList.contains('pnb-sharednote')) return !!sharedOpen(sharedEditWhere(panel), text || '');   // (sharednote; sharedcard: a small card's in its details)\n", "", ['inline']),
    # (sharedcard, 2026-11-01) a small card's Edit edits in its details window
    'smallcard': ("            if (!/^(compact|standard)$/.test(String(C.size() || 'standard'))) return box;", "            if (!/^$/.test(String(C.size() || 'standard'))) return box;", ['smallcard']),
    'needsnotes': ("            if (last) { window._penumbraJournalRowNotes = false; window._penumbraJournalNotesFirstOff = false; }",   # (2026-12-28, ncols) x on the last Notes column takes it off the report, and its type with it
                   "            if (last) window._penumbraJournalNotesFirstOff = false;", ['setup']),
    # (sharedfiles, 2026-11-01) files on a Shared note; the composers' row. A 4th element names the file: 'css' main.css,
    # 'cardscss' penumbra_cards.css (default: main.js)
    'filesdrop': ("            if (zone.input && zone.input.classList.contains('pnb-sharednote-files')) { sharedAddFiles(sharedBox(zone.input), files); return; }\n", "", ['paste']),
    'pastewrap': ("            if (!$wrap.length) $wrap = $(noteEl).closest('.pnb-sharednote-edit');   // (sharedfiles) a Shared note's box\n", "", ['paste']),
    'replyparent': ("            if (rootId) fd.append('parent_id', rootId);\n", "", ['files', 'filesonly']),
    'firstfile': ("                        root = id || null;\n", "", ['filesonly']),
    'filesset': ("                + sharedFilesHtml(rowKey, n)\n", "", ['files', 'filesonly']),
    'cardgrid': (".journal-rownote-inline .journal-rownote-compose-actions { display: contents; }", ".journal-rownote-inline .journal-rownote-compose-actions { display: flex; }", ['layout'], 'cardscss'),
    'sharedrow': (".pnb-sharednote-row { display: flex; align-items: flex-end; gap: 8px; }", ".pnb-sharednote-row { display: block; }", ['files', 'layout'], 'css'),
}
o = {}
for k, v in M.items():
    a, b, scn = v[0], v[1], v[2]
    o[k] = {'edits': [[a, b] + ([v[3]] if len(v) > 3 else [])], 'must': must.get(k), 'scn': scn}
json.dump(o, open(out, 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
print(len(o), 'mutants')

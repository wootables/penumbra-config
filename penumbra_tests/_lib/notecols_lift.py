# (2026-12-28, ncols) js/main.js's own words on the report's Notes columns: which there are, a note's key and its two halves (the row, the
# column), how a column is named. For a page that lifts journal code by name: js(main_js) goes into that page's function, ahead of the rest.
# It is read from the page's window._penumbraJournal... settings, so a page that sets none of them has the one Notes column every report had.
# '' for a main.js from before there could be several.
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import pnblift
SETTINGS = ('penumbraNotesCut', 'penumbraNotesColsOf', 'penumbraNotesVo', 'penumbraNotesWhoNames')
KEYS = ('notesCols', 'notesColBy', 'noteSepAt', 'noteKeyOf', 'noteKeyRow', 'noteKeyCol', 'notesColId', 'notesColOf', 'notesSay', 'noteKeySay')
def js(mj, but=()):
    """but: names the page has already"""
    mj = mj.replace('\r\n', '\n')
    if 'function penumbraNotesColsOf(' not in mj: return ''
    def line(a):
        i = mj.find(a)
        if i < 0 or mj.find(a, i + 1) >= 0: raise SystemExit('RESULT: RED (js/main.js has "%s" %d times)' % (a.strip(), mj.count(a)))
        return mj[i:mj.index('\n', i)].strip() + '\n'
    return (line('    var PENUMBRA_NOTES_MAX = ') + line('        var NOTE_SEP = ') + "var NOTES_COL = '__JOURNAL_NOTES';\n"
            + '\n'.join(pnblift.find(mj, n, lang='js')['text'] for n in SETTINGS + KEYS if n not in but) + '\n')
def file(app): return js(open(os.path.join(app, 'js', 'main.js'), 'rb').read().replace(b'\0', b'').decode('utf-8', 'replace'))
if __name__ == '__main__': sys.stdout.buffer.write(file(sys.argv[1]).encode('utf-8'))

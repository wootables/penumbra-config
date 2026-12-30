# The page's own code in chakra: parser + evaluator (main.js), the journal's search columns (main.js) and the fields add-on.
import sys
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import h
STUB = r'''
var window = this; window.window = window;
var console = { log: print, warn: function () {}, error: print, debug: function () {} };
var _doc = { querySelectorAll: function () { return []; }, querySelector: function () { return null; }, getElementById: function () { return null; }, addEventListener: function () {},
  createElement: function () { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; }, body: { classList: { contains: function () { return false; }, add: function () {}, remove: function () {} } }, documentElement: { classList: { contains: function () { return false; } } }, contains: function () { return true; } };
var document = _doc;
var navigator = { userAgent: 'x', platform: 'Win32', onLine: true };
var localStorage = { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} };
window.addEventListener = function () {}; window.innerWidth = 1400; window.innerHeight = 900;
function setTimeout(f) { return 1; } function clearTimeout() {} function setInterval() { return 1; } function clearInterval() {}
var penumbra_vars = { currentUserKey: 'me' };
function jq() { var o = { length: 0 }; ['on','off','append','prepend','html','css','attr','prop','val','find','trigger','addClass','removeClass','toggleClass','hide','show','remove','each','children','closest','data','filter','text','first','last','eq','not','is','ready','one','focus','select','appendTo','insertAfter','parent','position','offset','outerWidth','outerHeight','scrollTop','scrollLeft','toggle','empty','replaceWith','removeAttr','map','get'].forEach(function (k) { o[k] = function () { return o; }; }); o.length = 0; return o; }
function $(x) { return jq(); }
$.trim = function (s) { return String(s == null ? '' : s).trim(); }; $.fn = {}; $.extend = function () { return Object.assign.apply(Object, arguments); };
$.Event = function () { return {}; }; $.each = function () {};
var jQuery = $;
function show_text() {}
var masterRowData = [];
'''
VARS = ['_REL_DATE_HINT', '_parseDateCache', '_parseDateCacheMax', '_couldBeDate', '_pnbIsoTRe', '_parseDateFormats', '_entityMap']
FNS = ['stripWrappingQuotePair', 'parseAccountingNumber', 'escapeRegex', 'decodeHtmlEntities', 'parseDate', 'penumbraFormatRangeEnd', 'resolveKeywordDate', 'resolveRelativeSearchDate', 'parseSearchDate',
       'penumbraParenNameMask', 'penumbraParenUnmask', 'penumbraSplitParenTokens', 'penumbraQueryLeaves', 'penumbraTrimLogicals', 'parseAdvancedQuery',
       '_pnbNestedKeys', '_pnbParseNested', 'repairTruncatedJson', 'getVirtualColumnsForRow', 'getStructuredVirtualData', 'buildVirtualColumnNames', '_pnbNestQualify', '_pnbNestedScan',
       'penumbraFlatSearchColumns', 'groupBucketSpec', 'groupDelimDef', 'pivotNormalizeBinEdges', 'pivotSplitBucketLabel', '_pnbCollBase', '_pnbCollNum', 'compareValues', 'getCustomSortComparator']
def src():
    out = [STUB]
    out.append(h.raw('js/moment.min.js').replace('\ufeff', ''))
    out.append(h.lift(VARS, kind='var').replace('const ', 'var '))
    out.append("var _pnbNestScanMemo = null; var _relDateCache = Object.create(null); var _relDateCacheDay = '';")
    out.append(h.lift(FNS))
    out.append(h.lines(86753, 87700).replace('window.penumbraFold = _pnbFold;', 'window.penumbraFold = _pnbFold;'))
    # the journal's own block
    j = ['window.Penumbra = window.Penumbra || {};', '(function () {',
         "var TOGGLE_COL_PREFIX = '__JOURNAL_TOGGLE__', WHO_BY_PREFIX = '__JOURNAL_BY__', WHO_ON_PREFIX = '__JOURNAL_ON__', FIELD_COL_PREFIX = '__JOURNAL_FIELD__', NOTES_COL = '__JOURNAL_NOTES', KEY_SEP = '\\u241F', MAX_OLD_LABELS = 10, _jSavedLabels = {};",
         'function toggleActive() { return true; }']
    import notecols_lift; j.append(notecols_lift.js(h.text('js/main.js')))   # (2026-12-28, ncols) which Notes columns the report has
    j.append(h.lift(['whoText', 'fieldsMod', 'activeFields', 'hasFields', 'keyCols', 'cleanKeyValue', 'rowKeyFromMap', 'mapIsPasted', 'ownMeta', 'oldLabelsOf']))
    if 'function whoKinds(' in h.text('js/main.js'):   # (2026-12-28, whowhen) each column's who and when, and the row notes' two
        j.append("var NOTES_WHO_KEY = '__notes', NOTES_WHO_NAME = { by: 'Last note by', on: 'Last note on' }; if (typeof rowNotesOf === 'undefined') { var rowNotesOf = function (k) { return (window._penumbraRowNotes || {})[k] || []; }; }")
        j.append(h.lift(['whoKinds', 'notesWhoKinds', 'whoCol', 'notesWhoMeta', 'noteIsPrivate', 'threadIsPrivate', 'noteRootId']))
    j.append(h.lines(149796, 150136))
    j.append('window.JT = { cols: journalSearchCols };')
    j.append('})();')
    j.append("""window.Penumbra.journalHost = { FIELD_COL_PREFIX: '__JOURNAL_FIELD__', KEY_SEP: '\\u241F', keyDirtyTip: '', reportId: function () { return 'r1'; }, keyCols: function () { return ['ID']; },
        keyDirty: function () { return false; }, rowKeyTooLong: function () { return false; }, rowKeyBlank: function () { return false; }, whoOn: function () { return true; }, syncWho: function () { }, failed: function () { return false; }, loadSeq: function () { return 1; },
        reload: function () { }, apply: function () { }, derived: function () { }, noteFlip: function () { }, resetSearchCols: function () { }, usedKeys: function () { return []; }, toggles: function () { return []; } };""")
    out.append('\n'.join(j))
    out.append(h.raw('js/penumbra_fields.js').replace('\ufeff', ''))
    out.append(r'''
window._penumbraJournalKeyColumns = ['ID']; window._penumbraJournalHidden = false;
function setRows(rows) { masterRowData = rows.map(function (o) { var m = new Map(); Object.keys(o).forEach(function (k) { m.set(k, o[k]); }); return m; }); }
// journal: defs + per-row values {fieldKey: {rowKey: value}} as the server's toggles answer brings them
function setJournal(defs, vals, who) { window._penumbraJournalFields = defs; window._penumbraJournalToggleWho = !!who; window.Penumbra.fields.reset && window.Penumbra.fields.reset();
  var f = {}; Object.keys(vals).forEach(function (fk) { f[fk] = {}; Object.keys(vals[fk]).forEach(function (rk) { var v = vals[fk][rk]; f[fk][rk] = (typeof v === 'string') ? { v: v, by: 'lee', at: '2026-12-01 09:00:00' } : v; }); });
  window.Penumbra.fields.onLoad({ field_ready: true, fields: f, parked: [] }, 5); }
function cols() { return penumbraFlatSearchColumns(masterRowData.length ? Array.from(masterRowData[0].keys()) : []); }
function show(p) { return p.map(function (c) { return c.type === 'logical' ? c.op : c.type === 'group' ? '(' + show(c.parts) + ')' : '[' + c.type + ' ' + (c.column !== undefined ? c.column : c.leftValue !== undefined ? c.leftValue : '') + ' ' + c.op + ' ' + c.value + ']'; }).join(' '); }
function search(q, cs) { cs = cs || cols(); var p = parseAdvancedQuery(q, cs); return masterRowData.filter(function (m) { return evaluateParsedQuery(m, p, cs, false); }).map(function (m) { return m.get('ID'); }).join(',') || '(none)'; }
function T(q, note) { print((q + '                                                                      ').substring(0, 62) + ' -> ' + search(q) + '      ' + show(parseAdvancedQuery(q, cols())) + (note ? '   ' + note : '')); }
''')
    return '\n'.join(out)
def make():
    rt = h.RT(); rt.run(src(), 'page'); return rt
if __name__ == '__main__':
    rt = make()
    for f in sys.argv[1:]: rt.run(open(f, encoding='utf-8').read(), f)

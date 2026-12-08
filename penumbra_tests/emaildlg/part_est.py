"""The dialog's "roughly N of M rows should fit": the notices (updateEmailWarnings), what the ticked files will weigh
(_pnbEmailFilesGuess) and the CSV writer it weighs with (getExportData), lifted from main.js and run on small tables in headless Edge.
What each guess is held against here is the file the same code writes; that the guesses hold for whole emails was measured in the
app (main.js has the numbers). Called by run.py."""
import os
import re

import pnblift
import runjs
from part_recip import read, safe

HERE = os.path.dirname(os.path.abspath(__file__))
FNS = ['escapeHtml', 'neutralizeFormulaInjection', 'escapeCsvCell', 'penumbraSummaryCellText', 'getExportData', 'getPivotCsvForCopy', 'penumbraPivotBodyRowCount', '_pnbEmailPdfCells', '_pnbEmailFilesGuess', '_pnbEmailSize',
       '_pnbEmailMaxBytes', '_emailBodyBudgetBytes', '_pnbEmailRowBytes', 'updateEmailWarnings']
VARS = ['PENUMBRA_EMAIL_SHELL_RESERVE', 'PENUMBRA_EMAIL_ENCODING_FACTOR']


def run(app, m):
    """[(name, ok, info)] for the app folder, with m as main.js's text (a mutant's, or the file's own)"""
    listen = '\n'.join(re.findall(r"^ {4}\$\(document\)\.on\('change', '#email[^']*', updateEmailWarnings\);", m, re.M))   # the boxes that refresh the notices
    scope = ('(function () {\n var _pnbEmailQuota = null, _pnbReportDirty = false, _pnbScratch = null;\n'
             # what the writer calls outside itself: which rows' cells it had drawn, a heading's words, no pasted rows
             ' window.__filled = []; window.__filledAll = 0;\n'
             ' function _pnbFillRows(rows) { window.__filled = window.__filled.concat([rows.length]); }\n'
             ' function _pnbFillSearchVisibleRows() { window.__filledAll++; }\n'
             ' function _pnbExportHeaderLabel(th) { return th.textContent; }\n'
             ' function _pnbScratchOn() { return false; }\n function _pnbExportRawJson() { return null; }\n function penumbraNotesColSkipped() { return false; }\n'
             ' function _pnbEmailNotesDraw() { }\n function _pnbMailLiveLink() { return { url: "" }; }\n function _pnbPeopleBox() { return null; }\n'
             # a pivot's grid as its export reads it: a label that spans rows is written on each of them
             ' function getPivotDataAsArray() { return window.__pivot; }\n function getPivotDataAsArrayFlat() { return window.__pivot; }\n function _pnbPivotScratchFlags() { return null; }\n'
             + ''.join(' ' + pnblift.lift(m, n, kind='var') + '\n' for n in VARS) + ''.join(' ' + pnblift.lift(m, n) + '\n' for n in FNS) + listen +
             '\n window.__T = { ev: function (s) { return eval(s); } };\n})();\n')
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><title>e</title></head><body>'
            '<div id="emailLightbox"><div id="emailWarnings"></div><label><input type="checkbox" id="emailInsertData" checked></label>'
            '<label><input type="checkbox" id="emailAttachCSV"></label><label><input type="checkbox" id="emailAttachXLS"></label><label><input type="checkbox" id="emailAttachPDF"></label>'
            '<input type="checkbox" id="emailIncludeSnippet"><input type="checkbox" id="emailIncludeLink"><div id="emailViewLinkRow"><label><input type="checkbox" id="emailLinkAsView"></label></div>'
            '<input type="checkbox" id="emailShowRecipients"></div>'
            '<div id="flat"><table id="resultsTable"><thead></thead><tbody></tbody><tfoot></tfoot></table></div>'
            '<div id="groupedResultsContainer" style="display:none"></div><div id="pivot-output-container" style="display:none"><table id="pivotResultTable"></table></div>'
            '<pre id="out">NOTRUN</pre>'
            '<script>window.__errs = []; window.onerror = function (m, s, l, c) { window.__errs.push(m + " @" + l + ":" + c); };</script>'
            '<script>' + safe(read(os.path.join(app, 'js', 'jquery-3.7.1.min.js'))) + '</script><script>' + safe(scope) + '</script>'
            '<script>' + safe(read(os.path.join(HERE, 'est_tests.js'))) + '</script></body></html>')
    return runjs.rows(page, 60000)

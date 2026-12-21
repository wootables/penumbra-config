# The links suite's pages: what is opened, what is done there and what must then be true.
import re
def rx(s): return re.compile(s)
def no(x): return ('not', x)
def every(*x): return ('every', x)

CASES, ORDER = {}, []
# A case: the page's setup, the link, then its steps. A step = (check, new, what to do, what must then be true).
#   new  True: red on the app before linkfix (--control); False: the same before and after
#   do   None (read the page as it opened) | JavaScript, then the page is read | ('value', js) compares what js gives
#        | ('open', cfg or None, link) a second page in the same tab, with what this browser kept (cfg None: the same setup)
#        | ('trusted', selector) the reader's own click on it (CDP input), where it shows; then the page is read
def case(name, qs, steps, role='reader', n=60, state=None, ls=None, body='', **more):
    CASES[name] = {'cfg': dict({'role': role, 'n': n, 'state': state or {}, 'ls': ls or {}, 'body': body}, **more), 'qs': qs, 'steps': steps}
    ORDER.append(name)
def V(js): return ('value', js)
NOTE = V('LK.note()')
NONE = V('LK.note(1500)')      # no notice comes

def sql(*tags): return {'query': 'SELECT * FROM LR_FIXTURE WHERE 1 = 1' + ''.join(' AND C%d = %s' % (i, t) for i, t in enumerate(tags))}
COL = '[PROMPT; name=College; type=select; message=Pick a college; options=Sciences:11,Design:12,Engineering:14]'
MUL = '[PROMPT; name=colleges; type=multi-select; message=Colleges; options=Sciences:11,Design:12,Engineering:14]'
DAT = '[PROMPT; name=from_date; type=date; message=Starts on]'
TXT = '[PROMPT; name=person; type=text; message=Who]'
YN = '[PROMPT; name=closed; type=boolean; message=Closed ones too; yes=Include:1; no=Leave out:0]'
def st(*parts):
    out = {}
    for p in parts: out.update(p)
    return out

# ---- 1. prompt names -------------------------------------------------------------------------------------------------------
case('name-case', 'id=lrfix&college=12', [('used', True, None, {'chips': ['Pick a college: Design [link]'], 'ask': None, 'addr': '?id=lrfix&College=12', 'runs': 1, 'notices': []}),
                                          ('sent', True, V('JSON.stringify(LK.sent())'), rx(r'\b12\b'))], state=sql(COL))
case('name-exact', 'id=lrfix&College=12', [('used', False, None, {'chips': ['Pick a college: Design [link]'], 'ask': None, 'addr': '?id=lrfix&College=12'})], state=sql(COL))
case('name-sep', 'id=lrfix&From-Date=01-JUL-25', [('used', True, None, {'chips': ['Starts on: 01-JUL-25 [link]'], 'addr': '?id=lrfix&from_date=01-JUL-25', 'ask': None})], state=sql(DAT))
case('name-flat', 'id=lrfix&fromdate=01-JUL-25', [('used', True, None, {'chips': ['Starts on: 01-JUL-25 [link]'], 'ask': None})], state=sql(DAT))
case('name-amp', 'id=lrfix&amp;College=12&amp;rows=50', [('used', True, None, {'chips': ['Pick a college: Design [link]'], 'sel': '50', 'ask': None, 'addr': '?id=lrfix&College=12&rows=50'})], state=sql(COL))
case('name-typo', 'id=lrfix&colege=12', [('asked', False, None, {'ask': rx('Pick a college'), 'askNote': None}),
                                         ('named', False, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'chips': ['Pick a college: Engineering']}),
                                         ('why', True, NOTE, rx(r"^This link's colege=12 was not used: this report has no prompt by that name\. Did you mean College\?"))], state=sql(COL))
case('name-own', 'id=lrfix&filter=abc', [('why', True, NOTE, rx(r"This link's filter=abc was not used: this report has no prompts\. Did you mean search\?"))])
case('name-list', 'id=lrfix&zzqq=1', [('asked', False, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'chips': ['Pick a college: Engineering']}),
                                      ('why', True, NOTE, rx(r"This link's zzqq=1 was not used: this report has no prompt by that name\. Its prompts: College\."))], state=sql(COL))
case('name-bareamp', 'id=lrfix&person=R&D', [('why', True, NOTE, rx(r"This link's D was not used: .*\(An & inside an answer is written %26\.\)"))], state=sql(TXT))
case('name-quiet', 'id=lrfix&College=12&utm_source=mail&fbclid=XYZ&_ga=1&scn=abc', [('quiet', False, NONE, [])], state=sql(COL))
# a number that only makes the browser fetch the page anew is no answer; a short one may be a slip
case('name-stamp', 'id=lrfix&College=12&t=1796701478389&TS=1796701478', [('quiet', False, NONE, [])], state=sql(COL))
case('name-short', 'id=lrfix&College=12&t=12', [('why', True, NOTE, rx(r"This link's t=12 was not used: this report has no prompt by that name\."))], state=sql(COL))
# a report opened from a dashboard's tile: the link carries every name of the dashboard's own address, for the reports that have it
case('name-tile', 'id=lrfix&college=12&fy=2024&via=dashboard%20sales', [('asked', False, None, {'ask': rx('Pick a college'), 'askNote': None}),
                                                                       ('answered', False, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'chips': ['Pick a college: Engineering']}), ('quiet', False, NONE, [])], state=sql(COL))
case('name-code', 'id=lrfix&region=West', [('quiet', False, NONE, []), ('used', False, V('LK.text("#reportSnippetOutput")'), rx('West'))], state={'reportSnippet': 'infobox("Region", "data(region)")'})

# ---- 18. a name given more than once ------------------------------------------------------------------------------------------
case('many-list', 'id=lrfix&colleges=11&colleges=14', [('both', True, None, {'chips': ['Colleges: Sciences, Engineering [link]'], 'ask': None}), ('sent', True, V('JSON.stringify(LK.sent())'), rx(r'11.*14')), ('quiet', False, NONE, [])], state=sql(MUL))
case('many-form', 'id=lrfix&colleges%5B%5D=11&colleges%5B%5D=14', [('both', True, None, {'chips': ['Colleges: Sciences, Engineering [link]'], 'ask': None})], state=sql(MUL))
case('many-comma', 'id=lrfix&colleges=11,14', [('both', False, None, {'chips': ['Colleges: Sciences, Engineering [link]'], 'ask': None})], state=sql(MUL))
case('many-one', 'id=lrfix&College=12&College=14', [('first', False, None, {'chips': ['Pick a college: Design [link]'], 'ask': None}), ('why', True, NOTE, rx(r'College is given more than once and takes one answer: the first, 12, was used\.'))], state=sql(COL))
case('many-own', 'id=lrfix&rows=50&rows=25', [('first', False, None, {'sel': '50'}), ('why', True, NOTE, rx(r'rows is given twice: the first, 50, was used\.'))])

# ---- 10. a link's answer is for the visit ----------------------------------------------------------------------------------------
MINE = '(async () => { await LK.type("11"); await LK.press("ok"); })()'      # the reader answers the question themselves
# Review all answers on a link: a question that the link's answer hides keeps the reader's own
KID = '[PROMPT; name=dept; type=text; message=Which department; resultif=College:11]'
case('visit-review', 'id=lrfix', [('mine', False, '(async () => { await LK.type("11"); await LK.press("ok"); await LK.sleep(400); await LK.type("Physics"); await LK.press("ok"); await LK.sleep(400); await LK.type("Lee"); await LK.press("ok"); })()',
                                   {'chips': ['Pick a college: Sciences', 'Which department: Physics', 'Who: Lee']}),
                                  ('link', False, ('open', None, 'id=lrfix&College=12'), {'chips': ['Pick a college: Design [link, mine kept]', 'Who: Lee']}),
                                  ('review', True, V('(async () => { LK.click("#resetAllPromptsLink"); await LK.sleep(900); const a = [LK.state().ask.slice(0, 14)]; await LK.press("cancel"); await LK.sleep(600); a.push(LK.state().ask.slice(0, 3)); await LK.press("cancel"); await LK.settled(); a.push(LK.kept()); return a; })()'),
                                   ['Pick a college', 'Who', {'Pick a college': '11', 'Which department': 'Physics', 'Who': 'Lee'}]),
                                  ('own', False, V('(async () => { LK.click("#resetAllPromptsLink"); await LK.sleep(900); await LK.type("12"); await LK.press("ok"); await LK.sleep(600); await LK.press("cancel"); await LK.settled(); return LK.kept(); })()'),
                                   {'Pick a college': '12', 'Which department': None, 'Who': 'Lee'})], state=sql(COL, KID, TXT))
case('visit', 'id=lrfix', [('mine', False, MINE, {'chips': ['Pick a college: Sciences'], 'keep': None}),
                           ('link', True, ('open', None, 'id=lrfix&College=12'), {'chips': ['Pick a college: Design [link, mine kept]'], 'keep': rx("^Keep this link's answer as yours"),
                                                                                  'tips': rx(r"Set by this link \(College\), for this visit\. Your own answer, 'Sciences', is kept")}),
                           ('untouched', True, V('LK.kept()'), {'Pick a college': '11'}),
                           ('again', False, 'LK.run()', {'chips': ['Pick a college: Design [link, mine kept]'], 'runs': 2}),
                           ('untouched2', True, V('LK.kept()'), {'Pick a college': '11'}),
                           ('after', True, ('open', None, 'id=lrfix'), {'chips': ['Pick a college: Sciences'], 'keep': None, 'ask': None})], state=sql(COL))
case('visit-keep', 'id=lrfix', [('mine', False, MINE, {'chips': ['Pick a college: Sciences']}),
                                ('link', True, ('open', None, 'id=lrfix&College=12&rows=50'), {'keep': rx('Keep')}),
                                ('keep', True, 'LK.keepIt()', {'chips': ['Pick a college: Design'], 'keep': None, 'addr': '?id=lrfix&rows=50', 'notices': rx('Kept')}),
                                ('kept', False, V('LK.kept()'), {'Pick a college': '12'}),
                                ('after', False, ('open', None, 'id=lrfix'), {'chips': ['Pick a college: Design'], 'ask': None})], state=sql(COL))
case('visit-first', 'id=lrfix&College=12', [('link', True, None, {'chips': ['Pick a college: Design [link]'], 'keep': rx('Keep')}), ('nothing', True, V('LK.kept()'), {'Pick a college': None}),
                                            ('after', True, ('open', None, 'id=lrfix'), {'ask': rx('Pick a college'), 'askHas': no('12')})], state=sql(COL))
case('visit-change', 'id=lrfix&College=12&rows=50', [('box', False, 'LK.chip()', {'ask': rx('Pick a college')}),
                                                     ('mine', False, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'chips': ['Pick a college: Engineering'], 'addr': '?id=lrfix&rows=50', 'keep': None}),
                                                     ('kept', False, V('LK.kept()'), {'Pick a college': '14'})], state=sql(COL))
case('visit-cancel', 'id=lrfix', [('mine', False, MINE, {'chips': ['Pick a college: Sciences']}),
                                  ('link', False, ('open', None, 'id=lrfix&College=12'), {'chips': ['Pick a college: Design [link, mine kept]']}),
                                  ('back', False, 'LK.chip()', {'askHas': '11'}),
                                  ('cancel', True, 'LK.press("cancel")', {'chips': ['Pick a college: Design [link, mine kept]'], 'addr': '?id=lrfix&College=12', 'keep': rx('Keep')}),
                                  ('kept', True, V('LK.kept()'), {'Pick a college': '11'})], state=sql(COL))
case('visit-same', 'id=lrfix', [('mine', False, MINE, {}), ('link', False, ('open', None, 'id=lrfix&College=11'), {'chips': ['Pick a college: Sciences [link]'], 'keep': None})], state=sql(COL))
case('visit-two', 'id=lrfix&College=12&colleges=11,14', [('two', True, None, {'keep': rx(r"^Keep this link's 2 answers as yours")}), ('keep', True, 'LK.keepIt()', {'addr': '?id=lrfix', 'keep': None}),
                                                         ('kept', False, V('LK.kept()'), {'Pick a college': '12', 'Colleges': '11|14'})], state=sql(COL, MUL))
case('visit-nosave', 'id=lrfix&person=Kim', [('none', False, None, {'chips': ['Who: Kim [link]'], 'keep': None})], state=sql(TXT.replace('type=text', 'type=text; nosave')))
case('visit-forced', 'id=lrfix&College=12', [('none', False, None, {'chips': ['Pick a college: Design [link]'], 'keep': None})], state=sql(COL.replace('type=select', 'type=select; forcedefault=11')))
case('visit-frame', 'id=lrfix&College=12', [('none', False, None, {'keep': None})], state=sql(COL), body='embed-view')
# a question the link's answers skip keeps the reader's own answer
DEP = '[PROMPT; name=dept; type=text; message=Department; resultif=College:11]'
TWO = '(async () => { await LK.type("11"); await LK.press("ok"); await LK.until(() => LK.state().ask, 6000); await LK.sleep(300); await LK.type("Physics"); await LK.press("ok"); })()'
case('visit-skip', 'id=lrfix', [('mine', False, TWO, {'chips': ['Pick a college: Sciences', 'Department: Physics']}),
                                ('link', False, ('open', None, 'id=lrfix&College=12'), {'chips': ['Pick a college: Design [link, mine kept]'], 'ask': None}),
                                ('untouched', True, V('LK.kept()'), {'Pick a college': '11', 'Department': 'Physics'}),
                                ('after', True, ('open', None, 'id=lrfix'), {'chips': ['Pick a college: Sciences', 'Department: Physics'], 'ask': None})], state=sql(COL, DEP))

# ---- 11. answers checked -----------------------------------------------------------------------------------------------------------
case('ans-label', 'id=lrfix&College=design', [('value', True, None, {'chips': ['Pick a college: Design [link]'], 'addr': '?id=lrfix&College=12', 'ask': None}), ('sent', True, V('JSON.stringify(LK.sent())'), rx(r'\b12\b'))], state=sql(COL))
case('ans-bad', 'id=lrfix&College=Physics&rows=50', [('asked', True, None, {'ask': rx('Pick a college'), 'askNote': 'This link\'s answer could not be used: "Physics" is not one of the choices.', 'runs': 0}),
                                                     ('ok', True, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'chips': ['Pick a college: Engineering'], 'runs': 1, 'addr': '?id=lrfix&rows=50', 'err': ''}),
                                                     ('kept', True, V('LK.kept()'), {'Pick a college': '14'})], state=sql(COL))
case('ans-bad-own', 'id=lrfix', [('mine', False, MINE, {'chips': ['Pick a college: Sciences']}), ('asked', True, ('open', None, 'id=lrfix&College=Physics'), {'askNote': rx('Physics')}),
                                 ('cancel', True, 'LK.press("cancel")', {'chips': ['Pick a college: Sciences'], 'runs': 1, 'err': ''}), ('sent', True, V('JSON.stringify(LK.sent())'), rx(r'\b11\b'))], state=sql(COL))
case('ans-part', 'id=lrfix&colleges=Sciences,99', [('asked', True, None, {'askNote': rx('"99" is not one of the choices'), 'askHas': '11'}), ('ok', True, 'LK.press("ok")', {'chips': ['Colleges: Sciences'], 'runs': 1})], state=sql(MUL))
case('ans-union', 'id=lrfix&College=Physics', [('once', True, '(async () => { await LK.type("14"); await LK.press("ok"); })()', {'ask': None, 'chips': ['Pick a college: Engineering'], 'runs': 1})],
     state={'query': sql(COL)['query'] + ' UNION ' + sql(COL)['query']})
# (linkfix3) ...asked too where the report has an answer of its own, which Cancel takes; a hidden question takes it at once and says so
case('ans-forced', 'id=lrfix&College=99', [('asked', 3, None, {'askNote': rx('could not be used: "99" is not one of the choices'), 'askHas': '11', 'runs': 0}), ('default', False, 'LK.press("cancel")', {'chips': ['Pick a college: 11'], 'ask': None, 'runs': 1})],
     state=sql(COL.replace('type=select', 'type=select; forcedefault=11')))
case('ans-forced-hidden', 'id=lrfix&College=99', [('default', False, None, {'ask': None, 'runs': 1}), ('why', False, NOTE, rx(r"This link's College=99 was not used: .*The report's own answer was used\."))],
     state=sql(COL.replace('type=select', 'type=select; hidden; forcedefault=11')))
case('ans-hidden', 'id=lrfix&College=99', [('error', True, None, {'err': rx(r'(?i)College'), 'runs': 0, 'ask': None})], state=sql(COL.replace('type=select', 'type=select; hidden')))
case('ans-frame', 'id=lrfix&College=99', [('error', True, None, {'err': rx(r'"99" is not one of its choices: 11 \(Sciences\), 12 \(Design\), 14 \(Engineering\)'), 'runs': 0, 'ask': None})], state=sql(COL), body='embed-view')
case('ans-yes', 'id=lrfix&closed=yes', [('value', True, None, {'chips': ['Closed ones too: Include [link]'], 'ask': None}), ('sent', True, V('JSON.stringify(LK.sent())'), rx(r'"1"|\b1\b'))], state=sql(YN))
case('ans-yes-label', 'id=lrfix&closed=leave%20out', [('value', True, None, {'chips': ['Closed ones too: Leave out [link]'], 'ask': None})], state=sql(YN))
case('ans-yes-bad', 'id=lrfix&closed=maybe', [('asked', True, None, {'askNote': rx('"maybe" is not one of the choices'), 'ask': rx('Closed ones too')})], state=sql(YN))
case('ans-text', 'id=lrfix&person=O%27Brien%20%26%20Co', [('asis', False, None, {'chips': ["Who: O'Brien & Co [link]"], 'ask': None})], state=sql(TXT))
case('ans-empty', 'id=lrfix&person=', [('asked', 3, None, {'ask': rx('Who'), 'askNote': None, 'runs': 0})], state=sql(TXT))   # (linkfix3 #13) more in cases_two.py

# ---- 9. dates ------------------------------------------------------------------------------------------------------------------------
case('date-iso', 'id=lrfix&from_date=2023-07-01', [('picker', True, None, {'chips': ['Starts on: 01-JUL-23 [link]'], 'addr': '?id=lrfix&from_date=01-JUL-23', 'ask': None}), ('sent', True, V('JSON.stringify(LK.sent())'), rx('01-JUL-23'))], state=sql(DAT))
case('date-1955', 'id=lrfix&from_date=1955-03-01', [('years', True, None, {'chips': ['Starts on: 01-MAR-1955 [link]'], 'addr': '?id=lrfix&from_date=01-MAR-1955', 'ask': None}), ('sent', True, V('JSON.stringify(LK.sent())'), rx('01-MAR-1955'))], state=sql(DAT))
case('date-rel', 'id=lrfix&from_date=TODAY-30', [('asis', False, None, {'addr': '?id=lrfix&from_date=TODAY-30', 'ask': None, 'chips': rx('TODAY-30|-')})], state=sql(DAT))
case('date-words', 'id=lrfix&from_date=first%20day%20of%20last%20month', [('asis', False, None, {'addr': '?id=lrfix&from_date=first%20day%20of%20last%20month', 'ask': None, 'runs': 1})], state=sql(DAT))
case('date-bad', 'id=lrfix&from_date=2025-02-30', [('asked', True, None, {'askNote': rx('"2025-02-30" is not a date'), 'runs': 0})], state=sql(DAT))
case('date-none', 'id=lrfix&from_date=soon', [('asked', True, None, {'askNote': rx('"soon" is not a date'), 'runs': 0})], state=sql(DAT))

# ...a link's answer that is no date, where the report's own is the first date of the data
MIN = '[PROMPT; name=from_date; type=date; message=Starts on; autofill=LR_FIXTURE.V_DATE; forcedefault=min]'
case('date-min', 'id=lrfix&from_date=soon', [('asked', 3, None, {'askNote': rx('"soon" is not a date'), 'askHas': '01-JUL-19', 'runs': 0}), ('own', False, 'LK.press("cancel")', {'chips': ['Starts on: 01-JUL-19'], 'ask': None, 'runs': 1}),
                                             ('sent', False, V('JSON.stringify(LK.sent())'), rx('01-JUL-19'))], state=sql(MIN), range={'min': '2019-07-01', 'max': '2026-06-30'})
case('date-min-own', 'id=lrfix', [('own', False, None, {'chips': ['Starts on: 01-JUL-19'], 'ask': None, 'runs': 1})], state=sql(MIN), range={'min': '2019-07-01', 'max': '2026-06-30'})

# ---- 2. a save leaves out what the link set ---------------------------------------------------------------------------------------------
L2 = 'id=lrfix&rows=50&rowlimit=true&sort=V_NAME|desc&rowheight=true'
OWN = {'rowsPerPage': rx('^200$'), 'noLimit': True, 'sortCriteria': [], 'rowExpandDefault': False}
case('save-link', L2, [('opens', False, None, {'sel': '50', 'sort': ['V_NAME desc']}),
                       ('listed', True, V('LK.openSave()'), every(rx(r'Row limit.*\[off\] \{from this link\}'), rx(r'Rows per page.*\[off\] \{from this link\}'), rx(r'Sort.*\[off\] \{from this link\}'), rx(r'Consistent row height.*\[off\] \{from this link\}'))),
                       ('save', True, V('LK.save()'), OWN)], role='editor')
case('save-copy', L2, [('save', True, V('LK.save("lrcopy")'), OWN)], role='editor')
case('save-tick', L2, [('list', False, 'LK.openSave()', {}), ('ticked', True, V('LK.tick("Rows per page")'), every(rx(r'Rows per page.*\[on\] \{from this link\}'), rx(r'Sort.*\[off\]'))),
                       ('save', True, V('LK.save()'), dict(OWN, rowsPerPage=rx('^50$')))], role='editor')
case('save-mine', L2, [('sorted', False, 'LK.sortBy("V_ID")', {'sort': ['V_ID']}), ('rows', False, '(async () => { $("#rowsPerPageSelector").val("100").trigger("change"); })()', {'sel': '100'}),
                       ('save', True, V('LK.save()'), dict(OWN, rowsPerPage=rx('^100$'), sortCriteria=rx('V_ID')))], role='editor')
# ...the dialog stays open while the page behind it changes (it can: the console, popped out)
case('save-open', L2, [('list', False, 'LK.openSave()', {}),
                       ('hand', True, V('(async () => { await LK.tick("Sort"); return LK.tick("Sort"); })()'), rx(r'Sort.*\[off\] \{from this link\}')),
                       ('changed', False, '(async () => { $("#rowsPerPageSelector").val("100").trigger("change"); await LK.sortBy("V_ID"); })()', {'sel': '100', 'sort': ['V_ID']}),
                       ('listed', True, V('(async () => { $("#saveStateLightbox").trigger("keyup"); await LK.sleep(900); return LK.saveRows(); })()'), every(rx(r'Rows per page[^{]*\[on\]'), rx(r'Sort.*\[off\]'))),
                       ('save', True, V('LK.save()'), dict(OWN, rowsPerPage=rx('^100$')))], role='editor')
case('save-nolink', 'id=lrfix', [('sorted', False, 'LK.sortBy("V_ID")', {'sort': ['V_ID']}), ('rows', False, '(async () => { $("#rowsPerPageSelector").val("100").trigger("change"); })()', {'sel': '100'}),
                                 ('save', False, V('LK.save()'), dict(OWN, rowsPerPage=rx('^100$'), sortCriteria=rx('V_ID')))], role='editor')
CRD = {'viewOptions': {'cards': {'title': 'V_NAME'}}}
case('save-cards', 'id=lrfix&cards=1&cardsize=large', [('opens', False, V('Penumbra.cards.on()'), True), ('listed', True, V('LK.openSave()'), rx(r'Card.*\[off\] \{from this link\}')),
                                                       ('save', True, V('LK.save().then(s => s.viewOptions.cards)'), {'title': 'V_NAME', 'open': None, 'sent': None})], role='editor', state=CRD)
CALC = {'calcColumns': [{'name': 'TWICE', 'formula': '{V_AMOUNT} * 2', 'format': 'number'}]}
case('save-calcoff', 'id=lrfix&calc=off', [('refused', True, V('LK.save()'), {'refused': rx(r"This report has a calculated column, off on this page because its link says calc=off\. Saving now would take it out of the report\. Open the report without calc=off, then save\.")})], role='editor', state=CALC)
case('save-calcon', 'id=lrfix', [('kept', False, V('LK.save()'), {'calcColumns': rx('TWICE')})], role='editor', state=CALC)
# the app's own switch for them is off: no reload brings them back
case('save-calcapp', 'id=lrfix', [('refused', True, V('LK.save()'), {'refused': rx(r'off on this page\. Saving now would take it out of the report\. Calculated columns are switched off for the whole app at the moment: save once they are back\.')})], role='editor', state=CALC, noCalc=True)
case('save-calc', 'id=lrfix&calc=THRICE|{V_AMOUNT}*3', [('listed', True, V('(async () => { await LK.openSave(); const b = document.querySelector("[data-calc-save]"); return b ? [b.checked, b.parentNode.textContent.trim()] : null; })()'), [False, 'THRICE (from this link)']),
                                                        ('save', True, V('LK.save().then(s => JSON.stringify(s).indexOf("THRICE"))'), -1)], role='editor')
# the view this browser keeps of the report is the editor's own after a save too: not the link's sort
DONE = 'window.__SAVE_ANSWER = function (b) { return { ok: true, json: { success: true, new_id: b.short_id, numeric_id: 7, is_new: false, updated_at: "2026-10-11 10:00:00.000000" } }; };'
case('save-kept', 'id=lrfix&sort=V_AMOUNT|desc', [('save', True, V('(async () => { %s const s = await LK.save(); await LK.sleep(1200); return s.sortCriteria; })()' % DONE), []),
                                                  ('later', False, ('open', None, 'id=lrfix'), {'sort': []})], role='editor')
# the report's own sort, put back beside a query that no longer has its column
AMT = {'sortCriteria': [{'colIdentifier': 'V_AMOUNT', 'colIndex': 2, 'direction': 'desc'}]}
FEW = {'data': [{'V_ID': i, 'V_NAME': 'Name %d' % i, 'V_STATUS': 'Open', 'H_GROUP': 'g'} for i in range(1, 6)]}
SQL2 = '(async () => { document.querySelector(".CodeMirror").CodeMirror.setValue("SELECT V_ID, V_NAME, V_STATUS, H_GROUP FROM LR_FIXTURE"); await LK.run(); })()'
case('save-oldcol', 'id=lrfix&sort=V_NAME|desc', [('run', False, SQL2, {'shown': 5, 'sort': ['V_NAME desc']}), ('save', True, V('LK.save().then(s => s.sortCriteria)'), [])], role='editor', state=AMT, answer=[None, FEW])
case('save-sameq', 'id=lrfix&sort=V_NAME|desc', [('opens', False, None, {'sort': ['V_NAME desc']}), ('save', True, V('LK.save().then(s => s.sortCriteria)'), AMT['sortCriteria'])], role='editor', state=AMT)
# the link names a card size only: the switch from cards to the table is the editor's
BIG = {'viewOptions': {'cards': {'title': 'V_NAME', 'open': 1}}}
case('save-size', 'id=lrfix&cardsize=large', [('opens', False, V('[Penumbra.cards.on(), Penumbra.cards.size()]'), [True, 'large']), ('listed', True, V('LK.openSave()'), rx(r'Card.*\[off\] \{from this link\}'))], role='editor', state=BIG)
case('save-switch', 'id=lrfix&cardsize=large', [('table', False, V('(async () => { Penumbra.cards.set("table"); await LK.sleep(700); return Penumbra.cards.on(); })()'), False),
                                                ('listed', False, V('LK.openSave()'), rx(r'Card[^{]*\[on\]')), ('save', False, V('LK.save().then(s => (s.viewOptions.cards || {}).open || null)'), None)], role='editor', state=BIG)

# ---- 3, 4, 13, 17. download links -----------------------------------------------------------------------------------------------------------
STARTED = rx('^Your download has started')
LINES = V('LK.file().then(f => f && f.lines)')      # the heading, the rows and the totals
HEAD = V('LK.file().then(f => f && f.head)')
COLS = rx(r'^\W*V_ID\W+V_NAME\W+V_AMOUNT\W+V_DATE\W+V_LINK\W+V_STATUS\W*$')
LIM = {'noLimit': False}
case('dl-csv', 'id=lrfix&download=csv', [('file', False, None, {'dl': STARTED, 'files': rx(r'\.csv$'), 'runs': 1}), ('rows', False, LINES, 62), ('closes', False, V('LK.sleep(5200).then(() => window.__closed)'), 1)])
case('dl-limit', 'id=lrfix&download=csv', [('said', True, None, {'dl': every(STARTED, rx(r'The file holds the first 200 rows only\. This report is saved with its row limit on, so there may be more\. The report.s owner or an editor can turn the limit off\.'))}),
                                           ('rows', False, LINES, 202), ('stays', True, V('LK.sleep(5200).then(() => window.__closed)'), 0)], n=200, state=LIM)
case('dl-limit-editor', 'id=lrfix&download=csv', [('said', True, None, {'dl': rx(r'turn the limit off in the report and save it\. For an editor alone, &rowlimit=false at the end of the link is enough\.')})], n=200, state=LIM, role='editor')
case('dl-limit-link', 'id=lrfix&rowlimit=true&download=csv', [('said', True, None, {'dl': rx(r'The file holds the first 200 rows only\. This link asks for them \(rowlimit=true\)\. Download every row\.')}),
                                                              ('way', True, V('document.querySelector("#pnbDlNotes a") && document.querySelector("#pnbDlNotes a").search'), '?id=lrfix&download=csv')], n=200)
case('dl-limit-part', 'id=lrfix&search=V_STATUS%20%3D%20//Open//&download=csv', [('said', True, None, {'dl': rx(r'The file is made from the first 200 rows only\.')})], n=200, state=LIM)
case('dl-nolimit', 'id=lrfix&download=csv', [('quiet', False, None, {'dl': every(STARTED, no(rx('200 rows')))}), ('rows', False, LINES, 202)], n=200)
case('dl-fewer', 'id=lrfix&download=csv', [('quiet', False, None, {'dl': every(STARTED, no(rx('200 rows')))})], n=199, state=LIM)
# the opener's own settings stay out of the file, and stay as they were
MYCOLS = {'penumbra_column_prefs': {'lrfix': {'order': ['V_STATUS', 'V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK'], 'visible': ['V_STATUS', 'V_ID'], 'isNumVisible': False}}}
MYCALC = {'penumbra_calc_columns': {'lrfix': [{'name': 'MINE', 'formula': '{V_AMOUNT} * 2', 'format': 'number'}]}}
def presets(ns, pin, name, p): return {'penumbra_presets': {'v': 1, 'ns': {ns: {'lrfix': {'i': 1, 'p': {name: p}}}}, 'pin': {pin: {'lrfix': {'b': ns, 'n': name}}}}}
MYPIN = presets('search', 'search', 'Mine', {'query': 'V_STATUS = //Open//'})
MYGRP = presets('group', 'layout', 'ByG', {'levels': ['H_GROUP'], 'sort': 'label|asc', 'startDepth': 3})
def stored(key): return V('JSON.parse(localStorage.getItem("%s") || "null")' % key)
case('dl-mycols', 'id=lrfix&download=csv', [('file', False, HEAD, COLS), ('mine', False, stored('penumbra_column_prefs'), MYCOLS['penumbra_column_prefs'])], ls=MYCOLS)
MYFMT = {'penumbra_column_prefs': {'lrfix': {'colopt': {'V_AMOUNT': {'fmt': 'currency:0'}}}}}
FIRST = V('LK.file().then(f => f && f.first)')
case('dl-myformat', 'id=lrfix&download=csv', [('file', True, FIRST, rx('19,445.61')), ('mine', False, stored('penumbra_column_prefs'), MYFMT['penumbra_column_prefs'])], ls=MYFMT)
case('dl-mycalc', 'id=lrfix&download=csv', [('file', True, HEAD, COLS), ('mine', False, stored('penumbra_calc_columns'), MYCALC['penumbra_calc_columns'])], ls=MYCALC)
case('dl-mypin', 'id=lrfix&download=csv', [('rows', True, LINES, 62), ('view', True, None, {'search': ''})], ls=MYPIN)
case('dl-mygroup', 'id=lrfix&download=csv', [('flat', True, None, {'view': 'flat'}), ('rows', True, LINES, 62)], ls=MYGRP)
case('dl-mytable', 'id=lrfix', [('mine', False, None, {'search': 'V_STATUS = //Open//'})], ls=MYPIN)                      # the report itself still opens with them
case('dl-mytable2', 'id=lrfix', [('mine', False, None, {'view': 'grouped'})], ls=MYGRP)
case('fs-mypin', 'id=lrfix&fullscreen=true', [('rows', True, None, {'search': '', 'shown': 60})], ls=MYPIN)
MYVIZ = presets('viz', 'viz', 'My chart', {'type': 'bar', 'group': 'V_STATUS'})
case('fs-myviz', 'id=lrfix&fullscreen=true', [('chart', True, V('window._penumbraVizAutoRun.getName()'), None)], ls=MYVIZ)
case('my-viz', 'id=lrfix', [('chart', False, V('window._penumbraVizAutoRun.getName()'), 'My chart')], ls=MYVIZ)
# Export / Download off
OFF = {'viewOptions': {'hideExport': True}}
REFUSED = {'dl': rx(r"^Downloads are turned off for this report ?Its owner has turned Export / Download off for viewers\. Ask them if you need the file\. ?Open the report\."), 'runs': 0, 'files': []}
case('dl-off', 'id=lrfix&download=csv', [('refused', True, None, REFUSED)], state=OFF)
case('dl-off-noadm', 'id=lrfix&download=csv&noadm=1', [('refused', True, None, REFUSED)], state=OFF, role='noadm')
case('dl-off-grant', 'id=lrfix&download=csv&noadm=1', [('refused', True, None, REFUSED)], state=OFF, role='noadm', grant=True)
case('dl-off-editor', 'id=lrfix&download=csv', [('file', False, None, {'dl': STARTED, 'files': rx(r'\.csv$')})], state=OFF, role='editor')
# an end at once, with the reason
case('dl-error', 'id=lrfix&download=csv', [('why', True, None, {'dl': every(rx('^The file could not be made'), rx('ORA-00942'), rx('Try again, or open the report')), 'files': []})], answer={'error': 'ORA-00942: table or view does not exist'})
case('dl-none', 'id=lrfix&download=csv', [('why', True, None, {'dl': rx('^There is nothing to download'), 'files': []})], answer={'data': []})
# (2026-12-19, dlempty) a filter that keeps no row gives the column headers only, and the page says so (was: no file)
case('dl-nomatch', 'id=lrfix&search=V_NAME%20%3D%20//zzz//&download=csv', [('why', True, None, {'dl': every(STARTED, rx(r"No row matches this link's filter, so the file has the column headers only\.")), 'files': rx(r'\.csv$')}), ('rows', False, LINES, 1)], alerted=True)
case('dl-nocol', 'id=lrfix&search=V_NAM%20%3D%20//x//&download=csv', [('why', True, None, {'dl': rx(r'This report has no column named V_NAM \(did you mean V_NAME\?\)\.')})], alerted=True)
case('dl-ask', 'id=lrfix&download=csv', [('asked', False, None, {'ask': rx('Pick a college')}), ('closed', True, 'LK.press("cancel")', {'dl': every(rx('^No file yet ?Needs an answer'), rx('Pick a college: ?not answered'), rx('Try again, or open the report'))})], state=sql(COL))
case('dl-ask-ok', 'id=lrfix&download=csv', [('asked', False, None, {'ask': rx('Pick a college')}), ('file', False, '(async () => { await LK.type("14"); await LK.press("ok"); await LK.until(() => window.__files.length, 9000); })()', {'dl': STARTED, 'files': rx(r'\.csv$')})], state=sql(COL))
case('dl-signin', 'id=lrfix&download=csv', [('dialog', False, None, {'ask': rx('single sign-on session')}),
                                            ('after', True, '(async () => { document.querySelector("#ssoRefreshLightbox .modal-btn-secondary").click(); await LK.sleep(900); })()', {'dl': rx(r'^The report did not run ?Your sign-in had run out\. Once you have signed in again, try again\. ?Try again, or open the report')})], answer={'status': 403})
case('dl-noid', 'id=&download=csv', [('why', True, None, {'dl': rx('^Missing report')})], noState=True)
case('dl-type', 'id=lrfix&download=docx', [('why', False, None, {'dl': rx('^Unsupported download type')})])
case('dl-notes', 'id=lrfix&theme=zzzz&rows=75&download=csv', [('said', True, None, {'dl': every(STARTED, rx('About this link:'), rx('theme=zzzz was not used: no theme has that name')), 'files': rx(r'\.csv$')})])

# the link builder says it before the link is sent
BLD = V('(async () => { $("#downloadActionsLightbox").show(); LK.click("#createDownloadLinkBtn"); await LK.until(() => LK.text("#dlLinkOptionsBody"), 6000); return LK.text("#dlLinkOptionsBody"); })()')
case('bld-limit', 'id=lrfix', [('warns', True, BLD, rx(r"At most 200 rows\. This report is saved with its row limit on, so the file holds the first 200 rows only\. Its owner or an editor can turn the limit off\."))], n=200, state=LIM)
case('bld-limit-editor', 'id=lrfix', [('warns', True, BLD, rx(r'To give everyone every row, turn the limit off and save the report\.'))], n=200, state=LIM, role='editor')
case('bld-limit-ask', 'id=lrfix&College=12', [('warns', True, BLD, rx(r'At most 200 rows\. This report is saved with its row limit on, so a longer result is cut there\.'))], n=20, state=st(LIM, sql(COL)))
case('bld-few', 'id=lrfix', [('quiet', False, BLD, no(rx('At most 200 rows')))], n=20, state=LIM)
case('bld-off', 'id=lrfix', [('warns', True, BLD, rx(r'Editors only\. Export / Download is off for this report.s viewers \(View Options\), so the link does not work for them\.'))], state=OFF, role='editor')
case('bld-clean', 'id=lrfix', [('quiet', False, BLD, no(rx('At most 200 rows|Editors only')))], n=200)

# ---- 5, 8, 14. the link's filter and sort ---------------------------------------------------------------------------------------------------------
OPEN = 'V_STATUS = //Open//'
SOME = V('(s => s.shown > 5 && s.shown < 40 && s.search === "V_STATUS = //Open//")(LK.state())')      # the Open rows, and the box says why
case('flt-plus', 'id=lrfix&search=V_STATUS+%3D+//Open//', [('first', False, SOME, True), ('again', False, 'LK.run()', {'runs': 2}), ('same', True, SOME, True),
                                                              ('reader', True, V('window._penumbraSearchPresets.getDefaultPreset().query'), 'V_STATUS = //Open//')])   # js/search_builder.js reads it too
case('flt-space', 'id=lrfix&search=V_STATUS%20%3D%20//Open//', [('first', False, SOME, True), ('again', False, 'LK.run()', {'runs': 2, 'search': OPEN}), ('same', False, SOME, True), ('quiet', False, NONE, [])])
case('flt-regex', 'id=lrfix&search=~Op%5Ba-z%5D%2Bn', [('first', False, V('LK.state().search'), '~Op[a-z]+n')])
case('flt-clear', 'id=lrfix&search=V_STATUS%20%3D%20//Open//', [('cleared', False, 'LK.filter("")', {'shown': 60, 'search': ''}), ('run', True, 'LK.run()', {'runs': 2, 'shown': 60, 'search': ''})])
case('flt-typed', 'id=lrfix&search=V_STATUS%20%3D%20//Open//', [('typed', False, 'LK.filter("V_STATUS = //Closed//")', {'search': 'V_STATUS = //Closed//'}), ('run', True, 'LK.run()', {'runs': 2, 'search': no(OPEN)})])
case('flt-none', 'id=lrfix&search=V_NAME%20%3D%20//zzz//', [('said', True, None, {'shown': 0, 'noMatch': 'Clear the filter to see all 60 rows again, or adjust it.', 'search': 'V_NAME = //zzz//'}), ('clear', False, 'LK.filter("")', {'shown': 60, 'noMatch': ''})])
case('flt-nocol', 'id=lrfix&search=V_NAM%20%3D%20//x//', [('said', True, None, {'shown': 0, 'noMatch': 'This report has no column named V_NAM (did you mean V_NAME?). Clear the filter to see all 60 rows again, or adjust it.'})])
case('flt-nocol-rows', 'id=lrfix&search=NOSUCH%20!%3D%205', [('why', True, NOTE, rx(r'^The filter in this link \(search\) names a column this report does not have: NOSUCH\.')), ('rows', False, None, {'shown': 60})])
case('flt-nocol-typed', 'id=lrfix', [('said', True, 'LK.filter("V_NAM = //x//")', {'shown': 0, 'noMatch': rx(r'^This report has no column named V_NAM \(did you mean V_NAME\?\)\.')})])
case('srt-stay', 'id=lrfix&sort=V_NAME|desc', [('first', False, None, {'sort': ['V_NAME desc']}), ('run', False, 'LK.run()', {'runs': 2, 'sort': ['V_NAME desc']})])
case('srt-own', 'id=lrfix&sort=V_NAME|desc', [('mine', False, 'LK.sortBy("V_ID")', {'sort': ['V_ID']}), ('run', True, 'LK.run()', {'runs': 2, 'sort': ['V_ID']})])
SRT = {'sortCriteria': [{'colIdentifier': 'V_AMOUNT', 'colIndex': 2, 'direction': 'desc'}]}
case('srt-bad', 'id=lrfix&sort=V_NAM', [('why', True, NOTE, rx(r'^The sort in this link skipped column not in this report: V_NAM \(did you mean V_NAME\?\)\.')), ('own', True, None, {'sort': ['V_AMOUNT desc']})], state=SRT)
case('srt-part', 'id=lrfix&sort=V_NAME,NOPE|desc', [('why', False, NOTE, rx(r'skipped column not in this report: NOPE\.')), ('rest', False, None, {'sort': ['V_NAME']})], state=SRT)
case('srt-none', 'id=lrfix&sort=none', [('none', False, None, {'sort': []}), ('quiet', False, NONE, [])], state=SRT)
case('srt-group', 'id=lrfix&sort=V_NAME', [('why', True, NOTE, rx(r"^This link's sort=V_NAME was not used: a grouped table and a pivot keep their own order\."))], state={'groupBy': 'H_GROUP', 'groupStartDepth': 3})

# ---- 7. full screen with nothing to show -----------------------------------------------------------------------------------------------------------
NOFS = rx(r"^This link's fullscreen=true was not used: this report has no charts or slides to show full screen\.")
SHOWN = V('(() => { const t = document.querySelector("#resultsTable tbody tr"); return !!(t && t.getClientRects().length && getComputedStyle(t).visibility === "visible" && !document.body.classList.contains("penumbra-fs-autoload-pending")); })()')
case('fs-nocode', 'id=lrfix&fullscreen=true', [('ends', True, None, {'shown': 60}), ('seen', True, SHOWN, True), ('why', True, NOTE, NOFS)])
case('fs-unfinished', 'id=lrfix&fullscreen=true', [('ends', True, None, {'shown': 60}), ('seen', True, SHOWN, True), ('why', True, NOTE, NOFS)], state={'reportSnippet': 'infobox("Region", "West"'})
case('fs-text', 'id=lrfix&fullscreen=true', [('ends', False, None, {'shown': 60}), ('seen', False, SHOWN, True), ('why', True, NOTE, NOFS)], state={'reportSnippet': '<p>Some words</p>'})
case('fs-again', 'id=lrfix&fullscreen=true', [('run', True, 'LK.run()', {'runs': 2, 'shown': 60}), ('seen', True, SHOWN, True)])

SLD = {'reportSnippet': "slide('<h1>One</h1>')\nslide('<h1>Two</h1>')"}
PAGE = V('(async () => { await LK.until(() => document.querySelector("#chartCarouselOverlay"), 9000); await LK.sleep(400); return LK.text("#chartCarouselOverlay .cc-counter") + " " + LK.text("#chartCarouselOverlay .cc-title"); })()')
case('fs-pages', 'id=lrfix&fullscreen=true&fspages=2|9', [('shows', False, PAGE, '1 / 1 Slide 2'), ('why', True, NOTE, rx(r'^fspages=2\|9 names page 9, but this report has 2 charts and slides\.')), ('seen', True, V('LK.noteSeen()'), True)], state=SLD)
case('fs-pages-none', 'id=lrfix&fullscreen=true&fspages=7', [('shows', False, PAGE, '1 / 2 Slide 1'), ('why', True, NOTE, rx(r"^This link's fspages=7 was not used: this report has 2 charts and slides\. All of them are shown\."))], state=SLD)
case('fs-pages-ok', 'id=lrfix&fullscreen=true&fspages=2', [('shows', False, PAGE, '1 / 1 Slide 2'), ('quiet', False, NONE, [])], state=SLD)
case('fs-slides', 'id=lrfix&fullscreen=true', [('shows', False, PAGE, '1 / 2 Slide 1'), ('quiet', False, NONE, [])], state=SLD)

# ---- 12. a snapshot link that names another report ---------------------------------------------------------------------------------------------------
case('snap-other', 'id=lrfix&snap=7', [('moved', True, None, {'addr': '?id=other&snap=7'}), ('why', True, NOTE, rx(r'^This link names the report lrfix, but its snapshot is of this one, so this one was opened\.'))], snapOf='other')
case('snap-own', 'id=lrfix&snap=7', [('stays', False, None, {'addr': '?id=lrfix&snap=7'}), ('once', False, V('window.__snapLoads'), 1), ('quiet', False, NONE, [])], snapOf='lrfix')
case('snap-pair', 'id=lrfix&snapab=7,8&search=x', [('moved', True, None, {'addr': '?id=other&snapab=7%2C8&search=x'})], snapOf='other', quiet=True)
case('snap-pair-own', 'id=lrfix&snapab=7,8', [('stays', False, None, {'addr': '?id=lrfix&snapab=7,8'})], snapOf='lrfix', quiet=True)
case('snap-case', 'id=LRFIX&snap=7', [('stays', False, None, {'addr': '?id=LRFIX&snap=7'})], snapOf='lrfix')

# ---- 15. ?state= -------------------------------------------------------------------------------------------------------------------------------------------
import base64, json, urllib.parse, zlib
def packed(i): return base64.b64encode(zlib.compress(json.dumps({'reportTitle': 'Sent', 'query': 'SELECT * FROM LR_FIXTURE -- %d' % i, 'noLimit': True, 'rowsPerPage': '200', 'visibleColumns': ['V_ID', 'V_NAME']}).encode())).decode()
STATE = next(s for s in map(packed, range(400)) if s.count('+') > 1)
# (2026-12-20, suitefix) since linkhold (9cc0e05, 2026-12-19) a ?state= link that carries SQL waits for the reader: the page shows
# "Run this link's report?" with the SQL to see, and runs nothing; a script's click on Run it does nothing; the reader's own click
# runs it. The hold's checks have no round (None): the control, a build before linkhold, draws no card and is not asked about them.
HELD = {'err': every(rx(r'Run this link.s report\?'), rx('See the SQL')), 'runs': 0, 'total': 0}
RUNIT = ('trusted', '#pnbLinkHoldRun')
case('state-ok', 'state=' + urllib.parse.quote(STATE, safe=''), [('held', None, None, HELD), ('script', None, 'LK.click("#pnbLinkHoldRun")', HELD), ('rows', False, RUNIT, {'total': 60, 'runs': 1, 'err': ''})], role='editor', noState=True)
case('state-spaces', 'state=' + STATE.replace('/', '%2F').replace('=', '%3D'), [('held', None, None, HELD), ('rows', True, RUNIT, {'total': 60, 'runs': 1, 'err': ''})], role='editor', noState=True)
case('state-cut', 'state=' + urllib.parse.quote(STATE[:len(STATE) // 2], safe=''), [('said', True, None, {'err': every(rx('This link is incomplete'), rx('mail and chat programs often cut long links'), rx('Go to my reports')), 'runs': 0})], role='editor', noState=True, quiet=True)
case('state-denied', 'state=' + urllib.parse.quote(STATE, safe=''), [('held', None, None, HELD), ('said', True, RUNIT, {'err': every(rx('This link carries its own SQL'), rx('Ask the sender to save it as a report'))})], noState=True, answer={'error': 'Access Denied: No Report ID specified.'})

# its link answers a question, and the page is saved to this browser: the address loses the answer, so the browser keeps it
def packed_sql(q): return base64.b64encode(zlib.compress(json.dumps({'reportTitle': 'Sent', 'query': q, 'noLimit': True, 'rowsPerPage': '200', 'visibleColumns': ['V_ID', 'V_NAME']}).encode())).decode()
case('state-saved', 'state=' + urllib.parse.quote(packed_sql(sql(COL)['query']), safe='') + '&College=12',
     [('held', None, None, HELD), ('link', False, RUNIT, {'chips': ['Pick a college: Design [link]'], 'ask': None}),
      ('saved', False, V('(async () => { jQuery("body").append("<div><input type=text id=localSaveNameInput><button type=button id=confirmLocalSaveBtn>Save</button><div id=localSaveStatus></div></div>"); /* the harness has no Local Saves tab */ jQuery("#localSaveNameInput").val("Mine").trigger("input"); await LK.sleep(700); LK.click("#confirmLocalSaveBtn"); await LK.sleep(900); '
                         'return [(JSON.parse(localStorage.getItem("savedQueries") || "[]")[0] || {}).name, /College/.test(location.search), LK.kept()]; })()'), ['Mine', False, {'Pick a college': '12'}]),
      ('again', False, 'LK.run()', {'chips': ['Pick a college: Design'], 'ask': None})], role='editor', noState=True)

# ---- 19, 20. values ------------------------------------------------------------------------------------------------------------------------------------------
case('val-rows', 'id=lrfix&rows=75', [('own', False, None, {'sel': '200'}), ('why', True, NOTE, rx(r"^This link's rows=75 was not used: use 10, 25, 50, 100, 200, 500, all or none\."))])
case('val-rows-all', 'id=lrfix&rows=ALL', [('all', False, None, {'sel': 'all', 'shown': 60}), ('quiet', False, NONE, [])])
case('val-theme', 'id=lrfix&theme=Burnt%20Tangerine', [('used', True, None, {'theme': rx('^theme-')}), ('quiet', False, NONE, [])])
case('val-theme-and', 'id=lrfix&theme=GRAPHITE-and-brass', [('used', True, None, {'theme': rx('^theme-')})])
case('val-theme-bad', 'id=lrfix&theme=amethist', [('why', True, NOTE, rx(r"^This link's theme=amethist was not used: no theme has that name\. Did you mean \w+\?"))])
case('val-theme-own', 'id=lrfix&theme=report', [('quiet', False, NONE, [])])
EACH = """(() => { const T = window.PENUMBRA_THEMES, A = window.PENUMBRA_THEME_ALIASES, bad = []; let n = 0;
  const is = (name, id) => { n++; if (penumbraThemeNamed(name) !== id) bad.push(name + ' -> ' + penumbraThemeNamed(name) + ', not ' + id); };
  Object.keys(T).filter(i => !T[i].legacy).forEach(i => [i, i.slice(6), T[i].label, T[i].label.toUpperCase(), T[i].label.replace(/ /g, '_')].forEach(x => is(x, i)));
  Object.keys(A).filter(x => T[A[x]] && !T[A[x]].legacy).forEach(x => is(x, A[x]));
  ['', 'theme-', 'zzzz', '&'].forEach(x => is(x, ''));
  return bad.length ? bad : n > 100; })()"""
case('val-theme-all', 'id=lrfix', [('each', True, V(EACH), True)])
case('val-density', 'id=lrfix&density=Easy%20Read', [('used', True, V('document.body.className + " " + document.documentElement.className'), rx('easy-read')), ('quiet', False, NONE, [])])
case('val-density-bad', 'id=lrfix&density=tight', [('why', True, NOTE, rx(r"density=tight was not used: use standard, compact or easy-read\."))])
case('val-height', 'id=lrfix&rowheight=maybe', [('why', True, NOTE, rx(r"rowheight=maybe was not used: use true or false\."))])
case('val-height-on', 'id=lrfix&rowheight=on', [('used', True, V('!!window._penumbraUrlOverrides.rowheight'), True), ('quiet', False, NONE, [])])
case('val-cards', 'id=lrfix&cards=maybe', [('why', True, NOTE, rx(r"cards=maybe was not used: use cards=1 or cards=0\."))])
case('val-cards-on', 'id=lrfix&cards=on', [('used', True, V('!!(Penumbra.cards && Penumbra.cards.on())'), True), ('quiet', False, NONE, [])])
case('val-cardsize', 'id=lrfix&cards=1&cardsize=huge', [('why', True, NOTE, rx(r"cardsize=huge was not used: use small, medium, large or xl\."))])
case('val-shade', 'id=lrfix&shade=V_AMOUNT|stripes', [('why', True, NOTE, rx(r"shade=V_AMOUNT\|stripes was not used: after the \| write scale, bar or off\."))])
case('val-shade-col', 'id=lrfix&shade=V_AMOUN|bar', [('why', True, NOTE, rx(r"^The shade in this link skipped column not in this report: V_AMOUN \(did you mean V_AMOUNT\?\)\."))])
case('val-shade-ok', 'id=lrfix&shade=V_AMOUNT|bar', [('quiet', False, NONE, [])])
case('val-fspages', 'id=lrfix&fspages=2', [('why', True, NOTE, rx(r"fspages=2 was not used: it goes with fullscreen=true\."))])
case('val-eview', 'id=lrfix&eview=header', [('why', True, NOTE, rx(r"eview=header was not used: it goes with embed=1\."))])
case('val-dl', 'id=lrfix&download', [('why', True, NOTE, rx(r"download was not used: name the kind of file: download=xls, pdf, csv, tsv or json\.")), ('rows', False, None, {'shown': 60, 'dl': None})])
case('val-snapview', 'id=lrfix&snapview=table', [('why', True, NOTE, rx(r"snapview=table was not used: use snapview=report\."))])
case('val-many', 'id=lrfix&rows=75&density=tight&sort=NOPE&zz=1', [('one', False, V('LK.note().then(n => n.length)'), 1), ('all', True, NOTE, every(rx('^About this link:'), rx('rows=75 was not used'), rx('density=tight was not used'), rx('skipped column not in this report: NOPE'), rx('zz=1 was not used: this report has no prompts')))])
# the notice waits: not while a question is open, nor under the loading cover
case('val-calm', 'id=lrfix&rows=75', [('asked', False, None, {'ask': rx('Pick a college'), 'notices': []}),
                                      ('told', True, V('(async () => { await LK.type("14"); await LK.press("ok"); return LK.note(8000); })()'), rx('rows=75 was not used'))], state=sql(COL))
case('val-clean', 'id=lrfix&rows=50&theme=amethyst&density=compact&rowheight=true&sort=V_NAME|desc&search=Open&deeplink=false&rowlimit=true&noheader=1&console=0&via=mail', [('quiet', False, NONE, []), ('used', False, None, {'sel': '50', 'sort': ['V_NAME desc'], 'search': 'Open'})])
# ...nor while the password box is open, which is no prompt's dialog
BOX = '<div id="passwordPromptOverlay" style="position:fixed;left:0;top:0;width:300px;height:200px;z-index:99999;background:#fff">Password</div>'
GONE = 'document.getElementById("passwordPromptOverlay").remove()'
case('ask-box', 'id=lrfix&rows=75', [('waits', False, NONE, []), ('told', True, V('(async () => { %s; return LK.note(8000); })()' % GONE), rx('rows=75 was not used'))], box=BOX)
case('dl-box', 'id=lrfix&download=csv', [('waits', True, V('LK.sleep(1500).then(() => [window.__files.length, /Preparing/.test(LK.state().dl)])'), [0, True]),
                                         ('file', False, '(async () => { %s; await LK.until(() => window.__files.length, 9000); })()' % GONE, {'dl': STARTED, 'files': rx(r'\.csv$')})], box=BOX)
# (2026-12-08, linkfix2) What waits looks at what it waits for, never at every element: the notice's timer froze a snapshot of 72,000 elements
# for 114 seconds a time, four times, and a download link's timer asked the same way. A page here has over a thousand.
CHEAP = V('[document.getElementsByTagName("*").length > 1000, window.__tick.most < 30 || JSON.stringify(window.__tick)]')
case('cheap-note', 'id=lrfix&rows=75', [('told', True, NOTE, rx('rows=75 was not used')), ('cheap', False, CHEAP, [True, True])])
case('cheap-dl', 'id=lrfix&download=csv', [('file', False, None, {'dl': STARTED}), ('cheap', False, CHEAP, [True, True])])
# a dashboard's tile: no notice there, the dashboard wrote the link
TILE = '''(async () => {
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:0;top:0;width:1100px;height:700px"; f.src = "harness.html?id=lrfix&rows=75&via=%s"; document.body.appendChild(f);
  await LK.until(() => f.contentWindow && f.contentWindow.LK && f.contentWindow.document.readyState === "complete", 30000); await f.contentWindow.LK.settled();
  return { rows: f.contentWindow.LK.state().shown, notes: (await f.contentWindow.LK.note(4000)).length }; })()'''
case('tile', 'id=lrfix', [('quiet', False, V(TILE % 'dashboard%205'), {'rows': 60, 'notes': 0})])
case('tile-not', 'id=lrfix', [('said', True, V(TILE % 'mail'), {'rows': 60, 'notes': 1})])

import cases_two, cases_three   # the second round's cases (linkfix3), in the same lists

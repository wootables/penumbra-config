# The links suite's pages, second round (2026-12-08, linkfix3: twenty more). As cases.py, which loads this file at its end.
#   new = N: red on the app before linkfix3 (--control with the app of git 9caaaef); False: the same before and after
import base64, datetime, json, zlib
from cases import case, rx, no, every, V, NOTE, NONE, sql, st, COL, MUL, DAT, TXT, YN
N = 3
SENT = V('JSON.stringify(LK.sent())')
def day(n=0): return (datetime.date.today() + datetime.timedelta(days=n)).strftime('%d-%b-%y').upper()

# ---- 1. dates -----------------------------------------------------------------------------------------------------------------
# every spelling, on the page and on the server: dates.py. Here: what the page then does with it
case('d2-hyphen', 'id=lrfix&from_date=07-01-25', [('read', N, None, {'chips': ['Starts on: 01-JUL-25 [link]'], 'addr': '?id=lrfix&from_date=01-JUL-25', 'ask': None, 'runs': 1}), ('sent', N, SENT, rx('01-JUL-25')), ('quiet', False, NONE, [])], state=sql(DAT))
case('d2-month', 'id=lrfix&from_date=JUL-25', [('read', N, None, {'chips': ['Starts on: 01-JUL-25 [link]'], 'addr': '?id=lrfix&from_date=01-JUL-25', 'runs': 1})], state=sql(DAT))
case('d2-stamp', 'id=lrfix&from_date=2025-07-01T00:00:00Z', [('read', N, None, {'chips': ['Starts on: 01-JUL-25 [link]'], 'addr': '?id=lrfix&from_date=01-JUL-25', 'runs': 1})], state=sql(DAT))
case('d2-dayfirst', 'id=lrfix&from_date=13-07-2025', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "13-07-2025" is not a date.', 'runs': 0})], state=sql(DAT))
case('d2-two', 'id=lrfix&from_date=JUL%2025', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "JUL 25" can be two dates.', 'runs': 0})], state=sql(DAT))
case('d2-year', 'id=lrfix&from_date=2025', [('asked', N, None, {'askNote': rx('"2025" is not a date'), 'runs': 0})], state=sql(DAT))
case('d2-fy', 'id=lrfix&from_date=FY2025', [('asked', N, None, {'askNote': rx('"FY2025" is not a date'), 'runs': 0})], state=sql(DAT))
# the day that a rolling date stands for, on the answers bar; the address and what is sent stay as they were
case('d2-rolling', 'id=lrfix&from_date=TODAY-30', [('day', N, None, {'chips': ['Starts on: %s [link]' % day(-30)], 'tips': ['Set by this link (from_date=TODAY-30). Click to change it.'], 'addr': '?id=lrfix&from_date=TODAY-30', 'runs': 1})], state=sql(DAT))
FD = DAT.replace(']', '; forcedefault=01-JUL-24]')
# a question with an answer of its own (17 of 17 real ones): asked all the same, and Cancel takes the report's
case('d2-forced', 'id=lrfix&from_date=13-07-2025', [('asked', N, None, {'askNote': rx('"13-07-2025" is not a date'), 'askHas': '01-JUL-24', 'runs': 0}),
                                                   ('cancel', N, 'LK.press("cancel")', {'chips': ['Starts on: 01-JUL-24'], 'ask': None, 'runs': 1}),
                                                   ('again', N, 'LK.run()', {'chips': ['Starts on: 01-JUL-24'], 'ask': None, 'runs': 2})], state=sql(FD))
case('d2-forced-ok', 'id=lrfix&from_date=13-07-2025', [('given', N, '(async () => { await LK.type("2025-07-13"); await LK.press("ok"); })()', {'chips': ['Starts on: 13-JUL-25'], 'ask': None, 'runs': 1}), ('sent', N, SENT, rx('13-JUL-25')),
                                                      ('again', N, 'LK.run()', {'chips': ['Starts on: 13-JUL-25'], 'ask': None, 'runs': 2})], state=sql(FD))
case('d2-forced-fine', 'id=lrfix&from_date=07/13/2025', [('used', False, None, {'ask': None, 'runs': 1, 'chips': rx(r'13-JUL-25|07/13/2025')})], state=sql(FD))
RNG = '[PROMPT; name=span; type=date-range; message=Between]'
def rng(): return {'query': 'SELECT * FROM LR_FIXTURE WHERE D BETWEEN ' + RNG}
case('d2-range', 'id=lrfix&span=07-01-25..06-30-26', [('read', N, None, {'addr': '?id=lrfix&span=01-JUL-25..30-JUN-26', 'ask': None, 'runs': 1}), ('sent', N, SENT, rx('01-JUL-25.*30-JUN-26'))], state=rng())
case('d2-range-roll', 'id=lrfix&span=first%20day%20of%20last%20month..2025-07-01', [('asked', False, None, {'runs': 0, 'ask': rx('Between')})], state=rng())
case('d2-range-phrase', 'id=lrfix&span=07/01/2025..TODAY', [('half', N, None, {'addr': '?id=lrfix&span=01-JUL-25..TODAY', 'ask': None, 'runs': 1})], state=rng())
# the question's own box reads a typed date the same way
case('d2-box', 'id=lrfix', [('no', N, V('(async () => { await LK.type("13-07-2025"); LK.click(".modal-prompt-overlay [id$=_ok]"); await LK.sleep(300); return [LK.state().runs, LK.text(".modal-prompt-overlay .pnb-field-error")]; })()'),
                             [0, '"13-07-2025" is not a date. Pick one from the calendar, or write 2025-07-01 or 01-JUL-25.']),
                            ('yes', N, '(async () => { await LK.type("07-13-2025"); await LK.press("ok"); })()', {'chips': ['Starts on: 13-JUL-25'], 'runs': 1}), ('sent', N, SENT, rx('13-JUL-25'))], state=sql(DAT))

# ---- 4. answers for lists that come from the database -------------------------------------------------------------------------------
PI = '[PROMPT; name=pi_name; type=text; message=Who leads it; autofill=FAC.PI_NAME]'
PIF = PI.replace(']', '; forcedefault=Lee, Jo (0001)]')
PEOPLE = ['Lee, Jo (0001)', 'Smith, Ann (1234)', 'Smith, John (1111)', 'Smith, John (2222)', u'Pérez, José (5678)', "O'Brien, Pat (4321)"]
def who(name, chip=None): return {'chips': ['Who leads it: %s [link]' % name], 'ask': None, 'runs': 1, 'notices': []}
case('l2-case', 'id=lrfix&pi_name=smith,%20ann%20(1234)', [('found', N, None, dict(who('Smith, Ann (1234)'), addr='?id=lrfix&pi_name=Smith,%20Ann%20(1234)')), ('sent', N, SENT, rx(r'Smith, Ann \(1234\)'))], state=sql(PI), list=PEOPLE)
case('l2-exact', 'id=lrfix&pi_name=Smith,%20Ann%20(1234)', [('asis', False, None, who('Smith, Ann (1234)')), ('once', N, V('window.__lookups.length'), 1), ('again', N, V('(async () => { await LK.run(); await LK.run(); return window.__lookups.length; })()'), 1)], state=sql(PI), list=PEOPLE)
case('l2-bare', 'id=lrfix&pi_name=Smith,%20Ann', [('found', N, None, who('Smith, Ann (1234)'))], state=sql(PI), list=PEOPLE)
case('l2-order', 'id=lrfix&pi_name=Ann%20Smith', [('found', N, None, who('Smith, Ann (1234)'))], state=sql(PI), list=PEOPLE)
case('l2-accent', 'id=lrfix&pi_name=Perez,Jose', [('found', N, None, who(u'Pérez, José (5678)'))], state=sql(PI), list=PEOPLE)
case('l2-quote', 'id=lrfix&pi_name=o%27brien,%20pat', [('found', N, None, who("O'Brien, Pat (4321)"))], state=sql(PI), list=PEOPLE)
# two of them: asked, with the link's text in the box and the two under it
case('l2-several', 'id=lrfix&pi_name=Smith,%20John', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "Smith, John" stands for 2 entries of the list.', 'askHas': 'Smith, John', 'runs': 0}),
                                                     ('both', N, V('LK.suggested()'), ['Smith, John (1111)', 'Smith, John (2222)']),
                                                     ('picked', N, '(async () => { await LK.pick(1); await LK.press("ok"); })()', {'chips': ['Who leads it: Smith, John (2222)'], 'runs': 1, 'addr': '?id=lrfix'})], state=sql(PI), list=PEOPLE)
# no one: asked, also where the report has an answer of its own (rpt)
case('l2-none', 'id=lrfix&pi_name=Smith,%20Nora', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "Smith, Nora" is not in the list.', 'askHas': 'Smith, Nora', 'runs': 0}),
                                                  ('near', N, V('LK.suggested()'), ['Smith, Ann (1234)', 'Smith, John (1111)', 'Smith, John (2222)']),
                                                  ('own', N, 'LK.press("cancel")', {'chips': ['Who leads it: Lee, Jo (0001)'], 'runs': 1, 'ask': None})], state=sql(PIF), list=PEOPLE)
case('l2-fails', 'id=lrfix&pi_name=smith,%20ann', [('asis', False, None, {'chips': ['Who leads it: smith, ann [link]'], 'ask': None, 'runs': 1})], state=sql(PI), list=PEOPLE, listFails=True)
# the report looks for a part of it: any text will do, and no question to the database is asked
LIKE = {'query': "SELECT * FROM LR_FIXTURE WHERE A = 1 AND UPPER(PI) LIKE UPPER('%' || " + PI + " || '%')"}
case('l2-like', 'id=lrfix&pi_name=smi', [('asis', False, None, {'chips': ['Who leads it: smi [link]'], 'ask': None, 'runs': 1}), ('none', False, V('window.__lookups.length'), 0)], state=LIKE, list=PEOPLE)
case('l2-like-tpl', 'id=lrfix&pi_name=smi', [('asis', False, None, {'chips': ['Who leads it: smi [link]'], 'ask': None, 'runs': 1}), ('none', False, V('window.__lookups.length'), 0)], state=sql(PI.replace(']', '; template="AND PI LIKE :val"]')), list=PEOPLE)
case('l2-percent', 'id=lrfix&pi_name=Smith%25', [('asis', False, None, {'chips': ['Who leads it: Smith% [link]'], 'ask': None, 'runs': 1}), ('none', False, V('window.__lookups.length'), 0)], state=sql(PI), list=PEOPLE)
# a frame cannot ask: what is found is used, the rest runs as it is written
case('l2-frame', 'id=lrfix&pi_name=Ann%20Smith', [('found', False, None, {'runs': 1, 'ask': None, 'err': ''}), ('sent', N, SENT, rx(r'Smith, Ann \(1234\)'))], state=sql(PI), list=PEOPLE, body='embed-view')
case('l2-frame-none', 'id=lrfix&pi_name=Nobody', [('asis', False, None, {'runs': 1, 'ask': None, 'err': ''}), ('sent', False, SENT, rx('Nobody'))], state=sql(PI), list=PEOPLE, body='embed-view')
# a hidden value behind the name (fi-epa, where the name found no one): both are read, and the name is what the page shows
KEY = '[PROMPT; name=who; type=text; message=Who leads it; autofill=FAC.PI_NAME:UNIQUE_ID]'
KEYED = [{'label': 'Smith, Ann (1234)', 'value': 'AB-12-CD'}, {'label': 'Lee, Jo (0001)', 'value': 'FF-01-AA'}]
case('l2-key-name', 'id=lrfix&who=smith,%20ann', [('found', N, None, {'chips': ['Who leads it: Smith, Ann (1234) [link]'], 'addr': '?id=lrfix&who=AB-12-CD', 'runs': 1}), ('sent', N, SENT, rx('AB-12-CD')),
                                                 ('f5', N, ('open', None, 'id=lrfix&who=AB-12-CD'), {'chips': ['Who leads it: Smith, Ann (1234) [link]'], 'runs': 1})], state=sql(KEY), list=KEYED)
case('l2-key-none', 'id=lrfix&who=Smith,%20Nora', [('asked', N, None, {'askNote': rx('is not in the list'), 'askHas': 'Smith, Nora', 'runs': 0}),
                                                  ('nopick', N, V('(async () => { LK.click(".modal-prompt-overlay [id$=_ok]"); await LK.sleep(300); return [LK.state().runs, LK.text(".modal-prompt-overlay .pnb-field-error")]; })()'), [0, 'Pick a name from the list: type at least 3 letters, then choose one of the suggestions.'])], state=sql(KEY), list=KEYED)
# lists that are picked from
SEL = '[PROMPT; name=dept; type=select; message=Department; autofill=ORG.DEPT]'
DEPTS = ['010101-Chancellors Office and Staff', '110201-Chemistry', '110301-Physics', '140101-Agricultural, Human Sciences']
case('l2-select', 'id=lrfix&dept=110201-CHEMISTRY', [('found', N, None, {'chips': ['Department: 110201-Chemistry [link]'], 'addr': '?id=lrfix&dept=110201-Chemistry', 'ask': None, 'runs': 1})], state=sql(SEL), list=DEPTS)
case('l2-select-near', 'id=lrfix&dept=Physics', [('asked', N, None, {'askNote': 'This link\'s answer could not be used: "Physics" is not in the list.', 'askHas': '110301-Physics', 'runs': 0}),
                                                ('ok', N, 'LK.press("ok")', {'chips': ['Department: 110301-Physics'], 'runs': 1})], state=sql(SEL), list=DEPTS)
MSE = '[PROMPT; name=depts; type=multi-select; message=Departments; options=All; autofill=ORG.DEPT]'
case('l2-multi', 'id=lrfix&depts=110201-chemistry,140101-Agricultural,%20Human%20Sciences', [('both', N, None, {'chips': ['Departments: 110201-Chemistry, 140101-Agricultural, Human Scien... [link]'], 'ask': None, 'runs': 1}),
                                                                                           ('two', N, V('LK.sent().length'), 2)], state=sql(MSE), list=DEPTS)
case('l2-multi-part', 'id=lrfix&depts=110201-Chemistry,Astrology', [('asked', N, None, {'askNote': rx('"Astrology" is not in the list'), 'askHas': '110201-Chemistry', 'runs': 0})], state=sql(MSE), list=DEPTS)
case('l2-multi-own', 'id=lrfix&depts=all', [('label', N, None, {'chips': ['Departments: All [link]'], 'ask': None, 'runs': 1}), ('sent', N, SENT, rx('"All"'))], state=sql(MSE), list=DEPTS)
# a list that stops at its limit may have it all the same
case('l2-cut', 'id=lrfix&dept=Not%20in%20the%20first%20500', [('asis', False, None, {'chips': ['Department: Not in the first 500 [link]'], 'ask': None, 'runs': 1})], state=sql(SEL), list=['D%03d' % i for i in range(500)])
# a fixed list: a choice with a comma in it
FIX = '[PROMPT; name=units; type=multi-select; message=Units; options=\'Food, Bioprocessing\':FB,Design:D,\'Parks, Recreation, Tourism\':PRT]'
case('l2-comma', 'id=lrfix&units=Food,%20Bioprocessing,Design,parks,%20recreation,%20tourism', [('three', N, None, {'chips': ['Units: Food, Bioprocessing, Design, Parks, Recreation, To... [link]'], 'addr': '?id=lrfix&units=FB,D,PRT', 'ask': None, 'runs': 1})], state=sql(FIX))

# ---- 13. an empty answer is none ---------------------------------------------------------------------------------------------------
case('e2-text', 'id=lrfix&person=&rows=50', [('asked', N, None, {'ask': rx('Who'), 'askNote': None, 'runs': 0, 'addr': '?id=lrfix&rows=50'}), ('quiet', N, '(async () => { await LK.type("Lee"); await LK.press("ok"); })()', {'chips': ['Who: Lee'], 'sel': '50'}), ('none', False, NONE, [])], state=sql(TXT))
case('e2-forced', 'id=lrfix&from_date=', [('default', N, None, {'chips': ['Starts on: 01-JUL-24'], 'ask': None, 'runs': 1}), ('sent', N, SENT, rx('01-JUL-24'))], state=sql(FD))
case('e2-own', 'id=lrfix', [('mine', False, '(async () => { await LK.type("Lee"); await LK.press("ok"); })()', {'chips': ['Who: Lee']}), ('mine2', N, ('open', None, 'id=lrfix&person=%20'), {'chips': ['Who: Lee'], 'ask': None, 'runs': 1}), ('kept', False, V('LK.kept()'), {'Who': 'Lee'})], state=sql(TXT))
case('e2-select', 'id=lrfix&College=', [('asked', N, None, {'ask': rx('Pick a college'), 'askNote': None, 'runs': 0})], state=sql(COL))
case('e2-blank-choice', 'id=lrfix&College=', [('asis', False, None, {'ask': None, 'runs': 1})], state=sql(COL.replace('options=', 'options=All:,')))
case('e2-multi', 'id=lrfix&colleges=', [('none', False, None, {'ask': None, 'runs': 1})], state=sql(MUL))
case('e2-multi-min', 'id=lrfix&colleges=', [('asked', N, None, {'ask': rx('Colleges'), 'askNote': None, 'runs': 0})], state=sql(MUL.replace('options=', 'min=1; options=')))
case('e2-copies', 'id=lrfix&person=&person=Lee', [('given', N, None, {'chips': ['Who: Lee [link]'], 'ask': None, 'runs': 1, 'addr': '?id=lrfix&person=Lee'}), ('quiet', N, NONE, [])], state=sql(TXT))
case('e2-tile', 'id=lrfix&from_date=&other=&via=dashboard%20sales', [('default', N, None, {'chips': ['Starts on: 01-JUL-24'], 'ask': None, 'runs': 1}), ('quiet', False, NONE, [])], state=sql(FD))
# a tile whose maker left a question without an answer of its own empty: the tile editor writes name= for it, and a frame cannot ask
for _n, _q, _k in (('text', TXT, 'person'), ('date', DAT, 'from_date'), ('list', COL, 'College')):
    case('e2-tile-' + _n, 'id=lrfix&' + _k + '=&via=dashboard%20sales', [('runs', False, None, {'ask': None, 'runs': 1, 'err': ''}), ('quiet', False, NONE, [])], state=sql(_q), body='embed-view')
case('e2-box', 'id=lrfix&person=&via=infobox%20other', [('runs', False, None, {'ask': None, 'runs': 1, 'err': ''}), ('quiet', False, NONE, [])], state=sql(TXT), body='embed-view')
case('e2-hidden', 'id=lrfix&person=', [('asis', False, None, {'ask': None, 'runs': 1})], state=sql(TXT.replace('type=text', 'type=text; hidden')))

# ---- 8. spaces around & and =, and a # --------------------------------------------------------------------------------------------------
# test_links.php has every spelling; here: that the page then is what the link meant
case('s2-space', 'id=lrfix&rows=50%20&%20from_date=01-JUL-25', [('both', N, None, {'sel': '50', 'chips': ['Starts on: 01-JUL-25 [link]'], 'addr': '?id=lrfix&rows=50&from_date=01-JUL-25', 'ask': None}), ('quiet', False, NONE, [])], state=sql(DAT))
case('s2-amp', 'id=lrfix&search=R%20&%20D&rows=50', [('text', N, None, {'search': 'R & D', 'sel': '50'}), ('quiet', False, NONE, [])])
case('s2-hash', 'id=lrfix&search=Item%20#4&rows=50', [('whole', N, None, {'search': 'Item #4', 'sel': '50', 'addr': '?id=lrfix&search=Item%20%234&rows=50', 'hash': ''}), ('quiet', False, NONE, [])])
case('s2-hash-answer', 'id=lrfix&person=C#Sharp', [('why', N, NOTE, rx(r'^What follows the # in this link was not used: #Sharp\. Inside a link, write %23 for a #\.')), ('rest', False, None, {'chips': ['Who: C [link]'], 'hash': '#Sharp'})], state=sql(TXT))
case('s2-hash-place', 'id=lrfix&person=C#Sharp', [('quiet', False, NONE, [])], state=sql(TXT), box='<p id="Sharp">a place on the page</p>')
case('s2-hash-id', 'id=lrfix#top', [('quiet', False, NONE, [])])

# ---- 15. the report is not there ----------------------------------------------------------------------------------------------------------
GONE = {'status': 404, 'json': {'error': 'Report not found.'}}
def go(i=0): return V('(a => a && [a.textContent.trim(), a.getAttribute("href")])(document.querySelectorAll("#errorBox .pnb-state-actions a")[%d])' % i)
NEAR = {'kind': 'report', 'id': 'award-summary', 'title': 'Award <b>Summary</b>', 'why': 'near'}
case('n2-none', 'id=gone&from_date=01-JUL-25', [('card', N, None, {'err': 'Not foundThere is no report goneIt was deleted, or the link has a typo.Go to my reports'}), ('quiet', N, NONE, [])], miss='not_found', answer=GONE)
case('n2-near', 'id=award-sumary&from_date=01%20JUL&rows=50', [('card', N, None, {'err': 'Not foundThere is no report award-sumaryIt was deleted, or the link has a typo. Did you mean award-summary (Award <b>Summary</b>)?Open award-summaryGo to my reports'}),
                                                              ('rest', N, go(), ['Open award-summary', '/n2-near/harness.html?id=award-summary&from_date=01%20JUL&rows=50']), ('home', N, go(1), ['Go to my reports', 'index.php'])], miss='not_found', instead=NEAR, answer=GONE)
case('n2-renamed', 'id=awards&rows=50', [('card', N, None, {'err': 'New IDawards is now award-summaryThe ID of Award <b>Summary</b> was changed after this link was made.Open award-summaryGo to my reports'})], miss='not_found', instead=dict(NEAR, why='renamed'), answer=GONE)
case('n2-dash', 'id=dash-x&College=12&rows=50&search=Lee&theme=ember', [('card', N, None, {'err': 'Not a reportdash-x is a dashboardGrants at a glance has a page of its own.Open the dashboardGo to my reports'}),
                                                             ('rest', N, go(), ['Open the dashboard', 'dashboard.php?id=dash-x&College=12&search=Lee'])], miss='not_found', instead={'kind': 'dashboard', 'id': 'dash-x', 'title': 'Grants at a glance', 'why': 'same'}, answer=GONE)
# an editor's run answers with a row instead
case('n2-editor', 'id=award-sumary', [('card', N, None, {'err': rx(r'^Not foundThere is no report award-sumary.*Did you mean award-summary')})], role='editor', miss='not_found', instead=NEAR, answer={'data': [{'ERROR': 'Report Not Found (ID: award-sumary)'}]})
# gone from this browser's Recent reports for a reader too
case('n2-recent', 'id=gone', [('left', N, V('JSON.parse(localStorage.getItem("pnb_recent_reports")).map(r => r.id)'), ['other'])], miss='not_found', answer=GONE, ls={'pnb_recent_reports': [{'id': 'gone', 'title': 'x'}, {'id': 'other', 'title': 'y'}]})
case('n2-later', 'id=lrfix', [('open', False, None, {'shown': 60}), ('card', N, 'LK.run()', {'err': rx(r'^Not foundThere is no report lrfixIt was deleted, or its ID was changed, after this page was opened\.')})], answer=[None, GONE])
case('n2-download', 'id=award-sumary&download=csv', [('said', N, None, {'dl': rx(r'^There is no report award-sumary ?It was deleted, or the link has a typo\. Did you mean award-summary \(Award <b>Summary</b>\)\? ?Download it from award-summary$')}),
                                                     ('link', N, V('document.querySelector("#penumbraDownloadSplash a").getAttribute("href")'), '/n2-download/harness.html?id=award-summary&download=csv')], miss='not_found', instead=NEAR, answer=GONE)
# no access: nothing is known of the report's questions, so none is called unknown
case('n2-denied', 'id=secret&from_date=01-JUL-25', [('card', False, None, {'err': rx("You can't open this report")}), ('quiet', N, NONE, [])], miss='denied', answer={'error': 'Access Denied'})

# ---- 19. parts of a link that did nothing and said nothing ---------------------------------------------------------------------------------------
case('p2-api', 'id=lrfix&limit=5&format=csv', [('why', N, NOTE, rx(r'limit=5 was not used: it belongs to the JSON API \(json=1\)\. For the rows on a page write rows=100\..*format=csv was not used: it belongs to the JSON API \(json=1\)\. For a file write download=csv\.'))])
case('p2-api-one', 'id=lrfix&describe=1', [('why', N, NOTE, rx(r"^This link's describe=1 was not used: it belongs to the JSON API \(json=1\)\."))])
case('p2-token', 'id=lrfix&token=abcdef', [('quiet', False, NONE, [])])
# a snapshot takes the link's sort, and says what it cannot take
OWN = {'sortCriteria': [{'colIdentifier': 'V_AMOUNT', 'colIndex': 2, 'direction': 'desc'}]}
case('p2-snap-sort', 'id=lrfix&snap=7&sort=V_NAME|desc', [('sorted', N, None, {'sort': ['V_NAME desc']}), ('order', N, V('(r => r.length > 5 && r.every((x, i) => !i || r[i - 1].localeCompare(x) >= 0))([...document.querySelectorAll("#resultsTable tbody tr")].slice(0, 20).map(t => t.cells[2].textContent.trim()))'), True), ('quiet', False, NONE, [])], state=OWN, snapOf='lrfix')
case('p2-snap-own', 'id=lrfix&snap=7', [('own', False, None, {'sort': ['V_AMOUNT desc']})], state=OWN, snapOf='lrfix')
case('p2-snap-sort-none', 'id=lrfix&snap=7&sort=none', [('none', N, None, {'sort': []})], state=OWN, snapOf='lrfix')
case('p2-snap-sort-bad', 'id=lrfix&snap=7&sort=V_NAM', [('why', N, NOTE, rx(r'^The sort in this link skipped column not in this report: V_NAM \(did you mean V_NAME\?\)\.')), ('own', False, None, {'sort': ['V_AMOUNT desc']})], state=OWN, snapOf='lrfix')
case('p2-snap-mine', 'id=lrfix&snap=7&sort=V_NAME|desc', [('mine', False, 'LK.sortBy("V_ID")', {'sort': ['V_ID']})], state=OWN, snapOf='lrfix')
case('p2-snap-calc', 'id=lrfix&snap=7&calc=Twice%7C%7BV_AMOUNT%7D*2', [('why', N, NOTE, rx(r"^This link's calc was not used: a snapshot shows the columns it was saved with\."))], snapOf='lrfix')
case('p2-calc', 'id=lrfix&calc=Twice%7C%7BV_AMOUNT%7D*2', [('quiet', False, NONE, []), ('there', False, V('[...document.querySelectorAll("#tableHeader th")].some(t => /Twice/i.test(t.textContent))'), True)])
def view(**v): return base64.urlsafe_b64encode(zlib.compress(json.dumps(dict({'v': 1, 'm': 'flat'}, **v)).encode(), 9)).decode().rstrip('=')
case('p2-snap-view', 'id=lrfix&snap=7&view=' + view(s='V_STATUS = //Open//'), [('why', N, NOTE, rx(r"This link's view was not used: a snapshot does not open as a shared view\."))], snapOf='lrfix')
# a follow-up question that the link's own answers leave out
ASK = '[PROMPT; name=ask; type=select; message=Look by; options=PI:PI,Department:DEPT,Nothing:NO]'
def fol(cond): return {'query': 'SELECT * FROM LR_FIXTURE WHERE 1 = 1 AND ASK = ' + ASK + ' [PROMPT; name=pi; type=text; message=PI name; resultif=' + cond + '; template="AND PI = :val"]'}
case('p2-follow', 'id=lrfix&ask=DEPT&pi=Nora', [('why', N, NOTE, rx(r"^This link's pi=Nora was not used: it goes with ask=PI\.")), ('runs', False, None, {'runs': 1, 'ask': None, 'chips': ['Look by: Department [link]']})], state=fol('ask:PI'))
case('p2-follow-two', 'id=lrfix&ask=NO&pi=Nora', [('why', N, NOTE, rx(r'it goes with ask=PI or DEPT\.'))], state=fol('ask:PI|DEPT'))
case('p2-follow-not', 'id=lrfix&ask=DEPT&pi=Nora', [('why', N, NOTE, rx(r'it does not go with ask=DEPT\.'))], state=fol('ask:!DEPT'))
case('p2-follow-rx', 'id=lrfix&ask=DEPT&pi=Nora', [('why', N, NOTE, rx(r'it depends on the answer to ask\.'))], state=fol('ask:/^P/'))
case('p2-follow-used', 'id=lrfix&ask=PI&pi=Nora', [('used', False, None, {'chips': ['Look by: PI [link]', 'PI name: Nora [link]'], 'runs': 1}), ('quiet', False, NONE, [])], state=fol('ask:PI'))
case('p2-follow-empty', 'id=lrfix&ask=DEPT&pi=', [('quiet', False, NONE, [])], state=fol('ask:PI'))
TWICE = {'query': fol('ask:PI')['query'] + ' [PROMPT; name=pi; type=text; message=PI name; resultif=ask:DEPT; template="AND HEAD = :val"]'}
case('p2-follow-other', 'id=lrfix&ask=DEPT&pi=Nora', [('quiet', False, NONE, []), ('sent', False, SENT, rx('Nora'))], state=TWICE)
case('p2-follow-tile', 'id=lrfix&ask=DEPT&pi=Nora&via=dashboard%20x', [('quiet', False, NONE, [])], state=fol('ask:PI'))
# a filter on a column the report does not have, on a pivot
PIV = {'pivot': {'v': 2, 'rows': ['H_GROUP'], 'cols': ['V_STATUS'], 'vals': 'H_AMT', 'agg': ['sum'], 'aggLabels': ['Amt'], 'aggColOverrides': ['H_AMT'], 'aggFilters': None, 'aggFormulas': None, 'rowLayout': 'nested', 'colLayout': 'nested',
                 'sortOrder': 'asc', 'colSortOrder': 'asc', 'stickyColCount': 2, 'totalColAggs': None, 'totalRowAggs': None, 'totalRowAggLabels': None, 'totalRowAggBaseIdx': None, 'rankN': None, 'rankDir': None, 'rankAgg': None,
                 'rankOther': True, 'rankScope': None, 'noBreakdown': False, 'startExpanded': True, 'hideEmpty': False}}
PTXT = V('LK.text("#pivot-output-container")')
case('p2-piv-nocol', 'id=lrfix&search=V_STATU%20%3D%20//x//', [('said', N, PTXT, rx(r'The pivot has no cells ?This report has no column named V_STATU \(did you mean V_STATUS\?\)\. No rows reach the pivot')), ('once', False, NONE, [])], state=PIV)
case('p2-piv-none', 'id=lrfix&search=V_STATUS%20%3D%20//x//', [('said', False, PTXT, rx(r'The pivot has no cells ?No rows reach the pivot')), ('quiet', False, NONE, [])], state=PIV)
case('p2-piv-all', 'id=lrfix&search=NOSUCH%20!%3D%205', [('why', N, NOTE, rx(r'^The filter in this link \(search\) names a column this report does not have: NOSUCH\.')), ('cells', False, PTXT, rx('Open'))], state=PIV)
case('p2-piv-value', 'id=lrfix&search=Amt%20%3E%205', [('quiet', False, NONE, []), ('cells', False, PTXT, rx('Open'))], state=PIV)
case('p2-piv-file', 'id=lrfix&search=V_STATU%20%3D%20//x//&download=csv', [('said', N, None, {'dl': rx(r"^No row matches this link's filter.*This report has no column named V_STATU \(did you mean V_STATUS\?\)\."), 'files': []})], state=PIV, alerted=N)
case('p2-grp-nocol', 'id=lrfix&search=V_STATU%20%3D%20//x//', [('said', False, None, {'noMatch': rx(r'^This report has no column named V_STATU')}), ('once', False, NONE, [])], state={'groupBy': 'H_GROUP', 'groupStartDepth': 3})
# shade=, rows=none and cards=0 where they can do nothing
case('p2-shade-text', 'id=lrfix&shade=V_NAME,V_AMOUNT', [('why', N, NOTE, rx(r'^The shade in this link skipped V_NAME: only a column with numbers can be shaded\.'))])
case('p2-shade-ok', 'id=lrfix&shade=V_AMOUNT|bar', [('quiet', False, NONE, [])])
case('p2-shade-off', 'id=lrfix&shade=V_NAME|off', [('quiet', False, NONE, [])])
case('p2-shade-piv', 'id=lrfix&shade=V_AMOUNT', [('why', N, NOTE, rx(r'^The shade in this link colors the standard table, and this report opens as a pivot\.'))], state=PIV)
case('p2-none-piv', 'id=lrfix&rows=none', [('why', N, NOTE, rx(r"^This link's rows=none was not used: it hides the standard table, and this report shows a pivot\."))], state=PIV)
case('p2-none-grp', 'id=lrfix&rows=none', [('why', N, NOTE, rx(r'this report shows groups\.'))], state={'groupBy': 'H_GROUP', 'groupStartDepth': 3})
case('p2-none-cards', 'id=lrfix&rows=none&cards=1', [('why', N, NOTE, rx(r'this report shows cards\.'))])
case('p2-none-flat', 'id=lrfix&rows=none', [('quiet', False, NONE, []), ('hidden', False, V('document.body.classList.contains("pnb-data-hidden")'), True)], quiet=True)
case('p2-rows-piv', 'id=lrfix&rows=50', [('quiet', False, NONE, [])], state=PIV)
case('p2-board', 'id=lrfix&cards=0', [('why', N, NOTE, rx(r"^This link's cards=0 was not used: a Board always shows cards\."))], state={'groupBy': 'H_GROUP', 'groupStartDepth': 3, 'groupLayout': 'board'})
case('p2-cards-off', 'id=lrfix&cards=0', [('quiet', False, NONE, [])], state={'groupBy': 'H_GROUP', 'groupStartDepth': 3})
# charts that are there, without a row to draw
VIS = "vis('bar', 'V_STATUS', 'none', 'none', 'count', 10, 'By status', true, true, 400, 300, 'top', 'end', true, false, false, 'top', 'value', 'desc')"
case('p2-fs-nodata', 'id=lrfix&fullscreen=true&search=V_NAME%20%3D%20//zzz//', [('why', N, NOTE, rx(r"This link's fullscreen=true was not used: the charts of this report have no data with this filter\."))], state={'reportSnippet': VIS})
# the journal's columns are on the page, but a link cannot sort by them
case('p2-sort-jrn', 'id=lrfix&sort=Reviewed,V_NAME', [('why', N, NOTE, rx(r'^A link cannot sort by a journal column: Reviewed\.')), ('rest', False, None, {'sort': ['V_NAME']})], state={'viewOptions': {'journalEnabled': True, 'journalKeyColumns': ['V_ID'], 'journalToggles': [{'key': 'reviewed', 'label': 'Reviewed'}]}})
# a shared pivot whose maker widened a column
VNOTE = V('(async () => { await LK.until(() => LK.state().notices.some(t => /shared view/i.test(t)), 8000); return LK.state().notices.join(" / "); })()')
case('p2-view-wide', 'id=lrfix&view=' + view(m='pivot', p=PIV['pivot'], w={'PIVOT:H_GROUP': 300}), [('fine', N, VNOTE, no(rx('no longer in this report'))), ('shown', False, None, {'view': 'pivot'})], state=PIV)
case('p2-view-gone', 'id=lrfix&view=' + view(w={'NOSUCH': 300}), [('named', False, VNOTE, rx('no longer in this report.*NOSUCH'))])

# ---- 2. charts in a file that a link makes -------------------------------------------------------------------------------------------
BAR = "vis('bar', 'V_STATUS', 'V_AMOUNT', 'none', 'sum', 10, 'By status', true, true, 600, 300, 'top', 'end', true, false, false, 'top', 'value', 'desc')"
CHART = V('LK.chart()')
PRESS = '[...document.querySelectorAll("#reportSnippetOutput .snippet-action")].filter(x => /Go now/.test(x.textContent))[0].click();'
KEPT = ' window.__cv = document.querySelector("#reportSnippetOutput canvas"); '
# (2026-12-27, faultfix3) here the chart grows in for a minute, evenly: at the usual second it was whole before a busy PC had made the file, whoever finished it
SLOWLY = "var C; Object.defineProperty(window, 'Chart', { configurable: true, get: () => C, set: v => { C = v; v.defaults.animation.duration = 60000; v.defaults.animation.easing = 'linear'; } });"
case('f2-pdf', 'id=lrfix&download=pdf', [('whole', N, CHART, rx('^same'))], state={'reportSnippet': BAR}, early=SLOWLY)
case('f2-xls', 'id=lrfix&download=xls%7Cinclude', [('whole', N, CHART, rx('^same'))], state={'reportSnippet': BAR}, early=SLOWLY)
case('f2-still', 'id=lrfix&download=pdf', [('whole', False, CHART, rx('^same'))], state={'reportSnippet': BAR.replace("'end', true,", "'end', false,")})
case('f2-button', 'id=lrfix', [('whole', N, V('(async () => {' + KEPT + PRESS + ' return LK.chart(); })()'), rx('^same')),
                              ('not drawn again', N, V('window.__cv === document.querySelector("#reportSnippetOutput canvas")'), True)], state={'reportSnippet': BAR + " action(trigger, 'Go now', 'download_pdf')"})
case('f2-copy', 'id=lrfix', [('not drawn again', N, V('(async () => {' + KEPT + PRESS + ' await LK.sleep(900); return window.__cv === document.querySelector("#reportSnippetOutput canvas"); })()'), True)],
     state={'reportSnippet': BAR + " action(trigger, 'Go now', 'copy_csv')"})
case('f2-sort', 'id=lrfix', [('drawn again', False, V('(async () => {' + KEPT + PRESS + ' await LK.sleep(900); return window.__cv === document.querySelector("#reportSnippetOutput canvas"); })()'), False)],
     state={'reportSnippet': BAR + " action(trigger, 'Go now', 'sort|V_NAME|asc')"})

# ---- 7. a download link whose snapshot is gone ------------------------------------------------------------------------------------------
S7 = {'js': 'return R.map((r, i) => i % 25 === 0 ? Object.assign(r, {V_STATUS: "Archived"}) : r)', 'name': 'September close', 'at': '2026-10-01 10:00:00', 'by': 'jdoe', 'prompts': [{'name': 'College', 'value': 'Design'}]}
S8 = {'js': 'return R.slice(0, 50)', 'name': 'October close', 'at': '2026-11-02 10:00:00', 'by': 'SCHEDULER', 'notes': 'Scheduled task #12'}
SNAPS = {'7': S7, '8': S8, '5': {'fail': 500}}
WAYS = V('[...document.querySelectorAll("#penumbraDownloadSplash a")].map(a => a.getAttribute("href").replace(/^[^?#]*/, ""))')
def nofile(why, again=False): return {'dl': rx(r'^The snapshot could not be opened ?' + why + r' So there is no file\. ?Download today.s rows ?Or ' + ('try again, or ' if again else '') + r'open the report as it is today\.$'), 'files': [], 'runs': 0}
TODAY = ['?id=lrfix&download=csv', '?id=lrfix']
case('g2-99', 'id=lrfix&snap=99&snapview=report&download=csv', [('said', N, None, nofile(r'The snapshot of this link \(snap=99\) no longer exists: old ones are deleted, unless they are pinned\.')), ('ways', N, WAYS, TODAY)], snaps=SNAPS)
case('g2-word', 'id=lrfix&snap=latest-9&download=csv', [('said', N, None, nofile(r'No snapshot matches "latest-9" \(.+\) for this report\.')), ('ways', N, WAYS, TODAY)], snaps=SNAPS)
case('g2-none', 'id=lrfix&snap=latest&download=csv', [('said', N, None, nofile(r'This report has no server snapshots yet\.'))], snaps={})
case('g2-local', 'id=lrfix&snap=local%7C1700000000000&download=csv', [('said', N, None, nofile(r'This snapshot is kept in the browser it was taken in, and it is not in this one\.'))], snaps=SNAPS)
case('g2-local-bad', 'id=lrfix&snap=local%7Cx&download=csv', [('said', N, None, nofile(r'The link does not say which snapshot it means\.'))], snaps=SNAPS)
case('g2-500', 'id=lrfix&snap=5&download=csv', [('said', N, None, nofile(r'Server error\.', True)), ('ways', N, WAYS, ['?id=lrfix&download=csv', '#', '?id=lrfix'])], snaps=SNAPS)
case('g2-unread', 'id=lrfix&snap=4&download=csv', [('said', N, None, nofile(r'Its data could not be shown\.'))], snaps={'4': {'js': 'return R.slice(0, 5)', 'raw': '[{"rowData": 5}]', 'at': '2026-11-02 10:00:00'}})
# (2026-12-18) a plain list of rows goes to the view as the text it came as (snaplazy): broken, the view says so; a wrapped one is read first
case('g2-broken', 'id=lrfix&snap=4&download=csv', [('said', N, None, nofile(r'Its data could not be shown\.'))], snaps={'4': {'js': 'return R.slice(0, 5)', 'raw': '[{"rowData": ', 'at': '2026-11-02 10:00:00'}})
case('g2-broken-meta', 'id=lrfix&snap=4&download=csv', [('said', N, None, nofile(r'Its data could not be read\.'))], snaps={'4': {'js': 'return R.slice(0, 5)', 'raw': '{"_meta": {"cols": ["V_ID"]}, "rows": [{"rowData": ', 'at': '2026-11-02 10:00:00'}})
case('g2-refused', 'id=lrfix&snap=4&download=csv', [('said', N, None, nofile(r'You cannot open this snapshot\.'))], snaps={'4': {'js': 'return R.slice(0, 5)', 'refuse': 'You cannot open this snapshot.', 'at': '2026-11-02 10:00:00'}})
# the rest of the link goes with today's rows
case('g2-rest', 'id=lrfix&snap=99&search=V_STATUS%20%3D%20//Open//&sort=V_NAME&download=xls%7Cinclude', [('ways', N, WAYS, ['?id=lrfix&search=V_STATUS%20%3D%20%2F%2FOpen%2F%2F&sort=V_NAME&download=xls%7Cinclude', '?id=lrfix&search=V_STATUS%20%3D%20%2F%2FOpen%2F%2F&sort=V_NAME'])], snaps=SNAPS)
# on the report's own page the message and today's rows, as before; a page that has ended keeps its reason
case('g2-page', 'id=lrfix&snap=99', [('live', False, None, {'total': 60, 'runs': 1, 'notices': rx('Snapshot not found. Loading live data instead'), 'addr': '?id=lrfix'})], snaps=SNAPS)
case('g2-format', 'id=lrfix&snap=99&download=docx', [('first', N, None, {'dl': rx('^Unsupported download type'), 'files': [], 'runs': 0})], snaps=SNAPS)
case('g2-format-live', 'id=lrfix&download=docx', [('no run', N, None, {'dl': rx('^Unsupported download type'), 'files': [], 'runs': 0})])
# an earlier version that cannot be opened
ASOF = {'asOfError': "Viewing an earlier version is available to this report's editors only."}
case('g2-asof', 'id=lrfix&asof=11538&download=csv', [('said', N, None, {'dl': rx(r"^The earlier version could not be opened ?Viewing an earlier version is available to this report's editors only\. So there is no file\. ?Download today.s rows"), 'files': [], 'runs': 0}), ('ways', N, WAYS, TODAY)], vars=ASOF)
case('g2-asof-page', 'id=lrfix&asof=11538', [('live', False, None, {'total': 60, 'runs': 1, 'notices': rx('You are looking at the live report')})], vars=ASOF)
# a snapshot that is there: its date in the file name, and the download page says what the file holds
case('g2-ok', 'id=lrfix&snap=8&download=csv', [('name', N, None, {'files': rx(r'_snapshot_2026-11-02\.csv$'), 'runs': 0}), ('rows', False, V('LK.file().then(f => f.lines)'), 102),
                                              ('holds', N, None, {'dl': rx(r'^Your download has started ?Snapshot: October close, taken Nov 2, 2026, ')})], snaps=SNAPS)
case('g2-ok-answers', 'id=lrfix&snap=7&download=csv', [('holds', N, None, {'dl': rx(r'Snapshot: September close, taken Oct 1, 2026, .+? College: Design')})], snaps=SNAPS)
case('g2-live-name', 'id=lrfix&download=csv', [('name', False, None, {'files': no(rx('snapshot')), 'dl': rx('^Your download has started ?If it')})], snaps=SNAPS)
case('g2-answers', 'id=lrfix&from_date=07-01-25&college=12&search=V_STATUS%20%3D%20//Open//&download=csv', [('holds', N, None, {'dl': rx(r'^Your download has started ?Starts on: 01-JUL-25 . Pick a college: Design . Filter: V_STATUS = //Open// ?If it')})], state=sql(DAT, COL))
case('g2-left', 'id=lrfix&snap=8', [('in it', N, V('(async () => { window.jQuery("input[name=downloadFormat][value=csv]").prop("checked", true); window.jQuery("#confirmDownloadBtn").trigger("click"); await LK.until(() => window.__files.length, 8000); return window.__files[0].name; })()'), rx(r'_snapshot_2026-11-02\.csv$')),
                                   ('left', False, V('(async () => { (document.querySelector("#sbSnapRestore") || document.querySelector("#snapshotCautionIcon")).click(); await LK.until(() => window.__queries.length, 8000); await LK.settled(); window.jQuery("#confirmDownloadBtn").trigger("click"); await LK.until(() => window.__files.length > 1, 8000); return window.__files[1].name; })()'), no(rx('snapshot')))], snaps=SNAPS)

# ---- 16. the ends of a comparison ------------------------------------------------------------------------------------------------------
TITLE = V('document.title')
END = 'LK.endCmp()'
case('c2-ab-close', 'id=lrfix&snapab=7,8&snapkeys=V_ID', [('compared', False, V('LK.cmp()'), rx('Unchanged Rows')), ('no run', False, V('window.__queries.length'), 0), ('named', False, TITLE, rx('^Comparison: ')),
                                                         ('closed', N, END, {'total': 60, 'view': 'flat', 'runs': 1, 'addr': '?id=lrfix', 'err': ''}), ('title', N, TITLE, no(rx('Comparison')))], snaps=SNAPS, quiet=True)
case('c2-ab-grp', 'id=lrfix&snapab=7,8', [('closed', N, END, {'view': 'grouped', 'runs': 1, 'addr': '?id=lrfix'})], snaps=SNAPS, quiet=True, state={'groupBy': 'V_STATUS'})
case('c2-ab-filter', 'id=lrfix&snapab=7,8&search=V_STATUS%20%3D%20//Open//', [('closed', N, END, {'view': 'flat', 'runs': 1, 'addr': '?id=lrfix&search=V_STATUS%20%3D%20%2F%2FOpen%2F%2F', 'search': 'V_STATUS = //Open//'})], snaps=SNAPS, quiet=True)
case('c2-ab-ask', 'id=lrfix&snapab=7,8', [('asked', N, END, {'ask': rx('Pick a college'), 'runs': 0}), ('answer', N, '(async () => { await LK.type("12"); await LK.press("ok"); })()', {'total': 60, 'runs': 1})], snaps=SNAPS, quiet=True, state=sql(COL))
case('c2-cmp-close', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('compared', False, V('LK.cmp()'), rx('Unchanged Rows')), ('closed', N, END, {'total': 60, 'view': 'flat', 'runs': 1, 'addr': '?id=lrfix'})], snaps=SNAPS, quiet=True)
case('c2-live-close', 'id=lrfix&livecmp=other&lcp_FY=2025&rows=25', [('closed', N, END, {'total': 60, 'view': 'flat', 'runs': 1, 'addr': '?id=lrfix&rows=25'})], snaps=SNAPS, quiet=True, json='return {report_title: "Other", data: R.slice(0, 50), meta: {}}')
NOCMP = {'dl': rx(r"^A comparison cannot be downloaded by a link ?Open it, then use Download in its toolbar\. ?Open the comparison ?Or download the report's own rows\.$"), 'files': [], 'runs': 0}
case('c2-dl-ab', 'id=lrfix&snapab=7,8&download=csv', [('said', N, None, NOCMP), ('ways', N, WAYS, ['?id=lrfix&snapab=7%2C8', '?id=lrfix&download=csv'])], snaps=SNAPS)
case('c2-dl-cmp', 'id=lrfix&snapcmp=7&snapkeys=V_ID&download=pdf', [('said', N, None, NOCMP), ('ways', N, WAYS, ['?id=lrfix&snapcmp=7&snapkeys=V_ID', '?id=lrfix&download=pdf'])], snaps=SNAPS)
case('c2-dl-live', 'id=lrfix&livecmp=other&lcp_FY=2025&download=csv', [('said', N, None, NOCMP), ('ways', N, WAYS, ['?id=lrfix&livecmp=other&lcp_FY=2025', '?id=lrfix&download=csv'])], snaps=SNAPS)
case('c2-dl-snap', 'id=lrfix&snap=8&snapcmp=7&download=csv', [('the snapshot', False, None, {'files': rx(r'\.csv$'), 'runs': 0})], snaps=SNAPS)

# ---- 9. a comparison of many rows ------------------------------------------------------------------------------------------------------
# (a big group shows its first rows, and every file still has them all; 25,000 rows by 19 columns took 23.3 s before and 3.9 s now, timed by hand on 2026-12-08)
BIGS = {'7': {'js': 'return R.filter((r, i) => i % 40 !== 0).map((r, i) => i % 25 === 0 ? Object.assign(r, {V_STATUS: "Archived"}) : r).concat(R.slice(0, 60).map((r, i) => Object.assign({}, r, {V_ID: "OLD-" + i})))', 'name': 'September close', 'at': '2026-10-01 10:00:00', 'by': 'jdoe'},
        '8': {'js': 'return R.slice(0, 900)', 'name': 'October close', 'at': '2026-11-02 10:00:00', 'by': 'jdoe'}}
def grp(name, act=''):      # a group of the comparison: how many of its rows are drawn, the bar under them, the list in the toolbar
    return V('(async () => { var w = document.querySelector(\'#snapshotComparisonContainer .group-wrapper[data-group-key="%s"]\'), q = s => w.querySelector(s); %s await LK.sleep(700); var b = q(".pnb-gcap-bar"), l = document.querySelector("#pnbGcapRows"); '
             'return { rows: Array.from(w.querySelectorAll(":scope > .group-content > table > tbody > tr")).filter(r => r.getClientRects().length).length, bar: b ? b.innerText.replace(/\\s+/g, " ").trim() : null, list: l && !l.hidden && l.getClientRects().length ? l.querySelector("select").value : null }; })()' % (name, act))
OPEN = 'q(".group-header").click();'
CMPFILE = lambda f: V('(async () => { window.__files.length = 0; window.jQuery("input[name=downloadFormat][value=%s]").prop("checked", true); window.jQuery("#confirmDownloadBtn").trigger("click"); await LK.until(() => window.__files.length, 15000); var f = window.__files[0]; if (!/xlsx$/.test(f.name)) { var t = await f.blob.text(); return { ids: new Set(t.match(/\\b(?:ID|OLD)-\\d+/g)).size, last: /\\bID-1997\\b/.test(t) }; } var wb = new ExcelJS.Workbook(), n = {}; await wb.xlsx.load(await f.blob.arrayBuffer()); wb.eachSheet(s => { n[s.name] = s.rowCount; }); return n; })()' % f)
case('k2-cap', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('closed', False, grp('Unchanged Rows'), {'rows': 0}), ('list', N, grp('Unchanged Rows'), {'list': '200'}),
                                                   ('small', False, grp('New Rows', OPEN), {'rows': 50, 'bar': None}),
                                                   ('big', N, grp('Unchanged Rows', OPEN), {'rows': 200, 'bar': 'Showing the first 200 of 1,872 rows Show 200 more Show all 1,872'}),
                                                   ('more', N, grp('Unchanged Rows', 'q(".pnb-gcap-more") && q(".pnb-gcap-more").click();'), {'rows': 400, 'bar': rx('^Showing the first 400 of 1,872 rows')}),
                                                   ('csv', False, CMPFILE('csv'), {'ids': 2060, 'last': True}), ('xls', False, CMPFILE('xls'), {'Unchanged Rows': 1874}),
                                                   ('all', False, grp('Unchanged Rows', 'q(".pnb-gcap-all") && q(".pnb-gcap-all").click();'), {'rows': 1872, 'bar': None}),
                                                   ('gone with it', False, V('LK.endCmp().then(() => { var l = document.querySelector("#pnbGcapRows"); return [l ? !!l.getClientRects().length : "none", document.querySelectorAll("[data-pnb-gcap], .pnb-gcap-bar").length]; })'), [False, 0])],
     n=2000, snaps=BIGS, quiet=True)
case('k2-cap-all', 'id=lrfix&snapcmp=7&snapkeys=V_ID&rows=all', [('every row', False, grp('Unchanged Rows', OPEN), {'rows': 1872, 'bar': None})], n=2000, snaps=BIGS, quiet=True)
case('k2-cap-off', 'id=lrfix&snapcmp=7&snapkeys=V_ID&groupcap=off', [('every row', False, grp('Unchanged Rows', OPEN), {'rows': 1872, 'bar': None})], n=2000, snaps=BIGS, quiet=True)
case('k2-cap-ab', 'id=lrfix&snapab=7,8&snapkeys=V_ID', [('big', N, grp('Removed Rows', OPEN), {'rows': 200, 'bar': rx('^Showing the first 200 of 1,1')}),
                                                       ('filter', False, 'LK.filter("V_STATUS = //Open//")', {}), ('follows it', N, grp('Removed Rows'), {'rows': 200, 'bar': rx('^Showing the first 200 of [2-9]\\d\\d rows')}),
                                                       ('a few', False, 'LK.filter("V_ID = //ID-1901//")', {}), ('none over', False, grp('Removed Rows'), {'rows': 1, 'bar': None})], n=2000, snaps=BIGS, quiet=True)
# what it draws is what the old loop drew: the marks on a changed cell, both of its values, the report row behind a row, the totals
case('k2-cells', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('modified', False, V('(() => { var r = document.querySelector(\'#snapshotComparisonContainer [data-group-key="Modified Rows"] tbody tr\'), c = r.querySelector(".snap-cell-modified"); return !c ? "no mark" : [r.getAttribute("data-pnb-src-index"), r.cells[1].textContent, r.querySelector(".snap-key-col").textContent, c.title, c.querySelector(".snap-ba-was-val").textContent, c.querySelector(".snap-ba-now-val").textContent, c.querySelector(".snap-ba-now-only").textContent]; })()'),
                                                                     ['0', 'Modified Rows', 'ID-1001', 'Was: Archived', 'Archived', 'Pending', 'Pending']),
                                                                    ('removed', False, V('document.querySelector(\'#snapshotComparisonContainer [data-group-key="Removed Rows"] tbody tr\').getAttribute("data-pnb-src-index")'), '-1')],
     n=120, snaps={'7': {'js': 'return R.slice(0, 110).map((r, i) => i % 10 === 0 ? Object.assign(r, {V_STATUS: "Archived"}) : r).concat([Object.assign({}, R[0], {V_ID: "OLD-1"})])', 'name': 'September close', 'at': '2026-10-01 10:00:00', 'by': 'jdoe'}}, quiet=True)

# its work is counted, not timed: with one append for each cell and jQuery's sort of every row it was 20,000 steps
case('k2-work', 'id=lrfix&snapcmp=7&snapkeys=V_ID', [('steps', N, V('(async () => { var n = 0, N = Node.prototype, c = N.compareDocumentPosition, $ = window.jQuery, a = $.fn.append; N.compareDocumentPosition = function () { n++; return c.apply(this, arguments); }; $.fn.append = function () { n++; return a.apply(this, arguments); }; try { await LK.filter("V_AMOUNT > 0"); } finally { N.compareDocumentPosition = c; $.fn.append = a; } return n < 1500 ? "few" : "many: " + n; })()'), 'few'),
                                                    ('drawn', False, V('LK.cmp()'), rx('Unchanged Rows'))], n=2000, snaps=BIGS, quiet=True)

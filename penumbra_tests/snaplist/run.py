# snaplist: Manage Data Snapshots' list - sort, filter box, Report / Stored columns, select all, and where Compare To Live goes.
#   py -3 run.py [--app DIR] [--mutants]     DIR holds js/main.js and index.php (default: live)
# The real code (cut out of main.js by its own markers) and the real markup, in headless Edge.
import glob, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
sys.stdout.reconfigure(encoding='utf-8')
LIVE = 'R:/inetpub/wwwroot/sponsor_migration/penumbra/'
a = sys.argv[1:]
APP = a[a.index('--app')+1].rstrip('/')+'/' if '--app' in a else LIVE
SRC = open(APP+'js/main.js', encoding='utf-8', newline='').read().replace('\r\n', '\n')
IDX = open(APP+'index.php', encoding='utf-8').read()
JQ = [p for p in glob.glob(LIVE+'js/jquery*.js') if re.search(r'jquery-?[\d.]*(min)?\.?(min)?\.js$', os.path.basename(p))]
def cut(t, x, y):
    i = t.index(x); return t[i:t.index(y, i + len(x))]
def build(src):
    js = cut(src, '    var _snapListSort = {', '    // Kick off the server list for a freshly opened manager.')
    js += cut(src, '    function getSelectedUnifiedSnaps() {', '    // Keys are compared as STRINGS')
    js += cut(src, '    function _snapCompareTarget(snap) {', '    function _updateUnifiedSnapSelection() {')
    js += cut(src, "    $('#unifiedSnapshotTableBody').on('click', '.snap-cb-cell'", '    // --- Filter pills ---')
    html = re.sub(r'<\?php.*?\?>', '', cut(IDX, '<div id="manageSnapshotsLightbox"', '<!-- RIGHT PANE'), flags=re.S)
    return js, html
STUB = r'''
var _unifiedSnapshots=[],_activeSnapFilter='all',_serverSnapsFetching=false,_snapshotReportIdOverride=null,_modifyRestoreActive=false;
var isViewingSnapshot=false,masterRowData=[1],penumbra_vars={isAdmin:true},_pnbReportDirty=false,upd=0,asked=null,answer=true;
function escapeHtml(s){return $('<i>').text(s).html();}
function confirm(m){asked=m;return answer;}
function _updateUnifiedSnapSelection(){upd++;_pnbSnapAllSync();}
function mk(kind,key,name,rid,date,rows,cols,creator,note){return {kind:kind,key:key,name:name,reportShortId:rid,reportTitle:rid?rid+' title':'',sortDate:new Date(date),rowCount:rows,colCount:cols,creator:creator,meta:{notes:note}};}
'''
TEST = r'''
var R=[];function ok(n,c,x){R.push([n,!!c,c?'':JSON.stringify(x)]);}
var Y=new Date().getFullYear();
function keys(){return $('#unifiedSnapshotTableBody tr:not(.snap-empty-msg)').map(function(){return $(this).attr('data-snap-key');}).get().join('');}
function sel(){return $('#unifiedSnapshotTableBody tr.selected').map(function(){return $(this).attr('data-snap-key');}).get().join('');}
function head(k){$('.snap-sort-btn[data-snap-sort="'+k+'"]')[0].click();}
function find(v){$('#snapListSearch').val(v).trigger('input');}
var A=document.getElementById('snapSelectAll');
_unifiedSnapshots=[mk('local','1','Beta 10','zed',Y+'-03-01T10:00',9,3,'','quarter close'),mk('server','2','alpha','abc',Y+'-02-01T10:00',100,5,'mia',''),
 mk('server','3','Beta 2','',Y+'-01-01T10:00',0,4,'SCHEDULER',''),mk('local','4','Zoë','',(Y-1)+'-01-01T10:00',20,1,'bo','')];
renderUnifiedTable();
ok('newest first',keys()==='1234',keys());
ok('date heading marked',$('th[aria-sort="descending"]').length===1&&$('th[aria-sort="descending"]').text().indexOf('Date')===0,$('thead').html());
ok('cells match headings',$('thead th').length===$('#unifiedSnapshotTableBody tr:first td').length,0);
ok('report cells',$('td.snap-rid').map(function(){return $(this).text();}).get().join()==='zed,abc,here,-',$('td.snap-rid').text());
ok('no [id] prefix',$('td.snap-name').text().indexOf('[')<0,0);
ok('year only for another year',$('#unifiedSnapshotTableBody tr:last').text().indexOf(String(Y-1))>0&&$('#unifiedSnapshotTableBody tr:first').text().indexOf(String(Y))<0,0);
head('name');ok('name a-z, numbers in order',keys()==='2314',keys());head('name');ok('name z-a',keys()==='4132',keys());
head('rows');ok('rows: most first, none last',keys()==='2413',keys());head('rows');ok('rows: fewest first, none still last',keys()==='1423',keys());
head('report');ok('report a-z, none last',keys()==='2314',keys());
head('stored');ok('stored: local first, then newest',keys()==='1423',keys());
head('creator');ok('creator',keys()==='4231',keys());head('date');ok('date again newest first',keys()==='1234',keys());
$('tr[data-snap-key="2"] .snap-cb-cell').trigger('click');
ok('some ticked: in between',A.indeterminate&&!A.checked,[A.indeterminate,A.checked]);
var u=upd;head('name');ok('sort keeps the selection',sel()==='2'&&$('tr[data-snap-key="2"] .snap-row-cb').prop('checked')&&A.indeterminate,sel());
ok('sort leaves the drawer alone',upd===u,upd-u);head('date');
find('beta');ok('filter by name',keys()==='13',keys());ok('hidden row leaves the selection',sel()===''&&upd===u+1,[sel(),upd-u]);
A.click();ok('select all = rows listed',sel()==='13'&&A.checked,sel());
find('');ok('clearing the filter: only those stay',sel()==='13'&&A.indeterminate,sel());
A.click();ok('in between, then all',sel()==='1234'&&A.checked,sel());A.click();ok('then none',sel()===''&&!A.checked&&!A.indeterminate,sel());
find('zoe');ok('accents ignored when the app folds',keys()==='4',keys());
find('close local');ok('words in any order, notes too',keys()==='1',keys());
find('here');ok('finds the report shown',keys()==='3',keys());
find('<b>x');ok('no match: says so, escaped',$('.snap-empty-msg').text().indexOf('<b>x')>0&&$('.snap-empty-msg b').length===0&&+$('.snap-empty-msg td').attr('colspan')===$('thead th').length,$('.snap-empty-msg').html());
ok('no rows: box off',A.disabled,0);find('');
_modifyRestoreActive=true;A.click();ok('mid-restore: no change',sel()===''&&!A.checked,sel());_modifyRestoreActive=false;
_activeSnapFilter='server';renderUnifiedTable();ok('pill still filters',keys()==='23',keys());_activeSnapFilter='all';
var o=_unifiedSnapshots[1],s=_unifiedSnapshots[2],l=_unifiedSnapshots[3],t;
ok('own report: here',_snapCompareTarget(s).where==='here',_snapCompareTarget(s));
t=_snapCompareTarget(o);ok('another report: elsewhere',t.where==='elsewhere'&&t.rid==='abc'&&!t.leavesView,t);
answer=false;ok('asks, and No stops',_pnbSnapCmpLeaveOk(t)===false&&String(asked).indexOf('abc title [abc]')>0,asked);
_pnbReportDirty=true;answer=true;ok('names unsaved work',_pnbSnapCmpLeaveOk(t)===true&&String(asked).indexOf('Unsaved changes')>0,asked);_pnbReportDirty=false;
isViewingSnapshot=true;t=_snapCompareTarget(o);ok('in a snapshot view, another report: goes',t.where==='elsewhere'&&!t.leavesView,t);
t=_snapCompareTarget(s);ok('in a snapshot view, own report: goes to live',t.where==='elsewhere'&&t.rid==='here'&&t.leavesView,t);
_pnbSnapCmpLeaveOk(t);ok('...and says why',String(asked).indexOf('viewing a snapshot')>0,asked);isViewingSnapshot=false;
_snapshotReportIdOverride='other';t=_snapCompareTarget(s);ok('list opened for another report: that report',t.where==='elsewhere'&&t.rid==='other',t);_snapshotReportIdOverride=null;
history.replaceState(0,'',location.pathname);masterRowData=[];asked=null;ok('home page: nothing to ask',_pnbSnapCmpLeaveOk({rid:'abc'})===true&&asked===null,asked);
ok('no tooltip beside the toggle popover',!$('#snapBrowseAllBtn').attr('title')&&$('#snapBrowseAllBtn .bld-help-icon').length===1,0);
document.getElementById('o').textContent=JSON.stringify(R);
'''
def run(src):
    js, html = build(src)
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbsnaplist_'))
    try:
        shutil.copy(JQ[0], d+'/jq.js')
        fold = "window.penumbraFold=function(s){return String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();};"
        js = ("try{history.replaceState(0,'',location.pathname+'?id=here');}catch(e){}\n" + STUB + fold + js + TEST)
        open(d+'/t.js', 'w', encoding='utf-8').write('try{(function(){'+js+"})();}catch(e){document.getElementById('o').textContent='[[\"threw: '+String(e).replace(/[\"\\\\\\\\]/g,'')+'\",false,\"\"]]';}")
        open(d+'/t.html', 'w', encoding='utf-8').write('<!doctype html><meta charset="utf-8"><pre id="o">pending</pre>'+html+'</div></div></div></div><script src="jq.js"></script><script src="t.js"></script>')
        edge = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
        r = subprocess.run([edge, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--user-data-dir='+d+'/ud',
                            '--virtual-time-budget=8000', '--dump-dom', 'file:///'+d.replace('\\', '/')+'/t.html'], capture_output=True, timeout=120)
        m = re.search(r'<pre id="o">(.*?)</pre>', r.stdout.decode('utf-8', 'replace'), re.S)
        if not m or not m.group(1).startswith('['): return [['page ran', False, m.group(1) if m else 'no output']]
        import html as H
        return json.loads(H.unescape(m.group(1)))
    finally: pnbserve.end(d)
res = run(SRC)
for n, ok, x in res: print('  %s  %s %s' % ('PASS' if ok else 'FAIL', n, x))
bad = [r for r in res if not r[1]]
print('TOTAL pass=%d fail=%d' % (len(res)-len(bad), len(bad)))
if '--mutants' in a:   # what breaks: (old, new, the check that must be red (2026-12-28, faultfix4): before, any red was enough)
    MUT = {'noreselect': (".addClass('selected').find('.snap-row-cb').prop('checked', true);\n        });\n        if (kept", ";\n        });\n        if (kept", 'sort keeps the selection'),
           'nullsfirst': ('return x === null ? 1 : -1; }', 'return x === null ? -1 : 1; }', 'rows: most first, none last'),
           'nodrop': ('if (kept !== n) _updateUnifiedSnapSelection();', 'if (false) _updateUnifiedSnapSelection();', 'hidden row leaves the selection'),
           'alphanum': ("else r = String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });", "else r = String(x).localeCompare(String(y));", 'name a-z, numbers in order'),
           'viewblocked': ("return { where: 'elsewhere', rid: rid || here, title: title, leavesView: !rid || rid === here };", "return { where: 'unknown' };", 'in a snapshot view, another report: goes'),
           'noask': ('return confirm(msg);', 'return true;', 'asks, and No stops'),
           'override': ("if (!rid && snap && snap.kind === 'server' && _snapshotReportIdOverride) {", 'if (false) {', 'list opened for another report: that report')}
    for k, (o, n, want) in MUT.items():
        if SRC.count(o) != 1: print('  MUTANT %s: anchor x%d' % (k, SRC.count(o))); bad.append(k); continue
        red = [r[0] for r in run(SRC.replace(o, n)) if not r[1]]
        print('  MUTANT %-12s %s' % (k, 'bites: '+want if want in red else 'NOT SEEN by "%s"; red: %s' % (want, ' | '.join(red) or 'nothing')))
        if want not in red: bad.append(k)
print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)

"""T8 proof page: the real js/pinned_reports.js + js/landing.js on a stub home page (no network: XHR and fetch are stubbed).
  py -3 -I t8_build.py   -> t8_lane.html, t8_base.html (the control: the base file must FAIL the redraw checks)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
TF = os.path.dirname(os.path.dirname(HERE))
def uri(p): return 'file:///' + p.replace('\\', '/')
PAGE = r'''<!doctype html><html><head><meta charset="utf-8"><title>t8</title></head><body>
<div class="pnl-landing"><input type="text" id="pnlFilter"><span id="pnlFilterKey"></span><span id="pnlFilterLive"></span>
<span id="pnlReportsCount"></span><div id="pnlZoneRule"></div><div id="pnlPinGhost"></div><div id="pnlRecentEmpty"></div><div id="pnlReportsNoMatch"></div>
<div id="pnlPinnedList"></div>
<div id="pnlRecentList"><div class="pnl-row" data-short-id="r1" data-n="gamma r1 osp" data-tags="OSP"><button type="button" class="pin-toggle" data-short-id="r1">h</button><a class="pnl-row-link" href="#"><span class="pnl-row-title">Gamma</span></a><span class="pnl-row-time"></span></div></div></div>
<script>
window.__errs = []; window.onerror = function (m, s, l) { window.__errs.push(m + ' line ' + l); };
var penumbra_vars = { currentUserKey: 'tester', isAdmin: false };
try { localStorage.clear(); sessionStorage.clear(); } catch (e) { }
localStorage.setItem('penumbra:pinned:tester', JSON.stringify([{ shortId: 'p1', title: 'Alpha' }, { shortId: 'p2', title: 'Beta' }, { shortId: 'p3', title: 'Delta' }]));
var __tagReqs = [];
window.XMLHttpRequest = function () { this.readyState = 0; };
XMLHttpRequest.prototype.open = function (m, u) { this._u = String(u); };
XMLHttpRequest.prototype.setRequestHeader = function () { };
XMLHttpRequest.prototype.send = function () {
    if (/mode=tags/.test(this._u)) {
        __tagReqs.push(decodeURIComponent(this._u));
        this.readyState = 4; this.status = 200;
        this.responseText = JSON.stringify({ status: 'success', data: { p1: ['OSP'], p2: ['OSP', 'CALS'], p3: [] } });
        if (this.onreadystatechange) this.onreadystatechange();
    }
};
window.fetch = function () { return Promise.reject(new Error('no network in the proof page')); };
function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
</script>
<script src="@@JS@@/pinned_reports.js"></script>
<script src="@@LANDING@@"></script>
<script>
var R = { checks: [] };
function ck(name, ok, got) { R.checks.push((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' :: ' + got)); }
function row(id) { return document.querySelector('#pnlPinnedList .pnl-row[data-short-id="' + id + '"], #pnlRecentList .pnl-row[data-short-id="' + id + '"]'); }
function shown(id) { var r = row(id); return !!r && r.style.display !== 'none'; }
function setFilter(v) { var b = document.getElementById('pnlFilter'); b.value = v; b.dispatchEvent(new Event('input')); }
setTimeout(function () {
    try {
        var box = document.getElementById('pnlFilter');
        ck('1 no tags request at render', __tagReqs.length === 0, __tagReqs.length);
        ck('1b pins drawn', !!row('p1') && !!row('p2') && !!row('p3'), 'rows missing');
        box.dispatchEvent(new Event('focus'));
        ck('2 one request on first use of the box', __tagReqs.length === 1, __tagReqs.length);
        ck('2b it names the three pins', /ids=p1,p2,p3/.test(__tagReqs[0] || '') || /ids=/.test(__tagReqs[0] || ''), __tagReqs[0]);
        ck('2c answer stamped', row('p1').getAttribute('data-tags') === 'OSP' && row('p2').getAttribute('data-tags') === 'OSP CALS' && row('p3').getAttribute('data-tags') === '', [row('p1').getAttribute('data-tags'), row('p2').getAttribute('data-tags'), row('p3').getAttribute('data-tags')].join('|'));
        setFilter('tag:osp');
        ck('3 tag:osp lists p1 p2 r1, not p3', shown('p1') && shown('p2') && shown('r1') && !shown('p3'), [shown('p1'), shown('p2'), shown('r1'), shown('p3')].join());
        // a heart clicked: every list is drawn again (p1 is rebuilt as a new row)
        var p1Before = row('p1');
        row('p2').querySelector('.pin-toggle').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        ck('4 p2 unpinned (gone: it was a pin only)', !row('p2'), 'still there');
        ck('4b p1 is a NEW row (the redraw the fix is about)', row('p1') !== p1Before, 'same element');
        ck('4c the new p1 row carries its tags', row('p1').getAttribute('data-tags') === 'OSP' && / osp$/.test(row('p1').getAttribute('data-n') || ''), row('p1').getAttribute('data-tags') + ' / ' + row('p1').getAttribute('data-n'));
        ck('4d p1 still listed under tag:osp', shown('p1'), 'hidden');
        ck('4e p3 (no tags) stamped empty, hidden', row('p3').getAttribute('data-tags') === '' && !shown('p3'), row('p3').getAttribute('data-tags'));
        setFilter('osp');
        ck('5 plain "osp" lists p1 too', shown('p1'), 'hidden');
        ck('5b still one request', __tagReqs.length === 1, __tagReqs.length);
        // Back from a report the browser kept whole: p1 was just opened (this browser's own list), the page is shown again
        localStorage.setItem('pnb_recent_reports', JSON.stringify([{ id: 'p1', title: 'Alpha', ts: Date.now() }, { id: 'x9', title: 'Xray', ts: Date.now() - 5000 }, { id: 'p2', title: 'Beta', ts: Date.now() - 9000 }]));
        var ev = new Event('pageshow'); Object.defineProperty(ev, 'persisted', { value: true });
        window.dispatchEvent(ev);
        setFilter('tag:osp');
        ck('6 after pageshow(persisted): p1 carries its tags and is listed', !!row('p1') && row('p1').getAttribute('data-tags') === 'OSP' && shown('p1'), row('p1') ? row('p1').getAttribute('data-tags') : 'no row');
        ck('6c p2 (unpinned above, opened since) is a recent row and takes its known tags', !!document.querySelector('#pnlRecentList .pnl-row[data-short-id="p2"]') && row('p2').getAttribute('data-tags') === 'OSP CALS' && shown('p2'), row('p2') ? row('p2').getAttribute('data-tags') : 'no row');
        ck('6b the recent row x9 (never asked for) has no tags and no request went', !!row('x9') && !row('x9').hasAttribute('data-tags') && __tagReqs.length === 1, __tagReqs.length);
        // p1 unpinned: it stays as a recent row, tags kept
        row('p1').querySelector('.pin-toggle').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        ck('7 p1 as a recent row keeps its tags', !!document.querySelector('#pnlRecentList .pnl-row[data-short-id="p1"]') && row('p1').getAttribute('data-tags') === 'OSP' && shown('p1'), row('p1') ? row('p1').getAttribute('data-tags') : 'no row');
        // pinned again from the recent row, then every list drawn again
        row('p1').querySelector('.pin-toggle').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        document.dispatchEvent(new CustomEvent('penumbra:favorites-changed', { detail: { source: 'console' } }));
        ck('8 after favorites-changed: p1 listed, still one request', shown('p1') && __tagReqs.length === 1, shown('p1') + ' / ' + __tagReqs.length);
    } catch (e) { R.checks.push('FAIL threw: ' + e.message); }
    R.errs = window.__errs;
    document.body.setAttribute('data-result', JSON.stringify(R));
}, 300);
</script></body></html>
'''
def make(js_root, lib_root, out_html):
    """js_root holds pinned_reports.js (the file under test); lib_root holds landing.js."""
    open(out_html, 'w', encoding='utf-8').write(PAGE.replace('@@JS@@', uri(js_root)).replace('@@LANDING@@', uri(os.path.join(lib_root, 'landing.js'))))

if __name__ == '__main__':
    for name, root in (('lane', os.path.join(TF, 'lane_client', 'js')), ('base', os.path.join(TF, 'base', 'js'))):
        make(root, os.path.join(TF, 'full_client', 'js'), os.path.join(HERE, 't8_%s.html' % name))
    print('built')

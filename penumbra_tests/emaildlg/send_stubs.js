// Stubs for part_send.py's page: what the lifted main.js code calls outside the Email dialog.
var __toasts = [], __alerts = [], __logs = [], __ajax = [], __caps = [];
var __rowCount = 10;
window.__reached = 0;      // builds started
window.__cover = 0;        // the loading cover is up
window.__asks = [];        // the page as it was each time share.php was asked for the hour's count
window.__onAsk = null;     // what happens on the page meanwhile
window.__lapsed = false;   // the sign-in check's answer
window.__unhandled = '';
window.__quota = { status: 'ok', used: 3, limit: 30, max_recipients: 50, max_message_bytes: 9728000, next_free_in_s: 0 };
window.PENUMBRA_MAX_MESSAGE_BYTES = 9728000;
window.alert = function (m) { __alerts.push(String(m)); };
function show_text(t, d, o) { __toasts.push({ t: String(t), d: d, o: o || null }); }
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function htmlEncode(s) { return escapeHtml(s); }
function showLoading() { window.__cover = 1; }
function hideLoading() { window.__cover = 0; }
// The build reads this first (no charts are ticked): the tests stop it there, and Send's own catch ends the send.
Object.defineProperty(window, '_pnbLazyCols', { get: function () { window.__reached++; throw new Error('STOP_AT_BUILD'); } });
function penumbraLogEmail(a, f) { __logs.push({ a: a, f: f || null }); }
function _pnbAsOfBlocked() { return false; }
function _pnbEmailRowCount() { return __rowCount; }
function commitPendingRecipients() { return ''; }
function penumbraLooksLikeEmail(e) { return /^[^@\s;,]+@[^@\s;,]+\.[A-Za-z]{2,}$/.test(e); }
function _pnbSnippetChartsPaused() { return false; }
function _pnbMailLiveLink() { return { url: '' }; }
function penumbraNotesColSkipped() { return false; }
function addEmailCapsule(e) {
    e = String(e).trim().toLowerCase();
    __caps.push(e);
    $('<span class="email-capsule"></span>').data('email', e).text(e).insertBefore('#emailInputReal');
}
function updatePdfOptionState() { }
function initEmailAutocomplete() { }
function stripHtml(s) { return String(s); }
function getReportTitle() { return 'Report Title'; }
function handleSessionExpiredError() { }
function setWysiwygBudget() { }
function penumbraPivotBodyRowCount() { return $('#pivotResultTable tbody tr').length; }
window.penumbraServerDate = function (v) { return new Date(typeof v === 'string' ? v.replace(/^(\d{4}-\d\d-\d\d) (?=\d)/, '$1T') : v); };
$.ajax = function (o) {
    __ajax.push(o);
    var d = $.Deferred();
    if (o.data && o.data.quota_only === '1') {
        window.__asks.push({ cover: window.__cover, sending: window.__T.ev('_pnbEmailSending'), closing: $('#emailLightbox').is(':animated') || !$('#emailLightbox').is(':visible') });
        setTimeout(function () {
            if (window.__onAsk) window.__onAsk();
            if (window.__quota === 'fail') d.reject({ status: 500 }, 'error'); else d.resolve(window.__quota);
        }, 5);
    }
    return d.promise();
};
window.addEventListener('unhandledrejection', function (e) { window.__unhandled += String(e.reason && e.reason.stack || e.reason) + '\n'; });

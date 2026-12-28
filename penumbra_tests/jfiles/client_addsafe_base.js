// (2026-12-26, addfiles) What client_addsafe_tests.js and client_addlost_tests.js share, after client_add_base.js: what was sent, what is there, what the
// form says, and a server that refuses a file or gives no answer.
function names1() { return names().sort().join(','); }
function sentNames() { return adds().map(function (q) { return q.file_name; }).join(','); }
function only(re, ans) { S.fail = function (q) { return q.action === 'add' && re.test(q.file_name) ? (typeof ans === 'function' ? ans(q) : ans) : null; }; }
function who() { return say('.jf-a-who'); }
function no() { return say('.jf-a-no'); }
function isPriv() { var $b = $('.jf-a-private'); return $b.length ? ($b.prop('checked') ? 'on' : 'off') + ($b.prop('disabled') ? ' shut' : '') : 'none'; }
function sentPriv() { return adds().map(function (q) { return q.file_name + ':' + (q['private'] || '-'); }).join(); }
function there(n) { return S.notes.filter(function (x) { return x.ATTACH_NAME === n; }).length; }
function state(k) { return A(k).find('.jf-a-state').text(); }
function kind() { return $('#journalStatusLine').attr('data-kind'); }
function lose(re, late) { var n = 0; S.fail = function (q) { if (q.action !== 'add' || !re.test(q.file_name) || n++) return null; if (late) setTimeout(function () { addNote(q); }, late); return { net: true }; }; }   // the next post of such a file gets no answer; late: the server has it all the same, so many ms later
async function types(ts) { S.types = clone(ts); await window.PenumbraJournal.reload(); await wait(80); }
function half(k, which, v) { var x = A(k).find(which === 'exp' ? '.journal-doc-exp' : '.journal-doc-date')[0]; x.focus(); x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.blur(); return wait(20); }
function raw(k, which) { return A(k).find(which === 'exp' ? '.journal-doc-exp' : '.journal-doc-date')[0].value; }
var NOT = { status: 400, json: { status: 'error', message: 'Not this one.' } }, OUTX = { status: 401, json: { status: 'error', message: 'Expired' }, hdr: { 'X-Penumbra-Auth': 'expired' } };
var LOOKS = 'No answer came back. Looking whether it was added\u2026', LOOK = /^No answer came back\. Looking whether it was added/, NOTIN = 'No answer came back, and the file was not in the list. Press Add again in a moment: it is looked for once more first.';
var T4 = [{ name: 'Budget', group: '', months: null }, { name: 'Consent', group: 'IACUC', months: null }, { name: 'Protocol', group: 'IACUC', months: 36 }, { name: 'MOU', group: 'Lab', months: null }];

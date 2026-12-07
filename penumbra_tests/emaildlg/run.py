"""emaildlg: the Email dialog (recipients, Send, Make this recurring, the email-safe pass, its colours) and share.php. See README.md.

    py -3 run.py [--app FOLDER] [--part send,recip,safe,php,look] [--mutants [PATTERN]] [-v]

FOLDER is an app folder (default: the live site, read only). Nothing is served and nothing is sent. --mutants also breaks one
line at a time and expects the named checks to go red (about 6 minutes). Exit code 0 = green."""
import concurrent.futures
import importlib
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), '_lib'))
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PARTS = ['send', 'recip', 'safe', 'php', 'look']
MAIN, SHARE = 'js/main.js', 'share.php'

# (part, file, what breaks, old text (once), new text, a pattern one failing check's name must match)
MUTANTS = [
    ('send', MAIN, 'the dialog coming back still runs its old animation', "const box = $('#emailLightbox').stop(true, true).css('display', 'flex')[0];",
     "const box = $('#emailLightbox').fadeIn()[0];", r'.'),
    ('send', MAIN, 'a stop notice no longer follows the draft', "_pnbEmailNotes.send = { kind: 'warn', html: escapeHtml(text), stop: true };",
     "_pnbEmailNotes.send = { kind: 'warn', html: escapeHtml(text) };", r'.'),
    ('send', MAIN, 'the send id forgets who it goes to', "_pnbEmailHash(list.slice().sort().join(',') + '|' +", "_pnbEmailHash('' + '|' +", r'.'),
    ('send', MAIN, 'the hourly limit stops a repeat whose answer was lost', 'if (_quota && _quota.used >= _quota.limit && _sendId !== _pnbEmailUnsure) {',
     'if (_quota && _quota.used >= _quota.limit) {', r'.'),
    ('recip', MAIN, 'an alias is searched by the whole last name', "words[words.length - 1].replace(/[^a-z]/g, '').slice(-4);", 'words[words.length - 1];', r'^alias: .*(O.Connor|Cruz|Jones)'),
    ('recip', MAIN, 'a full list without the person reads as not found', "else if (Array.isArray(byName) && byName.length >= 15) finish('unknown');", '', r'^alias: a full list'),
    ('recip', MAIN, 'once seen, the directory is up for good', 'if (Date.now() - _pnbRecipDirSeen < 60000) {', 'if (_pnbRecipDirSeen) {', r'^outage check'),
    ('recip', MAIN, 'an empty directory means not found', "finish(Array.isArray(data) && data.length ? 'notfound' : null);", "finish('notfound');", r'^outage check: an empty'),
    ('recip', MAIN, 'only a comma ends a bracketed address', r"replace(/(<[^<>]*@[^<>]*>)\s*,?\s*(?=[^\s,])/g, '$1\n')", r"replace(/(<[^<>]*@[^<>]*>)\s*,\s*(?=[^\s,])/g, '$1\n')", r'^(paste|splitter):'),
    ('recip', MAIN, 'the filter is not read for own columns', 'if (own.length && _pnbRecurNames(f, own).some(', 'if (false && _pnbRecurNames(f, own).some(', r'^R4: left out and named: MARGIN'),
    ('recip', MAIN, 'a bucket of a column is not that column', 'out.push(String(p.bucket ? p.bucket.base : p.column).toUpperCase());', 'out.push(String(p.column).toUpperCase());', r'^R4: left out and named: \{PAID ON:fy\}'),
    ('recip', MAIN, 'parentheses hide a column', "if (p.type === 'group') walk(p.parts);", "if (p.type === 'group') return;", r'^R4: left out and named: DEPT = Physics and \('),
    ('recip', MAIN, 'the summary of an own grouping goes along', 'if (sum.length && !_pnbRecurSameGroups()) own = own.concat(sum);', '', r'^R4: the summary of your own grouping'),
    ('recip', MAIN, 'no summary ever goes along', 'if (sum.length && !_pnbRecurSameGroups()) own = own.concat(sum);', 'own = own.concat(sum);', r'^R4: \.\.\.and goes along when the saved'),
    ('recip', MAIN, 'a comparison goes unnamed', 'd.snap = isViewingSnapshot ?', "d.snap = !isViewingSnapshot ? '' : isViewingSnapshot ?", r'^R4: a snapshot or a comparison'),
    ('recip', MAIN, 'the size limit is not looked at after the pass', 'return safe.length <= room ? safe : built;', 'return safe;', r'^size:'),
    ('recip', MAIN, 'a held Backspace goes on through the chips', "!(e.originalEvent && e.originalEvent.repeat)) {\r\n            const $lastCapsule = $('#emailRecipientContainer .email-capsule').last();",
     "true) {\r\n            const $lastCapsule = $('#emailRecipientContainer .email-capsule').last();", r'^Backspace held: no chip'),
    ('recip', MAIN, 'a held Backspace goes on through the Scheduler\'s recipients', "!(e.originalEvent && e.originalEvent.repeat)) {\r\n            const $lastCapsule = $(`${containerSel} .email-capsule`).last();",
     "true) {\r\n            const $lastCapsule = $(`${containerSel} .email-capsule`).last();", r'^Backspace held in the Scheduler'),
    ('recip', MAIN, 'a table that was cut stays as it was built first', 'for (var tries = 0; tries < 2 && next > budget * 1.05; tries++) {', 'for (var tries = 0; false; tries++) {', r'^room: a table that was cut'),
    ('recip', MAIN, 'the second build goes whatever it weighs', 'if (wire <= room) return more;', 'return more;', r'^room: (heavier rows|what was built first)'),
    ('recip', MAIN, 'cards are built again as a table', 'if (_cdBody === null && lastWysiwygRun().truncated) _cutAt = _bodyBudget;', 'if (lastWysiwygRun().truncated) _cutAt = _bodyBudget;', r'^room: cards'),
    ('recip', MAIN, 'the estimate counts the columns not shown', 'for (var j = 0; j < parts.length; j++) if (parts[j].offsetParent !== null) n++;', 'n += parts.length;', r'^estimate: 200 a cell'),
    ('safe', MAIN, 'the pass runs over a body with its own styles', 'if (_pnbEshStyled(doc)) { st.styled = 1;', 'if (false) { st.styled = 1;', r'.'),
    ('safe', MAIN, 'a solid colour goes behind a data bar', 'return fills ? first : null;', 'return first;', r'.'),
    ('safe', MAIN, 'text on a gradient is judged by its first colour', 'const bgVaries = bgImg ? true :', 'const bgVaries = bgImg ? false :', r'.'),
    ('safe', MAIN, 'a hidden value is brought back', 'if (ratio < need && !(col && ratio < 1.2 && (ownBg || ctx.bgKind))) {', 'if (ratio < need) {', r'.'),
    ('safe', MAIN, 'text with no colour of its own counts as hidden', 'if (ratio < need && !(col && ratio < 1.2 && (ownBg || ctx.bgKind))) {', 'if (ratio < need && !(ratio < 1.2 && (ownBg || ctx.bgKind))) {', r'.'),
    ('safe', MAIN, 'what is kept forgets what an attribute says', r"key += nm + '\0' + at[nm] + '\0';", r"key += nm + '\0';", r'^onceSameAsEach'),
    ('safe', MAIN, 'what is kept forgets whether there is text', "key = (own ? '1' : any ? '2' : '0') + ", "key = ", r'^onceSameAsEach'),
    ('safe', MAIN, 'every element is worked out anew', 'let r = ctx.memo.get(key);', 'let r = null;', r'^onceBigNested'),
    ('php', SHARE, 'two requests can claim one id', "$shareClaimFh = @fopen($shareClaimFile, 'x');", "$shareClaimFh = @fopen($shareClaimFile, 'w');", r'^claim: of four'),
    ('php', SHARE, 'an id counts for everyone', "hash('sha256', $currentUserKey . '|' . $shareSendId)", "hash('sha256', $shareSendId)", r'^send once: a changed email'),
    ('php', SHARE, 'a claim outlives a send nobody got', '@unlink($shareClaimFile);', '', r'^refused by all'),
    ('php', SHARE, 'a repeat does not know who was refused', "'failed' => array_slice($failedAddresses, 0, 50)", "'failed' => array()", r'^refused: a repeat'),
    ('php', SHARE, 'the name is quoted as it comes', "if ($name === '' || !preg_match(", "if (true || !preg_match(", r'^from: "Jane Doe'),
    ('php', MAIN, 'a character past ASCII weighs as much as a letter', 'if (c > 127) n += (c < 2048 || (c >= 55296 && c < 57344)) ? 5 : 8;', 'if (c > 127) n += 0;', r'^size: the page never'),
    ('php', MAIN, 'what share.php adds to a body is forgotten', 'PENUMBRA_EMAIL_SHELL_RESERVE - 16384;', 'PENUMBRA_EMAIL_SHELL_RESERVE + 16384;', r'^size: the most rows'),
    ('php', SHARE, 'only a comma ends a bracketed address', r"'/(<[^<>]*@[^<>]*>)\s*,?\s*(?=[^\s,])/'", r"'/(<[^<>]*@[^<>]*>)\s*,\s*(?=[^\s,])/'", r'^splitter'),
]


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def run_part(part, app, main_text, share_text=None):
    mod = importlib.import_module('part_' + part)
    try:
        return mod.run(app, main_text, share_text) if part == 'php' else mod.run(app, main_text)
    except Exception as e:
        return [(part + ' ran', False, '%s: %s' % (type(e).__name__, e))]


def main(argv):
    app, parts, verbose, mutants, only = LIVE, PARTS, False, False, '.'
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--app':
            i += 1
            app = argv[i]
        elif a == '--part':
            i += 1
            parts = [p for p in argv[i].split(',') if p]
        elif a == '--mutants':
            mutants = True
            if i + 1 < len(argv) and not argv[i + 1].startswith('-'):
                i += 1
                only = argv[i]
        elif a == '-v':
            verbose = True
        else:
            sys.exit(__doc__)
        i += 1
    bad = [p for p in parts if p not in PARTS]
    if bad:
        sys.exit('no such part: ' + ', '.join(bad))
    t0 = time.time()
    print('emaildlg on', app)
    m = read(os.path.join(app, 'js', 'main.js'))
    share = read(os.path.join(app, 'share.php'))
    npass = nfail = 0
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for part, fu in [(p, ex.submit(run_part, p, app, m)) for p in parts]:
            rows = fu.result()
            good = sum(1 for r in rows if r[1])
            npass += good
            nfail += len(rows) - good
            for name, ok, info in rows:
                if not ok:
                    print('FAIL %s: %s :: %s' % (part, name, str(info)[:700]))
                elif verbose:
                    print('ok   %s: %s' % (part, name))
            print('%-6s pass=%d fail=%d' % (part, good, len(rows) - good))
    if mutants:
        def one(mu):
            part, f, what, old, new, want = mu
            text = m if f == MAIN else share
            if text.count(old) != 1:
                return 'the line is there %d times' % text.count(old)
            t = text.replace(old, new)
            rows = run_part(part, app, t if f == MAIN else m, t if f == SHARE else None)
            red = [r[0] for r in rows if not r[1]]
            if any(re.search(want, n) for n in red):
                return None
            return 'no check went red' if not red else 'other checks went red: ' + ' | '.join(red)[:300]
        todo = [mu for mu in MUTANTS if mu[0] in parts and re.search(only, mu[2])]
        with concurrent.futures.ThreadPoolExecutor(3) as ex:
            for mu, why in zip(todo, ex.map(one, todo)):
                if why:
                    nfail += 1
                    print('FAIL mutant (%s) %s :: %s' % (mu[0], mu[2], why))
                else:
                    npass += 1
                    if verbose:
                        print('ok   mutant (%s) %s' % (mu[0], mu[2]))
        print('mutants: %d tried' % len(todo))
    print('TOTAL pass=%d fail=%d (%.0f s)' % (npass, nfail, time.time() - t0))
    print('RESULT: ' + ('GREEN' if nfail == 0 else 'RED'))
    return 0 if nfail == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

"""Put js/penumbra_people.js on the suites' pages, next to penumbra_userseg.js, as index.php has it before main.js (people, 2026-12-07).
The Save dialog's Access List, the Email dialog and the notes ask window.PenumbraPeople. A page that loads the whole main.js without it
stops there: "PenumbraPeople is not defined", and no Save goes out.

    py -3 -I add_people.py <folder of suites> [--go [--keep <zip>]]        without --go it only says what it would change

Two places, both by the same rule:
  - a page (*.html) that has the penumbra_userseg.js tag gets the new tag on the line after it;
  - a runner (*.py, *.ps1) that copies the app's scripts by a list gets the new name in that list.
Two suites have neither and are named in MORE (dashsearch has the dashboard's script on its pages, and it asks for the helper too).
Only what a suite runs: its own files, and the sub-folders named in SUBS; no .bak or .pre_ copy, no stage and no older round. A page only
where the suite has such a runner. A file that has the name already is left alone, so a second run changes nothing. --keep: the files as
they were, in one zip with their paths.
"""
import fnmatch
import os
import re
import sys
import zipfile

TAG, NEW = '<script src="penumbra_userseg.js"></script>', '<script src="penumbra_people.js"></script>'
# Runners whose page has the tag while their list leaves penumbra_userseg.js out (they write it from a text of their own).
BY_HAND = {'wsmenu/run.py', 'mackeys/run.py'}
SUBS = {'calcfix': ('cg', 'cons', 'ui'), 'cfperf': ('kit',)}   # suites that run from sub-folders of theirs
MORE = [   # (files, the text that is there once, what it becomes)
    ('dashsearch/*.html', '<script src="dash.js"></script>', NEW + '\n<script src="dash.js"></script>'),
    ('dashsearch/run.ps1', "'chart-4.5.1.min.js','penumbra_a11y.js')", "'chart-4.5.1.min.js','penumbra_a11y.js','penumbra_people.js')"),
    ('namekeys/harness.html', '<script src="penumbra_template.js"></script>', '<script src="penumbra_template.js"></script>\n' + NEW),
    ('namekeys/run.ps1', "'purify.min.js','penumbra_template.js')", "'purify.min.js','penumbra_template.js','penumbra_people.js')"),
]
args = [a for a in sys.argv[1:]]
keep = None
if '--keep' in args:
    i = args.index('--keep')
    keep = args[i + 1]
    del args[i:i + 2]
go = '--go' in args
root = [a for a in args if a != '--go'][0]


def page(t):
    """the tag after every penumbra_userseg.js tag that has a line to itself"""
    return re.subn(r'^([ \t]*)' + re.escape(TAG) + r'(\r?\n)', lambda m: m.group(0) + m.group(1) + NEW + m.group(2), t, flags=re.M)


def runner(t, rel):
    n = 0
    out = []
    for line in t.splitlines(True):
        q = "'penumbra_template.js'"
        if q in line and not line.lstrip().startswith('#'):
            after = "'penumbra_userseg.js'" if "'penumbra_userseg.js'" in line else q if rel in BY_HAND else None
            if after and line.count(after) == 1:
                gap = ', ' if re.search(r"', '", line) else ','
                line = line.replace(after, after + gap + "'penumbra_people.js'")
                n += 1
        out.append(line)
    return ''.join(out), n


todo, odd = [], []
ready = set()   # suites with a runner that copies the file, from now on or already
for s in sorted(os.listdir(root)):
    d = os.path.join(root, s)
    if not os.path.isdir(d):
        continue
    files = sorted(x for x in os.listdir(d) if os.path.isfile(os.path.join(d, x)))
    for at, dirs, names in (w for sd in SUBS.get(s, ()) for w in os.walk(os.path.join(d, sd))):
        files += [os.path.relpath(os.path.join(at, x), d).replace(os.sep, '/') for x in sorted(names) if '__pycache__' not in at]
    for f in files:
        p = os.path.join(d, *f.split('/'))
        if '.bak' in f or '.pre_' in f or not f.endswith(('.html', '.py', '.ps1')):
            continue
        with open(p, 'rb') as h:
            raw = h.read()
        more = [m for m in MORE if fnmatch.fnmatch('%s/%s' % (s, f), m[0]) and m[1].encode() in raw]
        if b'penumbra_userseg.js' not in raw and '%s/%s' % (s, f) not in BY_HAND and not more:
            continue
        if b'penumbra_people.js' in raw:
            if not f.endswith('.html'):
                ready.add(s)
            continue
        # byte for byte but for the new name, whatever the file's encoding: latin-1 gives every byte back
        t = raw.decode('latin-1')
        new, n = (t.replace(more[0][1], more[0][2]), t.count(more[0][1])) if more else page(t) if f.endswith('.html') else runner(t, '%s/%s' % (s, f))
        if n == 1:
            todo.append(('%s/%s' % (s, f), p, raw, new.encode('latin-1')))
            if not f.endswith('.html'):
                ready.add(s)
        else:
            odd.append('%s/%s: %d places' % (s, f, n))
alone = [x[0] for x in todo if x[0].split('/')[0] not in ready]
todo = [x for x in todo if x[0] not in alone]
print('%d files to change in %d suites (%d pages, %d runners)' % (
    len(todo), len({x[0].split('/')[0] for x in todo}), sum(x[0].endswith('.html') for x in todo), sum(not x[0].endswith('.html') for x in todo)))
print('runners left alone (they name penumbra_userseg.js, but not in a list): ' + ('; '.join(odd) or 'none'))
print('pages left alone (no runner beside them copies the app\'s scripts by a list): ' + ('; '.join(alone) or 'none'))
if not go:
    sys.exit(0)
if keep:
    if os.path.exists(keep):
        raise SystemExit('STOP, nothing changed: %s is there already' % keep)
    with zipfile.ZipFile(keep, 'w', zipfile.ZIP_DEFLATED) as z:
        for rel, p, raw, new in todo:
            z.writestr(rel, raw)
    print('as they were: ' + keep)
for rel, p, raw, new in todo:
    with open(p, 'rb') as h:
        if h.read() != raw:
            print('NOT changed, somebody else just wrote it: ' + rel)
            continue
    with open(p, 'wb') as h:
        h.write(new)
print('done')

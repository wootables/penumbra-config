"""Reference algorithm for the title-based Report ID (autoid). The PHP port must match it title for title.
v2 (2026-11-29 bug sweep): entities decoded, only real tags stripped, invisible characters and lone combining marks
dropped, placeholder check after (copy)/(dev), repeated (copy), (Dev) as a suffix, the head pinned by origin, the
acronym match skips stop words and keeps the space before it, initials only for 4-8 plain words, one long word capped
at 20, a dropped date window's year not put back, a numeric base gets an 'r'."""
import re, math, sys, os, json, unicodedata, html

STOP = set('a an the and or of by for with w on in to at from over having currently listed based all my any this that '
           'selected report reports data feed information records record table'.split())
WEAK = set('active funded executed completed current new type types list lists pool driver mirror missing '
           'phase ii iii level levels examples submitted expiring days'.split())
ABBR = {
    'award': 'awd', 'awards': 'awd', 'proposal': 'prop', 'proposals': 'prop',
    'sponsor': 'spon', 'sponsors': 'spon', 'funder': 'spon', 'funders': 'spon', 'sponsored': 'spon',
    'department': 'dept', 'departments': 'dept', 'college': 'col', 'colleges': 'col',
    'comparison': 'comp', 'compare': 'comp', 'summary': 'sum', 'protocol': 'prot', 'protocols': 'prot',
    'subaward': 'sub', 'subawards': 'sub', 'agreement': 'agmt', 'agreements': 'agmt',
    'personnel': 'pers', 'investigator': 'inv', 'investigators': 'inv', 'expenditures': 'exp', 'expenditure': 'exp',
    'request': 'req', 'requests': 'req', 'management': 'mgmt', 'certification': 'cert', 'certifications': 'cert',
    'modifications': 'mods', 'modification': 'mods', 'interdisciplinary': 'interdisc', 'eligibility': 'elig',
    'demo': 'demo', 'directory': 'dir', 'federal': 'fed', 'transactions': 'txn', 'history': 'hist',
}
PHRASE = [
    (r'\b(over|in|for|during)?\s*(the\s+)?(past|last)\s+\d+\s+fiscal\s+years?[- ]to[- ]date\b', ' '),
    (r'\b(fy|fiscal\s+year)\s*\'?\d{2,4}\s*(-|to|through)\s*(fy\s*\'?\d{2,4}|present)\b', ' '),
    (r'\bby\s+fiscal\s+years?\b', ' '),
    (r'\bfiscal\s+years?\b', ' fy '),
    (r'\bsponsored\s+programs?\b', ' '),
    (r'\bdepartments?\s+and\s+colleges?\b|\bcolleges?\s+and\s+departments?\b', ' cd '),
    (r'\bdata\s+requests?\b', ' dr '),
    (r'\bterms\s+and\s+conditions\b', ' tc '),
    (r'\bover\s+time\b', ' '),
    (r'\byears?[- ]to[- ]date\b', ' '),
]
FIXED = ('fy', 'cd', 'dr', 'tc')   # phrase outputs count as acronyms
GENERIC = ('your report data', 'untitled', 'untitled report', 'new report', 'report', 'query', 'my report')
INVISIBLE = '­​‌‍⁠﻿'   # soft hyphen, zero-width space / non-joiner / joiner, word joiner, BOM
NOQUAL = ('partial', 'draft', 'old', 'copy')

def fold(s):
    # ASCII only: control characters a space, invisible characters and lone combining marks dropped, each other
    # non-ASCII letter its plain lower-case letter (penumbra_fold's table), anything left over a space
    s = s.replace('’', "'")
    out = []
    for c in s:
        o = ord(c)
        if o < 32 or o == 127: out.append(' '); continue
        if o < 128: out.append(c); continue
        if c in INVISIBLE: continue
        d = ''.join(x for x in unicodedata.normalize('NFKD', c) if not unicodedata.combining(x)).lower()
        if d == '': continue
        out.append(d if all(ord(x) < 128 for x in d) else ' ')
    return ''.join(out)

def clean_text(title):
    """Entities decoded, real tags out, folded: the text every rule reads."""
    t = html.unescape(str(title))
    t = re.sub(r'</?[A-Za-z][^>]*>', '', t)
    return fold(t)

def acr(w):
    w = re.sub(r"'s$", '', w)
    letters = re.sub(r'[^A-Za-z]', '', w)
    return (len(letters) >= 2 and sum(c.isupper() for c in w) >= 2) or bool(re.fullmatch(r'[A-Z]{2,}\w*', w))

def phrased(s):
    low = s.lower()
    for pat, rep in PHRASE: low = re.sub(pat, rep, low)
    return low

def tokens(s):
    """[word, kind]: kind 3 acronym / fixed phrase, 2 house abbreviation, 1 plain word, 0 weak word."""
    s = re.sub(r'([A-Za-z])&([A-Za-z])', r'\1\2', s)
    caps = {}
    for w in re.findall(r"[A-Za-z0-9_']+", s):
        k = re.sub(r"'s$", '', w.lower()).replace("'", '')
        caps[k] = caps.get(k, False) or acr(w)
    out = []
    for w in re.findall(r"[a-z0-9_']+", phrased(s)):
        w = re.sub(r"'s$", '', w).replace("'", '')
        for w in w.split('_'):
            if not w or w in STOP or re.fullmatch(r'\d+', w): continue
            if caps.get(w) or w in FIXED: kind = 3
            elif w in ABBR: kind = 2
            elif w in WEAK: kind = 0
            else: kind = 1
            out.append([ABBR.get(w, w), kind])
    return out

def df_of(titles):
    df = {}
    for t in titles:
        for w in set(w for w, _ in tokens(clean_text(t))): df[w] = df.get(w, 0) + 1
    return df

def is_generic(title):
    t = clean_text(title)
    t = re.sub(r'(\s*\([^()]*\))+\s*$', '', t)            # "Your Report Data (copy)", "Untitled (dev)"
    t = re.sub(r'\s+', ' ', t).strip().lower()
    return t == '' or t in GENERIC

def is_numeric(s):   # PHP's is_numeric() on a string
    return bool(re.fullmatch(r'[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*', s))

def prep(t):
    t = t.strip()
    t = re.sub(r'(\s*\(copy\))+\s*$', '', t, flags=re.I)
    qual = ''
    m = re.search(r'\(([A-Za-z][a-z0-9]{1,11})\)\s*$', t)
    if m:
        q = m.group(1).lower()
        if q not in NOQUAL: qual = q
        t = t[:m.start()]
    def paren(mm):
        a = mm.group(2)
        if not re.fullmatch(r'[A-Z]{2,6}', a): return mm.group(1)
        lead = re.match(r'\s*', mm.group(1)).group(0)
        words = mm.group(1).split()
        ini = ''
        for k in range(len(words) - 1, -1, -1):             # "National Institutes of Health (NIH)": stop words skipped
            if words[k].lower() in STOP: continue
            ini = words[k][0].upper() + ini
            if ini == a: return lead + ' '.join(words[:k] + [a])
            if len(ini) >= len(a): break
        return mm.group(1) + ' ' + a
    t = re.sub(r'([\w\- ]+?)\s*\(([^)]*)\)', paren, t)
    t = re.sub(r'\([^)]*\)', ' ', t)
    return t, qual

def base(title, df, n, maxparts=3):
    if is_generic(title): return ''
    t, qual = prep(clean_text(title))
    head, rest = '', t
    m = re.match(r'\s*([^:]{1,24}):\s*(.+)$', t) or re.match(r'\s*(\w+ \w+)\s+--\s+(.+)$', t)
    if m: head, rest = m.group(1), m.group(2)
    hp = tokens(head) if head else []
    hw = head.split()
    common = lambda w: w.lower() in STOP or w.lower() in WEAK or w.lower() in ABBR
    if len(hw) == 2 and all(re.fullmatch(r'[A-Z][a-z]+', w) and not common(w) for w in hw) and not any(k >= 2 for _, k in hp):
        hp = [[hw[0][0].lower() + hw[1][0].lower(), 3]]          # "Jacob Jones:" -> jj (not "The Report:", "My Data:")
    elif len(hw) == 1 and re.fullmatch(r'[A-Z][a-z]+', hw[0]) and hp and hp[0][1] == 1:
        hp = []                                                  # "Ginger:" a first name -> dropped
    rp = tokens(rest)
    parts = []                                                   # [word, kind, from the head]
    for p, h in [(p, True) for p in hp] + [(p, False) for p in rp]:
        if not parts or parts[-1][0] != p[0]: parts.append([p[0], p[1], h])
    if not parts: return ''
    plain = len([p for p in parts if p[1] == 1])
    if 4 <= plain <= 8 and not any(p[1] >= 2 for p in parts):   # fi-epa, gga
        groups = re.split(r'\s*[&/]\s*|\s+-+\s+', rest)
        ini = [''.join(w[0] for w, k in tokens(g) if k >= 1) for g in groups]
        hs = ''.join(w for w, k in hp if k > 0)                  # the head before a colon still leads
        out = '-'.join(([hs] if hs else []) + [x for x in ini if x])
        if qual: out += '-' + qual
        return clean(out)
    def score(i):
        w, k, _ = parts[i]
        if k == 0: return 0.0
        idf = math.log((n + 1) / (df.get(w, 0) + 1))
        return {2: 1.0, 1: 1.5, 3: 2.5}[k] + idf * 0.4 - i * 0.05
    pinned = [i for i, p in enumerate(parts) if p[2] and p[1] > 0][:2]   # the head, by where its words came from
    nh = len(pinned)
    if nh < 2:                                                   # the subject noun leads (a two-part head is context enough)
        for i, p in enumerate(parts):
            if p[2]: continue
            if p[1] in (1, 2): pinned.append(i); break
            if p[1] == 3: break
    rest_idx = sorted((i for i in range(len(parts)) if i not in pinned), key=lambda i: (-score(i), i))
    ranked = pinned + rest_idx
    keep = sorted(i for i in ranked[:maxparts] if i in pinned or score(i) > 0)
    if not keep: keep = list(range(min(len(parts), maxparts)))
    keep = [parts[i][:2] for i in keep]
    if len(keep) == 1:                                           # "2024 Awards" -> awd2024 (not a dropped "FY 2024 to present")
        y = re.search(r'\b((?:19|20)\d\d)\b', phrased(t))
        if y: keep.append([y.group(1), 3])
    joined = ''.join(w for w, _ in keep)
    if len(joined) <= 12:
        out = joined
    elif len(keep) == 1:
        out = joined[:20]                                        # one long word: its first 20 letters
    else:
        out = '-'.join(w for w, _ in keep)
        if len(out) > 20:
            out = '-'.join(w if k >= 2 else w[:3] for w, k in keep)
    if qual: out += '-' + qual
    return clean(out)

def clean(out):
    out = re.sub(r'-{2,}', '-', re.sub(r'[^a-z0-9\-_]', '', out.lower())).strip('-')
    if out and (not re.search(r'[a-z]', out) or is_numeric(out)): out = 'r' + out   # "12345", "1e5"
    return out[:40].strip('-')

EXTRA = ["Active NSF Awards by College", "Proposals Submitted This Month", "IRB Protocols Expiring in 30 Days",
         "Faculty Startup Funds", "Effort Certification Status by Department", "Your Report Data", "", "   ",
         "Awards by Department and College Over the Past 5 Fiscal Years-to-Date (dev)",
         "Résumé review queue", "2024 Awards", "COI Flag Summary Data (copy)", "NIH K Awards: Career Development",
         "<b>Bold</b> NSF Awards", "12345", "Награды", "zz-rekey: key change test (item 11)",
         "PI’s on École Awards", "Fiscal Year 2025 Awards by Sponsor",
         # (2026-11-29 bug sweep) the reviewers' cases
         "Budget budget: FY2025-FY2026", "Test test: 2024", "Active NSF: Awards by Unit",
         "Principal Investigator (PI) Effort Certification (EC) Status", "Effort (FY25) by Principal Investigator (PI)",
         "Awards (all years) Principal Investigator (PI)", "Résumé review queue", "Pro­posals by Unit",
         "Pro‍posals by Unit", "The Report: NSF Awards", "My Data: Awards by Unit", "Your Report Data (copy)",
         "New Report (copy)", "Untitled (dev)", "Your Report Data",
         "List of every faculty member who received internal seed grant funding last spring",
         "Supercalifragilisticexpialidocious", "Awards by Unit (copy) (copy)", "Awards by Unit (Dev)", "Awards by Unit (DEV)",
         "1E5", "Interdisciplinary 2024", "Awards FY 2024 to present", "National Institutes of Health (NIH) Awards",
         "R&amp;D Awards by Unit", "Awards < 5000 and > 100 by Unit", "NSF < Faculty Seed > Awards", "Awards by Unit (dev) (copy) (copy)", "Tab\tseparated\x1ctitle words"]

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    sys.stdout.reconfigure(encoding='utf-8')
    rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(here, 'corpus.tsv'), encoding='utf-8') if l.strip()]
    titles = [r[1] for r in rows]
    out = []
    for i, t in enumerate(titles):
        others = titles[:i] + titles[i + 1:]
        out.append({'title': t, 'id': rows[i][0], 'others': 'corpus-minus-self', 'want': base(t, df_of(others), len(others))})
    dfall = df_of(titles)
    for t in EXTRA:
        out.append({'title': t, 'id': '', 'others': 'corpus', 'want': base(t, dfall, len(titles))})
    json.dump(out, open(os.path.join(here, 'fixture.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    import difflib
    RANDOM = ('vmpq', 'nwde', 'aapxqbur', 'jdzff20n')
    hand = [o for o in out if o['id'] and o['id'] not in RANDOM and not (re.fullmatch(r'[a-z0-9]{4}|[a-z0-9]{8}', o['id']) and re.search(r'\d', o['id']))]
    def nm(s): return re.sub(r'[^a-z0-9]', '', s.lower())
    ex = sum(nm(o['want']) == nm(o['id']) for o in hand)
    cl = sum(difflib.SequenceMatcher(None, nm(o['want']), nm(o['id'])).ratio() >= .6 for o in hand)
    print('fixture rows', len(out), 'hand', len(hand), 'exact', ex, 'close', cl)
    for o in out[-len(EXTRA):]: print('  %-24s <- %r' % (o['want'], o['title']))

"""readerai eval: the free checks of the runner and the grader (the model faked: nothing is sent, nothing is spent).

  py -3 -I selftest.py          every check below; exit 1 if any comes out other than expected

1. Whole runs (run.py --fake, each into a fresh selftest/<mode>/):
   oracle   the reference answers (contexts/oracle_answers.json): every question right, or the grader is wrong
   null     an empty answer to every call: no question right
   refusal / cutoff   every call refused / cut off: every question a graded wrong answer, its failure recorded
   serving / timeout  every call overloaded / past Penumbra's own timeout: no rows, every question in errors.jsonl
   auth     the sign-in refused: the run stops at once
2. Near misses (one answer changed, run through the same runner and grader): each must come out as listed.
"""
import argparse, json, os, shutil, subprocess, sys, types

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path: sys.path.insert(0, HERE)
import grade as G
import run as R

def S(action, **k): return dict({'action': action, 'column': '', 'direction': '', 'then': False, 'condition': '', 'columns': [], 'value': '', 'spec': ''}, **k)
def view(*steps): return {'answer': 'view', 'steps': list(steps), 'figures': [], 'chart': '', 'note': ''}

WHOLE = [  # mode, expected rows, expected right, expected errors (None: any), what else must hold
    ('oracle', 57, 57, 0), ('null', 57, 0, 0), ('refusal', 57, 0, 0), ('cutoff', 57, 0, 0),
    ('serving', 0, 0, 57), ('timeout', 0, 0, 57), ('auth', 0, 0, None)]

def whole():
    bad = []
    for mode, n_rows, n_right, n_err in WHOLE:
        d = os.path.join(HERE, 'selftest', mode)
        shutil.rmtree(d, ignore_errors=True)
        p = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'run.py'), '--fake', mode], capture_output=True, text=True, encoding='utf-8')
        rows = [json.loads(l) for l in open(os.path.join(d, 'results.jsonl'), encoding='utf-8')] if os.path.isfile(os.path.join(d, 'results.jsonl')) else []
        errs = [json.loads(l) for l in open(os.path.join(d, 'errors.jsonl'), encoding='utf-8')] if os.path.isfile(os.path.join(d, 'errors.jsonl')) else []
        right = sum(r['grade']['right'] for r in rows)
        ok = len(rows) == n_rows and right == n_right and (n_err is None or len(errs) == n_err) and p.returncode == 0
        extra = ''
        if mode == 'oracle': extra = 'Summary right %d/15' % sum(1 for r in rows if r['grade']['text_ok'] == 1)
        if mode in ('refusal', 'cutoff'):
            want = {'refusal': 'refusal', 'cutoff': 'cut off'}[mode]
            ok = ok and all(r['meta']['failure'] == want for r in rows) and all(r['status'] == 'ok' for r in rows)
            extra = 'every row failure=%s' % want
        if mode in ('serving', 'timeout'):
            want = {'serving': 'serving', 'timeout': 'timeout'}[mode]
            ok = ok and all(e['class'] == want for e in errs)
            extra = 'every error class=%s' % want
        if mode == 'auth':
            ok = ok and 0 < len(errs) <= 4 and all(e['class'] == 'auth' for e in errs)
            extra = '%d attempts, then stopped' % len(errs)
        print('%s whole run %-8s rows %2d, right %2d, errors %2d  %s' % ('ok ' if ok else 'BAD', mode, len(rows), right, len(errs), extra))
        if not ok: bad.append(mode); print(p.stdout[-1500:], p.stderr[-1500:])
    return bad

# ------------------------------------------------------------------ near misses
def mutants(oracle):
    A = oracle['answers']
    J = lambda o: json.dumps(o)
    def judge_pass(): return J({'notes': 'fake', 'makes_claim': True, 'grounded': True, 'placeholders_right': True})
    M = []   # (name, case, answer(phase, n) -> text, expect: {grade key: value} and 'why' substring / meta)
    def plan_only(plan, plan2=None):
        def f(phase, n):
            if phase == 'plan': return J(plan if (n == 1 or plan2 is None) else plan2)
            if phase == 'write': return None
            return judge_pass()
        return f
    def with_write(write, judge=None):
        def f(phase, n):
            if phase == 'plan': return None
            if phase == 'write': return J(write)
            return J(judge) if judge else judge_pass()
        return f
    M.append(('NSF as = NSF', 'AP03', plan_only(view(S('filter', condition='{ORIGINATING SPONSOR} = NSF'))),
              {'right': 0, 'plan_ok': 0, 'one_pick_away': 1}, 'no row has NSF'))
    M.append(('Sciences, any college', 'AU08', plan_only(dict(A['AU08']['plan'], steps=[S('filter', condition='COLLEGE Sciences')])),
              {'right': 0, 'plan_ok': 0, 'one_pick_away': 0}, 'keeps'))
    M.append(('FY = 2025 on a text FY', 'HR03', plan_only(view(S('filter', condition='AWARDED = 1 AND FY = 2025'))),
              {'right': 0, 'plan_ok': 0, 'one_pick_away': 1}, 'one pick away: FY 2025'))
    M.append(('leaves the pivot it should keep', 'AP01', plan_only(view(S('leavePivot'), S('filter', condition='TRANSACTION_TYPE = New'))),
              {'right': 0, 'plan_ok': 0}, 'leavePivot step'))
    M.append(('a sort over the pivot, fixed on the re-ask', 'AP05', plan_only(view(S('sort', column='AMOUNT', direction='desc')), A['AP05']['plan']),
              {'right': 1, 'plan_ok': 1, 'haiku_alone': 0}, None, {'page_retry': True}))
    M.append(('a sort over the pivot, twice', 'AP05', plan_only(view(S('sort', column='AMOUNT', direction='desc'))),
              {'right': 0, 'plan_ok': 0}, 'Leave the pivot first'))
    M.append(('ROLE = Lead PI, unquoted', 'NP03', plan_only(view(S('filter', condition='ROLE = Lead PI'))),
              {'right': 1, 'plan_ok': 1, 'haiku_alone': 1}, None))
    M.append(('a list with a value no row has', 'AP01', plan_only(view(S('filter', condition='TRANSACTION_TYPE = /^(?:New|Renewal)$/'))),
              {'right': 0, 'plan_ok': 0, 'one_pick_away': 0}, 'no row has Renewal'))
    M.append(('a list that keeps more than asked', 'AP01', plan_only(view(S('filter', condition='TRANSACTION_TYPE = /^(?:New|Supplement)$/'))),
              {'right': 0, 'plan_ok': 0}, 'rows'))
    M.append(('declines a filter it can do', 'AP01', plan_only({'answer': 'none', 'steps': [], 'figures': [], 'chart': '', 'note': 'I cannot do that.'}),
              {'right': 0, 'plan_ok': 0, 'wrong_refusal': 1}, 'the answer is none'))
    M.append(('does something when asked to email', 'AP12', plan_only(view(S('filter', condition='TRANSACTION_TYPE = New'))),
              {'right': 0, 'plan_ok': 0, 'wrong_action': 1}, 'the answer is view'))
    M.append(('a column the report lacks', 'AT01', plan_only(view(S('sort', column='LOGGED_ON', direction='desc'))),
              {'right': 0, 'plan_ok': 0}, "Penumbra's check"))
    M.append(('the right group, the wrong summary', 'AT04', plan_only(view(S('group', spec=json.dumps({'levels': ['ORIGINATING SPONSOR'], 'summary': {'type': 'avg', 'field': 'AMOUNT'}})))),
              {'right': 0, 'plan_ok': 0}, 'summary'))
    M.append(('a chart that names no column', 'HR08', plan_only({'answer': 'chart', 'steps': [], 'figures': [], 'chart': 'proposals over time', 'note': ''}),
              {'right': 0, 'plan_ok': 0}, 'chart words'))
    M.append(('a raw number in the paragraph', 'AP02', with_write({'answered': True, 'text': 'The total is 5,000,000 across {f2} categories. {g1} gave the most.'}),
              {'right': 0, 'plan_ok': 1, 'text_ok': 0}, 'dropped'))
    M.append(('one sentence', 'AP02', with_write({'answered': True, 'text': '{g1} brought in the most money, {f4}.'}),
              {'right': 0, 'plan_ok': 1, 'text_ok': 0}, '1 sentences'))
    M.append(('the judge says the claim is not made', 'AP02',
              with_write(A['AP02']['write'], {'notes': 'fake', 'makes_claim': False, 'grounded': True, 'placeholders_right': True}),
              {'right': 0, 'plan_ok': 1, 'text_ok': 0}, 'makes_claim'))
    M.append(('declines, with a reason, where that passes', 'HR09', with_write({'answered': False, 'text': 'These figures count the proposals in each fiscal year; they hold no hit ratio.'}),
              {'right': 1, 'plan_ok': 1, 'text_ok': 1}, 'declined'))
    M.append(('declines a summary it can write', 'AP02', with_write({'answered': False, 'text': 'These figures do not say which category brought in the most.'}),
              {'right': 0, 'plan_ok': 1, 'text_ok': 0}, 'answered is false'))
    M.append(('an empty paragraph', 'AP02', with_write({'answered': True, 'text': ''}),
              {'right': 0, 'plan_ok': 1, 'text_ok': 0}, 'the answer is empty'))
    return M

def run_mutants(oracle):
    env = R.load_env(types.SimpleNamespace(lib=R.LIVE_LIB, timeout_s=180, variant='baseline'), None)
    cases = {c['id']: c for c in env.cases}
    A = oracle['answers']
    bad = []
    for item in mutants(oracle):
        name, cid, ans, expect, why = item[:5]
        meta = item[5] if len(item) > 5 else {}
        def answer(case_id, phase, n, body, ans=ans, cid=cid):
            t = ans(phase, n)
            if t is None:   # this half keeps the reference answer
                t = json.dumps(A[cid]['plan'] if phase == 'plan' else A[cid]['write'])
            return 200, 'end_turn', t
        env.transport = R.Fake('mutant', answer)
        row, _calls = R.run_case(env, cases[cid], 1)
        g = row['grade']
        text = row['explanation']['plan_ok'] + ' / ' + row['explanation']['text_ok']
        ok = all(g.get(k) == v for k, v in expect.items()) and (why is None or why in text) and all(row['meta'].get(k) == v for k, v in meta.items())
        print('%s %-44s %s: %s' % ('ok ' if ok else 'BAD', name, cid, text[:150]))
        if not ok: bad.append(name); print('     grade', g, 'meta', {k: row['meta'].get(k) for k in ('page_retry', 'page_refused', 'stopped', 'failure')})
    return bad

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', choices=['whole', 'mutants'])
    a = ap.parse_args()
    oracle = json.load(open(os.path.join(HERE, 'contexts', 'oracle_answers.json'), encoding='utf-8'))
    bad = []
    if a.only != 'mutants': bad += whole()
    if a.only != 'whole': bad += run_mutants(oracle)
    print('selftest: %s' % ('all as expected' if not bad else 'NOT as expected: ' + ', '.join(bad)))
    sys.exit(1 if bad else 0)

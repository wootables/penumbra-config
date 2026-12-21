"""readerai eval: the report (a markdown table: this PC has no node for the skill's HTML viewer).

  py -3 report.py [<run folder>]      default: .claude/hillclimb/readerai/baseline
Every number comes from the run's files: results.jsonl, errors.jsonl, calls/, and the prices in _state.json.
"""
import json, math, os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, '.claude', 'hillclimb', 'readerai', '_state.json')

def _price(prices, model):
    if model in prices: return prices[model]
    for k in prices:   # a dated id (claude-haiku-5-5-20261101) bills as its model
        if isinstance(prices[k], dict) and re.match(re.escape(k) + r'(?:[-@]\d{8}|-\d{4}-\d{2}-\d{2})$', model or ''): return prices[k]
    return None

def _usage_cost(u, p):
    return (u.get('input_tokens', 0) * p['input'] + u.get('output_tokens', 0) * p['output']
            + u.get('cache_creation_input_tokens', 0) * p['cache_write'] + u.get('cache_read_input_tokens', 0) * p['cache_read']) / 1e6

def call_cost(c, prices):
    """One call's cost: each attempt the API lists in usage.iterations at its own model's prices (a fallback attempt bills
    at the fallback model's), else the usage at the model that answered. None when a model has no price here."""
    if not c or not (c.get('usage') or c.get('iterations')): return 0.0
    its = [x for x in (c.get('iterations') or []) if isinstance(x, dict)]
    if its:
        total = 0.0
        for x in its:
            m = x.get('model') or (c.get('served') if x.get('type') == 'fallback_message' else c.get('model'))
            p = _price(prices, m)
            if p is None: return None
            total += _usage_cost(x, p)
        return total
    p = _price(prices, c.get('served') or c.get('model'))
    return None if p is None else _usage_cost(c['usage'], p)

def calls_cost(calls, prices):
    out = 0.0
    for c in calls:
        x = call_cost(c, prices)
        if x is None: return None
        out += x
    return out

def wilson(k, n, z=1.96):
    if not n: return (0.0, 0.0)
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))

def pct(k, n): return '%d%% (%d/%d)' % (round(100.0 * k / n), k, n) if n else '-'

def _rate(rows, key):
    vals = [r['grade'].get(key) for r in rows if r['grade'].get(key) is not None]
    return pct(sum(vals), len(vals))

def _money(x): return '-' if x is None else ('$%.4f' % x if x < 1 else '$%.2f' % x)

def build(out_dir, state_path=STATE):
    state = json.load(open(state_path, encoding='utf-8'))
    prices = state['prices']
    rp, ep = os.path.join(out_dir, 'results.jsonl'), os.path.join(out_dir, 'errors.jsonl')
    rows = [json.loads(l) for l in open(rp, encoding='utf-8') if l.strip()] if os.path.isfile(rp) else []
    errors = [json.loads(l) for l in open(ep, encoding='utf-8') if l.strip()] if os.path.isfile(ep) else []
    scored = {(r['prompt_id'], r['rep']) for r in rows}
    open_errors = [e for e in errors if (e['prompt_id'], e['rep']) not in scored]
    for r in rows:
        if r.get('cost_usd') is None:
            cp = os.path.join(out_dir, 'calls', '%s_rep%d.json' % (r['prompt_id'], r['rep']))
            r['cost_usd'] = calls_cost(json.load(open(cp, encoding='utf-8')), prices) if os.path.isfile(cp) else None
    err_cost = calls_cost([c for e in errors for c in e.get('calls', [])], prices)
    L = []
    variant = os.path.basename(os.path.normpath(out_dir))
    fake = sorted({str(r['meta'].get('fake')) for r in rows if r['meta'].get('fake')})
    libs = sorted({r['meta'].get('lib_sha256', '')[:12] for r in rows})
    L.append('# Reader AI eval: %s' % variant)
    L.append('')
    L.append('Made %s from `%s`. %d rows (%d questions x up to %d runs), %d attempts with nothing to score (errors.jsonl), '
             '%d of them not since run again.' % (time.strftime('%Y-%m-%d %H:%M'), out_dir, len(rows), len({r['prompt_id'] for r in rows}),
             max([r['rep'] for r in rows] or [0]), len(errors), len(open_errors)))
    if fake: L.append('**The model was faked (%s): nothing was sent, nothing was spent. These numbers test the grader, not the AI.**' % ', '.join(fake))
    if rows:
        s = rows[0]['meta'].get('settings', {})
        L.append('Models: %s at effort %s, the fallback %s at effort %s (%s). Lib sha256 %s.' % (s.get('model'), s.get('effort'), s.get('fallback_model'),
                 s.get('fallback_effort'), s.get('note', ''), ', '.join(libs)))
    L.append('')
    if not rows:
        L.append('No rows yet.')
    else:
        k, n = sum(r['grade']['right'] for r in rows), len(rows)
        lo, hi = wilson(k, n)
        L.append('**Right: %s, 95%% interval %d%% to %d%%.**' % (pct(k, n), round(100 * lo), round(100 * hi)))
        L.append('')
        groups = []
        for r in rows:
            if r['tags'][0] not in groups: groups.append(r['tags'][0])
        head = ['Group', 'Questions', 'Right', 'Plan right', 'Summary right', 'Haiku alone', 'One pick away', 'Wrong refusal', 'Wrong action',
                'Cost', 'Wait (mean)', 'Sonnet retries', 'Refusals', 'Cut-offs']
        L.append('| ' + ' | '.join(head) + ' |')
        L.append('|' + '---|' * len(head))
        def line(name, rs):
            costs = [r['cost_usd'] for r in rs]
            cost = None if any(c is None for c in costs) else sum(costs)
            return '| ' + ' | '.join([name, str(len(rs)), _rate(rs, 'right'), _rate(rs, 'plan_ok'), _rate(rs, 'text_ok'), _rate(rs, 'haiku_alone'),
                                      _rate(rs, 'one_pick_away'), _rate(rs, 'wrong_refusal'), _rate(rs, 'wrong_action'), _money(cost),
                                      '%.1f s' % (sum(r['latency_s'] for r in rs) / len(rs)), str(sum(r['sonnet_calls'] for r in rs)),
                                      str(sum(r['refusals'] for r in rs)), str(sum(r['cutoffs'] for r in rs))]) + ' |'
        for g in groups: L.append(line(g, [r for r in rows if r['tags'][0] == g]))
        L.append(line('**All**', rows))
        L.append('')
        costs = [r['cost_usd'] for r in rows]
        if all(c is not None for c in costs):
            tot = sum(costs) + (err_cost or 0.0)
            L.append('Cost: %s for these rows%s; %s a question on average, so %s for 1,000 questions asked the same way. '
                     'Retries after a rate limit or an overload: %d.' % (_money(sum(costs)), ' plus %s on attempts that scored nothing' % _money(err_cost) if err_cost else '',
                     _money(sum(costs) / len(costs)), _money(1000 * sum(costs) / len(costs)), sum(r.get('http_retries', 0) for r in rows)))
            L.append('')
            judge = [r for r in rows if r.get('judge_model')]
            if judge: L.append('The judge (%s) ran on %d paragraphs that passed the code checks.' % (judge[0]['judge_model'], len(judge)))
        waits = sorted(r['latency_s'] for r in rows)
        L.append('Wait: the time the reader waits on the model (each call\'s final attempt; the eval\'s own backoff left out): median %.1f s, '
                 'slowest %.1f s.' % (waits[len(waits) // 2], waits[-1]))
        L.append('')
        bad = [r for r in rows if not r['grade']['right']]
        if bad:
            L.append('## Wrong answers (%d)' % len(bad))
            L.append('')
            L.append('| Question | Run | What went wrong | Trace |')
            L.append('|---|---|---|---|')
            for r in sorted(bad, key=lambda r: (r['prompt_id'], r['rep'])):
                why = r['explanation']['plan_ok'] if not r['grade']['plan_ok'] else 'the summary: ' + r['explanation']['text_ok']
                L.append('| %s %s | %d | %s | `%s` |' % (r['prompt_id'], r['prompt'].replace('|', '/'), r['rep'], why.replace('|', '/')[:400], r['trace']))
            L.append('')
    if open_errors:
        L.append('## Attempts with nothing to score (%d, run them again with the same command)' % len(open_errors))
        L.append('')
        by = {}
        for e in open_errors: by.setdefault(e['class'], []).append(e)
        L.append('| Class | Attempts | Questions | First message |')
        L.append('|---|---|---|---|')
        for cls, es in sorted(by.items()):
            L.append('| %s | %d | %s | %s |' % (cls, len(es), ', '.join(sorted({e['prompt_id'] for e in es}))[:200], es[0]['message'].replace('|', '/')[:200]))
        L.append('')
    path = os.path.join(out_dir, 'report.md')
    open(path, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    return path

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '.claude', 'hillclimb', 'readerai', 'baseline')
    print(build(d))

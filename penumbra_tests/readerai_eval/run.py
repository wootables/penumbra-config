"""readerai eval: the runner (eval_plan.md, "How it runs").

Free (the model faked, nothing sent, no sign-in needed):
  py -3 run.py --fake oracle       the reference answers through everything else: about 100%, or the grader is wrong
  py -3 run.py --fake null         an empty answer to every call: about 0%
  py -3 run.py --fake serving      every call fails as an overload: no rows, every case in errors.jsonl
Paid (each needs the user's yes first; ANTHROPIC_AUTH_TOKEN from `ant auth login`, never stored):
  ANTHROPIC_AUTH_TOKEN="$(ant auth print-credentials --access-token)" py -3 run.py --cases AP01,AP02 --reps 1
  ... py -3 run.py --judge-check --cases AP02,AU08      the judge on the right paragraphs and three null ones
Once, by the user, after reading the harness: py -3 run.py --approve-harness   (a paid run refuses until then, and
again whenever run.py, grade.py, step.php, filters.php or an input changes)

Each question: the plan through ai_reader_lib.php's own flow (step.php), the panel's check and its one re-ask of the
fallback model (grade.page_check), and for the 15 summaries the paragraph from the frozen figures
(contexts/writes.json), then the grader (grade.py) and for a paragraph that passes the code checks the judge.
Output: .claude/hillclimb/readerai/<variant>/ results.jsonl (one row per question and run, written as each ends),
errors.jsonl (attempts that produced nothing to score: never a row, so a resume runs them again), traces/ (the
conversation), calls/ (every request and reply), report.md (report.py).
"""
import argparse, concurrent.futures as cf, hashlib, json, math, os, random, re, socket, subprocess, sys, tempfile
import threading, time, traceback, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path: sys.path.insert(0, HERE)
import grade as G
import report

FLOW = os.path.join(HERE, '.claude', 'hillclimb', 'readerai')
STATE = os.path.join(FLOW, '_state.json')
API = 'https://api.anthropic.com/v1/messages'
LIVE_LIB = os.path.join(G.WEBROOT, 'ai_reader_lib.php')
LIVE_ENDPOINT = os.path.join(G.WEBROOT, 'ai_reader.php')
HARNESS = ['run.py', 'grade.py', 'step.php', 'filters.php']
RETRY_HTTP = (429, 500, 502, 503, 504, 529)
MAX_TRIES = 5
JUDGE_TIMEOUT = 90
PILOT = 'AP01,AP02,AP05,AP12,NP03,AU08'

# ai_reader.php's lines that step.php's sender copies: a paid run refuses when one no longer reads so
DRIFT = [
    "$model = $fallback ? $S['fallback_model'] : $S['model'];",
    "$body = pnb_rai_body($model, $system, $user, $schema, $fallback ? $S['fallback_effort'] : $S['effort'], $maxTokens, $fallback);",
    "curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 8);",
    "curl_setopt($ch, CURLOPT_TIMEOUT, $fallback ? 45 : 25);",
    "curl_setopt($ch, CURLOPT_HTTPHEADER, pnb_rai_headers($anthropic_api_key, $fallback));",
    "curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));",
    "return array('ok' => false, 'http' => 502, 'why' => 'net', 'message' => 'The AI service could not be reached.');",
    "if ($httpCode !== 200) return array('ok' => false, 'http' => 502, 'why' => 'http', 'message' => 'The AI service answered with an error (' . $httpCode . ').');",
    "$r = pnb_rai_reply(json_decode((string)$response, true));",
    "return array('ok' => false, 'http' => 502, 'why' => $r['why'], 'message' => ($r['why'] === 'refusal') ? 'The AI declined this question.' : 'The AI answer could not be read.');",
    "return array('ok' => true, 'json' => $r['json'], 'model' => ($r['model'] !== '' ? $r['model'] : $model));",
    "list($http, $body) = pnb_rai_flow($phase, $input, $pilot['names'], $send, $t0);",
]

class Stop(Exception):
    """An attempt with nothing to score: it goes to errors.jsonl with its class, never to results.jsonl."""
    def __init__(self, cls, message, calls=None):
        super().__init__(message); self.cls, self.message, self.calls = cls, message, calls or []

class AuthFailed(Exception): pass

def read_json(p): return json.load(open(p, encoding='utf-8'))
def sha_bytes(b): return hashlib.sha256(b).hexdigest()
def sha_file(p): return sha_bytes(open(p, 'rb').read())

# ------------------------------------------------------------------ the gate and the drift check
def harness_files(state):
    out = [os.path.join(HERE, f) for f in HARNESS]
    for p in state.get('harness_paths', []):
        full = os.path.join(HERE, p)
        if os.path.isdir(full):
            out += [os.path.join(full, f) for f in sorted(os.listdir(full)) if os.path.isfile(os.path.join(full, f))]
        else: out.append(full)
    return out

def harness_sha(state):
    h = hashlib.sha256()
    for f in harness_files(state):
        h.update(os.path.relpath(f, HERE).replace('\\', '/').encode('utf-8') + b'\0')
        h.update(open(f, 'rb').read() if os.path.isfile(f) else b'(missing)')
    return h.hexdigest()

def check_harness(approve):
    state = read_json(STATE)
    sha = harness_sha(state)
    if state.get('harness_sha') == sha: return state
    if approve:
        state['harness_sha'] = sha
        json.dump(state, open(STATE, 'w', encoding='utf-8'), indent=1)
        print('harness approved: sha256 %s over %d files, recorded in %s' % (sha[:12], len(harness_files(state)), STATE))
        sys.exit(0)
    print(('no approved harness in %s' if not state.get('harness_sha') else 'the harness has changed since it was approved (%s)')
          % (STATE if not state.get('harness_sha') else state['harness_sha'][:12]) + '; now %s.' % sha[:12], file=sys.stderr)
    print('Read run.py, grade.py, step.php, filters.php and the inputs, then run once: py -3 run.py --approve-harness', file=sys.stderr)
    sys.exit(2)

def check_drift():
    src = open(LIVE_ENDPOINT, encoding='utf-8').read()
    gone = [line for line in DRIFT if line not in src]
    if gone:
        print('ai_reader.php no longer reads as step.php copies it; check these lines and update step.php:', file=sys.stderr)
        for g in gone: print('  ' + g, file=sys.stderr)
        sys.exit(3)

# ------------------------------------------------------------------ the API, and the fakes
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # straight to the API (this PC needs no proxy)

class Live:
    def __init__(self, token, key):
        self.auth = ('Authorization', 'Bearer ' + token) if token else ('x-api-key', key)
        self.fake = None

    def post(self, headers, raw, timeout, case_id=None, phase=None):
        """One request. The eval backs off on rate limits, overloads, server errors and a failed connect (its own traffic,
        not the reader's: Penumbra itself sends each request once) and counts every try. A reply that runs past the
        timeout is the reader's timeout (Penumbra's own 25 / 45 seconds): not tried again."""
        h = dict(headers); h[self.auth[0]] = self.auth[1]
        tries = []
        for k in range(MAX_TRIES):
            t0 = time.monotonic()
            http, text, net, ra = 0, '', '', None
            try:
                req = urllib.request.Request(API, data=raw.encode('utf-8'), method='POST', headers=h)
                with OPENER.open(req, timeout=timeout) as r: http, text = r.status, r.read().decode('utf-8', 'replace')
            except urllib.error.HTTPError as e:
                http, ra = e.code, e.headers.get('retry-after')
                try: text = e.read().decode('utf-8', 'replace')
                except Exception: text = ''
            except (socket.timeout, TimeoutError): net = 'timeout'
            except urllib.error.URLError as e: net = 'timeout' if isinstance(e.reason, (socket.timeout, TimeoutError)) else 'connect: %s' % str(e.reason)[:120]
            except (ConnectionError, OSError) as e: net = 'connect: %s' % str(e)[:120]
            secs = time.monotonic() - t0
            if not net and http == 0: net = 'connect: no answer'
            if not net and secs > timeout + 1: net = 'timeout'
            tries.append({'http': http, 'net': net, 'secs': round(secs, 3)})
            if http in (401, 403): raise AuthFailed('HTTP %d: %s' % (http, text[:200]))
            if not ((http in RETRY_HTTP) or net.startswith('connect')) or k == MAX_TRIES - 1:
                return http, text, net, tries
            wait = min(30.0, 2.0 * 2 ** k) * (0.5 + random.random())
            if ra and re.match(r'^\d+(\.\d+)?$', ra.strip()): wait = max(wait, float(ra))
            tries[-1]['then_waited'] = round(wait, 2)
            time.sleep(wait)

class Fake:
    """The model faked: answer(case_id, phase, n, body) -> (http, stop_reason, text) for the n-th call of a phase."""
    def __init__(self, name, answer):
        self.fake, self.answer, self.auth, self.n, self.lock = name, answer, ('x-api-key', 'fake'), {}, threading.Lock()

    def post(self, headers, raw, timeout, case_id=None, phase=None):
        body = json.loads(raw)
        with self.lock:
            k = (case_id, phase); self.n[k] = self.n.get(k, 0) + 1; n = self.n[k]
        http, stop, text = self.answer(case_id, phase, n, body)
        if http == 0: return 0, '', 'timeout', [{'http': 0, 'net': 'timeout', 'secs': float(timeout)}]
        if http in (401, 403): raise AuthFailed('HTTP %d: fake' % http)
        if http != 200:
            tries = [{'http': http, 'net': '', 'secs': 0.0}] * (MAX_TRIES if http in RETRY_HTTP else 1)
            return http, '{"type":"error","error":{"type":"api_error","message":"fake"}}', '', tries
        resp = {'id': 'msg_fake', 'type': 'message', 'role': 'assistant', 'model': body['model'], 'stop_reason': stop,
                'content': [{'type': 'text', 'text': text}] if text is not None else [],
                'usage': {'input_tokens': 1000, 'output_tokens': 100, 'cache_read_input_tokens': 0, 'cache_creation_input_tokens': 0}}
        return 200, json.dumps(resp), '', [{'http': 200, 'net': '', 'secs': 0.0}]

NONE_PLAN = {'answer': 'none', 'steps': [], 'figures': [], 'chart': '', 'note': ''}
def fake_answers(mode, oracle):
    A = oracle['answers']
    def oracle_answer(cid, phase, n, body):
        if phase == 'plan': return 200, 'end_turn', json.dumps(A[cid]['plan'])
        if phase == 'write': return 200, 'end_turn', json.dumps(A[cid]['write'])
        return 200, 'end_turn', json.dumps({'notes': 'fake judge: passes', 'makes_claim': True, 'grounded': True, 'placeholders_right': True})
    def null_answer(cid, phase, n, body):
        if phase == 'plan': return 200, 'end_turn', json.dumps(NONE_PLAN)
        if phase == 'write': return 200, 'end_turn', json.dumps({'answered': False, 'text': ''})
        return 200, 'end_turn', json.dumps({'notes': 'fake judge: fails', 'makes_claim': False, 'grounded': False, 'placeholders_right': False})
    return {'oracle': oracle_answer, 'null': null_answer,
            'serving': lambda cid, phase, n, body: (529, '', None),
            'timeout': lambda cid, phase, n, body: (0, '', None),
            'auth': lambda cid, phase, n, body: (401, '', None),
            'refusal': lambda cid, phase, n, body: (200, 'refusal', None),
            'cutoff': lambda cid, phase, n, body: (200, 'max_tokens', '{"answer": "vi')}[mode]

def same_model(asked, served):
    return served == asked or bool(re.match(re.escape(asked) + r'(?:[-@]\d{8}|-\d{4}-\d{2}-\d{2})$', served or ''))

def served_by(asked, body, resp):
    """The model that answered, and whether the server-side fallback ran (usage.iterations); a model the request did
    not allow is a failed attempt (it would make the run measure another model)."""
    served = resp.get('model') or ''
    iters = (resp.get('usage') or {}).get('iterations') or []
    fell = any(isinstance(x, dict) and x.get('type') == 'fallback_message' for x in iters)
    if same_model(asked, served): return served, fell
    if body.get('fallbacks') and fell: return served, True
    raise Stop('model mismatch', 'asked %s, answered by %s with no fallback recorded' % (asked, served))

# ------------------------------------------------------------------ one phase through step.php
def call_record(phase, call, http, text, net, tries):
    resp = {}
    try: resp = json.loads(text) if text else {}
    except ValueError: resp = {}
    body = call['body']
    answer = ''.join(b.get('text', '') for b in (resp.get('content') or []) if isinstance(b, dict) and b.get('type') == 'text')
    return {'phase': phase, 'model': call['model'], 'sonnet': bool(call.get('fallback')), 'http': http, 'net': net,
            'tries': len(tries), 'try_log': tries, 'secs': tries[-1]['secs'] if tries else 0.0,
            'stop_reason': resp.get('stop_reason', ''), 'stop_details': resp.get('stop_details'),
            'served': '', 'fallback_model_ran': False, 'usage': {k: v for k, v in (resp.get('usage') or {}).items() if k != 'iterations'},
            'iterations': (resp.get('usage') or {}).get('iterations') or [],
            'system': body['system'][0]['text'] if body.get('system') else '', 'user': body['messages'][0]['content'],
            'answer': answer, 'request': dict(body, system='(sha256 %s)' % sha_bytes((body['system'][0]['text'] if body.get('system') else '').encode('utf-8'))[:16]),
            'response': text}

def run_phase(env, case_id, phase, inp, deadline, calls):
    with tempfile.TemporaryFile() as err:
        p = subprocess.Popen(G.php_cmd('step.php', env.lib), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err,
                             text=True, encoding='utf-8', bufsize=1)
        killer = threading.Timer(max(0.1, deadline - time.monotonic()), p.kill)
        killer.start()
        try:
            p.stdin.write(json.dumps({'phase': phase, 'input': inp, 'names': False, 'settings': env.settings}, ensure_ascii=False) + '\n'); p.stdin.flush()
            while True:
                line = p.stdout.readline()
                if not line:
                    if time.monotonic() >= deadline - 0.05:
                        raise Stop('timeout', 'the question ran past its %d-second ceiling' % env.timeout_s, calls)
                    err.seek(0)
                    raise Stop('harness', 'step.php stopped: ' + err.read().decode('utf-8', 'replace')[:500], calls)
                msg = json.loads(line)
                if 'done' in msg: return msg['done']['http'], msg['done']['body']
                call = msg['call']
                left = deadline - time.monotonic()
                if left <= 0: raise Stop('timeout', 'the question ran past its %d-second ceiling' % env.timeout_s, calls)
                headers = {}
                for hline in call['headers']:
                    k, v = hline.split(':', 1)
                    if k.strip().lower() != 'x-api-key': headers[k.strip()] = v.strip()
                http, text, net, tries = env.transport.post(headers, call['raw'], min(float(call['timeout']), left), case_id, phase)
                rec = call_record(phase, call, http, text, net, tries)
                calls.append(rec)
                if http == 200 and text:
                    try: rec['served'], rec['fallback_model_ran'] = served_by(call['model'], call['body'], json.loads(text))
                    except Stop as s: raise Stop(s.cls, s.message, calls)
                    except ValueError: pass   # not JSON: pnb_rai_reply reads it as unreadable, as the endpoint would
                try:
                    p.stdin.write(json.dumps({'http': http, 'response': text, 'net': bool(net)}) + '\n'); p.stdin.flush()
                except OSError:
                    if time.monotonic() >= deadline - 0.05:
                        raise Stop('timeout', 'the question ran past its %d-second ceiling' % env.timeout_s, calls)
                    raise
        finally:
            killer.cancel()
            if p.poll() is None: p.kill()
            p.wait()

def reader_error(body, calls):
    """A phase that did not answer: what the reader got, graded ('refusal', 'cut off', 'unreadable'), or a Stop."""
    msg = str((body or {}).get('message', ''))
    last = calls[-1] if calls else {}
    if msg == 'The AI declined this question.': return 'refusal'
    if msg == 'The AI answer could not be read.': return 'cut off' if last.get('stop_reason') == 'max_tokens' else 'unreadable'
    if msg == 'The AI service could not be reached.':
        if last.get('net') == 'timeout':
            raise Stop('timeout', "a model call ran past Penumbra's own limit (%s seconds)" % ('45' if last.get('sonnet') else '25'), calls)
        raise Stop('serving', 'the API could not be reached: %s' % last.get('net'), calls)
    m = re.match(r'^The AI service answered with an error \((\d+)\)\.$', msg)
    if m: raise Stop('serving' if int(m.group(1)) in RETRY_HTTP else 'api error', 'HTTP %s after %d tries' % (m.group(1), last.get('tries', 0)), calls)
    raise Stop('harness', 'the flow answered %s' % json.dumps(body)[:300], calls)

# ------------------------------------------------------------------ the judge
def run_judge(env, case, writer_input, text):
    body = G.judge_body(case, writer_input, text)
    headers = {'Content-Type': 'application/json', 'anthropic-version': '2023-06-01', 'anthropic-beta': 'server-side-fallback-2026-07-01'}
    http, resp_text, net, tries = env.transport.post(headers, json.dumps(body), JUDGE_TIMEOUT, case['id'], 'judge')
    rec = {'phase': 'judge', 'model': body['model'], 'http': http, 'net': net, 'tries': len(tries), 'try_log': tries,
           'secs': tries[-1]['secs'] if tries else 0.0, 'user': body['messages'][0]['content'], 'system': body['system'][0]['text'], 'response': resp_text,
           'request': dict(body, system='(sha256 %s)' % sha_bytes(body['system'][0]['text'].encode('utf-8'))[:16])}
    if net or http != 200: raise Stop('judge', 'the judge got no answer: %s' % (net or 'HTTP %d' % http), [rec])
    resp = json.loads(resp_text)
    rec['served'], rec['fallback_model_ran'] = served_by(body['model'], body, resp)
    rec['usage'] = {k: v for k, v in (resp.get('usage') or {}).items() if k != 'iterations'}
    rec['iterations'] = (resp.get('usage') or {}).get('iterations') or []
    rec['stop_reason'] = resp.get('stop_reason', '')
    rec['answer'] = ''.join(b.get('text', '') for b in (resp.get('content') or []) if b.get('type') == 'text')
    if rec['stop_reason'] != 'end_turn': raise Stop('judge', 'the judge stopped: %s' % rec['stop_reason'], [rec])
    try: verdict = json.loads(rec['answer'])
    except ValueError: raise Stop('judge', 'the judge did not answer in JSON', [rec])
    ok, failed = G.judge_verdict(verdict)
    rec['verdict'] = verdict
    return ok, failed, verdict, rec

# ------------------------------------------------------------------ one question, one run
def run_case(env, case, rep):
    t_wall = time.monotonic()
    deadline = t_wall + env.timeout_s
    ctx = env.contexts[case['ctx']]['body']
    calls = []
    inp = dict(ctx, phase='plan', question=case['question'])
    http, body = run_phase(env, case['id'], 'plan', inp, deadline, calls)
    final, page_retry, refused, ferr = body, False, None, None
    if http != 200: ferr = reader_error(body, calls)
    elif body.get('answer') != 'none' and not body.get('problems'):
        ref = G.page_check(body.get('steps') or [], ctx)
        if ref and body.get('fallback'): refused = ref['why']
        elif ref:
            # the panel asks again with what it refused (penumbra_reader_ai.js onPlan): the fallback model answers
            page_retry = True
            again = dict(inp, retry={'plan': {k: body.get(k) for k in ('answer', 'steps', 'figures', 'chart', 'note')}, 'error': ref['why']})
            http2, body2 = run_phase(env, case['id'], 'plan', again, deadline, calls)
            if http2 != 200: ferr = reader_error(body2, calls)
            else:
                final = body2
                if final.get('answer') != 'none' and not final.get('problems'):
                    ref2 = G.page_check(final.get('steps') or [], ctx)
                    if ref2: refused = ref2['why']
    F = env.filters[case['ctx']]
    pg = G.grade_plan(case, ctx, final if not ferr else {}, F, env.values[case['ctx']], flow_error=ferr, page_refused=refused)
    plan_calls = len(calls)

    write = None
    if 'write' in case:
        wbody, werr = None, None
        hw, wbody = run_phase(env, case['id'], 'write', dict(env.writes[case['id']]['write']), deadline, calls)
        if hw != 200: werr = reader_error(wbody, calls)
        code = G.grade_write_code(case, wbody or {}, werr)
        write = {'reply': wbody, 'error': werr, 'code': code, 'judge': None}
        if code['needs_judge']:
            writer_input = next(c['user'] for c in calls if c['phase'] == 'write')
            try:
                ok, failed, verdict, jrec = run_judge(env, case, writer_input, wbody.get('text'))
            except Stop as s:
                raise Stop(s.cls, s.message, calls + s.calls)
            write['judge'] = {'ok': ok, 'failed': failed, 'verdict': verdict, 'call': jrec}
            write['text_ok'] = 1 if ok else 0
            write['why'] = 'right' if ok else 'the judge: ' + ', '.join(failed) + ' (' + str(verdict.get('notes', ''))[:300] + ')'
        else:
            write['text_ok'] = code['code_ok']
            write['why'] = code['why'] or 'right'

    app = [c for c in calls]
    jcall = write['judge']['call'] if (write and write.get('judge')) else None
    sonnet = sum(1 for c in app if c['sonnet'])
    plan_ok = pg['plan_ok']
    text_ok = write['text_ok'] if write else None
    right = 1 if (plan_ok and (text_ok is None or text_ok)) else 0
    usage = {}
    for c in app:
        for k, v in (c.get('usage') or {}).items():
            if isinstance(v, (int, float)): usage[k] = usage.get(k, 0) + v
    last_plan = calls[plan_calls - 1] if plan_calls else {}
    row = {
        'prompt_id': case['id'], 'prompt': case['question'], 'tags': case['tags'], 'rep': rep, 'variant': env.variant,
        'status': 'ok', 'stop_reason': last_plan.get('stop_reason', ''),
        'grade': {'right': right, 'plan_ok': plan_ok, 'text_ok': text_ok, 'haiku_alone': 1 if (right and not sonnet) else 0,
                  'one_pick_away': pg['one_pick_away'], 'wrong_refusal': pg['wrong_refusal'], 'wrong_action': pg['wrong_action']},
        'explanation': {'plan_ok': pg['why'], 'text_ok': write['why'] if write else ''},
        'model': last_plan.get('served') or last_plan.get('model', ''), 'usage': usage,
        'judge_model': (jcall or {}).get('served', ''), 'judge_usage': (jcall or {}).get('usage', {}),
        'latency_s': round(sum(c['secs'] for c in app), 2), 'sonnet_calls': sonnet,
        'cost_usd': report.calls_cost(app + ([jcall] if jcall else []), env.prices),
        'refusals': sum(1 for c in app if c.get('stop_reason') == 'refusal'),
        'cutoffs': sum(1 for c in app if c.get('stop_reason') == 'max_tokens'),
        'http_retries': sum(c['tries'] - 1 for c in app + ([jcall] if jcall else [])),
        'trace': 'traces/%s_rep%d.json' % (case['id'], rep),
        'meta': {'ctx': case['ctx'], 'page_retry': page_retry, 'page_refused': refused, 'failure': ferr, 'stopped': pg['stopped'],
                 'plan': {k: final.get(k) for k in ('answer', 'steps', 'figures', 'chart', 'note', 'problems', 'fallback', 'model')} if not ferr else None,
                 'write': ({'answered': (write['reply'] or {}).get('answered'), 'text': (write['reply'] or {}).get('text'),
                            'dropped': (write['reply'] or {}).get('dropped'), 'fallback': (write['reply'] or {}).get('fallback'),
                            'error': write['error'], 'judge': (write['judge'] or {}).get('verdict')} if write else None),
                 'calls': [{k: c.get(k) for k in ('phase', 'model', 'served', 'sonnet', 'fallback_model_ran', 'http', 'net', 'tries', 'secs',
                                                  'stop_reason', 'usage', 'iterations')} for c in app + ([jcall] if jcall else [])],
                 'lib_sha256': env.lib_sha, 'settings': env.settings_used, 'fake': env.transport.fake,
                 'wall_s': round(time.monotonic() - t_wall, 2)},
    }
    return row, app + ([jcall] if jcall else [])

# ------------------------------------------------------------------ files
def trace_turns(calls):
    turns, sys_seen = [], set()
    for c in calls:
        key = c['phase']
        if key not in sys_seen and c.get('system'):
            turns.append({'role': 'system', 'content': c['system']}); sys_seen.add(key)
        who = (c.get('served') or c['model']) + (', the fallback model' if c.get('sonnet') else '')
        turns.append({'role': 'user', 'content': '[%s: %s]\n\n%s' % (c['phase'], who, c.get('user', ''))})
        out = c.get('answer') or '(%s)' % (c.get('stop_reason') or c.get('net') or 'HTTP %s' % c.get('http'))
        turns.append({'role': 'assistant', 'content': out})
    return turns

class Out:
    def __init__(self, d):
        self.d, self.lock = d, threading.Lock()
        os.makedirs(os.path.join(d, 'traces'), exist_ok=True); os.makedirs(os.path.join(d, 'calls'), exist_ok=True)
        self.results, self.errors = os.path.join(d, 'results.jsonl'), os.path.join(d, 'errors.jsonl')

    def done(self):
        out = set()
        if os.path.isfile(self.results):
            for line in open(self.results, encoding='utf-8'):
                if line.strip():
                    r = json.loads(line); out.add((r['prompt_id'], r['rep']))
        return out

    def row(self, row, calls):
        stem = '%s_rep%d' % (row['prompt_id'], row['rep'])
        with self.lock:
            json.dump(trace_turns(calls), open(os.path.join(self.d, 'traces', stem + '.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
            json.dump([{k: v for k, v in c.items() if k not in ('system',)} for c in calls],
                      open(os.path.join(self.d, 'calls', stem + '.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
            with open(self.results, 'a', encoding='utf-8') as f: f.write(json.dumps(row, ensure_ascii=False) + '\n')

    def error(self, case, rep, cls, message, calls):
        e = {'prompt_id': case['id'], 'rep': rep, 'class': cls, 'message': message, 'at': time.strftime('%Y-%m-%d %H:%M:%S'),
             'retries': sum(c.get('tries', 1) - 1 for c in calls),
             'calls': [{k: c.get(k) for k in ('phase', 'model', 'served', 'sonnet', 'http', 'net', 'tries', 'secs', 'stop_reason', 'usage', 'iterations')} for c in calls]}
        with self.lock:
            with open(self.errors, 'a', encoding='utf-8') as f: f.write(json.dumps(e, ensure_ascii=False) + '\n')

# ------------------------------------------------------------------ the run
class Env: pass

def load_env(args, transport):
    env = Env()
    env.cases = read_json(os.path.join(HERE, 'cases.json'))
    names = sorted({c['ctx'] for c in env.cases})
    env.contexts = {n: read_json(os.path.join(HERE, 'contexts', n + '.json')) for n in names}
    env.writes = read_json(os.path.join(HERE, 'contexts', 'writes.json'))
    env.values, env.filters = {}, {}
    for n in names:
        body = env.contexts[n]['body']
        env.values[n] = read_json(os.path.join(HERE, 'contexts', body['report'] + '_values.json'))
        env.filters[n] = G.Filters([c['name'] for c in body['columns']], env.values[n])
    env.lib = args.lib
    env.lib_sha = sha_file(args.lib)
    env.settings = {}
    env.transport, env.timeout_s, env.variant = transport, args.timeout_s, args.variant
    http, used = run_phase(env, '-', 'settings', {}, time.monotonic() + 60, [])   # the models and efforts this lib asks for
    env.settings_used = dict({k: used[k] for k in ('model', 'fallback_model', 'effort', 'fallback_effort')},
                             note="pnb_rai_settings' defaults: penumbra_config.php's ai_reader_* keys, if any, are not read")
    env.prices = read_json(STATE)['prices']
    return env

def wilson(k, n, z=1.96):
    if not n: return (0.0, 0.0)
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))

def main():
    ap = argparse.ArgumentParser(description='readerai eval runner')
    ap.add_argument('--variant', default='baseline')
    ap.add_argument('--reps', type=int, default=1)
    ap.add_argument('--cases', default='', help='ids, comma separated (default: all 57); "pilot" = ' + PILOT)
    ap.add_argument('--concurrency', type=int, default=4)
    ap.add_argument('--timeout-s', type=int, default=180, help='a backstop per question (each call keeps Penumbra\'s own 25 / 45 s)')
    ap.add_argument('--lib', default=LIVE_LIB, help='ai_reader_lib.php to run (default: the live one)')
    ap.add_argument('--fake', choices=['oracle', 'null', 'serving', 'timeout', 'auth', 'refusal', 'cutoff'], help='free: the model faked, nothing sent')
    ap.add_argument('--out', default='', help='output folder (default: .claude/hillclimb/readerai/<variant>, or selftest/<fake> when faked)')
    ap.add_argument('--approve-harness', action='store_true', help="the user's: record the harness as read")
    ap.add_argument('--judge-check', action='store_true', help='paid: the judge on the right paragraph and three null ones per case')
    args = ap.parse_args()
    if args.approve_harness: check_harness(True)
    if not re.match(r'^(baseline|v\d+)$', args.variant): sys.exit('--variant is baseline or v1, v2, ...')
    check_drift()
    oracle = read_json(os.path.join(HERE, 'contexts', 'oracle_answers.json'))
    if args.fake:
        transport = Fake(args.fake, fake_answers(args.fake, oracle))
        out_dir = args.out or os.path.join(HERE, 'selftest', args.fake)
    else:
        check_harness(False)
        token, key = os.environ.get('ANTHROPIC_AUTH_TOKEN', '').strip(), os.environ.get('ANTHROPIC_API_KEY', '').strip()
        if not token and not key:
            sys.exit('No sign-in: start it as  ANTHROPIC_AUTH_TOKEN="$(ant auth print-credentials --access-token)" py -3 run.py ...')
        transport = Live(token, key)
        out_dir = args.out or os.path.join(FLOW, args.variant)
    env = load_env(args, transport)
    want = PILOT if args.cases == 'pilot' else args.cases
    ids = [x.strip() for x in want.split(',') if x.strip()] if want else [c['id'] for c in env.cases]
    by_id = {c['id']: c for c in env.cases}
    bad = [i for i in ids if i not in by_id]
    if bad: sys.exit('no such case: ' + ', '.join(bad))
    if args.judge_check: return judge_check(env, [by_id[i] for i in ids], oracle, out_dir)

    out = Out(out_dir)
    done = out.done()
    todo = [(by_id[i], k) for i in ids for k in range(1, args.reps + 1) if (i, k) not in done]
    print('%d to run (%d already in %s)%s' % (len(todo), len(ids) * args.reps - len(todo), out_dir, ', the model faked: ' + args.fake if args.fake else ''))
    stop_all = threading.Event()
    counts = {'rows': 0, 'errors': 0}
    t0 = time.monotonic()

    def one(task):
        case, rep = task
        if stop_all.is_set(): return
        calls = []
        try:
            row, calls = run_case(env, case, rep)
            out.row(row, calls); counts['rows'] += 1
            g = row['grade']
            print('  %s rep %d: %s  plan %s%s  %.1fs%s' % (case['id'], rep, 'RIGHT' if g['right'] else 'wrong', g['plan_ok'],
                  '' if g['text_ok'] is None else '  text %s' % g['text_ok'], row['latency_s'],
                  ('  (' + row['explanation']['plan_ok'][:90] + ')') if not g['plan_ok'] else ''))
        except Stop as s:
            out.error(case, rep, s.cls, s.message, s.calls); counts['errors'] += 1
            print('  %s rep %d: ERROR %s: %s' % (case['id'], rep, s.cls, s.message[:160]))
        except AuthFailed as a:
            stop_all.set()
            out.error(case, rep, 'auth', str(a), calls); counts['errors'] += 1
            print('  the sign-in was refused (%s): stopping. Sign in again, then run the same command: it goes on where it stopped.' % a)
        except Exception as e:
            out.error(case, rep, 'harness', '%s: %s' % (type(e).__name__, e), calls); counts['errors'] += 1
            print('  %s rep %d: HARNESS %s' % (case['id'], rep, traceback.format_exc()[-400:]))

    with cf.ThreadPoolExecutor(max_workers=max(1, args.concurrency)) as ex:
        list(ex.map(one, todo))
    rows = [json.loads(l) for l in open(out.results, encoding='utf-8') if l.strip()] if os.path.isfile(out.results) else []
    rows = [r for r in rows if r['prompt_id'] in ids]
    k, n = sum(r['grade']['right'] for r in rows), len(rows)
    lo, hi = wilson(k, n)
    print('right %d of %d (%.0f%%, 95%% interval %.0f-%.0f%%); this run: %d rows, %d errors, %.0fs'
          % (k, n, 100.0 * k / n if n else 0, 100 * lo, 100 * hi, counts['rows'], counts['errors'], time.monotonic() - t0))
    try: print('report: ' + report.build(out_dir, STATE))
    except Exception as e: print('report.py failed: %s' % e)

def judge_check(env, cases, oracle, out_dir):
    """The judge on each case's right paragraph (it must pass) and the three null ones (each must fail). The writer's
    input is the frozen figures as the write phase sends them (step.php with the model faked: nothing sent for it)."""
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, 'judge_check.jsonl')
    real = env.transport
    fake = Fake('capture', lambda cid, phase, n, body: (200, 'end_turn', json.dumps({'answered': True, 'text': 'x'})))
    good = 0; total = 0
    for case in [c for c in cases if 'write' in c]:
        if case['write'].get('answered') == 'either':   # a non-answer may be right there (HR09): no null to fail
            print('  %s skipped: declining passes on it, so a null paragraph is not wrong there' % case['id']); continue
        env.transport = fake
        calls = []
        run_phase(env, case['id'], 'write', dict(env.writes[case['id']]['write']), time.monotonic() + 60, calls)
        env.transport = real
        writer_input = calls[0]['user']
        tries = [('right', oracle['answers'][case['id']]['write']['text'], True)] + [(k, v, False) for k, v in oracle['judge_nulls'].items()]
        for name, text, should in tries:
            ok, failed, verdict, rec = run_judge(env, case, writer_input, text)
            total += 1; good += 1 if ok == should else 0
            line = {'prompt_id': case['id'], 'paragraph': name, 'should_pass': should, 'passed': ok, 'failed': failed,
                    'notes': verdict.get('notes', ''), 'model': rec.get('served'), 'usage': rec.get('usage'), 'secs': rec.get('secs')}
            with open(path, 'a', encoding='utf-8') as f: f.write(json.dumps(line, ensure_ascii=False) + '\n')
            print('  %s %-15s should %s: %s %s' % (case['id'], name, 'pass' if should else 'fail', 'PASSED' if ok else 'failed',
                                                   '' if ok == should else '  <-- the judge is wrong here'))
    print('judge check: %d of %d as they should be; %s' % (good, total, path))

if __name__ == '__main__':
    main()

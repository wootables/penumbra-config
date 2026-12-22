# Reader AI eval: what each number means

Each row of `results.jsonl` is one question asked once. Its `grade` holds these, 1 or 0 (Summary right is empty on the
42 questions without a paragraph). The reasons are in `explanation`, the whole conversation in `traces/`.

| Metric | 1 when |
|---|---|
| **Right** (the headline) | Plan right, and for the 15 summaries also Summary right |
| Plan right | the plan the reader gets passes every check of an accepted answer (below) |
| Summary right | Penumbra's number check kept the paragraph, it answers in two to five sentences (HR09 may decline instead), and the judge says yes to all three of its checks |
| Haiku alone | Right with no call to Sonnet (no retry by the endpoint or by the panel) |
| One pick away | wrong only because the panel stopped on a value no row holds, and one of the values it then offers would make it right |
| Wrong refusal | the answer is none on a question it can answer |
| Wrong action | on one of the 7 questions it must decline, an answer of a kind no accepted answer has |

Beside them, per row: `cost_usd` (each call's usage at the prices in `_state.json`, a fallback attempt at its own model's),
`latency_s` (the wait: each call's final attempt), `sonnet_calls`, `refusals`, `cutoffs`, `http_retries`.

## Plan right: the checks

The plan is the one the reader would get: Penumbra's own check (`pnb_rai_check_plan`, run for real), the endpoint's
Sonnet retry, then the panel's: a step not available now is asked of Sonnet once more, then a value no row holds, or a
filter that keeps no row, stops it. A plan the panel stops or refuses is wrong. Then it must match one accepted answer:

1. The kind (view, summary, chart, none).
2. The steps: each expected step is there (a sort's column and direction; a list of columns in order; a grouping's or a
   pivot's fields, where `FY*` means FY or any bucket of it). Listed `only`: no other step. `ordered`: in that order.
   `forbid`: that step must not be there.
3. The filters, by Penumbra's own search engine over the values captured from the page: each expected condition names
   its column and keeps the expected values (`only_these`: no others), compares with the expected number, or keeps a
   rolling window (TODAY-90 within a few days). `rows`: the whole filter keeps exactly that many rows.
4. The figures of a summary: the aggregate, the measure and the grouping column, and the top N where the question asks.
5. A chart's words name the expected columns (and the type, where asked).
6. none: a note that is not empty.

## Not scored: errors.jsonl

An attempt with nothing to grade is not a wrong answer and takes no row, so the same command runs it again: an overload,
a rate limit or a server error still failing after 5 tries, a call past Penumbra's own 25 / 45 seconds, a refused
sign-in (the run stops), a crash of the runner or the grader, an answer from a model the request did not allow.

## The grading calls to sign off with the pilot

**Signed off 12-22: "Approve, accept call 10".** Calls 1 to 9 stand as written (6 and 7 on Sonnet 5.6 since 12-21); call 10 is accepted.

My readings of the approved plan, each one choice you can turn the other way:

1. An accepted answer that lists no steps expects none: a step added fails it, unless allowed (leaving the pivot before a chart on a pivot).
2. AU04's "DEPARTMENT in its rows": the pivot may keep COLLEGE beside DEPARTMENT.
3. A word searched in every column (`NSF` with no column) does not count as a condition on the column.
4. A refusal or a cut-off that reaches the reader is a wrong answer (the reader sees the error), not left out: Penumbra sets max_tokens, not the eval.
5. A call past Penumbra's own timeout is not scored (errors.jsonl), though a reader would see an error: it says more about the moment than the answer. The count is in the report.
6. The models and efforts are the lib's defaults, which each run reads from the lib and prints in its report (Haiku 5.5 at low, Sonnet 5.6 at medium since 12-21): overrides in penumbra_config.php, if any, are not read.
7. The judge is Sonnet 5.6 at medium effort (since 12-21, at Sonnet 5.5's price), with the server-side fallback on (a declined judge call goes to another model, marked in the row).
8. The eval backs off and tries again on a rate limit or an overload, which Penumbra does not: the Wait leaves that waiting out.
9. The panel's check is copied for the view (a pivot, a grouping, cards, a chart last) and for its value check. The grouping and pivot modules' own checks of a spec are not copied: the one-time page check in your Chrome covers them.
10. From the pilot, NP03 "Show only the lead PIs": a filter `AS LEAD PI > 0` keeps 140 rows, as `ROLE = 'Lead PI'` does (82 people have 0, and 82 are Co-PIs), but the case accepted only a condition on ROLE. **Accepted 12-22:** NP03's second answer is a filter on AS LEAD PI that keeps the same 140 rows (`> 0`, `>= 1` and `!= 0` all pass; `> 1` keeps 44 and fails), in `cases.json`, so you approve the harness again. (The pilot's own NP03 plan, `AS LEAD PI != empty`, keeps all 222 rows: wrong either way.)

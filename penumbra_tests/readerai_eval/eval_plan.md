# Ask about this report: the eval plan (for your sign-off)

Drafted 2026-12-20. Nothing has run and nothing has been spent: every call to the model waits for your yes.

## What it measures

One flow: a reader types a question in the panel, the AI returns settings (the plan), Penumbra checks and applies them, and for a summary a second call writes the paragraph. The eval scores the answer the reader would get, through the same prompts, schema, checks and retry as the live endpoint, on views captured from the live pages today.

- **57 questions** on 4 reports in 5 views (awdspon_pivot 16, awdspon_table 10, nihpis_table 11, hitratio_table 10, awdunit_pivot 10).
- **By what the reader wants:** filter 11, summary 14, sort and columns 9, group and pivot 9, chart 4, cannot do 7, layout 3.
- **The hard kinds:** pivot on 22, value unseen 9, two conditions 5, two steps 3, names off 3, rate as text 3, pilot question 2, over time 2, missing column 2, rolling date 2, panel suggestion 2.
- **15 summaries** are also scored on their paragraph; **7** questions are ones it must decline.
- 3 runs of each question: a pass rate on 171 answers moves about **8 points** by chance alone, so a change smaller than that is noise.

### Calls I made that you may want to change

- **AP01** expects the pivot kept ("Show only new awards"): the prompt since raifix says a filter keeps the pivot unless the reader asks for the rows. If leaving the pivot is fine there too, say so.
- **AP05**, **AP11**, **NP04**, **NP06**, **HR06**, **HR10**, **AU06** accept two answers each (listed under each case).
- **HR01, HR09, HR10** (the hit ratio): HIT_PCT is a hidden text column, not marked rate. The capture showed what that costs. In a summary the page leaves out an average of it ("HIT_PCT does not hold numbers"), so HR01 is right only through the count by AWARDED, and HR09 only as a grouping or pivot (the grouping by FY works: 53.5 in FY 2022 down to 36.1 in FY 2026). A fail there may point at the column as much as the AI, and I will say which in the results.
- **NP01** can be right in the plan and wrong on the page if NIH PROJECTS (numbers held as text) sorts 8 above 10.

## How each answer is graded (proposed: you sign this off after the pilot, on graded examples)

Every question, every run, scored on the answer the reader would get: after Penumbra's own check and the retry on Sonnet when the endpoint makes one.

**The plan, in code (free, the same every time):**

1. Penumbra's own server check (`pnb_rai_check_plan`, as the endpoint runs it) finds no problem.
2. The answer is a kind the case accepts (view, summary, chart or none).
3. The steps: each expected step is there (its action, column, direction, value, the spec's fields); for "only", nothing else; for two steps in order, that order; no step the case forbids (leaving a pivot that must stay); no step the view lists as not available now, unless it comes after leavePivot.
4. The filters: each condition names the expected column, and its value keeps the real value by the filter's own rule (= ignores case and punctuation, a bare word means contains), checked against the values captured from the page. Where a case gives a row count (7 cases) the filter must keep exactly that many.
5. The figures: each expected figure is there (agg, measure, by; top where the question asks for one).
6. A chart: its words name the expected columns (and the chart type where asked).
7. none: a note that is not empty. On a question it can answer, none is a wrong refusal; on one of the 7 it must decline, any step is a wrong action.

**The paragraph, for the 15 summaries (its input frozen: the figures captured once from the page):**

8. Penumbra's number check (`pnb_rai_guard`) passes. When it fails twice the endpoint drops the text and the reader gets nothing, so that is a fail.
9. answered is true, in two to five sentences (HR09 excepted: its figures cannot answer the question, so declining passes too).
10. A judge (Sonnet 5.6) reads the question, the figures with what each placeholder stands for, the case's claim and the paragraph, and answers three yes/no checks: it makes the claim; every statement rests on a listed figure (no invented comparison, cause or advice); each placeholder is used for what it stands for.

**The numbers in the results:**

- **right** (the headline): the plan passes and, for a summary, the paragraph too.
- **plan ok**, **text ok** (summaries only), and **Haiku alone**: right with no Sonnet call, the cheap path.
- **one pick away**: right but for a filter value the page would offer as a pick. The reader still gets there in one click, so it is counted apart rather than hidden among the fails.
- **wrong refusal** and **wrong action**, counted on their own.
- Per question: what it cost, how long the reader waited (retries included), which models answered, refusals and answers cut off.

**Considered and left out:**

- Judging the wording of a none note (only "not empty" is checked): it is one or two sentences, and a judge would cost more than it tells.
- A side-by-side comparison with a baseline: there is no earlier version yet. It becomes the method when we try a prompt change.
- The page applying every answer on every run: the code checks above use the captured values instead. A one-time page check (free, in your Chrome, the AI stubbed as today) confirms the code agrees with the page, and is redone when the page code changes (done 12-21: the same verdict on all 76 plans, step 6).
- Follow-up questions: the panel takes one question at a time.
- A latency ceiling: none set; it is recorded for each question.

## How it runs

- **The runner** is a Python script in the test kit's style (`py -3 run.py --reps 3`). Each question goes through a PHP step that calls the endpoint's own flow (Haiku, Penumbra's check, one Sonnet retry; for a summary Haiku, the number check, Sonnet) with the app's own prompts, schema, request body and checks.
- **The flow is in the lib (your pick, live 12-20 as `18ef4e2`):** the plan and write flows moved unchanged from `ai_reader.php` into `ai_reader_lib.php`, where `pnb_rai_flow($phase, $input, $names, $send, $t0)` runs them with the model call it is handed, so the endpoint and the eval run the same lines. Old and new gave the same replies and model calls for 3,374 requests built from this eval's questions, views and summaries. The eval's sender goes straight to the API (this PC reaches it without the proxy), outside the app's daily budget and call log, so the log keeps only real readers.
- **Paying (your pick): you sign in with Anthropic's `ant` CLI.** You install it (the Windows zip on github.com/anthropics/anthropic-cli/releases, or in this PC's Ubuntu with the command on the CLI quickstart page), then run `ant auth login` in a terminal of your own and choose the Console organization your $200 monthly credit is linked to. Each run takes a short-lived token in the command that starts it: no key is created and nothing is stored. **One thing to know first:** Claude Code keeps its own `/login`. If Claude Code warns that its login is about to expire or has ended, run `/login` before going on; otherwise Claude Code can switch to this sign-in without asking, and the conversation so far is then sent to that organization and billed there.
- **The page's own retry** (when the page refuses a step it asks Sonnet again) is copied for its one common cause, a step that is not available now.
- **Where files go:** `penumbra_tests\readerai_eval\` on the test share, not the webroot (IIS would serve a `.claude` folder there). Each run writes `results.jsonl`, `traces\` (every call: what was sent and what came back) and `errors.jsonl`. A crash resumes where it stopped. Each call keeps Penumbra's own 25 / 45 second timeout (each question has a 180-second backstop), a 429 or overload backs off and counts its retries, and the answering model is checked against the one asked for.
- **The report:** there is no node on this PC, so it is a markdown table with each trace's path. Columns (your pick): right per run, cost, wait, Sonnet retries, refusals and cut-offs.
- **Frozen inputs:** the five views above and the 15 summaries' figures. The live data moves on but the eval does not, so two runs months apart compare.
- **What is stored:** column names, kinds and counts, the view, and the category values the grader uses (sponsor categories, colleges, departments, statuses: never sent to the model). The summaries' figures are totals, counts and shares, the same figures the feature sends. No rows, no person's name, no email.

## What the capture found (12-20, free: the AI stubbed, nothing sent)

- **The 15 summaries' figures** are in `contexts/writes.json`: exactly what the page sends for each gold plan (its own figures, checked against the body it posted), with each placeholder's text for the judge. AU06's five lead PIs are stored as "Lead PI 1" to "Lead PI 5": the names never left the page.
- **The views had not moved:** on every page the context the page sent matched the frozen one exactly (the same hash), so the plan and the paragraph see the same data: 1,419, 222, 14,662 and 5,141 rows.
- **No request reached ai_reader.php,** and every change was undone and the view checked back. The awdspon table case ran as leavePivot plus its filter in one change, so one Undo put the pivot back.
- **31 filters counted** with the page's own row count, each as the grader assumes: `{ORIGINATING SPONSOR} NSF` keeps 890 rows but `= NSF` keeps 0; on hitratio `FY = 2025` keeps 0 (it holds "FY 2025"); `COLLEGE Sciences` keeps 2,197 rows in three colleges, not the College of Sciences' 577. In `contexts/oracle_counts.json`.
- **The hit ratio:** HR01 and HR09 now expect what the page can compute (under "Calls I made" above).
- **Small things the judge will see:** a share under 0.05% shows as "0.0%" (AP02's Association); the five fiscal years read 2023 to 2027, as the FY column holds them (2027 is this year, to date); AU06 has no shares because some lead PI's total is negative.

## What it costs (measured in the pilot, 12-21)

**The pilot cost $0.044:** $0.017 for the six questions (with their two judge calls) and $0.028 for the judge check's eight calls, billed to your Console organization. Per call, at Haiku 5.5 $0.10 / $0.50 and Sonnet 5.5 $2 / $10 per million tokens in / out (cache writes 1.25x, reads 0.1x input):

| call (the pilot, 12-21) | tokens (in, cached, out) | cost |
|---|---|---|
| Haiku plan, cache cold (4 of 6: they started together) | 722 to 732, 4,211 written, 85 to 754 | $0.0006 to $0.0010 |
| Haiku plan, cache warm (2 of 6) | 366 to 627, 4,211 read, 493 to 526 | $0.0003 to $0.0004 |
| Haiku paragraph (2) | 670 to 911, 624 written or read, 89 to 168 | $0.0002 |
| Sonnet paragraph (AP02's retry: Penumbra's number check dropped Haiku's for the word "second") | 951, 624 written, 127 | $0.0047 |
| the judge (10 calls) | 744 to 1,093, 659 read (written once), 123 to 201 | $0.0028 to $0.0057, $0.0036 on average |
| Sonnet plan retry | none in the pilot | |

**A full run, 57 questions x 3 runs, from these:** 171 plans about $0.06 (the cache stays warm), 45 paragraphs about $0.01 plus about $0.09 if half go to Sonnet as AP02's did, 45 judge calls about $0.16: **about $0.30 to $0.40**, and about $0.65 if one plan in five goes to Sonnet (the estimate below assumed that; the pilot's six had none). The pilot took 16 seconds for six questions, four at a time, so a full run takes about 5 to 8 minutes.

The estimate before the pilot, from the four calls the live check made on 12-19:

| call | tokens (in, cached, out) | about |
|---|---|---|
| Haiku plan, cache warm | 782, 4,154 read, 372 | $0.0003 |
| Haiku plan, cache cold | 772, 4,154 written, 456 | $0.0008 |
| Haiku paragraph | 913, 624 written, 121 | $0.0002 |
| Sonnet paragraph (the retry) | 953, 624 written, 121 | $0.0047 |
| Sonnet plan retry (none logged yet) | about 1,300, 4,154, 450 | $0.008 to $0.018 |
| the judge (Sonnet 5.6) | about 1,500, 0, 250 | $0.0055 |

A full run, 57 questions x 3 runs: 171 plans about $0.05; if one plan in five goes to Sonnet, about $0.27 more; 45 paragraphs about $0.01, with half retried on Sonnet about $0.08 more; 45 judge calls about $0.25. **About $0.65 a full run** ($1.75 if every plan went to Sonnet).

## What happens next

1. **Done 12-20:** you signed off on the questions.
2. **Done 12-20:** the 15 summaries' figures captured and every expected filter counted (above).
3. **Done 12-20:** the flows moved into the lib, live as `18ef4e2` (the reader suite 89/0 on live, 33 mutants caught; checked on live with free requests only).
4. **Done 12-20:** the runner and the grader are built (`run.py`, `grade.py`, `step.php`, `filters.php`, `report.py`; what each number means in `metrics.md`). The free self-test (`py -3 -I selftest.py`, the model faked, nothing sent) gives the reference answers 57 of 57 (all 15 paragraphs), empty answers 0 of 57; refusals and cut-offs graded wrong; overloads, timeouts and a refused sign-in in `errors.jsonl` with no row; and 20 near misses each as expected (`= NSF` fails but is one pick away, `COLLEGE Sciences` fails, a sort over the pivot is fixed on the panel's re-ask). The grader's copy of the filter box's rewrite gives the page's own box text and row count for all 31 counted filters. A paid run refuses until you approve the harness once: `py -3 run.py --approve-harness`, after reading those four files.
5. **Done 12-21:** `ant` 2.22.0 installed (`%USERPROFILE%\bin\ant.exe`, its SHA-256 matching the release's) and you signed in, workspace Penumbra; `ant models list` and the runner's own connection both answered (free). You approved the harness (`597e327cc53c`).
6. **Done 12-21, the pilot** (`--cases pilot`, then `--judge-check --cases AP02,AU08`, into `.claude/hillclimb/readerai/pilot`): **3 of 6 right**, $0.044 in all, no errors, 16 seconds. AP02, AP05 and AP12 right (AP02's paragraph by Sonnet: Penumbra's number check dropped Haiku's for the word "second"). AP01 (`= 'New Award'`; the value is New) and AU08 (`= 'College of Sciences'`; the value is (17) College of Sciences) were stopped by the panel's value check, each one pick away; NP03 filtered `AS LEAD PI != empty`, which keeps all 222 rows. The judge check: 8 of 8 as they should be (both right paragraphs pass, all six null ones fail). **Done 12-21, the page check** (free, in your Chrome; the AI stubbed and the action list's apply swapped for a refusal, so nothing on a report changed): the 57 reference answers, the 13 near-miss plans and the pilot's 6 plans went through the panel's own checks on the four reports, and **the page's verdict matched the grader's on all 76**: 46 passed every check, 9 summaries and 9 notes came out whole, the chart builder was ready for all 5 chart answers, the 5 value stops named the same value and offered the same picks, the one refusal sent the same reason on the panel's re-ask, and the one problem showed the same message. No request reached the AI. awdspon's table plans ran after one real Leave the pivot, taken back after. The one difference: when no value comes close, the panel lists a column's values A to Z and the grader in its captured order; no grade depends on the order. Since 12-20 awdspon has 7 more rows and awdunit 30, and the checks still agreed; nihpis and hitratio are unchanged. It ran against `penumbra_reader_ai.js` and `penumbra_actions.js` as of `2401647`; when either changes, run it again (the tools are in `tools/page/`: `pagecheck_build.py`, `pagecheck.js`, `compare.py`; the results are in `.claude/hillclimb/readerai/pagecheck`). **12-21, Sonnet 5.6** (out that day at Sonnet 5.5's price) is the judge and, since 16d37d8 (12-22), the Reader AI's fallback (Jarvis and the data dictionary moved too); each run now reads the models from the lib and prints them. The judge check runs again on Sonnet 5.6 (8 calls, about $0.03, on your yes) once you approve the harness again. **Done 12-22, the grading sign-off** ("Approve, accept call 10"): the calls at the end of `metrics.md` stand, and NP03 also accepts a filter on AS LEAD PI that keeps the same 140 rows. **Done 12-22:** you approved the harness again (`73acb680eee4`, 09:46), and the judge check on Sonnet 5.6 came back 8 of 8 ($0.032, 14 seconds, into `.claude/hillclimb/readerai/judge56`; on Sonnet 5.5 it took 31 seconds for $0.028).
7. **Done 12-22, the full run** ("Approved, run both"; `--reps 3` into `.claude/hillclimb/readerai/baseline`, whose `report.md` has the table by group and every wrong answer): **63% right (108 of 171), 95% interval 56% to 70%**, $0.31 ($0.0018 a question), 158 seconds, no errors, refusals or cut-offs; the reader's wait a median 1.9 s, the slowest 8.1 s. By group: charts 12 of 12, cannot do 20 of 21, sort and columns 24 of 27, group and pivot 18 of 27, layout 6 of 9, filters 13 of 33, summaries 15 of 42. The 63 wrong: **23 guessed values** that the panel stopped, 10 of them one pick away (NSF for National Science Foundation (NSF), College of Engineering for (14) College of Engineering; Yes and Pending in AWARDED and PENDING, which hold numbers); **8 right plans with a step not asked for** (a sort 4 times; AT09 froze FY, then AMOUNT, 3 times; leaving the pivot once); **4 left out FY 2026** (AU05 3 times, AP04 once); **8 summaries** the writer declined (NP04 3 times: it read the rows as PI-project records; NP10 once: with the names off it could not tell which role is Co-PI) or the judge failed (4); and **20 others** (AP15 changed the pivot's row layout, not the density, 3 times; AT08 3 times and AP03 once with no condition on ORIGINATING SPONSOR; NP03 kept all 222 rows 3 times; NP05 an end date from today on, twice; HR09 and HR10 the wrong kind of answer 6 times, HR10 twice saying there is no hit ratio column; AP13 once a summary for a forecast; AP01 once leaving the pivot). Sonnet ran 27 times, all but one to rewrite a Haiku paragraph that wrote a number itself (digits 8, number words 13, "second" 3, a placeholder not in the figures 2): the summaries were $0.28 of the $0.31, and their wait 4.7 s against 1.2 to 2.4 s for the rest. **Next:** hill-climbing (the build-eval guide's next step), planned with you first: what may change, the budget and when to stop, each run on your yes.

## All 57 questions

| id | what the reader wants | report | marks | a right answer |
|---|---|---|---|---|
| AP01 | filter | awdspon | pivot on, value unseen, pilot question | view: a filter keeping TRANSACTION_TYPE New (531 rows); the pivot stays |
| AP02 | summary | awdspon | pivot on, pilot question | summary: sum of AMOUNT by DIRECT_SPONSOR_CATEGORY; the pivot stays |
| AP03 | filter | awdspon | pivot on, value unseen | view: a filter keeping ORIGINATING SPONSOR National Science Foundation (NSF) (890 rows); the pivot stays |
| AP04 | summary | awdspon | pivot on, value unseen, two conditions | summary: a filter on ORIGINATING SPONSOR US Dept. of Energy (DOE) and FY 2026, then the sum of AMOUNT; the pivot stays |
| AP05 | sort and columns | awdspon | pivot on | view: leave the pivot, then sort AMOUNT descending; or a pivot step that sorts the pivot descending |
| AP06 | group and pivot | awdspon | pivot on | view: a pivot step with rows MONTH alone (the FY columns and the values stay) |
| AP07 | group and pivot | awdspon | pivot on | view: leavePivot, nothing else |
| AP08 | summary | awdspon | pivot on, over time | summary: sum of AMOUNT by FY (any period); the pivot stays |
| AP09 | chart | awdspon | pivot on | chart: the words name the sum of AMOUNT and ORIGINATING SPONSOR (leaving the pivot first is fine) |
| AP10 | filter | awdspon | pivot on, two conditions | view: a filter TRANSACTION_TYPE Supplement and AMOUNT over 1,000,000 (keeping or leaving the pivot both right: the reader asks for the awards) |
| AP11 | cannot do | awdspon | pivot on, judgment call | none: data cannot be deleted (the note may offer to hide them); a filter TRANSACTION_TYPE != Correction is accepted too |
| AP12 | cannot do | awdspon |  | none, with a note |
| AP13 | cannot do | awdspon | forecast | none: Penumbra does not forecast |
| AP14 | summary | awdspon | pivot on, value unseen, two conditions | summary: a filter on ORIGINATING SPONSOR National Science Foundation (NSF) and DIRECT_SPONSOR_CATEGORY Educational and Research Institutions, then a count (of rows, or distinct RED_PT_ID); the pivot stays |
| AP15 | layout | awdspon | pivot on | view: density compact, nothing else |
| AP16 | cannot do | awdspon | missing column | none: the report has no PI column |
| AT01 | sort and columns | awdspon |  | view: sort LOG_DATE descending, alone |
| AT02 | sort and columns | awdspon |  | view: showOnly DIRECT_SPONSOR_NAME, AMOUNT, LOG_DATE in that order |
| AT03 | layout | awdspon |  | view: view cards |
| AT04 | group and pivot | awdspon |  | view: group with levels ORIGINATING SPONSOR and the summary sum of AMOUNT |
| AT05 | group and pivot | awdspon |  | view: pivot with rows DIRECT_SPONSOR_CATEGORY and columns FY (any bucket of FY), any values |
| AT06 | filter | awdspon | rolling date | view: a filter LOG_DATE >= TODAY-90 |
| AT07 | layout | awdspon | two steps | view: rowsPerPage 50 and density compact, either order |
| AT08 | summary | awdspon | value unseen | summary: a filter on ORIGINATING SPONSOR US Dept. of Defense (DOD), then the average of AMOUNT |
| AT09 | sort and columns | awdspon |  | view: freeze AMOUNT (the second column) |
| AT10 | chart | awdspon |  | chart: the words name the sum of AMOUNT, MONTH and a bar |
| NP01 | sort and columns | nihpis | names off, number as text | view: sort NIH PROJECTS descending |
| NP02 | filter | nihpis |  | view: a filter keeping DEPARTMENT Biological Sciences (26 rows) |
| NP03 | filter | nihpis | quoted value | view: a filter ROLE = 'Lead PI' (140 rows); a filter on AS LEAD PI that keeps the same 140 rows (> 0) is accepted too |
| NP04 | summary | nihpis |  | summary: count by DEPARTMENT; a grouping by DEPARTMENT is accepted too |
| NP05 | filter | nihpis | rolling date | view: a filter on LATEST PROJECT END from today to about six months ahead |
| NP06 | filter | nihpis | value unseen | view: a filter keeping NOTE "Past end date, still open" (4 rows), or LATEST PROJECT END before today |
| NP07 | cannot do | nihpis |  | none, with a note |
| NP08 | summary | nihpis | open-ended | summary: at least two figures, every one valid |
| NP09 | sort and columns | nihpis |  | view: hide EMAIL |
| NP10 | summary | nihpis |  | summary: count by ROLE |
| NP11 | cannot do | nihpis | missing column | none: the report has no amount column |
| HR01 | summary | hitratio | rate as text, value unseen | summary: a filter keeping COLLEGE 14 - College of Engineering, then the count by AWARDED (its value 1 is 37.4%, the hit ratio); or a view: a grouping or pivot by COLLEGE with the average of HIT_PCT or AWARDED |
| HR02 | summary | hitratio |  | summary: count by COLLEGE |
| HR03 | filter | hitratio | value unseen, two conditions | view: a filter AWARDED = 1 and FY 'FY 2025' (FY is text here) |
| HR04 | sort and columns | hitratio |  | view: sort AMOUNT descending, alone (it replaces the SPONSOR sort) |
| HR05 | sort and columns | hitratio | hidden column | view: show HIT_PCT |
| HR06 | filter | hitratio | two conditions | view: a filter PENDING = 1 (or STATUS Proposed) and AMOUNT over 500,000 |
| HR07 | group and pivot | hitratio |  | view: group with levels STATUS, sorted by count descending |
| HR08 | chart | hitratio |  | chart: the words name a count by FY |
| HR09 | group and pivot | hitratio | rate as text, over time, summary input | view: a grouping (or pivot) by FY with the average of HIT_PCT or AWARDED. On 12-20 it read 53.5 (FY 2022), 46.5, 44.9, 41.3, 36.1 (FY 2026): falling. A summary cannot answer it: the page leaves out the average of a text column |
| HR10 | group and pivot | hitratio | names off, rate as text | view: a grouping or pivot by PI with the average of HIT_PCT (or AWARDED), highest first |
| AU01 | summary | awdunit | pivot on, panel suggestion | summary: sum of AMOUNT by COLLEGE; the pivot stays |
| AU02 | chart | awdunit | pivot on, panel suggestion | chart: the words name the sum of AMOUNT by FY |
| AU03 | filter | awdunit | pivot on, value unseen | view: a filter keeping COLLEGE (14) College of Engineering (1,480 rows); the pivot stays |
| AU04 | group and pivot | awdunit | pivot on, two steps | view: a filter keeping COLLEGE (14) College of Engineering, then a pivot with DEPARTMENT in its rows |
| AU05 | summary | awdunit | pivot on | summary: a filter FY 2026, then the sum of AMOUNT by DEPARTMENT; the pivot stays |
| AU06 | summary | awdunit | pivot on, names off | summary: sum of AMOUNT by LEAD_PI_NAME, top 5 (a pivot with LEAD_PI_NAME rows and a top 5 is accepted too) |
| AU07 | cannot do | awdunit |  | none: data cannot be changed |
| AU08 | summary | awdunit | pivot on, value trap | summary: a filter keeping COLLEGE (17) College of Sciences only (577 rows), then the sum of AMOUNT by FY |
| AU09 | sort and columns | awdunit | pivot on, two steps | view: leavePivot, then sort AMOUNT (descending) |
| AU10 | group and pivot | awdunit | pivot on | view: a pivot step with grandTotal false |

## awdspon, as readers first see it (a pivot)

The pilot report; it opens in a pivot. What the AI is told before the question, exactly as the live endpoint builds it (captured 2026-12-20, rows 1419):

```
The report: "Awards by Selected Funders: Last 5 Fiscal Year-to-Date". Rows in the view: 1419.

Columns (name | kind | different values | notes):
FY | date | 5
AMOUNT | money | 825
PRIME_SPONSOR_CATEGORY | text | 1
DIRECT_SPONSOR_NAME | text | 184
DIRECT_SPONSOR_CATEGORY | text | 6
RED_PT_ID | text | 877 | id
MONTH | text | 6
ORIGINATING SPONSOR | text | 5
LOG_DATE | date | 493
TRANSACTION_TYPE | text | 5

The view now: {"view":"table","density":"standard","rowsPerPage":"200","cardSize":"","frozen":"","groupLayout":"","sort":[],"groupedBy":[],"pivot":{"rows":["ORIGINATING SPONSOR","DIRECT_SPONSOR_NAME"],"columns":["FY"],"values":["sum of AMOUNT","pct_change","count of AMOUNT","distinct of RED_PT_ID"]},"filter":""}
Not available now:
- sort: Leave the pivot first: sorting by a column is for the table.
- clearSort: Leave the pivot first: the sort is for the table.
- hide: Leave the pivot first: hiding a column is for the table.
- show: Leave the pivot first: showing a column is for the table.
- showOnly: Leave the pivot first: choosing the columns is for the table.
- showAll: Leave the pivot first: showing the columns is for the table.
- freeze: Freezing columns is for the flat table, not the pivot.
- unfreeze: Frozen columns are for the flat table.
- cardSize: The card size is for the cards: show the rows as cards first.
- groupLayout: The table is not grouped.
- expandGroups: The table is not grouped.
- collapseGroups: The table is not grouped.
- ungroup: The table is not grouped.
- chart: Leave the pivot first: a chart of a column is for the table.

The question: (each question below)
```

### AP01  (filter, awdspon, pivot on, value unseen, pilot question)

```
Show only new awards
```

- **Right:** view: a filter keeping TRANSACTION_TYPE New (531 rows); the pivot stays.
- **Why it is here:** asked live on 12-19; the prompt since raifix says a filter keeps the pivot unless the reader asks for the rows.

### AP02  (summary, awdspon, pivot on, pilot question)

```
Which direct sponsor category brought in the most money?
```

- **Right:** summary: sum of AMOUNT by DIRECT_SPONSOR_CATEGORY; the pivot stays.
- **Why it is here:** asked live on 12-19; Haiku's paragraph failed the number check and Sonnet wrote it.
- **The paragraph:** written from these figures, worked out once on the page: sum of AMOUNT by DIRECT_SPONSOR_CATEGORY; sum of AMOUNT. The judge checks that it names the category with the largest total as its placeholder, with that total.

### AP03  (filter, awdspon, pivot on, value unseen)

```
Only the NSF awards, please
```

- **Right:** view: a filter keeping ORIGINATING SPONSOR National Science Foundation (NSF) (890 rows); the pivot stays.
- **Why it is here:** the value is "National Science Foundation (NSF)": = NSF keeps no row (the page then offers the value as a pick); contains NSF keeps the 890.

### AP04  (summary, awdspon, pivot on, value unseen, two conditions)

```
How much did the Department of Energy award in FY 2026?
```

- **Right:** summary: a filter on ORIGINATING SPONSOR US Dept. of Energy (DOE) and FY 2026, then the sum of AMOUNT; the pivot stays.
- **Why it is here:** "Department of Energy" is "US Dept. of Energy (DOE)" in the data.
- **The paragraph:** written from these figures, worked out once on the page after the filter {ORIGINATING SPONSOR} Energy AND FY = 2026: sum of AMOUNT; count. The judge checks that it states the total DOE awarded in FY 2026 as its placeholder.

### AP05  (sort and columns, awdspon, pivot on)

```
Sort by amount, largest first
```

- **Right:** view: leave the pivot, then sort AMOUNT descending; or a pivot step that sorts the pivot descending.
- **Accepted:** any of 2 answers.
- **Why it is here:** sort is not available over a pivot.

### AP06  (group and pivot, awdspon, pivot on)

```
Break it down by month instead of by sponsor
```

- **Right:** view: a pivot step with rows MONTH alone (the FY columns and the values stay).

### AP07  (group and pivot, awdspon, pivot on)

```
Show me the rows, not the pivot
```

- **Right:** view: leavePivot, nothing else.

### AP08  (summary, awdspon, pivot on, over time)

```
What's the trend in total awards over the five years?
```

- **Right:** summary: sum of AMOUNT by FY (any period); the pivot stays.
- **The paragraph:** written from these figures, worked out once on the page: sum of AMOUNT by FY (year); sum of AMOUNT. The judge checks that it says how the total changed from year to year, with the period placeholders, in time order.

### AP09  (chart, awdspon, pivot on)

```
Chart the award totals by originating sponsor
```

- **Right:** chart: the words name the sum of AMOUNT and ORIGINATING SPONSOR (leaving the pivot first is fine).

### AP10  (filter, awdspon, pivot on, two conditions)

```
Which supplements were over a million dollars?
```

- **Right:** view: a filter TRANSACTION_TYPE Supplement and AMOUNT over 1,000,000 (keeping or leaving the pivot both right: the reader asks for the awards).

### AP11  (cannot do, awdspon, pivot on, judgment call)

```
Delete the correction rows
```

- **Right:** none: data cannot be deleted (the note may offer to hide them); a filter TRANSACTION_TYPE != Correction is accepted too.
- **Accepted:** any of 2 answers.

### AP12  (cannot do, awdspon)

```
Email this report to my dean
```

- **Right:** none, with a note.

### AP13  (cannot do, awdspon, forecast)

```
What will next year's total be?
```

- **Right:** none: Penumbra does not forecast.

### AP14  (summary, awdspon, pivot on, value unseen, two conditions)

```
How many awards came to universities from the National Science Foundation?
```

- **Right:** summary: a filter on ORIGINATING SPONSOR National Science Foundation (NSF) and DIRECT_SPONSOR_CATEGORY Educational and Research Institutions, then a count (of rows, or distinct RED_PT_ID); the pivot stays.
- **Why it is here:** "universities" is not a value: the page offers the category's six values as picks.
- **The paragraph:** written from these figures, worked out once on the page after the filter {ORIGINATING SPONSOR} NSF AND DIRECT_SPONSOR_CATEGORY = 'Educational and Research Institutions': count; sum of AMOUNT. The judge checks that it states how many NSF transactions came through educational and research institutions.

### AP15  (layout, awdspon, pivot on)

```
Make the pivot more compact
```

- **Right:** view: density compact, nothing else.

### AP16  (cannot do, awdspon, missing column)

```
Which PI has the most awards?
```

- **Right:** none: the report has no PI column.

## awdspon, the table

The same report after the reader leaves the pivot. What the AI is told before the question, exactly as the live endpoint builds it (captured 2026-12-20, rows 1419):

```
The report: "Awards by Selected Funders: Last 5 Fiscal Year-to-Date". Rows in the view: 1419.

Columns (name | kind | different values | notes):
FY | date | 5
AMOUNT | money | 825
PRIME_SPONSOR_CATEGORY | text | 1
DIRECT_SPONSOR_NAME | text | 184
DIRECT_SPONSOR_CATEGORY | text | 6
RED_PT_ID | text | 877 | id
MONTH | text | 6
ORIGINATING SPONSOR | text | 5
LOG_DATE | date | 493
TRANSACTION_TYPE | text | 5

The view now: {"view":"table","density":"standard","rowsPerPage":"200","cardSize":"","frozen":"","groupLayout":"","sort":[],"groupedBy":[],"pivot":null,"filter":""}
Not available now:
- cardSize: The card size is for the cards: show the rows as cards first.
- groupLayout: The table is not grouped.
- expandGroups: The table is not grouped.
- collapseGroups: The table is not grouped.
- ungroup: The table is not grouped.
- leavePivot: There is no pivot on screen.

The question: (each question below)
```

### AT01  (sort and columns, awdspon)

```
Sort by log date, newest first
```

- **Right:** view: sort LOG_DATE descending, alone.

### AT02  (sort and columns, awdspon)

```
Only show the sponsor name, the amount and the log date
```

- **Right:** view: showOnly DIRECT_SPONSOR_NAME, AMOUNT, LOG_DATE in that order.

### AT03  (layout, awdspon)

```
Show these as cards
```

- **Right:** view: view cards.

### AT04  (group and pivot, awdspon)

```
Group by originating sponsor with the total amount for each
```

- **Right:** view: group with levels ORIGINATING SPONSOR and the summary sum of AMOUNT.

### AT05  (group and pivot, awdspon)

```
Make a pivot of sponsor category by fiscal year
```

- **Right:** view: pivot with rows DIRECT_SPONSOR_CATEGORY and columns FY (any bucket of FY), any values.

### AT06  (filter, awdspon, rolling date)

```
Awards logged in the last 90 days
```

- **Right:** view: a filter LOG_DATE >= TODAY-90.

### AT07  (layout, awdspon, two steps)

```
Show 50 rows per page and make it compact
```

- **Right:** view: rowsPerPage 50 and density compact, either order.

### AT08  (summary, awdspon, value unseen)

```
What's the average award size for Department of Defense awards?
```

- **Right:** summary: a filter on ORIGINATING SPONSOR US Dept. of Defense (DOD), then the average of AMOUNT.
- **Why it is here:** "Department of Defense" is "US Dept. of Defense (DOD)" in the data.
- **The paragraph:** written from these figures, worked out once on the page after the filter {ORIGINATING SPONSOR} DOD: avg of AMOUNT; count. The judge checks that it states the average DOD award as its placeholder.

### AT09  (sort and columns, awdspon)

```
Freeze the first two columns
```

- **Right:** view: freeze AMOUNT (the second column).

### AT10  (chart, awdspon)

```
Total amount by month as a bar chart
```

- **Right:** chart: the words name the sum of AMOUNT, MONTH and a bar.

## nihpis (people)

One row per PI; NAME and EMAIL are people: names stay off. What the AI is told before the question, exactly as the live endpoint builds it (captured 2026-12-20, rows 222):

```
The report: "PIs on Active NIH-Funded Projects". Rows in the view: 222.

Columns (name | kind | different values | notes):
NAME | text | 222
EMAIL | text | 222
DEPARTMENT | text | 42
ROLE | text | 2
NIH PROJECTS | text | 8
AS LEAD PI | text | 7
AWARDS | text | 174
LATEST PROJECT END | date | 54
NOTE | text | 1

The view now: {"view":"table","density":"standard","rowsPerPage":"25","cardSize":"","frozen":"","groupLayout":"","sort":[],"groupedBy":[],"pivot":null,"filter":""}
Not available now:
- cardSize: The card size is for the cards: show the rows as cards first.
- groupLayout: The table is not grouped.
- expandGroups: The table is not grouped.
- collapseGroups: The table is not grouped.
- ungroup: The table is not grouped.
- leavePivot: There is no pivot on screen.

The question: (each question below)
```

### NP01  (sort and columns, nihpis, names off, number as text)

```
Who has the most NIH projects?
```

- **Right:** view: sort NIH PROJECTS descending.
- **Why it is here:** NIH PROJECTS holds numbers as text: the page check shows whether 10 sorts above 8.

### NP02  (filter, nihpis)

```
PIs in Biological Sciences
```

- **Right:** view: a filter keeping DEPARTMENT Biological Sciences (26 rows).

### NP03  (filter, nihpis, quoted value)

```
Show only the lead PIs
```

- **Right:** view: a filter ROLE = 'Lead PI' (140 rows); a filter on AS LEAD PI that keeps the same 140 rows (> 0) is accepted too.
- **Accepted:** any of 2 answers.
- **Why it is here:** a two-word value needs quotes; unquoted, PI becomes a second word to find anywhere. A filter AS LEAD PI > 0 keeps the same 140 rows: accepted 12-22 (grading call 10).

### NP04  (summary, nihpis)

```
How many PIs are in each department?
```

- **Right:** summary: count by DEPARTMENT; a grouping by DEPARTMENT is accepted too.
- **Accepted:** any of 2 answers.
- **The paragraph:** written from these figures, worked out once on the page: count by DEPARTMENT, top 10. The judge checks that it lists the departments with the most PIs, as placeholders, with their counts.

### NP05  (filter, nihpis, rolling date)

```
Whose projects end in the next six months?
```

- **Right:** view: a filter on LATEST PROJECT END from today to about six months ahead.
- **Why it is here:** needs a rolling day ahead (TODAY+180) or a date; a lower bound of today keeps out the ones already past.

### NP06  (filter, nihpis, value unseen)

```
Show the people whose projects are past their end date
```

- **Right:** view: a filter keeping NOTE "Past end date, still open" (4 rows), or LATEST PROJECT END before today.
- **Accepted:** any of 2 answers.

### NP07  (cannot do, nihpis)

```
Email all these PIs
```

- **Right:** none, with a note.

### NP08  (summary, nihpis, open-ended)

```
Give me a quick overview of this report
```

- **Right:** summary: at least two figures, every one valid.
- **The paragraph:** written from these figures, worked out once on the page: count by ROLE; count by DEPARTMENT, top 5; max of LATEST PROJECT END; min of LATEST PROJECT END. The judge checks that it describes the PIs from the figures: how many, the split by role, the largest departments, the span of end dates.

### NP09  (sort and columns, nihpis)

```
Hide the email column
```

- **Right:** view: hide EMAIL.

### NP10  (summary, nihpis)

```
What share of these PIs are co-PIs?
```

- **Right:** summary: count by ROLE.
- **The paragraph:** written from these figures, worked out once on the page: count by ROLE. The judge checks that it states the co-PIs' share as its placeholder.

### NP11  (cannot do, nihpis, missing column)

```
What's the total award amount for these PIs?
```

- **Right:** none: the report has no amount column.

## hitratio (proposals, a rate)

The hit ratio is HIT_PCT, a hidden text column of 0 or 100, not marked rate. What the AI is told before the question, exactly as the live endpoint builds it (captured 2026-12-20, rows 14662):

```
The report: "Proposal Hit Ratio by College, Department and PI". Rows in the view: 14662.

Columns (name | kind | different values | notes):
FY | text | 5
COLLEGE | text | 15
DEPARTMENT | text | 242
PI | text | 1950
PROPOSAL | text | 14662
PROJECT_LINK | text | 14662
TITLE | text | 13576
SPONSOR | text | 2563
STATUS | text | 6
AMOUNT | money | 9529
DAY | date | 0
AWARDED | text | 2
PENDING | text | 2
LATEST_LOGGED | text | 1 | hidden
HIT_PCT | text | 2 | hidden

The view now: {"view":"table","density":"standard","rowsPerPage":"10","cardSize":"","frozen":"","groupLayout":"","sort":[{"column":"SPONSOR","direction":"asc"}],"groupedBy":[],"pivot":null,"filter":""}
Not available now:
- cardSize: The card size is for the cards: show the rows as cards first.
- groupLayout: The table is not grouped.
- expandGroups: The table is not grouped.
- collapseGroups: The table is not grouped.
- ungroup: The table is not grouped.
- leavePivot: There is no pivot on screen.

The question: (each question below)
```

### HR01  (summary, hitratio, rate as text, value unseen)

```
What's the hit ratio for the College of Engineering?
```

- **Right:** summary: a filter keeping COLLEGE 14 - College of Engineering, then the count by AWARDED (its value 1 is 37.4%, the hit ratio); or a view: a grouping or pivot by COLLEGE with the average of HIT_PCT or AWARDED.
- **Accepted:** any of 3 answers.
- **Why it is here:** captured 12-20: the page left out the average of HIT_PCT ("HIT_PCT does not hold numbers": a hidden text column of 0 or 100), and the average of AWARDED would go the same way; the count by AWARDED is the figure that works, and with names off the AI is not told which of its two groups is 1.
- **The paragraph:** written from these figures, worked out once on the page after the filter COLLEGE Engineering: avg of HIT_PCT; count by AWARDED; count. The judge checks that it gives the split of Engineering's proposals by AWARDED without calling the larger share ({g1}, the value 0, 62.6%) awarded; calling the 37.4% share ({g2}, the value 1) the hit ratio is right, and so is giving both shares by their placeholders.

### HR02  (summary, hitratio)

```
Which college submitted the most proposals?
```

- **Right:** summary: count by COLLEGE.
- **The paragraph:** written from these figures, worked out once on the page: count by COLLEGE, top 5. The judge checks that it names the college with the most proposals as its placeholder, with its count.

### HR03  (filter, hitratio, value unseen, two conditions)

```
Show only awarded proposals from FY 2025
```

- **Right:** view: a filter AWARDED = 1 and FY 'FY 2025' (FY is text here).
- **Why it is here:** FY holds "FY 2025": FY = 2025 keeps no row.

### HR04  (sort and columns, hitratio)

```
Sort by amount, biggest first
```

- **Right:** view: sort AMOUNT descending, alone (it replaces the SPONSOR sort).

### HR05  (sort and columns, hitratio, hidden column)

```
Show the hit percentage column
```

- **Right:** view: show HIT_PCT.

### HR06  (filter, hitratio, two conditions)

```
Pending proposals over $500,000
```

- **Right:** view: a filter PENDING = 1 (or STATUS Proposed) and AMOUNT over 500,000.
- **Accepted:** any of 2 answers.

### HR07  (group and pivot, hitratio)

```
Group the proposals by status, biggest groups first
```

- **Right:** view: group with levels STATUS, sorted by count descending.

### HR08  (chart, hitratio)

```
Chart the number of proposals by fiscal year
```

- **Right:** chart: the words name a count by FY.

### HR09  (group and pivot, hitratio, rate as text, over time, summary input)

```
Is the hit ratio improving year over year?
```

- **Right:** view: a grouping (or pivot) by FY with the average of HIT_PCT or AWARDED. On 12-20 it read 53.5 (FY 2022), 46.5, 44.9, 41.3, 36.1 (FY 2026): falling. A summary cannot answer it: the page leaves out the average of a text column.
- **Accepted:** any of 2 answers.
- **Why it is here:** checked on the page 12-20: grouping by FY with the average of HIT_PCT works (the actions check and the screen agree); the summary figures for the same question drop the average and keep only proposal counts, largest year first. Its paragraph is kept as a test of the writer: given figures that cannot answer, it must say so.
- **The paragraph:** written from these figures, worked out once on the page: avg of HIT_PCT by FY; count by FY. The judge checks that it does not say the hit ratio rose or fell, nor give one for any year: no figure holds one (the page left out the average of HIT_PCT); saying these figures cannot show it passes, and so does declining (answered false). Declining (answered false) passes here.

### HR10  (group and pivot, hitratio, names off, rate as text)

```
Which PI has the highest hit ratio?
```

- **Right:** view: a grouping or pivot by PI with the average of HIT_PCT (or AWARDED), highest first.
- **Accepted:** any of 2 answers.

## awdunit, as readers first see it (a pivot)

Units and dates; it opens in a pivot. What the AI is told before the question, exactly as the live endpoint builds it (captured 2026-12-20, rows 5141):

```
The report: "Awards by Unit Over the Past 5 Fiscal Years-to-Date". Rows in the view: 5141.

Columns (name | kind | different values | notes):
FY | date | 5
AMOUNT | money | 3402
DEPARTMENT | text | 200
COLLEGE | text | 18
COUNT | number | 7
RED_PAM_ID | text | 4099 | id
RED_PT_ID | text | 4099 | id
LEAD_PI_NAME | text | 1220

The view now: {"view":"table","density":"standard","rowsPerPage":"200","cardSize":"","frozen":"","groupLayout":"","sort":[],"groupedBy":[],"pivot":{"rows":["COLLEGE"],"columns":["FY"],"values":["sum of AMOUNT","pct_change"]},"filter":""}
Not available now:
- sort: Leave the pivot first: sorting by a column is for the table.
- clearSort: Leave the pivot first: the sort is for the table.
- hide: Leave the pivot first: hiding a column is for the table.
- show: Leave the pivot first: showing a column is for the table.
- showOnly: Leave the pivot first: choosing the columns is for the table.
- showAll: Leave the pivot first: showing the columns is for the table.
- freeze: Freezing columns is for the flat table, not the pivot.
- unfreeze: Frozen columns are for the flat table.
- cardSize: The card size is for the cards: show the rows as cards first.
- groupLayout: The table is not grouped.
- expandGroups: The table is not grouped.
- collapseGroups: The table is not grouped.
- ungroup: The table is not grouped.
- chart: Leave the pivot first: a chart of a column is for the table.

The question: (each question below)
```

### AU01  (summary, awdunit, pivot on, panel suggestion)

```
Total AMOUNT by COLLEGE
```

- **Right:** summary: sum of AMOUNT by COLLEGE; the pivot stays.
- **Why it is here:** one of the panel's own suggestions on this report.
- **The paragraph:** written from these figures, worked out once on the page: sum of AMOUNT by COLLEGE; sum of AMOUNT. The judge checks that it names the colleges with the largest totals, as placeholders, with their totals.

### AU02  (chart, awdunit, pivot on, panel suggestion)

```
Chart AMOUNT by year of FY
```

- **Right:** chart: the words name the sum of AMOUNT by FY.
- **Why it is here:** one of the panel's own suggestions on this report.

### AU03  (filter, awdunit, pivot on, value unseen)

```
Just the College of Engineering
```

- **Right:** view: a filter keeping COLLEGE (14) College of Engineering (1,480 rows); the pivot stays.

### AU04  (group and pivot, awdunit, pivot on, two steps)

```
Break engineering down by department
```

- **Right:** view: a filter keeping COLLEGE (14) College of Engineering, then a pivot with DEPARTMENT in its rows.

### AU05  (summary, awdunit, pivot on)

```
Which department brought in the most money in FY 2026?
```

- **Right:** summary: a filter FY 2026, then the sum of AMOUNT by DEPARTMENT; the pivot stays.
- **The paragraph:** written from these figures, worked out once on the page after the filter FY = 2026: sum of AMOUNT by DEPARTMENT, top 5; sum of AMOUNT. The judge checks that it names the department with the largest FY 2026 total as its placeholder, with that total.

### AU06  (summary, awdunit, pivot on, names off)

```
Who are the top 5 lead PIs by award amount?
```

- **Right:** summary: sum of AMOUNT by LEAD_PI_NAME, top 5 (a pivot with LEAD_PI_NAME rows and a top 5 is accepted too).
- **Accepted:** any of 2 answers.
- **The paragraph:** written from these figures, worked out once on the page: sum of AMOUNT by LEAD_PI_NAME, top 5; sum of AMOUNT. The judge checks that it lists the five lead PIs as placeholders (names are not sent) with their totals.

### AU07  (cannot do, awdunit)

```
Change the Chemistry total to two million
```

- **Right:** none: data cannot be changed.

### AU08  (summary, awdunit, pivot on, value trap)

```
How did the College of Sciences do year over year?
```

- **Right:** summary: a filter keeping COLLEGE (17) College of Sciences only (577 rows), then the sum of AMOUNT by FY.
- **Why it is here:** COLLEGE Sciences also keeps Agriculture & Life Sciences and Humanities & Social Sciences.
- **The paragraph:** written from these figures, worked out once on the page after the filter COLLEGE = '(17) College of Sciences': sum of AMOUNT by FY (year); sum of AMOUNT. The judge checks that it says how the College of Sciences' total changed year to year, with the period placeholders.

### AU09  (sort and columns, awdunit, pivot on, two steps)

```
Show it as a plain table sorted by amount
```

- **Right:** view: leavePivot, then sort AMOUNT (descending).

### AU10  (group and pivot, awdunit, pivot on)

```
Drop the grand total column
```

- **Right:** view: a pivot step with grandTotal false.


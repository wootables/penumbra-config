# dumpwarn: what a scheduled table copy says about its rows (2026-12-07)

```
py -3 run.py                                  the live site (read only)
py -3 run.py --app C:\path\to\a\build         an app folder
py -3 run.py --mutants [PATTERN]              also break one line at a time; the named checks must go red (~40 s)
py -3 run.py -v                               every check, not only the failures
```

Ends with `TOTAL pass=N fail=N` and `RESULT: GREEN` or `RED`; exit code 0 = green. No database is asked and nothing is sent.

| Checks | What they cover |
|--------|-----------------|
| `SQL: ...` | `db_dump_sql_limits`: every spelling of a limit (FETCH FIRST / NEXT, LIMIT, TOP, ROWNUM, WITH TIES, PERCENT), and what only looks like one: in a string, a comment, a quoted name, a CTE, a subquery |
| `say: ...`, `limit: ...`, `both: ...` | `db_dump_rows_report`: when there is something to say and the exact words: half of the rows, the small tables, an empty one, a limit that was reached and one that was not, the task's own row limit, its filter |
| the others | whole runs of the task loop's DB_DUMP branch: first run, replaced, emptied and filled again (Preserve), a name too long for the swap, row by row (a big result), inside Oracle (CREATE TABLE AS), a filter, a grouped report, rows that fail to go in, a count that fails, a draft's Test Run. Each with the table it leaves, the order of its statements, its log, its audit row and its success notice |

Things to know:

- The branch is taken from `schedule_runner.php` as text: from `} else if ($task['TASK_TYPE'] === 'DB_DUMP') {` up to the loop's
  `} catch (\Throwable $e) {`. The functions it calls are taken by name (`_lib\pnblift`). A new function that the branch calls is a
  red "no run crashes" that names it: add it to the list on top of `test.php`.
- Stand-ins: the report (`execute_scheduled_report`), the audit insert, `mail()`, and the writer's connection. That one is `ZzOracle`:
  SQLite behind the few statements a copy sends. A statement it does not know fails, as it should: teach it the new one.
- It is not Oracle. Types, privileges, DDL that commits, and what a real CREATE TABLE AS makes of a query are not tested here
  (dbdumptypes and dbdumpdrop have some of that). `ZzStatement` reads every SELECT to its end at once, because SQLite drops no table
  while one is open; Oracle does.
- A result of no rows in one answer never replaces a table (the run fails, the table is kept). Only a result read row by row can
  leave an empty one.

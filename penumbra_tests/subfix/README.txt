subfix - subscription bug sweep, 2026-11-29 (commit 2f8789c). Four lanes, each with its own runner; <app> = the app tree.
  lane_r (schedule_runner.php, penumbra_directory.php):  php -n lane_r\run.php <app>            mutants: py -3 lane_r\mutants.py
  lane_s (manage_schedule.php, get_audit_data.php):      php -n lane_s\run.php lane|base|mutants [name]   (reads the folder its header names; about 12 min for all mutants)
  lane_c (index.php, js\main.js, js\penumbra_palette.js): py -3 lane_c\run_tests.py --root <app> [--mutants] [-v]
  lane_m (manage_subscription.php):                      php -n lane_m\run.php <app> [--mutants]
The lane_r / lane_s / lane_c runners were written against scratchpad lane folders: read each header for the paths it expects before a run.

round2\ - the same four lanes after subfix2 (commit 017cb55): each runner holds round one's checks plus round two's. lane_m\test_mail.php <app>\penumbra_subscription_mail.php [--mutants] tests the notice card. Use round2\ for new runs; the top-level lane folders are round one as built.

round3\ and round4\ - the same lanes after subfix3 (4738ec1) and subfix4 (508d4d7). round4\ is the newest: use it.

round5\ - after subfix5 (dfe9e08). Newest: use it. lane_m\test_keys.php <app>\report_auth.php tests the shared recipient-key helper.

round6\ - after subfix6 (2887146). Newest: use it. lane_m\test_queue.php <app dir> tests the notice queue and ?asperson.

round7\ - after subfix7 (the fourth sweep's 20 fixes). Newest: use it. The four lanes' suites as built this round: round six's checks with the lines subfix7 re-spelled re-pinned (lane_r W3 / Q3 / Q4, lane_m 3-lock-never-gates-an-unsubscribe + 7-race-*, lane_s the preview-* answers), plus this round's checks. round6\ and round6b\ go red on the subfix7 build by design.

round8\ - after subfix8 (the fifth sweep's 14 fixes). Newest: use it. The four lanes' suites as built this round: round seven's checks with the lines subfix8 changed on purpose re-pinned (lane_r Q4 / R1a / R1b / R1d / R7: the untried go back in front of the refused, a trailing run of refusals goes back whatever its length, the log's new wording - R1b is now R1b-a-refusal-a-sent-notice-follows-is-not-tried-again; lane_m test_queue 7-D-put-back-yields-to-a-newer-one; lane_s the five cleared / restore checks, which now keep only an off-side notice, the last_run answers, which carry 'broadcast', and the stub connection, which answers the preview's new newest-run read), plus this round's checks (lane_r S*, lane_m 8-*, lane_s 2-* .. 13s-*, lane_c r8-* with scenarios5.js). round7\ goes red on the subfix8 build by design (lane_r 5, lane_m test_queue 1, lane_s 9; its lane_c and the other lane_m runners stay green).

round9\ - after subfix9 (8547ec4, the narrow read of subfix8: six fixes). Newest: use it. round eight's suites plus: lane_r T1a-T1c (a put-back is read against the task as it is: the fake database answers the state read when a task row carries TASK_TYPE), lane_s 9-2 / 9-3 / 9-4 / 9-5 / 9-6 (the preview's last run, Unity ID, test runs, a later subscriber under a hold, the typed spelling; the stub reads the action list from the statement) and 15-markers-never-from-the-form now looks at the stored markers (it compared NEXT_RUN with the fixture date, which is the real next slot on 2026-11-30, so round8\lane_s is red on that day only). lane_m and lane_c are round eight's, unchanged.

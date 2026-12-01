<?php
// AUTO-EXTRACTED from manage_schedule.php - do not edit.
if (!function_exists('ensureHeartbeatRow')) {
function ensureHeartbeatRow($conn, $heartbeatReportId) {
    $sql = "SELECT ID, TO_CHAR(LAST_RUN, 'YYYY-MM-DD HH24:MI:SS') AS LAST_RUN, OPTIONS
            FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS
            WHERE REPORT_ID = :rid AND TASK_TYPE = 'HEARTBEAT'";
    $check = $conn->prepare($sql);
    $check->bindValue(':rid', $heartbeatReportId);
    $check->execute();
    $row = $check->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        if (is_resource($row['OPTIONS'])) $row['OPTIONS'] = stream_get_contents($row['OPTIONS']);
        return $row;
    }
    // Create sentinel row
    $ins = $conn->prepare("INSERT INTO NC_REPORTING.PENUMBRA_SCHEDULED_TASKS
        (REPORT_ID, TASK_TYPE, RECIPIENTS, SUBJECT, CRON_EXPRESSION, OPTIONS, OWNER_ID, IS_ACTIVE, CREATED_AT)
        VALUES (:rid, 'HEARTBEAT', 'SYSTEM', 'Scheduler Heartbeat', '* * * * *', NULL, 'SYSTEM', 0, SYSDATE)");
    $ins->bindValue(':rid', $heartbeatReportId);
    $ins->execute();
    // Re-fetch with formatted date
    $check2 = $conn->prepare($sql);
    $check2->bindValue(':rid', $heartbeatReportId);
    $check2->execute();
    $row2 = $check2->fetch(PDO::FETCH_ASSOC);
    if ($row2 && is_resource($row2['OPTIONS'])) $row2['OPTIONS'] = stream_get_contents($row2['OPTIONS']);
    return $row2;
}
}

if (!function_exists('penumbra_schedule_target_short_id')) {
function penumbra_schedule_target_short_id($conn) {
    // SECURITY: when a task_id is present, ALWAYS authorize against the TASK's OWN report
    // (resolved from the task row) - NOT a separately-supplied report_id. The save(update),
    // toggle_status, run_now and delete actions all operate on task_id, so authorizing on a
    // caller-supplied report_id would let a scheduler-grant holder pair their granted
    // report_id with someone else's task_id and hijack it (IDOR). report_id is only the
    // authority for task-LESS actions (create, list). A non-numeric/absent task_id falls
    // through to report_id, but the task actions bind :id numerically so they match no row.
    $tid = isset($_POST['task_id']) ? $_POST['task_id'] : (isset($_GET['task_id']) ? $_GET['task_id'] : '');
    if ($tid !== '' && $tid !== null && is_numeric($tid)) {
        try {
            // JOIN ON THE SHORT ID, NOT THE NUMBER. PENUMBRA_SCHEDULED_TASKS.REPORT_ID
            // is the report's SHORT_ID *string* (see resolve_report_id below), so the
            // old `ON r.ID = t.REPORT_ID` made Oracle coerce that VARCHAR to a number
            // and raise ORA-01722 the moment it met a non-numeric id - which is nearly
            // every row. The catch below then returned '', the gate failed closed, and
            // NON-ADMIN SCHEDULER-GRANT HOLDERS WERE SILENTLY DENIED EVERY TASK-SCOPED
            // ACTION (save/toggle_status/run_now/delete). Fixed 2026-08-10.
            //
            // The numeric branch is CASE-guarded exactly as analytics_all.php does it,
            // so a legacy row that really does hold a numeric id still resolves and a
            // non-numeric one can never reach TO_NUMBER.
            //
            // Still resolves the TASK'S OWN report (WHERE t.ID = :tid), which is the
            // IDOR protection described above - this fix does not widen that.
            // DETERMINISTIC, AND ORDERED THE SAME WAY resolve_report_id() IS.
            //
            // The OR can match two DIFFERENT reports for one task - a report whose
            // SHORT_ID is literally "261" and the report whose numeric ID is 261 - and
            // a bare fetchColumn() would take whichever row the optimizer returned
            // first. Harmless in a display query (analytics_all.php uses the plain OR),
            // NOT harmless in an authorization gate.
            //
            // The tie-break MUST mirror resolve_report_id() below, which every ACTION
            // path uses: for a numeric REPORT_ID it returns the NUMERIC report id, and
            // only otherwise looks the value up as a SHORT_ID. Preferring the short-id
            // match for a numeric value would authorize against one report while the
            // action operated on another. Hence: numeric value -> numeric match wins;
            // anything else -> short-id match wins.
            //
            // rename_report_short_id.php additionally REFUSES all-numeric short ids, so
            // this collision cannot be created going forward; the ordering is the
            // belt-and-braces for legacy rows. (Verified 2026-08-10: zero numeric task
            // REPORT_IDs, zero numeric SHORT_IDs, zero tasks resolving to >1 report.)
            $s = $conn->prepare(
                "SELECT SHORT_ID FROM (
                     SELECT TRIM(r.SHORT_ID) AS SHORT_ID,
                            CASE WHEN REGEXP_LIKE(TRIM(t.REPORT_ID), '^[0-9]+$')
                                 THEN CASE WHEN r.ID = TO_NUMBER(TRIM(t.REPORT_ID)) THEN 0 ELSE 1 END
                                 ELSE CASE WHEN TRIM(r.SHORT_ID) = TRIM(t.REPORT_ID) THEN 0 ELSE 1 END
                            END AS PREF
                       FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS t
                       JOIN PENUMBRA_REPORTS r
                         ON TRIM(r.SHORT_ID) = TRIM(t.REPORT_ID)
                         OR r.ID = CASE WHEN REGEXP_LIKE(TRIM(t.REPORT_ID), '^[0-9]+$')
                                        THEN TO_NUMBER(TRIM(t.REPORT_ID)) END
                      WHERE t.ID = :tid
                      ORDER BY PREF
                 ) WHERE ROWNUM = 1"
            );
            $s->bindValue(':tid', (int)$tid, PDO::PARAM_INT);
            $s->execute();
            $r = $s->fetchColumn();
            return ($r !== false && $r !== null) ? trim($r) : '';
        } catch (Exception $e) { return ''; }
    }
    $rid = isset($_POST['report_id']) ? $_POST['report_id'] : (isset($_GET['report_id']) ? $_GET['report_id'] : '');
    if ($rid !== '' && $rid !== null) {
        if (!is_numeric($rid)) return trim((string)$rid);              // already a SHORT_ID
        try {
            $s = $conn->prepare("SELECT SHORT_ID FROM PENUMBRA_REPORTS WHERE ID = :id");
            $s->bindValue(':id', (int)$rid, PDO::PARAM_INT);
            $s->execute();
            $r = $s->fetchColumn();
            return ($r !== false && $r !== null) ? trim($r) : '';
        } catch (Exception $e) { return ''; }
    }
    return '';
}
}

if (!function_exists('resolve_report_id')) {
function resolve_report_id($conn, $short_id) {
    if (is_numeric($short_id) && $short_id !== '') {
        return (int)$short_id;
    }
    
    // If it's a string, look it up
    if (!empty($short_id)) {
        try {
            $stmt = $conn->prepare("SELECT ID FROM NC_REPORTING.PENUMBRA_REPORTS WHERE TRIM(SHORT_ID) = :sid");
            $stmt->bindValue(':sid', trim($short_id));
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($res) {
                return (int)$res['ID'];
            }
        } catch (Exception $e) {
            error_log("Failed to resolve report ID: " . $e->getMessage());
        }
    }
    return null;
}
}

if (!function_exists('log_scheduler_event')) {
function log_scheduler_event($conn, $action, $message, $user, $report_id = null) {
    try {
        $sql = "INSERT INTO NC_REPORTING.PENUMBRA_AUDIT (ACTION, REPORT_ID, USER_ID, SOURCE_DATA, BEFORE, AFTER) VALUES (:act, :rid, :usr, :src, NULL, NULL)";
        $stmt = $conn->prepare($sql);
        $source_json = json_encode(['message' => $message]);
        
        $stmt->bindValue(':act', $action);
        $stmt->bindValue(':rid', $report_id);
        $stmt->bindValue(':usr', $user);
        $stmt->bindValue(':src', $source_json);
        $stmt->execute();
    } catch (Exception $e) {
        error_log("Scheduler Audit Fail: " . $e->getMessage());
    }
}
}

if (!function_exists('encrypt_scheduler_password')) {
function encrypt_scheduler_password($plaintext) {
    if (empty($plaintext)) return null;
    $iv = openssl_random_pseudo_bytes(openssl_cipher_iv_length('aes-256-cbc'));
    $encrypted = openssl_encrypt($plaintext, 'aes-256-cbc', SCHEDULER_SECRET_KEY, 0, $iv);
    return base64_encode($encrypted . '::' . $iv);
}
}

if (!function_exists('penumbra_sched_apply_sftp_key')) {
function penumbra_sched_apply_sftp_key($options, $posted_key, $remove, $existing_opts) {
    if (!is_array($options)) $options = array();
    $posted_key = is_string($posted_key) ? trim($posted_key) : '';
    if ($posted_key === '' && isset($options['drop_sftp_key']) && is_string($options['drop_sftp_key'])
            && trim($options['drop_sftp_key']) !== '' && !penumbraSchedulerSecretIsStored($options['drop_sftp_key'])) {
        $posted_key = trim($options['drop_sftp_key']);
    }
    unset($options['drop_sftp_key']);
    if ($posted_key !== '') {
        $options['drop_sftp_key'] = encrypt_scheduler_password($posted_key);
        return array($options, 'new');
    }
    if ($remove) return array($options, 'removed');
    if (is_array($existing_opts) && isset($existing_opts['drop_sftp_key']) && is_string($existing_opts['drop_sftp_key'])
            && trim($existing_opts['drop_sftp_key']) !== '') {
        $options['drop_sftp_key'] = $existing_opts['drop_sftp_key'];
        list($options, $migrated) = penumbraSchedulerEncryptPlainSftpKey($options, SCHEDULER_SECRET_KEY);
        return array($options, $migrated ? 'migrated' : 'kept');
    }
    return array($options, 'none');
}
}

if (!function_exists('get_next_run_date_calc')) {
function get_next_run_date_calc($cron_expr) {
    $parts = preg_split('/\s+/', trim($cron_expr));
    if (count($parts) !== 5) return false;
    $now = time();
    for ($i = 1; $i < 525600; $i++) { 
        $check_ts = $now + ($i * 60);
        $check_ts = $check_ts - ($check_ts % 60); 
        // (2026-11-14, dstonce) Never a time whose clock reading is not AFTER now's. On the night the clocks go back
        // the hour from 1:00 comes twice: a task run at 1:30 (daylight time) found 1:30 (standard time) as its next
        // run - the same reading, already behind the clock NEXT_RUN is compared with - and was due again on every
        // cycle for an hour. It now runs once in that hour. (The twin in schedule_runner.php does the same.)
        if (date('Y-m-d H:i:s', $check_ts) <= date('Y-m-d H:i:s', $now)) continue;
        $min = (int)date('i', $check_ts); $hour = (int)date('G', $check_ts);
        $day = (int)date('j', $check_ts); $mon = (int)date('n', $check_ts);
        $dow = (int)date('w', $check_ts);
        if (check_cron_part_calc($parts[0], $min) && check_cron_part_calc($parts[1], $hour) && 
            check_cron_part_calc($parts[2], $day) && check_cron_part_calc($parts[3], $mon) && 
            // Day-of-week 7 is Sunday in standard cron (and in cron_describe.php /
            // the client validator, which accept 0-7); date('w') only ever yields
            // 0-6, so a "7" expression previously matched nothing and fell through
            // to the +1 hour fallback below - an hourly task by accident.
            (check_cron_part_calc($parts[4], $dow) || ($dow === 0 && check_cron_part_calc($parts[4], 7)))) {
            return date('Y-m-d H:i:s', $check_ts);
        }
    }
    // No minute in the next year matches (2026-10-11, "cronnever"): the schedule
    // never comes round - 31 February, 30 February, a day-of-month that month
    // never has. This used to fall back to "+1 hour", and the runner then re-armed
    // it an hour on after every run: a "never" schedule ran HOURLY. Now false, so
    // a save / enable refuses it (a Test Run still works: its placeholder cron).
    return false;
}
}

if (!function_exists('cron_never_comes_round')) {
function cron_never_comes_round($cron_expr) {
    return count(preg_split('/\s+/', trim((string)$cron_expr))) === 5 && get_next_run_date_calc($cron_expr) === false;
}
}

if (!function_exists('check_cron_part_calc')) {
function check_cron_part_calc($pattern, $value) {
    // (2026-11-14, cronlist) A list of items, each a number, a range (9-17), or either with a step (*/5, 5/15, 8-18/2).
    // The list was read number by number (9-17,20 as 9 and 20) and a stepped range lost its end (8-18/2 ran on past 18).
    // js/main.js checkCronPart and the twin in schedule_runner.php do the same: keep the three alike.
    foreach (explode(',', (string)$pattern) as $item) {
        $item = trim($item);
        if ($item === '') continue;
        $step = 1; $hasStep = false;
        if (strpos($item, '/') !== false) {
            list($item, $s) = explode('/', $item, 2);
            $step = (int)$s; $hasStep = true;
            if ($step < 1) continue;
        }
        if ($item === '*') { $lo = 0; $hi = PHP_INT_MAX; }
        elseif (strpos($item, '-') !== false) { list($a, $b) = explode('-', $item, 2); $lo = (int)$a; $hi = (int)$b; }
        else { $lo = (int)$item; $hi = $hasStep ? PHP_INT_MAX : $lo; }
        if ($value >= $lo && $value <= $hi && (($value - $lo) % $step) === 0) return true;
    }
    return false;
}
}

if (!function_exists('touch_report_updated_at')) {
function touch_report_updated_at($conn, $numeric_report_id) {
    if (!$numeric_report_id) return;
    try {
        $st = $conn->prepare("SELECT TRIM(SHORT_ID) AS SID,
                                     TO_CHAR(UPDATED_AT, 'YYYY-MM-DD HH24:MI:SS.FF6') AS BEFORE_TXT,
                                     TO_CHAR(CURRENT_TIMESTAMP, 'YYYY-MM-DD HH24:MI:SS.FF6') AS NOW_TXT
                                FROM NC_REPORTING.PENUMBRA_REPORTS WHERE ID = :id");
        $st->bindValue(':id', $numeric_report_id);
        $st->execute();
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) return;
        $before = (string)$row['BEFORE_TXT'];
        $after  = (string)$row['NOW_TXT'];
        $stmt = $conn->prepare("UPDATE NC_REPORTING.PENUMBRA_REPORTS
                                   SET UPDATED_AT = TO_TIMESTAMP(:now_ts, 'YYYY-MM-DD HH24:MI:SS.FF6')
                                 WHERE ID = :id
                                   AND NVL(TO_CHAR(UPDATED_AT, 'YYYY-MM-DD HH24:MI:SS.FF6'), '-') = NVL(:before_ts, '-')");
        $stmt->bindValue(':now_ts', $after);
        $stmt->bindValue(':id', $numeric_report_id);
        $stmt->bindValue(':before_ts', $before);
        $stmt->execute();
        if ($stmt->rowCount() === 1) {
            if (!headers_sent()) {
                header('X-Penumbra-Report-Version: ' . rawurlencode((string)$row['SID']) . ' ' . rawurlencode($before) . ' ' . rawurlencode($after));
            }
        } else {
            $stmt = $conn->prepare("UPDATE NC_REPORTING.PENUMBRA_REPORTS SET UPDATED_AT = CURRENT_TIMESTAMP WHERE ID = :id");
            $stmt->bindValue(':id', $numeric_report_id);
            $stmt->execute();
        }
    } catch (Exception $e) {
        error_log("touch_report_updated_at failed: " . $e->getMessage());
    }
}
}

if (!function_exists('penumbra_sched_prune_email_only')) {
function penumbra_sched_prune_email_only($task_type, $options) {
    if ($task_type === 'EMAIL' || !is_array($options)) return $options;
    $email_only = array('attach_csv', 'attach_xlsx', 'attach_pdf', 'no_body', 'include_link',
                        'no_links', 'include_snippet', 'body_preamble', 'recipient_vars',
                        'subscriptions_enabled', 'subscriptions_notify', 'subscriptions_condition', 'changes_only',
                        'link_text', 'link_text_compare', 'link_text_full', 'link_text_chart');
    if ($task_type !== 'DROP_FILE') $email_only[] = 'theme_override';
    foreach ($email_only as $k) unset($options[$k]);
    return $options;
}
}

if (!function_exists('penumbra_sched_decode_options')) {
function penumbra_sched_decode_options($raw) {
    if (is_resource($raw)) { $s = stream_get_contents($raw); @fclose($raw); $raw = $s; }
    $raw = ($raw === null || $raw === false) ? '' : trim((string)$raw);
    if ($raw === '' || strtolower($raw) === 'null') return array();
    $o = json_decode($raw, true);
    return is_array($o) ? $o : null;
}
}

if (!function_exists('penumbra_sched_no_recipient')) {
function penumbra_sched_no_recipient($recipients) {
    return count(penumbraParseSchedulerRecipients((string)$recipients)) === 0;
}
}

if (!function_exists('penumbra_sched_server_owned')) {
function penumbra_sched_server_owned($options, $live, $task_type, $recipients, &$dropped = null, $clearOffEmail = true) {
    $dropped = null;
    // (2026-11-29, subfix2 holdkey) subscriptions_hold_access is the runner's second hold (the access check's): server-owned
    // the same way, carried and cleared with the first. Left out here, any save or restore would have dropped it.
    $keys = array('subscribers', 'suppressed', 'subscriptions_hold', 'subscriptions_hold_access');
    if (is_array($options)) { foreach ($keys as $k) unset($options[$k]); }
    // (2026-11-29, subfix6 queue) ...and a fifth: subscriptions_notice_queue, the notices waiting for the scheduler to send
    // (penumbra_subscription_mail.php). Never from the form, always the locked row's - and NOT cleared with the lists
    // when a task stops being an e-mail: what is queued (a "cleared" among it) must still go out.
    if (is_array($options)) unset($options['subscriptions_notice_queue']);
    if (is_array($live) && isset($live['subscriptions_notice_queue']) && is_array($live['subscriptions_notice_queue']) && $live['subscriptions_notice_queue']) {
        if (!is_array($options)) $options = array();
        $options['subscriptions_notice_queue'] = array_values($live['subscriptions_notice_queue']);
    }
    if (!is_array($live)) return $options;
    if ($task_type !== 'EMAIL' && $clearOffEmail) {
        $gone = array('subscribers' => array(), 'suppressed' => array(),
                      'hold' => ((isset($live['subscriptions_hold']) && is_array($live['subscriptions_hold']))
                              || (isset($live['subscriptions_hold_access']) && is_array($live['subscriptions_hold_access']))),
                      // (2026-11-29, subfix2 clearnote) who to tell, and whether the schedule sends confirmations at all
                      // (the flag as it was stored BEFORE this write: the write drops it with the other e-mail options)
                      'entries' => (isset($live['subscribers']) && is_array($live['subscribers'])) ? array_values($live['subscribers']) : array(),
                      'notify'  => !(array_key_exists('subscriptions_notify', $live) && $live['subscriptions_notify'] === false)
                                   && empty($live['_test_run_transient']));
        if (isset($live['subscribers']) && is_array($live['subscribers'])) {
            foreach ($live['subscribers'] as $s) { $gone['subscribers'][] = (is_array($s) && isset($s['email'])) ? strtolower(trim((string)$s['email'])) : ''; }
        }
        if (isset($live['suppressed']) && is_array($live['suppressed'])) {
            foreach ($live['suppressed'] as $s) { if (is_scalar($s)) $gone['suppressed'][] = strtolower(trim((string)$s)); }
        }
        if ($gone['subscribers'] || $gone['suppressed'] || $gone['hold']) $dropped = $gone;
        return $options;
    }
    foreach ($keys as $k) {
        if (isset($live[$k]) && is_array($live[$k])) {
            if (!is_array($options)) $options = array();
            $options[$k] = $live[$k];
        }
    }
    if ($task_type === 'EMAIL' && is_array($options) && isset($options['suppressed'])) {
        if (!function_exists('penumbra_recipients_email_set')) require_once __DIR__ . '/report_auth.php';
        $typed = penumbra_recipients_email_set((string)$recipients);
        $kept = array();
        foreach ($options['suppressed'] as $s) {
            if (is_scalar($s) && isset($typed[strtolower(trim((string)$s))])) $kept[] = $s;
        }
        if ($kept) $options['suppressed'] = $kept; else unset($options['suppressed']);
    }
    return $options;
}
}

if (!function_exists('penumbra_sched_match_band')) {
function penumbra_sched_match_band($n) {
    $n = (int)$n;
    if ($n <= 0) return 'none';
    if ($n <= 4) return 'few';
    if ($n <= 20) return 'some';
    if ($n <= 100) return 'many';
    return 'lots';
}
}

if (!function_exists('penumbra_sched_cond_names_person')) {
function penumbra_sched_cond_names_person($parsed, $anyPersonal = false) {
    // (2026-11-29, subfix4 subsleak) $anyPersonal: any column that describes the PERSON rather than where they sit - every
    // column except the organisational units (OUC, OUC2D, OUC4D, OUC6D, DEPT), ACTIVE and TAGS. So also JOBCODE,
    // JOBCODE_PREFIX, EMPL_CLASS, EMPL_STATUS, PI_ELIGIBLE, and any column added later until it is listed here.
    // (2026-11-29, subfix5 6) ...on EITHER side of a comparison. The engine resolves a value that is one {COLUMN} against
    // the same record (penumbra_search.php php_test_search_condition, step 2: after one pair of wrapping quotes is
    // taken off, spaces and quotes inside the braces dropped), so {ACTIVE} = {PI_ELIGIBLE} tests PI eligibility with
    // a "unit" column on the left - and this looked at the left only.
    if (!is_array($parsed)) return false;
    $units = array('OUC', 'OUC2D', 'OUC4D', 'OUC6D', 'DEPT', 'ACTIVE', 'TAGS');
    $named = array('USERNAME', 'EMAIL', 'FNAME', 'LNAME', 'EMPL_ID', 'EMPL_ID4');
    foreach ($parsed as $p) {
        if (!is_array($p) || !isset($p['type'])) continue;
        if ($p['type'] === 'group') { if (penumbra_sched_cond_names_person(isset($p['parts']) ? $p['parts'] : array(), $anyPersonal)) return true; continue; }
        if ($p['type'] !== 'condition') continue;
        $cols = array(strtoupper(trim(preg_replace('/^\\{[\'"]?|[\'"]?\\}$/', '', trim((string)(isset($p['column']) ? $p['column'] : ''))))));
        $val = trim((string)(isset($p['value']) && is_scalar($p['value']) ? $p['value'] : ''));
        $vl = strlen($val);
        if ($vl >= 2 && ($val[0] === '"' || $val[0] === "'") && $val[$vl - 1] === $val[0]) $val = substr($val, 1, -1);
        if (preg_match('/^\\{([^}]+)\\}$/', $val)) $cols[] = strtoupper(trim(preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $val)));
        foreach ($cols as $col) {
            if ($anyPersonal ? !in_array($col, $units, true) : in_array($col, $named, true)) return true;
        }
    }
    return false;
}
}

if (!function_exists('penumbra_sched_delivering')) {
function penumbra_sched_delivering($task_type, $is_active, $options, $protected = false) {
    // (2026-11-29, subfix5 7) ...and its report is not password-protected: the runner mails no subscriber of a protected
    // report (the stored password would hand them the decrypted content; manage_subscription.php refuses to subscribe
    // there for the same reason). This did not know, so pausing / switching on / re-creating such a schedule told
    // its subscribers "you will receive it again", which is untrue.
    return !$protected && $task_type === 'EMAIL' && (int)$is_active === 1 && is_array($options)
        && !empty($options['subscriptions_enabled']) && empty($options['_test_run_revert_disable']);
}
}

if (!function_exists('penumbra_sched_report_protected')) {
function penumbra_sched_report_protected($conn, $reportRef) {
    static $memo = array();
    $ref = trim((string)$reportRef);
    if ($ref === '') return false;
    if (array_key_exists($ref, $memo)) return $memo[$ref];
    $head = null;
    try {
        $st = $conn->prepare("SELECT DBMS_LOB.SUBSTR(STATE_DATA, 200, 1) AS STATE_HEAD FROM NC_REPORTING.PENUMBRA_REPORTS WHERE TRIM(SHORT_ID) = :ref");
        $st->bindValue(':ref', $ref);
        $st->execute();
        $r = $st->fetch(PDO::FETCH_ASSOC);
        if (!$r && is_numeric($ref)) {
            $st = $conn->prepare("SELECT DBMS_LOB.SUBSTR(STATE_DATA, 200, 1) AS STATE_HEAD FROM NC_REPORTING.PENUMBRA_REPORTS WHERE ID = :nid");
            $st->bindValue(':nid', (int)$ref, PDO::PARAM_INT);
            $st->execute();
            $r = $st->fetch(PDO::FETCH_ASSOC);
        }
        if ($r) {
            $head = $r['STATE_HEAD'];
            if (is_resource($head)) { $h = stream_get_contents($head); @fclose($head); $head = $h; }
        }
    } catch (Throwable $e) {
        error_log('manage_schedule: the report\'s protection could not be read (' . $ref . '): ' . $e->getMessage());
        return false;
    }
    $head = (string)$head;
    return $memo[$ref] = (strpos($head, 'PENUMBRA_GCM::') !== false || strpos($head, '"encrypted":true') !== false || strpos($head, '"encrypted": true') !== false);
}
}

if (!function_exists('penumbra_sched_no_recipient_message')) {
function penumbra_sched_no_recipient_message($protected = false) {
    return 'Please add at least one recipient. An empty recipient list is only allowed when subscriptions are enabled and the schedule already has at least one subscriber.'
         . ($protected ? ' (This report is password-protected, so its subscribers are not mailed: the schedule needs a recipient of its own.)' : '');
}
}

if (!function_exists('penumbra_sched_sub_flip')) {
function penumbra_sched_sub_flip($lk, $type_after, $active_after, $opts_after, $protectedFn = null) {
    $live = (is_array($lk) && isset($lk['OPTIONS']) && is_array($lk['OPTIONS'])) ? $lk['OPTIONS'] : array();
    if (!empty($live['_test_run_transient']) || (is_array($opts_after) && !empty($opts_after['_test_run_transient']))) return null;
    $subs = (isset($live['subscribers']) && is_array($live['subscribers'])) ? array_values($live['subscribers']) : array();
    if (!$subs || $type_after !== 'EMAIL') return null;
    $was = penumbra_sched_delivering(isset($lk['TASK_TYPE']) ? (string)$lk['TASK_TYPE'] : '', isset($lk['IS_ACTIVE']) ? $lk['IS_ACTIVE'] : 0, $live);
    $is  = penumbra_sched_delivering($type_after, $active_after, $opts_after);
    if ($was === $is) return null;
    // (2026-11-29, subfix7 4) Confirmations off, as written: nobody is told about THIS flip - but a notice of the opposite
    // flip may still be waiting from when they were on (paused with confirmations on, then confirmations unticked and
    // the schedule switched back on in one save). It answered null here, so that "paused - you stay subscribed" went
    // out minutes after the schedule was running again. The flip is answered with 'withdraw' => true:
    // penumbra_sched_queue_notices takes the opposite pending notices off the queue and adds nothing.
    $quiet = (is_array($opts_after) && array_key_exists('subscriptions_notify', $opts_after) && $opts_after['subscriptions_notify'] === false);
    if ($quiet) {
        $q = (isset($live['subscriptions_notice_queue']) && is_array($live['subscriptions_notice_queue'])) ? $live['subscriptions_notice_queue'] : array();
        if (!$q) return null;   // nothing waits: nothing to withdraw (and the report's protection is not read for it)
    }
    if (is_callable($protectedFn) && call_user_func($protectedFn)) return null;
    $flip = array('kind' => $is ? 'unpaused' : 'paused', 'subscribers' => $subs);
    if ($quiet) $flip['withdraw'] = true;
    return $flip;
}
}

if (!function_exists('penumbra_sched_notify_total')) {
function penumbra_sched_notify_total($entries) {
    // (2026-11-29, subfix5 16) how many people there are to tell: distinct addresses, the sender's cap of 200. Pure.
    $seen = array();
    foreach ((is_array($entries) ? $entries : array()) as $e) {
        $em = (is_array($e) && isset($e['email'])) ? strtolower(trim((string)$e['email'])) : '';
        if ($em !== '') $seen[$em] = true;
    }
    return min(count($seen), 200);
}
}

if (!function_exists('penumbra_sched_mail_ready')) {
function penumbra_sched_mail_ready() {
    // (2026-11-29, subfix5 16) is penumbra_subscription_mail.php in this tree? Asked BEFORE the "telling ..." row is written.
    try {
        if (!function_exists('penumbraSubMailSendMany') && file_exists(__DIR__ . '/penumbra_subscription_mail.php')) require_once __DIR__ . '/penumbra_subscription_mail.php';
    } catch (Throwable $e) { error_log('manage_schedule: penumbra_subscription_mail.php could not be loaded: ' . $e->getMessage()); }
    return function_exists('penumbraSubMailSendMany');
}
}

if (!function_exists('penumbra_sched_tell_subscribers')) {
function penumbra_sched_tell_subscribers($conn, $kind, $entries, $task, $numeric_report_id, &$total = null) {
    // (2026-11-29, subfix3 14) $total: how many people there were to tell (distinct addresses, the sender's cap of 200).
    // The notices go out inside the request, after its commit. Up to 200 of them under the request's ordinary time
    // limit: a timeout (or the browser going away) left the write committed, some people untold, no row on the log and
    // a failed request - and a retry sees no flip, so nobody was ever told. Now the send survives the client leaving,
    // gets a time limit of its own (the request's is put back after), and the caller always writes "N of M".
    $total = penumbra_sched_notify_total($entries);
    $prevAbort = null; $prevLimit = null;
    try {
        if ($total === 0) return 0;
        if (!penumbra_sched_mail_ready()) return null;
        $report = array('SHORT_ID' => isset($task['REPORT_ID']) ? trim((string)$task['REPORT_ID']) : '', 'TITLE' => '', 'OWNER_ID' => '');
        try {
            if ($numeric_report_id) {
                $rq = $conn->prepare("SELECT TRIM(SHORT_ID) AS SHORT_ID, TITLE, OWNER_ID FROM NC_REPORTING.PENUMBRA_REPORTS WHERE ID = :id");
                $rq->bindValue(':id', (int)$numeric_report_id, PDO::PARAM_INT);
                $rq->execute();
                $rr = $rq->fetch(PDO::FETCH_ASSOC);
                if ($rr) $report = array('SHORT_ID' => trim((string)$rr['SHORT_ID']), 'TITLE' => (string)$rr['TITLE'], 'OWNER_ID' => (string)$rr['OWNER_ID']);
            }
        } catch (Throwable $rqEx) { }
        $prevAbort = ignore_user_abort(true);
        $prevLimit = (int)ini_get('max_execution_time');
        if ($prevLimit > 0 && $prevLimit < 300) @set_time_limit(300);   // 0 = no limit already
        return (int)penumbraSubMailSendMany($kind, $entries, $task, $report, array('by' => isset($GLOBALS['currentUserKey']) ? (string)$GLOBALS['currentUserKey'] : ''));
    } catch (Throwable $e) {
        error_log('manage_schedule: subscriber notice (' . $kind . ') failed: ' . $e->getMessage());
        return 0;
    } finally {
        if ($prevLimit !== null && $prevLimit > 0 && $prevLimit < 300) @set_time_limit($prevLimit);
        if ($prevAbort !== null) ignore_user_abort((bool)$prevAbort);
    }
}
}

if (!function_exists('penumbra_sched_flip_notify')) {
function penumbra_sched_flip_notify($conn, $flip, $task, $numeric_report_id, &$total = null) {
    $total = 0;
    if (!is_array($flip)) return null;
    // (2026-11-29, subfix5 16) The row goes on the log BEFORE the send, and says what is about to happen: "Telling M
    // subscribers the schedule was paused". It was written after, with the count - so a worker killed while the
    // notices were going out (a recycle, a timeout no handler survives) left the write committed, some people told
    // and NO row; a retry sees no flip. When the send comes back with anything other than "all M", a second short
    // row says so: "N of M reached". ('deleted': the schedule is gone; 'unpaused' also for a re-created one.)
    $total = penumbra_sched_notify_total($flip['subscribers']);
    if (!penumbra_sched_mail_ready()) return null;
    $what = ($flip['kind'] === 'paused') ? 'paused' : (($flip['kind'] === 'deleted') ? 'deleted' : (!empty($flip['recreated']) ? 're-created (it is switched on)' : 'switched back on'));
    $label = ' (task #' . (int)$task['ID'] . (isset($task['SUBJECT']) && trim((string)$task['SUBJECT']) !== '' ? ' "' . $task['SUBJECT'] . '"' : '') . ').';
    $ctx = array('task_id' => (int)$task['ID'], 'task_subject' => isset($task['SUBJECT']) ? (string)$task['SUBJECT'] : '',
                 'kind' => $flip['kind'], 'total' => $total, 'subscribers' => count($flip['subscribers']));
    if (function_exists('logPenumbraAudit')) {
        logPenumbraAudit($numeric_report_id, 'SCHEDULE_SUBS_NOTIFIED', null, json_encode($ctx + array('phase' => 'telling')),
            'Telling ' . $total . ' subscriber' . ($total === 1 ? '' : 's') . ' the schedule was ' . $what . $label);
    }
    $n = (int)penumbra_sched_tell_subscribers($conn, $flip['kind'], $flip['subscribers'], $task, $numeric_report_id, $total);
    if ($n !== $total && function_exists('logPenumbraAudit')) {
        logPenumbraAudit($numeric_report_id, 'SCHEDULE_SUBS_NOTIFIED', null, json_encode($ctx + array('phase' => 'result', 'count' => $n)),
            $n . ' of ' . $total . ' reached: the notice that the schedule was ' . $what . $label);
    }
    return $n;
}
}

if (!function_exists('penumbra_sched_cleared_notify')) {
function penumbra_sched_cleared_notify($conn, $dropped, $task, $from_type, $numeric_report_id, $via, &$total = null, $queued = null) {
    $total = 0;
    if (!is_array($dropped)) return null;
    $told = null;
    // (2026-11-29, subfix6 queue) Nothing is mailed here any more: the 'cleared' notices were queued on the task in the
    // write that cleared the lists ($queued: penumbra_sched_queue_notices' answer), and the scheduler sends them. This
    // writes the one row, after the commit, and says how many will be told.
    $telling = (is_array($queued) && $queued['kind'] === 'cleared');
    if ($telling) { $total = (int)$queued['total']; $told = (int)$queued['queued']; }
    if (function_exists('logPenumbraAudit')) {
        $ns = count($dropped['subscribers']);
        $no = count($dropped['suppressed']);
        $to_type = isset($task['TASK_TYPE']) ? (string)$task['TASK_TYPE'] : '';
        logPenumbraAudit($numeric_report_id, 'SCHEDULE_SUBS_CLEARED', null, json_encode(array(
                'task_id'          => (int)$task['ID'],
                'task_subject'     => isset($task['SUBJECT']) ? (string)$task['SUBJECT'] : '',
                'from_type'        => (string)$from_type,
                'to_type'          => $to_type,
                'subscribers'      => $ns,
                'opt_outs'         => $no,
                'hold_cleared'     => !empty($dropped['hold']),
                'subscriber_list'  => array_slice($dropped['subscribers'], 0, 50),
                'opt_out_list'     => array_slice($dropped['suppressed'], 0, 50),
                'notify_total'     => (int)$total,
                'notify_queued'    => (int)$told,
                'via'              => $via
            )),
            'Scheduled task #' . (int)$task['ID'] . ' "' . (isset($task['SUBJECT']) ? $task['SUBJECT'] : '') . '" ' . ($from_type === 'EMAIL' ? 'was changed from an e-mail to a ' : 'is a ') . $to_type
            . ' task, which has no subscribers: ' . $ns . ' subscriber' . ($ns === 1 ? '' : 's') . ' and ' . $no . ' opt-out' . ($no === 1 ? '' : 's')
            . ' were cleared from it. '
            . ($telling && $total > 0 ? $told . ' subscriber' . ($told === 1 ? '' : 's') . ' will be told by e-mail.'
                              : ($ns > 0 && empty($dropped['notify']) ? 'Nobody will be e-mailed (the schedule\'s confirmations are off).' : 'Nobody will be e-mailed.'))
            . ' If it is made an e-mail again, people subscribe again themselves.');
    }
    return $told;
}
}

if (!function_exists('penumbra_sched_preview_hold')) {
function penumbra_sched_preview_hold($options, $email) {
    $out = array('held' => false, 'kind' => '', 'mailed' => true, 'why' => '', 'note' => '');
    if (!is_array($options)) return $out;
    $key = function ($h) { return (is_array($h) && isset($h['key']) && is_scalar($h['key'])) ? (string)$h['key'] : ''; };
    $cond = $key(isset($options['subscriptions_hold']) ? $options['subscriptions_hold'] : null);
    $acc  = $key(isset($options['subscriptions_hold_access']) ? $options['subscriptions_hold_access'] : null);
    if ($cond === '' && isset($options['subscriptions_hold']) && is_array($options['subscriptions_hold'])) $cond = '?';   // a hold with no key: which people is not known
    if ($acc === '' && isset($options['subscriptions_hold_access']) && is_array($options['subscriptions_hold_access'])) $acc = '?';
    if ($cond === '' && $acc === '') return $out;
    $email = strtolower(trim((string)$email));
    if ($acc !== '') {
        $all = array();
        foreach ((isset($options['subscribers']) && is_array($options['subscribers'])) ? $options['subscribers'] : array() as $e) {
            $em = (is_array($e) && isset($e['email'])) ? strtolower(trim((string)$e['email'])) : '';
            if ($em !== '') $all[$em] = true;
        }
        $hash = function (array $set) { $l = array_keys($set); sort($l, SORT_STRING); return $l ? sha1(implode(',', $l)) : ''; };
        $others = $all; unset($others[$email]);
        if ($email !== '' && ($acc === $hash($all) || $acc === $hash(array($email => true)))) {
            return array('held' => true, 'kind' => 'access', 'mailed' => false,
                         'why' => 'a hold keeps them on the list because the report\'s access list no longer covers them, and the people it keeps are not mailed',
                         'note' => 'The hold ends when the access list covers them again or they are removed from the subscriber list.');
        }
        if (!($cond === 'all' && $others && $acc === $hash($others))) {
            return array('held' => false, 'kind' => 'access_unknown', 'mailed' => null, 'why' => '',
                         'note' => 'A hold is on this schedule: the subscribers the report\'s access list no longer covers stay on the list and are not mailed. Whether this person is one of them is decided when the event runs.');
        }
        // the access hold keeps everyone but them: they are in the condition's half of the joint hold, below
    }
    if ($cond === 'all') {
        // (2026-11-30, subfix9 5) 'all' = every subscriber the condition was put to WHEN THE HOLD BEGAN. Someone who
        // subscribed after that (they had to match the condition to be offered Subscribe) is not kept by it, and the
        // card said "the condition would remove them". Told by the two stamps, when both are whole.
        $since = (is_array($options['subscriptions_hold']) && isset($options['subscriptions_hold']['since']) && is_scalar($options['subscriptions_hold']['since'])) ? trim((string)$options['subscriptions_hold']['since']) : '';
        $joined = '';
        foreach ((isset($options['subscribers']) && is_array($options['subscribers'])) ? $options['subscribers'] : array() as $e) {
            if (is_array($e) && isset($e['email']) && strtolower(trim((string)$e['email'])) === $email && $email !== '') { $joined = (isset($e['ts']) && is_scalar($e['ts'])) ? trim((string)$e['ts']) : ''; break; }
        }
        $stamp = '/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/';
        if (preg_match($stamp, $since) && preg_match($stamp, $joined) && strcmp($joined, $since) > 0) {
            return array('held' => false, 'kind' => 'condition_unknown', 'mailed' => true, 'why' => '',
                         'note' => 'A hold is on this schedule from before they subscribed: it keeps the earlier subscribers on the list although the condition would remove them. It is looked at again when the event runs.');
        }
        return array('held' => true, 'kind' => 'condition', 'mailed' => true, 'why' => '',
                     'note' => 'The hold keeps them on the list although the condition would remove them (it would remove every subscriber at once). They are still mailed.');
    }
    if ($cond !== '') {
        return array('held' => false, 'kind' => 'condition_unknown', 'mailed' => true, 'why' => '',
                     'note' => 'A hold is on this schedule: it keeps on the list the subscribers the condition would otherwise remove, and they are still mailed. Whether this person is one of them is not checked here.');
    }
    return $out;
}
}

if (!function_exists('penumbra_sched_queue_notices')) {
function penumbra_sched_queue_notices($options, $flip, $dropped, &$queued = null, $ends = false) {
    $queued = null;
    $kind = ''; $entries = array();
    // (2026-11-29, subfix8 6) A task that stops being an e-mail (saved or restored as another type) left the waiting
    // on-side notices of its TYPED recipients on the queue: 'cleared' items are built from the dropped subscribers only
    // (and with only opt-outs dropped nothing was withdrawn at all), so someone who had just resumed was told "Resumed"
    // minutes after the e-mail ended. Withdrawn here, whoever they are for: subscribe, resume, restored, back on, and
    // paused. Nobody extra is told; the subscribers still get 'cleared' below, and what is still true (unsubscribed,
    // opted out, removed, an earlier 'cleared') stays.
    if (($ends || is_array($dropped)) && is_array($options) && !empty($options['subscriptions_notice_queue']) && is_array($options['subscriptions_notice_queue'])
            && penumbra_sched_mail_ready() && function_exists('penumbraSubNoticeWithdraw')) {
        $endTo = array();
        foreach ($options['subscriptions_notice_queue'] as $endQ) { if (is_array($endQ) && isset($endQ['to']) && is_scalar($endQ['to'])) $endTo[strtolower(trim((string)$endQ['to']))] = true; }
        if ($endTo) $options = penumbraSubNoticeWithdraw($options, array_keys($endTo), array('subscribe', 'resume', 'restored', 'unpaused', 'paused'));
    }
    // (2026-11-29, subfix7 4) $mode 'withdraw': the confirmations are off, as written (a flip marked 'withdraw' by
    // penumbra_sched_sub_flip; lists cleared under a notify flag that was off). Nobody is told about this change, but
    // what still waits on the queue and is no longer true is taken off in this same write - the opposite flip's notice,
    // and for cleared lists those people's "paused" / "back on" / "subscribed" - through penumbraSubNoticeEnqueue's
    // own matching, which then appends nothing. $queued stays null: nothing was queued, nothing is claimed.
    $mode = 'queue';
    if (is_array($dropped)) {
        // (2026-11-29, subfix7 5) 'cleared' is the only thing a write that cleared the lists queues, in ONE enqueue, after
        // the row's waiting notices were carried into $options (penumbra_sched_server_owned): it is the last word for
        // each address, and the enqueue drops that address's waiting paused / back on / subscribed / resumed with it.
        if (!empty($dropped['entries'])) { $kind = 'cleared'; $entries = $dropped['entries']; if (empty($dropped['notify'])) $mode = 'withdraw'; }
    } else if (is_array($flip)) {
        $kind = (string)$flip['kind']; $entries = $flip['subscribers'];
        if (!empty($flip['withdraw'])) $mode = 'withdraw';
    }
    if ($mode === 'withdraw' && !(is_array($options) && !empty($options['subscriptions_notice_queue']) && is_array($options['subscriptions_notice_queue']))) return $options;   // nothing waits
    if ($kind === '' || !penumbra_sched_mail_ready() || !function_exists('penumbraSubNoticeEnqueue')) return $options;
    $items = array(); $to = array();
    $by = isset($GLOBALS['currentUserKey']) ? (string)$GLOBALS['currentUserKey'] : '';
    foreach ((is_array($entries) ? $entries : array()) as $e) {
        $em = (is_array($e) && isset($e['email'])) ? strtolower(trim((string)$e['email'])) : '';
        if ($em === '' || isset($to[$em])) continue;
        if ($mode !== 'withdraw' && count($to) >= 200) break;   // the cap is on mail; a withdraw sends none
        $to[$em] = true;
        $items[] = array('k' => $kind, 'to' => $em, 'name' => (is_array($e) && isset($e['name'])) ? (string)$e['name'] : '', 'by' => $by);
    }
    if (!$items) return $options;
    // (2026-11-29, subfix8 13s) who had the opposite flip's notice waiting before this enqueue: the only people of whom
    // "the earlier notice had not gone out yet" can be said (penumbra_sched_queued_log)
    $opposite = ($kind === 'paused') ? 'unpaused' : (($kind === 'unpaused') ? 'paused' : '');
    $hadOpposite = array();
    if ($opposite !== '') {
        foreach ((is_array($options) && isset($options['subscriptions_notice_queue']) && is_array($options['subscriptions_notice_queue'])) ? $options['subscriptions_notice_queue'] : array() as $q) {
            if (is_array($q) && isset($q['k'], $q['to']) && $q['k'] === $opposite && is_scalar($q['to']) && isset($to[strtolower(trim((string)$q['to']))])) $hadOpposite[strtolower(trim((string)$q['to']))] = true;
        }
    }
    $options = penumbraSubNoticeEnqueue(is_array($options) ? $options : array(), $items, null, $mode);
    // (subfix8 13s) what the queue's cap of 400 cut in that enqueue, when penumbra_subscription_mail.php counts it
    $cut = function_exists('penumbraSubNoticeLastCut') ? max(0, (int)penumbraSubNoticeLastCut()) : 0;
    if ($mode === 'withdraw') return $options;   // (subfix7 4)
    $n = 0; $waiting = array();
    foreach ((isset($options['subscriptions_notice_queue']) && is_array($options['subscriptions_notice_queue'])) ? $options['subscriptions_notice_queue'] : array() as $q) {
        if (is_array($q) && isset($q['k'], $q['to']) && $q['k'] === $kind && isset($to[$q['to']])) { $n++; $waiting[$q['to']] = true; }
    }
    $withdrawn = 0;
    foreach ($hadOpposite as $em => $one) { if (!isset($waiting[$em])) $withdrawn++; }
    $queued = array('kind' => $kind, 'queued' => $n, 'total' => count($items), 'recreated' => (is_array($flip) && !empty($flip['recreated'])),
                    'withdrawn' => $withdrawn, 'cut' => $cut);
    return $options;
}
}

if (!function_exists('penumbra_sched_queued_log')) {
function penumbra_sched_queued_log($queued, $task, $numeric_report_id) {
    if (!is_array($queued) || $queued['kind'] === 'cleared') return null;
    $n = (int)$queued['queued']; $total = (int)$queued['total'];
    $what = ($queued['kind'] === 'paused') ? 'paused' : (!empty($queued['recreated']) ? 're-created (it is switched on)' : 'switched back on');
    $label = ' (task #' . (int)$task['ID'] . (isset($task['SUBJECT']) && trim((string)$task['SUBJECT']) !== '' ? ' "' . $task['SUBJECT'] . '"' : '') . ').';
    // (2026-11-29, subfix8 13s) A shortfall was always explained as "the earlier notice had not gone out yet, and both were
    // withdrawn". When the queue's cap of 400 cut entries in this write (penumbraSubNoticeLastCut, carried as 'cut') that
    // is not why: the row says how many were left out because the queue is full, and "withdrawn" only of the people
    // who really had the opposite notice waiting.
    $cut = isset($queued['cut']) ? (int)$queued['cut'] : 0;
    $short = '';
    if ($cut > 0) {
        $pairs = min(max(0, $total - $n), isset($queued['withdrawn']) ? (int)$queued['withdrawn'] : 0);
        $short = ($pairs > 0 ? ' - for ' . $pairs . ' the earlier notice had not gone out yet, and both were withdrawn' : '')
               . ' - ' . $cut . ' left out: the queue is full';
    } else if ($n < $total) {
        $short = ' - for the other ' . ($total - $n) . ' the earlier notice had not gone out yet, and both were withdrawn';
    }
    if (function_exists('logPenumbraAudit')) {
        logPenumbraAudit($numeric_report_id, 'SCHEDULE_SUBS_NOTIFIED', null, json_encode(array(
                'task_id' => (int)$task['ID'], 'task_subject' => isset($task['SUBJECT']) ? (string)$task['SUBJECT'] : '',
                'kind' => $queued['kind'], 'total' => $total, 'count' => $n, 'phase' => 'queued') + ($cut > 0 ? array('cut' => $cut) : array())),
            $n . ' subscriber' . ($n === 1 ? '' : 's') . ' will be told the schedule was ' . $what . $short . $label);
    }
    return $n;
}
}

if (!function_exists('penumbra_sched_flush_queue')) {
function penumbra_sched_flush_queue($conn, $items, $task, $numeric_report_id) {
    $sent = 0;
    $fqAbort = null; $fqLimit = null;
    try {
        if (!is_array($items) || !$items || !penumbra_sched_mail_ready() || !function_exists('penumbraSubMailSend')) return 0;
        $report = array('SHORT_ID' => isset($task['REPORT_ID']) ? trim((string)$task['REPORT_ID']) : '', 'TITLE' => '', 'OWNER_ID' => '');
        try {
            if ($numeric_report_id) {
                $rq = $conn->prepare("SELECT TRIM(SHORT_ID) AS SHORT_ID, TITLE, OWNER_ID FROM NC_REPORTING.PENUMBRA_REPORTS WHERE ID = :id");
                $rq->bindValue(':id', (int)$numeric_report_id, PDO::PARAM_INT);
                $rq->execute();
                $rr = $rq->fetch(PDO::FETCH_ASSOC);
                if ($rr) $report = array('SHORT_ID' => trim((string)$rr['SHORT_ID']), 'TITLE' => (string)$rr['TITLE'], 'OWNER_ID' => (string)$rr['OWNER_ID']);
            }
        } catch (Throwable $rqEx) { }
        $fqAbort = ignore_user_abort(true);
        $fqLimit = (int)ini_get('max_execution_time');
        if ($fqLimit > 0 && $fqLimit < 300) @set_time_limit(300);
        $failsInARow = 0;
        foreach (array_values($items) as $it) {
            if ($failsInARow >= 5) break;
            $ok = penumbraSubMailSend((string)$it['k'], (string)$it['to'], isset($it['name']) ? (string)$it['name'] : '', $task, $report,
                                      array('by' => isset($it['by']) ? (string)$it['by'] : ''));
            if ($ok) { $sent++; $failsInARow = 0; } else { $failsInARow++; }
        }
        return $sent;
    } catch (Throwable $e) {
        error_log('manage_schedule: the deleted task\'s waiting notices could not all be sent: ' . $e->getMessage());
        return $sent;
    } finally {
        if ($fqLimit !== null && $fqLimit > 0 && $fqLimit < 300) @set_time_limit($fqLimit);
        if ($fqAbort !== null) ignore_user_abort((bool)$fqAbort);
    }
}
}

if (!function_exists('penumbra_sched_locked_write')) {
function penumbra_sched_locked_write($conn, $id, $planFn) {
    $out = array('found' => false, 'rows' => 0, 'plan' => null);
    try {
        $conn->beginTransaction();
        // (2026-11-29, subfix3 15) ...with the schedule and the typed recipients: the status toggle decides its next run and
        // the empty-recipient rule from the locked row too, not from a read made before the lock.
        // (2026-11-29, subfix5 17) ...and the rest of the row, as the audit snapshots hold it: the delete takes its
        // SCHEDULE_DELETE snapshot (what a re-create restores) and the people it tells from THIS read.
        $lock = $conn->prepare("SELECT ID, REPORT_ID, TASK_TYPE, RECIPIENTS, SUBJECT, CRON_EXPRESSION, OPTIONS, OWNER_ID, IS_ACTIVE,"
            . " TO_CHAR(NEXT_RUN, 'YYYY-MM-DD HH24:MI:SS') as NEXT_RUN, TO_CHAR(LAST_RUN, 'YYYY-MM-DD HH24:MI:SS') as LAST_RUN,"
            . " TO_CHAR(CREATED_AT, 'YYYY-MM-DD HH24:MI:SS') as CREATED_AT"
            . " FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE ID = :id FOR UPDATE WAIT 10");
        $lock->bindValue(':id', $id);
        // (2026-11-29, subfix4 lockwait) WAIT 10: a plain FOR UPDATE waits for ever behind another session's lock (a
        // subscribe that hangs, another manager's save), and the request sat there until the web server gave up. After
        // ten seconds Oracle answers ORA-30006 (ORA-00054 with NOWAIT): that is not an error of this request. Nothing
        // has been read or written; the transaction is closed and the caller is told 'busy' - it answers a plain
        // sentence and writes no audit row. (Thrown on, as before this round, it reached the endpoint's last catch:
        // HTTP 500 and the raw ORA text.)
        try {
            $lock->execute();
        } catch (Throwable $lockEx) {
            if (strpos($lockEx->getMessage(), 'ORA-30006') === false && strpos($lockEx->getMessage(), 'ORA-00054') === false) throw $lockEx;
            try { $conn->rollBack(); } catch (Throwable $ignored) { }
            $out['busy'] = true;
            return $out;
        }
        $row = $lock->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $out['found'] = true;
            $raw = $row['OPTIONS'];
            if (is_resource($raw)) { $s = stream_get_contents($raw); @fclose($raw); $raw = $s; }
            $row['OPTIONS_RAW'] = ($raw === null || $raw === false) ? '' : (string)$raw;
            if (isset($row['RECIPIENTS']) && is_resource($row['RECIPIENTS'])) { $s = stream_get_contents($row['RECIPIENTS']); @fclose($row['RECIPIENTS']); $row['RECIPIENTS'] = $s; }
            $row['OPTIONS'] = penumbra_sched_decode_options($row['OPTIONS_RAW']);
            $plan = call_user_func($planFn, $row);
            if (is_array($plan) && !empty($plan['delete'])) {   // (2026-11-29, subfix5 17) the row deleted in the transaction that read it
                $del = $conn->prepare("DELETE FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE ID = :id");
                $del->bindValue(':id', $id);
                $del->execute();
                $out['rows'] = (int)$del->rowCount();
                $out['plan'] = $plan;
            } else if (is_array($plan) && isset($plan['set']) && $plan['set'] !== '') {
                $upd = $conn->prepare("UPDATE NC_REPORTING.PENUMBRA_SCHEDULED_TASKS SET " . $plan['set'] . " WHERE ID = :id");
                $upd->bindValue(':id', $id);
                foreach ((isset($plan['binds']) && is_array($plan['binds'])) ? $plan['binds'] : array() as $bk => $bv) $upd->bindValue($bk, $bv);
                if (array_key_exists('options', $plan)) $upd->bindValue(':opts', json_encode($plan['options']));
                $upd->execute();
                $out['rows'] = (int)$upd->rowCount();
                $out['plan'] = $plan;
            }
        }
        $lock->closeCursor();
        $row = null;
        try {
            $conn->commit();
        } catch (Exception $ce) {
            if (strpos($ce->getMessage(), '22297') === false) throw $ce;
            error_log('manage_schedule: tolerated ORA-22297 at commit (task ' . (int)$id . ')');
        }
    } catch (Throwable $e) {
        try { $conn->rollBack(); } catch (Throwable $ignored) { }
        throw $e;
    }
    return $out;
}
}

if (!function_exists('get_db_dump_default_schema')) {
function get_db_dump_default_schema() {
    global $dbrw_user;
    return !empty($dbrw_user) ? strtoupper(trim($dbrw_user)) : null;
}
}

if (!function_exists('validate_db_dump_identifier')) {
function validate_db_dump_identifier($name) {
    if (!is_string($name) || $name === '') return false;
    return (bool)preg_match('/^[A-Z][A-Z0-9_]{0,29}$/', $name);
}
}

if (!function_exists('find_db_dump_collision')) {
function find_db_dump_collision($conn, $schema, $table, $exclude_task_id = null, $ignore_transient_report_id = null) {
    $sql = "SELECT ID, REPORT_ID, OWNER_ID, OPTIONS,
                   TO_CHAR(LAST_RUN, 'YYYY-MM-DD HH24:MI:SS') AS LAST_RUN,
                   TO_CHAR(CREATED_AT, 'YYYY-MM-DD HH24:MI:SS') AS CREATED_AT
            FROM   NC_REPORTING.PENUMBRA_SCHEDULED_TASKS
            WHERE  TASK_TYPE = 'DB_DUMP'
              AND  IS_ACTIVE = 1";
    if ($exclude_task_id) {
        $sql .= " AND ID != :exclude_id";
    }
    $stmt = $conn->prepare($sql);
    if ($exclude_task_id) $stmt->bindValue(':exclude_id', $exclude_task_id);
    $stmt->execute();
    $needle_table = strtoupper($table);
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $raw  = is_resource($row['OPTIONS']) ? stream_get_contents($row['OPTIONS']) : $row['OPTIONS'];
        $opts = json_decode($raw, true);
        if (!is_array($opts)) continue;
        // A transient one-time Test Run of the SAME report is not a real
        // conflict: it's the same query/config (usually the very draft the
        // user just tested), runs once within ~5 minutes, and deletes itself.
        // Without this, the natural "Test Run the draft, then Add the task"
        // flow gets refused citing a task # that appears in no list. Cross-
        // REPORT transients still block (different query on the same table).
        if ($ignore_transient_report_id !== null
            && !empty($opts['_test_run_transient'])
            && trim((string)$row['REPORT_ID']) === trim((string)$ignore_transient_report_id)) {
            continue;
        }
        $t = isset($opts['destination_table']) ? strtoupper(trim($opts['destination_table'])) : '';
        // Not a bare === : "FOO" and "FOO_X" conflict too, because a dump DROPs
        // "<dest>_X" before every run and would eat the other task's destination.
        // Shared with the runner's execution-time re-check - see db_connection.php.
        if ($t !== '' && penumbra_dbdump_destinations_conflict($t, $needle_table)) {
            return $row;
        }
    }
    return null;
}
}

if (!function_exists('build_db_dump_destination_map')) {
function build_db_dump_destination_map($conn) {
    $map = [];
    try {
        $stmt = $conn->query("
            SELECT ID, REPORT_ID, OWNER_ID, OPTIONS,
                   TO_CHAR(LAST_RUN, 'YYYY-MM-DD HH24:MI:SS')   AS LAST_RUN,
                   TO_CHAR(CREATED_AT, 'YYYY-MM-DD HH24:MI:SS') AS CREATED_AT
            FROM   NC_REPORTING.PENUMBRA_SCHEDULED_TASKS
            WHERE  TASK_TYPE = 'DB_DUMP' AND IS_ACTIVE = 1");
        if (!$stmt) return $map;
        while ($r = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $raw  = is_resource($r['OPTIONS']) ? stream_get_contents($r['OPTIONS']) : $r['OPTIONS'];
            $opts = json_decode($raw, true);
            if (!is_array($opts)) continue;
            // Transient one-time Test Run rows are invisible in every task
            // list, so annotating OTHER tasks' collision_info with them would
            // cite a task # the user can't see. They live for <= ~5 minutes;
            // leave them out of the advisory map (save-time enforcement still
            // sees cross-report transients).
            if (!empty($opts['_test_run_transient'])) continue;
            $t = isset($opts['destination_table']) ? strtoupper(trim($opts['destination_table'])) : '';
            if ($t === '') continue;
            if (!isset($map[$t])) $map[$t] = [];
            $map[$t][] = [
                'task_id'    => (int)$r['ID'],
                'report_id'  => $r['REPORT_ID'],
                'owner_id'   => $r['OWNER_ID'],
                'last_run'   => $r['LAST_RUN'],
                'created_at' => $r['CREATED_AT'],
            ];
        }
    } catch (Exception $e) {
        error_log("build_db_dump_destination_map failed: " . $e->getMessage());
    }
    return $map;
}
}

if (!function_exists('penumbra_sched_me_value_is_template')) {
function penumbra_sched_me_value_is_template($v) {
    if (!is_string($v)) return false;
    $n = 0;
    $rest = preg_replace('/\{(?:FNAME|LNAME|USERNAME|EMAIL|OUCS2D|OUCS4D|OUCS6D|OUCS|OUC2D|OUC4D|OUC6D|DEPT|OUC|EMPL_ID4|EMPL_ID|JOBCODE_PREFIX|JOBCODE|EMPL_CLASS|EMPL_STATUS|PI_ELIGIBLE)\}/i', '', $v, -1, $n);
    return $n > 0 && trim((string)$rest) === '';
}
}

if (!function_exists('penumbra_sched_me_map_closed')) {
function penumbra_sched_me_map_closed($me_map, $selfKey) {
    $closed = array();
    if (!is_array($me_map)) return $closed;
    $self = trim((string)$selfKey);
    foreach ($me_map as $k => $v) {
        if ($v === null) continue;
        if (is_string($v) && (trim($v) === '' || penumbra_sched_me_value_is_template($v) || ($self !== '' && strcasecmp(trim($v), $self) === 0))) continue;
        $closed[] = ((string)$k === '') ? 'me()' : 'me(' . $k . ')';
    }
    return $closed;
}
}

if (!function_exists('penumbra_sched_user_is_admin')) {
function penumbra_sched_user_is_admin($unityId) {
    global $allowedUsers;
    $u = trim((string)$unityId);
    if ($u === '' || !is_array($allowedUsers)) return false;
    foreach ($allowedUsers as $a) { if (strcasecmp((string)$a, $u) === 0) return true; }
    return false;
}
}

if (!function_exists('penumbra_sched_override_by_admin')) {
function penumbra_sched_override_by_admin($opts, $table = null) {
    if (!is_array($opts) || !isset($opts['override_applied']) || !is_array($opts['override_applied'])) return false;
    if (!isset($opts['override_applied']['by']) || !penumbra_sched_user_is_admin($opts['override_applied']['by'])) return false;
    if ($table === null) return true;
    return isset($opts['destination_table']) && is_scalar($opts['destination_table'])
        && strcasecmp(trim((string)$opts['destination_table']), trim((string)$table)) === 0;
}
}

if (!function_exists('penumbra_sched_stored_options')) {
function penumbra_sched_stored_options($conn, $id) {
    try {
        $st = $conn->prepare("SELECT OPTIONS FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE ID = :id");
        $st->bindValue(':id', $id);
        $st->execute();
        $rw = $st->fetch(PDO::FETCH_ASSOC);
        if (!$rw) return array();
        $o = penumbra_sched_decode_options($rw['OPTIONS']);
        return is_array($o) ? $o : array();
    } catch (Throwable $e) { return array(); }
}
}

if (!function_exists('penumbra_sched_conflict_public')) {
function penumbra_sched_conflict_public($conflict, $isAdmin) {
    $c = array('task_id' => (int)$conflict['ID']);
    if ($isAdmin) {
        $c['report_id'] = $conflict['REPORT_ID'];
        $c['owner_id']  = $conflict['OWNER_ID'];
    }
    $c['last_run']   = $conflict['LAST_RUN'];
    $c['created_at'] = $conflict['CREATED_AT'];
    return $c;
}
}

if (!function_exists('penumbra_sched_dbdump_marker_foreign')) {
function penumbra_sched_dbdump_marker_foreign($comment, $task_id, $callerKey) {
    $c = trim((string)$comment);
    if ($c === '' || strpos($c, 'PENUMBRA_DBDUMP') !== 0) return false;
    if ($task_id !== null && is_numeric($task_id) && preg_match('/\btask_id=(\d+)\b/', $c, $m) && (int)$m[1] === (int)$task_id) return false;
    $me = trim((string)$callerKey);
    if ($me !== '' && preg_match('/\bowner=(\S+)/', $c, $m2) && strcasecmp($m2[1], $me) === 0) return false;
    return true;
}
}

if (!function_exists('penumbra_sched_dbdump_takeover_refusal')) {
function penumbra_sched_dbdump_takeover_refusal($schema, $table, $task_id, $callerKey) {
    $table = strtoupper(trim((string)$table));
    if ($table === '') return '';
    $own = get_db_dump_default_schema();   // the runner always writes to the writer's own schema
    $schema = $own ? $own : strtoupper(trim((string)$schema));
    try {
        $wc = connectOracleWriter();
        if (!$wc) return 'The destination table could not be checked just now (no writer connection), so the task was not started. Try again in a moment, or ask an administrator.';
        $st = $wc->prepare("SELECT COMMENTS FROM ALL_TAB_COMMENTS WHERE OWNER = :sch AND TABLE_NAME = :tbl");
        $st->bindValue(':sch', $schema);
        $st->bindValue(':tbl', $table);
        $st->execute();
        $rw = $st->fetch(PDO::FETCH_ASSOC);
        $comment = $rw ? (string)$rw['COMMENTS'] : '';
    } catch (Throwable $e) {
        error_log("DB_DUMP destination owner check failed: " . $e->getMessage());
        return 'The destination table could not be checked just now, so the task was not started. Try again in a moment, or ask an administrator.';
    }
    if (penumbra_sched_dbdump_marker_foreign($comment, $task_id, $callerKey)) {
        return 'Destination ' . $schema . '.' . $table . ' was created by another person\'s database dump task. Only that person or an administrator can point a task at it: pick a different table name, or ask an administrator.';
    }
    return '';
}
}

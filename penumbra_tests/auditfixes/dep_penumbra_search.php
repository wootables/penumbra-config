<?php
// AUTO-EXTRACTED from penumbra_search.php - do not edit.
if (!function_exists('_sr_resolve_keyword_date')) {
function _sr_resolve_keyword_date($raw) {
    $trimVal = trim((string)$raw);
    if ($trimVal === '') return null;
    if (preg_match('/^(?:SYSDATE|NOW|TODAY)(?:\(\))?\s*([+-]\s*\d+)?$/i', $trimVal, $dateMatch)) {
        $dateOffset = isset($dateMatch[1]) ? (int)str_replace(' ', '', $dateMatch[1]) : 0;
        return _sr_oracle_date(strtotime("{$dateOffset} days"));
    }
    return null;
}
}

if (!function_exists('_sr_oracle_date')) {
function _sr_oracle_date($ts, $typed = null) {
    if (function_exists('penumbraOracleDateLiteral')) return penumbraOracleDateLiteral($ts, $typed);
    $y = (int)date('Y', $ts);
    if ($y >= 1950 && $y <= 2049) return strtoupper(date('d-M-y', $ts));
    if ($typed !== null && preg_match('/[^0-9]\d{2}\s*$/', (string)$typed) && !preg_match('/\d{3}/', (string)$typed)) {
        return strtoupper(date('d-M-y', $ts));
    }
    return strtoupper(date('d-M-Y', $ts));
}
}

if (!function_exists('_sr_resolve_relative_date')) {
function _sr_resolve_relative_date($raw, $type = null) {
    $trimVal = trim((string)$raw);
    if ($trimVal === '') return null;

    // 1. Strict keywords (TODAY, SYSDATE-7, NOW+1)
    $kw = _sr_resolve_keyword_date($trimVal);
    if ($kw !== null) return $kw;

    // 1a. (2026-11-19, promptfix #10) Already YYYY-MM-DD: left as it is, as resolveParamDateExpression
    // (shared_logic.php step 3) does - it was rewritten to DD-MON-YY, which broke
    // TO_DATE('[PROMPT...]','YYYY-MM-DD') in the email while the browser ran it.
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $trimVal, $iso)) {
        // (2026-12-07, linkfix #9) ...and a date question's answer as it goes out there, DD-MON-YYYY (ORA-01861 in the email too)
        if (strtolower(trim((string)$type)) === 'date' && (int)$iso[1] > 99 && checkdate((int)$iso[2], (int)$iso[3], (int)$iso[1])) {
            return strtoupper(date('d-M-Y', mktime(0, 0, 0, (int)$iso[2], (int)$iso[3], (int)$iso[1])));
        }
        return null;
    }

    // 1b. Fiscal year (NC State: FY runs Jul 1 -> Jun 30, labeled by the calendar
    // year it ENDS). Optional "first|last day of" + a FY reference; with the
    // prefix returns the start/end date, without it the FY number. strtotime has
    // no fiscal concept, so this must run before the natural-language fallback.
    if (preg_match('/^(?:(first|last)\s+day\s+of\s+)?(?:(this|last|next)\s+|(\d+)\s+)?fiscal\s+years?(?:\s+(ago|from\s+now|ahead))?$/i', $trimVal, $fy)) {
        $FY_START_MONTH = 7; // July
        $curY  = (int)date('Y');
        $curMo = (int)date('n');
        $curFYStartYear = ($curMo >= $FY_START_MONTH) ? $curY : $curY - 1;
        $fyRel = 0;
        if (!empty($fy[2])) {
            $fyRel = (strtolower($fy[2]) === 'last') ? -1 : ((strtolower($fy[2]) === 'next') ? 1 : 0);
        } elseif (!empty($fy[3])) {
            $fyN  = (int)$fy[3];
            $fyDir = isset($fy[4]) ? strtolower(trim($fy[4])) : 'ago';
            $fyRel = ($fyDir !== '' && $fyDir !== 'ago') ? $fyN : -$fyN;
        }
        $fyStartYear = $curFYStartYear + $fyRel;
        $fyMode = isset($fy[1]) ? strtolower($fy[1]) : '';
        if ($fyMode === 'first') {
            return _sr_oracle_date(mktime(0, 0, 0, $FY_START_MONTH, 1, $fyStartYear));
        } elseif ($fyMode === 'last') {
            return _sr_oracle_date(mktime(0, 0, 0, $FY_START_MONTH, 0, $fyStartYear + 1));
        }
        return (string)($fyStartYear + 1);
    }

    // 1c. (2026-12-08, linkfix3 #1) A date question's fixed date as resolveParamDateExpression reads it (step 3c, shared_logic.php)
    $dateType = strtolower(trim((string)$type));
    if (($dateType === 'date' || $dateType === 'date-range') && function_exists('penumbraDateOnly') && !preg_match('/^\d{1,2}-[a-zA-Z]{3}-(\d{2}|\d{4})$/', $trimVal)) {
        $ymd = penumbraDateRangeParseEnd($dateType === 'date' ? penumbraDateOnly($trimVal) : $trimVal, $shape);
        if ($ymd !== null) return penumbraDateRangeFormatEnd($ymd);   // any other text (June 30, 31-12-2025): a saved task's, read as it always was
    }

    // 2. Natural language. Only apply if it is NOT already a hardcoded DD-MON-YY
    // date and NOT a plain number.
    // CRITICAL: do NOT blanket-strtotime every remaining value - a bare word like
    // "MAY"/"FRIDAY" or a surname "May"/"Day" is a legitimate TEXT value that
    // strtotime would silently turn into a date. Only coerce a recognised
    // relative phrase or a value that carries a digit.
    if (!preg_match('/^\d{1,2}-[a-zA-Z]{3}-(\d{2}|\d{4})$/', $trimVal) && !is_numeric($trimVal)) {
        $isRelativeDatePhrase =
               preg_match('/^(?:yesterday|tomorrow)$/i', $trimVal)
            || preg_match('/^(?:first|last)\s+day\s+of\s+(?:last|this|next)\s+(?:month|year|quarter)$/i', $trimVal)
            || preg_match('/^(?:last|next)\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/i', $trimVal);
        // (2026-11-19, promptfix #16, review #1) A known type other than date / date-range skips only the
        // "carries a digit" guess (and keeps "N days|weeks|months|years ago|ahead|from now"), the rule the
        // browser's query.php and ?json=1 apply: "March 2020" for a type=text prompt stayed text there and
        // became 01-MAR-20 in the email.
        $digitGuess = true;
        if ($type !== null && trim((string)$type) !== '') {
            $tl = strtolower(trim((string)$type));
            if ($tl !== 'date' && $tl !== 'date-range') {
                $digitGuess = false;
                if (!$isRelativeDatePhrase) {
                    $isRelativeDatePhrase = preg_match('/^\d+\s+(?:day|week|month|year)s?\s+(?:ago|ahead|from\s+(?:now|today))(?:\s+from\s+(?:now|today))?$/i', $trimVal);
                }
            }
        }
        if ($isRelativeDatePhrase || ($digitGuess && preg_match('/\d/', $trimVal))) {
            // Year/quarter boundaries computed explicitly - strtotime's
            // 'first day of last year' is month arithmetic and 'quarter' is not
            // a relunit at all (the client resolves these via moment startOf/endOf).
            if (preg_match('/^(first|last)\s+day\s+of\s+(last|this|next)\s+(year|quarter)$/i', $trimVal, $fl)) {
                $flEdge = strtolower($fl[1]);
                $flShift = (strtolower($fl[2]) === 'last') ? -1 : ((strtolower($fl[2]) === 'next') ? 1 : 0);
                $flY = (int)date('Y');
                if (strtolower($fl[3]) === 'year') {
                    $flY += $flShift;
                    $flTs = ($flEdge === 'first') ? mktime(0, 0, 0, 1, 1, $flY) : mktime(0, 0, 0, 12, 31, $flY);
                } else {
                    $flQ = (int)(floor(((int)date('n') - 1) / 3) * 3 + 1) + $flShift * 3;
                    if ($flQ < 1) { $flQ += 12; $flY -= 1; }
                    if ($flQ > 12) { $flQ -= 12; $flY += 1; }
                    $flTs = ($flEdge === 'first') ? mktime(0, 0, 0, $flQ, 1, $flY) : mktime(0, 0, 0, $flQ + 3, 0, $flY);
                }
                return _sr_oracle_date($flTs);
            }
            // (2026-11-19, promptfix2 A3/C7) "N days|weeks|months|years ago|ahead|from now|from today" counted here as
            // moment counts it in the browser: a month or year step keeps the day number, CLAMPED to the target
            // month's last day (31-MAR less 1 month = 28/29-FEB, where strtotime ran on to 03-MAR; 29-FEB less 1
            // year = 28-FEB, not 01-MAR), and "ahead", which strtotime cannot read, resolves as it does there.
            if (preg_match('/^(\d+)\s+(day|week|month|year)s?\s+(ago(?:\s+from\s+(?:today|now))?|ahead|from\s+(?:now|today))$/i', $trimVal, $nu)) {
                $nuN = (int)$nu[1] * ((strtolower(substr($nu[3], 0, 3)) === 'ago') ? -1 : 1);
                $nuUnit = strtolower($nu[2]);
                $nuY = (int)date('Y'); $nuM = (int)date('n'); $nuD = (int)date('j');
                if ($nuUnit === 'day' || $nuUnit === 'week') {
                    $nuTs = mktime(0, 0, 0, $nuM, $nuD + $nuN * ($nuUnit === 'week' ? 7 : 1), $nuY);
                } else {
                    $nuK = $nuY * 12 + ($nuM - 1) + $nuN * ($nuUnit === 'year' ? 12 : 1);
                    $nuY = intdiv($nuK, 12); $nuM = $nuK % 12 + 1;
                    $nuTs = mktime(0, 0, 0, $nuM, min($nuD, (int)date('t', mktime(0, 0, 0, $nuM, 1, $nuY))), $nuY);
                }
                return _sr_oracle_date($nuTs);
            }
            // Normalize: strip a trailing "from today"/"from now"
            // (e.g. "3 years ago from today" -> "3 years ago")
            $strtotimeVal = preg_replace('/\s+from\s+(?:today|now)\s*$/i', '', $trimVal);
            $ts = strtotime($strtotimeVal);
            if ($ts !== false) {
                // (2026-11-19, promptfix #10) Only a reading that NAMES A DAY (a year, month, day or
                // relative offset) - the 2026-11-13 idnotdate guard of resolveParamDateExpression.
                // strtotime also reads a bare time or zone: "A123456", "Z1234", "T12", "12:30" came
                // back as today's date, so an ID answer filtered on a date in the email.
                $dp = date_parse($strtotimeVal);
                if ($dp['year'] !== false || $dp['month'] !== false || $dp['day'] !== false || !empty($dp['relative'])) {
                    return _sr_oracle_date($ts, $strtotimeVal);   // (apibatch N1) as typed: a two-digit year stays two
                }
            }
        }
    }

    return null;
}
}

if (!function_exists('_sr_empl_id4')) {
function _sr_empl_id4($vars) {
    if (!is_array($vars) || !isset($vars['empl_id'])) return '';
    $id = trim((string)$vars['empl_id']);
    return ($id === '') ? '' : substr($id, -4);
}
}

if (!function_exists('php_parse_search_query')) {
function php_parse_search_query($query, $columns) {
    // "0" is a search (2026-10-09): PHP reads the string "0" as false, and a search for 0 matched every row.
    if ($query === null || $query === false || trim((string)$query) === '') {
        return array();
    }
    // (2026-11-17, trailjoin parity) A joiner left at the end ("AMT > 5 AND") joins nothing: dropped, as the browser's
    // parseAdvancedQuery has done since 2026-11-13 (trailjoin). Here it still read as a condition with no right side,
    // which no row passes - so a filter that showed rows on the page sent an EMPTY scheduled email. Not when the word
    // is a VALUE (STATE = OR): after an operator it is what the column is compared with (orvalue, 2026-11-14).
    $query = (string)$query;
    if (!preg_match('/(?:[=<>]|\b(?:eq|ne|gt|lt|contains))\s+(?:and|or)\s*$/i', $query)) {
        $query = preg_replace('/\s+(?:and|or)\s*$/i', '', $query);
    }
    if (trim($query) === '') { return array(); }

    // --- Operator map (sorted longest-first for matching priority) ---
    // `contains` is a WORD operator (2026-09-23, as in main.js parseAdvancedQuery): it counts
    // only after a column - a bare `contains` stays a search term (fallbacks 3a / 3b below).
    $operators = array(
        'contains' => 'contains',
        '>=' => '>=',
        '=>' => '>=',
        '<=' => '<=',
        '=<' => '<=',
        '!=' => '!=',
        '<>' => '!=',
        '!/' => '!/',
        '==' => '=',
        'eq' => '=',
        'ne' => '!=',
        'gt' => '>',
        'lt' => '<',
        '='  => '=',
        '>'  => '>',
        '<'  => '<'
    );
    $operatorKeys = array_keys($operators);
    // Already sorted longest-first above, but be explicit
    usort($operatorKeys, '_search_sort_by_length_desc');

    // (2026-11-18, failclosed) The journal columns this run could not read (journal_export.php journalUnreadCols): known
    // to the parser, so "Done != (ticked)" is a condition on Done - made a false one below - not a literal comparison of
    // the word "Done", which kept every row. A name the rows have stays theirs.
    $pqUnread = function_exists('journalUnreadCols') ? journalUnreadCols() : array();
    if ($pqUnread) {
        $pqHave = array();
        foreach ($columns as $c) $pqHave[_search_ukey((string)$c)] = true;
        foreach (array_keys($pqUnread) as $u) {
            if (isset($pqHave[(string)$u])) unset($pqUnread[$u]); else $columns[] = (string)$u;
        }
    }

    // --- Build column map (uppercase key → original name), sorted longest-first ---
    $columnMap = array();
    foreach ($columns as $c) {
        $columnMap[_search_ukey($c)] = $c;
    }
    $columnKeys = array_keys($columnMap);
    usort($columnKeys, '_search_sort_by_length_desc');

    // (2026-12-23, ntsweep) `("Grant award" or X)`: the parenthesis took the quote's text up to its first space with it. A space
    // parts them; a value in parentheses stays as it is. Twin: main.js parseAdvancedQuery.
    if (preg_match('#\((?:["\']|!?/)#', $query)) {
        $spaced = preg_replace_callback('#(//.*?//(?=[\s)]|$)|!?/(?:\\\\/|[^/])+/[iI]?|"[^"]*"|\'[^\']*\'|\{[^}]*\}|[A-Za-z0-9\x80-\xff]\'|(?:[=<>]|\b(?:eq|ne|gt|lt|contains))\s*\(+)|(^|\s)(\(+)(?=["\']|!?/)#i',
            function ($m) { return isset($m[3]) ? $m[2] . $m[3] . ' ' : $m[0]; }, $query);
        if ($spaced !== null) $query = $spaced;
    }

    // --- Space operators only OUTSIDE protected delimiters ---
    // Regex matches: //exact//, !/regex/flags, /regex/flags, "quoted", 'quoted', or bare operators
    // (apibatch5 #12) //...// ends at the // with a space, a ")" or the end after it, as on the page (main.js,
    // slashval): a value holding // itself (URL = //http://a.b/x//) was cut at its own slashes and matched no row.
    // The same in the tokenizer below.
    // (2026-12-23) An apostrophe right after a letter or digit (Don't, Trustees') opens no quote: it paired with the next one, and the text in between and
    // after it changed places - "X = Don't and Y = 'a=b'" compared Y with "a = b". Twin: main.js parseAdvancedQuery.
    $processedQuery = preg_replace_callback(
        '#(//.*?//(?=[\\s)]|$)|!?/(?:\\\\/|[^/])+/[iI]?|"[^"]*"|\'[^\']*\'|[A-Za-z0-9\x80-\xff]\')|(>=|<=|<>|!=|==|>|<|=)#',
        '_search_space_operators_callback',
        $query
    );

    // --- Tokenize ---
    // Match: {COLUMN}, //exact//, !/regex/, /regex/, "quoted", 'quoted', or non-whitespace
    preg_match_all('#\\{[^}]+\\}|//.*?//(?=[\\s)]|$)|!?/.*?/[iI]?|"[^"]+"|\'[^\']+\'|(?:""|\'\')(?=\\))|\\S+#', $processedQuery, $matches);
    $tokens = isset($matches[0]) ? $matches[0] : array();

    // The word operator in any case (`TITLE Contains grant`), like the browser.
    foreach ($tokens as $_wi => $_wt) {
        if (strcasecmp($_wt, 'contains') === 0) $tokens[$_wi] = 'contains';
    }

    // Parentheses (2026-10-30): see _search_split_paren_tokens. Groups are parsed on a stack.
    // Before the date join below (2026-10-31): `Feb 2025)` gives its closer up first, then joins.
    $pqSplit = _search_split_paren_tokens($tokens, $operatorKeys);
    $pqGroups = $pqSplit['grouped'];
    if ($pqGroups) $tokens = $pqSplit['tokens'];
    $pqOpen = array();   // the lists outside each open group

    // Allow an UNQUOTED month-name + year as a single date value after a comparison
    // operator (e.g. `DATE >= Feb 2025` / `DATE >= 2025 February`), mirroring
    // js/main.js parseAdvancedQuery. The tokenizer split the pair on the space;
    // rejoin it in the value slot so _cf_parse_date sees "Feb 2025" whole. Quoted
    // and no-space forms (2025-02, 02/2025) already work. Only fires immediately
    // after an operator token, so column / global / contains tokens are untouched.
    $_sbMonthTok = '/^(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)$/i';
    $_sbYearTok  = '/^\d{4}$/';
    for ($mi = 0; $mi + 2 < count($tokens); $mi++) {
        if (!in_array($tokens[$mi], $operatorKeys, true)) continue;
        $a = $tokens[$mi + 1]; $b = $tokens[$mi + 2];
        // A day + month name + year (`DATE = 5 Mar 25`, `5 March 2025`) joins first.
        if ($mi + 3 < count($tokens) && preg_match('/^\d{1,2}$/', $a) && preg_match($_sbMonthTok, $b) && preg_match('/^(?:\d{2}|\d{4})$/', $tokens[$mi + 3])) {
            array_splice($tokens, $mi + 1, 3, array($a . ' ' . $b . ' ' . $tokens[$mi + 3]));
            continue;
        }
        if ((preg_match($_sbMonthTok, $a) && preg_match($_sbYearTok, $b)) ||
            (preg_match($_sbYearTok, $a) && preg_match($_sbMonthTok, $b))) {
            array_splice($tokens, $mi + 1, 2, array($a . ' ' . $b));
        }
    }

    $tokenCount = count($tokens);
    $pos = 0; // current position (replaces closure `i` from JS)

    // --- Parse one expression starting at $pos ---
    // We use a while loop + helper instead of recursion/closures for PHP 5.3 compat

    $queryTree = array();

    while ($pos < $tokenCount) {
        $condition = null;
        if ($pqGroups && $tokens[$pos] === '(') {
            $pqOpen[] = $queryTree;
            $queryTree = array();
            $pos++;
            continue;
        }
        if ($pqGroups && $tokens[$pos] === ')') {
            // Close the group: one part stands alone, several become a 'group' node (reduced on
            // its own, AND first then OR); an empty group leaves nothing behind.
            $pos++;
            if (!empty($pqOpen)) {
                $pqInner = _search_trim_logicals($queryTree);
                $queryTree = array_pop($pqOpen);
                if (!empty($pqInner)) {
                    if (!empty($queryTree) && $queryTree[count($queryTree) - 1]['type'] !== 'logical') $queryTree[] = array('type' => 'logical', 'op' => 'and');
                    $queryTree[] = (count($pqInner) === 1) ? $pqInner[0] : array('type' => 'group', 'parts' => $pqInner);
                }
            }
            // The connector after the group, as after a condition.
            if ($pos < $tokenCount) {
                $nextLower = strtolower($tokens[$pos]);
                if ($nextLower === 'and' || $nextLower === 'or') {
                    // an empty group left a joiner behind (2026-10-31): this word takes its place
                    if (!empty($queryTree) && $queryTree[count($queryTree) - 1]['type'] === 'logical') $queryTree[count($queryTree) - 1]['op'] = $nextLower;
                    else $queryTree[] = array('type' => 'logical', 'op' => $nextLower);
                    $pos++;
                } elseif ($nextLower !== ')' && !empty($queryTree) && $queryTree[count($queryTree) - 1]['type'] !== 'logical') {
                    $queryTree[] = array('type' => 'logical', 'op' => 'and');
                }
            }
            continue;
        }
        $currentTokens = array_slice($tokens, $pos);
        if ($pqGroups) {
            // A paren token ends the expression: `(STATUS)` is STATUS, not STATUS contains `)`.
            foreach ($currentTokens as $pqIdx => $pqTok) {
                if ($pqTok === '(' || $pqTok === ')') { $currentTokens = array_slice($currentTokens, 0, $pqIdx); break; }
            }
        }
        $ctLen = count($currentTokens);

        $firstToken = $currentTokens[0];

        // --- 1. Check for {COLUMN} syntax ---
        if (substr($firstToken, 0, 1) === '{' && substr($firstToken, -1) === '}') {
            $colNameRaw = _search_ukey(preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $firstToken));

            $operatorToken = ($ctLen > 1) ? $currentTokens[1] : null;
            $valueToken = ($ctLen > 2) ? $currentTokens[2] : null;
            $opKey = ($operatorToken !== null) ? _search_find_op_key($operatorToken, $operatorKeys) : null;

            if ($opKey !== null && $valueToken !== null) {
                $condition = array(
                    'type'   => 'condition',
                    'column' => $colNameRaw,
                    'op'     => $operators[$opKey],
                    'value'  => $valueToken
                );
                $pos += 3;
            } elseif ($opKey === null && $operatorToken !== null) {
                // 2-token fallback: {COLUMN} VALUE -> implicit contains (2026-09-23), as in the
                // browser's parseAdvancedQuery and the runner's parse_format_condition. Without it
                // "{DEPT} Chemistry" fell through to two GLOBAL terms here, so a scheduled Search
                // Filter kept different rows than the same filter on screen.
                $condition = array(
                    'type'   => 'condition',
                    'column' => $colNameRaw,
                    'op'     => 'contains',
                    'value'  => $operatorToken
                );
                $pos += 2;
            }
        }

        // --- 1a. A bucket of a column (2026-11-06, fbucket): LOG_DATE:fy = FY26, {AWARD DATE:ym} >= 'Jan 2025',
        // PI_LIST:dsemi 'Jones, Jacob' - main.js parseAdvancedQuery's step 0b; the condition's column is its token.
        // Step 1 read {AWARD DATE:fy} as a name of its own: that condition takes its bucket here.
        $sbk = _search_bucket_of($firstToken, $columnMap);
        if ($sbk !== null && $condition !== null && $condition['type'] === 'condition') {
            $condition['column'] = $sbk['token'];
            $condition['bucket'] = $sbk;
        } elseif ($sbk !== null && $condition === null) {
            $sbkOp = ($ctLen > 1) ? _search_find_op_key($currentTokens[1], $operatorKeys) : null;
            if ($sbkOp !== null && $ctLen > 2) {
                $condition = array('type' => 'condition', 'column' => $sbk['token'], 'op' => $operators[$sbkOp], 'value' => $currentTokens[2], 'bucket' => $sbk);
                $pos += 3;
            } elseif ($sbkOp === null && $ctLen > 1) {
                $condition = array('type' => 'condition', 'column' => $sbk['token'], 'op' => 'contains', 'value' => $currentTokens[1], 'bucket' => $sbk);
                $pos += 2;
            }
        }

        // --- 1b. Check for quoted column names ---
        if ($condition === null) {
            $fFirst = substr($firstToken, 0, 1);
            $fLast  = substr($firstToken, -1);
            if (($fFirst === "'" && $fLast === "'") || ($fFirst === '"' && $fLast === '"')) {
                $unquotedCol = _search_ukey(substr($firstToken, 1, -1));
                if (isset($columnMap[$unquotedCol])) {
                    $operatorToken = ($ctLen > 1) ? $currentTokens[1] : null;
                    $valueToken = ($ctLen > 2) ? $currentTokens[2] : null;
                    $opKey = ($operatorToken !== null) ? _search_find_op_key($operatorToken, $operatorKeys) : null;

                    if ($opKey !== null && $valueToken !== null) {
                        $condition = array(
                            'type'   => 'condition',
                            'column' => $columnMap[$unquotedCol],
                            'op'     => $operators[$opKey],
                            'value'  => $valueToken
                        );
                        $pos += 3;
                    } elseif ($opKey === null && $ctLen > 1) {
                        $condition = array(
                            'type'   => 'condition',
                            'column' => $columnMap[$unquotedCol],
                            'op'     => 'contains',
                            'value'  => $currentTokens[1]
                        );
                        $pos += 2;
                    }
                }
            }
        }

        // --- 1c. Special handling for # (row number) column ---
        // Must be checked before standard column detection (mirrors JS parseAdvancedQuery)
        // (apibatch5 #12) ...unless the words after it name a column that starts with "# " (# of Awards), as on the
        // page (main.js, hashcol): "# OF AWARDS = 5" was read as row number "OF" and found no row. Step 2 reads the name.
        $hashCol = false;
        if ($condition === null && $firstToken === '#') {
            foreach ($columnKeys as $hcKey) {
                $hcWords = explode(' ', $hcKey);
                if (count($hcWords) < 2 || $hcWords[0] !== '#' || count($hcWords) > $ctLen) continue;
                $hashCol = true;
                foreach ($hcWords as $hcJ => $hcWord) {
                    if (_search_ukey(preg_replace('/^[\'"]|[\'"]$/', '', $currentTokens[$hcJ])) !== $hcWord) { $hashCol = false; break; }
                }
                if ($hashCol) break;
            }
        }
        if ($condition === null && $firstToken === '#' && !$hashCol) {
            $operatorToken = ($ctLen > 1) ? $currentTokens[1] : null;
            $valueToken = ($ctLen > 2) ? $currentTokens[2] : null;
            $opKey = ($operatorToken !== null) ? _search_find_op_key($operatorToken, $operatorKeys) : null;

            if ($opKey !== null && $valueToken !== null) {
                // Explicit: # = 5, # > 10, # >= 1
                $condition = array('type' => 'condition', 'column' => '#', 'op' => $operators[$opKey], 'value' => $valueToken);
                $pos += 3;
            } elseif ($ctLen > 1 && $currentTokens[1] !== null) {
                // Implicit: # 5, # 1-200, # 1,5,10
                $condition = array('type' => 'condition', 'column' => '#', 'op' => '=', 'value' => $currentTokens[1]);
                $pos += 2;
            }
        }

        // --- 2. Standard multi-word column detection (longest match first) ---
        if ($condition === null) {
            foreach ($columnKeys as $colKey) {
                $colKeyWords = explode(' ', $colKey);
                $colWordCount = count($colKeyWords);
                $match = true;

                if ($ctLen < $colWordCount) {
                    $match = false;
                } else {
                    for ($j = 0; $j < $colWordCount; $j++) {
                        $cleaned = preg_replace('/^[\'"]|[\'"]$/', '', $currentTokens[$j]);
                        if (_search_ukey($cleaned) !== $colKeyWords[$j]) {
                            $match = false;
                            break;
                        }
                    }
                }

                if ($match) {
                    $operatorTokenIndex = $colWordCount;
                    $opToken = ($operatorTokenIndex < $ctLen) ? $currentTokens[$operatorTokenIndex] : null;
                    $opFound = ($opToken !== null) ? _search_find_op_key($opToken, $operatorKeys) : null;
                    $valueTokenIndex = $operatorTokenIndex + 1;

                    if ($opFound !== null && $valueTokenIndex < $ctLen) {
                        $condition = array(
                            'type'   => 'condition',
                            'column' => $columnMap[$colKey],
                            'op'     => $operators[$opFound],
                            'value'  => $currentTokens[$valueTokenIndex]
                        );
                        $pos += $colWordCount + 2;
                        break;
                    } elseif ($opFound === null && $operatorTokenIndex < $ctLen) {
                        $condition = array(
                            'type'   => 'condition',
                            'column' => $columnMap[$colKey],
                            'op'     => 'contains',
                            'value'  => $currentTokens[$operatorTokenIndex]
                        );
                        $pos += $colWordCount + 1;
                        break;
                    }
                }
            }
        }

        // --- 3. Fallback logic ---
        if ($condition === null) {
            $part1 = $currentTokens[0];
            $part2 = ($ctLen > 1) ? $currentTokens[1] : null;
            $part3 = ($ctLen > 2) ? $currentTokens[2] : null;

            // 3a. Literal comparison fallback (e.g., "1 = 1", "0 < 1")
            // part1 is NOT an operator, part2 IS an operator, part3 exists.
            // The word operator never leads a literal or global expression - a bare `contains`
            // is a search term - but part1 = "contains" still blocks a literal, exactly as in
            // the browser (its literal test asks operatorKeys, its op-led test skips WORD_OPS).
            $part1AnyOp = _search_find_op_key($part1, $operatorKeys);
            $isPart1Op = ($part1 === 'contains') ? null : $part1AnyOp;
            $isPart2Op = ($part2 !== null && $part2 !== 'contains') ? _search_find_op_key($part2, $operatorKeys) : null;

            if ($part1AnyOp === null && $isPart2Op !== null && $part3 !== null) {
                $condition = array(
                    'type'      => 'literal',
                    'leftValue' => $part1,
                    'op'        => $operators[$isPart2Op],
                    'value'     => $part3
                );
                $pos += 3;
            }
            // 3b-0. (apibatch5 #3) AMOUNT >= 1000 and <= 2000: a < or > comparison with no column, joined by AND to a < or >
            // comparison on a column, is that column's second bound, as on the page (main.js, rangeshort). It was a
            // global term, tested against every column - the row number among them - so the bound kept nearly every row.
            elseif ($isPart1Op !== null && $part2 !== null && preg_match('/^[<>]=?$/D', $operators[$isPart1Op])
                    && ($rsN = count($queryTree)) >= 2
                    && $queryTree[$rsN - 1]['type'] === 'logical' && $queryTree[$rsN - 1]['op'] === 'and'
                    && $queryTree[$rsN - 2]['type'] === 'condition' && isset($queryTree[$rsN - 2]['column'])
                    && (string)$queryTree[$rsN - 2]['column'] !== '' && preg_match('/^[<>]=?$/D', (string)$queryTree[$rsN - 2]['op'])) {
                $condition = array('type' => 'condition', 'column' => $queryTree[$rsN - 2]['column'], 'op' => $operators[$isPart1Op], 'value' => $part2);
                if (isset($queryTree[$rsN - 2]['bucket'])) $condition['bucket'] = $queryTree[$rsN - 2]['bucket'];
                $pos += 2;
            }
            // 3b. Operator-first global (e.g., "= value", "!= value")
            elseif ($isPart1Op !== null && $part2 !== null) {
                $condition = array(
                    'type'  => 'global',
                    'op'    => $operators[$isPart1Op],
                    'value' => $part2
                );
                $pos += 2;
            }
            // 3c. Bare text → global contains
            else {
                $condition = array(
                    'type'  => 'global',
                    'op'    => 'contains',
                    'value' => $part1
                );
                $pos += 1;
            }
        }

        // (apibatch5 #12) STATUS empty, with no operator, read as "contains", and the word empty on that side of the
        // test means NOT empty: the filter kept exactly the rows it was typed to leave out. A column followed by the
        // bare word is the column's blank cells, as STATUS = empty - the page's rule (main.js, emptyword).
        if ($condition !== null && $condition['type'] === 'condition' && $condition['op'] === 'contains'
                && preg_match('/^([\'"]?)empty\\1$/iD', (string)$condition['value'])) {   // (2026-12-23) quoted too, as = 'empty' reads it
            $condition['op'] = '=';
        }
        // Only add conditions with non-empty values
        if ($condition !== null && isset($condition['value']) && trim($condition['value']) !== '') {
            $queryTree[] = $condition;
        }

        // --- Check for AND/OR logical keywords ---
        if ($pos < $tokenCount) {
            $nextLower = strtolower($tokens[$pos]);
            if ($nextLower === 'and' || $nextLower === 'or') {
                if (!empty($queryTree) && $queryTree[count($queryTree) - 1]['type'] === 'logical') {
                    $queryTree[count($queryTree) - 1]['op'] = $nextLower;   // an empty group's joiner (2026-10-31)
                } else {
                    $queryTree[] = array(
                        'type' => 'logical',
                        'op'   => $nextLower
                    );
                }
                $pos++;
            } elseif (count($queryTree) > 0 && !($pqGroups && $tokens[$pos] === ')')) {
                $lastEntry = $queryTree[count($queryTree) - 1];
                if ($lastEntry['type'] !== 'logical') {
                    // Implicit AND between adjacent conditions
                    $queryTree[] = array('type' => 'logical', 'op' => 'and');
                }
            }
        }
    }
    while (!empty($pqOpen)) {   // an opener never closed (the balance check makes this unreachable)
        $pqRest = $queryTree;
        $queryTree = array_pop($pqOpen);
        if (!empty($queryTree) && !empty($pqRest) && $queryTree[count($queryTree) - 1]['type'] !== 'logical') $queryTree[] = array('type' => 'logical', 'op' => 'and');
        $queryTree = array_merge($queryTree, $pqRest);
    }
    // An empty group at the start or end (`() and A`, `A and ()`) left a dangling and / or (2026-10-31)
    if ($pqGroups) $queryTree = _search_trim_logicals($queryTree);
    // (2026-11-18, failclosed) a condition on a column the run could not read matches no row, whatever its operator
    if ($pqUnread && function_exists('journalUnreadTree')) $queryTree = journalUnreadTree($queryTree, $pqUnread);

    return $queryTree;
}
}

if (!function_exists('_search_paren_name_mask')) {
function _search_paren_name_mask($tokens, $operatorKeys) {
    $ch = array(); $hit = false; $n = count($tokens);
    for ($t = 0; $t < $n; $t++) $ch[$t] = str_split((string)$tokens[$t]);
    // A brace name the opener cut open: its `{` to its `}`, over several tokens.
    for ($t = 0; $t < $n; $t++) {
        $s = (string)$tokens[$t];
        $lead = preg_match('/^\(+/', $s, $m) ? strlen($m[0]) : 0;
        if (substr($s, $lead, 1) !== '{' || strpos($s, '}', $lead) !== false) continue;
        $e = $t + 1;
        while ($e < $n && strpos((string)$tokens[$e], '}') === false) $e++;
        if ($e >= $n) continue;   // never closed: no name
        for ($b = $t; $b <= $e; $b++) {
            $to = ($b === $e) ? strpos((string)$tokens[$e], '}') : count($ch[$b]);
            for ($k = ($b === $t) ? $lead + 1 : 0; $k < $to; $k++) {
                if ($ch[$b][$k] === '(') { $ch[$b][$k] = "\xEE\x80\x80"; $hit = true; }
                elseif ($ch[$b][$k] === ')') { $ch[$b][$k] = "\xEE\x80\x81"; $hit = true; }
            }
        }
        $t = $e;
    }
    // The parens the split cuts off, paired in order; a pair followed by an operator is a name's.
    $ev = array(); $stack = array(); $named = array();
    for ($t = 0; $t < $n; $t++) {
        $tok = implode('', $ch[$t]);
        $slot = $t > 0 && in_array($tokens[$t - 1], $operatorKeys, true);   // (not $valueSlot: *-valueslot anchor that line)
        if (($slot && $tok[0] === '(') || !preg_match('/^\(|\)$/', $tok) || preg_match('#^(?:\{|//|!?/|"|\')#', $tok)) continue;
        $len = count($ch[$t]);
        $open = 0; while ($open < $len && $ch[$t][$open] === '(') $open++;
        $close = 0; while ($close < $len - $open && $ch[$t][$len - 1 - $close] === ')') $close++;
        for ($k = 0; $k < $len; $k++) {
            if ($open + $close < $len && $k >= $open && $k < $len - $close) continue;   // the core
            if ($ch[$t][$k] === '(') { $stack[] = count($ev); $ev[] = array($t, $k); continue; }
            if (empty($stack)) return null;
            $o = array_pop($stack);
            $ev[] = array($t, $k);
            if ($k === $len - 1 && $t + 1 < $n && in_array($tokens[$t + 1], $operatorKeys, true)) $named[] = array($o, count($ev) - 1);
        }
    }
    if (!empty($stack)) return null;
    foreach ($named as $p) {
        for ($x = $p[0]; $x <= $p[1]; $x++) {
            $tt = $ev[$x][0]; $kk = $ev[$x][1];
            if ($ch[$tt][$kk] === '(') { $ch[$tt][$kk] = "\xEE\x80\x80"; $hit = true; }
            elseif ($ch[$tt][$kk] === ')') { $ch[$tt][$kk] = "\xEE\x80\x81"; $hit = true; }
        }
    }
    if (!$hit) return null;
    $outM = array();
    for ($t = 0; $t < $n; $t++) $outM[] = implode('', $ch[$t]);
    return $outM;
}
}

if (!function_exists('_search_paren_unmask')) {
function _search_paren_unmask($s) { return str_replace(array("\xEE\x80\x80", "\xEE\x80\x81"), array('(', ')'), (string)$s); }
}

if (!function_exists('_search_split_paren_tokens')) {
function _search_split_paren_tokens($tokens, $operatorKeys) {
    // (2026-11-03) A NAME's own parentheses group nothing (_search_paren_name_mask): masked, the
    // split runs on the rest and the names come back as written; all of them a name's = the old reading.
    $pnMask = _search_paren_name_mask($tokens, $operatorKeys);
    if ($pnMask !== null) {
        $pnRes = _search_split_paren_tokens($pnMask, $operatorKeys);
        return $pnRes['grouped'] ? array('grouped' => true, 'tokens' => array_map('_search_paren_unmask', $pnRes['tokens'])) : array('grouped' => false, 'tokens' => $tokens);
    }
    $out = array(); $any = false; $n = count($tokens);
    for ($t = 0; $t < $n; $t++) {
        $tok = $tokens[$t];
        $valueSlot = $t > 0 && in_array($tokens[$t - 1], $operatorKeys, true);
        if (($valueSlot && $tok[0] === '(') || !preg_match('/^\(|\)$/', $tok) || preg_match('#^(?:\{|//|!?/|"|\')#', $tok)) { $out[] = $tok; continue; }
        $open = preg_match('/^\(+/', $tok, $m) ? $m[0] : '';
        $close = preg_match('/\)+$/', $tok, $m) ? $m[0] : '';
        $core = (string)substr($tok, strlen($open), strlen($tok) - strlen($open) - strlen($close));
        if ($core === '') { $open = $tok; $close = ''; }   // nothing but parens: one token each
        for ($o = 0; $o < strlen($open); $o++) $out[] = $open[$o];
        if ($core !== '') $out[] = $core;
        for ($c = 0; $c < strlen($close); $c++) $out[] = $close[$c];
        $any = true;
    }
    if ($any) {
        // `({ A }` (2026-10-31): a brace name the opener had cut open is one token again
        for ($j = 0; $j < count($out); $j++) {
            if (substr($out[$j], 0, 1) !== '{' || strpos($out[$j], '}') !== false) continue;
            $e = $j + 1;
            while ($e < count($out) && $out[$e] !== '(' && $out[$e] !== ')' && strpos($out[$e], '}') === false) $e++;
            if ($e < count($out) && $out[$e] !== '(' && $out[$e] !== ')') array_splice($out, $j, $e - $j + 1, array(implode(' ', array_slice($out, $j, $e - $j + 1))));
        }
    }
    $depth = 0;
    if ($any) {
        foreach ($out as $tk) {
            if ($tk === '(') $depth++;
            elseif ($tk === ')' && --$depth < 0) break;
        }
    }
    return ($any && $depth === 0) ? array('grouped' => true, 'tokens' => $out) : array('grouped' => false, 'tokens' => $tokens);
}
}

if (!function_exists('_search_trim_logicals')) {
function _search_trim_logicals($parts) {
    $a = 0; $b = count($parts);
    while ($a < $b && $parts[$a]['type'] === 'logical') $a++;
    while ($b > $a && $parts[$b - 1]['type'] === 'logical') $b--;
    return array_slice($parts, $a, $b - $a);
}
}

if (!function_exists('_search_query_leaves')) {
function _search_query_leaves($parts) {
    $out = array();
    foreach ((array)$parts as $p) {
        if (!is_array($p) || !isset($p['type']) || $p['type'] === 'logical') continue;
        if ($p['type'] === 'group') { foreach (_search_query_leaves($p['parts']) as $q) $out[] = $q; }
        else $out[] = $p;
    }
    return $out;
}
}

if (!function_exists('_search_sort_by_length_desc')) {
function _search_sort_by_length_desc($a, $b) {
    return strlen($b) - strlen($a);
}
}

if (!function_exists('_search_space_operators_callback')) {
function _search_space_operators_callback($matches) {
    // $matches[1] = protected group (regex, exact, quoted) - return as-is
    // $matches[2] = bare operator - surround with spaces
    if (isset($matches[1]) && $matches[1] !== '') {
        return $matches[1];
    }
    return ' ' . $matches[2] . ' ';
}
}

if (!function_exists('penumbraCanonicalBraceTokens')) {
function penumbraCanonicalBraceTokens($text) {
    if (!is_string($text) || strpos($text, '{') === false) return $text;
    return preg_replace('/\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}/', '{$1}', $text);
}
}

if (!function_exists('penumbraStripSrcModifier')) {
function penumbraStripSrcModifier($filter) {
    $filter = (string)$filter;
    if (!preg_match('/^(?:__(?:ALL|ROW|SRC)\s+)*/i', $filter, $m) || !preg_match('/__SRC\s/i', $m[0])) return $filter;
    return preg_replace('/__SRC\s+/i', '', $m[0]) . substr($filter, strlen($m[0]));
}
}

if (!function_exists('_search_find_op_key')) {
function _search_find_op_key($token, $operatorKeys) {
    foreach ($operatorKeys as $opKey) {
        if ($opKey === $token) {
            return $opKey;
        }
    }
    return null;
}
}

if (!function_exists('php_evaluate_search_row')) {
function php_evaluate_search_row($row, $parsedQuery, $columns, $requireRowMatch = false) {
    if (!$parsedQuery || count($parsedQuery) === 0) {
        return true;
    }
    // (2026-11-15) a dangling and / or ("AMT > 5 AND") is ignored, as the page (main.js) ignores it: the row
    // evaluated FALSE here, so a scheduled email with that filter came out empty while the page showed rows
    // (pivotparity filterRow2 / filterRow2B). Trimmed here, not in the parser: the subscription condition's
    // check reads the dangling AND to refuse it as incomplete.
    $parsedQuery = _search_trim_logicals($parsedQuery);
    if (count($parsedQuery) === 0) return true;
    if ($requireRowMatch) {
        return _php_evaluate_with_row_match($row, $parsedQuery, $columns);
    }

    // Normal path: compute virtual cols and call inner function
    $needsVirtual = false;
    foreach ($parsedQuery as $_qp) {
        if ($_qp['type'] === 'global' || $_qp['type'] === 'condition' || $_qp['type'] === 'group') {
            $needsVirtual = true;
            break;
        }
    }
    $virtualCols = $needsVirtual ? _search_get_virtual_columns($row) : array();
    return _php_evaluate_search_row_with_virtual($row, $parsedQuery, $columns, $virtualCols);
}
}

if (!function_exists('_php_evaluate_search_row_with_virtual')) {
function _php_evaluate_search_row_with_virtual($row, $parsedQuery, $columns, $virtualCols) {
    // Build a case-insensitive lookup map of the row
    // (apibatch6 #34c) keyed as JavaScript upper-cases a name (_search_ukey: "A\u{f1}o" is "A\u{d1}O"); one answer
    // per distinct name, kept across rows
    static $ukeys = array();
    if (count($ukeys) > 5000) $ukeys = array();
    $rowUpper = array();
    foreach ($row as $k => $v) {
        $rowUpper[isset($ukeys[$k]) ? $ukeys[$k] : ($ukeys[$k] = _search_ukey($k))] = $v;
    }

    $results = array();
    $ops = array();

    foreach ($parsedQuery as $part) {
        if ($part['type'] === 'logical') {
            $ops[] = $part['op'];
            continue;
        }
        if ($part['type'] === 'group') {
            // Parentheses (2026-10-30): the group is reduced as a query of its own, AND first then OR.
            $results[] = _php_evaluate_search_row_with_virtual($row, $part['parts'], $columns, $virtualCols);
            continue;
        }

        $matched = false;

        // --- Literal comparison ---
        if ($part['type'] === 'literal') {
            $leftVal = (string)$part['leftValue'];
            $matched = php_test_search_condition($part['op'], $part['value'], $leftVal, $row, $columns);
        }
        // --- Global search (all columns) ---
        elseif ($part['type'] === 'global') {
            $isNegation = ($part['op'] === '!=' || $part['op'] === '<>' || $part['op'] === '!/');
            $jSkip = _search_journal_skip();

            $shownFn = _search_shown_fn();   // (apibatch6 #8b) the caller's display formats, or null
            if ($isNegation) {
                // Negation: row matches only if NO column matches the positive version
                $positiveOp = ($part['op'] === '!/') ? 'contains' : '=';
                $anyMatched = false;
                foreach ($columns as $colName) {
                    if ($jSkip && isset($jSkip[strtoupper((string)$colName)])) continue;   // the journal's columns (2026-10-09)
                    // (apibatch5 #12) a nested table's cell without its sub-column names (_search_no_keys);
                    // (apibatch5 #2) the last argument: a bare term is text, never a number range
                    $cellText = _search_no_keys(_search_get_cell_value($colName, $rowUpper));
                    if (php_test_search_condition($positiveOp, $part['value'], $cellText, $row, $columns, true)) {
                        $anyMatched = true;
                        break;
                    }
                    // (apibatch6 #8b) ...nor what a formatted column shows for it (main.js _epqShown, fmtsearch)
                    if ($shownFn !== null && ($_sh = _search_shown($shownFn, $colName, $cellText)) !== null
                            && php_test_search_condition($positiveOp, $part['value'], $_sh, $row, $columns, true)) {
                        $anyMatched = true;
                        break;
                    }
                }
                // Also check virtual columns from @@JSON cells
                if (!$anyMatched && !empty($virtualCols)) {
                    foreach ($virtualCols as $vColValues) {
                        foreach ($vColValues as $vVal) {
                            if (php_test_search_condition($positiveOp, $part['value'], $vVal, $row, $columns, true)) {
                                $anyMatched = true;
                                break 2;
                            }
                        }
                    }
                }
                // ...nor the row's notes (2026-10-14).
                $_sn = _search_notes_col();
                if (!$anyMatched && $_sn && isset($rowUpper[$_sn['name']]) && (string)$rowUpper[$_sn['name']] !== ''
                        && php_test_search_condition($positiveOp === '=' ? 'contains' : $positiveOp, $part['value'], (string)$rowUpper[$_sn['name']], $row, $columns, true)) {
                    $anyMatched = true;
                }
                $matched = !$anyMatched;
            } else {
                // Positive: row matches if ANY column matches
                foreach ($columns as $colName) {
                    if ($jSkip && isset($jSkip[strtoupper((string)$colName)])) continue;   // the journal's columns (2026-10-09)
                    // (apibatch5 #3) a bare comparison (> 5000) is not about the row's number, as on the page (main.js,
                    // rangeshort): it kept rows by their place in the list. "# > 3" still reads the row number.
                    if ($colName === '#' && ($part['op'] === '>' || $part['op'] === '<' || $part['op'] === '>=' || $part['op'] === '<=')) continue;
                    // (apibatch5 #12) a nested table's cell without its sub-column names: the cell's text is the table's
                    // JSON, so a word that is part of a name (amount, state, "tate") kept every row holding a nested table.
                    // (apibatch5 #2) the last argument: a bare term is text, never a number range
                    $cellText = _search_no_keys(_search_get_cell_value($colName, $rowUpper));
                    if (php_test_search_condition($part['op'], $part['value'], $cellText, $row, $columns, true)) {
                        $matched = true;
                        break;
                    }
                    // (apibatch6 #8b) ...or what a formatted column shows for it (main.js _epqShown, fmtsearch): a
                    // date stored 01-JUL-26 and shown 2026-07-01, a currency shown $1,234.50
                    if ($shownFn !== null && ($_sh = _search_shown($shownFn, $colName, $cellText)) !== null
                            && php_test_search_condition($part['op'], $part['value'], $_sh, $row, $columns, true)) {
                        $matched = true;
                        break;
                    }
                }
                // Also check virtual columns from @@JSON cells
                if (!$matched && !empty($virtualCols)) {
                    foreach ($virtualCols as $vColValues) {
                        foreach ($vColValues as $vVal) {
                            if (php_test_search_condition($part['op'], $part['value'], $vVal, $row, $columns, true)) {
                                $matched = true;
                                break 2;
                            }
                        }
                    }
                }
                // ...and the row's notes (2026-10-14): a word anywhere in them ("=" is "contains" there).
                $_sn = _search_notes_col();
                if (!$matched && $_sn && isset($rowUpper[$_sn['name']]) && (string)$rowUpper[$_sn['name']] !== ''
                        && php_test_search_condition($part['op'] === '=' ? 'contains' : $part['op'], $part['value'], (string)$rowUpper[$_sn['name']], $row, $columns, true)) {
                    $matched = true;
                }
            }
        }
        // --- Column-specific condition ---
        elseif ($part['type'] === 'condition') {
            if (isset($part['bucket'])) {   // a bucket of a column (2026-11-06, fbucket): the cell's bucket in place of its text
                $results[] = _search_bucket_part($part, $rowUpper, $row, $columns, $virtualCols);
                continue;
            }
            $colName = preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $part['column']);
            $upperCol = _search_ukey($colName);   // (apibatch6 #34c) the row's key, as JavaScript upper-cases it
            // ...a nested sub-column's: strtoupper, as _search_get_virtual_columns keys them (schedule_runner reads them so)
            $upperVCol = strtoupper($colName);

            // Virtual columns take priority over main columns (matches JS behavior)
            if (!empty($virtualCols) && isset($virtualCols[$upperVCol])) {
                // ANY nested value satisfies a positive condition; != <> !/ hold only when NO value satisfies the
                // positive form (jsonsweep N3, _search_nested_match)
                $matched = _search_nested_match($part['op'], $part['value'], $virtualCols[$upperVCol], $row, $columns);
            } elseif (($_snc = _search_notes_col()) && $upperCol === $_snc['name']) {
                // The journal's Notes (2026-10-14): the count or the text, as on the page.
                $matched = _search_notes_condition($part, $rowUpper, $row, $columns);
            } elseif (empty($part['journalToggle']) && isset($rowUpper[$upperCol]) && is_string($rowUpper[$upperCol])
                    && strpos($rowUpper[$upperCol], '@@JSON') === 0
                    && ($_own = _search_own_nested_values($rowUpper[$upperCol])) !== null) {
                // (jsonsweep N1) the nested column's OWN name: its sub-table's values, as the sub-columns read them.
                // `= empty`: no value that is not blank ([] included); `!= empty`: one that is not.
                if (_search_is_empty_kw($part['value'])) {
                    $_filled = false;
                    foreach ($_own as $_ov) { if (trim($_ov) !== '') { $_filled = true; break; } }
                    $matched = ($part['op'] === '=') ? !$_filled : $_filled;
                } else {
                    $matched = _search_nested_match($part['op'], $part['value'], $_own, $row, $columns);
                }
                // the raw-text reading still counts, as on the page: added to (positive) or required too (!= <> !/)
                $_rawCell = _search_get_cell_value($colName, $rowUpper);
                $_rawPass = php_test_search_condition($part['op'], $part['value'], $_rawCell, $row, $columns);
                $matched = in_array($part['op'], array('!=', '<>', '!/'), true) ? ($_rawPass && $matched) : ($_rawPass || $matched);
            } else {
                // Fall back to main column
                $cellText = _search_get_cell_value($colName, $rowUpper);
                $matched = !empty($part['journalToggle'])
                    ? _journal_toggle_dual_test($part, $cellText, $row, $columns)   // (2026-10-09)
                    : php_test_search_condition($part['op'], $part['value'], $cellText, $row, $columns);
            }
        }

        $results[] = $matched;
    }

    // --- Combine results: AND first, then OR ---
    // Process AND operators (left to right)
    for ($i = 0; $i < count($ops); $i++) {
        if ($ops[$i] === 'and') {
            // A dangling trailing "and" ("AMT > 5 AND") has no right-hand result: PHP 8
            // warned "Undefined array key" once PER ROW and the null read as false. Keep
            // the false (the browser's undefined is falsy too), drop the warning - as the
            // runner's evaluate_format_condition does (2026-09-24, pivotparity filterRow2B).
            if (!array_key_exists($i + 1, $results)) $results[$i + 1] = false;
            $results[$i + 1] = ($results[$i] && $results[$i + 1]);
            $results[$i] = 'processed';
        }
    }
    // OR: any remaining non-processed result being true means match
    $orResults = array();
    foreach ($results as $r) {
        if ($r !== 'processed') {
            $orResults[] = $r;
        }
    }

    if (count($orResults) === 0) {
        return false;
    }
    foreach ($orResults as $r) {
        if ($r) return true;
    }
    return false;
}
}

if (!function_exists('_php_evaluate_with_row_match')) {
function _php_evaluate_with_row_match($row, $parsedQuery, $columns) {
    $sources = _search_get_structured_virtual_data($row);
    if (empty($sources)) {
        // No @@JSON data - fall through to normal evaluation
        $virtualCols = _search_get_virtual_columns($row);
        return _php_evaluate_search_row_with_virtual($row, $parsedQuery, $columns, $virtualCols);
    }

    // Collect column names referenced in conditions (through every group: parentheses, 2026-10-30)
    $referencedCols = array();
    foreach (_search_query_leaves($parsedQuery) as $part) {
        if ($part['type'] === 'condition' && isset($part['column'])) {
            $col = strtoupper(preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $part['column']));
            $referencedCols[$col] = true;
            if (isset($part['bucket'])) $referencedCols[strtoupper((string)$part['bucket']['base'])] = true;   // (fbucket)
        }
    }

    // Find which sources are referenced by at least one targeted condition
    $referencedSourceIdxs = array();
    for ($si = 0; $si < count($sources); $si++) {
        foreach ($referencedCols as $col => $dummy) {
            if (in_array($col, $sources[$si]['columns'])) {
                $referencedSourceIdxs[] = $si;
                break;
            }
        }
    }

    // If no conditions target any nested column, fall through to normal eval
    if (empty($referencedSourceIdxs)) {
        $virtualCols = _search_get_virtual_columns($row);
        return _php_evaluate_search_row_with_virtual($row, $parsedQuery, $columns, $virtualCols);
    }

    // Get the full flattened virtual columns (for non-iterated sources)
    $fullVirtual = _search_get_virtual_columns($row);

    // Iterate each referenced source's rows
    foreach ($referencedSourceIdxs as $srcIdx) {
        $iterSource = $sources[$srcIdx];

        foreach ($iterSource['rows'] as $singleRow) {
            // Build projected virtual cols: start with full arrays
            $projected = $fullVirtual; // PHP copies arrays

            // Override columns from THIS source with single-row values
            foreach ($singleRow as $col => $val) {
                $projected[$col] = array($val); // single-element array
            }

            // Evaluate with projected virtual columns
            $passed = _php_evaluate_search_row_with_virtual($row, $parsedQuery, $columns, $projected);

            if ($passed) {
                return true;
            }
        }
    }

    // No sub-table row satisfied the query
    return false;
}
}

if (!function_exists('_search_get_virtual_columns')) {
function _search_get_virtual_columns($row) {
    $virtualCols = array();
    // (jsonsweep2 U1/U2) the result's shared sub-column names (_search_nested_qual, set by _search_virtual_column_names;
    // empty on a result without one, which reads as before): such a sub-column is also PARENT.KEY, and a bare name a
    // real column has stays that column's. Twin: main.js getVirtualColumnsForRow.
    $q = _search_nested_qual();
    foreach ($row as $colName => $cellValue) {
        $strVal = ($cellValue === null) ? '' : (string)$cellValue;
        $jsonIdx = strpos($strVal, '@@JSON');
        if ($jsonIdx === false) continue;

        $jsonStr = substr($strVal, $jsonIdx + 6);
        $jsonData = _search_parse_nested($jsonStr);   // jsonsweep2 U7: a cell cut short reads its whole sub-rows
        if (!is_array($jsonData) || !isset($jsonData[0]) || !is_array($jsonData[0])) continue;

        $keys = _search_nested_keys($jsonData);   // jsonsweep N8: every sub-row's keys, not the first one's
        $_uc = $q ? strtoupper((string)$colName) : '';
        $qc = ($q && isset($q[$_uc])) ? $q[$_uc] : null;   // jsonsweep2 U1/U2
        foreach ($keys as $key) {
            $upperKey = strtoupper($key);
            $qk = ($qc !== null && isset($qc[$upperKey])) ? $qc[$upperKey] : 0;
            if ($qk) {
                // jsonsweep2 U1/U2: PARENT.KEY (this table's values); the bare name too unless a real column has it (1)
                $vals = array();
                foreach ($jsonData as $jsonRow) {
                    $vals[] = _search_nested_value(isset($jsonRow[$key]) ? $jsonRow[$key] : '');
                }
                $virtualCols[$_uc . '.' . $upperKey] = $vals;
                if ($qk === 1) continue;
                if (!isset($virtualCols[$upperKey])) $virtualCols[$upperKey] = array();
                foreach ($vals as $v) $virtualCols[$upperKey][] = $v;
                continue;
            }
            if (!isset($virtualCols[$upperKey])) {
                $virtualCols[$upperKey] = array();
            }
            foreach ($jsonData as $jsonRow) {
                $virtualCols[$upperKey][] = _search_nested_value(isset($jsonRow[$key]) ? $jsonRow[$key] : '');
            }
        }
    }
    return $virtualCols;
}
}

if (!function_exists('_search_virtual_column_names')) {
function _search_virtual_column_names($rows) {
    $names = array();
    $n = 0;
    // (jsonsweep N2/N7) ...and on past row 10 while a column that holds a nested table has shown only EMPTY ones
    // ([]): fi-epa-c's Active / Proposals are 76-82% empty, so one of the two often gave no name in ten rows and
    // its sub-columns were unknown to the filter (PT_ID = X matched nothing). Past row 10 only those columns are
    // read, so the scan costs less than before once every nested column has shown a sub-row. Twin: main.js
    // buildVirtualColumnNames (W1).
    $seen = array();
    $pending = array();
    $gave = array();
    $byCol = array();   // jsonsweep2 U1/U2: UPPER column => array(UPPER name => true), the names its tables gave
    // (jsonsweep2 B3) $blank: the columns blank (NULL / '') in every one of the first 10 rows. A nested column blank
    // in its leading rows (MS-SQL '@@JSON' + NULL is NULL) never showed @@JSON there, so the reading stopped without
    // it once the other nested columns had given names. Past row 10 only those columns are looked at until each
    // shows a value ($bNow: read this row): plain text drops it, @@JSON is read as below. A rowset with no nested
    // column reads as before. Twin: main.js _pnbNestedScan.
    $blank = null;
    foreach ((array)$rows as $row) {
        if ($n >= 5000 || ($n >= 10 && $names && !$pending && !$blank)) {
            break;
        }
        $n++;
        if (!is_array($row)) {
            continue;
        }
        $all = ($n <= 10 || !$names);
        $bNow = array();   // jsonsweep2 B3
        if ($n <= 10) {
            if ($blank === null) {
                $blank = array();
                foreach ($row as $col => $cell) { if ($cell === null || $cell === '') $blank[$col] = true; }
            } elseif ($blank) {
                foreach ($blank as $col => $unused) { if (isset($row[$col]) && $row[$col] !== '') unset($blank[$col]); }
            }
        } elseif ($blank && !$all) {
            foreach ($blank as $col => $unused) {
                if (isset($row[$col]) && $row[$col] !== '') { unset($blank[$col]); $bNow[$col] = true; }
            }
            if (!$pending && !$bNow) continue;
        }
        foreach ($row as $col => $cell) {
            // (jsonsweep2 B3) past row 10 a column that already gave names is not read again - as the page's visit()
            if (!$all && !isset($pending[$col]) && !(isset($bNow[$col]) && !isset($gave[$col]))) continue;
            $strVal = ($cell === null) ? '' : (string)$cell;
            $jsonIdx = strpos($strVal, '@@JSON');
            if ($jsonIdx === false) continue;
            $jsonData = json_decode(substr($strVal, $jsonIdx + 6), true);
            if (is_array($jsonData) && isset($jsonData[0]) && is_array($jsonData[0])) {
                $_bc = strtoupper((string)$col);   // jsonsweep2 U1/U2
                foreach (_search_nested_keys($jsonData) as $vName) {
                    $vName = strtoupper((string)$vName);
                    if (!isset($seen[$vName])) {
                        $seen[$vName] = true;
                        $names[] = $vName;
                    }
                    $byCol[$_bc][$vName] = true;   // jsonsweep2 U1/U2
                }
                unset($pending[$col]);
                $gave[$col] = true;
            } elseif (($jsonData === array() || trim(substr($strVal, $jsonIdx + 6)) === '') && !isset($gave[$col])) {   // jsonsweep N7: a bare '@@JSON' is an empty table too
                $pending[$col] = true;
            }
        }
    }
    return _search_nested_qualify($names, $byCol, $rows);   // jsonsweep2 U1/U2: shared names also as PARENT.KEY
}
}

if (!function_exists('_search_nested_qual')) {
function _search_nested_qual($set = null) {
    static $q = array();
    if ($set === false) {
        $q = array();
    } elseif (is_array($set)) {
        foreach ($set as $c => $ks) {
            foreach ((array)$ks as $k => $f) {
                if (!isset($q[$c][$k]) || $f === 1) $q[$c][$k] = $f;
            }
        }
    }
    return $q;
}
}

if (!function_exists('_search_nested_qualify')) {
function _search_nested_qualify($names, $byCol, $rows) {
    if (!$names) return $names;
    $top = array();
    $first = is_array($rows) ? reset($rows) : null;
    if (is_array($first)) {
        foreach ($first as $k => $unused) $top[strtoupper((string)$k)] = true;
    }
    unset($top['#']);
    // (2026-12-23, ntsweep) ...and the journal's toggles, tracking columns and their who / when columns, whether these rows carry them
    // or not: decided row by row, "Status = Done" was the nested STATUS where there are sub-rows and the journal's Status elsewhere
    foreach (_search_journal_names() as $k) $top[$k] = true;
    foreach (_search_journal_past() as $k) { if (!isset($top[$k])) $top[$k] = 2; }   // (2026-12-24, ntsweep)
    $holders = array();
    foreach ($byCol as $c => $ks) {
        foreach ($ks as $k => $unused) $holders[(string)$k][] = (string)$c;
    }
    $mine = array();
    foreach ($holders as $k => $cs) {
        $k = (string)$k;
        foreach ($cs as $c) {
            $f = (isset($top[$k]) && $k !== $c) ? ($top[$k] === 2 ? 2 : 1) : (count($cs) > 1 ? 2 : 0);
            if ($f) $mine[$c][$k] = $f;
        }
    }
    $q = _search_nested_qual($mine);
    if (!$q) return $names;
    $out = array();
    foreach ($names as $k) {
        $k = (string)$k;
        $cs = isset($holders[$k]) ? $holders[$k] : array();
        $bare = !$cs;
        $qs = array();
        foreach ($cs as $c) {
            $fl = isset($q[$c][$k]) ? $q[$c][$k] : 0;
            if ($fl !== 1) $bare = true;
            if ($fl) $qs[] = $c . '.' . $k;
        }
        if ($bare) $out[] = $k;
        foreach ($qs as $qn) $out[] = $qn;
    }
    return $out;
}
}

if (!function_exists('_search_parse_nested')) {
function _search_parse_nested($s) {
    $d = json_decode($s, true);
    if ($d !== null || json_last_error() === JSON_ERROR_NONE) return $d;
    if (substr(_search_js_trim((string)$s), 0, 1) !== '[') return null;
    return _search_repair_truncated_json($s);
}
}

if (!function_exists('_search_repair_truncated_json')) {
function _search_repair_truncated_json($str) {
    $str = (string)$str;
    if (strlen($str) < 5) return null;
    $s = _search_js_trim($str);
    $c0 = substr($s, 0, 1);
    if ($c0 !== '[' && $c0 !== '{') return null;
    $open = '';
    $inStr = false;
    $esc = false;
    $cut = -1;
    $cutClose = '';
    $n = strlen($s);
    for ($i = 0; $i < $n; $i++) {
        $ch = $s[$i];
        if ($inStr) {
            if ($esc) $esc = false;
            elseif ($ch === '\\') $esc = true;
            elseif ($ch === '"') $inStr = false;
            continue;
        }
        if ($ch === '"') $inStr = true;
        elseif ($ch === '{') $open = '}' . $open;
        elseif ($ch === '[') $open = ']' . $open;
        elseif ($ch === '}' || $ch === ']') {
            $open = (string)substr($open, 1);
            if (strlen($open) <= 1) { $cut = $i + 1; $cutClose = $open; }
            if ($open === '') break;
        } elseif ($ch === ',' && strlen($open) === 1) {
            $cut = $i;
            $cutClose = $open;
        }
    }
    if ($cut < 1) {
        // jsonsweep2 B4: main.js repairTruncatedJson's lone-object rule (jsonsweep2 V4), ported - a lone object cut inside
        // its ONLY value (@@JSON{"Abstract":"long text...) keeps that pair, its value as far as it got (the one-row
        // key/value table the page shows). An object of several pairs still leaves its cut pair out (cut >= 1 above). The
        // emails and PDFs read this port too (schedule_runner.php repair_truncated_json); _search_parse_nested asks it for
        // lists only, so the search never sees this branch. Failure path only.
        if ($c0 === '{' && $inStr && $open === '}') {
            $t1 = $esc ? substr($s, 0, -1) : $s;                                                   // a cut-off backslash escape
            $t1 = preg_replace('/(^|[^\\\\])((?:\\\\\\\\)*)\\\\u[0-9a-fA-F]{0,3}$/D', '$1$2', $t1);   // a cut-off \uXXXX escape
            // a UTF-8 character the cut split in two (bytes here; the page's text never holds half of one): its lead off
            if ($t1 !== null) $t1 = preg_replace('/(?:[\xC2-\xDF]|[\xE0-\xEF][\x80-\xBF]?|[\xF0-\xF4][\x80-\xBF]{0,2})$/D', '', $t1);
            if ($t1 !== null) {
                $one = json_decode($t1 . '"}', true);
                if (is_array($one) && count($one) === 1) return $one;
            }
        }
        return null;
    }
    $parsed = json_decode(substr($s, 0, $cut) . $cutClose, true);
    return (is_array($parsed) && count($parsed) > 0) ? $parsed : null;
}
}

if (!function_exists('_search_nested_keys')) {
function _search_nested_keys($list) {
    $keys = array();
    foreach ((array)$list as $item) {
        if (!is_array($item)) continue;
        foreach ($item as $k => $unused) {
            if (!isset($keys[$k]) && $k !== '__PNBDIFF') $keys[$k] = true;
        }
    }
    return array_keys($keys);
}
}

if (!function_exists('_search_own_nested_values')) {
function _search_own_nested_values($raw) {
    static $memo = array();
    $raw = (string)$raw;
    if (array_key_exists($raw, $memo)) return $memo[$raw];
    $vals = null;
    if (strpos($raw, '@@JSON') === 0) {
        $body = trim(substr($raw, 6));
        $d = ($body === '') ? array() : _search_parse_nested($body);   // jsonsweep2 U7: a cell cut short reads its whole sub-rows
        if ($d === array()) {
            $vals = array();
        } elseif (is_array($d) && isset($d[0]) && is_array($d[0])) {
            $vals = array();
            foreach ($d as $item) {
                if (!is_array($item)) continue;
                foreach ($item as $k => $v) {
                    if ($k === '__PNBDIFF' || is_array($v)) continue;
                    $vals[] = _search_nested_value($v);
                }
            }
        }
    }
    if (count($memo) >= 2000) $memo = array();
    $memo[$raw] = $vals;
    return $vals;
}
}

if (!function_exists('_search_is_empty_kw')) {
function _search_is_empty_kw($value) {
    return strtolower(trim(preg_replace('/^[\'"]|[\'"]$/', '', (string)$value))) === 'empty';
}
}

if (!function_exists('_search_nested_match')) {
function _search_nested_match($op, $value, $vals, $row, $columns) {
    $neg = ($op === '!=' || $op === '<>' || $op === '!/') && !_search_is_empty_kw($value);
    if ($neg) {
        foreach ($vals as $v) {
            if ($op === '!/' ? !php_test_search_condition('!/', $value, $v, $row, $columns)
                             : php_test_search_condition('=', $value, $v, $row, $columns)) return false;
        }
        return true;
    }
    foreach ($vals as $v) {
        if (php_test_search_condition($op, $value, $v, $row, $columns)) return true;
    }
    return false;
}
}

if (!function_exists('_search_get_structured_virtual_data')) {
function _search_get_structured_virtual_data($row) {
    $sources = array();
    $q = _search_nested_qual();   // jsonsweep2 U1/U2: the result's shared sub-column names (array() = none)
    foreach ($row as $colName => $cellValue) {
        $strVal = ($cellValue === null) ? '' : (string)$cellValue;
        $jsonIdx = strpos($strVal, '@@JSON');
        if ($jsonIdx === false) continue;

        $jsonStr = substr($strVal, $jsonIdx + 6);
        $jsonData = _search_parse_nested($jsonStr);   // jsonsweep2 U7: a cell cut short reads its whole sub-rows
        if (!is_array($jsonData) || !isset($jsonData[0]) || !is_array($jsonData[0])) continue;

        $keys = _search_nested_keys($jsonData);   // jsonsweep N8: every sub-row's keys, not the first one's
        $_uc = $q ? strtoupper((string)$colName) : '';
        $qc = ($q && isset($q[$_uc])) ? $q[$_uc] : null;
        if ($qc !== null) {
            // jsonsweep2 U1/U2: per key 0 (the bare name), 1 (PARENT.KEY only) or 2 (both), as _search_get_virtual_columns
            $qf = array();
            $columns = array();
            foreach ($keys as $i => $k) {
                $u = strtoupper($k);
                $qf[$i] = isset($qc[$u]) ? $qc[$u] : 0;
                if ($qf[$i] !== 1) $columns[] = $u;
                if ($qf[$i]) $columns[] = $_uc . '.' . $u;
            }
            $rows = array();
            foreach ($jsonData as $jsonRow) {
                $rowMap = array();
                foreach ($keys as $i => $k) {
                    $u = strtoupper($k);
                    $v = _search_nested_value(isset($jsonRow[$k]) ? $jsonRow[$k] : '');
                    if ($qf[$i] !== 1) $rowMap[$u] = $v;
                    if ($qf[$i]) $rowMap[$_uc . '.' . $u] = $v;
                }
                $rows[] = $rowMap;
            }
            $sources[] = array('columns' => $columns, 'rows' => $rows);
            continue;
        }
        $columns = array();
        foreach ($keys as $k) {
            $columns[] = strtoupper($k);
        }

        $rows = array();
        foreach ($jsonData as $jsonRow) {
            $rowMap = array();
            foreach ($keys as $k) {
                $rowMap[strtoupper($k)] = _search_nested_value(isset($jsonRow[$k]) ? $jsonRow[$k] : '');
            }
            $rows[] = $rowMap;
        }

        $sources[] = array('columns' => $columns, 'rows' => $rows);
    }
    return $sources;
}
}

if (!function_exists('_search_get_cell_value')) {
function _search_get_cell_value($colName, $rowUpper, $kinds = null) {
    // (apibatch6 #34c) ...or, for a name past ASCII, as JavaScript upper-cases it (_search_ukey: the search's own rows);
    // a map keyed by strtoupper (the runner's _cf_get_cell_value) still finds it by that key
    $key = strtoupper($colName);
    if (!isset($rowUpper[$key]) && preg_match('/[\x80-\xff]/', (string)$colName)) $key = _search_ukey($colName);
    $raw = _search_decode_entities(isset($rowUpper[$key]) ? (string)$rowUpper[$key] : '');

    // Strip @@HTML prefix
    if (strpos($raw, '@@HTML') === 0) {
        $raw = substr($raw, 6);
    }

    // Strip HTML tags (the browser's /<[^>]*>/g: a "<" with no ">" after it stays) and trim
    if (strpos($raw, '<') !== false) {
        if ($kinds === null) $kinds = _search_journal_cols();
        if (!isset($kinds[$key])) $raw = preg_replace('/<[^>]*>/', '', $raw);
    } elseif ($raw === '' && isset($rowUpper[$key])) {
        if ($kinds === null) $kinds = _search_journal_cols();
        if (isset($kinds[$key]) && $kinds[$key] === 'toggle') return '0';
    }
    return _search_js_trim($raw);
}
}

if (!function_exists('_search_ukey')) {
function _search_ukey($s) {
    static $memo = array();
    $s = (string)$s;
    if (isset($memo[$s])) return $memo[$s];   // a row's keys, once per row: the hot path
    $u = (!preg_match('/[\x80-\xff]/', $s) || !function_exists('mb_strtoupper') || !preg_match('//u', $s)) ? strtoupper($s) : mb_strtoupper($s, 'UTF-8');
    if (count($memo) >= 5000) $memo = array();
    $memo[$s] = $u;
    return $u;
}
}

if (!function_exists('_search_shown_fn')) {
function _search_shown_fn() {
    return (isset($GLOBALS['pnbSearchShownFn']) && is_callable($GLOBALS['pnbSearchShownFn'])) ? $GLOBALS['pnbSearchShownFn'] : null;
}
}

if (!function_exists('_search_shown')) {
function _search_shown($fn, $colName, $cellText) {
    $raw = (string)$cellText;
    if ($raw === '') return null;
    try {
        $shown = call_user_func($fn, (string)$colName, $raw);
    } catch (\Throwable $e) {
        return null;
    }
    if ($shown === null || !is_scalar($shown) || is_bool($shown)) return null;
    $shown = (string)$shown;
    return ($shown !== $raw) ? $shown : null;
}
}

if (!function_exists('_search_no_keys')) {
function _search_no_keys($raw) {
    static $memo = array();
    $raw = (string)$raw;
    $p = strpos($raw, '@@JSON');
    if ($p === false) return $raw;
    if (isset($memo[$raw])) return $memo[$raw];
    $d = json_decode(substr($raw, $p + 6), true);
    if ($d !== null || json_last_error() === JSON_ERROR_NONE) {
        $vals = array();
        _search_no_keys_walk($d, $vals);
        $out = substr($raw, 0, $p) . implode(" \n ", $vals);
    } else {
        $out = preg_replace('/"(?:[^"\\\\]|\\\\.)*+"\s*:/', '', $raw);
        if ($out === null) $out = $raw;
    }
    if (count($memo) >= 200) $memo = array();   // a row's cells for the search's next term; nested cells are long
    $memo[$raw] = $out;
    return $out;
}
}

if (!function_exists('_search_no_keys_walk')) {
function _search_no_keys_walk($v, &$vals) {
    if ($v === null) return;
    if (is_array($v)) {
        foreach ($v as $item) _search_no_keys_walk($item, $vals);
        return;
    }
    $sv = _search_js_string($v);
    $vals[] = (strpos($sv, '@@JSON') !== false) ? _search_no_keys($sv) : $sv;
}
}

if (!function_exists('_search_regex_utf8')) {
function _search_regex_utf8($rx) {
    static $memo = array();
    if (!isset($memo[$rx])) {
        if (count($memo) >= 500) $memo = array();
        $memo[$rx] = (@preg_match($rx . 'u', '') === false) ? 0 : (preg_match('/[\x80-\xff]/', $rx) ? 2 : 1);
    }
    return $memo[$rx];
}
}

if (!function_exists('_search_nested_value')) {
function _search_nested_value($val) {
    // jsonsweep2 B11: a value that is not text reads as the page's String(v) reads it (_search_js_string): true / false
    // (they read '1' / ''), a list's items joined by ',' (it read 'Array', with a PHP warning per value), an object
    // '[object Object]', a float in its shortest round-trip form (3.14159265358979, not 3.1415926535898). Text and
    // whole numbers read as before.
    $s = ($val === null) ? '' : (is_string($val) ? $val : _search_js_string($val));
    if (strpos($s, '@@HTML') !== 0) {
        return $s;
    }
    return _search_js_trim(preg_replace('/<[^>]*>/', '', substr($s, 6)));
}
}

if (!function_exists('_search_js_string')) {
function _search_js_string($v) {
    if ($v === null) return '';
    if (is_string($v)) return $v;
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_int($v)) return ($v > 9007199254740992 || $v < -9007199254740992) ? _search_js_number((float)$v) : (string)$v;
    if (is_float($v)) return _search_js_number($v);
    if (is_array($v)) {
        if (!$v) return '';
        $i = 0;
        foreach ($v as $k => $unused) {
            if ($k !== $i++) return '[object Object]';
        }
        $out = array();
        foreach ($v as $item) $out[] = _search_js_string($item);
        return implode(',', $out);
    }
    return is_object($v) ? '[object Object]' : (string)$v;
}
}

if (!function_exists('_search_js_number')) {
function _search_js_number($f) {
    $f = (float)$f;
    if ($f == 0) return '0';
    if (is_nan($f)) return 'NaN';
    if (is_infinite($f)) return ($f > 0) ? 'Infinity' : '-Infinity';
    static $fast = null, $sp = false;
    if ($fast === null) {
        $p = (int)ini_get('precision');
        $fast = ($p === -1 || ($p >= 1 && $p <= 15));   // up to 15 digits: a cast that reads back is the shortest form
        $sp = ((int)ini_get('serialize_precision') === -1);
    }
    if ($fast) {
        $s = (string)$f;
        if ((float)$s === $f && strpbrk($s, 'EeN') === false) return $s;
    }
    $r = '';
    if ($sp) {
        $r = var_export($f, true);   // serialize_precision -1: the shortest round-trip digits, as JavaScript's
    } else {
        for ($d = 0; $d <= 16; $d++) {
            $r = sprintf('%.' . $d . 'e', $f);
            if ((float)$r === $f) break;
        }
    }
    if (!preg_match('/^(-?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/', $r, $m)) return (string)$f;
    $digits = $m[2] . (isset($m[3]) ? $m[3] : '');
    $n = strlen($m[2]) + ((isset($m[4]) && $m[4] !== '') ? (int)$m[4] : 0);   // the decimal point's place in $digits
    $lz = strlen($digits) - strlen(ltrim($digits, '0'));
    $digits = rtrim(substr($digits, $lz), '0');
    $n -= $lz;
    if ($digits === '') return '0';
    $k = strlen($digits);
    if ($k <= $n && $n <= 21) {
        $o = $digits . str_repeat('0', $n - $k);
    } elseif (0 < $n && $n <= 21) {
        $o = substr($digits, 0, $n) . '.' . substr($digits, $n);
    } elseif (-6 < $n && $n <= 0) {
        $o = '0.' . str_repeat('0', -$n) . $digits;
    } else {
        $e = $n - 1;
        $o = $digits[0] . ($k > 1 ? '.' . substr($digits, 1) : '') . 'e' . ($e >= 0 ? '+' : '-') . abs($e);
    }
    return $m[1] . $o;
}
}

if (!function_exists('_search_decode_entities')) {
function _search_decode_entities($s) {
    if (strpos($s, '&') === false) {
        return $s;
    }
    $out = preg_replace_callback('/&(amp|lt|gt|quot|apos|nbsp|#(\d+)|#x([0-9a-fA-F]+));/', '_search_decode_entity', $s);
    if ($out === null) {
        return $s;
    }
    // A surrogate came out as its 3 bytes (\xED\xA0-\xBF ..), which no real UTF-8
    // holds: join a high one to the low one right after it, then mark the halves left.
    if (strpos($out, "\xED") !== false) {
        $out = preg_replace_callback('/\xED([\xA0-\xAF])([\x80-\xBF])\xED([\xB0-\xBF])([\x80-\xBF])/', '_search_join_surrogates', $out);
        $out = preg_replace('/\xED[\xA0-\xBF][\x80-\xBF]/', "\xEF\xBF\xBD", $out);
    }
    return $out;
}
}

if (!function_exists('_search_decode_entity')) {
function _search_decode_entity($m) {
    static $named = array('amp' => '&', 'lt' => '<', 'gt' => '>', 'quot' => '"', 'apos' => "'", 'nbsp' => ' ');
    if (isset($m[3]) && $m[3] !== '') {
        $c = _search_js_char_code($m[3], 16);
    } elseif (isset($m[2]) && $m[2] !== '') {
        $c = _search_js_char_code($m[2], 10);
    } else {
        return $named[$m[1]];
    }
    if ($c < 0x80) return chr($c);
    if ($c < 0x800) return chr(0xC0 | ($c >> 6)) . chr(0x80 | ($c & 0x3F));
    return chr(0xE0 | ($c >> 12)) . chr(0x80 | (($c >> 6) & 0x3F)) . chr(0x80 | ($c & 0x3F));
}
}

if (!function_exists('_search_join_surrogates')) {
function _search_join_surrogates($m) {
    $cp = 0x10000 + ((((ord($m[1]) & 0x0F) << 6) | (ord($m[2]) & 0x3F)) << 10)
        + (((ord($m[3]) & 0x0F) << 6) | (ord($m[4]) & 0x3F));
    return chr(0xF0 | ($cp >> 18)) . chr(0x80 | (($cp >> 12) & 0x3F))
        . chr(0x80 | (($cp >> 6) & 0x3F)) . chr(0x80 | ($cp & 0x3F));
}
}

if (!function_exists('_search_js_char_code')) {
function _search_js_char_code($digits, $base) {
    $digits = ltrim($digits, '0');
    if ($base === 10) {
        if (strlen($digits) <= 15) return (int)$digits & 0xFFFF;
        $f = (float)$digits;   // strtod: correctly rounded, as parseInt is
        return is_finite($f) ? (int)fmod($f, 65536.0) : 0;
    }
    if (strlen($digits) <= 13) return (int)hexdec('0' . $digits) & 0xFFFF;
    $bits = '';
    foreach (str_split($digits) as $h) {
        $bits .= sprintf('%04b', hexdec($h));
    }
    $bits = ltrim($bits, '0');
    $k = strlen($bits) - 53;
    if ($k <= 0) return bindec($bits) & 0xFFFF;
    if ($k >= 16) return 0;
    $m = bindec(substr($bits, 0, 53));
    $rest = substr($bits, 53);
    if ($rest[0] === '1' && (($m & 1) || strpos($rest, '1', 1) !== false)) $m++;
    return ($m << $k) & 0xFFFF;
}
}

if (!function_exists('_search_js_trim')) {
function _search_js_trim($s) {
    $s = trim($s, " \t\n\r\x0B\x0C");
    if ($s === '' || (ord($s[0]) < 0xC2 && ord(substr($s, -1)) < 0x80)) {
        return $s;
    }
    $ws = '[\x{0009}-\x{000D}\x{0020}\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]';
    $t = preg_replace('/^' . $ws . '+|' . $ws . '+$/u', '', $s);
    return ($t === null) ? $s : $t;
}
}

if (!function_exists('penumbra_fold')) {
function penumbra_fold($s) {
    static $map = null;
    $s = strtolower((string)$s);
    if (!preg_match('/[\x80-\xff]/', $s)) return $s;
    if ($map === null) {
        $map = array();
        $ch = preg_split('//u', "\u{c0}a\u{c1}a\u{c2}a\u{c3}a\u{c4}a\u{c5}a\u{c6}\u{e6}\u{c7}c\u{c8}e\u{c9}e\u{ca}e\u{cb}e\u{cc}i\u{cd}i\u{ce}i\u{cf}i\u{d0}d\u{d1}n\u{d2}o\u{d3}o\u{d4}o\u{d5}o\u{d6}o\u{d8}o\u{d9}u\u{da}u\u{db}u\u{dc}u\u{dd}y\u{de}\u{fe}\u{e0}a\u{e1}a\u{e2}a\u{e3}a\u{e4}a\u{e5}a\u{e7}c\u{e8}e\u{e9}e\u{ea}e\u{eb}e\u{ec}i\u{ed}i\u{ee}i\u{ef}i\u{f0}d\u{f1}n\u{f2}o\u{f3}o\u{f4}o\u{f5}o\u{f6}o\u{f8}o\u{f9}u\u{fa}u\u{fb}u\u{fc}u\u{fd}y\u{ff}y\u{100}a\u{101}a\u{102}a\u{103}a\u{104}a\u{105}a\u{106}c\u{107}c\u{108}c\u{109}c\u{10a}c\u{10b}c\u{10c}c\u{10d}c\u{10e}d\u{10f}d\u{110}d\u{111}d\u{112}e\u{113}e\u{114}e\u{115}e\u{116}e\u{117}e\u{118}e\u{119}e\u{11a}e\u{11b}e\u{11c}g\u{11d}g\u{11e}g\u{11f}g\u{120}g\u{121}g\u{122}g\u{123}g\u{124}h\u{125}h\u{126}h\u{127}h\u{128}i\u{129}i\u{12a}i\u{12b}i\u{12c}i\u{12d}i\u{12e}i\u{12f}i\u{131}i\u{132}\u{133}\u{134}j\u{135}j\u{136}k\u{137}k\u{139}l\u{13a}l\u{13b}l\u{13c}l\u{13d}l\u{13e}l\u{13f}\u{140}\u{141}l\u{142}l\u{143}n\u{144}n\u{145}n\u{146}n\u{147}n\u{148}n\u{14a}\u{14b}\u{14c}o\u{14d}o\u{14e}o\u{14f}o\u{150}o\u{151}o\u{152}\u{153}\u{154}r\u{155}r\u{156}r\u{157}r\u{158}r\u{159}r\u{15a}s\u{15b}s\u{15c}s\u{15d}s\u{15e}s\u{15f}s\u{160}s\u{161}s\u{162}t\u{163}t\u{164}t\u{165}t\u{166}t\u{167}t\u{168}u\u{169}u\u{16a}u\u{16b}u\u{16c}u\u{16d}u\u{16e}u\u{16f}u\u{170}u\u{171}u\u{172}u\u{173}u\u{174}w\u{175}w\u{176}y\u{177}y\u{178}y\u{179}z\u{17a}z\u{17b}z\u{17c}z\u{17d}z\u{17e}z\u{181}\u{253}\u{182}\u{183}\u{184}\u{185}\u{186}\u{254}\u{187}\u{188}\u{189}\u{256}\u{18a}\u{257}\u{18b}\u{18c}\u{18e}\u{1dd}\u{18f}\u{259}\u{190}\u{25b}\u{191}\u{192}\u{193}\u{260}\u{194}\u{263}\u{196}\u{269}\u{197}\u{268}\u{198}\u{199}\u{19c}\u{26f}\u{19d}\u{272}\u{19f}\u{275}\u{1a0}o\u{1a1}o\u{1a2}\u{1a3}\u{1a4}\u{1a5}\u{1a6}\u{280}\u{1a7}\u{1a8}\u{1a9}\u{283}\u{1ac}\u{1ad}\u{1ae}\u{288}\u{1af}u\u{1b0}u\u{1b1}\u{28a}\u{1b2}\u{28b}\u{1b3}\u{1b4}\u{1b5}\u{1b6}\u{1b7}\u{292}\u{1b8}\u{1b9}\u{1bc}\u{1bd}\u{1c4}\u{1c6}\u{1c5}\u{1c6}\u{1c7}\u{1c9}\u{1c8}\u{1c9}\u{1ca}\u{1cc}\u{1cb}\u{1cc}\u{1cd}a\u{1ce}a\u{1cf}i\u{1d0}i\u{1d1}o\u{1d2}o\u{1d3}u\u{1d4}u\u{1d5}u\u{1d6}u\u{1d7}u\u{1d8}u\u{1d9}u\u{1da}u\u{1db}u\u{1dc}u\u{1de}a\u{1df}a\u{1e0}a\u{1e1}a\u{1e2}\u{e6}\u{1e3}\u{e6}\u{1e4}\u{1e5}\u{1e6}g\u{1e7}g\u{1e8}k\u{1e9}k\u{1ea}o\u{1eb}o\u{1ec}o\u{1ed}o\u{1ee}\u{292}\u{1ef}\u{292}\u{1f0}j\u{1f1}\u{1f3}\u{1f2}\u{1f3}\u{1f4}g\u{1f5}g\u{1f6}\u{195}\u{1f7}\u{1bf}\u{1f8}n\u{1f9}n\u{1fa}a\u{1fb}a\u{1fc}\u{e6}\u{1fd}\u{e6}\u{1fe}o\u{1ff}o\u{200}a\u{201}a\u{202}a\u{203}a\u{204}e\u{205}e\u{206}e\u{207}e\u{208}i\u{209}i\u{20a}i\u{20b}i\u{20c}o\u{20d}o\u{20e}o\u{20f}o\u{210}r\u{211}r\u{212}r\u{213}r\u{214}u\u{215}u\u{216}u\u{217}u\u{218}s\u{219}s\u{21a}t\u{21b}t\u{21c}\u{21d}\u{21e}h\u{21f}h\u{220}\u{19e}\u{222}\u{223}\u{224}\u{225}\u{226}a\u{227}a\u{228}e\u{229}e\u{22a}o\u{22b}o\u{22c}o\u{22d}o\u{22e}o\u{22f}o\u{230}o\u{231}o\u{232}y\u{233}y\u{23a}\u{2c65}\u{23b}\u{23c}\u{23d}\u{19a}\u{23e}\u{2c66}\u{241}\u{242}\u{243}\u{180}\u{244}\u{289}\u{245}\u{28c}\u{246}\u{247}\u{248}\u{249}\u{24a}\u{24b}\u{24c}\u{24d}\u{24e}\u{24f}\u{1e00}a\u{1e01}a\u{1e02}b\u{1e03}b\u{1e04}b\u{1e05}b\u{1e06}b\u{1e07}b\u{1e08}c\u{1e09}c\u{1e0a}d\u{1e0b}d\u{1e0c}d\u{1e0d}d\u{1e0e}d\u{1e0f}d\u{1e10}d\u{1e11}d\u{1e12}d\u{1e13}d\u{1e14}e\u{1e15}e\u{1e16}e\u{1e17}e\u{1e18}e\u{1e19}e\u{1e1a}e\u{1e1b}e\u{1e1c}e\u{1e1d}e\u{1e1e}f\u{1e1f}f\u{1e20}g\u{1e21}g\u{1e22}h\u{1e23}h\u{1e24}h\u{1e25}h\u{1e26}h\u{1e27}h\u{1e28}h\u{1e29}h\u{1e2a}h\u{1e2b}h\u{1e2c}i\u{1e2d}i\u{1e2e}i\u{1e2f}i\u{1e30}k\u{1e31}k\u{1e32}k\u{1e33}k\u{1e34}k\u{1e35}k\u{1e36}l\u{1e37}l\u{1e38}l\u{1e39}l\u{1e3a}l\u{1e3b}l\u{1e3c}l\u{1e3d}l\u{1e3e}m\u{1e3f}m\u{1e40}m\u{1e41}m\u{1e42}m\u{1e43}m\u{1e44}n\u{1e45}n\u{1e46}n\u{1e47}n\u{1e48}n\u{1e49}n\u{1e4a}n\u{1e4b}n\u{1e4c}o\u{1e4d}o\u{1e4e}o\u{1e4f}o\u{1e50}o\u{1e51}o\u{1e52}o\u{1e53}o\u{1e54}p\u{1e55}p\u{1e56}p\u{1e57}p\u{1e58}r\u{1e59}r\u{1e5a}r\u{1e5b}r\u{1e5c}r\u{1e5d}r\u{1e5e}r\u{1e5f}r\u{1e60}s\u{1e61}s\u{1e62}s\u{1e63}s\u{1e64}s\u{1e65}s\u{1e66}s\u{1e67}s\u{1e68}s\u{1e69}s\u{1e6a}t\u{1e6b}t\u{1e6c}t\u{1e6d}t\u{1e6e}t\u{1e6f}t\u{1e70}t\u{1e71}t\u{1e72}u\u{1e73}u\u{1e74}u\u{1e75}u\u{1e76}u\u{1e77}u\u{1e78}u\u{1e79}u\u{1e7a}u\u{1e7b}u\u{1e7c}v\u{1e7d}v\u{1e7e}v\u{1e7f}v\u{1e80}w\u{1e81}w\u{1e82}w\u{1e83}w\u{1e84}w\u{1e85}w\u{1e86}w\u{1e87}w\u{1e88}w\u{1e89}w\u{1e8a}x\u{1e8b}x\u{1e8c}x\u{1e8d}x\u{1e8e}y\u{1e8f}y\u{1e90}z\u{1e91}z\u{1e92}z\u{1e93}z\u{1e94}z\u{1e95}z\u{1e96}h\u{1e97}t\u{1e98}w\u{1e99}y\u{1e9b}\u{17f}\u{1e9e}\u{df}\u{1ea0}a\u{1ea1}a\u{1ea2}a\u{1ea3}a\u{1ea4}a\u{1ea5}a\u{1ea6}a\u{1ea7}a\u{1ea8}a\u{1ea9}a\u{1eaa}a\u{1eab}a\u{1eac}a\u{1ead}a\u{1eae}a\u{1eaf}a\u{1eb0}a\u{1eb1}a\u{1eb2}a\u{1eb3}a\u{1eb4}a\u{1eb5}a\u{1eb6}a\u{1eb7}a\u{1eb8}e\u{1eb9}e\u{1eba}e\u{1ebb}e\u{1ebc}e\u{1ebd}e\u{1ebe}e\u{1ebf}e\u{1ec0}e\u{1ec1}e\u{1ec2}e\u{1ec3}e\u{1ec4}e\u{1ec5}e\u{1ec6}e\u{1ec7}e\u{1ec8}i\u{1ec9}i\u{1eca}i\u{1ecb}i\u{1ecc}o\u{1ecd}o\u{1ece}o\u{1ecf}o\u{1ed0}o\u{1ed1}o\u{1ed2}o\u{1ed3}o\u{1ed4}o\u{1ed5}o\u{1ed6}o\u{1ed7}o\u{1ed8}o\u{1ed9}o\u{1eda}o\u{1edb}o\u{1edc}o\u{1edd}o\u{1ede}o\u{1edf}o\u{1ee0}o\u{1ee1}o\u{1ee2}o\u{1ee3}o\u{1ee4}u\u{1ee5}u\u{1ee6}u\u{1ee7}u\u{1ee8}u\u{1ee9}u\u{1eea}u\u{1eeb}u\u{1eec}u\u{1eed}u\u{1eee}u\u{1eef}u\u{1ef0}u\u{1ef1}u\u{1ef2}y\u{1ef3}y\u{1ef4}y\u{1ef5}y\u{1ef6}y\u{1ef7}y\u{1ef8}y\u{1ef9}y\u{1efa}\u{1efb}\u{1efc}\u{1efd}\u{1efe}\u{1eff}\u{374}\u{2b9}\u{386}\u{3b1}\u{388}\u{3b5}\u{389}\u{3b7}\u{38a}\u{3b9}\u{38c}\u{3bf}\u{38e}\u{3c5}\u{38f}\u{3c9}\u{390}\u{3b9}\u{3aa}\u{3b9}\u{3ab}\u{3c5}\u{3ac}\u{3b1}\u{3ad}\u{3b5}\u{3ae}\u{3b7}\u{3af}\u{3b9}\u{3b0}\u{3c5}\u{3ca}\u{3b9}\u{3cb}\u{3c5}\u{3cc}\u{3bf}\u{3cd}\u{3c5}\u{3ce}\u{3c9}\u{3d3}\u{3d2}\u{3d4}\u{3d2}\u{1f00}\u{3b1}\u{1f01}\u{3b1}\u{1f02}\u{3b1}\u{1f03}\u{3b1}\u{1f04}\u{3b1}\u{1f05}\u{3b1}\u{1f06}\u{3b1}\u{1f07}\u{3b1}\u{1f08}\u{3b1}\u{1f09}\u{3b1}\u{1f0a}\u{3b1}\u{1f0b}\u{3b1}\u{1f0c}\u{3b1}\u{1f0d}\u{3b1}\u{1f0e}\u{3b1}\u{1f0f}\u{3b1}\u{1f10}\u{3b5}\u{1f11}\u{3b5}\u{1f12}\u{3b5}\u{1f13}\u{3b5}\u{1f14}\u{3b5}\u{1f15}\u{3b5}\u{1f18}\u{3b5}\u{1f19}\u{3b5}\u{1f1a}\u{3b5}\u{1f1b}\u{3b5}\u{1f1c}\u{3b5}\u{1f1d}\u{3b5}\u{1f20}\u{3b7}\u{1f21}\u{3b7}\u{1f22}\u{3b7}\u{1f23}\u{3b7}\u{1f24}\u{3b7}\u{1f25}\u{3b7}\u{1f26}\u{3b7}\u{1f27}\u{3b7}\u{1f28}\u{3b7}\u{1f29}\u{3b7}\u{1f2a}\u{3b7}\u{1f2b}\u{3b7}\u{1f2c}\u{3b7}\u{1f2d}\u{3b7}\u{1f2e}\u{3b7}\u{1f2f}\u{3b7}\u{1f30}\u{3b9}\u{1f31}\u{3b9}\u{1f32}\u{3b9}\u{1f33}\u{3b9}\u{1f34}\u{3b9}\u{1f35}\u{3b9}\u{1f36}\u{3b9}\u{1f37}\u{3b9}\u{1f38}\u{3b9}\u{1f39}\u{3b9}\u{1f3a}\u{3b9}\u{1f3b}\u{3b9}\u{1f3c}\u{3b9}\u{1f3d}\u{3b9}\u{1f3e}\u{3b9}\u{1f3f}\u{3b9}\u{1f40}\u{3bf}\u{1f41}\u{3bf}\u{1f42}\u{3bf}\u{1f43}\u{3bf}\u{1f44}\u{3bf}\u{1f45}\u{3bf}\u{1f48}\u{3bf}\u{1f49}\u{3bf}\u{1f4a}\u{3bf}\u{1f4b}\u{3bf}\u{1f4c}\u{3bf}\u{1f4d}\u{3bf}\u{1f50}\u{3c5}\u{1f51}\u{3c5}\u{1f52}\u{3c5}\u{1f53}\u{3c5}\u{1f54}\u{3c5}\u{1f55}\u{3c5}\u{1f56}\u{3c5}\u{1f57}\u{3c5}\u{1f59}\u{3c5}\u{1f5b}\u{3c5}\u{1f5d}\u{3c5}\u{1f5f}\u{3c5}\u{1f60}\u{3c9}\u{1f61}\u{3c9}\u{1f62}\u{3c9}\u{1f63}\u{3c9}\u{1f64}\u{3c9}\u{1f65}\u{3c9}\u{1f66}\u{3c9}\u{1f67}\u{3c9}\u{1f68}\u{3c9}\u{1f69}\u{3c9}\u{1f6a}\u{3c9}\u{1f6b}\u{3c9}\u{1f6c}\u{3c9}\u{1f6d}\u{3c9}\u{1f6e}\u{3c9}\u{1f6f}\u{3c9}\u{1f70}\u{3b1}\u{1f71}\u{3b1}\u{1f72}\u{3b5}\u{1f73}\u{3b5}\u{1f74}\u{3b7}\u{1f75}\u{3b7}\u{1f76}\u{3b9}\u{1f77}\u{3b9}\u{1f78}\u{3bf}\u{1f79}\u{3bf}\u{1f7a}\u{3c5}\u{1f7b}\u{3c5}\u{1f7c}\u{3c9}\u{1f7d}\u{3c9}\u{1f80}\u{3b1}\u{1f81}\u{3b1}\u{1f82}\u{3b1}\u{1f83}\u{3b1}\u{1f84}\u{3b1}\u{1f85}\u{3b1}\u{1f86}\u{3b1}\u{1f87}\u{3b1}\u{1f88}\u{3b1}\u{1f89}\u{3b1}\u{1f8a}\u{3b1}\u{1f8b}\u{3b1}\u{1f8c}\u{3b1}\u{1f8d}\u{3b1}\u{1f8e}\u{3b1}\u{1f8f}\u{3b1}\u{1f90}\u{3b7}\u{1f91}\u{3b7}\u{1f92}\u{3b7}\u{1f93}\u{3b7}\u{1f94}\u{3b7}\u{1f95}\u{3b7}\u{1f96}\u{3b7}\u{1f97}\u{3b7}\u{1f98}\u{3b7}\u{1f99}\u{3b7}\u{1f9a}\u{3b7}\u{1f9b}\u{3b7}\u{1f9c}\u{3b7}\u{1f9d}\u{3b7}\u{1f9e}\u{3b7}\u{1f9f}\u{3b7}\u{1fa0}\u{3c9}\u{1fa1}\u{3c9}\u{1fa2}\u{3c9}\u{1fa3}\u{3c9}\u{1fa4}\u{3c9}\u{1fa5}\u{3c9}\u{1fa6}\u{3c9}\u{1fa7}\u{3c9}\u{1fa8}\u{3c9}\u{1fa9}\u{3c9}\u{1faa}\u{3c9}\u{1fab}\u{3c9}\u{1fac}\u{3c9}\u{1fad}\u{3c9}\u{1fae}\u{3c9}\u{1faf}\u{3c9}\u{1fb0}\u{3b1}\u{1fb1}\u{3b1}\u{1fb2}\u{3b1}\u{1fb3}\u{3b1}\u{1fb4}\u{3b1}\u{1fb6}\u{3b1}\u{1fb7}\u{3b1}\u{1fb8}\u{3b1}\u{1fb9}\u{3b1}\u{1fba}\u{3b1}\u{1fbb}\u{3b1}\u{1fbc}\u{3b1}\u{1fbe}\u{3b9}\u{1fc2}\u{3b7}\u{1fc3}\u{3b7}\u{1fc4}\u{3b7}\u{1fc6}\u{3b7}\u{1fc7}\u{3b7}\u{1fc8}\u{3b5}\u{1fc9}\u{3b5}\u{1fca}\u{3b7}\u{1fcb}\u{3b7}\u{1fcc}\u{3b7}\u{1fd0}\u{3b9}\u{1fd1}\u{3b9}\u{1fd2}\u{3b9}\u{1fd3}\u{3b9}\u{1fd6}\u{3b9}\u{1fd7}\u{3b9}\u{1fd8}\u{3b9}\u{1fd9}\u{3b9}\u{1fda}\u{3b9}\u{1fdb}\u{3b9}\u{1fe0}\u{3c5}\u{1fe1}\u{3c5}\u{1fe2}\u{3c5}\u{1fe3}\u{3c5}\u{1fe4}\u{3c1}\u{1fe5}\u{3c1}\u{1fe6}\u{3c5}\u{1fe7}\u{3c5}\u{1fe8}\u{3c5}\u{1fe9}\u{3c5}\u{1fea}\u{3c5}\u{1feb}\u{3c5}\u{1fec}\u{3c1}\u{1ff2}\u{3c9}\u{1ff3}\u{3c9}\u{1ff4}\u{3c9}\u{1ff6}\u{3c9}\u{1ff7}\u{3c9}\u{1ff8}\u{3bf}\u{1ff9}\u{3bf}\u{1ffa}\u{3c9}\u{1ffb}\u{3c9}\u{1ffc}\u{3c9}\u{400}\u{435}\u{401}\u{435}\u{403}\u{433}\u{407}\u{456}\u{40c}\u{43a}\u{40d}\u{438}\u{40e}\u{443}\u{419}\u{438}\u{439}\u{438}\u{450}\u{435}\u{451}\u{435}\u{453}\u{433}\u{457}\u{456}\u{45c}\u{43a}\u{45d}\u{438}\u{45e}\u{443}\u{476}\u{475}\u{477}\u{475}\u{4c1}\u{436}\u{4c2}\u{436}\u{4d0}\u{430}\u{4d1}\u{430}\u{4d2}\u{430}\u{4d3}\u{430}\u{4d6}\u{435}\u{4d7}\u{435}\u{4da}\u{4d9}\u{4db}\u{4d9}\u{4dc}\u{436}\u{4dd}\u{436}\u{4de}\u{437}\u{4df}\u{437}\u{4e2}\u{438}\u{4e3}\u{438}\u{4e4}\u{438}\u{4e5}\u{438}\u{4e6}\u{43e}\u{4e7}\u{43e}\u{4ea}\u{4e9}\u{4eb}\u{4e9}\u{4ec}\u{44d}\u{4ed}\u{44d}\u{4ee}\u{443}\u{4ef}\u{443}\u{4f0}\u{443}\u{4f1}\u{443}\u{4f2}\u{443}\u{4f3}\u{443}\u{4f4}\u{447}\u{4f5}\u{447}\u{4f8}\u{44b}\u{4f9}\u{44b}", -1, PREG_SPLIT_NO_EMPTY);
        for ($i = 0; $i + 1 < count($ch); $i += 2) $map[$ch[$i]] = $ch[$i + 1];
        for ($c = 0x300; $c <= 0x36f; $c++) $map[chr(0xC0 | ($c >> 6)) . chr(0x80 | ($c & 0x3F))] = '';
    }
    if (function_exists('mb_strtolower') && preg_match('//u', $s)) $s = mb_strtolower($s, 'UTF-8');
    return preg_replace_callback('/[\xc0-\xff][\x80-\xbf]*/', function ($m) use ($map) {
        return isset($map[$m[0]]) ? $map[$m[0]] : $m[0];
    }, $s);
}
}

if (!function_exists('penumbra_fold_upper')) {
function penumbra_fold_upper($w) {
    $f = penumbra_fold($w);
    if (!preg_match('/[\x80-\xff]/', $f) || !function_exists('mb_strtoupper') || !preg_match('//u', $f)) return strtoupper($f);
    return implode("\u{df}", array_map(function ($p) { return mb_strtoupper($p, 'UTF-8'); }, explode("\u{df}", $f)));
}
}

if (!function_exists('penumbra_fold_like_sql')) {
function penumbra_fold_like_sql($expr, $ph, $isMssql = false) {
    if ($isMssql) return 'CAST(' . $expr . ' AS NVARCHAR(4000)) COLLATE Latin1_General_CI_AI LIKE ' . $ph;
    return 'UPPER(' . $expr . ') LIKE ' . $ph;
}
}

if (!function_exists('_search_letters')) {
function _search_letters($s) {
    if (preg_match('/[\x80-\xff]/', $s)) {
        $t = preg_replace('/(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\x{FE00}-\x{FE0F}\x{E0100}-\x{E01EF}])+/u', '', $s);
        if ($t !== null) return $t;
    }
    return preg_replace('/[^a-z0-9]+/', '', $s);
}
}

if (!function_exists('_search_same_letters')) {
function _search_same_letters($cell, $search) {
    static $last = null, $want = '';
    if ($last !== $search) { $last = $search; $want = _search_letters($search); }   // one search value over many cells
    return $want !== '' && $cell !== '' && _search_letters($cell) === $want;
}
}

if (!function_exists('php_test_search_condition')) {
function php_test_search_condition($op, $searchValue, $cellText, $row = null, $columns = null, $globalTerm = false) {
    // 1. Strip quotes from searchValue
    // (apibatch6 #34a) ONE matched pair wrapping the trimmed value, as the page's _epqPrep (main.js,
    // stripWrappingQuotePair): a lone quote is part of the value - `contains 12"` is 12 inches, not "12", which
    // also kept "12 inch". The value is not trimmed again inside the pair (the page's is not): " 6" is no number.
    // Worked out once per distinct value (as the page's _epqPrep), not once per cell.
    static $_cvMemo = array();
    $searchValue = (string)$searchValue;
    if (isset($_cvMemo[$searchValue])) {
        $compareValue = $_cvMemo[$searchValue];
    } else {
        $compareValue = _search_js_trim($searchValue);
        $_cvl = strlen($compareValue);
        if ($_cvl >= 2 && ($compareValue[0] === '"' || $compareValue[0] === "'") && $compareValue[$_cvl - 1] === $compareValue[0]) {
            $compareValue = substr($compareValue, 1, -1);
        }
        if (count($_cvMemo) >= 500) $_cvMemo = array();
        $_cvMemo[$searchValue] = $compareValue;
    }

    // 2. Resolve {COLUMN} placeholders
    if (preg_match('/^\\{([^}]+)\\}$/', $compareValue, $phMatch)) {
        if ($row !== null) {
            $rowUpper = array();
            foreach ($row as $k => $v) {
                $rowUpper[_search_ukey($k)] = $v;
            }
            // Same brace strip as a column name: spaces / quotes inside the braces are dropped.
            $compareValue = _search_get_cell_value(preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $phMatch[0]), $rowUpper);
        }
    }

    // 3. Empty check
    if (strtolower($compareValue) === 'empty') {
        return ($op === '=') ? ($cellText === '') : ($cellText !== '');
    }

    // 4. Exact match: //pattern// (literal, not regex - escape metacharacters)
    if (substr($compareValue, 0, 2) === '//' && substr($compareValue, -2) === '//') {
        // (accentfold) the value folded; the cell as it is, then folded when it has a character past ASCII
        // (apibatch6 #13) a space in the value is any run of white space in the cell, as on the page (main.js, mlfilter:
        // a line break cannot be typed into the search box): NAME = //john smith// kept "John  Smith" and a name on two
        // lines there and dropped them here. JavaScript's \s, as bytes: ASCII white space, NBSP and the Unicode spaces.
        // D: "$" is the end only, as JavaScript's (PCRE's "$" also took a last line break).
        static $_exMemo = array();   // once per distinct value
        if (isset($_exMemo[$compareValue])) {
            $pattern = $_exMemo[$compareValue];
        } else {
            $pattern = implode('(?:\s|\xC2\xA0|\xE1\x9A\x80|\xE2\x80[\x80-\x8A\xA8\xA9\xAF]|\xE2\x81\x9F|\xE3\x80\x80|\xEF\xBB\xBF)+',
                preg_split('/ +/', preg_quote(penumbra_fold(substr($compareValue, 2, -2)), '/')));
            if (count($_exMemo) >= 500) $_exMemo = array();
            $_exMemo[$compareValue] = $pattern;
        }
        // Anchored match, case-insensitive
        $result = @preg_match('/^' . $pattern . '$/iD', $cellText);
        if ($result === 0 && preg_match('/[\x80-\xff]/', $cellText)) $result = @preg_match('/^' . $pattern . '$/iD', penumbra_fold($cellText));
        if ($result === false) return false; // safety fallback
        $matched = ($result === 1);
        return ($op === '!=' || $op === '<>') ? !$matched : $matched;
    }

    // 5. Free regex: /pattern/ or !/ operator
    // (apibatch6 #34d) /pattern/ only when a closing slash follows: an unclosed "/home" is text (a path), on the page
    // too (main.js _epqPrepOf isSlash) - here it was the pattern "home", there an empty one that every row passed.
    if ($op === '!/' || (substr($compareValue, 0, 1) === '/' && strrpos($compareValue, '/') > 0)) {
        if ($op === '!/') {
            $pattern = $compareValue;
            $flags = 'i';
        } else {
            // Extract pattern between slashes, check for trailing flag
            $lastSlash = strrpos($compareValue, '/');
            if ($lastSlash > 0) {
                $pattern = substr($compareValue, 1, $lastSlash - 1);
                $trailingFlag = substr($compareValue, $lastSlash + 1);
                // Case-sensitive if ends with uppercase I
                $flags = ($trailingFlag === 'I') ? '' : 'i';
            } else {
                $pattern = substr($compareValue, 1);
                $flags = 'i';
            }
        }

        // A "/" inside the pattern is fine to the browser's RegExp; escape it for the
        // PHP delimiter (as _cf_test_condition does) or `COL !/ a/b` never compiles.
        // (apibatch4 #7) a pattern that cannot be used is NAMED for the caller ($GLOBALS['pnbSearchBadRegex']; index.php's
        // ?json=1 answers 400 with it): it matched nothing, silently. Over 500 characters is not tried at all.
        // (apibatch5 #8) ...where the caller asks for the cap ($GLOBALS['pnbSearchRegexCap'], set by index.php around the
        // API's searches). It applied to every caller: a scheduled filter or a subscription rule with a long alternation
        // (a recipient's unit list, {OUCS6D}) silently kept no row.
        if (!empty($GLOBALS['pnbSearchRegexCap']) && strlen($pattern) > 500) {
            $GLOBALS['pnbSearchBadRegex'] = 'longer than 500 characters';
            return false;
        }
        // (apibatch5 #12) The pattern runs on characters, as the page's does: on bytes "." was half of an accented
        // letter (/^jos. alvarez$/ missed "José Alvarez") and /josé/ did not ignore the case of the é. The "u" modifier
        // when the pattern or the cell has a letter past ASCII and the pattern compiles so; the byte run, as before,
        // whenever that run cannot be made (a cell or a pattern that is not UTF-8): encoding never fails a search.
        $rx = '/' . str_replace('/', '\\/', $pattern) . '/' . $flags;
        $rxU = _search_regex_utf8($rx);
        $result = ($rxU === 2 || ($rxU === 1 && preg_match('/[\x80-\xff]/', $cellText))) ? @preg_match($rx . 'u', $cellText) : false;
        if ($result === false) $result = @preg_match($rx, $cellText);
        if ($result === false) {
            $GLOBALS['pnbSearchBadRegex'] = (preg_last_error() === PREG_BACKTRACK_LIMIT_ERROR || preg_last_error() === PREG_RECURSION_LIMIT_ERROR || preg_last_error() === PREG_JIT_STACKLIMIT_ERROR)
                ? 'too costly to run: ' . substr($pattern, 0, 60) : 'not a valid pattern: ' . substr($pattern, 0, 60);
            return false; // invalid regex
        }
        $matched = ($result === 1);
        return ($op === '!=' || $op === '<>' || $op === '!/') ? !$matched : $matched;
    }

    // 6. Numeric comparison
    // Strict numeric check: only treat as number if it looks purely numeric/currency/percentage
    // Uses same regex as JS isNumericStr: proper thousands formatting required

    // 6a. Range/list logic FIRST (e.g., "1-5" or "1,5,10")
    // Only if compareValue contains comma or dash but is NOT itself a standalone number
    $isRangeCandidate = !_search_is_numeric_str($compareValue)
        && (strpos($compareValue, ',') !== false || strpos($compareValue, '-') !== false);

    // (apibatch5 #2) Not for a bare term ($globalTerm): "5-31234" or "2019-2021" typed alone is text, as on the page
    // (main.js, barerange) - it kept every row whose row number or any numeric cell fell between the two numbers.
    // A range still reads on a column that is named (FY = 2019-2021, # 1-200).
    if (!$globalTerm && _search_is_numeric_str($cellText) && $isRangeCandidate) {
        // Ensure compareValue contains only valid range chars
        if (preg_match('/^[\\d,\\-\\.\\$%\\s]+$/', $compareValue)) {
            $cellNum = (float)preg_replace('/[\\$,%]/', '', $cellText);
            if (!is_nan($cellNum)) {
                $isInList = _search_num_in_range_list($cellNum, $compareValue);
                if ($op === '=' || $op === 'contains') return $isInList;
                if ($op === '!=' || $op === '<>') return !$isInList;
            }
        }
    }

    // 6b. Standard numeric comparison
    if (_search_is_numeric_str($cellText) && _search_is_numeric_str($compareValue)) {
        $cellNum = (float)preg_replace('/[\\$,%]/', '', $cellText);
        $searchNum = (float)preg_replace('/[\\$,%]/', '', $compareValue);

        if (!is_nan($cellNum) && !is_nan($searchNum)) {
            switch ($op) {
                case '=':       return $cellNum == $searchNum;
                case '!=':      return $cellNum != $searchNum;
                case '>':       return $cellNum > $searchNum;
                case '<':       return $cellNum < $searchNum;
                case '>=':      return $cellNum >= $searchNum;
                case '<=':      return $cellNum <= $searchNum;
                // No 'contains' here: the browser's numeric switch has none, so
                // `AMT contains 5` falls through to the TEXT test ('$1,234.56' holds a 5).
                // This used to answer numeric equality (false there).
            }
        }
    }

    // 6c. Accounting-format fallback (the browser's and _cf_test_condition's branch): if
    // either side is a parenthesized accounting negative, compare numerically - '(5)' is
    // -5. Without it '(5)' reached the text branch, where the slug match made it EQUAL 5.
    if (preg_match('/^\([\d,.\$%]+\)$/', trim($cellText)) || preg_match('/^\([\d,.\$%]+\)$/', $compareValue)) {
        $acctCell = _search_parse_num($cellText);
        $acctSearch = _search_parse_num($compareValue);
        if ($acctCell !== false && $acctSearch !== false) {
            switch ($op) {
                case '=':  return $acctCell == $acctSearch;
                case '!=': return $acctCell != $acctSearch;
                case '>':  return $acctCell > $acctSearch;
                case '<':  return $acctCell < $acctSearch;
                case '>=': return $acctCell >= $acctSearch;
                case '<=': return $acctCell <= $acctSearch;
            }
        }
    }

    // 7. Date comparison (skip for 'contains' - date comparison only for =, !=, >, <, >=, <=).
    // The browser's parseSearchDate: a strict parse of the search value, else a KEYWORD
    // date (TODAY / NOW / SYSDATE +-N - search deliberately has no English phrases, see
    // _sr_resolve_keyword_date); the cell side stays strict. Both sides floor to the
    // SEARCH value's granularity, so "> 2024" means after the year 2024 and "= 2025-02"
    // any day in that month (moment's isAfter / isSame with a unit).
    if ($op !== 'contains') {
        $searchDate = _search_parse_date($compareValue);
        if ($searchDate === false) {
            $relResolved = _sr_resolve_keyword_date($compareValue);
            if ($relResolved !== null) $searchDate = _search_parse_date($relResolved);
        }
        if ($searchDate !== false) {
            $cellDate = _search_parse_date($cellText);
            if ($cellDate !== false) {
                $g  = $searchDate['gran'];
                $cv = _search_date_floor($cellDate['ts'], $g);
                $sv = _search_date_floor($searchDate['ts'], $g);
                switch ($op) {
                    case '=':  return $cv === $sv;
                    case '!=': return $cv !== $sv;
                    case '>':  return $cv >  $sv;
                    case '<':  return $cv <  $sv;
                    case '>=': return $cv >= $sv;
                    case '<=': return $cv <= $sv;
                }
            }
        }
    }

    // 8. Text comparison
    // (accentfold) accents ignored, as the page does (penumbra_fold)
    $cleanCell = penumbra_fold(trim($cellText));
    $cleanSearch = penumbra_fold(trim($compareValue));

    if ($op === 'contains') {
        return ($cleanSearch === '') ? true : (strpos($cleanCell, $cleanSearch) !== false);
    }
    if ($op === '=') {
        if ($cleanCell === $cleanSearch) return true;
        // Slugify fallback: strip non-alphanumeric, compare
        return _search_same_letters($cleanCell, $cleanSearch);
    }
    if ($op === '!=') {
        return $cleanCell !== $cleanSearch;
    }

    return false;
}
}

if (!function_exists('_search_is_numeric_str')) {
function _search_is_numeric_str($str) {
    // (apibatch5 #4) ...or a decimal with no digit before its point (.5, -.25, +.5, $.50, .5%): Oracle writes 0.5 as
    // ".5", so such a cell was text and FTE > 0 left out every row under 1. Same rule in main.js (_epqIsNumericStr).
    return (bool)preg_match('/^[-+]?\\$?((\\d{1,3}(,\\d{3})*|\\d+)(\\.\\d+)?|\\.\\d+)%?$/', (string)$str);
}
}

if (!function_exists('_search_parse_num')) {
function _search_parse_num($str) {
    $s = trim(str_replace("\x02", '', (string)$str));
    if (preg_match('/^\([\d,.\$%]+\)$/', $s)) {
        $s = '-' . trim($s, '()');
    }
    $s = preg_replace('/[\$,%]/', '', $s);
    if (!is_numeric($s)) return false;
    return (float)$s;
}
}

if (!function_exists('_search_parse_date')) {
function _search_parse_date($str) {
    static $cache = array();
    $s = trim(str_replace("\x02", '', (string)$str));
    if ($s === '') return false;
    if (array_key_exists($s, $cache)) return $cache[$s];

    // Fast reject: supported formats start with a digit or a month name (JS _couldBeDate).
    if (($s[0] < '0' || $s[0] > '9') && !preg_match('/^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i', $s)) {
        if (count($cache) < 5000) $cache[$s] = false;
        return false;
    }

    // Oracle timestamp "DD-MMM-YY HH:MI:SS..." -> keep just the DD-MMM-YY part.
    $probe = $s;
    if (preg_match('/^\d{2}-[A-Za-z]{3}-\d{2}\s/', $probe)) {
        $probe = substr($probe, 0, 9);
    }
    // (jsonsweep N20) ISO with a T, as Oracle JSON_OBJECT and MS-SQL FOR JSON write dates in nested tables:
    // 2025-03-01T08:30[:15[.123]][Z|+hh[:mm]] reads as "Y-m-d H:i:s" (seconds 00 when missing, the fraction and
    // the zone dropped - the time as written). Behind a one-byte check. Twin: main.js _parseDateFormats (W1).
    if (isset($probe[10]) && $probe[10] === 'T'
            && preg_match('/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?$/', $probe, $isoM)) {
        $probe = $isoM[1] . ' ' . $isoM[2] . ':' . ((isset($isoM[3]) && $isoM[3] !== '') ? $isoM[3] : '00');
    }

    // (apibatch6 #14, #34b) Each format with the SHAPE moment's strict parse takes for main.js _parseDateFormats
    // (moment 2.30.1 strict tokens: MM DD HH mm ss exactly two digits, M and D one or two with no leading zero, SSS
    // exactly three, YYYY four, YY two, MMM a three-letter month name, MMMM a whole one, a separator exactly
    // itself). PHP's own reading is looser - 'm' took the 5 of 5/2025 and 2025-5, 'H' the 9 of 9:30:00, 'u' six
    // digits of .123456, 'M' "Sept" - so those were dates here only: D >= 2025-5 kept the May and June rows the
    // page does not. The pattern decides the shape, PHP the calendar (02/30/2025 is still no date).
    // (apibatch6 #34b) ...but a fraction of 1-9 digits after the seconds is cut or padded to three first, on the page
    // too (main.js parseDate): MS-SQL datetime2 writes seven (.1230000), Oracle TIMESTAMP text six.
    if (isset($probe[19]) && $probe[19] === '.'
            && preg_match('/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\.(\d{1,9})$/D', $probe, $frM)) {
        $probe = $frM[1] . '.' . substr($frM[2] . '00', 0, 3);
    }
    static $formats = null;
    if ($formats === null) {
        $ms = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)';
        $ml = '(?:january|february|march|april|may|june|july|august|september|october|november|december)';
        $d1 = '[1-9]\d?';    // moment's strict M / D
        $dd = '(?:\d\d|[1-9]\d?)';    // DD or D
        $formats = array(
            array('Y-m-d H:i:s.u', 'second', '/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{3}$/D'),
            array('Y-m-d H:i:s',   'second', '/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/D'),
            array('m/d/Y', 'day', '#^\d\d/\d\d/\d{4}$#D'),
            array('n/j/Y', 'day', '#^' . $d1 . '/' . $d1 . '/\d{4}$#D'),
            array('m/d/y', 'day', '#^\d\d/\d\d/\d\d$#D'),
            array('n/j/y', 'day', '#^' . $d1 . '/' . $d1 . '/\d\d$#D'),
            array('Y-m-d', 'day', '/^\d{4}-\d\d-\d\d$/D'),
            array('Y-n-j', 'day', '/^\d{4}-' . $d1 . '-' . $d1 . '$/D'),
            array('d-M-y', 'day', '/^' . $dd . '-' . $ms . '-\d\d$/Di'),
            array('d-M-Y', 'day', '/^' . $dd . '-' . $ms . '-\d{4}$/Di'),
            array('j M y', 'day', '/^' . $dd . ' ' . $ms . ' \d\d$/Di'),
            array('j M Y', 'day', '/^' . $dd . ' ' . $ms . ' \d{4}$/Di'),
            array('m/Y', 'month', '#^\d\d/\d{4}$#D'),
            array('Y-m', 'month', '/^\d{4}-\d\d$/D'),
            array('F Y', 'month', '/^' . $ml . ' \d{4}$/Di'),
            array('M Y', 'month', '/^' . $ms . ' \d{4}$/Di'),
            array('Y F', 'month', '/^\d{4} ' . $ml . '$/Di'),
            array('Y M', 'month', '/^\d{4} ' . $ms . '$/Di'),
            array('Y', 'year', '/^\d{4}$/D'),
        );
    }

    $result = false;
    foreach ($formats as $f) {
        if (!preg_match($f[2], $probe)) continue;
        $dt = DateTime::createFromFormat('!' . $f[0], $probe);
        if ($dt === false) continue;
        // Reject loose matches (trailing data / impossible dates); PHP 8.2 returns
        // false from getLastErrors() when the parse was clean.
        $errs = DateTime::getLastErrors();
        if ($errs !== false && (((int)$errs['warning_count'] > 0) || ((int)$errs['error_count'] > 0))) {
            continue;
        }
        if (strpos($f[0], 'y') !== false && (int)$dt->format('Y') === 2069) {
            $dt->modify('-100 years');
        }
        $result = array('ts' => $dt->getTimestamp(), 'gran' => $f[1]);
        break;
    }

    if (count($cache) >= 5000) $cache = array();
    $cache[$s] = $result;
    return $result;
}
}

if (!function_exists('_search_date_floor')) {
function _search_date_floor($ts, $gran) {
    switch ($gran) {
        case 'second': return $ts;
        case 'month':  return mktime(0, 0, 0, (int)date('n', $ts), 1, (int)date('Y', $ts));
        case 'year':   return mktime(0, 0, 0, 1, 1, (int)date('Y', $ts));
        case 'day':
        default:       return mktime(0, 0, 0, (int)date('n', $ts), (int)date('j', $ts), (int)date('Y', $ts));
    }
}
}

if (!function_exists('_search_range_bound')) {
function _search_range_bound($s) {
    $t = trim(preg_replace('/[\\$,%]/', '', (string)$s));
    return preg_match('/^[-+]?(\\d+\\.?\\d*|\\.\\d+)/', $t, $m) ? (float)$m[0] : NAN;
}
}

if (!function_exists('_search_num_in_range_list')) {
function _search_num_in_range_list($num, $rangeListStr) {
    $items = explode(',', (string)$rangeListStr);
    foreach ($items as $item) {
        $item = trim($item);
        if (strpos($item, '-') !== false) {
            $parts = explode('-', $item, 2);
            $min = _search_range_bound($parts[0]);
            $max = _search_range_bound($parts[1]);
            if (!is_nan($min) && !is_nan($max) && $num >= $min && $num <= $max) {
                return true;
            }
        } else {
            $sNum = _search_range_bound($item);
            if (!is_nan($sNum) && $num == $sNum) {
                return true;
            }
        }
    }
    return false;
}
}

if (!function_exists('_journal_normalize_toggle_conditions')) {
function _journal_normalize_toggle_conditions($parsedQuery, $toggleResolver) {
    if (!$toggleResolver || empty($parsedQuery) || empty($toggleResolver['colNames'])) return $parsedQuery;
    $names = array();
    foreach ($toggleResolver['colNames'] as $n) $names[strtoupper((string)$n)] = true;
    foreach ($parsedQuery as $i => $part) {
        if (isset($part['type']) && $part['type'] === 'group') { $parsedQuery[$i]['parts'] = _journal_normalize_toggle_conditions($part['parts'], $toggleResolver); continue; }
        if (!isset($part['type']) || $part['type'] !== 'condition' || !isset($part['column'])) continue;
        $colName = preg_replace('/^\{\s*[\'"]?|[\'"]?\s*\}$/', '', (string)$part['column']);
        if (!isset($names[strtoupper($colName)])) continue;
        $want = journalToggleWantExport(isset($part['value']) ? $part['value'] : '');
        $op = isset($part['op']) ? (string)$part['op'] : '';
        // The clean boolean form ("Done = ☑", "Done != yes") is an equality on the stored 1 / 0. Anything
        // else - "Done > 0", a contains, a regex: the search builder's two ticked boxes are an alternation
        // of the ☐ / ☑ glyphs - is tested against BOTH forms of the cell, negated once, as the page does
        // (main.js's toggle branch; 2026-10-09: it matched no row here, and "!=" every row).
        if ($want !== null && in_array($op, array('=', '==', '!=', '<>', "\xE2\x89\xA0"), true)) {
            $parsedQuery[$i]['value'] = $want ? '1' : '0';
        } else {
            $parsedQuery[$i]['journalToggle'] = true;
        }
    }
    return $parsedQuery;
}
}

if (!function_exists('_journal_field_option_conditions')) {
function _journal_field_option_conditions($parsedQuery, $toggleResolver) {
    if (!is_array($toggleResolver) || empty($parsedQuery) || empty($toggleResolver['fieldOpts']) || !is_array($toggleResolver['fieldOpts'])) return $parsedQuery;
    $up = function ($s) { return function_exists('journalUpperKey') ? journalUpperKey($s) : strtoupper((string)$s); };
    foreach ($parsedQuery as $i => $part) {
        if (isset($part['type']) && $part['type'] === 'group' && isset($part['parts']) && is_array($part['parts'])) {
            $parsedQuery[$i]['parts'] = _journal_field_option_conditions($part['parts'], $toggleResolver);
            continue;
        }
        if (!isset($part['type']) || $part['type'] !== 'condition' || !isset($part['column']) || !isset($part['value']) || !is_scalar($part['value'])) continue;
        $op = isset($part['op']) ? trim((string)$part['op']) : '';
        if (!in_array($op, array('=', '==', '!=', '<>', "\xE2\x89\xA0"), true)) continue;
        $bare = trim((string)preg_replace('/^\{\s*[\'"]?|[\'"]?\s*\}$/', '', (string)$part['column']));
        $fo = null;
        foreach (array($up($bare), strtoupper($bare)) as $u) {
            if (isset($toggleResolver['fieldOpts'][$u])) { $fo = $toggleResolver['fieldOpts'][$u]; break; }
        }
        if (!$fo) continue;
        $want = trim(preg_replace('/^[\'"]|[\'"]$/', '', trim((string)$part['value'])));
        $exact = preg_match('#^//(.+)//$#sD', $want, $xm) === 1;   // (2026-12-23) //Old name//, as a click on a cell or a chart writes it
        $want = $up($exact ? trim($xm[1]) : $want);
        if ($want === '' || (!$exact && $want === 'EMPTY')) continue;   // (2026-12-23, ntsweep) the blank rows, though an option was called so once
        if (isset($fo['cur'][$want]) || !isset($fo['old'][$want])) continue;
        $parsedQuery[$i]['value'] = $exact ? '//' . $fo['old'][$want] . '//' : (string)$fo['old'][$want];
    }
    return $parsedQuery;
}
}

if (!function_exists('_journal_toggle_dual_test')) {
function _journal_toggle_dual_test($part, $cellText, $row, $columns) {
    $op = isset($part['op']) ? (string)$part['op'] : '=';
    $val = isset($part['value']) ? $part['value'] : '';
    $on = ((string)$cellText === '1');
    $posOp = $op; $posVal = $val;
    if ($op === '!=' || $op === '<>' || $op === "\xE2\x89\xA0") { $posOp = '='; }
    elseif ($op === '!/') { $posOp = '='; $posVal = '/' . $val . '/'; }
    $hit = php_test_search_condition($posOp, $posVal, $on ? '1' : '0', $row, $columns)
        || php_test_search_condition($posOp, $posVal, $on ? "\xE2\x98\x91" : "\xE2\x98\x90", $row, $columns);
    return ($posOp !== $op) ? !$hit : $hit;
}
}

if (!function_exists('_search_journal_skip')) {
function _search_journal_skip($set = null) {
    static $skip = array();
    if (is_array($set)) $skip = $set;
    return $skip;
}
}

if (!function_exists('_search_journal_text_names')) {
function _search_journal_text_names($resolver) {
    $out = array();
    if (!is_array($resolver) || empty($resolver['whoMeta']) || !is_array($resolver['whoMeta'])) return $out;
    foreach ($resolver['whoMeta'] as $wm) {
        if (is_array($wm) && isset($wm['kind'], $wm['name'], $wm['type']) && $wm['kind'] === 'field' && ($wm['type'] === 'text' || $wm['type'] === 'lookup')) $out[strtoupper((string)$wm['name'])] = true;
    }
    return $out;
}
}

if (!function_exists('_search_journal_kinds')) {
function _search_journal_kinds($resolver) {
    static $of = null, $kinds = array();
    if (!is_array($resolver)) return array();
    $k = array();
    foreach (array('colNames', 'whoNames', 'notesSearch') as $p) $k[$p] = empty($resolver[$p]) ? array() : (array)$resolver[$p];
    if ($k === $of) return $kinds;   // asked per cell: the last resolver's are kept
    $kinds = array();
    foreach (array('colNames' => 'toggle', 'whoNames' => 'typed', 'notesSearch' => 'notes') as $p => $kind) {
        foreach ($k[$p] as $n) { $kinds[strtoupper((string)$n)] = $kind; $kinds[_search_ukey((string)$n)] = $kind; }
    }
    $of = $k;
    return $kinds;
}
}

if (!function_exists('_search_journal_cols')) {
function _search_journal_cols($set = null) {
    static $cols = array();
    if (is_array($set)) $cols = $set;
    if ($set === array()) _search_journal_past(false);   // the filter is done: its old names with it
    return $cols;
}
}

if (!function_exists('_search_journal_names')) {
function _search_journal_names() {
    $kinds = _search_journal_cols();
    if (function_exists('_snippet_journal_toggles')) $kinds += _search_journal_kinds(_snippet_journal_toggles());
    return array_map('strval', array_keys($kinds));
}
}

if (!function_exists('_search_journal_past')) {
function _search_journal_past($set = null) {
    static $own = null;
    if ($set !== null) $own = is_array($set) ? $set : null;
    $out = array();
    foreach (array($own, function_exists('_snippet_journal_toggles') ? _snippet_journal_toggles() : null) as $r) {
        if (is_array($r) && !empty($r['aliasMap']) && is_array($r['aliasMap'])) $out += array_fill_keys(array_keys($r['aliasMap']), true);
    }
    if (function_exists('journalGoneCols') && function_exists('journalUnreadCols')) $out += array_diff_key(journalGoneCols(), journalUnreadCols());
    return array_map('strval', array_keys($out));
}
}

if (!function_exists('_search_notes_col')) {
function _search_notes_col($set = null) {
    static $c = null;
    if ($set !== null) $c = ($set === false) ? null : $set;
    return $c;
}
}

if (!function_exists('_search_notes_register')) {
function _search_notes_register($resolver, &$columns, &$journalNames) {
    _search_notes_col(false);
    if (!is_array($resolver) || empty($resolver['notesSearch'])) return null;
    $n = (string)$resolver['notesSearch'];
    if (!in_array(strtoupper($n), array_map('strtoupper', $columns), true)) $columns[] = $n;
    $journalNames[strtoupper($n)] = true;
    _search_notes_col(array('name' => strtoupper($n), 'count' => strtoupper(JOURNAL_NOTES_COUNT_KEY)));
    return $n;
}
}

if (!function_exists('_search_notes_condition')) {
function _search_notes_condition($part, $rowUpper, $row, $columns) {
    $sn = _search_notes_col();
    $text = isset($rowUpper[$sn['name']]) ? (string)$rowUpper[$sn['name']] : '';
    $count = isset($rowUpper[$sn['count']]) ? (int)$rowUpper[$sn['count']] : 0;
    $op = (string)$part['op'];
    $raw = isset($part['value']) ? (string)$part['value'] : '';
    $nv = strtolower(preg_replace('/^[\'"]|[\'"]$/', '', trim($raw)));
    if ($nv === 'empty') return ($op === '=') ? $count === 0 : $count !== 0;
    if (preg_match('/^-?\d+(\.\d+)?$/', $nv) && substr(trim($raw), 0, 1) !== '/') {
        return php_test_search_condition($op, $raw, (string)$count, $row, $columns);
    }
    if ($op === '=' || $op === '==') return php_test_search_condition('contains', $raw, $text, $row, $columns);
    if ($op === '!=' || $op === '<>' || $op === "\xE2\x89\xA0") return !php_test_search_condition('contains', $raw, $text, $row, $columns);
    return php_test_search_condition($op, $raw, $text, $row, $columns);
}
}

if (!function_exists('_journal_alias_toggle_conditions')) {
function _journal_alias_toggle_conditions($parsedQuery, $aliasCols) {
    if (empty($parsedQuery) || empty($aliasCols)) return $parsedQuery;
    foreach ($parsedQuery as $i => $part) {
        if (isset($part['type']) && $part['type'] === 'group' && isset($part['parts']) && is_array($part['parts'])) {
            $parsedQuery[$i]['parts'] = _journal_alias_toggle_conditions($part['parts'], $aliasCols);
            continue;
        }
        // (2026-12-23, ntsweep) ...and on the right of a comparison: {PI_NAME} = {Owner} read nothing there
        if (isset($part['value']) && is_string($part['value']) && preg_match('/^\s*([\'"]?)\{\s*[\'"]?([^{}]+?)[\'"]?\s*\}\1\s*$/', $part['value'], $rm)) {
            $right = strtoupper($rm[2]);
            if (isset($aliasCols[$right])) $parsedQuery[$i]['value'] = '{' . $aliasCols[$right] . '}';
        }
        if (!isset($part['type']) || $part['type'] !== 'condition' || !isset($part['column'])) continue;
        $bare = strtoupper(trim((string)preg_replace('/^\{\s*[\'"]?|[\'"]?\s*\}$/', '', (string)$part['column'])));
        if (isset($aliasCols[$bare])) $parsedQuery[$i]['column'] = $aliasCols[$bare];
        // (2026-12-23, ntsweep) ...and by a period, a range or :copies ("Deadline:ym"): the column is in its bucket
        $bb = isset($part['bucket']['base']) ? strtoupper((string)$part['bucket']['base']) : '';
        if ($bb !== '' && isset($aliasCols[$bb])) {
            $parsedQuery[$i]['bucket']['base'] = $aliasCols[$bb];
            $parsedQuery[$i]['column'] = $parsedQuery[$i]['bucket']['token'] = $aliasCols[$bb] . ':' . $part['bucket']['sx'];
        }
    }
    return $parsedQuery;
}
}

if (!function_exists('penumbraRecipientListRegex')) {
function penumbraRecipientListRegex($pipeList) {
    $parts = array();
    foreach (explode('|', (string)$pipeList) as $p) {
        $p = trim($p);
        if ($p === '*') return '(.*)';   // a campus-wide account (2026-09-25): every unit, whatever else is listed
        if ($p !== '') $parts[] = preg_quote($p, '/');
    }
    return $parts ? '(' . implode('|', $parts) . ')' : '(?!)';
}
}

if (!function_exists('penumbraRecipientListSqlIn')) {
function penumbraRecipientListSqlIn($pipeList) {
    $parts = array();
    foreach (explode('|', (string)$pipeList) as $p) { $p = trim($p); if ($p !== '') $parts[] = "'" . str_replace("'", "''", $p) . "'"; }
    return $parts ? '(' . implode(',', $parts) . ')' : '(NULL)';
}
}

if (!function_exists('penumbraRecipientListFilterMap')) {
function penumbraRecipientListFilterMap($recipientVars) {
    $g = function ($k) use ($recipientVars) { return (is_array($recipientVars) && isset($recipientVars[$k])) ? (string)$recipientVars[$k] : ''; };
    return array(
        '{OUCS2D}' => penumbraRecipientListRegex($g('oucs2d')),
        '{OUCS4D}' => penumbraRecipientListRegex($g('oucs4d')),
        '{OUCS6D}' => penumbraRecipientListRegex($g('oucs6d') !== '' ? $g('oucs6d') : $g('oucs')),
        '{OUCS}'   => penumbraRecipientListRegex($g('oucs')),
    );
}
}

if (!function_exists('penumbra_search_filter_set')) {
function penumbra_search_filter_set($s) {
    return $s !== null && $s !== false && !is_array($s) && trim((string)$s) !== '';
}
}

if (!function_exists('php_apply_search_filter')) {
function php_apply_search_filter($data, $viewMode, $searchFilter, $recipientVars = null, $toggleResolver = null, $numsIn = null, &$numsOut = null) {
    if (!penumbra_search_filter_set($searchFilter)) {
        return $data;
    }

    // "{ DEPT }" = "{DEPT}" BEFORE the recipient variables below are substituted.
    $resolvedFilter = penumbraCanonicalBraceTokens($searchFilter);

    // Resolve per-recipient variables if provided
    if ($recipientVars !== null && is_array($recipientVars)) {
        $varMap = array(
            '{FNAME}'    => isset($recipientVars['fname'])    ? $recipientVars['fname']    : '',
            '{LNAME}'    => isset($recipientVars['lname'])    ? $recipientVars['lname']    : '',
            '{USERNAME}' => isset($recipientVars['username']) ? $recipientVars['username'] : '',
            '{EMAIL}'    => isset($recipientVars['email'])    ? $recipientVars['email']    : '',
            '{OUC2D}'    => isset($recipientVars['ouc2d'])    ? $recipientVars['ouc2d']    : '',
            '{OUC4D}'    => isset($recipientVars['ouc4d'])    ? $recipientVars['ouc4d']    : '',
            '{OUC6D}'    => isset($recipientVars['ouc6d'])    ? $recipientVars['ouc6d']    : '',
            '{DEPT}'     => isset($recipientVars['dept'])     ? $recipientVars['dept']     : '',
            '{OUC}'      => isset($recipientVars['ouc'])      ? $recipientVars['ouc']      : '',
            '{EMPL_ID}'  => isset($recipientVars['empl_id'])  ? $recipientVars['empl_id']  : '',
            '{EMPL_ID4}' => _sr_empl_id4($recipientVars),
            // The five HR facts added 2026-09-23 (PENUMBRA_PEOPLE through the directory resolver).
            '{JOBCODE}'        => isset($recipientVars['jobcode'])        ? $recipientVars['jobcode']        : '',
            '{JOBCODE_PREFIX}' => isset($recipientVars['jobcode_prefix']) ? $recipientVars['jobcode_prefix'] : '',
            '{EMPL_CLASS}'     => isset($recipientVars['empl_class'])     ? $recipientVars['empl_class']     : '',
            '{EMPL_STATUS}'    => isset($recipientVars['empl_status'])    ? $recipientVars['empl_status']    : '',
            '{PI_ELIGIBLE}'    => isset($recipientVars['pi_eligible'])    ? (string)$recipientVars['pi_eligible'] : ''
        ) + penumbraRecipientListFilterMap($recipientVars);   // {OUCS} family as regex groups (2026-09-23 night)
        foreach ($varMap as $placeholder => $value) {
            $resolvedFilter = str_ireplace($placeholder, $value, $resolvedFilter);
        }
    }

    // Determine columns from the first row of data
    $columns = array();
    if ($viewMode === 'grouped') {
        // Grouped data: array of groups, each group has rows
        // Find first non-empty group to get columns
        foreach ($data as $group) {
            if (is_array($group) && !empty($group)) {
                // Check if group is an array of rows (numeric keys) or has a 'rows' key
                $firstRow = null;
                if (isset($group['rows']) && is_array($group['rows']) && !empty($group['rows'])) {
                    $firstRow = $group['rows'][0];
                } elseif (isset($group[0]) && is_array($group[0])) {
                    $firstRow = $group[0];
                }
                if ($firstRow !== null) {
                    $columns = array_keys($firstRow);
                    break;
                }
            }
        }
    } else {
        // Standard or pivot: flat array of rows
        if (!empty($data) && is_array($data)) {
            $firstRow = reset($data);
            if (is_array($firstRow)) {
                $columns = array_keys($firstRow);
            }
        }
    }

    if (empty($columns)) {
        return $data;
    }

    // Add # to columns so the parser recognizes it as a valid column
    if (!in_array('#', $columns)) {
        $columns[] = '#';
    }

    // Add virtual column names from @@JSON cells so the parser recognizes them
    // (e.g., SPECIES, COUNT from nested sub-tables). Without this, queries like
    // "SPECIES = Chicken" fall through to global search and fail to match.
    // Read from the first 10 rows, as the report page reads them (see
    // _search_virtual_column_names); grouped data: its first 10 rows in group order.
    $sampleRows = array();
    if ($viewMode === 'grouped') {
        foreach ($data as $group) {
            if (!is_array($group) || empty($group)) {
                continue;
            }
            if (isset($group['rows']) && is_array($group['rows'])) {
                $groupRows = $group['rows'];
            } elseif (isset($group[0]) && is_array($group[0])) {
                $groupRows = $group;
            } else {
                continue;
            }
            foreach ($groupRows as $groupRow) {
                if (is_array($groupRow)) {
                    $sampleRows[] = $groupRow;
                    if (count($sampleRows) >= 5000) {   // jsonsweep N7: _search_virtual_column_names decides where to stop
                        break 2;
                    }
                }
            }
        }
    } elseif (!empty($data) && is_array($data)) {
        $sampleRows = $data;
    }
    _search_journal_cols(_search_journal_kinds($toggleResolver));   // (2026-12-23, ntsweep)
    _search_journal_past($toggleResolver ? $toggleResolver : false);
    $upperColumns = array_map('strtoupper', $columns);
    foreach (_search_virtual_column_names($sampleRows) as $vColName) {
        if (!in_array($vColName, $upperColumns, true)) {
            $columns[] = $vColName;
            $upperColumns[] = $vColName;
        }
    }

    // Journal toggle columns are filter-time VIRTUAL columns: registered here so
    // the parser recognizes "Done", and evaluated per row below - but never
    // written into the rows themselves, so rawData (snapshots, change diffs,
    // DB dumps) stays clean. Same shape as the synthetic '#' column above.
    // Without this the condition degrades to a literal comparison that is always
    // false, which reads as a legitimately empty report rather than an error.
    // The who and when columns ("Done by", "Done on", 2026-10-08) the same way: plain
    // values, so never put through the toggle value rewrite above.
    $aliasCols = array();
    $journalNames = array();   // UPPER => true: a bare term skips them (_search_journal_skip, 2026-10-09)
    if ($toggleResolver && (!empty($toggleResolver['colNames']) || !empty($toggleResolver['whoNames']))) {   // (2026-11-11) a pick list alone too
        $whoNames = (isset($toggleResolver['whoNames']) && is_array($toggleResolver['whoNames'])) ? $toggleResolver['whoNames'] : array();
        foreach (array_merge($toggleResolver['colNames'], $whoNames) as $tName) {
            // Skipped by a bare term whether or not the rows already carry it (2026-10-09): the ?json=1 API appends
            // the toggle columns before &search=, and "1" matched every marked row there. The resolver never names a
            // toggle like a data column (it suffixes _2, _3), so no data column is skipped.
            $journalNames[strtoupper((string)$tName)] = true;
            if (!in_array(strtoupper($tName), array_map('strtoupper', $columns))) {
                $columns[] = $tName;
            }
        }
        // ...and a renamed toggle's OLD names (2026-10-08), read as the column they stand
        // for: the parsed conditions are pointed at it below. One this data has a column
        // of its own by stays that column's.
        if (function_exists('journalExportAliasMapFor')) {
            $aliasCols = journalExportAliasMapFor($toggleResolver, $columns);
            foreach (array_keys($aliasCols) as $aName) { $columns[] = (string)$aName; $journalNames[strtoupper((string)$aName)] = true; }
        }
        $journalNames = array_diff_key($journalNames, _search_journal_text_names($toggleResolver));   // (2026-12-23, ntsweep)
    }

    // ...and the Notes column (2026-10-14): searched as on the page, whether or not the
    // output carries it (the resolver reads the notes whenever row notes are on).
    $notesSearch = function_exists('journalExportNotesSearchValues') ? _search_notes_register($toggleResolver, $columns, $journalNames) : null;

    // __SRC (a browser pivot-view modifier) means nothing here: every name is a column.
    $resolvedFilter = penumbraStripSrcModifier($resolvedFilter);

    // Detect __ROW modifier: require nested-column conditions to match within same sub-table row
    $requireRowMatch = false;
    if (preg_match('/^__ROW\s+/i', $resolvedFilter)) {
        $requireRowMatch = true;
        $resolvedFilter = preg_replace('/^__ROW\s+/i', '', $resolvedFilter);
    }

    $parsedQuery = php_parse_search_query($resolvedFilter, $columns);
    if (empty($parsedQuery)) {
        _search_journal_cols(array());
        return $data;
    }
    // A condition on a renamed toggle's old name reads the column it stands for (2026-10-08).
    $parsedQuery = _journal_alias_toggle_conditions($parsedQuery, $aliasCols);
    // "Done = ☑" -> "Done = 1" (the stored form). Must run AFTER parsing so we
    // only rewrite values whose column is actually a toggle.
    $parsedQuery = _journal_normalize_toggle_conditions($parsedQuery, $toggleResolver);
    // A pick list's option by an old label reads as its label now (2026-11-11).
    $parsedQuery = _journal_field_option_conditions($parsedQuery, $toggleResolver);
    _search_journal_skip($journalNames);
    // An auto-width bin (AMOUNT:bin, 2026-11-06 fbucket): the width these rows give, as the grouping's own
    $parsedQuery = _search_bucket_auto_widths($parsedQuery, $data, $viewMode);
    // AWARD:copies > 1 (2026-12-12, copies): how many rows share each value, over this filter's own rows
    if (_search_copies_in($parsedQuery)) {
        $cpRows = (function () use ($data, $viewMode, $toggleResolver, $notesSearch, $numsIn) {
            $n = 0;
            foreach (($viewMode === 'grouped') ? $data : array($data) as $set) {
                if ($viewMode === 'grouped') {
                    if (isset($set['rows']) && is_array($set['rows'])) $set = $set['rows'];
                    elseif (!(is_array($set) && isset($set[0]) && is_array($set[0]))) continue;
                }
                foreach ($set as $cpRow) {
                    $n++;
                    if (!is_array($cpRow)) continue;
                    $er = $cpRow;
                    $er['#'] = (string)(($viewMode !== 'grouped' && is_array($numsIn) && isset($numsIn[$n - 1])) ? (int)$numsIn[$n - 1] : $n);
                    if ($toggleResolver) { foreach (journalExportToggleRowValues($toggleResolver, $cpRow) as $tn => $tv) $er[$tn] = $tv; }
                    if ($notesSearch !== null) { foreach (journalExportNotesSearchValues($toggleResolver, $cpRow) as $tn => $tv) $er[$tn] = $tv; }
                    yield $er;
                }
            }
        })();
        $parsedQuery = _search_copies_prep($parsedQuery, $cpRows, $columns, $requireRowMatch);
    }

    // Filter based on viewMode
    if ($viewMode === 'grouped') {
        $filtered = array();
        $globalRowNum = 0; // Global row counter across all groups
        foreach ($data as $groupKey => $group) {
            // Determine group row structure
            $rows = null;
            $hasRowsKey = false;
            if (isset($group['rows']) && is_array($group['rows'])) {
                $rows = $group['rows'];
                $hasRowsKey = true;
            } elseif (is_array($group) && isset($group[0]) && is_array($group[0])) {
                $rows = $group;
            }

            if ($rows === null) {
                continue;
            }

            $filteredRows = array();
            foreach ($rows as $row) {
                $globalRowNum++;
                // Inject # (1-based row number) for evaluation, matching front-end behavior
                $evalRow = $row;
                $evalRow['#'] = (string)$globalRowNum;
                if ($toggleResolver) {
                    foreach (journalExportToggleRowValues($toggleResolver, $row) as $tn => $tv) $evalRow[$tn] = $tv;
                }
                if ($notesSearch !== null) {
                    foreach (journalExportNotesSearchValues($toggleResolver, $row) as $tn => $tv) $evalRow[$tn] = $tv;
                }
                if (php_evaluate_search_row($evalRow, $parsedQuery, $columns, $requireRowMatch)) {
                    $filteredRows[] = $row; // Keep original row without injected # / toggles
                }
            }

            // Only keep non-empty groups
            if (!empty($filteredRows)) {
                if ($hasRowsKey) {
                    $newGroup = $group;
                    $newGroup['rows'] = array_values($filteredRows);
                    $filtered[$groupKey] = $newGroup;
                } else {
                    $filtered[$groupKey] = array_values($filteredRows);
                }
            }
        }
        _search_journal_skip(array());
        _search_journal_cols(array());
        _search_notes_col(false);
        return $filtered;
    } else {
        // Standard or pivot: filter flat array of rows
        $filtered = array();
        $numsOut = array();
        $rowNum = 0;
        foreach ($data as $row) {
            $rowNum++;
            if (is_array($row)) {
                // Inject # (1-based row number) for evaluation, matching front-end behavior
                // (hashc) a row's own number where the caller has one (rows an earlier filter kept)
                $num = (is_array($numsIn) && isset($numsIn[$rowNum - 1])) ? (int)$numsIn[$rowNum - 1] : $rowNum;
                $evalRow = $row;
                $evalRow['#'] = (string)$num;
                if ($toggleResolver) {
                    foreach (journalExportToggleRowValues($toggleResolver, $row) as $tn => $tv) $evalRow[$tn] = $tv;
                }
                if ($notesSearch !== null) {
                    foreach (journalExportNotesSearchValues($toggleResolver, $row) as $tn => $tv) $evalRow[$tn] = $tv;
                }
                if (php_evaluate_search_row($evalRow, $parsedQuery, $columns, $requireRowMatch)) {
                    $filtered[] = $row; // Keep original row without injected # / toggles
                    $numsOut[] = $num;
                }
            }
        }
        _search_journal_skip(array());
        _search_journal_cols(array());
        _search_notes_col(false);
        return array_values($filtered);
    }
}
}

if (!function_exists('_penumbra_dash_base_name')) {
function _penumbra_dash_base_name($name, $have) {
    $at = isset($have[$name]) ? false : strrpos($name, ':');
    if (!$at || _search_bucket_suffix(strtolower(trim((string)substr($name, $at + 1)))) === null) {
        return $name;
    }
    $base = trim(substr($name, 0, $at));
    return $base === '' ? $name : $base;
}
}

if (!function_exists('_penumbra_dash_group_missing')) {
function _penumbra_dash_group_missing($group, $columns, $have) {
    static $cmp = array('=' => 1, '!=' => 1, '>' => 1, '<' => 1, '>=' => 1, '<=' => 1);
    $cols = array();
    foreach ((array)$columns as $c) {
        if (is_scalar($c) && trim((string)$c) !== '') {
            $cols[] = (string)$c;
        }
    }
    $out = array();
    $group = penumbraCanonicalBraceTokens($group);
    foreach (_search_query_leaves(php_parse_search_query($group, $cols)) as $p) {
        if (isset($p['bucket'])) {
            continue;   // a period of a column the report has
        }
        $name = '';
        if (!empty($p['journalUnread'])) {   // a toggle this run could not read: left out and named, as a condition by itself is
            $name = (string)$p['journalUnread'];
        } elseif ($p['type'] === 'condition') {   // the parser matched it, or it is a {NAME}, whatever that names
            $name = preg_replace('/^\{\s*[\'"]?|[\'"]?\s*\}$/', '', (string)$p['column']);
        } elseif ($p['type'] === 'literal' && isset($cmp[$p['op']])) {
            $left = trim((string)$p['leftValue']);
            $right = trim((string)$p['value']);
            if (preg_match('/^\'([^\'"]+)\'$/D', $left, $m)) {
                // 'NEXT STEP', as the chips and a clicked value write a name - but 'Chemistry' = {DEPT} is a value
                $rc = preg_match('/^\{\s*[\'"]?([^}\'"]+?)[\'"]?\s*\}$/D', $right, $rm) ? _search_ukey($rm[1]) : '';
                $name = ($rc !== '' && isset($have[$rc])) ? '' : $m[1];
            } elseif (preg_match('/^(?![\'"\/!{(]).*[A-Za-z_\x80-\xFF]/', $left)
                    && strcasecmp($left, preg_replace('/^[\'"]|[\'"]$/', '', $right)) !== 0
                    && _sr_resolve_keyword_date($left) === null && _search_parse_date($left) === false) {
                $name = $left;   // not a number, a date, TODAY, a quoted text, or the text on both sides
            }
        }
        $name = _penumbra_dash_base_name(_search_ukey(trim($name)), $have);
        if ($name !== '' && $name !== '#' && !isset($have[$name]) && !in_array($name, $out, true)) {
            $out[] = $name;
        }
    }
    return $out;
}
}

if (!function_exists('penumbra_route_dash_search')) {
function penumbra_route_dash_search($dsearch, $columns) {
    $out = array('text' => '', 'applied' => array(), 'skipped' => array(), 'ok' => false);
    $spec = json_decode((string)$dsearch, true);
    if (!is_array($spec) || !isset($spec['f']) || !is_array($spec['f'])) {
        return $out;
    }
    $out['ok'] = true;
    $have = array();
    foreach ((array)$columns as $c) {
        $have[_search_ukey(trim((string)$c))] = true;
    }
    $keep = array();
    foreach ($spec['f'] as $fr) {
        if (!is_array($fr)) {
            continue;
        }
        $col = _search_ukey(trim(isset($fr[0]) && is_scalar($fr[0]) ? (string)$fr[0] : ''));
        $txt = trim(isset($fr[1]) && is_scalar($fr[1]) ? (string)$fr[1] : '');
        if ($txt === '') {
            continue;
        }
        // (2026-11-17, metricsweep5) A parenthesised group has no column of its own, so
        // it used to be kept for every report: on a report without one of its
        // columns it compared literal text, matched nothing, and the tile read 0
        // with no "not filtered" mark. The names compared inside it are checked;
        // if this report lacks one, the group is skipped and reported as skipped.
        // (2026-12-23, ntsweep) not the tile's own filter ($fr[2]): dropped, the tile showed every row
        if ($col === '' && $txt[0] === '(' && empty($fr[2])) {
            $grpMissing = _penumbra_dash_group_missing($txt, $columns, $have);
            if ($grpMissing) {
                foreach ($grpMissing as $gm) { if (!in_array($gm, $out['skipped'], true)) $out['skipped'][] = $gm; }
                continue;
            }
        }
        $col = _penumbra_dash_base_name($col, $have);
        if ($col === '' || isset($have[$col])) {
            $keep[] = $txt;
            if ($col !== '' && !in_array($col, $out['applied'], true)) {
                $out['applied'][] = $col;
            }
        } elseif (!in_array($col, $out['skipped'], true)) {
            $out['skipped'][] = $col;
        }
    }
    if ($keep) {
        // Only the leading search modifiers are accepted as a prefix.
        $prefix = (isset($spec['p']) && is_string($spec['p'])) ? $spec['p'] : '';
        if (!preg_match('/^(?:\s*__(?:ROW|ALL|SRC)\s+)*$/i', $prefix)) {
            $prefix = '';
        }
        $out['text'] = $prefix . implode(' and ', $keep);
    }
    return $out;
}
}

if (!function_exists('php_search_unmatched_columns')) {
function php_search_unmatched_columns($searchString, $columnNames) {
    static $cmp = array('=' => 1, '!=' => 1, '>' => 1, '<' => 1, '>=' => 1, '<=' => 1);
    static $words = array('AND' => 1, 'OR' => 1, 'NOT' => 1, 'EMPTY' => 1, 'CONTAINS' => 1, 'TRUE' => 1, 'FALSE' => 1, 'NULL' => 1);
    $out = array();
    if (!penumbra_search_filter_set($searchString)) return $out;
    $cols = array();
    $have = array('#' => true);
    foreach ((array)$columnNames as $c) {
        if (!is_scalar($c) || trim((string)$c) === '') continue;
        $cols[] = (string)$c;
        $have[_search_ukey(trim((string)$c))] = true;
    }
    if (!$cols) return $out;
    if (!in_array('#', $cols, true)) $cols[] = '#';
    // the journal columns a run could not read are known to the parser too (failclosed)
    if (function_exists('journalUnreadCols')) {
        foreach (array_keys(journalUnreadCols()) as $u) $have[_search_ukey((string)$u)] = true;
    }
    // the search as php_apply_search_filter reads it: "{ DEPT }" = "{DEPT}", the leading modifiers off
    $text = penumbraStripSrcModifier(penumbraCanonicalBraceTokens((string)$searchString));
    $text = preg_replace('/^__ROW\s+/i', '', $text);
    foreach (_search_query_leaves(php_parse_search_query($text, $cols)) as $p) {
        if (!isset($p['type']) || !isset($p['op']) || !isset($cmp[$p['op']])) continue;
        $name = '';
        if ($p['type'] === 'literal' && empty($p['journalUnread'])) {
            $left = (string)$p['leftValue'];
            if (!preg_match('/^([A-Za-z_][A-Za-z0-9_]*)(\.[A-Za-z_][A-Za-z0-9_]*)?$/D', $left, $lm)) continue;
            if (isset($lm[2]) && $lm[2] !== '' && !isset($have[strtoupper($lm[1])])) continue;
            $val = trim(preg_replace('/^[\'"]|[\'"]$/', '', (string)$p['value']));
            if (isset($words[strtoupper($left)]) || strcasecmp($left, $val) === 0) continue;
            if (_sr_resolve_keyword_date($left) !== null || _search_parse_date($left) !== false) continue;
            $name = strtoupper($left);
        } elseif ($p['type'] === 'condition' && !isset($p['bucket']) && isset($p['column'])) {
            // a bare or quoted name is a condition only when the parser matched it; a {NAME} is one whatever it names
            $name = _search_ukey(trim(preg_replace('/^\{\s*[\'"]?|[\'"]?\s*\}$/', '', (string)$p['column'])));
        }
        if ($name === '' || isset($have[$name]) || in_array($name, $out, true)) continue;
        $out[] = $name;
    }
    return $out;
}
}

if (!function_exists('penumbra_search_known_columns')) {
function penumbra_search_known_columns($data) {
    if (empty($data) || !is_array($data)) {
        return array();
    }
    $first = reset($data);
    if (!is_array($first)) {
        return array();
    }
    $cols = array_keys($first);
    $cols[] = '#';
    foreach (_search_virtual_column_names($data) as $vName) {
        $cols[] = $vName;
    }
    return $cols;
}
}

if (!function_exists('penumbra_search_columns_from_meta')) {
function penumbra_search_columns_from_meta($meta) {
    $cols = array();
    if (!is_array($meta)) {
        return $cols;
    }
    foreach ($meta as $m) {
        $name = (is_array($m) && isset($m['name']) && is_scalar($m['name'])) ? trim((string)$m['name']) : '';
        if ($name !== '' && !in_array($name, $cols, true)) {
            $cols[] = $name;
        }
    }
    if (!$cols) {
        return $cols;
    }
    if (function_exists('penumbraSliceMergePlan')) {
        $plan = penumbraSliceMergePlan($cols);
        if (is_array($plan) && isset($plan['active']) && is_array($plan['active'])) {
            $merged = array();
            foreach ($cols as $c) {
                $a = array_key_exists($c, $plan['active']) ? $plan['active'][$c] : null;
                if ($a === false) {
                    continue;
                }
                $n = (is_array($a) && isset($a['base'])) ? (string)$a['base'] : $c;
                if (!in_array($n, $merged, true)) {
                    $merged[] = $n;
                }
            }
            $cols = $merged;
        }
    }
    $cols[] = '#';
    return $cols;
}
}

if (!function_exists('penumbra_nested_at')) {
function penumbra_nested_at($s) {
    $s = (string)$s;
    $p = strspn($s, " \t\r\n");
    return (substr($s, $p, 6) === '@@JSON') ? $p : -1;
}
}

if (!function_exists('penumbra_nested_row_count')) {
function penumbra_nested_row_count($value) {
    if ($value === null) return 0;
    $s = (string)$value;
    $p = penumbra_nested_at($s);   // jsonsweep2 B16: at the start only, as the page
    if ($p < 0) return 0;
    $d = json_decode(substr($s, $p + 6));
    if (json_last_error() === JSON_ERROR_NONE) {
        if (is_array($d)) return count($d);
        return is_object($d) ? 1 : 0;
    }
    return _penumbra_json_rows($s, $p + 6);
}
}

if (!function_exists('_penumbra_json_rows')) {
function _penumbra_json_rows($s, $i) {
    $n = strlen($s);
    while ($i < $n && (($o = ord($s[$i])) === 32 || $o === 9 || $o === 10 || $o === 13)) $i++;
    if ($i >= $n) return 0;
    $o = ord($s[$i]);
    if ($o === 123) return 1;                                  // {
    if ($o !== 91) return 0;                                   // not [
    $depth = 0; $inStr = false; $esc = false; $want = false; $count = 0;
    for (; $i < $n; $i++) {
        $o = ord($s[$i]);
        if ($inStr) {
            if ($esc) $esc = false;
            elseif ($o === 92) $esc = true;                    // a backslash
            elseif ($o === 34) $inStr = false;                 // "
            continue;
        }
        if ($o === 32 || $o === 9 || $o === 10 || $o === 13) continue;
        if ($want && $depth === 1 && $o !== 93) { $count++; $want = false; }   // an item starts
        if ($o === 34) $inStr = true;
        elseif ($o === 91 || $o === 123) { if (++$depth === 1) $want = true; }
        elseif ($o === 93 || $o === 125) { if (--$depth === 0) break; }
        elseif ($o === 44 && $depth === 1) $want = true;       // ,
    }
    return $count;
}
}

if (!function_exists('_search_bucket_suffix')) {
function _search_bucket_suffix($sx) {
    static $dates = array('year', 'fy', 'yq', 'fyq', 'ym', 'quarter', 'fquarter', 'month', 'monthnum', 'dow', 'hour');
    static $delims = array('dsemi', 'dpipe', 'dcomma', 'dtab', 'dnl', 'dspace');
    $sx = (string)$sx;
    $b = array('sx' => $sx, 'split' => null, 'kind' => null, 'width' => null, 'edges' => null, 'delim' => null);
    if (in_array($sx, $dates, true)) { $b['split'] = $sx; $b['kind'] = 'date'; return $b; }
    if ($sx === 'binlog' || $sx === 'bin') { $b['split'] = $sx; $b['kind'] = 'bin'; return $b; }
    if (preg_match('/^bin([1-9]\d{0,14})$/D', $sx, $m)) { $b['split'] = 'bin'; $b['kind'] = 'bin'; $b['width'] = (int)$m[1]; return $b; }
    if (preg_match('/^bins(\d{1,15}(?:_\d{1,15})*)$/D', $sx, $m)) {
        $e = _search_bucket_edges(explode('_', $m[1]));
        if ($e === null) return null;
        $b['sx'] = 'bins' . implode('_', $e); $b['split'] = 'bins'; $b['kind'] = 'bin'; $b['edges'] = $e;
        return $b;
    }
    if ($sx === 'copies') { $b['split'] = 'copies'; $b['kind'] = 'copies'; $b['counts'] = null; return $b; }   // (2026-12-12, copies)
    if (in_array($sx, $delims, true)) { $b['kind'] = 'list'; $b['delim'] = $sx; return $b; }
    return null;
}
}

if (!function_exists('_search_bucket_edges')) {
function _search_bucket_edges($list) {
    if (!is_array($list) || !count($list)) return null;
    $out = array();
    foreach ($list as $v) {
        if (!preg_match('/^\d+$/D', (string)$v)) return null;
        $n = (int)round((float)$v);
        if (!in_array($n, $out, true)) $out[] = $n;
    }
    if (!count($out) || count($out) > 40) return null;
    sort($out, SORT_NUMERIC);
    return $out;
}
}

if (!function_exists('_search_bucket_of')) {
function _search_bucket_of($tok, $columnMap) {
    $t = (string)$tok;
    if (strpos($t, ':') === false || !is_array($columnMap)) return null;
    $c0 = substr($t, 0, 1); $cz = substr($t, -1);
    if ($c0 === '{' && $cz === '}') $t = preg_replace('/^\\{\\s*[\'"]?|[\'"]?\\s*\\}$/', '', $t);
    elseif (strlen($t) > 1 && ($c0 === "'" || $c0 === '"') && $cz === $c0) $t = substr($t, 1, -1);
    elseif ($c0 === '/' || $c0 === '!' || $c0 === '{' || $c0 === "'" || $c0 === '"') return null;
    if (isset($columnMap[_search_ukey($t)])) return null;   // a column whose own name holds a colon
    $at = strrpos($t, ':');
    if ($at === false || $at < 1) return null;
    $base = _search_js_trim(substr($t, 0, $at));
    $bu = _search_ukey($base);
    if ($base === '' || !isset($columnMap[$bu])) return null;
    $b = _search_bucket_suffix(strtolower(_search_js_trim((string)substr($t, $at + 1))));
    if ($b === null) return null;
    $b['base'] = $columnMap[$bu];
    $b['token'] = $b['base'] . ':' . $b['sx'];
    return $b;
}
}

if (!function_exists('_search_bucket_clean')) {
function _search_bucket_clean($s) {
    $s = (string)$s;
    if (substr($s, 0, 6) === '@@HTML' || substr($s, 0, 6) === '@@JSON') $s = substr($s, 6);
    if (strpos($s, '<') !== false) $s = preg_replace('/<[^>]*>/', '', $s);
    return _search_js_trim($s);
}
}

if (!function_exists('_search_bucket_num')) {
function _search_bucket_num($raw) {
    $str = trim((string)$raw);
    if ($str === '') return false;
    $isNegative = (substr($str, 0, 1) === '(' && substr($str, -1) === ')');
    $clean = preg_replace('/[$,()%\x02]/u', '', $str);
    if ($clean === null) return false;
    $clean = trim($clean);
    if ($clean === '' || !preg_match('/^[-+]?(\d+(\.\d*)?|\.\d+)$/D', $clean)) return false;
    $num = (float)$clean;
    if (!is_finite($num)) return false;
    return $isNegative ? -$num : $num;
}
}

if (!function_exists('_search_bucket_int')) {
function _search_bucket_int($n) { return number_format(round($n)); }
}

if (!function_exists('_search_bucket_compact')) {
function _search_bucket_compact($n) {
    static $U = array(array(1000000000, 'B'), array(1000000, 'M'), array(1000, 'K'));
    foreach ($U as $u) {
        if (abs($n) >= $u[0]) {
            $v = $n / $u[0];
            if ($v == floor($v)) return ((string)(int)$v) . $u[1];
            if (round($v * 10) / 10 == $v) return rtrim(rtrim(number_format($v, 1, '.', ''), '0'), '.') . $u[1];
            break;
        }
    }
    return number_format(round($n));
}
}

if (!function_exists('_search_bucket_compact_parse')) {
function _search_bucket_compact_parse($s) {
    if (!preg_match('/^\$?\s*(-?[\d,]*\.?\d+)\s*([KMB])?$/iD', trim((string)$s), $m)) return null;
    $n = (float)str_replace(',', '', $m[1]);
    $u = strtoupper(isset($m[2]) ? $m[2] : '');
    if ($u === 'K') $n *= 1000; elseif ($u === 'M') $n *= 1000000; elseif ($u === 'B') $n *= 1000000000;
    return $n;
}
}

if (!function_exists('_search_bucket_date_label')) {
function _search_bucket_date_label($split, $s) {
    static $rank = array('year' => 0, 'month' => 1, 'day' => 2, 'second' => 3);
    static $minGran = array('year' => 0, 'fy' => 1, 'yq' => 1, 'fyq' => 1, 'ym' => 1, 'quarter' => 1, 'fquarter' => 1,
        'month' => 1, 'monthnum' => 1, 'dow' => 2, 'hour' => 3);
    static $MO = array('Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec');
    static $DW = array('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun');
    $s = _search_bucket_clean($s);
    if ($s === '' || !isset($minGran[$split])) return $s;
    $p = _search_parse_date($s);
    if ($p === false) return $s;
    if (!isset($rank[$p['gran']]) || $rank[$p['gran']] < $minGran[$split]) return $s;
    $ts = $p['ts'];
    $y = (int)date('Y', $ts); $m1 = (int)date('n', $ts); $h = (int)date('G', $ts);
    $fy = ($m1 >= 7) ? $y + 1 : $y;
    $fy2 = 'FY' . substr((string)$fy, -2);
    $fq = intdiv(($m1 + 5) % 12, 3) + 1;   // Jul = FQ1
    $q = intdiv($m1 - 1, 3) + 1;
    switch ($split) {
        case 'year':     return (string)$y;
        case 'fy':       return $fy2;
        case 'yq':       return $y . ' Q' . $q;
        case 'fyq':      return $fy2 . ' Q' . $fq;
        case 'ym':       return $MO[$m1 - 1] . ' ' . $y;
        case 'quarter':  return 'Q' . $q;
        case 'fquarter': return 'FQ' . $fq;
        case 'month':    return $MO[$m1 - 1];
        case 'monthnum': return str_pad((string)$m1, 2, '0', STR_PAD_LEFT);
        case 'dow':      return $DW[((int)date('N', $ts)) - 1];
        case 'hour':     return str_pad((string)$h, 2, '0', STR_PAD_LEFT) . ':00';
    }
    return $s;
}
}

if (!function_exists('_search_bucket_bin_label')) {
function _search_bucket_bin_label($split, $s, $width) {
    $s = _search_bucket_clean($s);
    if ($s === '') return '';
    $n = _search_bucket_num($s);
    if ($n === false) return $s;
    if ($split === 'binlog') {
        if (!($n >= 1)) return '< 1';
        $lo = 1;
        while ($n >= $lo * 10 && $lo < 1e15) $lo *= 10;
        return _search_bucket_int($lo) . ' – ' . _search_bucket_int($lo * 10 - 1);
    }
    $w = ($width && $width > 0) ? $width : 1;
    $lo2 = floor($n / $w) * $w;
    return _search_bucket_int($lo2) . ' – ' . _search_bucket_int($lo2 + $w - 1);
}
}

if (!function_exists('_search_bucket_bins_label')) {
function _search_bucket_bins_label($s, $edges) {
    $s = _search_bucket_clean($s);
    if ($s === '') return '';
    if (!is_array($edges) || !count($edges)) return $s;
    $n = _search_bucket_num($s);
    if ($n === false) return $s;
    $last = count($edges) - 1;
    if ($n < $edges[0]) return 'below ' . _search_bucket_compact($edges[0]);
    for ($i = $last; $i >= 0; $i--) {
        if ($n >= $edges[$i]) {
            return ($i === $last)
                ? 'above ' . _search_bucket_compact($edges[$i])
                : _search_bucket_compact($edges[$i]) . ' – ' . _search_bucket_compact($edges[$i + 1]);
        }
    }
    return 'below ' . _search_bucket_compact($edges[0]);
}
}

if (!function_exists('_search_bucket_labels')) {
function _search_bucket_labels($b, $text) {
    static $CH = array('dsemi' => ';', 'dpipe' => '|', 'dcomma' => ',', 'dtab' => "\t");
    $s = (string)$text;
    if ($b['delim'] !== null) {
        if ($b['delim'] === 'dnl') $parts = preg_split('/\r\n|\r|\n/', $s);
        elseif ($b['delim'] === 'dspace') $parts = preg_split('/ +/', $s);
        else $parts = explode($CH[$b['delim']], $s);
        $out = array(); $seen = array();   // '#'-prefixed keys: a value like "2025" must not become an int key
        foreach ((array)$parts as $p) {
            $p = trim($p, " \t\n\r\0\x0B");
            if ($p === '' || isset($seen['#' . $p])) continue;
            $seen['#' . $p] = true;
            $out[] = $p;
        }
        return $out;
    }
    if ($b['split'] === 'bins') $l = _search_bucket_bins_label($s, $b['edges']);
    elseif ($b['kind'] === 'bin') $l = _search_bucket_bin_label($b['split'], $s, $b['width']);
    else $l = _search_bucket_date_label($b['split'], $s);
    $l = (string)$l;
    return ($l === '') ? array() : array($l);
}
}

if (!function_exists('_search_bucket_sort_val1')) {
function _search_bucket_sort_val1($split, $s) {
    static $MO = array('Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec');
    static $DW = array('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun');
    if ($split === 'bins') {
        if (preg_match('/^below /u', $s)) return -1e12;
        if (preg_match('/^above (.+)$/uD', $s, $m)) return _search_bucket_compact_parse($m[1]);
        if (preg_match('/^(.+?) – (.+)$/uD', $s, $m)) return _search_bucket_compact_parse($m[1]);
        return null;
    }
    if ($split === 'bin' || $split === 'binlog') {
        if (preg_match('/^< /u', $s)) return -1e12;
        if (preg_match('/^(-?[\d,]+)/', $s, $m)) return (float)str_replace(',', '', $m[1]);
        return null;
    }
    switch ($split) {
        case 'year':     return preg_match('/^\d{4}$/D', $s) ? (int)$s : null;
        case 'fy':       if (!preg_match('/^FY(\d{2})$/iD', $s, $m)) return null; $y = (int)$m[1]; return $y + ($y <= 68 ? 2000 : 1900);
        case 'yq':       return preg_match('/^(\d{4}) Q([1-4])$/D', $s, $m) ? ((int)$m[1]) * 10 + (int)$m[2] : null;
        case 'fyq':      if (!preg_match('/^FY(\d{2}) Q([1-4])$/iD', $s, $m)) return null; $y = (int)$m[1]; $y += ($y <= 68 ? 2000 : 1900); return $y * 10 + (int)$m[2];
        case 'ym':
            if (!preg_match('/^([A-Za-z]{3}) (\d{4})$/D', $s, $m)) return null;
            $i = array_search($m[1], $MO, true);
            return ($i === false) ? null : ((int)$m[2]) * 100 + $i + 1;
        case 'quarter':  return preg_match('/^Q([1-4])$/iD', $s, $m) ? (int)$m[1] : null;
        case 'fquarter': return preg_match('/^FQ([1-4])$/iD', $s, $m) ? (int)$m[1] : null;
        case 'month':    $i = array_search($s, $MO, true); return ($i === false) ? null : $i + 1;
        case 'monthnum': return preg_match('/^(0[1-9]|1[0-2])$/D', $s) ? (int)$s : null;
        case 'dow':      $i = array_search($s, $DW, true); return ($i === false) ? null : $i;
        case 'hour':     return preg_match('/^([01]\d|2[0-3]):00$/D', $s, $m) ? (int)$m[1] : null;
    }
    return null;
}
}

if (!function_exists('_search_bucket_cap')) {
function _search_bucket_cap($m) { return strtoupper(substr($m[0], 0, 1)) . strtolower(substr($m[0], 1)); }
}

if (!function_exists('_search_bucket_sort_val')) {
function _search_bucket_sort_val($split, $s) {
    $s = (string)$s;
    if ($split === null || $s === '') return null;
    $n = _search_bucket_sort_val1($split, $s);
    if ($n === null) {
        $t = preg_replace_callback('/[A-Za-z]+/', '_search_bucket_cap', $s);
        $n = ($t !== null && $t !== $s) ? _search_bucket_sort_val1($split, $t) : null;
    }
    return ($n === null || is_nan((float)$n)) ? null : (float)$n;
}
}

if (!function_exists('_search_bucket_order')) {
function _search_bucket_order($b, $op, $value, $label) {
    if ($b['delim'] !== null || !in_array($op, array('>', '<', '>=', '<='), true)) return null;
    $v = _search_js_trim((string)$value);
    $q = substr($v, 0, 1);
    if (strlen($v) > 1 && ($q === "'" || $q === '"') && substr($v, -1) === $q) $v = _search_js_trim(substr($v, 1, -1));
    $a = _search_bucket_sort_val($b['split'], $label);
    $c = _search_bucket_sort_val($b['split'], $v);
    if ($a === null || $c === null) return null;
    if ($op === '>') return $a > $c;
    if ($op === '<') return $a < $c;
    if ($op === '>=') return $a >= $c;
    return $a <= $c;
}
}

if (!function_exists('_search_bucket_test')) {
function _search_bucket_test($b, $op, $value, $text, $row, $columns) {
    $ls = _search_bucket_labels($b, $text);
    if ($b['delim'] === null) {
        $l = count($ls) ? $ls[0] : '';
        $o = _search_bucket_order($b, $op, $value, $l);
        return ($o !== null) ? $o : (bool)php_test_search_condition($op, $value, $l, $row, $columns);
    }
    if (!count($ls)) return (bool)php_test_search_condition($op, $value, '', $row, $columns);
    $neg = ($op === '!=' || $op === '<>' || $op === '!/');
    foreach ($ls as $l) {
        if ((bool)php_test_search_condition($op, $value, $l, $row, $columns) !== $neg) return !$neg;
    }
    return $neg;
}
}

if (!function_exists('_search_bucket_part')) {
function _search_bucket_part($part, $rowUpper, $row, $columns, $virtualCols) {
    if ($part['bucket']['kind'] === 'copies') return _search_copies_part($part, $rowUpper, $row, $columns, $virtualCols);   // (2026-12-12, copies)
    $b = $part['bucket'];
    $up = strtoupper((string)$b['base']);   // a nested sub-column's key (_search_get_virtual_columns)
    $upR = _search_ukey((string)$b['base']);   // (apibatch6 #34c) the row's key
    if (!empty($virtualCols) && isset($virtualCols[$up])) {
        // (jsonsweep N3) a negation holds only when it holds for EVERY nested value (no value's bucket is the one
        // excluded); `!= empty` stays "any value"
        $neg = ($part['op'] === '!=' || $part['op'] === '<>' || $part['op'] === '!/') && !_search_is_empty_kw($part['value']);
        foreach ($virtualCols[$up] as $vVal) {
            $ok = _search_bucket_test($b, $part['op'], $part['value'], $vVal, $row, $columns);
            if ($ok && !$neg) return true;
            if (!$ok && $neg) return false;
        }
        return $neg;
    }
    $_raw = _search_bucket_test($b, $part['op'], $part['value'], _search_get_cell_value($b['base'], $rowUpper), $row, $columns);
    // (jsonsweep2 U5) a nested table's OWN column (keyword_category:dsemi = USDA): its tables' values too, as a plain
    // condition reads them (jsonsweep N1). Positive operators: the text OR any value; != <> !/: the text AND no value
    // passing the positive form (= for != <>, the pattern for !/); `= empty` / `!= empty`: no value / one is filled.
    // Twin: main.js penumbraSearchBucketPart (_epqNestedAny, own).
    if (isset($rowUpper[$upR]) && is_string($rowUpper[$upR]) && strpos($rowUpper[$upR], '@@JSON') === 0
            && ($_own = _search_own_nested_values($rowUpper[$upR])) !== null) {
        $_op = $part['op'];
        $_neg = ($_op === '!=' || $_op === '<>' || $_op === '!/');
        if (_search_is_empty_kw($part['value'])) {
            $_filled = false;
            foreach ($_own as $_ov) { if (trim($_ov) !== '') { $_filled = true; break; } }
            $_n = ($_op === '=') ? !$_filled : $_filled;
        } elseif ($_neg) {
            $_n = true;
            foreach ($_own as $_ov) {
                if ($_op === '!/' ? !_search_bucket_test($b, '!/', $part['value'], $_ov, $row, $columns)
                                  : _search_bucket_test($b, '=', $part['value'], $_ov, $row, $columns)) { $_n = false; break; }
            }
        } else {
            $_n = false;
            foreach ($_own as $_ov) {
                if (_search_bucket_test($b, $_op, $part['value'], $_ov, $row, $columns)) { $_n = true; break; }
            }
        }
        return $_neg ? ($_raw && $_n) : ($_raw || $_n);
    }
    return $_raw;
}
}

if (!function_exists('_search_bucket_nice_width')) {
function _search_bucket_nice_width($min, $max) {
    $range = $max - $min;
    if (!($range > 0)) return 1;
    $raw = $range / 10;
    $p = pow(10, floor(log10($raw)));
    $w = 10 * $p;
    if ($raw <= 1 * $p) $w = 1 * $p; elseif ($raw <= 2 * $p) $w = 2 * $p; elseif ($raw <= 5 * $p) $w = 5 * $p;
    return max(1, (int)round($w));
}
}

if (!function_exists('_search_bucket_auto_width')) {
function _search_bucket_auto_width($data, $viewMode, $base) {
    $key = strtoupper((string)$base); $min = INF; $max = -INF; $realKey = null;
    $rowsets = array();
    if ($viewMode === 'grouped') {
        foreach ((array)$data as $group) {
            if (!is_array($group)) continue;
            if (isset($group['rows']) && is_array($group['rows'])) $rowsets[] = $group['rows'];
            elseif (isset($group[0]) && is_array($group[0])) $rowsets[] = $group;
        }
    } else {
        $rowsets[] = (array)$data;
    }
    foreach ($rowsets as $rows) {
        foreach ($rows as $r) {
            if (!is_array($r)) continue;
            if ($realKey === null || !array_key_exists($realKey, $r)) {
                $realKey = null;
                foreach ($r as $k => $unused) { if (strtoupper((string)$k) === $key) { $realKey = $k; break; } }
                if ($realKey === null) continue;
            }
            $n = _search_bucket_num(_search_bucket_clean((string)$r[$realKey]));
            if ($n === false) continue;
            if ($n < $min) $min = $n;
            if ($n > $max) $max = $n;
        }
    }
    return ($min <= $max) ? _search_bucket_nice_width($min, $max) : 1;
}
}

if (!function_exists('_search_bucket_auto_widths')) {
function _search_bucket_auto_widths($parts, $data, $viewMode) {
    foreach ($parts as $i => $p) {
        if (!is_array($p) || !isset($p['type'])) continue;
        if ($p['type'] === 'group' && isset($p['parts'])) { $parts[$i]['parts'] = _search_bucket_auto_widths($p['parts'], $data, $viewMode); continue; }
        if (!isset($p['bucket']) || $p['bucket']['split'] !== 'bin' || $p['bucket']['width'] !== null) continue;
        $parts[$i]['bucket']['width'] = _search_bucket_auto_width($data, $viewMode, $p['bucket']['base']);
    }
    return $parts;
}
}

if (!function_exists('_search_copies_key')) {
function _search_copies_key($text) { return _search_js_trim(penumbra_fold(_search_js_trim((string)$text))); }
}

if (!function_exists('_search_copies_keys')) {
function _search_copies_keys($base, $rowUpper, $virtualCols) {
    $up = strtoupper((string)$base);
    if (!empty($virtualCols) && isset($virtualCols[$up])) {
        $out = array();
        foreach ($virtualCols[$up] as $v) { $k = _search_copies_key($v); if (!in_array($k, $out, true)) $out[] = $k; }
        return $out ? $out : array('');
    }
    return array(_search_copies_key(_search_get_cell_value($base, $rowUpper)));
}
}

if (!function_exists('_search_copies_in')) {
function _search_copies_in($parts) {
    foreach ((array)$parts as $p) {
        if (isset($p['bucket']) && $p['bucket']['kind'] === 'copies') return true;
        if (isset($p['type']) && $p['type'] === 'group' && _search_copies_in($p['parts'])) return true;
    }
    return false;
}
}

if (!function_exists('_search_copies_bases')) {
function _search_copies_bases($parts, $deep) {
    $out = array();
    foreach ($parts as $p) {
        if (isset($p['bucket']) && $p['bucket']['kind'] === 'copies') $out[_search_ukey((string)$p['bucket']['base'])] = $p['bucket']['base'];
        elseif ($deep && $p['type'] === 'group') $out += _search_copies_bases($p['parts'], true);
    }
    return $out;
}
}

if (!function_exists('_search_copies_put')) {
function _search_copies_put($parts, $near, $wide) {
    foreach ($parts as $i => $p) {
        if ($p['type'] === 'group') $parts[$i]['parts'] = _search_copies_put($p['parts'], $wide, $wide);
        elseif (isset($p['bucket']) && $p['bucket']['kind'] === 'copies') {
            $bu = _search_ukey((string)$p['bucket']['base']);
            $parts[$i]['bucket']['counts'] = isset($near[$bu]) ? $near[$bu] : array();
        }
    }
    return $parts;
}
}

if (!function_exists('_search_copies_prep')) {
function _search_copies_prep($parsed, $rows, $columns, $requireRowMatch = false) {
    if (!_search_copies_in($parsed)) return $parsed;
    if (count($parsed) === 1 && $parsed[0]['type'] === 'group') {   // parentheses round the whole filter say nothing
        $parsed[0]['parts'] = _search_copies_prep($parsed[0]['parts'], $rows, $columns, $requireRowMatch);
        return $parsed;
    }
    $or = false; $rest = array(); $inGroups = array();
    foreach ($parsed as $p) {
        if ($p['type'] === 'logical') { if ($p['op'] === 'or') $or = true; continue; }
        if (isset($p['bucket']) && $p['bucket']['kind'] === 'copies') continue;
        if ($p['type'] === 'group' && _search_copies_in($p['parts'])) { $inGroups[] = $p; continue; }
        if ($rest) $rest[] = array('type' => 'logical', 'op' => 'and');
        $rest[] = $p;
    }
    $nearBases = $or ? array() : _search_copies_bases($parsed, false);   // counted over what the other conditions keep
    $wideBases = _search_copies_bases($or ? $parsed : $inGroups, true);  // over every row
    $near = array_fill_keys(array_keys($nearBases), array());
    $wide = array_fill_keys(array_keys($wideBases), array());
    foreach ($rows as $row) {
        $rowUpper = array();
        foreach ($row as $k => $v) $rowUpper[_search_ukey($k)] = $v;
        $virtualCols = _search_get_virtual_columns($row);
        foreach ($wideBases as $bu => $base) {
            foreach (_search_copies_keys($base, $rowUpper, $virtualCols) as $k) {
                if ($k !== '') $wide[$bu][$k] = isset($wide[$bu][$k]) ? $wide[$bu][$k] + 1 : 1;
            }
        }
        if (!$nearBases || ($rest && !php_evaluate_search_row($row, $rest, $columns, $requireRowMatch))) continue;
        foreach ($nearBases as $bu => $base) {
            foreach (_search_copies_keys($base, $rowUpper, $virtualCols) as $k) {
                if ($k !== '') $near[$bu][$k] = isset($near[$bu][$k]) ? $near[$bu][$k] + 1 : 1;
            }
        }
    }
    return _search_copies_put($parsed, $or ? $wide : $near, $wide);
}
}

if (!function_exists('_search_copies_part')) {
function _search_copies_part($part, $rowUpper, $row, $columns, $virtualCols) {
    $counts = $part['bucket']['counts'];
    $neg = ($part['op'] === '!=' || $part['op'] === '<>' || $part['op'] === '!/');
    foreach (_search_copies_keys($part['bucket']['base'], $rowUpper, $virtualCols) as $k) {
        $n = ($k === '') ? 0 : (isset($counts[$k]) ? $counts[$k] : 1);
        if ((bool)php_test_search_condition($part['op'], $part['value'], (string)$n, $row, $columns) !== $neg) return !$neg;
    }
    return $neg;
}
}

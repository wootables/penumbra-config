window.__CORPUS = {
    "columns": [
        "NAME",
        "N",
        "AMOUNT",
        "DT",
        "DUP",
        "MB",
        "MT",
        "MW",
        "MH",
        "ME",
        "TERM",
        "ENT",
        "JS",
        "CODE",
        "BAL",
        "COST (K)",
        "DEAN'S PICK",
        "PAID, NET",
        "PI",
        "ODD"
    ],
    "rows": [
        {
            "NAME": "Alpha",
            "N": "1",
            "AMOUNT": "1200.50",
            "DT": "01-JAN-24",
            "DUP": "10",
            "MB": "",
            "MT": "P",
            "MW": "  ",
            "MH": "@@HTML<b>Hi</b>",
            "ME": "",
            "TERM": "Fall term",
            "ENT": "O&apos;Kane",
            "JS": "@@JSON[]",
            "CODE": "&#65601;",
            "BAL": "$1,250.50",
            "COST (K)": "5",
            "DEAN'S PICK": "yes",
            "PAID, NET": "3",
            "PI": "O&#039;Brien",
            "ODD": "Lee (Bo"
        },
        {
            "NAME": "Beta",
            "N": "2",
            "AMOUNT": "300.25",
            "DT": "15-MAR-24",
            "DUP": "20",
            "MB": "X",
            "MT": "Q",
            "MW": "X",
            "MH": "@@HTML<b>Hi</b>",
            "ME": "",
            "TERM": "Spring",
            "ENT": "Caf&eacute;",
            "JS": "y\u00a0",
            "CODE": "&#X41;",
            "BAL": "($500.00)",
            "COST (K)": "7",
            "DEAN'S PICK": "no",
            "PAID, NET": "4",
            "PI": "Smith, Ann",
            "ODD": "6&quot; pipe"
        },
        {
            "NAME": "Alpha",
            "N": "3",
            "AMOUNT": "45.00",
            "DT": "09-FEB-25",
            "DUP": "20",
            "MB": "",
            "MT": "Q",
            "MW": "  ",
            "MH": "Z",
            "ME": "",
            "TERM": "Fall",
            "ENT": "&lt;b&gt;Bold&lt;/b&gt;",
            "JS": "\u3000z",
            "CODE": "&#55357;&#56832;",
            "BAL": "$75.25",
            "COST (K)": "9",
            "DEAN'S PICK": "yes",
            "PAID, NET": "5",
            "PI": "Lee (Bo)",
            "ODD": "a, b (c"
        },
        {
            "NAME": "",
            "N": "4",
            "AMOUNT": "-75.75",
            "DT": "20-DEC-23",
            "DUP": "30",
            "MB": "Y",
            "MT": "P",
            "MW": "  ",
            "MH": "Z",
            "ME": "",
            "TERM": "Summer",
            "ENT": "<1% done",
            "JS": "",
            "CODE": "&#10000000000000067;",
            "BAL": "",
            "COST (K)": "1",
            "DEAN'S PICK": "",
            "PAID, NET": "6",
            "PI": "O&#039;Neil",
            "ODD": "it&#039;s"
        },
        {
            "NAME": "  ",
            "N": "5",
            "AMOUNT": "10000",
            "DT": "05-JUL-26",
            "DUP": "30",
            "MB": "X",
            "MT": "R",
            "MW": "X",
            "MH": "@@HTML<b>Hi</b>",
            "ME": "",
            "TERM": "Spring",
            "ENT": "x&nbsp;",
            "JS": "",
            "CODE": "",
            "BAL": "$3,000.00",
            "COST (K)": "2",
            "DEAN'S PICK": "no",
            "PAID, NET": "1",
            "PI": "Smith, Ann",
            "ODD": ""
        },
        {
            "NAME": "Gamma ",
            "N": "6",
            "AMOUNT": "0.333",
            "DT": "28-FEB-24",
            "DUP": "30",
            "MB": "",
            "MT": "R",
            "MW": "Y",
            "MH": "W",
            "ME": "",
            "TERM": "Winter",
            "ENT": "Crop &amp; Soil",
            "JS": "",
            "CODE": "",
            "BAL": "$10.00",
            "COST (K)": "3",
            "DEAN'S PICK": "yes",
            "PAID, NET": "2",
            "PI": "R&amp;D",
            "ODD": "x)"
        }
    ],
    "cases": [
        {
            "id": "sparkline_basic",
            "snippet": "sparkline(AMOUNT)"
        },
        {
            "id": "sparkline_group",
            "snippet": "sparkline(AMOUNT, NAME)"
        },
        {
            "id": "sparkline_color",
            "snippet": "sparkline(AMOUNT, NAME, #ff0000)"
        },
        {
            "id": "sparkline_count_col",
            "snippet": "sparkline(N)"
        },
        {
            "id": "sparkline_bad_col",
            "snippet": "sparkline(NOPE)"
        },
        {
            "id": "sparkline_no_args",
            "snippet": "sparkline()"
        },
        {
            "id": "plain_text",
            "snippet": "Just some prose with no functions."
        },
        {
            "id": "literal_number",
            "snippet": "Fiscal year 2026 total"
        },
        {
            "id": "literal_big_number",
            "snippet": "Value 12345.678 here"
        },
        {
            "id": "backtick_literal",
            "snippet": "Label `FY 2026` end"
        },
        {
            "id": "count",
            "snippet": "count()"
        },
        {
            "id": "count_cond",
            "snippet": "count(N>=2)"
        },
        {
            "id": "sum",
            "snippet": "sum(AMOUNT)"
        },
        {
            "id": "sum_scope_all",
            "snippet": "sum(AMOUNT, all)",
            "expect": "11,470.33"
        },
        {
            "id": "avg",
            "snippet": "avg(AMOUNT)"
        },
        {
            "id": "min_num",
            "snippet": "min(AMOUNT)"
        },
        {
            "id": "max_num",
            "snippet": "max(AMOUNT)"
        },
        {
            "id": "min_date",
            "snippet": "min(DT)"
        },
        {
            "id": "max_date",
            "snippet": "max(DT)"
        },
        {
            "id": "median",
            "snippet": "median(AMOUNT)"
        },
        {
            "id": "mode_text",
            "snippet": "mode(NAME)"
        },
        {
            "id": "distinct_text",
            "snippet": "distinct(NAME)"
        },
        {
            "id": "round_3dp",
            "snippet": "round(1234.5678, 3)"
        },
        {
            "id": "round_trailing0",
            "snippet": "round(5, 2)"
        },
        {
            "id": "round_default",
            "snippet": "round(2.34567)"
        },
        {
            "id": "fixed_2dp",
            "snippet": "fixed(1234.5, 2)"
        },
        {
            "id": "abs",
            "snippet": "abs(-5.5)"
        },
        {
            "id": "floor",
            "snippet": "floor(2.7)"
        },
        {
            "id": "ceil",
            "snippet": "ceil(2.1)"
        },
        {
            "id": "mod_float",
            "snippet": "mod(10.5, 3)"
        },
        {
            "id": "calc_basic",
            "snippet": "calc(2+3*4)"
        },
        {
            "id": "calc_modulo",
            "snippet": "calc(10 % 3)"
        },
        {
            "id": "calc_div",
            "snippet": "calc(10/3)"
        },
        {
            "id": "case_cond",
            "snippet": "case(count()>2, big, small)"
        },
        {
            "id": "string_upper",
            "snippet": "string(upper, hello world)"
        },
        {
            "id": "string_regex",
            "snippet": "string(regex_replace, abc123, [0-9]+, #)"
        },
        {
            "id": "nested_round_avg",
            "snippet": "round(avg(AMOUNT),3)"
        },
        {
            "id": "nested_calc_count",
            "snippet": "calc(count()*2)"
        },
        {
            "id": "nested_case_sum",
            "snippet": "case(sum(AMOUNT)>1000, over, under)"
        },
        {
            "id": "mixed_sentence",
            "snippet": "There are count() rows totalling sum(AMOUNT) dollars."
        },
        {
            "id": "progress_bar",
            "snippet": "progress_bar(30)"
        },
        {
            "id": "unknown_fn",
            "snippet": "tabs(5) should stay literal"
        },
        {
            "id": "string_uppercase",
            "snippet": "string(uppercase, hello world)"
        },
        {
            "id": "progress_bar_2arg",
            "snippet": "progress_bar(30, 100)"
        },
        {
            "id": "nest_round_avg4",
            "snippet": "round(avg(AMOUNT),4)"
        },
        {
            "id": "nest_round_sum1",
            "snippet": "round(sum(AMOUNT),1)"
        },
        {
            "id": "nest_calc_avg",
            "snippet": "calc(avg(AMOUNT)*2)"
        },
        {
            "id": "nest_calc_sum",
            "snippet": "calc(sum(AMOUNT)+1)"
        },
        {
            "id": "nest_abs_avg",
            "snippet": "abs(avg(AMOUNT))"
        },
        {
            "id": "nest_fixed_avg",
            "snippet": "fixed(avg(AMOUNT),4)"
        },
        {
            "id": "nest_case_avg",
            "snippet": "case(avg(AMOUNT)>1911.5, over, under)"
        },
        {
            "id": "df_iso",
            "snippet": "date_format(01-JAN-24, 'YYYY-MM-DD')"
        },
        {
            "id": "df_long",
            "snippet": "date_format(01-JAN-24, 'MMMM D, YYYY')"
        },
        {
            "id": "df_unquoted_comma",
            "snippet": "date_format(01-JAN-24, MMMM D, YYYY)"
        },
        {
            "id": "df_3char",
            "snippet": "date_format(15-MAR-24, 'ddd MMM DD')"
        },
        {
            "id": "df_ordinal",
            "snippet": "date_format(15-MAR-24, 'Do')"
        },
        {
            "id": "df_bracket_lit",
            "snippet": "date_format(15-MAR-24, '[Week of] MMM D')"
        },
        {
            "id": "df_1char",
            "snippet": "date_format(15-MAR-24, 'YY/M/D')"
        },
        {
            "id": "df_default_fmt",
            "snippet": "date_format(15-MAR-24)"
        },
        {
            "id": "df_bad_subject",
            "snippet": "date_format(NOPE, 'YYYY')"
        },
        {
            "id": "df_nested_min",
            "snippet": "date_format(min(DT), 'YYYY-MM-DD')"
        },
        {
            "id": "df_nested_max",
            "snippet": "date_format(max(DT), 'YYYY-MM-DD')"
        },
        {
            "id": "df_offset_days",
            "snippet": "date_format(01-JAN-24, 'YYYY-MM-DD', '+30 days')"
        },
        {
            "id": "df_offset_chain",
            "snippet": "date_format(01-JAN-24, 'YYYY-MM-DD', '+1 month', '+2 days')"
        },
        {
            "id": "df_offset_negative",
            "snippet": "date_format(15-MAR-24, 'YYYY-MM-DD', '-2 weeks')"
        },
        {
            "id": "df_offset_quoted_fmt",
            "snippet": "date_format(01-JAN-24, 'MMMM D, YYYY', '+45 days')"
        },
        {
            "id": "df_offset_only",
            "snippet": "date_format(01-JAN-24, '+30 days')"
        },
        {
            "id": "df_offset_hours",
            "snippet": "date_format(01-JAN-24, 'YYYY-MM-DD HH', '+36 hours')"
        },
        {
            "id": "df_offset_month_clamp",
            "snippet": "date_format(31-JAN-24, 'YYYY-MM-DD', '+1 month')"
        },
        {
            "id": "df_offset_nested_min",
            "snippet": "date_format(min(DT), 'YYYY-MM-DD', '+1 year')"
        },
        {
            "id": "df_offset_column",
            "snippet": "date_format(DT, 'YYYY-MM-DD', '-10 days')"
        },
        {
            "id": "df_offset_legacy_regression",
            "snippet": "date_format(20-DEC-23, dddd, MMMM D, YYYY)"
        },
        {
            "id": "df_offset_unquoted_mix",
            "snippet": "date_format(01-JAN-24, MMMM D, YYYY, +1 day)"
        },
        {
            "id": "dd_days_default",
            "snippet": "date_diff(15-MAR-24, 01-JAN-24)"
        },
        {
            "id": "dd_days_reversed",
            "snippet": "date_diff(01-JAN-24, 15-MAR-24)"
        },
        {
            "id": "dd_same_day",
            "snippet": "date_diff(01-JAN-24, 01-JAN-24, days)"
        },
        {
            "id": "dd_weeks",
            "snippet": "date_diff(15-MAR-24, 01-JAN-24, weeks)"
        },
        {
            "id": "dd_months",
            "snippet": "date_diff(15-MAR-24, 01-JAN-24, months)"
        },
        {
            "id": "dd_years",
            "snippet": "date_diff(05-JUL-26, 20-DEC-23, years)"
        },
        {
            "id": "dd_template",
            "snippet": "date_diff(05-JUL-26, 20-DEC-23, years, months and days)"
        },
        {
            "id": "dd_nested_minmax",
            "snippet": "date_diff(max(DT), min(DT), days)"
        },
        {
            "id": "dd_bad_subject",
            "snippet": "date_diff(NOPE, 01-JAN-24)"
        },
        {
            "id": "dd_big_no_commas",
            "snippet": "date_diff(05-JUL-26, 20-DEC-23, days)"
        },
        {
            "id": "now_default",
            "snippet": "now()"
        },
        {
            "id": "now_iso",
            "snippet": "now('YYYY-MM-DD')"
        },
        {
            "id": "now_offset_1",
            "snippet": "now('YYYY-MM-DD', '-1 year')"
        },
        {
            "id": "now_offset_chain",
            "snippet": "now('YYYY-MM-DD', '-1 year', '+6 days')"
        },
        {
            "id": "now_long",
            "snippet": "now('MMMM D, YYYY')"
        },
        {
            "id": "now_unquoted",
            "snippet": "now(MM/DD/YYYY)"
        },
        {
            "id": "now_bracket_lit",
            "snippet": "now('[Run on] MMM D')"
        },
        {
            "id": "rank_top",
            "snippet": "rank(1, AMOUNT)"
        },
        {
            "id": "rank_second",
            "snippet": "rank(2, AMOUNT)"
        },
        {
            "id": "rank_bottom",
            "snippet": "rank(-1, AMOUNT)"
        },
        {
            "id": "rank_cond",
            "snippet": "rank(1, AMOUNT, N>=3)"
        },
        {
            "id": "rank_zero",
            "snippet": "rank(0, AMOUNT)"
        },
        {
            "id": "rank_bad_col",
            "snippet": "rank(1, NOPE)"
        },
        {
            "id": "rank_text_col",
            "snippet": "rank(1, NAME)"
        },
        {
            "id": "pct_50",
            "snippet": "percentile(50, AMOUNT)"
        },
        {
            "id": "pct_0",
            "snippet": "percentile(0, AMOUNT)"
        },
        {
            "id": "pct_100",
            "snippet": "percentile(100, AMOUNT)"
        },
        {
            "id": "pct_90",
            "snippet": "percentile(90, AMOUNT)"
        },
        {
            "id": "pct_out_of_range",
            "snippet": "percentile(150, AMOUNT)"
        },
        {
            "id": "pct_bad_col",
            "snippet": "percentile(50, NOPE)"
        },
        {
            "id": "stddev_amount",
            "snippet": "stddev(AMOUNT)"
        },
        {
            "id": "stddev_n",
            "snippet": "stddev(N)"
        },
        {
            "id": "stddev_cond",
            "snippet": "stddev(AMOUNT, N>=3)"
        },
        {
            "id": "stddev_bad_col",
            "snippet": "stddev(NOPE)"
        },
        {
            "id": "lookup_by_n",
            "snippet": "lookup(NAME, N=1)"
        },
        {
            "id": "lookup_first_match",
            "snippet": "lookup(AMOUNT, NAME=Alpha)"
        },
        {
            "id": "lookup_no_match",
            "snippet": "lookup(NAME, N=99)"
        },
        {
            "id": "lookup_gte",
            "snippet": "lookup(AMOUNT, N>=5)"
        },
        {
            "id": "lookup_bad_col",
            "snippet": "lookup(NOPE, N=1)"
        },
        {
            "id": "wb_embedded_names",
            "snippet": "metadata(1) and resume(2) and informal(3) stay literal"
        },
        {
            "id": "wb_dateformat_fmt",
            "snippet": "date_format(01-JAN-24, 'YYYY') not format(...)"
        },
        {
            "id": "num_fixed_0dp",
            "snippet": "fixed(1234.5, 0)"
        },
        {
            "id": "num_fixed_3dp",
            "snippet": "fixed(0.333, 3)"
        },
        {
            "id": "num_round_neg",
            "snippet": "round(-75.75, 1)"
        },
        {
            "id": "num_calc_exponent",
            "snippet": "calc(1e3 + 1)"
        },
        {
            "id": "df_interior_year",
            "snippet": "date_format(01-JAN-24, 'DD-YYYY-MM')"
        },
        {
            "id": "prose_iso_date",
            "snippet": "Report window 2024-01-01 to 2024-12-31"
        },
        {
            "id": "rank_dup_top",
            "snippet": "rank(1, DUP)"
        },
        {
            "id": "rank_dup_2nd",
            "snippet": "rank(2, DUP)"
        },
        {
            "id": "rank_dup_3rd",
            "snippet": "rank(3, DUP)"
        },
        {
            "id": "rank_dup_bottom",
            "snippet": "rank(-1, DUP)"
        },
        {
            "id": "rank_dup_bot2",
            "snippet": "rank(-2, DUP)"
        },
        {
            "id": "distinct_dup",
            "snippet": "distinct(DUP)"
        },
        {
            "id": "progress_bar_thirds",
            "snippet": "progress_bar(1, 3)"
        },
        {
            "id": "data_prompt1",
            "snippet": "data(prompt1)"
        },
        {
            "id": "data_prompt2_year",
            "snippet": "data(prompt2)"
        },
        {
            "id": "data_prompt3",
            "snippet": "data(prompt3)"
        },
        {
            "id": "data_prompt_missing",
            "snippet": "data(prompt12)",
            "expect": "undefined"
        },
        {
            "id": "data_prompt_sentence",
            "snippet": "Unit data(prompt1) for FY data(prompt2)"
        },
        {
            "id": "data_prompt_nested",
            "snippet": "string(uppercase, data(prompt1))"
        },
        {
            "id": "data_named_unit",
            "snippet": "data(unit)"
        },
        {
            "id": "data_subtitle",
            "snippet": "data(subtitle)"
        },
        {
            "id": "data_byline",
            "snippet": "data(byline)"
        },
        {
            "id": "data_rowlimit",
            "snippet": "data(rowlimit)"
        },
        {
            "id": "data_unknown_key",
            "snippet": "data(nosuchkey)"
        },
        {
            "id": "me_fname",
            "snippet": "me(fname)"
        },
        {
            "id": "me_lname",
            "snippet": "me(lname)"
        },
        {
            "id": "me_email",
            "snippet": "me(email)"
        },
        {
            "id": "me_unityid",
            "snippet": "me(unityid)"
        },
        {
            "id": "me_default",
            "snippet": "me()"
        },
        {
            "id": "info_default",
            "snippet": "info()"
        },
        {
            "id": "mode_blank_majority",
            "snippet": "mode(MB)",
            "expect": "X"
        },
        {
            "id": "mode_tie_first_seen",
            "snippet": "mode(MT)",
            "expect": "P"
        },
        {
            "id": "mode_whitespace_is_blank",
            "snippet": "mode(MW)",
            "expect": "X"
        },
        {
            "id": "mode_html_marker",
            "snippet": "mode(MH)",
            "expect": "<b>Hi</b>"
        },
        {
            "id": "mode_all_blank",
            "snippet": "[mode(ME)]",
            "expect": "[N/A]"
        },
        {
            "id": "mode_empty_set",
            "snippet": "[mode(NAME, N > 99)]",
            "expect": "[N/A]"
        },
        {
            "id": "data_prompt7",
            "snippet": "data(prompt7)",
            "expect": "seventh"
        },
        {
            "id": "data_prompt10",
            "snippet": "data(prompt10)",
            "expect": "tenth"
        },
        {
            "id": "rank_scope_all",
            "snippet": "rank(1, AMOUNT, all)",
            "expect": "10,000"
        },
        {
            "id": "rank_scope_bottom_all",
            "snippet": "rank(-1, AMOUNT, all)",
            "expect": "-75.75"
        },
        {
            "id": "rank_scope_total",
            "snippet": "rank(1, AMOUNT, total)",
            "expect": "10,000"
        },
        {
            "id": "rank_scope_cond_all",
            "snippet": "rank(1, AMOUNT, N <= 3, all)",
            "expect": "1,200.5"
        },
        {
            "id": "count_bare_all_is_condition",
            "snippet": "count(all)",
            "expect": "2"
        },
        {
            "id": "cf_apos",
            "snippet": "count(ENT = OKane)",
            "expect": "1"
        },
        {
            "id": "cf_named",
            "snippet": "count(ENT contains eacute)",
            "expect": "1"
        },
        {
            "id": "cf_order",
            "snippet": "count(ENT = //Bold//)",
            "expect": "1"
        },
        {
            "id": "cf_lt",
            "snippet": "count(ENT contains done)",
            "expect": "1"
        },
        {
            "id": "cf_nbsp",
            "snippet": "count(ENT = //x//)",
            "expect": "1"
        },
        {
            "id": "cf_amp_guard",
            "snippet": "count(ENT = \"Crop & Soil\")",
            "expect": "1"
        },
        {
            "id": "cf_json",
            "snippet": "count(JS contains json)",
            "expect": "1"
        },
        {
            "id": "cf_trim_nbsp",
            "snippet": "count(JS = //y//)",
            "expect": "1"
        },
        {
            "id": "cf_trim_ideo",
            "snippet": "count(JS = //z//)",
            "expect": "1"
        },
        {
            "id": "cf_code_wide",
            "snippet": "sum(N, CODE = //A//)",
            "expect": "1"
        },
        {
            "id": "cf_code_pair",
            "snippet": "count(CODE = //\ud83d\ude00//)",
            "expect": "1"
        },
        {
            "id": "cf_code_long",
            "snippet": "count(CODE = //D//)",
            "expect": "1"
        },
        {
            "id": "cf_code_upperx",
            "snippet": "count(CODE contains x41)",
            "expect": "1"
        },
        {
            "id": "cf_global",
            "snippet": "count(eacute)",
            "expect": "1"
        },
        {
            "id": "hash_count_le",
            "snippet": "count(# <= 3)",
            "expect": "3"
        },
        {
            "id": "hash_count_set",
            "snippet": "count(# = /^(?:1|3)$/)",
            "expect": "2"
        },
        {
            "id": "hash_sum",
            "snippet": "sum(AMOUNT, # <= 2)",
            "expect": "1,500.75"
        },
        {
            "id": "hash_lookup",
            "snippet": "lookup(NAME, # = 2)",
            "expect": "Beta"
        },
        {
            "id": "nest_round_max",
            "snippet": "round(max(BAL), 0)",
            "expect": "3,000"
        },
        {
            "id": "nest_abs_min",
            "snippet": "abs(min(BAL))",
            "expect": "500"
        },
        {
            "id": "nest_calc_max",
            "snippet": "calc(max(BAL) * 2)",
            "expect": "6,000"
        },
        {
            "id": "nest_calc_minus_neg",
            "snippet": "calc(5-min(BAL))",
            "expect": "505"
        },
        {
            "id": "nest_calc_minus_neg_sp",
            "snippet": "calc(5 - min(BAL))",
            "expect": "505"
        },
        {
            "id": "nest_count_eq_max",
            "snippet": "count(BAL = max(BAL))",
            "expect": "1"
        },
        {
            "id": "nest_count_lt_max",
            "snippet": "count(BAL < max(BAL))",
            "expect": "4"
        },
        {
            "id": "nest_calc_lookup",
            "snippet": "calc(lookup(BAL, N = 1) * 2)",
            "expect": "2,501"
        },
        {
            "id": "nest_round_lookup",
            "snippet": "round(lookup(BAL, N = 1), 0)",
            "expect": "1,251"
        },
        {
            "id": "nest_round_lookup_neg",
            "snippet": "round(lookup(BAL, N = 2), 0)",
            "expect": "-500"
        },
        {
            "id": "nest_case_max_gt",
            "snippet": "case(max(BAL) > 2000, 'big', 'small')",
            "expect": "big"
        },
        {
            "id": "nest_case_lookup_eq",
            "snippet": "case(lookup(BAL, N = 1) = 1250.5, 'same', 'other')",
            "expect": "same"
        },
        {
            "id": "nest_case_min_neg",
            "snippet": "case(min(BAL) < 0, 'over', 'fine')",
            "expect": "over"
        },
        {
            "id": "nest_fixed_max",
            "snippet": "fixed(max(BAL), 1)",
            "expect": "3,000.0"
        },
        {
            "id": "nest_mod_max",
            "snippet": "mod(max(BAL), 7)",
            "expect": "4"
        },
        {
            "id": "nest_round_avg",
            "snippet": "round(avg(BAL), 2)",
            "expect": "767.15"
        },
        {
            "id": "nest_calc_sum_max",
            "snippet": "calc(sum(BAL) - max(BAL))",
            "expect": "835.75"
        },
        {
            "id": "nest_calc_paren",
            "snippet": "calc((max(BAL) - min(BAL)) / 2)",
            "expect": "1,750"
        },
        {
            "id": "nest_calc_rank",
            "snippet": "calc(rank(2, BAL) + 1)",
            "expect": "1,251.5"
        },
        {
            "id": "nest_calc_in_text",
            "snippet": "Half of it (all of it) is calc(max(BAL) / 2).",
            "expect": "Half of it (all of it) is 1,500."
        },
        {
            "id": "nest_case_text_comma",
            "snippet": "case(1 = 1, lookup(PI, N = 2), 'none')",
            "expect": "Smith, Ann"
        },
        {
            "id": "nest_upper_text_comma",
            "snippet": "string(uppercase, lookup(PI, N = 2))",
            "expect": "SMITH, ANN"
        },
        {
            "id": "nest_case_mode_comma",
            "snippet": "case(mode(PI) = 'Smith, Ann', 'Ann leads', 'other')",
            "expect": "Ann leads"
        },
        {
            "id": "nest_case_text_paren",
            "snippet": "case(1 = 1, lookup(PI, N = 3), 'none')",
            "expect": "Lee (Bo)"
        },
        {
            "id": "nest_upper_case_comma",
            "snippet": "string(uppercase, case(1 = 1, 'Smith, Ann', 0))",
            "expect": "SMITH, ANN"
        },
        {
            "id": "nest_case_case_comma",
            "snippet": "case(1 = 2, 0, case(1 = 1, 'a, b (c)', 0))",
            "expect": "a, b (c)"
        },
        {
            "id": "quoted_call",
            "snippet": "\"count()\" rows",
            "expect": "\"6\" rows"
        },
        {
            "id": "quoted_call_single",
            "snippet": "The 'count()' rows",
            "expect": "The '6' rows"
        },
        {
            "id": "quoted_call_cond",
            "snippet": "There are \"count(DEAN'S PICK = yes)\" of them",
            "expect": "There are \"3\" of them"
        },
        {
            "id": "quoted_call_sum",
            "snippet": "\"sum({COST (K)})\" and \"count()\"",
            "expect": "\"27\" and \"6\""
        },
        {
            "id": "quoted_words",
            "snippet": "\"Total 1000\" of sum(COST (K))",
            "expect": "\"Total 1,000\" of 27"
        },
        {
            "id": "inch_then_call",
            "snippet": "5\" pipe, count() rows",
            "expect": "5\" pipe, 6 rows"
        },
        {
            "id": "quote_unclosed_prose",
            "snippet": "a \"quote never closed count()",
            "expect": "a \"quote never closed 6"
        },
        {
            "id": "quoted_case",
            "snippet": "\"case(1 = 1, 'yes (all)', 'no')\"",
            "expect": "\"yes (all)\""
        },
        {
            "id": "brace_sum",
            "snippet": "sum({COST (K)})",
            "expect": "27"
        },
        {
            "id": "brace_sum_cond",
            "snippet": "sum({COST (K)}, {Dean's pick} = yes, all)",
            "expect": "17"
        },
        {
            "id": "brace_sum_comma",
            "snippet": "sum({PAID, NET})",
            "expect": "21"
        },
        {
            "id": "brace_count_comma",
            "snippet": "count({PAID, NET} > 3)",
            "expect": "3"
        },
        {
            "id": "brace_avg",
            "snippet": "avg({cost (k)}, {PAID, NET} <= 2)",
            "expect": "2.5"
        },
        {
            "id": "brace_max",
            "snippet": "max({ COST (K) })",
            "expect": "9"
        },
        {
            "id": "brace_median",
            "snippet": "median({COST (K)})",
            "expect": "4"
        },
        {
            "id": "brace_distinct",
            "snippet": "distinct({Dean's pick})",
            "expect": "2"
        },
        {
            "id": "brace_mode",
            "snippet": "mode({Dean's pick})",
            "expect": "yes"
        },
        {
            "id": "brace_rank",
            "snippet": "rank(1, {COST (K)})",
            "expect": "9"
        },
        {
            "id": "brace_percentile",
            "snippet": "percentile(50, {COST (K)})",
            "expect": "4"
        },
        {
            "id": "brace_lookup",
            "snippet": "lookup({Dean's pick}, N = 2)",
            "expect": "no"
        },
        {
            "id": "brace_nested",
            "snippet": "calc(sum({COST (K)}) / count())",
            "expect": "4.5"
        },
        {
            "id": "brace_regex_count",
            "snippet": "count(N = /^\\d{1,2}$/)",
            "expect": "6"
        },
        {
            "id": "brace_text_kept",
            "snippet": "case(1 = 1, 'a {b, c} d', 0)",
            "expect": "a {b, c} d"
        },
        {
            "id": "brace_unknown",
            "snippet": "sum({No such column})",
            "expect": "NaN"
        },
        {
            "id": "apos_scope",
            "snippet": "count({Dean's pick} = yes, all)",
            "expect": "3"
        },
        {
            "id": "apos_two_calls",
            "snippet": "count({Dean's pick} = yes) and count({Dean's pick} = no)",
            "expect": "3 and 2"
        },
        {
            "id": "apos_two_values",
            "snippet": "count(PI = O'Brien) and count(PI = O'Neil)",
            "expect": "1 and 1"
        },
        {
            "id": "apos_prose_and_call",
            "snippet": "The dean's count({Dean's pick} = yes) isn't count({Dean's pick} = no)",
            "expect": "The dean's 3 isn't 2"
        },
        {
            "id": "apos_escaped_text",
            "snippet": "case(count({Dean's pick} = yes) > 1, 'it\\'s many', 'few') of count()",
            "expect": "it's many of 6"
        },
        {
            "id": "apos_bare",
            "snippet": "count(Dean's pick = yes, all)",
            "expect": "3"
        },
        {
            "id": "nest_case_case_number",
            "snippet": "case(1 = 1, case(1 = 1, 'Total 5000, done', 0), 0)",
            "expect": "Total 5,000, done"
        },
        {
            "id": "nest_case_plain_number",
            "snippet": "case(1 = 1, 'Total 5000, done', 0)",
            "expect": "Total 5,000, done"
        },
        {
            "id": "nest_odd_paren",
            "snippet": "case(1 = 1, lookup(ODD, N = 1), 'none')",
            "expect": "Lee (Bo"
        },
        {
            "id": "nest_odd_inch",
            "snippet": "case(lookup(ODD, N = 2) != 'none', 'a pipe', 'none') of count()",
            "expect": "a pipe of 6"
        },
        {
            "id": "nest_odd_comma",
            "snippet": "case(1 = 1, lookup(ODD, N = 3), 'none')",
            "expect": "a, b (c"
        },
        {
            "id": "nest_odd_upper",
            "snippet": "string(uppercase, lookup(ODD, N = 3))",
            "expect": "A, B (C"
        },
        {
            "id": "nest_odd_cond",
            "snippet": "case(lookup(ODD, N = 1) = 'Lee (Bo' and 1 = 1, 'yes', 'no')",
            "expect": "yes"
        },
        {
            "id": "nest_odd_in_parens",
            "snippet": "case((lookup(ODD, N = 3) = 'x') or 1 = 1, 'yes', 'no')",
            "expect": "yes"
        },
        {
            "id": "apos_format_rule",
            "snippet": "format(cell, PI, PI = O'Brien, color:red) tail count()",
            "expect": "tail 6"
        },
        {
            "id": "apos_rewrite_rule",
            "snippet": "rewrite(PI, It's (the) one {PI}) tail count()",
            "expect": "tail 6"
        },
        {
            "id": "apos_attr_args",
            "snippet": "case(1 = 2, 'Open <b title='red'>now</b> (a), b', 'none') of count()",
            "expect": "none of 6"
        },
        {
            "id": "apos_attr_count",
            "snippet": "case(1 = 2, '<i title='a b'>We can't (count()), or won't</i> ', 'none') of count()",
            "expect": "none of 6"
        },
        {
            "id": "apos_text_one",
            "snippet": "case(1 = 1, 'The dean's list (all), here', 0) of count()",
            "expect": "The dean's list (all), here of 6"
        },
        {
            "id": "apos_text_two",
            "snippet": "case(1 = 1, 'It's the dean's, (a)', 0) of count()",
            "expect": "It's the dean's, (a) of 6"
        },
        {
            "id": "apos_text_call",
            "snippet": "case(1 = 1, 'It's (count()) of them', 0)",
            "expect": "It's (6) of them"
        },
        {
            "id": "apos_upper",
            "snippet": "string(uppercase, 'dean's, all')",
            "expect": "DEAN'S, ALL"
        },
        {
            "id": "apos_end_of_word",
            "snippet": "case(1 = 1, 'the sponsors', 'x') count()",
            "expect": "the sponsors 6"
        },
        {
            "id": "apos_odd_close",
            "snippet": "case(1 = 1, 'The dean's 1) list', 0) of count()",
            "expect": "The dean's 1) list of 6"
        },
        {
            "id": "apos_odd_open",
            "snippet": "case(1 = 1, 'The dean's (a list', 0) of count()",
            "expect": "The dean's (a list of 6"
        },
        {
            "id": "apos_attr_odd",
            "snippet": "case(1 = 2, '<b title='red'>1) x</b>', 'none') of count()",
            "expect": "none of 6"
        },
        {
            "id": "apos_len",
            "snippet": "case(string(length, 'It's count() a') = 14, 'yes', 'no')",
            "expect": "yes"
        },
        {
            "id": "apos_len_two",
            "snippet": "case(string(length, 'It's count() of the dean's') = 26, 'yes', 'no')",
            "expect": "yes"
        },
        {
            "id": "apos_text_in_text",
            "snippet": "case(1 = 1, \"case(2 = 2, 'The dean's 1) list', 0)\", 0) of count()",
            "expect": "The dean's 1) list of 6"
        },
        {
            "id": "apos_attr_in_text",
            "snippet": "case(1 = 1, \"case(2 = 3, '<b title='red'>1) x</b>', 'none')\", 0) of count()",
            "expect": "none of 6"
        },
        {
            "id": "odd_args_subtitle",
            "snippet": "case(1 = 1, Awards (FY '24), no) end",
            "expect": "Awards (FY '24) end"
        },
        {
            "id": "odd_args_inch",
            "snippet": "case(1 = 1, Pipes (6\" wide), no) of count()",
            "expect": "Pipes (6\" wide) of 6"
        },
        {
            "id": "odd_args_nested",
            "snippet": "case(1 = 1, case(1 = 1, Awards (FY '24), 0), no) end",
            "expect": "Awards (FY '24) end"
        },
        {
            "id": "odd_args_with_text",
            "snippet": "case((NAME = 'a, b') and (FY '24), yes, no) end",
            "expect": "no end"
        },
        {
            "id": "odd_args_two_kinds",
            "snippet": "case(1 = 1, Awards (FY '24), no) and case(1 = 1, Pipes (6\" wide), no)",
            "expect": "Awards (FY '24) and Pipes (6\" wide)"
        },
        {
            "id": "odd_args_string",
            "snippet": "string(uppercase, (fy '24)) of count()",
            "expect": "(FY '24) of 6"
        },
        {
            "id": "odd_args_length",
            "snippet": "string(length, (FY '24)) of count()",
            "expect": "8 of 6"
        },
        {
            "id": "odd_prose_and_args",
            "snippet": "(FY '24) case(1 = 1, Awards (FY '25), no) end",
            "expect": "(FY '24) Awards (FY '25) end"
        },
        {
            "id": "lone_paren_first",
            "snippet": "1) first count()",
            "expect": "1) first 6"
        },
        {
            "id": "lone_paren_smile",
            "snippet": "a smile :) count()",
            "expect": "a smile :) 6"
        },
        {
            "id": "comment_behind_odd",
            "snippet": "Don't worry\n// it's a note\ncount()",
            "expect": "Don't worry 6"
        },
        {
            "id": "comment_behind_odd_args",
            "snippet": "case(1 = 1, Awards (FY '24), no)\n// it's a note\ncount()",
            "expect": "Awards (FY '24) 6"
        },
        {
            "id": "comment_in_quoted_prose",
            "snippet": "He said \"a // b\" of count()",
            "expect": "He said \"a // b\" of 6"
        },
        {
            "id": "comment_web_address",
            "snippet": "Don't go to https://x.y/z, it's count()",
            "expect": "Don't go to https://x.y/z, it's 6"
        },
        {
            "id": "comment_in_escaped_text",
            "snippet": "case(1 = 1, 'it\\'s // many', no) end",
            "expect": "it's // many end"
        }
    ],
    "promptValues": [
        "Engineering",
        "2026",
        "ACTIVE",
        "p4",
        "p5",
        "p6",
        "seventh",
        "eighth",
        "ninth",
        "tenth",
        "eleventh"
    ],
    "promptNamed": {
        "unit": "Engineering"
    },
    "reportMeta": {
        "reportSubtitle": "Awards by unit",
        "searchFilter": "",
        "noLimit": true
    }
};
-- 확인용 (읽기 전용): ok = true 면 정상
select (
  exists (select 1 from pg_proc where proname = '_trade_direct_min_drinks')
  and exists (select 1 from pg_proc where proname = '_trade_check_grade_gap')
  and (select prosrc from pg_proc where proname = 'trade_direct_accept') like '%want not met%'
  and (select prosrc from pg_proc where proname = 'trade_direct_accept') like '%_trade_check_grade_gap%'
  and (select prosrc from pg_proc where proname = 'trade_direct_list') like '%drink too low%'
  and (select prosrc from pg_proc where proname = 'trade_direct_list') like '%_trade_check_grade_gap%'
  and (select prosrc from pg_proc where proname = 'trade_my') like '%give_drinks%'
  and (select prosrc from pg_proc where proname = 'trade_offer') like '%_trade_check_grade_gap%'
  and (select prosrc from pg_proc where proname = 'trade_accept') like '%_trade_check_grade_gap%'
) as ok;

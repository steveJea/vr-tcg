-- 확인용 (읽기 전용, staging): 2-8 「이상한 여인」 최근 전투 기록 (최근 3일, 최신 10건)
-- guest_cards 의 level(서버가 싸운 레벨)과 leader_card_level(예전 화면이 쓰던 게스트 레벨)이 다르고 result 가 incomplete 이면
-- 이번에 고친 게스트 레벨 차이가 원인입니다. 아무것도 바꾸지 않습니다.
select (s.issued_at at time zone 'Asia/Seoul') as issued_kst,
       s.status,
       s.submission->>'win' as server_win,
       s.submission->>'reason' as result,
       s.submission->>'turns' as turns,
       s.snapshot->>'mana' as mana,
       (select jsonb_agg(jsonb_build_object('id', c->>'id', 'guest', coalesce((c->>'guest')::boolean, false), 'level', c->'level')) from jsonb_array_elements(s.snapshot->'cards') c) as cards,
       ps.level as player_level,
       (select (o->>'level')::int from jsonb_array_elements(sp.data->'owned') o where o->>'uid' = sp.data->>'leader' limit 1) as leader_card_level,
       exists(select 1 from jsonb_array_elements(sp.data->'owned') o where o->>'id' = '10062') as owns_10062
from public.battle_sessions_v2 s
left join public.player_state ps on ps.user_id = s.user_id
left join public.story_progress sp on sp.user_id = s.user_id
where s.mode = 'story' and s.target = '2:8' and s.issued_at > now() - interval '3 days'
order by s.issued_at desc
limit 10;

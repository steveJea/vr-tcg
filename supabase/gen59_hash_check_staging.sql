-- 확인용 (읽기 전용): ok = true 면 정상
select (
  (select system_identifier::text from pg_catalog.pg_control_system()) = '7703759698107299042'
  and (select engine_hash from public.pvp_policy_v3 where singleton) = 'bbf35891ec7f85a6ab6a69a8024f2daf05461b49f1b47d56feacbf32ef79a177'
  and (select engine_hash from public.guildbattle_policy_v4 where singleton) = '5a0416755db219d344c23e29a698ec1fe1be82a0bade1d20ff493b49b13f66ff'
  and (select engine_hash from public.arcade_policy_v5 where singleton) = 'bc41feb1df6704b04045720efdb0e0e9f246185aed3591362a45fdb3c04b1829'
  and (select engine_hash from public.battle_replay_policy_v6 where singleton) = 'a321b0df7d19d1950bde835a46f7bd764c9747e370a887e305d92a471ecb7066'
  and (select engine_hash from public.battle_replay_policy_v7 where singleton) = '3715d3860f22d174e7f42b8ff052d2583ef5851657e7f379ca2a24bbb9a161eb'
) as ok;

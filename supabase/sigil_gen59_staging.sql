-- =====================================================================
-- 12/5 범용 증표 교체: 예전 9종(g01~g09) → 형님 시트 「범용증표」 59종 (N·R·HR·SR·UR, gs01~gs59).
-- 1) 새 59종 넣기 2) 예전 9종을 가진 사람은 가장 비슷한 새 증표로 단계·조각·장착 그대로 옮김 3) 예전 9종 정의 지움
-- 4) 증표 뽑기 확률 표를 새 등급으로 (임시: 범용 N 30 · R 22.5 · HR 15 · SR 10 · UR 5 · 전용 SR/UR 15 · 전용 MR 2.5, 범용 MR 구간 없앰)
-- 옮김: 피의 서약→판도라의 머리칼 · 철의 맹세→영혼의 무게 · 생명의 고동→순결한 범죄자 · 광기의 눈→따뜻한 단두대 · 그림자 발걸음→굶주린 성찬 · 각성의 고리→다정한 처형인 · 굶주린 송곳니→웃음을 잃은 삐에로 · 정화의 성수→거짓 없는 가면 · 심연의 파편→눈부신 암흑
-- 선행: sigil_v2_staging.sql · sigil_gacha_staging.sql. 여러 번 실행해도 안전 (두 번째부터는 바뀌는 것 없음).
-- STAGING ONLY. 생성: python3 tools/build_sigil_gacha.py (직접 고치지 말 것)
-- =====================================================================
begin;
do $guard$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '7703759698107299042' then
    raise exception 'STOP: sigil gen59 staging only; production forbidden';
  end if;
  if to_regclass('public.player_gsigils') is null then raise exception 'STOP: run sigil_v2_staging.sql first'; end if;
  if to_regclass('public.sigil_gacha_pool') is null then raise exception 'STOP: run sigil_gacha_staging.sql first'; end if;
end $guard$;
-- 1) 새 범용 증표 정의
insert into public.sigil_gen_defs (gid, name, rarity, icon, steps) values
  ('gs01', '맹수의 발톱', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":2,"def":0,"hp":0,"fx":[],"txt":""},{"atk":3,"def":0,"hp":0,"fx":[],"txt":""},{"atk":4,"def":0,"hp":0,"fx":[],"txt":""},{"atk":5,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공격력 +5%"},{"atk":6,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공격력 +5%"},{"atk":5,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공격력 +5%"}]'::jsonb),
  ('gs02', '거북의 등껍질', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":2,"hp":0,"fx":[],"txt":""},{"atk":0,"def":3,"hp":0,"fx":[],"txt":""},{"atk":0,"def":4,"hp":0,"fx":[],"txt":""},{"atk":0,"def":5,"hp":0,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방어력 +5%"},{"atk":0,"def":6,"hp":0,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방어력 +5%"},{"atk":1,"def":5,"hp":1,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방어력 +5%"}]'::jsonb),
  ('gs03', '사막의 오아시스', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":2,"fx":[],"txt":""},{"atk":0,"def":0,"hp":3,"fx":[],"txt":""},{"atk":0,"def":0,"hp":4,"fx":[],"txt":""},{"atk":0,"def":0,"hp":5,"fx":[{"s":0,"k":"g_hp","v":5}],"txt":"체력 + 5%"},{"atk":0,"def":0,"hp":6,"fx":[{"s":0,"k":"g_hp","v":5}],"txt":"체력 + 5%"},{"atk":1,"def":1,"hp":5,"fx":[{"s":0,"k":"g_hp","v":5}],"txt":"체력 + 5%"}]'::jsonb),
  ('gs04', '고수의 거래', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":1,"hp":0,"fx":[],"txt":""},{"atk":2,"def":1,"hp":0,"fx":[],"txt":""},{"atk":3,"def":1,"hp":0,"fx":[],"txt":""},{"atk":4,"def":1,"hp":0,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치명확률 +1%"},{"atk":5,"def":1,"hp":0,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치명확률 +1%"},{"atk":4,"def":1,"hp":2,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치명확률 +1%"}]'::jsonb),
  ('gs05', '사기꾼의 언변', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":0,"hp":1,"fx":[],"txt":""},{"atk":0,"def":2,"hp":1,"fx":[],"txt":""},{"atk":3,"def":0,"hp":1,"fx":[],"txt":""},{"atk":0,"def":4,"hp":1,"fx":[{"s":0,"k":"g_mp","v":20}],"txt":"MP + 20"},{"atk":0,"def":5,"hp":1,"fx":[{"s":0,"k":"g_mp","v":25}],"txt":"MP + 25"},{"atk":2,"def":4,"hp":1,"fx":[{"s":0,"k":"g_mp","v":30}],"txt":"MP + 30"}]'::jsonb),
  ('gs06', '빛나는 구슬', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":1,"hp":1,"fx":[],"txt":""},{"atk":1,"def":0,"hp":2,"fx":[],"txt":""},{"atk":2,"def":2,"hp":0,"fx":[],"txt":""},{"atk":1,"def":0,"hp":4,"fx":[{"s":0,"k":"g_atk","v":2},{"s":0,"k":"g_hp","v":3}],"txt":"공격력 +2%, 체력 +3%"},{"atk":0,"def":1,"hp":5,"fx":[{"s":0,"k":"g_atk","v":2},{"s":0,"k":"g_hp","v":3}],"txt":"공격력 +2%, 체력 +3%"},{"atk":1,"def":2,"hp":4,"fx":[{"s":0,"k":"g_atk","v":2},{"s":0,"k":"g_hp","v":3}],"txt":"공격력 +2%, 체력 +3%"}]'::jsonb),
  ('gs07', '고요한 공간', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":2,"def":0,"hp":0,"fx":[],"txt":""},{"atk":1,"def":1,"hp":1,"fx":[],"txt":""},{"atk":2,"def":0,"hp":2,"fx":[],"txt":""},{"atk":3,"def":2,"hp":0,"fx":[{"s":0,"k":"g_mor","v":5}],"txt":"품성+5%"},{"atk":4,"def":2,"hp":0,"fx":[{"s":0,"k":"g_mor","v":5}],"txt":"품성+5%"},{"atk":3,"def":3,"hp":1,"fx":[{"s":0,"k":"g_mor","v":5}],"txt":"품성+5%"}]'::jsonb),
  ('gs08', '예술가의 혼', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":2,"hp":0,"fx":[],"txt":""},{"atk":2,"def":0,"hp":1,"fx":[],"txt":""},{"atk":1,"def":0,"hp":3,"fx":[],"txt":""},{"atk":0,"def":3,"hp":2,"fx":[{"s":0,"k":"g_healOut","v":3}],"txt":"회복+3%"},{"atk":0,"def":4,"hp":2,"fx":[{"s":0,"k":"g_healOut","v":3}],"txt":"회복+3%"},{"atk":1,"def":3,"hp":3,"fx":[{"s":0,"k":"g_healOut","v":3}],"txt":"회복+3%"}]'::jsonb),
  ('gs09', '타락한 성자', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":2,"fx":[],"txt":""},{"atk":1,"def":2,"hp":0,"fx":[],"txt":""},{"atk":0,"def":1,"hp":3,"fx":[],"txt":""},{"atk":2,"def":0,"hp":3,"fx":[{"s":0,"k":"g_flat","v":10}],"txt":"데미지+10"},{"atk":0,"def":2,"hp":4,"fx":[{"s":0,"k":"g_flat","v":10}],"txt":"데미지+10"},{"atk":3,"def":1,"hp":3,"fx":[{"s":0,"k":"g_flat","v":10}],"txt":"데미지+10"}]'::jsonb),
  ('gs10', '장미의 가시', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":1,"hp":0,"fx":[],"txt":""},{"atk":0,"def":1,"hp":2,"fx":[],"txt":""},{"atk":1,"def":3,"hp":0,"fx":[],"txt":""},{"atk":2,"def":3,"hp":0,"fx":[{"s":0,"k":"g_mpRegen","v":5}],"txt":"MP회복+5%"},{"atk":3,"def":2,"hp":1,"fx":[{"s":0,"k":"g_mpRegen","v":5}],"txt":"MP회복+5%"},{"atk":2,"def":2,"hp":3,"fx":[{"s":0,"k":"g_mpRegen","v":10}],"txt":"MP회복+10%"}]'::jsonb),
  ('gs11', '상실의 쾌락', 'N', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":0,"hp":1,"fx":[],"txt":""},{"atk":2,"def":1,"hp":0,"fx":[],"txt":""},{"atk":0,"def":3,"hp":1,"fx":[],"txt":""},{"atk":0,"def":2,"hp":3,"fx":[{"s":0,"k":"g_atk","v":1},{"s":0,"k":"g_def","v":2},{"s":0,"k":"g_hp","v":2}],"txt":"공+1%, 방+2%, 체+2%"},{"atk":1,"def":3,"hp":2,"fx":[{"s":0,"k":"g_def","v":2},{"s":0,"k":"g_hp","v":3}],"txt":"방+2%, 체+3%"},{"atk":3,"def":2,"hp":2,"fx":[{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_hp","v":2}],"txt":"방+3%, 체+2%"}]'::jsonb),
  ('gs12', '친절한 약탈자', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":4,"def":0,"hp":0,"fx":[],"txt":""},{"atk":5,"def":0,"hp":0,"fx":[],"txt":""},{"atk":6,"def":0,"hp":0,"fx":[],"txt":""},{"atk":6,"def":1,"hp":0,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"},{"atk":6,"def":2,"hp":0,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"},{"atk":7,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"}]'::jsonb),
  ('gs13', '불타는 빙하', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":4,"hp":0,"fx":[],"txt":""},{"atk":0,"def":5,"hp":0,"fx":[],"txt":""},{"atk":0,"def":6,"hp":0,"fx":[],"txt":""},{"atk":0,"def":6,"hp":1,"fx":[{"s":0,"k":"g_def","v":7}],"txt":"방+7%"},{"atk":0,"def":6,"hp":2,"fx":[{"s":0,"k":"g_def","v":7}],"txt":"방+7%"},{"atk":0,"def":7,"hp":2,"fx":[{"s":0,"k":"g_def","v":7}],"txt":"방+7%"}]'::jsonb),
  ('gs14', '상냥한 고문관', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":4,"fx":[],"txt":""},{"atk":0,"def":0,"hp":5,"fx":[],"txt":""},{"atk":0,"def":0,"hp":6,"fx":[],"txt":""},{"atk":0,"def":1,"hp":6,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":2,"hp":6,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":2,"hp":7,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"}]'::jsonb),
  ('gs15', '배부른 기근', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":3,"def":1,"hp":0,"fx":[],"txt":""},{"atk":4,"def":1,"hp":0,"fx":[],"txt":""},{"atk":5,"def":1,"hp":0,"fx":[],"txt":""},{"atk":4,"def":2,"hp":1,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확 +1%"},{"atk":5,"def":3,"hp":0,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확 +1%"},{"atk":6,"def":1,"hp":2,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확 +1%"}]'::jsonb),
  ('gs16', '정직한 사기꾼', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":3,"hp":1,"fx":[],"txt":""},{"atk":0,"def":4,"hp":1,"fx":[],"txt":""},{"atk":0,"def":5,"hp":1,"fx":[],"txt":""},{"atk":1,"def":4,"hp":2,"fx":[{"s":0,"k":"g_hp","v":10}],"txt":"체+10%"},{"atk":0,"def":5,"hp":3,"fx":[{"s":0,"k":"g_hp","v":10}],"txt":"체+10%"},{"atk":2,"def":6,"hp":1,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"}]'::jsonb),
  ('gs17', '젖지 않는 눈물', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":1,"hp":3,"fx":[],"txt":""},{"atk":1,"def":0,"hp":4,"fx":[],"txt":""},{"atk":0,"def":1,"hp":5,"fx":[],"txt":""},{"atk":2,"def":1,"hp":4,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_hp","v":4}],"txt":"공+4%, 체+4%"},{"atk":0,"def":3,"hp":5,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_hp","v":4}],"txt":"공+4%, 체+4%"},{"atk":1,"def":2,"hp":6,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_hp","v":4}],"txt":"공+4%, 체+4%"}]'::jsonb),
  ('gs18', '살아 있는 유령', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":2,"def":1,"hp":1,"fx":[],"txt":""},{"atk":3,"def":2,"hp":0,"fx":[],"txt":""},{"atk":4,"def":2,"hp":0,"fx":[],"txt":""},{"atk":2,"def":3,"hp":2,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"},{"atk":4,"def":2,"hp":2,"fx":[{"s":0,"k":"g_def","v":7}],"txt":"방+7%"},{"atk":5,"def":4,"hp":0,"fx":[{"s":0,"k":"g_hp","v":10}],"txt":"체+10%"}]'::jsonb),
  ('gs19', '속삭이는 천둥', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":2,"hp":1,"fx":[],"txt":""},{"atk":0,"def":3,"hp":2,"fx":[],"txt":""},{"atk":0,"def":4,"hp":2,"fx":[],"txt":""},{"atk":2,"def":2,"hp":3,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확+1%"},{"atk":2,"def":4,"hp":2,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":0,"def":5,"hp":4,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"}]'::jsonb),
  ('gs20', '감미로운 독배', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":1,"hp":2,"fx":[],"txt":""},{"atk":2,"def":0,"hp":3,"fx":[],"txt":""},{"atk":1,"def":1,"hp":4,"fx":[],"txt":""},{"atk":3,"def":2,"hp":2,"fx":[{"s":0,"k":"g_hp","v":4},{"s":0,"k":"g_def","v":4}],"txt":"체+4%, 방+4%"},{"atk":2,"def":2,"hp":4,"fx":[{"s":0,"k":"g_atk","v":9}],"txt":"공+9%"},{"atk":0,"def":4,"hp":5,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"}]'::jsonb),
  ('gs21', '빛을 삼킨 태양', 'R', 'img/gear/sigil_0_1.webp', '[{"atk":2,"def":0,"hp":2,"fx":[],"txt":""},{"atk":2,"def":1,"hp":2,"fx":[],"txt":""},{"atk":2,"def":2,"hp":2,"fx":[],"txt":""},{"atk":1,"def":3,"hp":3,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":3,"def":4,"hp":1,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":4,"def":2,"hp":3,"fx":[{"s":0,"k":"g_hp","v":5}],"txt":"체+5%"}]'::jsonb),
  ('gs22', '겸손한 독재자', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":6,"def":0,"hp":0,"fx":[],"txt":""},{"atk":7,"def":0,"hp":0,"fx":[],"txt":""},{"atk":8,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":9,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":10,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":9}],"txt":"공+9%"},{"atk":11,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"}]'::jsonb),
  ('gs23', '깨어 있는 꿈', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":6,"hp":0,"fx":[],"txt":""},{"atk":0,"def":7,"hp":0,"fx":[],"txt":""},{"atk":0,"def":8,"hp":0,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":9,"hp":0,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":10,"hp":0,"fx":[{"s":0,"k":"g_def","v":9}],"txt":"방+9%"},{"atk":0,"def":11,"hp":0,"fx":[{"s":0,"k":"g_def","v":10}],"txt":"방+10%"}]'::jsonb),
  ('gs24', '날개 꺾인 자유', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":6,"fx":[],"txt":""},{"atk":0,"def":0,"hp":7,"fx":[],"txt":""},{"atk":0,"def":0,"hp":8,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":0,"hp":9,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":0,"hp":10,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":0,"hp":11,"fx":[{"s":0,"k":"g_hp","v":11}],"txt":"체+11%"}]'::jsonb),
  ('gs25', '목마른 바다', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":5,"def":1,"hp":0,"fx":[],"txt":""},{"atk":6,"def":0,"hp":1,"fx":[],"txt":""},{"atk":7,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_def","v":4}],"txt":"공+5%, 방+4%"},{"atk":8,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_def","v":4}],"txt":"공+5%, 방+4%"},{"atk":9,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_def","v":4}],"txt":"공+5%, 방+4%"},{"atk":10,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_def","v":6}],"txt":"공+5%, 방+6%"}]'::jsonb),
  ('gs26', '투명한 그림자', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":5,"hp":1,"fx":[],"txt":""},{"atk":0,"def":6,"hp":1,"fx":[],"txt":""},{"atk":0,"def":7,"hp":1,"fx":[{"s":0,"k":"g_def","v":4},{"s":0,"k":"g_hp","v":5}],"txt":"방+4%, 체+5%"},{"atk":0,"def":8,"hp":1,"fx":[{"s":0,"k":"g_def","v":4},{"s":0,"k":"g_hp","v":5}],"txt":"방+4%, 체+5%"},{"atk":0,"def":9,"hp":1,"fx":[{"s":0,"k":"g_def","v":5},{"s":0,"k":"g_hp","v":5}],"txt":"방+5%, 체+5%"},{"atk":0,"def":10,"hp":1,"fx":[{"s":0,"k":"g_def","v":6},{"s":0,"k":"g_hp","v":5}],"txt":"방+6%, 체+5%"}]'::jsonb),
  ('gs27', '성스러운 반역', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":1,"hp":5,"fx":[],"txt":""},{"atk":0,"def":1,"hp":6,"fx":[],"txt":""},{"atk":0,"def":1,"hp":7,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":3}],"txt":"공+6%, 체+3%"},{"atk":0,"def":1,"hp":8,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":3}],"txt":"공+6%, 체+3%"},{"atk":0,"def":1,"hp":9,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":4}],"txt":"공+6%, 체+4%"},{"atk":0,"def":1,"hp":10,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":5}],"txt":"공+6%, 체+5%"}]'::jsonb),
  ('gs28', '차가운 온기', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":4,"def":1,"hp":1,"fx":[],"txt":""},{"atk":6,"def":1,"hp":1,"fx":[],"txt":""},{"atk":6,"def":1,"hp":1,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":7,"def":1,"hp":1,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":8,"def":1,"hp":1,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":9,"def":1,"hp":1,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"}]'::jsonb),
  ('gs29', '흐르지 않는 시간', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":4,"hp":2,"fx":[],"txt":""},{"atk":1,"def":6,"hp":1,"fx":[],"txt":""},{"atk":1,"def":6,"hp":1,"fx":[{"s":0,"k":"g_hp","v":5},{"s":0,"k":"g_def","v":2}],"txt":"체+5%, 방+2%"},{"atk":1,"def":7,"hp":1,"fx":[{"s":0,"k":"g_hp","v":5},{"s":0,"k":"g_def","v":2}],"txt":"체+5%, 방+2%"},{"atk":1,"def":8,"hp":1,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":1,"def":9,"hp":1,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"}]'::jsonb),
  ('gs30', '노래하는 무덤', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":2,"hp":4,"fx":[],"txt":""},{"atk":0,"def":1,"hp":6,"fx":[],"txt":""},{"atk":0,"def":2,"hp":6,"fx":[{"s":0,"k":"g_elem","v":1}],"txt":"속성 버프+1%"},{"atk":0,"def":2,"hp":7,"fx":[{"s":0,"k":"g_elem","v":1}],"txt":"속성 버프+1%"},{"atk":0,"def":2,"hp":8,"fx":[{"s":0,"k":"g_elem","v":1}],"txt":"속성 버프+1%"},{"atk":0,"def":2,"hp":9,"fx":[{"s":0,"k":"g_elem","v":1}],"txt":"속성 버프+1%"}]'::jsonb),
  ('gs31', '순백의 악몽', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":3,"def":2,"hp":1,"fx":[],"txt":""},{"atk":5,"def":1,"hp":1,"fx":[],"txt":""},{"atk":6,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_hp","v":3}],"txt":"공+5%, 체+3%"},{"atk":6,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_hp","v":3}],"txt":"공+5%, 체+3%"},{"atk":7,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_crit","v":1}],"txt":"공+4%, 치확+1%"},{"atk":8,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_crit","v":2}],"txt":"공+4%, 치확+2%"}]'::jsonb),
  ('gs32', '아킬레우스의 발목', 'HR', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":3,"hp":2,"fx":[],"txt":""},{"atk":1,"def":5,"hp":1,"fx":[],"txt":""},{"atk":1,"def":6,"hp":2,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":1,"def":6,"hp":2,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":1,"def":7,"hp":2,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":1,"def":8,"hp":2,"fx":[{"s":0,"k":"g_elem","v":2}],"txt":"속성 버프+2%"}]'::jsonb),
  ('gs33', '판도라의 머리칼', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":8,"def":0,"hp":0,"fx":[],"txt":""},{"atk":12,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":7}],"txt":"공+7%"},{"atk":12,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":12,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":9}],"txt":"공+9%"},{"atk":15,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":15,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"}]'::jsonb),
  ('gs34', '영혼의 무게', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":8,"hp":0,"fx":[],"txt":""},{"atk":0,"def":12,"hp":0,"fx":[{"s":0,"k":"g_def","v":7}],"txt":"방+7%"},{"atk":0,"def":12,"hp":0,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":12,"hp":0,"fx":[{"s":0,"k":"g_def","v":9}],"txt":"방+9%"},{"atk":0,"def":15,"hp":0,"fx":[{"s":0,"k":"g_def","v":10}],"txt":"방+10%"},{"atk":0,"def":15,"hp":0,"fx":[{"s":0,"k":"g_def","v":10}],"txt":"방+10%"}]'::jsonb),
  ('gs35', '순결한 범죄자', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":8,"fx":[],"txt":""},{"atk":0,"def":0,"hp":12,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":0,"hp":12,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":0,"hp":12,"fx":[{"s":0,"k":"g_hp","v":10}],"txt":"체+10%"},{"atk":0,"def":0,"hp":15,"fx":[{"s":0,"k":"g_hp","v":11}],"txt":"체+11%"},{"atk":0,"def":0,"hp":15,"fx":[{"s":0,"k":"g_hp","v":12}],"txt":"체+12%"}]'::jsonb),
  ('gs36', '새하얀 죽음', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":7,"def":0,"hp":1,"fx":[],"txt":""},{"atk":11,"def":0,"hp":1,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확+1%"},{"atk":11,"def":0,"hp":1,"fx":[{"s":0,"k":"g_crit","v":1}],"txt":"치확+1%"},{"atk":11,"def":0,"hp":1,"fx":[{"s":0,"k":"g_crit","v":3}],"txt":"치확+3%"},{"atk":14,"def":0,"hp":2,"fx":[{"s":0,"k":"g_crit","v":3}],"txt":"치확+3%"},{"atk":14,"def":0,"hp":2,"fx":[{"s":0,"k":"g_crit","v":3}],"txt":"치확+3%"}]'::jsonb),
  ('gs37', '빛나는 배신', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":7,"hp":1,"fx":[],"txt":""},{"atk":0,"def":11,"hp":1,"fx":[{"s":0,"k":"g_evade","v":2}],"txt":"회피+2%"},{"atk":0,"def":11,"hp":1,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":11,"hp":1,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":14,"hp":2,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":14,"hp":2,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"}]'::jsonb),
  ('gs38', '풍족한 빈곤', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":1,"hp":7,"fx":[],"txt":""},{"atk":0,"def":1,"hp":11,"fx":[{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_evade","v":1}],"txt":"방+3%, 회피+1%"},{"atk":0,"def":1,"hp":11,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":1,"hp":11,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":2,"hp":14,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":2,"hp":14,"fx":[{"s":0,"k":"g_healOut","v":5}],"txt":"회복효과+5%(자신이 회복해줄 때 회복력을 의미)"}]'::jsonb),
  ('gs39', '고통의 협주곡', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":6,"def":1,"hp":1,"fx":[],"txt":""},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_crit","v":1}],"txt":"공+5%, 치확+1%"},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":9}],"txt":"공+9%"},{"atk":12,"def":2,"hp":2,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":12,"def":2,"hp":2,"fx":[{"s":0,"k":"g_seal","v":2}],"txt":"최초 2턴 간 상대방 랜덤 3인의 기술 봉인"}]'::jsonb),
  ('gs40', '눈 먼 협상가', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":6,"hp":1,"fx":[],"txt":""},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_def","v":4},{"s":0,"k":"g_hp","v":4}],"txt":"방+4%, 체+4%"},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_def","v":9}],"txt":"방+9%"},{"atk":2,"def":12,"hp":2,"fx":[{"s":0,"k":"g_def","v":10}],"txt":"방+10%"},{"atk":2,"def":12,"hp":2,"fx":[{"s":0,"k":"g_tauntDur","v":1}],"txt":"도발스킬 효과 1턴 확장(도발스킬에만 적용)"}]'::jsonb),
  ('gs41', '진솔한 면도날', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":2,"hp":6,"fx":[],"txt":""},{"atk":0,"def":2,"hp":10,"fx":[{"s":0,"k":"g_hp","v":7},{"s":0,"k":"g_crit","v":1}],"txt":"체+7%, 치확+1%"},{"atk":0,"def":2,"hp":10,"fx":[{"s":0,"k":"g_hp","v":8}],"txt":"체+8%"},{"atk":0,"def":2,"hp":10,"fx":[{"s":0,"k":"g_hp","v":10}],"txt":"체+10%"},{"atk":0,"def":3,"hp":12,"fx":[{"s":0,"k":"g_hp","v":11}],"txt":"체+11%"},{"atk":0,"def":3,"hp":12,"fx":[{"s":0,"k":"g_healOut","v":5}],"txt":"회복효과+5%(자신이 회복해줄 때 회복력을 의미)"}]'::jsonb),
  ('gs42', '증발한 성수', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":6,"def":2,"hp":1,"fx":[],"txt":""},{"atk":8,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":3}],"txt":"공+6%, 체+3%"},{"atk":8,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":6},{"s":0,"k":"g_hp","v":3}],"txt":"공+6%, 체+3%"},{"atk":8,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":7},{"s":0,"k":"g_hp","v":3}],"txt":"공+7%, 체+3%"},{"atk":11,"def":3,"hp":2,"fx":[{"s":0,"k":"g_atk","v":8},{"s":0,"k":"g_hp","v":3}],"txt":"공+8%, 체+3%"},{"atk":11,"def":3,"hp":2,"fx":[{"s":0,"k":"g_dotAll","v":3}],"txt":"모든 디버프 효과 +3%(데미지형 디버프 스킬에 적용)"}]'::jsonb),
  ('gs43', '포위당한 성녀', 'SR', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":6,"hp":2,"fx":[],"txt":""},{"atk":1,"def":8,"hp":2,"fx":[{"s":0,"k":"g_atk","v":3},{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_hp","v":3}],"txt":"공+3%, 방+3%, 체+3%"},{"atk":1,"def":8,"hp":2,"fx":[{"s":0,"k":"g_atk","v":3},{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_hp","v":3}],"txt":"공+3%, 방+3%, 체+3%"},{"atk":1,"def":8,"hp":2,"fx":[{"s":0,"k":"g_atk","v":3},{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_hp","v":3}],"txt":"공+3%, 방+3%, 체+3%"},{"atk":2,"def":11,"hp":3,"fx":[{"s":0,"k":"g_atk","v":4},{"s":0,"k":"g_def","v":4},{"s":0,"k":"g_hp","v":4}],"txt":"공+4%, 방+4%, 체+4%"},{"atk":2,"def":11,"hp":3,"fx":[{"s":0,"k":"g_counter","v":15}],"txt":"반격 데미지 +15%"}]'::jsonb),
  ('gs44', '다정한 처형인', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":10,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":13,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":13,"def":0,"hp":0,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":13,"def":0,"hp":0,"fx":[{"s":0,"k":"dmg","v":4}],"txt":"모든 스킬 데미지+4%(공격 스킬에만 통용, 액티브, 패시브 포함)"},{"atk":17,"def":0,"hp":0,"fx":[{"s":0,"k":"dmg","v":5}],"txt":"모든 스킬 데미지+5%(공격 스킬에만 통용, 액티브, 패시브 포함)"},{"atk":17,"def":0,"hp":0,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs45', '녹슬지 않는 후회', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":10,"hp":0,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방+5%"},{"atk":0,"def":13,"hp":0,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":13,"hp":0,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":13,"hp":0,"fx":[{"s":0,"k":"g_tauntDur","v":1}],"txt":"도발스킬 효과 1턴 확장(도발스킬에만 적용)"},{"atk":0,"def":17,"hp":0,"fx":[{"s":0,"k":"g_counter","v":30}],"txt":"반격 데미지+30%"},{"atk":0,"def":17,"hp":0,"fx":[{"s":0,"k":"g_tauntHeal","v":15}],"txt":"도발스킬 종료 시 체력+15%(도발스킬에만 적용, 동일스킬 보유자에게는 중복 적용)"}]'::jsonb),
  ('gs46', '얼어붙은 화염', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":0,"hp":10,"fx":[{"s":0,"k":"g_hp","v":6}],"txt":"체+6%"},{"atk":0,"def":0,"hp":13,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":0,"hp":13,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":0,"hp":13,"fx":[{"s":0,"k":"g_healOut","v":5}],"txt":"회복효과+5%(자신이 회복해줄 때 회복력을 의미)"},{"atk":0,"def":0,"hp":17,"fx":[{"s":0,"k":"g_healOut","v":5}],"txt":"회복효과+5%(자신이 회복해줄 때 회복력을 의미)"},{"atk":0,"def":0,"hp":17,"fx":[{"s":0,"k":"g_debImm","v":1}],"txt":"모든 디버프에서 면역"}]'::jsonb),
  ('gs47', '침묵하는 비명', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":9,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":12,"def":0,"hp":1,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":12,"def":0,"hp":1,"fx":[{"s":0,"k":"g_elem","v":2}],"txt":"속성 버프+2%"},{"atk":12,"def":0,"hp":1,"fx":[{"s":0,"k":"g_bleed","v":2}],"txt":"출혈데미지+2%(출혈 스킬에만 적용)"},{"atk":15,"def":0,"hp":2,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":15,"def":0,"hp":2,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs48', '따뜻한 단두대', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":9,"def":0,"hp":1,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방+5%"},{"atk":12,"def":0,"hp":1,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":13,"def":0,"hp":0,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":13,"def":0,"hp":0,"fx":[{"s":0,"k":"g_crit","v":2}],"txt":"치확+2%"},{"atk":14,"def":0,"hp":1,"fx":[{"s":0,"k":"dmg","v":5}],"txt":"모든 스킬 데미지+5%(공격 스킬에만 통용, 액티브, 패시브 포함)"},{"atk":15,"def":1,"hp":1,"fx":[{"s":0,"k":"prob","v":5}],"txt":"모든 디버프 성공 확률+5%"}]'::jsonb),
  ('gs49', '굶주린 성찬', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":1,"hp":9,"fx":[{"s":0,"k":"g_hp","v":6}],"txt":"체+6%"},{"atk":0,"def":1,"hp":12,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":1,"hp":12,"fx":[{"s":0,"k":"g_evade","v":3}],"txt":"회피+3%"},{"atk":0,"def":1,"hp":12,"fx":[{"s":0,"k":"g_healIn","v":10}],"txt":"회복력+10%(자신이 회복될 때)"},{"atk":0,"def":2,"hp":15,"fx":[{"s":0,"k":"g_evade","v":5}],"txt":"회피+5%"},{"atk":0,"def":2,"hp":15,"fx":[{"s":0,"k":"g_debImm","v":1}],"txt":"모든 디버프에서 면역"}]'::jsonb),
  ('gs50', '눈부신 암흑', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":8,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_acc","v":5}],"txt":"명중률+5%"},{"atk":10,"def":1,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5},{"s":0,"k":"g_acc","v":5}],"txt":"공격력+5%, 명중률+5%"},{"atk":14,"def":2,"hp":2,"fx":[{"s":0,"k":"g_flat","v":30}],"txt":"고정데미지+30"},{"atk":14,"def":2,"hp":2,"fx":[{"s":0,"k":"g_ign","v":30}],"txt":"공격 시 상대방 방어 30% 무시"}]'::jsonb),
  ('gs51', '부서진 왕관의 기도', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":1,"def":8,"hp":1,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방+5%"},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_elem","v":2}],"txt":"속성 버프+2%"},{"atk":1,"def":10,"hp":1,"fx":[{"s":0,"k":"g_dmgImm","v":2}],"txt":"최초 2턴 간 피해면역"},{"atk":2,"def":14,"hp":2,"fx":[{"s":0,"k":"g_elem","v":4}],"txt":"속성 버프+4%"},{"atk":2,"def":14,"hp":2,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs52', '거짓 없는 가면', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":2,"hp":8,"fx":[{"s":0,"k":"g_hp","v":6}],"txt":"체+6%"},{"atk":0,"def":3,"hp":10,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":3,"hp":10,"fx":[{"s":0,"k":"g_counter","v":15}],"txt":"반격 데미지+15%"},{"atk":0,"def":3,"hp":10,"fx":[{"s":0,"k":"g_debImmT","v":3}],"txt":"최초 3턴 간 디버프 면역"},{"atk":0,"def":3,"hp":14,"fx":[{"s":0,"k":"g_regen","v":5}],"txt":"매 턴 HP 5% 회복(전체 HP대비 5%)"},{"atk":0,"def":3,"hp":14,"fx":[{"s":0,"k":"g_debImm","v":1}],"txt":"모든 디버프에서 면역"}]'::jsonb),
  ('gs53', '불타버린 어린 꽃잎', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":7,"def":2,"hp":1,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":9,"def":3,"hp":1,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":9,"def":3,"hp":1,"fx":[{"s":0,"k":"g_burn","v":4}],"txt":"화상 데미지+4%"},{"atk":9,"def":3,"hp":1,"fx":[{"s":0,"k":"g_seal","v":2}],"txt":"최초 2턴 간 상대방 랜덤 3인의 기술 봉인"},{"atk":12,"def":3,"hp":2,"fx":[{"s":0,"k":"g_burn","v":4}],"txt":"화상 데미지+4%"},{"atk":12,"def":3,"hp":2,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs54', '고요한 폭풍의 서약', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":5,"def":3,"hp":2,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":5,"def":4,"hp":4,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":6,"def":4,"hp":3,"fx":[{"s":0,"k":"g_poison","v":3}],"txt":"중독 데미지+3%"},{"atk":7,"def":3,"hp":3,"fx":[{"s":0,"k":"g_dotAll","v":3}],"txt":"모든 디버프 효과 +3%(데미지형 디버프 스킬에 적용)"},{"atk":10,"def":4,"hp":3,"fx":[{"s":0,"k":"g_poison","v":3}],"txt":"중독 데미지+3%"},{"atk":11,"def":3,"hp":3,"fx":[{"s":0,"k":"g_dotAll","v":3}],"txt":"모든 디버프 효과 +3%(데미지형 디버프 스킬에 적용)"}]'::jsonb),
  ('gs55', '잠들지 않는 묘지', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":3,"hp":7,"fx":[{"s":0,"k":"g_hp","v":6}],"txt":"체+6%"},{"atk":0,"def":4,"hp":9,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":0,"def":4,"hp":9,"fx":[{"s":0,"k":"g_elem","v":2}],"txt":"속성 버프+2%"},{"atk":0,"def":4,"hp":9,"fx":[{"s":0,"k":"g_hp","v":15}],"txt":"체+15%"},{"atk":0,"def":5,"hp":12,"fx":[{"s":0,"k":"g_regenSide","v":5}],"txt":"매 턴 자신과 양 옆의 HP 5% 회복"},{"atk":0,"def":5,"hp":12,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs56', '웃음을 잃은 삐에로', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":5,"def":3,"hp":2,"fx":[{"s":0,"k":"g_atk","v":5}],"txt":"공+5%"},{"atk":7,"def":4,"hp":3,"fx":[{"s":0,"k":"g_atk","v":8}],"txt":"공+8%"},{"atk":7,"def":4,"hp":3,"fx":[{"s":0,"k":"g_ls","v":5}],"txt":"모든 공격에 [흡혈 5%] 속성 부여/ 일반공격 포함"},{"atk":7,"def":4,"hp":3,"fx":[{"s":0,"k":"g_bConfuse","v":10}],"txt":"일반 공격 시 10% 확률로 상대방 혼란"},{"atk":9,"def":5,"hp":3,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":9,"def":5,"hp":3,"fx":[{"s":0,"k":"g_bConfuse","v":10}],"txt":"본 증표를 통한 공격 시 혼란 확률 10% 추가 상승(20%)"}]'::jsonb),
  ('gs57', '길을 잃은 나침반', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":0,"def":5,"hp":5,"fx":[{"s":0,"k":"g_def","v":5}],"txt":"방+5%"},{"atk":0,"def":7,"hp":7,"fx":[{"s":0,"k":"g_def","v":8}],"txt":"방+8%"},{"atk":0,"def":7,"hp":7,"fx":[{"s":0,"k":"g_bBlind","v":20}],"txt":"일반 공격 시 20% 확률로 상대방은 2턴 간 실명"},{"atk":0,"def":7,"hp":7,"fx":[{"s":0,"k":"g_accDown","v":3}],"txt":"상대방 전체의 명중률 -3%(중복적용 되지 않음)"},{"atk":0,"def":9,"hp":9,"fx":[{"s":0,"k":"g_cBlind","v":20}],"txt":"반격 시 20% 확률로 상대방은 실명"},{"atk":0,"def":9,"hp":9,"fx":[{"s":0,"k":"g_bBlind","v":10},{"s":0,"k":"g_cBlind","v":10}],"txt":"일반공격/반격에 대한 실명 확률 10% 증가"}]'::jsonb),
  ('gs58', '꺼지지 않는 촛불', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":3,"def":2,"hp":5,"fx":[{"s":0,"k":"g_hp","v":6}],"txt":"체+6%"},{"atk":4,"def":3,"hp":7,"fx":[{"s":0,"k":"g_hp","v":9}],"txt":"체+9%"},{"atk":4,"def":3,"hp":7,"fx":[{"s":0,"k":"g_aBurn","v":30}],"txt":"모든 공격에 [화상] 속성 부여/ 30% 확률로 화상/ 일반공격 포함"},{"atk":4,"def":3,"hp":7,"fx":[{"s":0,"k":"g_aBurn","v":15}],"txt":"화상 확률 15% 증가"},{"atk":5,"def":3,"hp":9,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":5,"def":3,"hp":9,"fx":[{"s":0,"k":"cd","v":1}],"txt":"모든스킬 턴-1(패시브 제외)"}]'::jsonb),
  ('gs59', '깨지지 않은 얼음', 'UR', 'img/gear/sigil_0_1.webp', '[{"atk":4,"def":4,"hp":2,"fx":[{"s":0,"k":"g_atk","v":2},{"s":0,"k":"g_hp","v":3}],"txt":"공+2%, 체+3%"},{"atk":5,"def":5,"hp":3,"fx":[{"s":0,"k":"g_atk","v":3},{"s":0,"k":"g_def","v":3},{"s":0,"k":"g_hp","v":4}],"txt":"공+3%, 방+3%, 체+4%"},{"atk":5,"def":5,"hp":3,"fx":[{"s":0,"k":"g_bFreeze","v":30}],"txt":"일반 공격에 [동결] 속성 부여/ 30% 확률로 동결"},{"atk":5,"def":5,"hp":3,"fx":[{"s":0,"k":"g_bFreeze","v":15}],"txt":"동결 확률 15% 증가"},{"atk":7,"def":7,"hp":3,"fx":[{"s":0,"k":"g_atk","v":10}],"txt":"공+10%"},{"atk":7,"def":7,"hp":3,"fx":[{"s":0,"k":"dmg","v":7}],"txt":"모든 스킬 데미지 +7%"}]'::jsonb)
on conflict (gid) do update set name = excluded.name, rarity = excluded.rarity, icon = excluded.icon, steps = excluded.steps;
-- 2) 보유 옮기기 (예전 → 새): 단계는 더 높은 쪽, 조각은 더함, 장착 카드 그대로
do $gsig_mig$
declare v jsonb;
begin
  -- 임시 표 없이 한 블록에서 옮김 (SQL 편집기·풀러에서도 안전)
  select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'new_gid', m.new_gid, 'plus', x.plus, 'frags', x.frags, 'equipped_card', x.equipped_card)), '[]'::jsonb) into v
    from public.player_gsigils x join (values ('g01', 'gs33'), ('g02', 'gs34'), ('g03', 'gs35'), ('g04', 'gs48'), ('g05', 'gs49'), ('g06', 'gs44'), ('g07', 'gs56'), ('g08', 'gs52'), ('g09', 'gs50')) m(old_gid, new_gid) on m.old_gid = x.gid;
  delete from public.player_gsigils where gid in ('g01', 'g02', 'g03', 'g04', 'g05', 'g06', 'g07', 'g08', 'g09');
  insert into public.player_gsigils (user_id, gid, plus, frags, equipped_card)
    select r.user_id, r.new_gid, r.plus, r.frags, r.equipped_card from jsonb_to_recordset(v) r(user_id uuid, new_gid text, plus int, frags int, equipped_card text)
  on conflict (user_id, gid) do update set
    plus = case when public.player_gsigils.plus is null then excluded.plus when excluded.plus is null then public.player_gsigils.plus else greatest(public.player_gsigils.plus, excluded.plus) end,
    frags = public.player_gsigils.frags + excluded.frags,
    equipped_card = coalesce(public.player_gsigils.equipped_card, excluded.equipped_card);
end $gsig_mig$;
-- 3) 예전 정의 지우기 (보유는 위에서 옮김)
delete from public.sigil_gen_defs d where d.gid not in ('gs01', 'gs02', 'gs03', 'gs04', 'gs05', 'gs06', 'gs07', 'gs08', 'gs09', 'gs10', 'gs11', 'gs12', 'gs13', 'gs14', 'gs15', 'gs16', 'gs17', 'gs18', 'gs19', 'gs20', 'gs21', 'gs22', 'gs23', 'gs24', 'gs25', 'gs26', 'gs27', 'gs28', 'gs29', 'gs30', 'gs31', 'gs32', 'gs33', 'gs34', 'gs35', 'gs36', 'gs37', 'gs38', 'gs39', 'gs40', 'gs41', 'gs42', 'gs43', 'gs44', 'gs45', 'gs46', 'gs47', 'gs48', 'gs49', 'gs50', 'gs51', 'gs52', 'gs53', 'gs54', 'gs55', 'gs56', 'gs57', 'gs58', 'gs59') and not exists (select 1 from public.player_gsigils x where x.gid = d.gid);
-- 4) 증표 뽑기
-- 확률 표 (범용 N·R·HR·SR·UR · 전용). 표에 없는 예전 구간·항목(범용 MR 등)은 지움
alter table public.sigil_gacha_pool drop constraint if exists sigil_gacha_pool_rarity_check;
alter table public.sigil_gacha_pool add constraint sigil_gacha_pool_rarity_check check (rarity in ('N', 'R', 'HR', 'SR', 'UR', 'MR'));
insert into public.sigil_gacha_cat (cat, ord, pct, forced_w, label) values
  ('gen_n', 1, 30, 0, '범용 N'),
  ('gen_r', 2, 22.5, 0, '범용 R'),
  ('gen_hr', 3, 15, 0, '범용 HR'),
  ('gen_sr', 4, 10, 0, '범용 SR'),
  ('gen_ur', 5, 5, 30, '범용 UR'),
  ('ex', 6, 15, 15, '전용 SR·UR'),
  ('mr_ex', 7, 2.5, 2.5, '전용 MR')
on conflict (cat) do update set ord = excluded.ord, pct = excluded.pct, forced_w = excluded.forced_w, label = excluded.label;
delete from public.sigil_gacha_pool p where not exists (select 1 from (values ('gen_n', 'gs01'), ('gen_n', 'gs02'), ('gen_n', 'gs03'), ('gen_n', 'gs04'), ('gen_n', 'gs05'), ('gen_n', 'gs06'), ('gen_n', 'gs07'), ('gen_n', 'gs08'), ('gen_n', 'gs09'), ('gen_n', 'gs10'), ('gen_n', 'gs11'), ('gen_r', 'gs12'), ('gen_r', 'gs13'), ('gen_r', 'gs14'), ('gen_r', 'gs15'), ('gen_r', 'gs16'), ('gen_r', 'gs17'), ('gen_r', 'gs18'), ('gen_r', 'gs19'), ('gen_r', 'gs20'), ('gen_r', 'gs21'), ('gen_hr', 'gs22'), ('gen_hr', 'gs23'), ('gen_hr', 'gs24'), ('gen_hr', 'gs25'), ('gen_hr', 'gs26'), ('gen_hr', 'gs27'), ('gen_hr', 'gs28'), ('gen_hr', 'gs29'), ('gen_hr', 'gs30'), ('gen_hr', 'gs31'), ('gen_hr', 'gs32'), ('gen_sr', 'gs33'), ('gen_sr', 'gs34'), ('gen_sr', 'gs35'), ('gen_sr', 'gs36'), ('gen_sr', 'gs37'), ('gen_sr', 'gs38'), ('gen_sr', 'gs39'), ('gen_sr', 'gs40'), ('gen_sr', 'gs41'), ('gen_sr', 'gs42'), ('gen_sr', 'gs43'), ('gen_ur', 'gs44'), ('gen_ur', 'gs45'), ('gen_ur', 'gs46'), ('gen_ur', 'gs47'), ('gen_ur', 'gs48'), ('gen_ur', 'gs49'), ('gen_ur', 'gs50'), ('gen_ur', 'gs51'), ('gen_ur', 'gs52'), ('gen_ur', 'gs53'), ('gen_ur', 'gs54'), ('gen_ur', 'gs55'), ('gen_ur', 'gs56'), ('gen_ur', 'gs57'), ('gen_ur', 'gs58'), ('gen_ur', 'gs59'), ('ex', '10118'), ('ex', '10415'), ('ex', '10325'), ('ex', '10051'), ('ex', '10053'), ('ex', '10054'), ('ex', '10058'), ('ex', '10176'), ('ex', '10291'), ('ex', '10304'), ('ex', '10312'), ('ex', '10322'), ('ex', '10323'), ('ex', '10324'), ('ex', '10331'), ('ex', '10358'), ('ex', '10359'), ('ex', '10435'), ('ex', '10440'), ('ex', '10513'), ('ex', '10522'), ('ex', '10524'), ('ex', '10525'), ('ex', '10527'), ('ex', '10528'), ('mr_ex', '10062'), ('mr_ex', '10311'), ('mr_ex', '10060'), ('mr_ex', '10326'), ('mr_ex', '10546'), ('ex', '10383'), ('ex', '10013'), ('ex', '10317'), ('ex', '10045'), ('ex', '10108'), ('ex', '10189'), ('ex', '10465'), ('ex', '10200'), ('ex', '10186'), ('ex', '10321')) v(cat, item) where v.cat = p.cat and v.item = p.item);
delete from public.sigil_gacha_cat c where c.cat not in ('gen_n', 'gen_r', 'gen_hr', 'gen_sr', 'gen_ur', 'ex', 'mr_ex');
insert into public.sigil_gacha_pool (cat, item, kind, rarity) values
  ('gen_n', 'gs01', 'gen', 'N'),
  ('gen_n', 'gs02', 'gen', 'N'),
  ('gen_n', 'gs03', 'gen', 'N'),
  ('gen_n', 'gs04', 'gen', 'N'),
  ('gen_n', 'gs05', 'gen', 'N'),
  ('gen_n', 'gs06', 'gen', 'N'),
  ('gen_n', 'gs07', 'gen', 'N'),
  ('gen_n', 'gs08', 'gen', 'N'),
  ('gen_n', 'gs09', 'gen', 'N'),
  ('gen_n', 'gs10', 'gen', 'N'),
  ('gen_n', 'gs11', 'gen', 'N'),
  ('gen_r', 'gs12', 'gen', 'R'),
  ('gen_r', 'gs13', 'gen', 'R'),
  ('gen_r', 'gs14', 'gen', 'R'),
  ('gen_r', 'gs15', 'gen', 'R'),
  ('gen_r', 'gs16', 'gen', 'R'),
  ('gen_r', 'gs17', 'gen', 'R'),
  ('gen_r', 'gs18', 'gen', 'R'),
  ('gen_r', 'gs19', 'gen', 'R'),
  ('gen_r', 'gs20', 'gen', 'R'),
  ('gen_r', 'gs21', 'gen', 'R'),
  ('gen_hr', 'gs22', 'gen', 'HR'),
  ('gen_hr', 'gs23', 'gen', 'HR'),
  ('gen_hr', 'gs24', 'gen', 'HR'),
  ('gen_hr', 'gs25', 'gen', 'HR'),
  ('gen_hr', 'gs26', 'gen', 'HR'),
  ('gen_hr', 'gs27', 'gen', 'HR'),
  ('gen_hr', 'gs28', 'gen', 'HR'),
  ('gen_hr', 'gs29', 'gen', 'HR'),
  ('gen_hr', 'gs30', 'gen', 'HR'),
  ('gen_hr', 'gs31', 'gen', 'HR'),
  ('gen_hr', 'gs32', 'gen', 'HR'),
  ('gen_sr', 'gs33', 'gen', 'SR'),
  ('gen_sr', 'gs34', 'gen', 'SR'),
  ('gen_sr', 'gs35', 'gen', 'SR'),
  ('gen_sr', 'gs36', 'gen', 'SR'),
  ('gen_sr', 'gs37', 'gen', 'SR'),
  ('gen_sr', 'gs38', 'gen', 'SR'),
  ('gen_sr', 'gs39', 'gen', 'SR'),
  ('gen_sr', 'gs40', 'gen', 'SR'),
  ('gen_sr', 'gs41', 'gen', 'SR'),
  ('gen_sr', 'gs42', 'gen', 'SR'),
  ('gen_sr', 'gs43', 'gen', 'SR'),
  ('gen_ur', 'gs44', 'gen', 'UR'),
  ('gen_ur', 'gs45', 'gen', 'UR'),
  ('gen_ur', 'gs46', 'gen', 'UR'),
  ('gen_ur', 'gs47', 'gen', 'UR'),
  ('gen_ur', 'gs48', 'gen', 'UR'),
  ('gen_ur', 'gs49', 'gen', 'UR'),
  ('gen_ur', 'gs50', 'gen', 'UR'),
  ('gen_ur', 'gs51', 'gen', 'UR'),
  ('gen_ur', 'gs52', 'gen', 'UR'),
  ('gen_ur', 'gs53', 'gen', 'UR'),
  ('gen_ur', 'gs54', 'gen', 'UR'),
  ('gen_ur', 'gs55', 'gen', 'UR'),
  ('gen_ur', 'gs56', 'gen', 'UR'),
  ('gen_ur', 'gs57', 'gen', 'UR'),
  ('gen_ur', 'gs58', 'gen', 'UR'),
  ('gen_ur', 'gs59', 'gen', 'UR'),
  ('ex', '10118', 'ex', 'SR'),
  ('ex', '10415', 'ex', 'SR'),
  ('ex', '10325', 'ex', 'UR'),
  ('ex', '10051', 'ex', 'UR'),
  ('ex', '10053', 'ex', 'UR'),
  ('ex', '10054', 'ex', 'UR'),
  ('ex', '10058', 'ex', 'UR'),
  ('ex', '10176', 'ex', 'UR'),
  ('ex', '10291', 'ex', 'UR'),
  ('ex', '10304', 'ex', 'UR'),
  ('ex', '10312', 'ex', 'UR'),
  ('ex', '10322', 'ex', 'UR'),
  ('ex', '10323', 'ex', 'UR'),
  ('ex', '10324', 'ex', 'UR'),
  ('ex', '10331', 'ex', 'UR'),
  ('ex', '10358', 'ex', 'UR'),
  ('ex', '10359', 'ex', 'UR'),
  ('ex', '10435', 'ex', 'UR'),
  ('ex', '10440', 'ex', 'UR'),
  ('ex', '10513', 'ex', 'UR'),
  ('ex', '10522', 'ex', 'UR'),
  ('ex', '10524', 'ex', 'UR'),
  ('ex', '10525', 'ex', 'UR'),
  ('ex', '10527', 'ex', 'UR'),
  ('ex', '10528', 'ex', 'UR'),
  ('mr_ex', '10062', 'ex', 'MR'),
  ('mr_ex', '10311', 'ex', 'MR'),
  ('mr_ex', '10060', 'ex', 'MR'),
  ('mr_ex', '10326', 'ex', 'MR'),
  ('mr_ex', '10546', 'ex', 'MR'),
  ('ex', '10383', 'ex', 'SR'),
  ('ex', '10013', 'ex', 'SR'),
  ('ex', '10317', 'ex', 'SR'),
  ('ex', '10045', 'ex', 'SR'),
  ('ex', '10108', 'ex', 'SR'),
  ('ex', '10189', 'ex', 'SR'),
  ('ex', '10465', 'ex', 'SR'),
  ('ex', '10200', 'ex', 'SR'),
  ('ex', '10186', 'ex', 'SR'),
  ('ex', '10321', 'ex', 'SR')
on conflict (cat, item) do update set kind = excluded.kind, rarity = excluded.rarity;
commit;

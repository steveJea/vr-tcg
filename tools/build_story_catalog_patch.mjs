// 스토리 클라 데이터 변경분 → 서버 카탈로그(battle_story_defs_v2) 패치 SQL (staging · production · 확인용).
// 사용: node tools/build_story_catalog_patch.mjs <기준 루트(이전 js/ · index.html 이 있는 폴더)> <이름> "<제목 한 줄>"
//   예) git archive origin/staging js index.html | tar -x -C /tmp/base && node tools/build_story_catalog_patch.mjs /tmp/base sheet1128 "전투정리2 시트 11/28"
// 기준 루트와 현재 루트의 정의(tools/build_phase2_catalog.mjs 와 같은 값)를 비교해 달라진 키만 jsonb 로 바꿈 (그 밖의 키는 그대로).
// 챕터 2~6 마지막 페이즈 rewardCards 가 새로 생기면 story_phase_config.reward_card 도 함께 갱신 (이미 보유해도 한 장 더, 첫 클리어 때만).
// 여러 번 실행해도 안전.
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const [,, baseRoot, name, title] = process.argv;
const root=new URL('../',import.meta.url).pathname;
const fields=['no','type','enemies','party','baseHp','bossId','enemyFirst','bossCdMinus','pool','mana','manaBonus','starTurns','starMana','loseClears','reserve','fullMp','mustSummon','rules','awaken','joinAlly','spare','specialTickets'];
async function defs(dir){
  const rd=p=>readFile(dir.replace(/\/?$/,'/')+p,'utf8');
  const html=await rd('index.html'), ctx=vm.createContext({window:{}});
  for(const [,p] of html.matchAll(/src="(js\/story-data[^"?]*\.js)"/g)) vm.runInContext(await rd(p),ctx,{filename:p});
  const out=new Map(), rewards={};
  for(const b of ctx.window.STORY_DATA.chapters){
    for(const [n,id] of Object.entries(b.rewardCards||{})) rewards[`${b.id}:${n}`]=String(id);
    const variants=[['',b],...Object.entries(b.byStarter||b.byRoute||{}).map(([k,o])=>[k,{...b,...o,hero:o.hero,phases:b.phases.map(p=>({...p,...o.phases?.[p.no]}))}])];
    for(const [variant,ch] of variants) for(const ph of ch.phases){
      const def=Object.fromEntries(fields.filter(k=>ph[k]!==undefined).map(k=>[k,ph[k]]));
      Object.assign(def,{hero:ch.hero||null,tutorial:!!ch.tutorial,single:!!ch.single,loan:ch.loan||[],loanLevel:ch.loanLevel||{},variantKind:b.byStarter?'starter':b.byRoute?'route':'none'});
      if(!def.party) def.party=ch.hero?{forced:[ch.hero]}:{};
      out.set(`${ch.id}|${ph.no}|${variant}`,JSON.parse(JSON.stringify(def)));
    }
  }
  return {out,rewards};
}
const A=await defs(baseRoot), B=await defs(root);
const J=v=>JSON.stringify(v), q=s=>`'${String(s).replaceAll("'","''")}'`;
const eq=(a,b)=>J(a)===J(b);
const ops=[], asserts=[]; let nRows=0;
for(const [k,nw] of B.out){
  const old=A.out.get(k); if(!old) throw new Error('새 페이즈는 이 도구 대상 아님: '+k);
  const [c,p,v]=k.split('|'); let expr='definition', na=[];
  for(const key of new Set([...Object.keys(old),...Object.keys(nw)])){
    if(key==='party') continue;
    if(eq(old[key],nw[key])) continue;
    if(nw[key]===undefined){ expr=`(${expr}) - ${q(key)}`; na.push([`{${key}}`,null]); }
    else { expr=`(${expr}) || ${q(J({[key]:nw[key]}))}::jsonb`; na.push([`{${key}}`,nw[key]]); }
  }
  const op=old.party||{}, np=nw.party||{};
  for(const key of new Set([...Object.keys(op),...Object.keys(np)])){
    if(eq(op[key],np[key])) continue;
    if(np[key]===undefined){ expr=`(${expr}) #- ${q(`{party,${key}}`)}`; na.push([`{party,${key}}`,null]); }
    else { expr=`jsonb_set(${expr}, ${q(`{party,${key}}`)}, ${q(J(np[key]))}::jsonb, true)`; na.push([`{party,${key}}`,np[key]]); }
  }
  if(!na.length) continue;
  nRows++;
  ops.push({c,p,v,expr}); for(const [path,val] of na) asserts.push({c,p,v,path,val});
}
const rewardOps=Object.entries(B.rewards).filter(([k,id])=>A.rewards[k]!==id).map(([k,id])=>{const [c,p]=k.split(':'); return {c,p,id};});
const label=(c,p,v)=>`${c}-${p}${v?` (${v})`:''}`;
const hdr=(env)=>`-- ${title}
-- ${env==='staging'?'Staging only':'Production only'}: battle_story_defs_v2 에서 달라진 키만 바꿈 (페이즈 ${nRows}개, 클리어 보상 카드 ${rewardOps.length}개). 삭제 없음. 여러 번 실행해도 안전.
-- 생성: node tools/build_story_catalog_patch.mjs <기준 루트> ${name} (직접 고치지 말 것)${env==='production'?'\n-- 실섭은 이 SQL 과 같은 클라이언트(js/story-data*.js)를 함께 올릴 때만 실행 (형님 OK 후).':''}
`;
const SID={staging:'7703759698107299042',production:'7692130048193495360'};
function main(env){
  const sid=SID[env];
  let s=hdr(env)+`do $$
begin
  if (select system_identifier::text from pg_catalog.pg_control_system()) is distinct from '${sid}' then
    raise exception 'STOP: ${name} is ${env} only';
  end if;
  if to_regclass('public.battle_story_defs_v2') is null then
    raise notice 'battle_story_defs_v2 not present; skip catalog update';
    return;
  end if;
`;
  for(const o of ops) s+=`  update public.battle_story_defs_v2 set definition = ${o.expr} where chapter = ${o.c} and phase = ${o.p} and variant = ${q(o.v)};  -- ${label(o.c,o.p,o.v)}\n`;
  if(rewardOps.length){
    s+=`  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='story_phase_config' and column_name='reward_card') then\n`;
    for(const r of rewardOps) s+=`    update public.story_phase_config set reward_card = ${q(r.id)} where chapter = ${r.c} and phase = ${r.p} and exists (select 1 from public.story_card_pool where id = ${q(r.id)});  -- ${r.c}-${r.p} 클리어 보상 카드\n`;
    s+=`  else\n    raise notice 'story_phase_config.reward_card 없음 (story_ch1_reward.sql 먼저); skip reward cards';\n  end if;\n`;
  }
  s+=`end $$;\n`;
  let ck=`-- 읽기만 함. ${env} 전용. ${name}_${env}.sql 적용 후 한 줄 확인.\n-- 기대: ok=true\nselect (\n  (select system_identifier::text from pg_catalog.pg_control_system()) = '${sid}'\n  and (select count(*) from (values\n`;
  ck+=asserts.map(a=>`    (${a.c},${a.p},${q(a.v)},${q(a.path)}::text[],${a.val===null?'null::jsonb':q(J(a.val))+'::jsonb'})`).join(',\n');
  ck+=`\n  ) as t(c,p,v,path,val) join public.battle_story_defs_v2 d on d.chapter=t.c and d.phase=t.p and d.variant=t.v\n    where (t.val is null and d.definition #> t.path is null) or d.definition #> t.path = t.val) = ${asserts.length}\n`;
  for(const r of rewardOps) ck+=`  and (select reward_card from public.story_phase_config where chapter = ${r.c} and phase = ${r.p}) = ${q(r.id)}\n`;
  ck+=`) as ok;\n`;
  return [s,ck];
}
for(const env of ['staging','production']){
  const [s,ck]=main(env);
  await writeFile(`${root}supabase/${name}_${env}.sql`,s); await writeFile(`${root}supabase/${name}_check_${env}.sql`,ck);
}
console.log(`${nRows} phases, ${asserts.length} key assertions, ${rewardOps.length} reward cards`);

# Browser check (mock): 인재영입·증표소환 순서 공개(SR 이상 크게) + 등급 배경, 보유 인재 이름 검색(초성·IME).
# Run: python3 -m http.server 8847 & URL=http://localhost:8847/ python3 tools/test_summon_reveal_1215_browser.py   (SHOTS=/tmp)
import asyncio, os, json
from playwright.async_api import async_playwright
URL=os.environ.get('URL','http://localhost:8847/'); SHOTS=os.environ.get('SHOTS','/tmp')
UNGATE="""document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='#intro,#ga-consent-banner{display:none!important}';document.head.appendChild(st)});
setInterval(()=>{document.documentElement&&document.documentElement.classList.remove('vr-gated');
 const c=window.VRCloud; if(c&&!c.__pr){try{Object.defineProperty(c,'playReady',{get:()=>true,configurable:true});c.__pr=1}catch(e){}}},50);   // 로그인 게이트(playReady) 통과"""
OWNED=[('u1','10111'),('u2','10525'),('u3','10118'),('u4','10051'),('u5','10325')]
def base(skipfx):
  owned=','.join("{uid:'%s',id:'%s',level:5}"%o for o in OWNED)
  return UNGATE+"""localStorage.setItem('vrTutorialDone','1');localStorage.setItem('vrTcgIntroSeen','1');"""+("localStorage.setItem('vrTcgSkipFx','1');" if skipfx else "localStorage.removeItem('vrTcgSkipFx');")+"""
(()=>{let save={v:1,openingSeen:true,startSeen:true,ch0Pull:true,starter:'10111',points:0,statV:99,cleared:{'1':[1,2,3]},leader:'u1',owned:[%s]};
const ok=d=>Promise.resolve({data:d,error:null});
const sb={from:()=>({select:()=>({eq:()=>({maybeSingle:()=>ok({data:save})})})}),rpc:(n,a)=>{if(n==='player_status')return ok({ok:true,level:20,max_level:100,xp:1,xp_next:9,stamina:40,stamina_max:40,regen_secs:360,next_regen_secs:1,cost:{story:6},unlocks:{}});
 if(n==='story_tickets')return ok({tickets:10,added:0}); if(n==='wallet_status')return ok({ok:true,gold:1,blood:1,shard:0,soul:0}); return Promise.resolve({data:null,error:{message:'Could not find the function '+n,code:'PGRST202'}});}};
const cloud={user:{id:'tuser',email:'a@b.c',user_metadata:{name:'형님'}},sb};window.__STORY_MOCK_CLOUD=cloud;window.__PLAYER_MOCK={cloud};})();"""%owned
CARDS=[('10074','NORMAL'),('10111','NORMAL'),('10019','RARE'),('10299','HIGH RARE'),('10137','HIGH RARE'),('10325','ULTRA RARE'),('10118','SUPER RARE'),('10051','ULTRA RARE'),('10189','SUPER RARE'),('10045','SUPER RARE')]
def draw(n=10):
  return "window.__TICKET_MOCK={sync:async()=>({tickets:20,added:0}),draw:async n=>({ok:true,tickets:20-n,cards:%s.slice(0,n)})};"%json.dumps([{'card_id':c,'grade':g} for c,g in CARDS])
SIGIL="""window.__SSUM_MOCK={status:async()=>({ok:true,tickets:20,sp_tickets:5,p_cnt:3,s_cnt:0,s_off:0,free_ready:false,cfg:{ss_gem:150,ss_ceil:50,ss_frags:10,ss_pick_after:2},target:{id:'gs01'},rates:[],pool:[]}),
 pull:async(b,n,m)=>({data:{ok:true,tickets:10,sp_tickets:5,p_cnt:4,s_cnt:0,s_off:0,free_ready:false,results:[{id:'gs01',rarity:'UR',full:true,dup:false},{id:'gs02',rarity:'N',full:false,n:10},{id:'gs03',rarity:'SR',full:true,dup:false},{id:'gs04',rarity:'R',full:false,n:10},{id:'gs05',rarity:'HR',full:false,n:10},{id:'gs06',rarity:'N',full:false,n:10}].slice(0,n===1?1:6)},error:null})};"""

async def open_page(b, script, vp, mobile=True):
  ctx=await b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile)
  pg=await ctx.new_page(); errs=[]
  pg.on('pageerror', lambda e: errs.append(str(e)) if 'before initialization' not in str(e) else None)
  await pg.add_init_script(script); await pg.goto(URL)
  await pg.wait_for_function("window.VRStory && window.TCG && TCG.POOL.length")
  await pg.evaluate("VRStory.enter()"); await pg.wait_for_timeout(800)
  return pg, errs
async def zoom_img(pg):
  return await pg.evaluate("document.querySelector('#gr-ur-zoom img')?.getAttribute('src')||''")
async def tap_zoom(pg):
  box=await pg.locator('.gr-ur-zoom-card').bounding_box()
  await pg.mouse.click(box['x']+box['width']/2, box['y']+box['height']/2)

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new'])
    # ---- 1) 일반 1회 SR: 이제 SR 도 크게 ----
    pg,errs=await open_page(b, base(False)+"window.__GACHA_MOCK=async()=>({ok:true,card_id:'10118',grade:'SUPER RARE',count:1});"+"window.__TICKET_MOCK={sync:async()=>({tickets:10,added:0}),draw:async n=>({ok:false,reason:'tickets',tickets:10})};", {'width':390,'height':844})
    await pg.evaluate("VRStory.openGacha('daily')"); await pg.wait_for_timeout(800)
    await pg.click('#gacha-go')
    await pg.wait_for_selector('#gr-ur-zoom', timeout=20000)
    assert '10118' in await zoom_img(pg), 'SR 도 크게'
    assert await pg.locator('#gr-ur-zoom.tone-sr').count()==1 and await pg.locator('#gr-room.tone-sr').count()==1, '등급 배경'
    await pg.wait_for_timeout(500); await pg.screenshot(path=SHOTS+'/sr-zoom-daily-mobile.png')
    await tap_zoom(pg); await pg.wait_for_selector('#gr-ur-zoom', state='detached', timeout=5000)
    assert '10118' in await pg.inner_html('#gacha-front')
    await pg.wait_for_timeout(2000); assert await pg.locator('#gr-room.tone-sr').count()==0, '배경 원래대로'
    assert not errs, errs; await pg.close()

    # ---- 2) 10회: 낮은 등급부터 한 장씩, SR 이상 차례에 크게 → 탭하면 그 카드 뒤집힘 ----
    pg,errs=await open_page(b, base(False)+draw(), {'width':390,'height':844})
    await pg.evaluate("VRStory.openGacha('special')"); await pg.wait_for_timeout(800)
    await pg.click('[data-draw="10"]')
    await pg.wait_for_selector('#gr-ur-zoom', timeout=20000)
    order=['10118','10189','10045','10325','10051']   # 정렬 뒤 큰 카드 순서 (SR 3장 → UR 2장, 같은 등급은 뽑은 순서)
    opened=lambda: pg.evaluate("document.querySelectorAll('#tk-result .tk-flip.open').length")
    assert await opened()==5, ('큰 카드 전에는 작은 카드 5장만 열림', await opened())
    shots=0
    for i,cid in enumerate(order):
      if i: await pg.wait_for_selector('#gr-ur-zoom', timeout=8000)
      assert cid in await zoom_img(pg), (i, cid, await zoom_img(pg))
      tone='ur' if i>=3 else 'sr'
      assert await pg.locator('#gr-ur-zoom.tone-'+tone).count()==1 and await pg.locator('#gr-room.tone-'+tone).count()==1, (i,tone)
      assert await opened()==5+i, ('확대 중에는 그 카드가 아직 안 열림', i, await opened())
      if i in (0,3): await pg.wait_for_timeout(500); await pg.screenshot(path=SHOTS+'/sr-seq-zoom-%d-mobile.png'%i)
      await tap_zoom(pg)
      await pg.wait_for_selector('#gr-ur-zoom', state='detached', timeout=5000)
      await pg.wait_for_timeout(120)
      assert await opened()==6+i, ('닫으면 그 카드 열림', i, await opened())
    await pg.wait_for_timeout(3200)
    await pg.screenshot(path=SHOTS+'/sr-seq-grid-mobile.png')
    assert await pg.locator('#tk-result .tk-flip.open').count()==10
    assert await pg.locator('#gr-room.tone-ur').count()==0, '끝나면 배경 원래대로'
    assert 'UR' in await pg.inner_text('#gacha-msg') or '최고' in await pg.inner_text('#gacha-msg')
    assert not errs, errs; await pg.close()

    # ---- 3) 10회 SKIP: 남은 카드 한꺼번에, 연출 스킵 켜도 큰 카드는 한 장씩 ----
    pg,errs=await open_page(b, base(True)+draw(), {'width':1366,'height':768}, mobile=False)
    await pg.evaluate("VRStory.openGacha('special')"); await pg.wait_for_timeout(800)
    await pg.click('[data-draw="10"]')
    await pg.wait_for_selector('#gr-ur-zoom', timeout=20000)
    assert '10118' in await zoom_img(pg)
    await pg.locator('.gr-ur-zoom-skip').click()
    await pg.wait_for_selector('#gr-ur-zoom', state='detached', timeout=5000)
    await pg.wait_for_timeout(600)
    assert await pg.locator('#tk-result .tk-flip.open').count()==10, 'SKIP 후 전부 열림'
    assert await pg.locator('#gr-ur-zoom').count()==0
    await pg.screenshot(path=SHOTS+'/sr-seq-skip-pc.png')
    assert not errs, errs; await pg.close()

    # ---- 4) 증표 소환: 같은 순서 공개 ----
    pg,errs=await open_page(b, base(False)+SIGIL, {'width':390,'height':844})
    await pg.evaluate("VRStory.openGacha('special')"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('[data-kind=sigil]').click()"); await pg.wait_for_selector('.gr-sig', timeout=8000)
    await pg.wait_for_timeout(600)
    vid=await pg.evaluate("document.querySelector('#gr-bg-video')?.dataset.loaded||''"); print('sigil bg video:', vid)
    assert vid in ('sigil_bg_mobile','summon_bg_mobile'), vid   # 파일 없으면 인재영입 영상으로 대신
    await pg.screenshot(path=SHOTS+'/sigil-room-mobile.png')
    await pg.click('[data-ss="10"]')
    await pg.wait_for_selector('#gr-ur-zoom', timeout=20000)
    assert await pg.locator('#gr-ur-zoom.tone-sr').count()==1
    assert await pg.evaluate("document.querySelectorAll('#tk-result .tk-flip.open').length")==4, '작은 칸 먼저 4개'
    await pg.wait_for_timeout(500); await pg.screenshot(path=SHOTS+'/sigil-zoom-sr-mobile.png')
    await tap_zoom(pg); await pg.wait_for_selector('#gr-ur-zoom', state='detached', timeout=5000)
    await pg.wait_for_selector('#gr-ur-zoom', timeout=8000)   # 다음: UR
    assert await pg.locator('#gr-ur-zoom.tone-ur').count()==1
    await tap_zoom(pg); await pg.wait_for_selector('#gr-ur-zoom', state='detached', timeout=5000)
    await pg.wait_for_timeout(3200)
    assert await pg.locator('#tk-result .tk-flip.open').count()==6
    await pg.screenshot(path=SHOTS+'/sigil-grid-mobile.png')
    assert not errs, errs; await pg.close()

    # ---- 5) 보유 인재 검색: 초성 · IME ----
    pg,errs=await open_page(b, base(True), {'width':390,'height':844})
    await pg.evaluate("VRStory.openCards('mypage')"); await pg.wait_for_selector('#sf-q', timeout=8000)
    names=lambda: pg.evaluate("[...document.querySelectorAll('.story-owned')].map(e=>e.dataset.uid)")
    assert len(await names())==5, await names()
    await pg.evaluate("document.querySelector('#sf-q').__mark=1")
    await pg.focus('#sf-q')
    cdp=await pg.context.new_cdp_session(pg)
    async def comp(text, commit=False):
      if commit: await cdp.send('Input.insertText', {'text':text})
      else: await cdp.send('Input.imeSetComposition', {'text':text,'selectionStart':len(text),'selectionEnd':len(text)})
      await pg.wait_for_timeout(250)
    await comp('ㄱ'); await comp('ㄱ',True); await comp('ㅅ'); await comp('ㅅ',True); await comp('ㅈ'); await comp('ㅈ',True)   # 초성 ㄱㅅㅈ
    assert await pg.input_value('#sf-q')=='ㄱㅅㅈ', await pg.input_value('#sf-q')
    assert await names()==['u2'], ('ㄱㅅㅈ → 김수진', await names())
    assert await pg.evaluate("document.querySelector('#sf-q').__mark===1 && document.activeElement===document.querySelector('#sf-q')"), '입력창 그대로·포커스 유지'
    # 조합 중(천지인): 입력창이 다시 만들어지지 않고 목록은 바로 걸러짐
    await pg.fill('#sf-q','')
    await pg.wait_for_timeout(300); assert len(await names())==5
    await pg.focus('#sf-q'); await comp('김'); 
    assert await pg.evaluate("document.querySelector('#sf-q').__mark===1 && document.activeElement===document.querySelector('#sf-q')"), '조합 중 입력창 유지'
    assert sorted(await names())==['u2','u4'], ('김 → 김수진·김기림', await names())
    await comp('김스')   # 조합 중 글자 (김수진 아님)
    assert await names()==[], ('김스 → 없음', await names())
    await comp('김수'); assert await names()==['u2'], await names()
    await comp('김수진', True); assert await names()==['u2'] and await pg.input_value('#sf-q')=='김수진'
    await pg.screenshot(path=SHOTS+'/search-mobile.png')
    assert not errs, errs
    await b.close(); print('소환 공개·이름 검색 UI OK')
asyncio.run(main())

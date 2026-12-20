import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseHTML} from 'linkedom';
import {addLegalLinks} from './add_legal_links.mjs';
import {COMPANY,ADDRESSES,ACTIVE_ADDRESS} from './company_info.mjs';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8');
const pages=await Promise.all(['terms.html','privacy.html'].map(read));
for(const [i,html]of pages.entries()) {
 const {document:d}=parseHTML(html);assert.equal(d.documentElement.lang,'ko');assert.equal(d.querySelectorAll('h1').length,1);assert(d.title.includes('Violence Royale : The Abyss Gate'));
 assert(!d.querySelector('.legal-draft'));assert(!html.includes('초안'));assert(!html.includes('검토용'));assert(!html.includes('legal-placeholder'));assert(!html.includes('[출시일 확정 시 기재]'));
 assert.match(html,/시행일: 2026년 12월 7일/);assert.match(html,/공고일: 2026년 12월 7일/);assert.match(html,/2026년 12월 7일부터 시행합니다/);
 if(i===0){assert(html.includes('제 GC-CC-NP-261218-018 호'));assert(!html.includes('[게임물 이용등급·등급분류번호 입력 필요]'));assert.match(html,/이 약관의 링크를 열람한 것만으로 동의한 것으로 보지 않습니다/);}
 else{assert.match(html,/이 방침의 링크를 열람한 것만으로 개인정보 수집·국외 이전에 동의한 것으로 보지 않습니다/);}
 assert(d.querySelectorAll('h2').length>=10);assert(d.querySelector('main'));assert(d.querySelector('[href="/css/legal.css"]'));assert(!d.querySelector('script,iframe,form,input'));
 assert.match(d.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),/default-src 'none'/);assert.equal(d.querySelector('meta[name="referrer"]').getAttribute('content'),'no-referrer');
 assert(!html.includes('2026년 11월 16일'));
 for(const p of ['시행일 입력 필요','사업장 주소 입력 필요','통신판매업 신고번호·신고기관 입력 필요','고객문의 전화번호 입력 필요','연령 확인 방식·절차 확정 필요','결제사업자·상품별 판매/환불정책 확정 필요','확률형 아이템 정보공개 위치·내용 확정 필요','제재·이의제기 처리 기준 확정 필요','목적별 처리근거·선택 동의사항 확정 필요','기록별 보유기간·파기 일정 확정 필요','백업 보유·삭제 반영기간 확정 필요','백업 보관 일수 확정 필요','업체별 계약법인·개인정보 연락처 확인 필요','Supabase 프로젝트 리전·처리국가 확인 필요','업체별 로그·처리정보 보유기간 확인 필요','업체별 실제 처리·이전국가 확인 필요','Kakao 국외 처리·재위탁 여부 확인 필요','Naver 국외 처리·재위탁 여부 확인 필요','유형별 국외이전 근거·고지/동의 요건 확정 필요','이전 거부·철회 접수절차와 제한 범위 확정 필요','GA4 보유기간·법적근거·동의/거부 방식 확정 필요','운영 보안·파기·사고대응 절차 확인 필요'])assert(!html.includes('['+p+']'),p);
 for(const v of [COMPANY.address,'070-5275-5361'])assert(html.includes(v),v);
 assert(!/class="legal-placeholder">/.test(html));

 for(const a of d.querySelectorAll('a[target="_blank"]'))assert(a.rel.includes('noopener')&&a.rel.includes('noreferrer'));
 for(const a of d.querySelectorAll('a')){if(a.getAttribute('href').startsWith('mailto:'))assert.equal(a.getAttribute('href'),'mailto:contact@entincode.co.kr');assert(!/javascript:/i.test(a.href));}
 assert.equal(d.querySelector('nav [aria-current="page"]').textContent,i?'개인정보처리방침':'이용약관');
 assert(!/__\w+__|example\.com|test@example/i.test(html));
 for(const value of ['엔터인코드(ENT.INCODE)','장윤석','738-44-01302','contact@entincode.co.kr','만 19세 이상','등급분류 결과에 따라'])assert(d.body.textContent.includes(value),value);
 for(const stale of ['[법적 사업자명 입력 필요]','[대표자명 입력 필요]','[사업자등록번호 입력 필요]','[고객문의 이메일 입력 필요]','[개인정보 보호책임자 성명·직책 입력 필요]','[이용 가능 연령·확인 방식 확정 필요]','[만14세 미만 이용정책·법정대리인 동의절차 확정 필요]'])assert(!html.includes(stale),stale);
 assert(d.querySelector('a[href="mailto:contact@entincode.co.kr"]'));
 assert(d.querySelector('a[href="https://www.entincode.co.kr"]'));
}
assert.match(pages[0],/2026-서울성북-1401 \(서울특별시 성북구\)/);assert.match(pages[1],/장윤석 \(대표,/);
assert.match(pages[0],/7일/);assert.match(pages[0],/3영업일/);assert.match(pages[0],/가분적/);assert.match(pages[0],/법정대리인/);assert.match(pages[0],/청약철회를 이유로 위약금/);assert.match(pages[0],/토스페이먼츠 주식회사/);assert.match(pages[0],/다날/);assert.match(pages[0],/PortOne|포트원/);
assert.match(pages[0],/경고/);assert.match(pages[0],/14일 이내에 회신/);
assert.match(pages[0],/제 GC-CC-NP-261218-018 호/);assert.doesNotMatch(pages[0],/\[게임물 이용등급·등급분류번호 입력 필요\]/);
for(const name of ['Supabase','Cloudflare','Google','Kakao','X','Naver','Google Analytics','jsDelivr','GitHub Pages','localStorage','sessionStorage','법정대리인','국외','처리정지','계정삭제 버튼','공유 이미지','카카오에 업로드','토스페이먼츠','PortOne','다날','ap-northeast-2','7일간 보관','동의 배너'])assert(pages[1].includes(name),name);
assert.match(pages[1],/선택 동의/);assert.match(pages[1],/분석 태그를 불러오지/);assert.doesNotMatch(pages[1],/동의 배너·거부 스위치는 구현되어 있지/);
const index=await read('index.html'),{document:d}=parseHTML(index);
assert.match(index,/src="js\/ga-consent\.js"/);assert.doesNotMatch(index,/googletagmanager\.com\/gtag/);
assert(d.getElementById('ga-consent-settings'));
for(const id of ['intro-legal-links','settings-legal-links']){const nav=d.getElementById(id);assert(nav);assert.deepEqual([...nav.querySelectorAll('a')].map(a=>[a.textContent,a.getAttribute('href')]),[['이용약관','/terms.html'],['개인정보처리방침','/privacy.html'],['서비스 소개','/about.html'],['상품 안내','/shop-info.html'],['연령 확인 (19+)','/age.html']]);assert(!nav.querySelector('small'));}
assert.equal(addLegalLinks(index),index,'overlay idempotent');
const stripped=index.replace('  <link rel="stylesheet" href="css/legal.css">\n','').replace(/\s*<nav id="(?:intro|settings)-legal-links"[^>]*>[\s\S]*?<\/nav>/g,'');
assert.match(addLegalLinks(stripped),/intro-legal-links/);assert.throws(()=>addLegalLinks('<html></html>'));
assert.throws(()=>addLegalLinks(index.replace('id="intro-legal-links"','id="removed-nav"')));
assert.throws(()=>addLegalLinks(stripped.replace('<head>','<head><link rel="stylesheet" href="css/legal.css">')));
assert.throws(()=>addLegalLinks(index+'<nav id="intro-legal-links"></nav>'));
const css=await read('css/legal.css');assert.match(css,/font:600 16px/);assert.match(css,/flex-wrap:wrap/);assert.match(css,/focus-visible/);assert(!/@import|https?:|url\(/i.test(css));
for(const builder of ['tools/build_staging.mjs','tools/build_production_assets.mjs']){const s=await read(builder);for(const p of ['terms.html','privacy.html','about.html','age.html','shop-info.html'])assert(s.includes("'"+p+"'"));}
for(const [flag,dir]of [['--staging-build','.staging-dist'],['--production-build','.production-dist']])if(process.argv.includes(flag))for(const p of ['terms.html','privacy.html','about.html','age.html','shop-info.html','css/legal.css','index.html','js/age-page.js','js/footer.js'])assert.equal(await read(dir+'/'+p),await read(p),'actual static build includes '+p);
if(process.argv.includes('--production-build')) {
 // 운영 빌드 = 이번 출시 후보(staging 의 화면 그대로) + 기기 캐시. 예전 '법적 링크만' 기준(b0a8dbab)은 20261111 출시로 끝남.
 // 바뀌면 안 되는 운영 런타임 설정은 지금 운영(main) 기준으로 비교.
 const main=execFileSync('git',['rev-parse','origin/main'],{cwd:root,encoding:'utf8'}).trim();
 for(const p of ['wrangler.production.jsonc','worker/media-range.mjs'])assert.equal(await read(p),execFileSync('git',['show',main+':'+p],{cwd:root,encoding:'utf8'}),'production runtime unchanged '+p);
 const pidx=await read('.production-dist/index.html');
 for(const id of ['vr-boot','as-dl','as-sum','as-prog','as-cancel','as-clear','as-have','intro-legal-links'])assert.match(pidx,new RegExp('id="'+id+'"'),'production index has '+id);
 assert.match(pidx,/src="js\/asset-cache\.js"/);
 assert.equal(await read('.production-dist/sw.js'),await read('sw.js'),'production sw.js = repo sw.js');
 const man=JSON.parse(await read('.production-dist/asset-manifest.json'));assert(man.files['/js/asset-cache.js']&&man.files['/img/bt_img/10440.webp'],'production asset manifest lists js + card art');
 assert(!Object.keys(man.files).some(k=>/^\/(supabase|tools|docs)\//.test(k)),'no server files in manifest');
 const h=await read('.production-dist/_headers');
 assert.match(h,/^https:\/\/vr-tcg-prod\.notcold\.workers\.dev\/\*\n  X-Robots-Tag: noindex, nofollow\n/,'only workers.dev host noindex');
 for(const r of ['/data/fx/*','/data/event/*','/data/voice/*','/img/*'])assert(h.includes(r+'\n  Cache-Control: public, max-age=600, stale-while-revalidate=86400\n'),'media cache '+r);
 for(const r of ['/sw.js','/asset-manifest.json'])assert(h.includes(r+'\n  Cache-Control: no-cache\n'),'no-cache '+r);
 assert(h.includes('/manifest.webmanifest\n  Content-Type: application/manifest+json\n  Cache-Control: no-cache\n'),'manifest headers');
 assert(!/^\/\*\n  X-Robots-Tag/m.test(h),'production domain stays indexable');
 for(const p of ['admin-payments.html'])assert(!existsSync(new URL('.production-dist/'+p,root)),'no payment admin pages in production');
 // payment-return.html: 운영 토스페이먼츠(테스트 키) 결제창 복귀 페이지 — PG 심사 계정용 (2026-12-20)
 for(const p of ['payment-return.html','age-verify-return.html'])assert(existsSync(new URL('.production-dist/'+p,root)),'production includes '+p);
}

assert(Object.keys(ADDRESSES).includes(ACTIVE_ADDRESS));
const footerJs=await read('js/footer.js');
assert.match(footerJs,/mailOrderNo:\s*'2026-서울성북-1401'/);
assert.match(footerJs,/https:\/\/www\.entincode\.co\.kr/);
assert(!/href=\"https:\/\/www\.mbbs\.kr\/?\"/.test(footerJs),'Ent.INCODE copyright/home link is not mbbs.kr');

assert.match(footerJs,new RegExp(COMPANY.phone));
assert.match(footerJs,/신고 준비중/);
const publicPages=[['about.html','서비스 소개'],['age.html','연령 확인 (19+)'],['shop-info.html','유료 상품 안내']];
for(const [file,title] of publicPages){
  const html=await read(file); const {document:d}=parseHTML(html);
  assert.equal(d.documentElement.lang,'ko');
  assert(d.title.includes('Violence Royale : The Abyss Gate')||d.title.includes('VR: Abyss Gate'));
  assert(d.querySelector('h1').textContent.includes(title.split(' (')[0]));
  for(const v of [COMPANY.name,COMPANY.ceo,COMPANY.brn,COMPANY.address,COMPANY.phone,COMPANY.mailOrderNo])assert(html.includes(v),file+' '+v);
  assert(d.querySelector('a[href="/terms.html"]')&&d.querySelector('a[href="/privacy.html"]')&&d.querySelector('a[href="/about.html"]')&&d.querySelector('a[href="/shop-info.html"]')&&d.querySelector('a[href="/age.html"]')&&d.querySelector('a[href="/"]'));
  assert(d.querySelector('a[href="https://www.entincode.co.kr"]'),file+' company site link');
  assert(d.querySelector('.site-biz'));
  assert.equal(d.querySelector('meta[name="referrer"]').getAttribute('content'),'no-referrer');
}
const about=await read('about.html');
assert.match(about,/스토리 카드 RPG/);
assert(!/script/i.test(about.replace(/Content-Security-Policy[^>]*>/,'').replace(/stylesheet[^>]*>/g,'')) || !/<script/i.test(about));
assert(!about.includes('<script'));
const age=await read('age.html');
assert.match(age,/만 19세 미만/);
assert.match(age,/휴대폰 본인인증/);
assert.match(age,/다날/);
assert.match(age,/포트원|PortOne/);
assert.match(age,/id="age-verify-btn"/);
for(const id of ['idv-start','idv-pending','idv-success','idv-fail','idv-cancel','idv-minor','idv-preview'])assert.match(age,new RegExp('id="'+id+'"'),'age.html '+id);
assert.match(age,/다날 휴대폰 본인인증 창\(PC 팝업 · 모바일 새 화면\)이 열립니다/);
assert(!/호출 예정/.test(age));
assert.match(age,/id="idv-preview"[^>]*hidden/,'preview banner hidden unless ?demo');
assert(!/<script(?![^>]*src="\/js\/age-page\.js")/.test(age),'age.html only loads age-page.js');
assert.match(age,/src="\/js\/age-page.js"/);
const ageJs=await read('js/age-page.js');
assert.match(ageJs,/age-verify-btn/);
assert(!/portone|PortOne|cdn\.portone|requestIdentityVerification|localStorage|sessionStorage|fetch\(|supabase|cookie/i.test(ageJs),'age page preview never calls SDK/server/storage');
const indexHtml=await read('index.html');
assert.match(indexHtml,/id="intro-foot"/);
for(const v of [COMPANY.name,COMPANY.ceo,COMPANY.brn,COMPANY.address,COMPANY.phone,COMPANY.mailOrderNo])assert(indexHtml.match(/<div id="intro-foot"[\s\S]*?<!-- company-info:end -->/)[0].includes(v),'index.html static business info '+v);
for(const a of Object.values(ADDRESSES))if(a!==COMPANY.address)assert(!indexHtml.includes(a)&&!footerJs.includes(a),'inactive address not shown');
assert(footerJs.includes("address: '"+COMPANY.address+"'"),'footer.js address from company_info');
assert(!/id="lobby-foot"/.test(indexHtml),'no lobby-foot on the game lobby');
assert(!footerJs.includes('lobby-foot'),'footer.js does not render a lobby footer');
assert(!footerJs.includes('gm-foot')&&!footerJs.includes('mbbs-footer'),'settings popup does not get the business footer');
assert.match(indexHtml,/id="settings-legal-links"/);


const shop=await read('shop-info.html');
assert(!shop.includes('<script'));
assert.match(shop,/부가세 포함/);
assert.match(shop,/우편함/);
assert.match(shop,/플러스 시즌패스/);
assert(!/스페셜 시즌패스/.test(shop),'season pass uses 플러스, not 스페셜');
assert.match(shop,/22,000원/);
assert.match(shop,/5,500원/);
assert.match(shop,/44,000원/);
assert.match(shop,/1,100원/);
assert.match(shop,/11,000원/);
assert.match(shop,/33,000원/);
assert.match(shop,/55,000원/);
assert.match(shop,/66,000원/);
assert.match(shop,/1,650원/);
assert.match(shop,/16,500원/);
assert.match(shop,/프리미엄 소환권 10/);
assert.match(shop,/스페셜 소환권 45/);
assert.match(shop,/레벨업 패키지/);
assert.match(shop,/첫 구매 혜택/);
assert.match(shop,/임유리/);
assert.match(shop,/계정당 1회/);
assert.match(shop,/월 3회/);
assert.match(shop,/첫 구매/);
assert.match(shop,/N 50%/);
assert.match(shop,/픽업 UR 1%/);
assert.match(shop,/하지혜/);
assert.match(shop,/제7조/);
assert.match(shop,/7일/);
assert.match(shop,/3영업일/);
assert.match(shop,/지급 즉시 무조건 환불 불가/);
assert.match(shop,/href="\/terms.html#t7"/);
const sitemap=await read('sitemap.xml');
assert.match(sitemap,/shop-info\.html/);

console.log('Legal pages: effective 2026-12-07, no draft wording, current data/analytics/share/retention, statutory refund/minors, accessible link-only UI, no trackers/forms, build allowlists/idempotent isolated overlay OK');

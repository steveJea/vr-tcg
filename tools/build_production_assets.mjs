import { buildMediaManifest } from './build_media_manifest.mjs';
import { buildAssetManifest } from './build_asset_manifest.mjs';
// Hosting-only build: copy the same web allowlist as staging, never SQL/tools/DB.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
await buildMediaManifest();
const out = path.join(root, '.production-dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// age-verify-return.html: 다날 본인인증 모바일 복귀 페이지(운영 ag 주소, js/age-verify-return.js 는 js 폴더째 복사됨)
// robots.txt·sitemap.xml·네이버 소유확인 파일: ag 운영 도메인 검색 등록용 (운영 robots는 Allow)
for (const name of ['index.html', 'admin.html', 'terms.html', 'privacy.html', 'about.html', 'age.html', 'shop-info.html', 'payment-return.html', 'age-verify-return.html', 'favicon.ico', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'naver34493a6b3ecfab810dabeb7bd30674d1.html', 'naver3f65526c87e433092cebf702df729832.html', 'js', 'css', 'data', 'img', 'audio', 'video']) {
  await cp(path.join(root, name), path.join(out, name), { recursive: true });
}
// 기기 캐시 (#593·#595~#597, 스테이징과 같은 규칙): 서비스 워커는 루트에서만 전체 범위 + 자산 목록(내용 해시)
await cp(path.join(root, 'sw.js'), path.join(out, 'sw.js'));
// 안드로이드 TWA 전체화면용 Digital Asset Links (구글 플레이 앱 서명·업로드 키 지문). 원본은 저장소 루트 .well-known/assetlinks.json
await mkdir(path.join(out, '.well-known'), { recursive: true });
await cp(path.join(root, '.well-known/assetlinks.json'), path.join(out, '.well-known/assetlinks.json'));
const assets = await buildAssetManifest(out);
console.log(`기기 캐시 목록: ${Object.keys(assets.files).length}개 · ${(assets.total / 1048576).toFixed(1)}MB · v${assets.v}`);
// 그림·보이스 (#582): 10분은 그대로 쓰고, 그 뒤 하루는 캐시 것을 바로 쓰며 뒤에서 새로 확인. sw.js·자산 목록은 매번 서버 확인.
const MEDIA_CACHE = 'public, max-age=600, stale-while-revalidate=86400';
const mediaRules = ['/data/fx/*', '/data/event/*', '/data/voice/*', '/img/*'].map(p => `${p}\n  Cache-Control: ${MEDIA_CACHE}\n`).join('');
// 보이스 한글 자막 파일은 매번 서버에 확인 (자막 수정이 바로 보이게)
const koSubRules = '/data/voice/ko*.json\n  Cache-Control: no-cache\n';
const swRules = ['/sw.js', '/asset-manifest.json'].map(p => `${p}\n  Cache-Control: no-cache\n`).join('');
const manifestRules = '/manifest.webmanifest\n  Content-Type: application/manifest+json\n  Cache-Control: no-cache\n';
// 구글 앱 링크 검사기가 JSON 을 바로 받아야 한다. 리다이렉트 없이, 캐시에 오래 남기지 않음.
const assetLinksRules = '/.well-known/assetlinks.json\n  Content-Type: application/json\n  Cache-Control: no-cache\n';
// Only the candidate workers.dev host is noindex. This is not a TEST badge,
// staging robots.txt, or a global production-domain search exclusion.
await writeFile(path.join(out, '_headers'), 'https://vr-tcg-prod.notcold.workers.dev/*\n  X-Robots-Tag: noindex, nofollow\n' + mediaRules + koSubRules + swRules + manifestRules + assetLinksRules);
console.log('운영 콘텐츠 후보 준비 완료 (.production-dist). DNS/Pages/DB 변경 없음.');

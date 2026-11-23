// tools/company_info.mjs 의 사업자 정보를 footer.js·공개 페이지·메인(index.html) 정적 푸터에 반영한다.
//   node tools/sync_company_info.mjs          → 파일 갱신
//   node tools/sync_company_info.mjs --check  → 어긋나면 실패 (test:legal 에서 실행)
import { readFile, writeFile } from 'node:fs/promises';
import { ADDRESSES, ACTIVE_ADDRESS, COMPANY } from './company_info.mjs';

const root = new URL('../', import.meta.url);
export const FILES = ['js/footer.js', 'index.html', 'age.html', 'about.html', 'shop-info.html', 'terms.html', 'privacy.html'];
const START = '<!-- company-info:start (tools/sync_company_info.mjs 가 생성. 직접 고치지 말 것) -->';
const END = '<!-- company-info:end -->';

if (!ADDRESSES[ACTIVE_ADDRESS]) throw Error('ACTIVE_ADDRESS must be one of ' + Object.keys(ADDRESSES).join(', '));

// 메인 시작 화면 #intro-foot 안의 정적 HTML. footer.js 의 bizHtml() 과 같은 구조.
export function introFootHtml(c = COMPANY, year = 2026) {
  return START +
    '<div class="mf-biz"><span>상호 ' + c.name + '</span><span>대표자 ' + c.ceo + '</span><span>사업자등록번호 ' + c.brn + '</span>' +
    '<span>주소 ' + c.address + '</span><span>전화 <a href="tel:' + c.phone + '">' + c.phone + '</a></span>' +
    '<span>통신판매업신고번호 ' + c.mailOrderNo + '</span></div>' +
    '<div class="mf-copy">Copyright © ' + year + ' <a href="https://www.entincode.co.kr" target="_blank" rel="noopener noreferrer">Ent.INCODE</a> All Rights Reserved.</div>' +
    END;
}

export function syncText(file, text) {
  let out = text;
  // 1) 비활성 주소 → 활성 주소 (긴 것부터 바꿔 부분 겹침 방지)
  const others = Object.values(ADDRESSES).filter(a => a !== COMPANY.address).sort((a, b) => b.length - a.length);
  for (const a of others) out = out.split(a).join(COMPANY.address);
  // 2) 메인 정적 푸터 블록
  if (file === 'index.html') {
    const re = /<div id="intro-foot" class="intro-foot"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/;
    const block = /<!-- company-info:start[\s\S]*?<!-- company-info:end -->/;
    if (block.test(out)) out = out.replace(block, introFootHtml());
    else if (/<div id="intro-foot" class="intro-foot"><\/div>/.test(out)) out = out.replace('<div id="intro-foot" class="intro-foot"></div>', '<div id="intro-foot" class="intro-foot" role="contentinfo" aria-label="사업자 정보" data-static="1">' + introFootHtml() + '</div>');
    else if (!re.test(out)) throw Error('index.html: #intro-foot not found');
  }
  return out;
}

if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  const check = process.argv.includes('--check');
  const bad = [];
  for (const f of FILES) {
    const url = new URL(f, root);
    const src = await readFile(url, 'utf8');
    const out = syncText(f, src);
    if (out !== src) { if (check) bad.push(f); else await writeFile(url, out); }
    if (!out.includes(COMPANY.address)) bad.push(f + ' (active address missing)');
  }
  if (bad.length) throw Error('company info drift: ' + bad.join(', ') + ' → node tools/sync_company_info.mjs');
  console.log('Company info ' + (check ? 'check' : 'sync') + ' OK (address: ' + ACTIVE_ADDRESS + ')');
}

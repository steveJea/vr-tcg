import { readFile, writeFile } from 'node:fs/promises';
const dir = new URL('../supabase/functions/onestore-billing-v1/', import.meta.url);
const out = '// Generated from handler.mjs; JWT 검증: OFF (verify_jwt = false)로 배포하세요.\n'
  + '// 네이티브 앱이 로그인 JWT 대신 32바이트 nonce + 원스토어 서버 검증(developerPayload === nonce)으로 주문을 매칭합니다.\n'
  + await readFile(new URL('handler.mjs', dir), 'utf8')
  + '\nDeno.serve(createHandler(Deno.env.toObject()));\n';
if (process.argv.includes('--check')) {
  if (out !== await readFile(new URL('dashboard_single_file.ts', dir), 'utf8')) {
    throw Error('onestore-billing dashboard drift');
  }
} else {
  await writeFile(new URL('dashboard_single_file.ts', dir), out);
}
console.log('OneStore billing dashboard single-file parity OK');

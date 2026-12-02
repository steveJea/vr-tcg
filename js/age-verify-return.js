// 모바일 복귀 페이지: 다날 창에서 돌아오면 서버(identity-verify complete)가 포트원에 직접 물어 확인한다.
import { config } from './config.js';
import { publicConfig } from './identity-config.js';
import { IDV_ENABLED, readReturn, completeIdentityVerification, idvError, idvMessage, idvDiagnostic } from './identity-verify.js';

const title = document.getElementById('age-title');
const msg = document.getElementById('age-msg');
const home = document.getElementById('age-home');
const raw = window.__VR_AGE_RETURN; delete window.__VR_AGE_RETURN;
function show(ok, text) {
  title.textContent = ok ? '본인인증 완료' : '본인인증 확인';
  msg.textContent = text;
  home.hidden = false;
}
const evidence = readReturn(raw || location.href);
if (!config.enabled || !publicConfig(config).ready) show(false, '이 주소에서는 본인인증을 확인할 수 없어요. https://ag.violenceroyale.com 에서 다시 시도해 주세요.');
else if (!IDV_ENABLED) show(false, idvError('not ready'));
else if (!evidence || evidence.failed) { show(false, idvError(evidence?.cancel ? 'USER_CANCEL' : 'verification not completed') + (evidence?.code ? ' (코드: sdk:' + evidence.code + ')' : '')); try { console.warn('[identity-verify]', 'return:' + (evidence?.code || 'no-id')); } catch {} }
else {
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    const sb = createClient(config.supabaseUrl, config.anonKey, { auth: { persistSession: true, detectSessionInUrl: false, flowType: 'pkce' } });
    await sb.auth.initialize();
    const { data, error } = await sb.auth.getUser();
    if (error || !data.user) throw Error('login required');
    await completeIdentityVerification({ sb, supabaseUrl: config.supabaseUrl, anonKey: config.anonKey, identityVerificationId: evidence.identityVerificationId });
    location.replace('/');
  } catch (e) {
    const diag = idvDiagnostic(e);
    show(false, idvMessage(e) + ' (코드: ' + diag + ')');
    try { console.warn('[identity-verify]', diag); } catch {}
  }
}

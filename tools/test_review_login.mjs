// 심의용 로그인: 주소에 ?review=1 이 있을 때만 뜨는 아이디·비밀번호 창. 가입 기능 없음, 기존 로그인 그대로.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
import { wantsReviewLogin, reviewEmail, reviewLoginMessage, mount } from '../js/review-login.js';

const root = new URL('../', import.meta.url);
const read = p => readFile(new URL(p, root), 'utf8');

assert.equal(wantsReviewLogin({ search: '?review=1' }), true);
assert.equal(wantsReviewLogin({ search: '?a=1&review=1' }), true);
assert.equal(wantsReviewLogin({ search: '' }), false);
assert.equal(wantsReviewLogin({ search: '?review=0' }), false);
assert.equal(wantsReviewLogin({ search: '?reviews=1' }), false);
assert.equal(reviewEmail(' Gcrb01 '), 'gcrb01@violenceroyale.com');
assert.equal(reviewEmail('a@b.co'), 'a@b.co');
assert.equal(reviewEmail('  '), '');
assert.equal(reviewEmail('a b'), '');
assert.match(reviewLoginMessage({ code: 'invalid_credentials' }), /맞지 않아요/);
assert.match(reviewLoginMessage({ message: 'Invalid login credentials' }), /맞지 않아요/);
assert.match(reviewLoginMessage({ code: 'email_not_confirmed' }), /사용할 수 없어요/);
assert.match(reviewLoginMessage(new Error('boom')), /로그인하지 못했어요/);

const src = await read('js/review-login.js');
assert.doesNotMatch(src, /signUp|signInWithOAuth|createClient|service_role|import\s/, '가입·외부 로그인·새 연결을 쓰지 않음');
const html = await read('index.html');
assert.ok(html.indexOf('js/cloud.js') < html.indexOf('js/review-login.js'), 'cloud.js 다음에 불러옴');
assert.equal(html.split('js/review-login.js').length - 1, 1);

function env({ ready = true, signIn }) {
  const { document } = parseHTML('<!doctype html><html><head></head><body></body></html>');
  const history = { calls: [], replaceState(...a) { this.calls.push(a); } };
  const win = { VRCloud: { ready, sb: ready ? { auth: { signInWithPassword: signIn } } : null }, setInterval, clearInterval, setTimeout, clearTimeout,
    location: { href: 'https://ag.example/?review=1&x=2', replaced: [], replace(u) { this.replaced.push(u); } }, history };
  return { document, win, history };
}
const submit = async (document, id, pw) => {
  const f = document.querySelector('#review-login-box');
  f.querySelector('[name=username]').value = id; f.querySelector('[name=password]').value = pw;
  f.dispatchEvent(new document.defaultView.Event('submit', { cancelable: true }));
  await new Promise(r => setTimeout(r, 30));
};
{ // 성공: 아이디만 적어도 주소가 붙고, 창은 닫히고, 주소의 review 는 지워진다
  const calls = [];
  const e = env({ signIn: async a => { calls.push(a); return { data: {}, error: null }; } });
  mount(e.win, e.document);
  mount(e.win, e.document);
  assert.equal(e.document.querySelectorAll('#review-login-ov').length, 1);
  await new Promise(r => setTimeout(r, 400));
  assert.equal(e.document.querySelector('.rl-go').disabled, false);
  await submit(e.document, 'Gcrb01', 'pw-test');
  assert.deepEqual(calls, [{ email: 'gcrb01@violenceroyale.com', password: 'pw-test' }]);
  assert.equal(e.document.querySelector('#review-login-ov'), null);
  assert.deepEqual(e.win.location.replaced, ['/?x=2'], '로그인 뒤 review 를 뺀 주소로 새로고침');
}
{ // 실패: 안내만 보이고 창은 남는다 (어떤 정보도 알려 주지 않음)
  const e = env({ signIn: async () => ({ data: null, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } }) });
  mount(e.win, e.document);
  await new Promise(r => setTimeout(r, 400));
  await submit(e.document, 'nobody', 'x');
  assert.match(e.document.querySelector('.rl-msg').textContent, /맞지 않아요/);
  assert.ok(e.document.querySelector('#review-login-ov'));
}
{ // 연결 전에는 누를 수 없음
  const e = env({ ready: false, signIn: async () => ({ error: null }) });
  mount(e.win, e.document);
  assert.equal(e.document.querySelector('.rl-go').disabled, true);
  e.document.querySelector('.rl-no').click();
  assert.equal(e.document.querySelector('#review-login-ov'), null);
}
console.log('review login ok');
process.exit(0);

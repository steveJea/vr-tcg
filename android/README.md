# VR: Abyss Gate — Android 테스트 셸 (TWA)

이 폴더는 웹 게임을 감싸는 안드로이드 앱입니다. 게임 규칙은 여기 없고, 크롬으로 사이트를 전체화면으로 엽니다. 웹 빌드(`npm run build:staging`, 운영 빌드)는 이 폴더의 앱 코드를 넣지 않습니다. 테섭 빌드가 가져가는 파일은 `assetlinks/staging.assetlinks.json` 하나뿐입니다.

설치할 파일은 `dist/VR-Abyss-Gate-play-staging-test.apk` 입니다.

- 패키지 이름: `kr.co.entincode.abyssgate` (`twa.properties` 한 곳)
- 앱 이름: VR: Abyss Gate
- 이 APK가 여는 주소: `https://vr-tcg-staging.notcold.workers.dev/`
- 운영 주소(`https://ag.violenceroyale.com`)는 이 APK에 들어 있지 않습니다
- 서명: 테스트 전용 키. 키스토어와 비밀번호는 저장소에 없습니다. Play 업로드 키가 아닙니다

화면 위 가운데 노란 **TEST** 가 보이면 테스트 서버가 맞습니다.

## 주소 · 스토어를 바꾸는 곳

`twa.properties` 가 패키지 이름, 앱 이름, 색(`#0b0b12`, 웹 매니페스트와 같음), 테섭/운영 호스트입니다.

빌드 이름은 `마켓` × `주소` 입니다.

| 명령 | 여는 주소 |
|---|---|
| `./gradlew :app:assemblePlayStagingRelease` | 테섭 (이번에 만든 APK) |
| `./gradlew :app:assembleOnestoreStagingRelease` | 테섭, 원스토어용 맛만 구분 |
| `./gradlew :app:assemblePlayProductionRelease` | **운영.** 이번 테스트에서는 설치하지 않습니다 |

원스토어를 플레이와 한 폰에 같이 두려면 `app/build.gradle.kts` 의 `onestore` 맛에 `applicationIdSuffix = ".onestore"` 를 켜면 됩니다. 지금은 패키지 이름이 같습니다. 서명이 다른 같은 패키지는 한 폰에 겹쳐 설치되지 않습니다.

릴리스 빌드는 `android/keystore.properties` 가 없으면 실패합니다. 예시:

```
storeFile=.secrets/abyssgate-test.keystore
storePassword=...
keyAlias=abyssgate-test
keyPassword=...
```

이 파일과 `.secrets/` 는 git 에 올리지 않습니다. 키를 새로 만들면 `assetlinks/staging.assetlinks.json` 의 SHA-256 도 그 키로 바꿔야 전체화면이 됩니다.

## 테섭에 올려야 하는 것 (전체화면)

전체화면(주소창 없음)은 테섭이 아래 주소를 **200, JSON, 리다이렉트 없이** 줄 때만 됩니다. 파일이 없으면 앱은 열리지만 주소창이 남습니다. 로그인 시험은 주소창이 있어도 됩니다.

```
https://vr-tcg-staging.notcold.workers.dev/.well-known/assetlinks.json
```

내용 원본: `android/assetlinks/staging.assetlinks.json`

`tools/build_staging.mjs` 가 테섭 빌드 결과에 이 파일을 복사하고 `Content-Type: application/json` 을 붙입니다. 운영 빌드(`tools/build_production_assets.mjs`)에는 넣지 않았습니다.

이 브랜치는 `main` 기준입니다. `origin/staging` 과 커밋이 갈라져 있으므로, **이 브랜치에서 `npm run deploy:staging` 을 실행하면 테섭 게임 내용이 main 쪽으로 바뀝니다.** 하지 마세요. 테섭에 올릴 때는 지금 테섭을 배포하는 브랜치에 아래 두 가지만 옮긴 뒤, 그 브랜치에서 배포합니다.

1. `android/assetlinks/staging.assetlinks.json`
2. `tools/build_staging.mjs` 의 assetlinks 복사와 `_headers` 줄 (`origin/staging` 의 그 파일과는 이 부분만 다릅니다)

배포 후 확인:

```
curl -sI https://vr-tcg-staging.notcold.workers.dev/.well-known/assetlinks.json
curl -s https://vr-tcg-staging.notcold.workers.dev/.well-known/assetlinks.json
```

`content-type` 에 `application/json` 이 있고, 본문이 위 파일이면 됩니다. 반영까지 몇 분 걸릴 수 있습니다. 그 뒤 앱을 지우고 다시 설치합니다.

## 로그인·본인인증이 앱으로 돌아오는지

게임 코드는 그대로입니다. 아래는 코드를 읽고 정리한 것입니다.

구글·카카오 로그인은 새 창이 아니라, 지금 화면이 그 사이트로 이동했다가 같은 테스트 주소로 돌아옵니다 (`js/cloud.js` 의 `signInWithOAuth`, PKCE). TWA 는 웹뷰가 아니라 크롬이라, 구글이 웹뷰 로그인을 막는 경우와는 다릅니다. 크롬이 없을 때의 예비 수단도 웹뷰가 아니라 크롬 맞춤 탭으로 해 두었습니다.

카카오톡 앱이나 통신사/PASS 앱으로 나갔다가 돌아올 때는, 그 앱이 여는 주소가 크롬 안의 이동이 아니라 안드로이드 링크입니다. 테섭 `assetlinks.json` 이 검증된 뒤에야 `https://vr-tcg-staging.notcold.workers.dev/...` 가 이 앱으로 열립니다. 카카오가 중간에 여는 주소는 수파베이스(`*.supabase.co`)라 이 앱이 가로챌 수 없습니다. 그래서 카카오톡으로 빠지면 끝난 화면이 크롬에 뜨고, 게임 앱은 그 자리에 남아 있을 수 있습니다. 로그인 자체는 크롬과 앱이 저장소를 같이 쓰므로, 앱으로 돌아와 새로고침하면 들어와 있는 경우가 많습니다. 기본 브라우저가 크롬이 아니면 세션이 끊겨 “로그인이 필요해요”가 날 수 있습니다.

본인인증은 휴대폰(안드로이드 크롬으로 보이는 환경)에서 다날 창으로 페이지가 이동하고, 끝나면 `https://vr-tcg-staging.notcold.workers.dev/age-verify-return.html` 로 돌아옵니다. 인증 번호는 주소에 실려 있고, 로그인 세션은 기기에 저장됩니다. 같은 크롬 안에서 이동하면 앱으로 돌아옵니다. PASS 같은 다른 앱으로 나갔다면 위 카카오톡과 같은 조건입니다. 성인인증 스위치가 꺼져 있으면 버튼 자체가 없습니다 (`age_verification_required`). 그건 이 앱과 무관합니다.

기기 캐시는 웹 PWA 와 같습니다. 서비스 워커는 js·css·그림·소리만 저장하고, HTML 페이지와 로그인 이동은 저장하지 않습니다. 그래서 비행기 모드에서 앱을 새로 열면 첫 화면이 없을 수 있습니다.

## 폰에서 확인할 일

1. 크롬이 설치돼 있고, 가능하면 기본 브라우저가 크롬인지 봅니다.
2. APK 를 설치합니다. “이 출처 허용”이 나오면 허용합니다.
3. 앱을 엽니다. 노란 TEST 가 있는 게임이어야 합니다. 주소창이 보이면 위 테섭 파일이 아직 안 올라간 것입니다. 안 보이면 전체화면이 된 것입니다.
4. 구글로 로그인합니다. 구글 화면에서는 주소창이 잠깐 보이는 것이 정상입니다. 게임으로 돌아오면 다시 사라져야 합니다.
5. 로그아웃한 뒤 카카오로 로그인합니다. 카카오톡 앱으로 나갔다가 게임 앱으로 돌아오는지 봅니다.
6. 로그인된 상태에서 본인인증 창이 뜨면 휴대폰 인증을 끝까지 하고, 끝난 뒤 게임 앱 안에 있는지 봅니다. 창이 안 뜨면 웹 브라우저로 같은 테스트 주소에 들어가 봅니다. 거기도 없으면 앱 문제가 아니라 테스트 서버에서 성인인증이 꺼져 있는 것입니다.
7. 한 번 게임을 연 뒤, 비행기 모드로 앱을 다시 엽니다. 첫 화면 자체가 안 뜨면, 웹과 같이 페이지는 저장하지 않는 동작입니다. 그림·소리는 이전에 받아 둔 것만 기기에 남습니다.

로그인·본인인증이 앱 안으로 돌아오는지에 대한 설명은 이 폴더를 만든 PR 본문에 있습니다. 게임 로직은 바꾸지 않았습니다.

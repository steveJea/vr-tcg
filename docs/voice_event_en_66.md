# 조우 이벤트 영어 음성 66명 (2026-12-03)

조우 이벤트(m0007–m0059) 대사 중 영어 음성이 비어 있던 **66명·141줄**을 채웠다. 일본어 음성은 이미 있었다. 파일은 `data/event/<이벤트id>_<줄번호>.mp3`, `data/events.json` 의 줄마다 `voice` 로 연결.

## 만든 방식
- 대사: `t90_encounter/voice/trans.py` 영어 번역(ElevenLabs 태그 포함)을 그대로 사용. 새로 지어낸 대사 없음.
- 생성: ElevenLabs `eleven_v4`, mp3_44100_128 → 앞뒤 무음 제거·−16 LUFS 정규화·피크 제한·0.5초 꼬리 → 모노 64kbps mp3 (기존 영어 음성과 같은 후처리).
- 목소리 고르기: 66명은 등장·스킬 영어 음성 파일은 있지만 어떤 ElevenLabs 목소리였는지 기록이 남아 있지 않았다(최초 제작 기록 폴더 소실, 직접 만든 목소리 상당수 계정에서 사라짐). 그래서 **캐릭터의 기존 영어 음성(등장·스킬·승패)과 음색 스펙트럼이 가장 가까운 목소리**를 성별 맞춰 고르고, 같은 이벤트 안에서 상대 목소리와 겹치지 않게, 한 목소리는 최대 4명까지만 쓰게 했다.
- 계정에 아직 남아 있는 캐릭터 전용 직접 제작 목소리(TCG_<id>_이름)가 기존 음성과 일치하면 그대로 사용(11명).
- 거리값(dist): 기존 음성과의 음색 거리. 약 0.9 이하면 거의 같은 목소리, 1.0 초과(★)는 근접한 목소리를 못 찾은 것이라 귀로 확인 필요.

| 카드 id | 이름 | 성별/나이 | 사용 목소리 | 계정 | dist | 줄 수 | 줄(키) |
|---|---|---|---|---|---|---|---|
| 10013 | 강준철 | M/18 | Adam - Dominant, Firm | k2 | 0.72 | 2 | m0008_0 m0008_2 |
| 10024 | 고세린 | F/18 | Cherry Twinkle - Bubbly and Sweet | k1 | 1.94★ | 6 | m0022_1 m0022_3 m0036_0 m0036_2 m0056_0 m0056_2 |
| 10045 | 금어진 | M/23 | Liam - Energetic, Social Media Creator | k2 | 1.91★ | 1 | m0023_1 |
| 10053 | 김대욱 | M/20 | Daniel - Steady Broadcaster | k2 | 0.93 | 1 | m0045_1 |
| 10054 | 김동욱 | M/18 | Daniel - Steady Broadcaster | k2 | 0.62 | 2 | m0044_1 m0044_3 |
| 10058 | 김백중 | F/19 | Anika - Expressive & Punchy Ads  | k1 | 0.66 | 2 | m0042_1 m0042_3 |
| 10060 | 김성진 | M/23 | Brian - Deep, Resonant and Comforting | k2 | 1.26★ | 2 | m0043_1 m0043_3 |
| 10062 | 김신현 | F/21 | TCG_10062_김신현_v2ref | k1 | 0.68 | 2 | m0049_1 m0049_3 |
| 10068 | 김재신 | F/18 | Ayla - Bubbly, Cute & Expressive | k1 | 1.17★ | 2 | m0035_0 m0035_2 |
| 10070 | 김준기 | M/18 | Will - Relaxed Optimist | k2 | 0.73 | 2 | m0030_1 m0030_3 |
| 10072 | 김지수 | F/18 | Ayla - Bubbly, Cute & Expressive | k1 | 1.25★ | 2 | m0021_0 m0021_2 |
| 10097 | 동지선 | F/18 | Lily - Velvety Actress | k2 | 0.89 | 5 | m0011_0 m0011_2 m0022_0 m0022_2 m0022_4 |
| 10108 | 문유선 | F/18 | Cherry Twinkle - Bubbly and Sweet | k1 | 1.31★ | 1 | m0037_3 |
| 10109 | 문재 | M/20 | Will - Relaxed Optimist | k2 | 0.87 | 1 | m0027_1 |
| 10110 | 문지아 | F/19 | Honoka - Clear & Composed | k1 | 0.70 | 2 | m0024_0 m0024_2 |
| 10111 | 문지예 | F/20 | Mitsuki - Youthful and Clear Female | k1 | 0.78 | 1 | m0024_1 |
| 10126 | 박인아 | F/18 | Tara - Sharp, Clear Banking Support | k1 | 0.86 | 3 | m0010_1 m0011_1 m0011_3 |
| 10127 | 박인영 | F/18 | TCG_10127_박인영 | k2 | 0.74 | 2 | m0057_0 m0057_2 |
| 10176 | 서성민 | M/9 | Liam - Energetic, Social Media Creator | k2 | 1.01★ | 2 | m0047_0 m0047_2 |
| 10181 | 서오성 | M/22 | TCG_10181_서오성 | k2 | 0.49 | 2 | m0032_0 m0032_2 |
| 10182 | 서진성 | M/21 | TCG_10182_서진성 | k2 | 0.47 | 2 | m0032_1 m0032_3 |
| 10185 | 선나영 | F/18 | Kat - Sharp and Smart Educator | k1 | 0.67 | 2 | m0012_0 m0012_2 |
| 10186 | 선미영 | F/22 | TCG_10186_선미영 | k2 | 0.63 | 1 | m0012_1 |
| 10189 | 선우민철 | M/18 | Bill - Wise, Mature, Balanced | k2 | 0.90 | 2 | m0058_0 m0058_2 |
| 10200 | 소민섭 | M/22 | Charlie - Deep, Confident, Energetic | k2 | 0.61 | 4 | m0041_1 m0041_3 m0053_1 m0053_3 |
| 10207 | 송지아 | F/18 | Tara - Sharp, Clear Banking Support | k1 | 0.96 | 1 | m0029_0 |
| 10208 | 송지은 | F/18 | Anika - Expressive & Punchy Ads  | k1 | 0.83 | 1 | m0028_0 |
| 10213 | 신시은 | F/18 | TCG_10213_신시은 | k2 | 0.85 | 4 | m0040_1 m0040_3 m0042_0 m0042_2 |
| 10216 | 신아은 | F/18 | Tara - Sharp, Clear Banking Support | k1 | 0.75 | 1 | m0033_0 |
| 10217 | 신예은 | F/18 | Ayla - Bubbly, Cute & Expressive | k1 | 1.17★ | 1 | m0034_0 |
| 10257 | 오채원 | F/18 | Ayla - Bubbly, Cute & Expressive | k1 | 0.87 | 2 | m0040_0 m0040_2 |
| 10264 | 왕유영 | F/18 | Boo - Warm & Expressive | k1 | 0.84 | 2 | m0016_1 m0016_3 |
| 10265 | 용지혜 | F/18 | Cherry Twinkle - Bubbly and Sweet | k1 | 1.44★ | 2 | m0025_0 m0025_2 |
| 10290 | 윤진아 | F/18 | Mitsuki - Youthful and Clear Female | k1 | 0.95 | 8 | m0053_0 m0053_2 m0054_1 m0054_3 m0055_1 m0055_3 m0056_1 m0056_3 |
| 10300 | 이민채 | F/18 | TCG_10300_이민채 | k2 | 0.49 | 2 | m0021_1 m0021_3 |
| 10304 | 이성호 | M/18 | Harry - Fierce Warrior | k2 | 2.06★ | 1 | m0047_1 |
| 10307 | 이영하 | M/18 | Brian Nguyen - Balanced, Wise and Calm | k1 | 0.79 | 2 | m0055_0 m0055_2 |
| 10311 | 이지영 | F/18 | Itsuki - Anime energetic voice | k1 | 0.85 | 1 | m0039_3 |
| 10312 | 이진경 | F/12 | Tara - Sharp, Clear Banking Support | k1 | 1.17★ | 2 | m0038_1 m0038_3 |
| 10317 | 이혜경 | F/18 | Anika - Expressive & Punchy Ads  | k1 | 0.62 | 6 | m0037_0 m0037_2 m0038_0 m0038_2 m0039_0 m0039_2 |
| 10321 | 인창수 | M/19 | TCG_10321_인창수 | k2 | 0.85 | 1 | m0051_1 |
| 10324 | 임예리 | F/18 | Mitsuki - Youthful and Clear Female | k1 | 0.76 | 2 | m0033_1 m0034_1 |
| 10367 | 정지선 | F/20 | TCG_10367_정지선 | k2 | 0.61 | 1 | m0017_1 |
| 10369 | 정치욱 | M/19 | TCG_10369_정치욱 | k2 | 0.39 | 2 | m0045_0 m0045_2 |
| 10383 | 조윤이 | F/18 | Honoka - Clear & Composed | k1 | 1.07★ | 2 | m0009_0 m0009_2 |
| 10384 | 조윤하 | F/18 | TCG_10384_조윤하 | k2 | 0.62 | 2 | m0009_1 m0009_3 |
| 10393 | 주예서 | F/18 | Anika - Expressive & Punchy Ads  | k1 | 0.75 | 2 | m0020_0 m0020_2 |
| 10405 | 최겨울 | F/18 | Lily - Velvety Actress | k2 | 0.80 | 2 | m0031_1 m0031_3 |
| 10406 | 최국선 | M/18 | Daniel - Steady Broadcaster | k2 | 0.78 | 4 | m0052_1 m0052_3 m0054_0 m0054_2 |
| 10418 | 최지연 | F/18 | Cherry Twinkle - Bubbly and Sweet | k1 | 1.18★ | 2 | m0050_0 m0050_2 |
| 10435 | 하승진 | M/22 | Charlie - Deep, Confident, Energetic | k2 | 0.56 | 2 | m0044_0 m0044_2 |
| 10438 | 하지연 | F/18 | Tara - Expressive Devotional Storyteller | k1 | 0.99 | 2 | m0016_0 m0016_2 |
| 10439 | 하지은 | F/18 | Alice - Clear, Engaging Educator | k2 | 0.77 | 2 | m0018_0 m0018_2 |
| 10440 | 하지혜 | F/18 | Matilda - Knowledgable, Professional | k2 | 0.96 | 3 | m0018_1 m0018_3 m0057_1 |
| 10442 | 한겨울 | F/18 | Mitsuki - Youthful and Clear Female | k1 | 0.77 | 1 | m0007_1 |
| 10452 | 허유희 | F/18 | Jessica - Playful, Bright, Warm | k2 | 0.67 | 2 | m0031_0 m0031_2 |
| 10511 | 최수아 | F/19 | Matilda - Knowledgable, Professional | k2 | 0.88 | 2 | m0052_0 m0052_2 |
| 10512 | 고세연 | F/22 | Jessica - Playful, Bright, Warm | k2 | 0.72 | 2 | m0036_1 m0036_3 |
| 10521 | 이혜림 | F/18 | Kat - Sharp and Smart Educator | k1 | 0.81 | 2 | m0050_1 m0050_3 |
| 10522 | 이수영 | F/18 | Jessica - Playful, Bright, Warm | k2 | 0.67 | 2 | m0048_0 m0048_2 |
| 10523 | 천혜영 | F/18 | Kat - Sharp and Smart Educator | k1 | 0.75 | 1 | m0048_1 |
| 10524 | 이동주 | M/18 | Will - Relaxed Optimist | k2 | 0.81 | 2 | m0041_0 m0041_2 |
| 10525 | 김수진 | F/18 | Jessica - Playful, Bright, Warm | k2 | 0.56 | 2 | m0043_0 m0043_2 |
| 10527 | 김한철 | M/18 | Will - Relaxed Optimist | k2 | 0.83 | 2 | m0046_0 m0046_2 |
| 10528 | 김진호 | M/18 | Charlie - Deep, Confident, Energetic | k2 | 0.75 | 2 | m0046_1 m0046_3 |
| 10529 | 김태희 | F/18 | Alice - Clear, Engaging Educator | k2 | 0.72 | 2 | m0049_0 m0049_2 |

## 대사 (영어 원문, 태그 포함)

| 키 | 이름 | 한국어 | 영어 |
|---|---|---|---|
| m0007_1 | 한겨울 | 나...나는...네가..무섭지...않아! | [nervous] I-I'm... not... scared of you! |
| m0008_0 | 강준철 | 너...집에 있으라고 했지? | You... I told you to stay home, didn't I? |
| m0008_2 | 강준철 | 이따 정말로 혼날줄 알아. | You're seriously gonna get it later. |
| m0009_0 | 조윤이 | 윤하야...왜 여기에 있어? | Yunha... why are you here? |
| m0009_1 | 조윤하 | 하아....언니... | [sighs] Sis... |
| m0009_2 | 조윤이 | 응? | Hm? |
| m0009_3 | 조윤하 | 꺼져. | [coldly] Get lost. |
| m0010_1 | 박인아 | 응? 우리 예쁜 나빛이 거기서 뭐해? | Hm? My pretty Nabit, what are you doing there? |
| m0011_0 | 동지선 | 인아언니! | Sis Ina! |
| m0011_1 | 박인아 | 우리 지선이 오랜만~ | My Jisun, it's been a while~ |
| m0011_2 | 동지선 | 요즘에 왜 집에 안 들어와? | Why haven't you been coming home lately? |
| m0011_3 | 박인아 | 언니가 요즘 많이 바빠~ | Sis has just been super busy lately~ |
| m0012_0 | 선나영 | 언니! | Sis! |
| m0012_1 | 선미영 | 우리 예쁜이 오늘 저녁에 뭐 먹고싶어? | My sweetie, what do you want for dinner tonight? |
| m0012_2 | 선나영 | 햄버거! | [excited] Hamburgers! |
| m0016_0 | 하지연 | 이제는 너랑 나쁜짓 하기 싫어. | I don't want to do bad stuff with you anymore. |
| m0016_1 | 왕유영 | 응? 나랑 절교 하겠다는 거야? | Huh? Are you saying you're breaking up with me? |
| m0016_2 | 하지연 | 아니. 우리 이제는 함께 나쁜짓 하지 말자. | No. I mean let's stop doing bad things together. |
| m0016_3 | 왕유영 | 그래~ | Okay~ |
| m0017_1 | 정지선 | 응? 우리 귀요미가 왜 피곤할까? | Hm? Why would my cutie be tired? |
| m0018_0 | 하지은 | 하아...너...진짜 왜 이러는 거야? | [sighs] You... why are you being like this, really? |
| m0018_1 | 하지혜 | ...많이 컸에 우리 지은이. | ...You've grown up so much, Jieun. |
| m0018_2 | 하지은 | 하아...진짜 용서 못해! | [angry] Ugh... I really can't forgive you! |
| m0018_3 | 하지혜 | ...기대할게. | ...I'll be looking forward to it. |
| m0020_0 | 주예서 | 예나야...오늘은 집에 들어올거지? | Yena... you'll come home today, right? |
| m0020_2 | 주예서 | 왜 이렇게 삐뚤어진거야... | [sadly] Why did you turn out so twisted... |
| m0021_0 | 김지수 | ...왜? 할 말 있어? | ...What? Got something to say? |
| m0021_1 | 이민채 | 어차피... | After all... |
| m0021_2 | 김지수 | 어치피 뭐? | After all, what? |
| m0021_3 | 이민채 | 너나, 나나...똑같아! | [intense] You and me... we're the same! |
| m0022_0 | 동지선 | 세린아. 어디 다친데 없어? | Serin. Are you hurt anywhere? |
| m0022_1 | 고세린 | 난 강철이라고! | [proudly] I'm made of steel! |
| m0022_2 | 동지선 | 세린아. 넌 강철이 아니고... | Serin. You're not made of steel... |
| m0022_3 | 고세린 | 응? | Huh? |
| m0022_4 | 동지선 | 그냥 개그캐야. | You're just the comic relief. |
| m0023_1 | 금어진 | 우리 로하...살아 있었구나! | My Roha... you're alive! |
| m0024_0 | 문지아 | 지예야! | Jiye! |
| m0024_1 | 문지예 | 네넵! 언니! | [cheerfully] Yes! Sis! |
| m0024_2 | 문지아 | 맛있는 거 먹으러 가자~ | Let's go get something yummy~ |
| m0025_0 | 용지혜 | 지효야... | Jihyo... |
| m0025_2 | 용지혜 | 도박 같은 거 하고 다지는 건 아니지? | You're not out there gambling or anything, are you? |
| m0027_1 | 문재 | 어엇! 나도!!! | Whoa! Me too!!! |
| m0028_0 | 송지은 | 오...연아씨! 살아있었네? | Oh... Yeona! You're alive? |
| m0029_0 | 송지아 | 흥...끈질기네? | Hmph... you're persistent, huh? |
| m0030_1 | 김준기 | 호...혹시 날 알아? | [nervous] D-do you know me, by any chance? |
| m0030_3 | 김준기 | ...아...아니야. 연아야. 나 준기야. 너랑 유치원 동창. | ...N-no. Yeona. It's me, Jungi. We were in kindergarten together. |
| m0031_0 | 허유희 | 겨울아. 조금만 참자. | Gyeoul. Let's hold out just a little longer. |
| m0031_1 | 최겨울 | ...나 이런 거 너무 힘들어. | ...I find this so hard. |
| m0031_2 | 허유희 | 금방 끝날거야. 이따 핫초코 마시자. | It'll be over soon. Let's have hot chocolate after. |
| m0031_3 | 최겨울 | 그래! | Okay! |
| m0032_0 | 서오성 | 진성아. | Jinseong. |
| m0032_1 | 서진성 | 예 형님. | Yes, boss. |
| m0032_2 | 서오성 | 우리 진성이는 약하니까...이런데 오면 안 된다. | My Jinseong is weak... so you shouldn't come to places like this. |
| m0032_3 | 서진성 | ...형님! 저 약하지 않습니다! 헤헤 | ...Boss! I'm not weak! Heh. |
| m0033_0 | 신아은 | 너...이번엔 기필코 찢어버릴 거야! | [angry] You... this time I'm definitely tearing you apart! |
| m0033_1 | 임예리 | 흥...한 번 노력해봐. | Hmph... go ahead and try. |
| m0034_0 | 신예은 | 너...이번엔 기필코 박살 낼 거야! | [angry] You... this time I'm definitely smashing you! |
| m0034_1 | 임예리 | 흥...한 번 노력해봐. | Hmph... go ahead and try. |
| m0035_0 | 김재신 | 바보오빠 오늘은 잘 지냈어? | Silly bro, did you have a good day today? |
| m0035_2 | 김재신 | 바보오빠. 빨리 집에 가자. 나 피곤해. | Silly bro. Let's go home already. I'm tired. |
| m0036_0 | 고세린 | 언니! | Sis! |
| m0036_1 | 고세연 | 우리 세린이, 왜? | My Serin, what is it? |
| m0036_2 | 고세린 | 나 앞머리가 너무 길어서 눈을 찔러! | My bangs are so long they're poking my eyes! |
| m0036_3 | 고세연 | 오늘 예쁘게 다듬을까? | Shall I trim them nicely today? |
| m0037_0 | 이혜경 | 유선아! | Yuseon! |
| m0037_2 | 이혜경 | 유선아 대답해! | Yuseon, answer me! |
| m0037_3 | 문유선 | ...(혜경아 도서관에서는 조용히!) | [whispers] ...(Hyegyeong, be quiet in the library!) |
| m0038_0 | 이혜경 | 우리 애기... | My baby... |
| m0038_1 | 이진경 | ...언니? | ...Sis? |
| m0038_2 | 이혜경 | 너무너무 사랑해 내 동생... | I love you so, so much, my little sister... |
| m0038_3 | 이진경 | ...우리 언니 죽었는데? | ...But my sister is dead? |
| m0039_0 | 이혜경 | 저기...신님! | Excuse me... Lord! |
| m0039_2 | 이혜경 | 제 동생...구원해 주셨나요? | Did you save my little sister? |
| m0039_3 | 이지영 | ....미안! | ...Sorry! |
| m0040_0 | 오채원 | 중대장님! | Company Commander! |
| m0040_1 | 신시은 | 응 우리 예쁜이...왜? | Yeah, my cutie... what is it? |
| m0040_2 | 오채원 | 오늘 연대장님 오신다고 들었습니다! | I heard the Regiment Commander is coming today! |
| m0040_3 | 신시은 | 응...백중언니랑 커피나 같이 마시자. | Yeah... let's have coffee with Sis Baekjung. |
| m0041_0 | 이동주 | 당신...정말 험하게 생겼군요. | You... have a really rough look about you. |
| m0041_1 | 소민섭 | 당신...뭐야? | You... who the hell are you? |
| m0041_2 | 이동주 | 후후후...저는 친절하고 멋진 남자입니다. | Heh heh heh... I'm a kind and wonderful man. |
| m0041_3 | 소민섭 | 미...친.... | [disgusted] Cra... zy... |
| m0042_0 | 신시은 | 연대장님? | Regiment Commander? |
| m0042_1 | 김백중 | 시은아 어서와. 여기 앉아. | Sieun, welcome. Sit here. |
| m0042_2 | 신시은 | 언니. 우리 예쁘니 채원이 소개해드릴게여. | Sis. Let me introduce you to my cutie, Chaewon. |
| m0042_3 | 김백중 | 어? 어! 좋아! | Huh? Oh! Sure! |
| m0043_0 | 김수진 | 오빠...오빠는 정말 나쁜 사람인 거 같아. | Bro... I think you're really a bad person. |
| m0043_1 | 김성진 | ...너의 그릇은 오염됐다. | ...Your vessel is tainted. |
| m0043_2 | 김수진 | 시끄러. 너는 영혼이 오염됐어. | [coldly] Shut up. Your soul is tainted. |
| m0043_3 | 김성진 | ...덤벼라. | ...Come at me. |
| m0044_0 | 하승진 | 히히히히 당신은 예술을 아는가? | [laughing] Hee hee hee... do you know art? |
| m0044_1 | 김동욱 | ...돈이 예술이다. | ...Money is art. |
| m0044_2 | 하승진 | 정말 정말 정말 실망스럽고 저렴한 발언이구나! | What a truly, truly, truly disappointing and cheap thing to say! |
| m0044_3 | 김동욱 | 하아...시끄럽다. | [sighs] ...You're noisy. |
| m0045_0 | 정치욱 | 회장님....제발 자비를... | [pleading] Chairman... please, have mercy... |
| m0045_1 | 김대욱 | 나를 대적하는 자에게는...죽음 뿐. | [coldly] For those who oppose me... only death. |
| m0045_2 | 정치욱 | 아...제발.... | [pleading] Ah... please... |
| m0046_0 | 김한철 | 네가 불꽃을 잘 다루는가? | Are you good with flames? |
| m0046_1 | 김진호 | 그러는 넌...얼음이냐? | And you... are you ice? |
| m0046_2 | 김한철 | 그럼, 자웅을 겨뤄보겠는가? | Then shall we settle this? |
| m0046_3 | 김진호 | ..마다 할 이유가 없지... | ...I have no reason to refuse. |
| m0047_0 | 서성민 | 거기 보살님. 살생을 멈추세요. | Bodhisattva over there. Please stop the killing. |
| m0047_1 | 이성호 | 꼬마야. 집에 가. 여긴 네가 있을 곳이 아니야. | Kid. Go home. This is no place for you. |
| m0047_2 | 서성민 | 보살님! 저는 꼬마가 아닙니다!! | [upset] Bodhisattva! I'm not a kid!! |
| m0048_0 | 이수영 | 하아...여기서 또 만나네. | [sighs] ...Meeting here again. |
| m0048_1 | 천혜영 | 반가워~ 언니한테 배운 거 잘 써먹고 있니? | Good to see you~ Are you putting what you learned from me to good use? |
| m0048_2 | 이수영 | 응...너무 잘 써먹고 있어서 오늘 언니를 끝내버리려고. | Yes... so well that today I'm going to finish you off, sis. |
| m0049_0 | 김태희 | 스승님. 제 솜씨를 한 번 봐주시겠습니까? | Master. Would you take a look at my skills? |
| m0049_1 | 김신현 | 그대는 아직 갈 길이 남았습니다. | You still have a long road ahead. |
| m0049_2 | 김태희 | 그럼, 제가 스승님을 베어보겠습니다. | Then I'll try to cut you down, Master. |
| m0049_3 | 김신현 | 기꺼이 받겠습니다. 잘 부탁드리겠습니다. | I'll gladly accept. I look forward to it. |
| m0050_0 | 최지연 | 우와! 우리 얼마만이야? | [excited] Wow! How long has it been? |
| m0050_1 | 이혜림 | 진짜 오랜만이다. 잘 지냈어? | It's really been a long time. Have you been well? |
| m0050_2 | 최지연 | 그럼! 그러지 말고 어디 가서 커피나 한 잔 하자! | Of course! Come on, let's go get some coffee! |
| m0050_3 | 이혜림 | 그래! | Sure! |
| m0051_1 | 인창수 | 그래. 오늘도 크게 한 판 해보자! | Alright. Let's go big again today! |
| m0052_0 | 최수아 | 국선아! | Guksun! |
| m0052_1 | 최국선 | ...어? 누나? | ...Huh? Sis? |
| m0052_2 | 최수아 | 어디 갔었어? 한참 찾았잖아! | Where did you go? I've been looking for you forever! |
| m0052_3 | 최국선 | 하하하...잠깐 일이 있었어. 미안. | Hahaha... I had something to take care of. Sorry. |
| m0053_0 | 윤진아 | 당신...진심으로 증오합니다. | I... truly hate you. |
| m0053_1 | 소민섭 | 응? 넌 누구지? | Huh? Who are you? |
| m0053_2 | 윤진아 | 흥...상관 없습니다. | Hmph... it doesn't matter. |
| m0053_3 | 소민섭 | 아아!! 그 배척지 노란띠?! | Ahh!! That yellow belt from Baechukji?! |
| m0054_0 | 최국선 | 누나! | Sis! |
| m0054_1 | 윤진아 | 국선이 안녕? | Guksun, hi there! |
| m0054_2 | 최국선 | 이따가 윤이누나랑 편의점 갈게요! | I'm going to the convenience store with Sis Yuni later! |
| m0054_3 | 윤진아 | 이따봐~ | See you later~ |
| m0055_0 | 이영하 | 진아누나. 오늘은 안 아파요? | Sis Jina. Does it not hurt today? |
| m0055_1 | 윤진아 | 응. 신경 써줘서 고마워. | Yeah. Thanks for caring. |
| m0055_2 | 이영하 | 이런데 있지 말고 빨리 집에 갔음 좋겠어요. | I wish you'd get home soon instead of staying in a place like this. |
| m0055_3 | 윤진아 | 그래...나도 노력할게! 고마워! | Yeah... I'll try too! Thank you! |
| m0056_0 | 고세린 | 진아쨩!!! | [excited] Jina-chan!!! |
| m0056_1 | 윤진아 | 세린쨩!!! | [excited] Serin-chan!!! |
| m0056_2 | 고세린 | 알라뷰!!!! | [excited] I love youuu!!!! |
| m0056_3 | 윤진아 | 미투!!!! | [excited] Me too!!!! |
| m0057_0 | 박인영 | 너...진짜 왜 이렇게 미쳐버린 거야? | [angry] You... why on earth did you go this insane? |
| m0057_1 | 하지혜 | ...넌...누구지? | ...You... who are you? |
| m0057_2 | 박인영 | 그래, 날 몰라도 상관 없어. 하지만 이 악마...오늘 끝낸다! | [angry] Fine, you don't have to know me. But you, devil... it ends today! |
| m0058_0 | 선우민철 | 민아야. | Mina. |
| m0058_2 | 선우민철 | 우리 나빛여신님 못 봤냐? | Have you seen our Goddess Nabit? |

## 가정·주의
- 위 목소리는 '기존 목소리와 가장 비슷한 후보'이지 원래 목소리가 아니다. 특히 ★ 표시 인원과 하지은·하지혜·강준철·김준기·김대욱·소민섭(재녹음으로 원본 목소리가 계정에서 사라진 인원)은 등장·스킬 음성과 미세하게 다르게 들릴 수 있다.
- 이름만 말하는 한 단어 대사(예: 지혜, 진성, 국선)는 발음이 어색할 수 있다.
- 한 번 더 뽑은 줄(retake): m0031_2, m0009_2, m0021_2, m0024_0.

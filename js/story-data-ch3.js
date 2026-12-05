// ===== 스토리 챕터 3 「Just For YOU」 (대본: vroyale/story/ch3_yunha.md → python3 tools/ch3_import.py <파일> 로 생성. 직접 고쳐도 됨) =====
// 단일 루트(single): 주인공 조윤하. 시작 스토리는 챕터 3 처음 들어갈 때 1번. 페이즈 party: forced(필수) · exclude · noMale · maxMor · maxGrade, enemyFirst = 적 선공
window.STORY_DATA.chapters.push({
 "id": 3,
 "title": "CHAPTER 3",
 "subtitle": "Just For YOU",
 "rewardCards": {
  "10": "10100"
 },
 "rewardCard": null,
 "hero": "10384",
 "loan": ["10384", "10383"],
 "single": true,
 "phases": [
  {
   "no": 1,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-O",
   "title": "괴롭다",
   "enemies": {
    "ids": [
     "10157",
     "10156",
     "10155",
     "10154",
     "10153"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "학교 앞 골목길. 윤하는 무심코 골목을 쳐다봤다."
     },
     {
      "speaker": "내레이션",
      "text": "불량하기로 소문난 5인조가 담배를 피우고 있었다."
     },
     {
      "speaker": "불량배-K",
      "text": "야! 벙어리! 뭘 봐?"
     },
     {
      "speaker": "조윤하",
      "text": "…",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "윤하의 어깨가 잘게 떨렸다."
     },
     {
      "speaker": "불량배-L",
      "text": "말을 해! 말을!!"
     },
     {
      "speaker": "불량배-M",
      "text": "저거, 저거… 멀쩡하게 생겨서 말을 못 해…"
     },
     {
      "speaker": "불량배-N",
      "text": "벙어리 놀리는 맛이 쏠쏠하네. ㅋㅋ"
     },
     {
      "speaker": "불량배-L",
      "text": "야 벙어리. 이리 와 봐!"
     },
     {
      "speaker": "내레이션",
      "text": "윤하는 겁먹은 듯 도망치기 시작했다."
     },
     {
      "speaker": "불량배-O",
      "text": "야… 저거 잡아 와."
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "noMale": true,
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10157"
  },
  {
   "no": 2,
   "mana": 120,
   "type": "normal",
   "enemyName": "동지선",
   "title": "너희가 뭘 알아?",
   "enemies": {
    "ids": [
     "10097",
     "10297",
     "10290",
     "10103",
     "10432"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "동지선",
      "expr": "분노",
      "text": "야, 거기 깡패들! 뭐 하는 거야?"
     },
     {
      "speaker": "불량배-O",
      "text": "야, 하늘머리. 깝치면 뒤진다."
     },
     {
      "speaker": "이로하",
      "text": "저기… 그만하세요.",
      "expr": "보통"
     },
     {
      "speaker": "이로하",
      "text": "자꾸 여학생 괴롭히면 신부님 모시고 올 거예요.",
      "expr": "보통"
     },
     {
      "speaker": "불량배-O",
      "text": "아오, 깡패 신부… 쳇. 가자."
     },
     {
      "speaker": "윤진아",
      "text": "윤하… 괜찮아?",
      "expr": "보통"
     },
     {
      "speaker": "표지아",
      "expr": "기쁨",
      "text": "아, 얘가 윤이 동생이구나!"
     },
     {
      "speaker": "내레이션",
      "text": "언니 이름이 나오자 윤하의 얼굴이 굳었다."
     },
     {
      "speaker": "윤진아",
      "text": "윤하야, 많이 다쳤어? 언니가 부축해 줄까?",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "윤하는 진아를 밀쳐 버리고 씩씩거렸다."
     },
     {
      "speaker": "류하예",
      "text": "뭐야, 얘? 구해 줬더니?",
      "expr": "놀람"
     },
     {
      "speaker": "동지선",
      "text": "어라, 윤하야 왜 그래?",
      "expr": "놀람"
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10097"
  },
  {
   "no": 3,
   "mana": 120,
   "type": "normal",
   "enemyName": "윤미리내",
   "title": "내 동생 건드리지 마!",
   "enemies": {
    "ids": [
     "10280",
     "10160",
     "10159",
     "10158",
     "10157"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "윤진아",
      "text": "…아침에 그랬어, 윤이야.",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "이야기를 들은 윤이는 벌떡 일어나 어딘가로 달려갔다."
     },
     {
      "speaker": "내레이션",
      "text": "학교 앞 공터. 불량배들의 시선이 윤이에게 쏠렸다."
     },
     {
      "speaker": "조윤이",
      "text": "윤미리내!! 너 내 동생 건드렸어?",
      "expr": "분노"
     },
     {
      "speaker": "윤미리내",
      "expr": "분노",
      "text": "저… 저X이 미쳤나?"
     },
     {
      "speaker": "불량배-O",
      "text": "와, 쟤 누구냐? 겁대가리 상실했네!!",
      "expr": "놀람"
     },
     {
      "speaker": "불량배-P",
      "text": "오..쟤 알바 5개 하는 독한 애잖아. 돈 꽤 모았다더라. ㅋㅋㅋ",
      "expr": "기쁨"
     },
     {
      "speaker": "불량배-Q",
      "text": "오...그럼 저거 털면 돈 좀 되겠는데? 언니~ 우리한테 매달 상납 좀 할래?",
      "expr": "기쁨"
     },
     {
      "speaker": "조윤이",
      "text": "이 양아치들… 다 가만 안 둬!",
      "expr": "분노"
     },
     {
      "speaker": "불량배-R",
      "text": "으흐흐흐. 기대할게, 언니야.",
      "expr": "기쁨"
     }
    ]
   },
   "party": {
    "forced": [
     "10383"
    ],
    "solo": true
   },
   "hero": [
    "10383"
   ],
   "bossId": "10280"
  },
  {
   "no": 4,
   "mana": 120,
   "type": "normal",
   "enemyName": "주예서",
   "title": "나 좀 그만 괴롭힐래?",
   "enemies": {
    "ids": [
     "10393",
     "10290",
     "10097",
     "10306",
     "10041"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "같은 시각, 학교 매점."
     },
     {
      "speaker": "내레이션",
      "text": "전교 부회장 진아를 밀친 1학년 꼬맹이는 주눅 들어 있다."
     },
     {
      "speaker": "윤진아",
      "expr": "기쁨",
      "text": "하하하, 괜찮아 윤하야. 표정 풀고 이거 마셔."
     },
     {
      "speaker": "내레이션",
      "text": "진아는 윤하에게 음료수를 건넸다."
     },
     {
      "speaker": "조윤하",
      "text": "언니… 죄송해요…",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "어색한 분위기다."
     },
     {
      "speaker": "내레이션",
      "text": "예리가 갑자기 적막을 깨고 한마디 한다."
     },
     {
      "speaker": "권예리",
      "text": "윤하야. 윤이를 왜 그리 싫어해?",
      "expr": "보통"
     },
     {
      "speaker": "권예리",
      "text": "윤이는 정말 너밖에 없는데…",
      "expr": "슬픔"
     },
     {
      "speaker": "주예서",
      "text": "내 동생도… 나 싫어하는디…",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "지선은 예서를 째려봤다. 예서는 눈을 피했다."
     },
     {
      "speaker": "동지선",
      "text": "윤하야. 혹시 도움 필요해? 톡으로 해도 돼.",
      "expr": "보통"
     },
     {
      "speaker": "이영아",
      "expr": "기쁨",
      "text": "맞아! 윤이 언니 동생이면 우리 동생이지!"
     },
     {
      "speaker": "주예서",
      "expr": "기쁨",
      "text": "지선아, 윤하네 언니가 윤이라고! 그 천사 조윤이!!"
     },
     {
      "speaker": "조윤하",
      "text": "…그만!!!!!!!!!!!!",
      "expr": "분노"
     },
     {
      "speaker": "내레이션",
      "text": "윤하는 마시던 주스를 예서에게 던졌다."
     },
     {
      "speaker": "주예서",
      "text": "으앙… 이게 뭐양…",
      "expr": "슬픔"
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10393"
  },
  {
   "no": 5,
   "mana": 120,
   "type": "normal",
   "enemyName": "윤진아",
   "title": "착한 척하지 마!!",
   "enemies": {
    "ids": [
     "10290",
     "10306",
     "10097",
     "10405",
     "10227"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "윤하가 말을 했다. 10년 만이었다."
     },
     {
      "speaker": "조윤이",
      "text": "윤하야! 우리 윤하가 말했다고?!",
      "expr": "놀람"
     },
     {
      "speaker": "내레이션",
      "text": "소식을 들은 윤이는 윤하에게 달려갔다."
     },
     {
      "speaker": "조윤하",
      "text": "…언니…",
      "expr": "보통"
     },
     {
      "speaker": "조윤이",
      "text": "응, 윤하야…!!!",
      "expr": "기쁨"
     },
     {
      "speaker": "조윤하",
      "text": "…",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "윤이와 친구들은 감격하며 윤하를 바라봤다."
     },
     {
      "speaker": "조윤하",
      "text": "너… 진짜… 지겨워… 꺼져.",
      "expr": "분노"
     },
     {
      "speaker": "내레이션",
      "text": "윤하는 윤이를 힘껏 밀쳤다. 윤이가 바닥에 넘어졌다."
     },
     {
      "speaker": "최겨울",
      "expr": "분노",
      "text": "야! 지금 뭐 하는 거야!"
     },
     {
      "speaker": "안주연",
      "expr": "분노",
      "text": "언니가 어떻게 해 왔는데, 너 진짜!"
     },
     {
      "speaker": "조윤이",
      "text": "얘들아, 괜찮아… 나 안 다쳤어…",
      "expr": "보통"
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10290"
  },
  {
   "no": 6,
   "mana": 120,
   "type": "normal",
   "enemyName": "윤진아",
   "title": "너를 증오해",
   "enemies": {
    "ids": [
     "10290",
     "10306",
     "10097",
     "10405",
     "10229"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "조윤이",
      "text": "윤하야, 왜 그러는 거야?",
      "expr": "슬픔"
     },
     {
      "speaker": "조윤하",
      "expr": "기쁨",
      "text": "하… 너 진짜 몰라?"
     },
     {
      "speaker": "동지선",
      "expr": "분노",
      "text": "야! 너 언니한테… 왜 그래?"
     },
     {
      "speaker": "조윤이",
      "text": "아냐, 지선아. 괜찮아.",
      "expr": "보통"
     },
     {
      "speaker": "조윤이",
      "text": "윤하야, 언니가 뭘 잘못했는지 말해 줘. 응?",
      "expr": "슬픔"
     },
     {
      "speaker": "조윤하",
      "expr": "분노",
      "text": "넌… 너만 잘났지? 진짜 재수 없어."
     },
     {
      "speaker": "조윤하",
      "expr": "분노",
      "text": "그리고 너 때문에 엄빠 죽은 거잖아!"
     },
     {
      "speaker": "조윤이",
      "text": "윤하야… 그게 무슨 말이야??",
      "expr": "놀람"
     },
     {
      "speaker": "내레이션",
      "text": "그날 밤. 끌려간 부모님. 동생 손을 잡고 뛴 언니."
     },
     {
      "speaker": "내레이션",
      "text": "윤하의 기억 속에서, 언니는 도망친 사람이었다."
     },
     {
      "speaker": "안지수",
      "text": "윤이야… 얘 지금 제정신 아니야.",
      "expr": "분노"
     },
     {
      "speaker": "조윤하",
      "text": "됐어… 지밖에 모르는 거랑 무슨 말을 해?",
      "expr": "분노"
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10290",
   "spare": {
    "10229": [
     "10384"
    ]
   }
  },
  {
   "no": 7,
   "mana": 120,
   "type": "normal",
   "enemyName": "안지수",
   "title": "다 괜찮아?",
   "enemies": {
    "ids": [
     "10229",
     "10040",
     "10097",
     "10466",
     "10290"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "조윤이",
      "text": "윤하야… 진짜 왜 그러는 거야?",
      "expr": "슬픔"
     },
     {
      "speaker": "조윤하",
      "expr": "기쁨",
      "text": "이거 봐… 지 친구 믿고…"
     },
     {
      "speaker": "동지선",
      "expr": "분노",
      "text": "너 진짜 혼나고 싶어!?"
     },
     {
      "speaker": "조윤이",
      "text": "지선아… 괜찮아. 미안해.",
      "expr": "슬픔"
     },
     {
      "speaker": "황예은",
      "expr": "분노",
      "text": "조윤이! 네가 뭐가 미안한데??"
     },
     {
      "speaker": "황예은",
      "expr": "분노",
      "text": "윤하가 이상하잖아!"
     },
     {
      "speaker": "조윤하",
      "text": "하아… 병X들…",
      "expr": "분노"
     },
     {
      "speaker": "권예강",
      "text": "언니, 이건 좀 아니지 않아?",
      "expr": "보통"
     },
     {
      "speaker": "동지선",
      "expr": "분노",
      "text": "안 되겠다. 우리 윤하 오늘 좀 혼나야겠다."
     },
     {
      "speaker": "조윤이",
      "text": "얘들아, 하지 마…!",
      "expr": "놀람"
     },
     {
      "speaker": "내레이션",
      "text": "윤이는 친구들 앞을 막아섰다. 동생을 등 뒤에 두고."
     },
     {
      "speaker": "조윤하",
      "text": "…누가 지켜 달래?",
      "expr": "분노"
     }
    ]
   },
   "party": {
    "forced": [
     "10384",
     "10383"
    ],
    "solo": true
   },
   "hero": [
    "10384",
    "10383"
   ],
   "enemyFirst": true,
   "bossId": "10229"
  },
  {
   "no": 8,
   "mana": 120,
   "type": "normal",
   "enemyName": "박성관",
   "title": "위험한 거래",
   "enemies": {
    "ids": [
     "10123",
     "10161",
     "10160",
     "10159",
     "10158"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "윤이와 윤하의 집 안."
     },
     {
      "speaker": "조윤이",
      "text": "윤하야… 언니한테 서운한 거 있으면 미안해.",
      "expr": "슬픔"
     },
     {
      "speaker": "조윤하",
      "text": "…",
      "expr": "보통"
     },
     {
      "speaker": "조윤이",
      "expr": "기쁨",
      "text": "내일 언니랑 놀러 가지 않을래?"
     },
     {
      "speaker": "조윤하",
      "text": "…",
      "expr": "보통"
     },
     {
      "speaker": "조윤이",
      "text": "그래… 언니 일 다녀올게.",
      "expr": "슬픔"
     },
     {
      "speaker": "조윤이",
      "text": "언니가 잘못한 거 있으면… 다 미안해.",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "윤이는 아르바이트를 하러 급히 나갔다."
     },
     {
      "speaker": "내레이션",
      "text": "잠시 뒤, 윤하가 어딘가로 전화를 했다."
     },
     {
      "speaker": "조윤하",
      "text": "...내가 부탁한 거 들어줄 수 있어?",
      "expr": "보통"
     },
     {
      "speaker": "불량배-R",
      "text": "정성을 보여 이년아. 여기 우리 아지트니까 일루 와서 직접 말해",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "윤하는 그들의 아지트로 향했다. 담배냄새와 술냄새로 가득한 축축하고 기분 나쁜 곳."
     },
     {
      "speaker": "불량배-R",
      "text": "어머, 친언니를? 진심이야?",
      "expr": "놀람"
     },
     {
      "speaker": "불량배-S",
      "text": "이히히히히. 그럼 네가 진심인지 함 보자.",
      "expr": "기쁨"
     },
     {
      "speaker": "조윤하",
      "text": "...어떻게? 그걸 증명해?",
      "expr": "보통"
     },
     {
      "speaker": "불량배-S",
      "text": "ㅋㅋ 친언니를 팔아넘기겠다고? 독하다 독해. 성관아, 니가 조건 말해 줘라.",
      "expr": "기쁨"
     },
     {
      "speaker": "박성관",
      "text": "ㅋㅋㅋ 돈은 됐고, 주먹으로 증명해봐. 우리 애들 다 이기면 믿어 줄게.",
      "expr": "기쁨"
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10123",
   "enemyFirst": true,
   "after": [
    {
     "speaker": "박성관",
     "text": "오...나이스. 이 정도면 합격!",
     "expr": "기쁨"
    },
    {
     "speaker": "불량배-S",
     "text": "좋아. 거래 성립.",
     "expr": "기쁨"
    },
    {
     "speaker": "조윤하",
     "text": "하아.....",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 9,
   "mana": 120,
   "type": "normal",
   "enemyName": "박성관",
   "title": "다 괜찮아",
   "enemies": {
    "ids": [
     "10123",
     "10183",
     "10161",
     "10160",
     "10159"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "비 오는 밤. 알바를 마친 윤이가 집으로 향한다."
     },
     {
      "speaker": "내레이션",
      "text": "어디선가 노랫소리가 들린다."
     },
     {
      "speaker": "박성관",
      "text": "우리 윤하는~ 우리 윤하는~ 언니를 팔았대요~ 돈 몇 푼에~~",
      "expr": "기쁨"
     },
     {
      "speaker": "박성관",
      "expr": "기쁨",
      "text": "그 댓가는 뭘까요~ 우리 윤하 병X년~ 정신병자~"
     },
     {
      "speaker": "불량배-S",
      "text": "어우, 유치해… ㅋㅋㅋㅋ",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "\"윤하\"라는 이름이 들리자 윤이는 그곳으로 달려갔다."
     },
     {
      "speaker": "조윤이",
      "expr": "분노",
      "text": "너희들 뭐야!"
     },
     {
      "speaker": "박성관",
      "text": "응? 넌 뭐야? ㅋㅋㅋ",
      "expr": "놀람"
     },
     {
      "speaker": "조윤이",
      "expr": "분노",
      "text": "너네가 뭔데 내 동생 이름을 함부로 불러!!"
     },
     {
      "speaker": "박성관",
      "expr": "기쁨",
      "text": "아… 언니 팔아넘긴 그 정신병자가 니 동생 윤하냐? ㅋㅋㅋㅋ"
     },
     {
      "speaker": "서태우",
      "text": "형님, 얘 맞죠? 그 언니.",
      "expr": "보통"
     },
     {
      "speaker": "조윤이",
      "expr": "분노",
      "text": "너희들!!!!!!!!!!!!!!!"
     }
    ]
   },
   "party": {
    "forced": [
     "10383"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10383"
   ],
   "bossId": "10123",
   "after": [
    {
     "speaker": "조윤이",
     "text": "하아…. 하아…",
     "expr": "다침"
    },
    {
     "speaker": "박성관",
     "expr": "기쁨",
     "text": "ㅋㅋㅋ 그래도 너 오래 버텼다."
    },
    {
     "speaker": "조윤이",
     "text": "윤하… 괜찮아… 다… 괜찮아…",
     "expr": "다침"
    },
    {
     "speaker": "불량배-S",
     "text": "야, 빨리 치우고 가자.",
     "expr": "보통"
    },
    {
     "speaker": "박성관",
     "text": "네, 누님~~~",
     "expr": "기쁨"
    },
    {
     "speaker": "내레이션",
     "text": "빗소리만 남았다. 윤이는 다시 일어나지 못했다."
    },
    {
     "speaker": "내레이션",
     "text": "골목 끝, 우산 아래. 누군가 그 모든 걸 보고 있었다."
    },
    {
     "speaker": "조윤하",
     "text": "....내가....무슨..짓을.....한거야????????????????????????",
     "expr": "놀람"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 10,
   "mana": 120,
   "type": "boss",
   "enemyName": "소민섭",
   "title": "속죄",
   "enemies": {
    "ids": [
     "10200",
     "10161",
     "10160",
     "10123",
     "10025"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "윤이가 떠난 뒤, 거짓말처럼 윤하는 정신을 차렸다."
     },
     {
      "speaker": "조윤하",
      "text": "내가… 도대체… 뭘 한 거지??",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "언니의 죽음은 윤하에게 더 큰 시련이 되었다."
     },
     {
      "speaker": "내레이션",
      "text": "허름한 골목 안. 윤하는 부들부들 떨고 있다."
     },
     {
      "speaker": "박성관",
      "expr": "분노",
      "text": "야, 일 안 하냐?"
     },
     {
      "speaker": "불량배-S",
      "text": "너 내가 어떻게 하는지 매일 알려줘야해? 진짜 빠가년이냐?",
      "expr": "분노"
     },
     {
      "speaker": "조윤하",
      "text": "….언니….",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "그때 한 남자가 담배를 피우며 걸어온다."
     },
     {
      "speaker": "박성관",
      "text": "앗, 민섭 형님! 오셨습니까?",
      "expr": "보통"
     },
     {
      "speaker": "소민섭",
      "expr": "분노",
      "text": "야… 너네 매출이 왜 이래? 죽고 싶냐?"
     },
     {
      "speaker": "고정태",
      "text": "아… 형님, 아닙니다. 똑바로 하겠습니다.",
      "expr": "보통"
     },
     {
      "speaker": "고정태",
      "text": "요즘 신입이 있어서 교육 중입니다.",
      "expr": "보통"
     },
     {
      "speaker": "소민섭",
      "text": "얘가 신입이야? 눈빛은 아직 안 죽었네. 금방 죽겠지만.",
      "expr": "기쁨"
     },
     {
      "speaker": "조윤하",
      "text": "…..",
      "expr": "슬픔"
     },
     {
      "speaker": "소민섭",
      "expr": "분노",
      "text": "얘 말 못 하냐? 뭐 이런 병X 같은 걸 데려왔어?"
     },
     {
      "speaker": "내레이션",
      "text": "소민섭은 윤하의 뒤통수를 툭 쳤다."
     },
     {
      "speaker": "조윤하",
      "text": "...!(눈물을 머금는다)",
      "expr": "슬픔"
     },
     {
      "speaker": "소민섭",
      "expr": "기쁨",
      "text": "이거 뭐냐? 찐따냐? ㅋㅋㅋㅋ"
     },
     {
      "speaker": "내레이션",
      "text": "억울하고, 분했다. 윤하는 저 거만한 남자를 쓰러뜨리고 싶었다."
     }
    ]
   },
   "party": {
    "forced": [
     "10384"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10384"
   ],
   "bossId": "10200",
   "after": [
    {
     "speaker": "소민섭",
     "expr": "기쁨",
     "text": "너 뭘 꼬나봐? 그 눈 깔고 빨리 일하러 안 가냐?"
    },
    {
     "speaker": "조윤하",
     "text": "….네…. 죄송합니다.",
     "expr": "슬픔"
    },
    {
     "speaker": "소민섭",
     "expr": "분노",
     "text": "할당량 못 채우면 오늘 밥은 없다. 알지?"
    }
   ],
   "afterTitle": "전투 후",
   "noPairShield": true
  }
 ],
 "tagline": "어린 시절 끔찍한 경험.\n윤하는 말을 잃었다. 그리고 어디에서나 빛나는\n저 언니를… 증오한다.",
 "start": [
  {
   "speaker": "내레이션",
   "text": "어린 시절 끔찍한 경험. 윤하는 말을 잃었다. 그리고 어디에서나 빛나는 저 언니를… 증오한다."
  },
  {
   "speaker": "내레이션",
   "text": "B급 안전지대. 허름한 빌라."
  },
  {
   "speaker": "내레이션",
   "text": "이곳에는 자매가 산다. 언니 조윤이, 동생 조윤하."
  },
  {
   "speaker": "내레이션",
   "text": "아침 8시 20분. 윤하는 천천히 문을 나선다."
  },
  {
   "speaker": "내레이션",
   "text": "언니는 없다."
  },
  {
   "speaker": "조윤하",
   "text": "…하아…",
   "expr": "슬픔"
  },
  {
   "speaker": "내레이션",
   "text": "그 시각, 윤이는 알바를 마치고 급히 집에 왔다."
  },
  {
   "speaker": "조윤이",
   "text": "아… 너무 늦었다. 윤하 밥도 못 챙겨 줬네…",
   "expr": "놀람"
  },
  {
   "speaker": "조윤이",
   "text": "우리 윤하… 뭐 좀 먹고 갔나…",
   "expr": "보통"
  },
  {
   "speaker": "조윤이",
   "text": "아악… 나도 빨리 학교 가야지!",
   "expr": "놀람"
  }
 ],
 "ending": [
  {
   "speaker": "내레이션",
   "text": "그날 밤. 윤하는 만신창이가 된 몸으로 집에 돌아왔다."
  },
  {
   "speaker": "내레이션",
   "text": "식탁 위엔 언니가 남긴 쪽지가 있었다."
  },
  {
   "speaker": "내레이션",
   "text": "\"윤하야, 밥 꼭 챙겨 먹어. 언니가 미안해.\""
  },
  {
   "speaker": "조윤하",
   "text": "…언니… 미안해… 미안해…",
   "expr": "슬픔"
  },
  {
   "speaker": "내레이션",
   "text": "10년 만에 되찾은 목소리로, 윤하는 처음 울었다."
  }
 ]
});

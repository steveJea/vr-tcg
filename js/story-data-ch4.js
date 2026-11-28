// ===== 스토리 챕터 4 「카르밀라」 (대본: vroyale/story/ch4_minchae.md, 글 문학순이 → python3 tools/ch4_import.py <파일> 로 생성. 직접 고쳐도 됨) =====
// 단일 루트(single): 주인공 이민채 (페이즈 10 은 임유리). rules: mustLive · revive · invuln · expire (js/game.js storyTurnRules), final = 챕터 엔딩 페이즈
window.STORY_DATA.chapters.push({
 "id": 4,
 "title": "CHAPTER 4",
 "subtitle": "카르밀라",
 "rewardCards": {
  "10": "10442"
 },
 "rewardCard": null,
 "hero": "10300",
 "single": true,
 "phases": [
  {
   "no": 1,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-O",
   "title": "딴따라",
   "enemies": {
    "ids": [
     "10153",
     "10154",
     "10155",
     "10156",
     "10157"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "S급 안전지대. 전학 첫날의 교실."
     },
     {
      "speaker": "불량배-K",
      "text": "어머, 얘가 그 영상 걔야? 딴따라?",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-L",
      "text": "딴따라 주제에 여기서 공부를 하시겠다고?",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-M",
      "text": "냄새 나. B급 냄새."
     },
     {
      "speaker": "이민채",
      "text": "…"
     },
     {
      "speaker": "내레이션",
      "text": "민채는 아무 말도 하지 못했다."
     },
     {
      "speaker": "불량배-N",
      "text": "교복도 물려받은 거지? 티 다 나~",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-O",
      "text": "그 엄마에 그 딸이지 뭐. 집구석 꼴 뻔하다.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "…지금 우리 엄마 얘기 했어?",
      "expr": "화남"
     },
     {
      "speaker": "불량배-O",
      "text": "어쩔? 열받았어? 가난뱅이 딴따라?",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "그 입 다물어!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "solo": true
   },
   "hero": [
    "10300"
   ],
   "bossId": "10157"
  },
  {
   "no": 2,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-P",
   "title": "나는 왜 여기에",
   "enemies": {
    "ids": [
     "10153",
     "10154",
     "10156",
     "10157",
     "10158"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "민채는 도망쳤다. 하지만 학교는 넓지 않았다."
     },
     {
      "speaker": "내레이션",
      "text": "체육관 뒤 창고. 막다른 곳이었다."
     },
     {
      "speaker": "불량배-K",
      "text": "언니! 얘야, 얘. 아까 나 밀친 애!",
      "expr": "화남"
     },
     {
      "speaker": "불량배-P",
      "text": "이게 감히 내 동생을 건드렸어?",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "먼저… 먼저 시비 건 건 그쪽이잖아."
     },
     {
      "speaker": "불량배-L",
      "text": "B급 출신이 말대답도 하네? ㅋㅋ",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-P",
      "text": "여긴 S급이야. 너 같은 건 원래 못 들어와."
     },
     {
      "speaker": "이민채",
      "text": "…나는 왜 여기 온 걸까."
     },
     {
      "speaker": "불량배-P",
      "text": "혼잣말하냐? 개OO 같은 게.",
      "expr": "화남"
     },
     {
      "speaker": "이민채",
      "text": "비켜. 안 비키면 나도 안 참아.",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10158",
   "after": [
    {
     "speaker": "불량배-K",
     "text": "어, 언니! 일어나 봐!"
    },
    {
     "speaker": "이민채",
     "text": "하아… 하아… 나 진짜… 왜 여기 있지."
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 3,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-Q",
   "title": "행복하세요?",
   "enemies": {
    "ids": [
     "10160",
     "10161",
     "10162",
     "10163",
     "10159"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "악몽 같은 하루가 끝나고, 집으로 오는 길."
     },
     {
      "speaker": "내레이션",
      "text": "익숙한 얼굴들이 골목을 막아섰다. 예전 친구들이었다."
     },
     {
      "speaker": "불량배-Q",
      "text": "어휴~ 우리 아이돌님! 행복하세요?",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-R",
      "text": "S급 물 먹으니까 우리는 눈에도 안 보이지?",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "아니야… 그런 거 아니야."
     },
     {
      "speaker": "불량배-S",
      "text": "연락 한 통 없었잖아. 잘난 척은."
     },
     {
      "speaker": "불량배-T",
      "text": "사인 좀 해 줘요~ 나중에 팔게. ㅋㅋ",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-U",
      "text": "…솔직히 네가 뭐가 잘났는데?"
     },
     {
      "speaker": "이민채",
      "text": "거기서도 여기서도… 나는 어디에도 없네."
     },
     {
      "speaker": "불량배-Q",
      "text": "뭐라고 중얼거려? 사람 무시하냐?",
      "expr": "화남"
     },
     {
      "speaker": "이민채",
      "text": "그만해. 진짜 그만해!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10159"
  },
  {
   "no": 4,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-V",
   "title": "태양",
   "enemies": {
    "ids": [
     "10156",
     "10165",
     "10166",
     "10159",
     "10164"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "다음 날, 학교 복도 구석."
     },
     {
      "speaker": "불량배-V",
      "text": "어제 B급 친구들한테도 털렸다며? ㅋㅋ",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-W",
      "text": "어디 가도 환영 못 받네. 불쌍해라~",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-X",
      "text": "울어? 와, 진짜 운다."
     },
     {
      "speaker": "이민채",
      "text": "…흑…"
     },
     {
      "speaker": "내레이션",
      "text": "그때, 복도 끝에서 또각또각 발소리가 울렸다."
     },
     {
      "speaker": "임유리",
      "text": "어머, 못생긴 애들이 성격도 더럽네~",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-N",
      "text": "이… 임유리?! 네가 왜 여기…"
     },
     {
      "speaker": "임유리",
      "text": "이민채, 맞지? 너 영상 봤어. 춤 예쁘더라.",
      "expr": "장난"
     },
     {
      "speaker": "이민채",
      "text": "나를… 알아?",
      "expr": "놀람"
     },
     {
      "speaker": "임유리",
      "text": "당연하지. 자, 일어나. 같이 혼내 주자.",
      "expr": "웃음"
     },
     {
      "speaker": "내레이션",
      "text": "태양보다 빛나는 아이가, 민채에게 손을 내밀었다."
     }
    ]
   },
   "party": {
    "forced": [
     "10300",
     "10325"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300",
    "10325"
   ],
   "bossId": "10164",
   "rules": {
    "mustLive": [
     "10300"
    ]
   },
   "tip": "💔 이민채가 쓰러지면 패배",
   "after": [
    {
     "speaker": "불량배-V",
     "text": "유, 유리야. 우린 그냥 장난친 거야…"
    },
    {
     "speaker": "임유리",
     "text": "장난? 나도 장난이었어. 꺼져~",
     "expr": "웃음"
    },
    {
     "speaker": "내레이션",
     "text": "민채를 괴롭히던 아이들은, 이제 민채를 부러워했다."
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 5,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-Y",
   "title": "너만 있으면 돼",
   "enemies": {
    "ids": [
     "10156",
     "10164",
     "10165",
     "10166",
     "10167"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "민채와 유리는 단짝이 되었다."
     },
     {
      "speaker": "이민채",
      "text": "나는 유리, 너만 있으면 돼. 사랑해!",
      "expr": "장난"
     },
     {
      "speaker": "임유리",
      "text": "알아~ 너 표정에 다 써 있어.",
      "expr": "웃음"
     },
     {
      "speaker": "내레이션",
      "text": "학교 최고 스타 곁에 B급 출신이라니. 시선이 따가웠다."
     },
     {
      "speaker": "불량배-Y",
      "text": "쟤 뭔데 유리 옆에 딱 붙어 있어?",
      "expr": "화남"
     },
     {
      "speaker": "불량배-X",
      "text": "유리가 동정해 주는 거지. 착각하지 마."
     },
     {
      "speaker": "불량배-N",
      "text": "조용히 처리하자. 유리 모르게."
     },
     {
      "speaker": "임유리",
      "text": "모르게? 다 들리는데.",
      "expr": "싸늘"
     },
     {
      "speaker": "불량배-Y",
      "text": "유, 유리야… 그게…"
     },
     {
      "speaker": "임유리",
      "text": "너. 내 거 건드리는 거 싫어해, 나.",
      "expr": "화남"
     },
     {
      "speaker": "이민채",
      "text": "유리야… 이제 나 두려울 게 없어!",
      "expr": "웃음"
     }
    ]
   },
   "party": {
    "forced": [
     "10300",
     "10325"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300",
    "10325"
   ],
   "bossId": "10167",
   "rules": {
    "mustLive": [
     "10300"
    ]
   },
   "tip": "💔 이민채가 쓰러지면 패배"
  },
  {
   "no": 6,
   "mana": 120,
   "type": "normal",
   "enemyName": "불량배-Q",
   "title": "소원",
   "enemies": {
    "ids": [
     "10168",
     "10156",
     "10154",
     "10153",
     "10159"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "요즘 들어 유리의 연락이 뜸하다."
     },
     {
      "speaker": "이민채",
      "text": "오늘도 답장이 없네… 바쁜가 봐.",
      "expr": "슬픔"
     },
     {
      "speaker": "이민채",
      "text": "내가 유리를 위해 해 줄 수 있는 건 없을까.",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "유리 생각에 혼자 걷던 길. 누군가 앞을 막았다."
     },
     {
      "speaker": "불량배-Q",
      "text": "어라? 오늘은 공주님 경호원 없네?",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-K",
      "text": "유리가 버렸대~ 소문 쫙 났어.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "거짓말… 유리는 그런 애 아니야.",
      "expr": "슬픔"
     },
     {
      "speaker": "불량배-Z",
      "text": "요즘 유리 옆에 딴 애 있던데? 몰랐어?"
     },
     {
      "speaker": "불량배-L",
      "text": "장난감 유통기한 끝났나 보지. ㅋㅋ",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "유리 얘기 함부로 하지 마!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10159",
   "rules": {
    "mustLive": [
     "10300"
    ]
   },
   "tip": "💔 이민채가 쓰러지면 패배",
   "after": [
    {
     "speaker": "이민채",
     "text": "유리야… 보고 싶어. 사랑해…",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 7,
   "mana": 120,
   "type": "normal",
   "enemyName": "김지수",
   "title": "1%",
   "enemies": {
    "ids": [
     "10156",
     "10154",
     "10153",
     "10159",
     "10072"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "그리고 민채는 보았다."
     },
     {
      "speaker": "내레이션",
      "text": "유리의 곁에서 웃고 있는, 너무도 아름다운 여자를."
     },
     {
      "speaker": "불량배-N",
      "text": "김지수야. 대한민국 1%. 유리의 새 연인.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "연인…? 유리의… 연인?",
      "expr": "놀람"
     },
     {
      "speaker": "김지수",
      "text": "아, 네가 걔구나. 유리가 데리고 놀던 B급 애."
     },
     {
      "speaker": "이민채",
      "text": "…데리고… 놀아?",
      "expr": "놀람"
     },
     {
      "speaker": "김지수",
      "text": "표정 봐. 진짜 몰랐어? 귀엽다~",
      "expr": "웃음"
     },
     {
      "speaker": "내레이션",
      "text": "거울 속 자신이 너무 초라하게 느껴졌다."
     },
     {
      "speaker": "이민채",
      "text": "난 너를… 정말 증오해.",
      "expr": "화남"
     },
     {
      "speaker": "김지수",
      "text": "그래서? 어쩌려고?",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "김지수!! 너만은 그대로 못 둬!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "NORMAL"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10072",
   "rules": {
    "mustLive": [
     "10300"
    ]
   },
   "tip": "💔 이민채가 쓰러지면 패배"
  },
  {
   "no": 8,
   "mana": 120,
   "type": "normal",
   "enemyName": "김지수",
   "title": "one of them",
   "enemies": {
    "ids": [
     "10160",
     "10161",
     "10162",
     "10168",
     "10072"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "가까스로 이겼다. 하지만 지수는 너무 강했다."
     },
     {
      "speaker": "김지수",
      "text": "하… 꽤 하네? 근데 혼자가 아니라서 어쩌지?",
      "expr": "웃음"
     },
     {
      "speaker": "불량배-R",
      "text": "지수야! 괜찮아?"
     },
     {
      "speaker": "불량배-S",
      "text": "감히 지수를 건드려?",
      "expr": "화남"
     },
     {
      "speaker": "불량배-T",
      "text": "유리가 그러더라. 걔 그냥 심심풀이였다고."
     },
     {
      "speaker": "이민채",
      "text": "거짓말… 거짓말이야…",
      "expr": "슬픔"
     },
     {
      "speaker": "불량배-Z",
      "text": "너 only one 아니었어. one of them이었지.",
      "expr": "웃음"
     },
     {
      "speaker": "내레이션",
      "text": "잠시 호기심을 채워 준 장난감. 그게 민채였다."
     },
     {
      "speaker": "이민채",
      "text": "나는 유리 없으면 못 사는데… 이제 어떡해…",
      "expr": "슬픔"
     },
     {
      "speaker": "김지수",
      "text": "울지 말고 덤벼. 2차전이야.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "다 비켜!! 유리한테 직접 들을 거야!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10072",
   "rules": {
    "revive": [
     {
      "id": "10072",
      "level": 1,
      "delay": 2
     }
    ]
   },
   "tip": "🩸 김지수는 쓰러지면 2턴 후 Lv1 로 부활 · 그 전에 적을 모두 쓰러뜨리면 승리"
  },
  {
   "no": 9,
   "mana": 120,
   "type": "normal",
   "enemyName": "임유리",
   "title": "버리지 마",
   "enemies": {
    "ids": [
     "10161",
     "10162",
     "10072",
     "10168",
     "10325"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "민채는 유리를 찾아갔다."
     },
     {
      "speaker": "이민채",
      "text": "유리야… 제발. 우리 정말 행복했잖아.",
      "expr": "슬픔"
     },
     {
      "speaker": "임유리",
      "text": "그랬나? 기억 잘 안 나는데."
     },
     {
      "speaker": "이민채",
      "text": "네가 원하는 거 다 할게. 제발 나 버리지 마!!",
      "expr": "슬픔"
     },
     {
      "speaker": "임유리",
      "text": "그게 문제야. 너무 쉽잖아. 재미없어.",
      "expr": "웃음"
     },
     {
      "speaker": "김지수",
      "text": "들었지? 재미없대.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "유리야… 나 봐 줘. 한 번만…",
      "expr": "슬픔"
     },
     {
      "speaker": "임유리",
      "text": "귀찮게 굴지 마. 질렸어, 너.",
      "expr": "화남"
     },
     {
      "speaker": "임유리",
      "text": "다들 정리해. 나도 직접 할게.",
      "expr": "화남"
     },
     {
      "speaker": "이민채",
      "text": "임유리!!!!!!!!!! 왜!! 왜 나한테 이래!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10300"
    ],
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10300"
   ],
   "bossId": "10325",
   "rules": {
    "revive": [
     {
      "id": "10072",
      "level": "keep",
      "delay": 2
     },
     {
      "id": "10256",
      "level": "keep",
      "delay": 2
     }
    ]
   },
   "tip": "🩸 김지수·오유나는 쓰러지면 2턴 후 레벨 그대로 부활 · 그 전에 적을 모두 쓰러뜨리면 승리",
   "after": [
    {
     "speaker": "내레이션",
     "text": "민채는 바닥에 쓰러졌다. 유리는 뒤돌아보지 않았다."
    },
    {
     "speaker": "이민채",
     "text": "…그래. 방법은… 하나뿐이야.",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 10,
   "mana": 120,
   "type": "normal",
   "enemyName": "[각성] 이민채",
   "title": "카르밀라",
   "enemies": {
    "ids": [
     "10301",
     "10302",
     "10302",
     "10302",
     "10302"
    ],
    "levels": {
     "10301": 5
    },
    "boost": {
     "10302": {
      "HP": 317,
      "ATK": 62,
      "DEF": 62,
      "power": 13277
     }
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "그날 밤. 민채 안에서 무언가가 깨어났다."
     },
     {
      "speaker": "이민채",
      "text": "나의 사랑을 증명하는 방법은 이것뿐이야.",
      "expr": "미침"
     },
     {
      "speaker": "이민채",
      "text": "그래, 유리야. 나를 영원히 잊지 못하게 해 줄게.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "내 모든 걸 너라는 호수에 바칠게.",
      "expr": "웃음"
     },
     {
      "speaker": "내레이션",
      "text": "어둠 속에서 민채의 그림자가 여럿으로 갈라졌다."
     },
     {
      "speaker": "이민채",
      "text": "사랑해. 사랑해. 사랑해. 영원히.",
      "expr": "미침"
     },
     {
      "speaker": "김지수",
      "text": "유, 유리야… 저거 뭐야? 각성자야?"
     },
     {
      "speaker": "임유리",
      "text": "아 별 게 다 귀찮게 하네...짜증나",
      "expr": "화남"
     },
     {
      "speaker": "임유리",
      "text": "알아서 지쳐 쓰러지겠지. 시간이나 끌자.",
      "expr": "웃음"
     },
     {
      "speaker": "이민채",
      "text": "유리야!!!!!!!! 나만 봐!!!!!!!!",
      "expr": "화남"
     }
    ]
   },
   "party": {
    "forced": [
     "10325"
    ],
    "solo": true
   },
   "hero": [
    "10325"
   ],
   "bossId": "10301",
   "rules": {
    "invuln": "10301",
    "expire": 10,
    "revive": [
     {
      "id": "10302",
      "level": 1,
      "delay": 1
     }
    ]
   },
   "tip": "🔥 각성 이민채는 피해를 입지 않고 10턴 후 스스로 쓰러져요 · 염원 이민채(스토리 Lv20)는 쓰러지면 1턴 후 부활 · 10턴을 버티세요!",
   "final": true,
   "bgm": "boss",
   "after": [
    {
     "speaker": "내레이션",
     "text": "10턴. 각성의 불꽃이 다 타 버렸다."
    },
    {
     "speaker": "내레이션",
     "text": "그림자들이 하나씩 사라지고, 민채가 무너졌다."
    },
    {
     "speaker": "이민채",
     "text": "유리야… 나… 잘했어…?"
    },
    {
     "speaker": "임유리",
     "text": "…",
     "expr": "싸늘"
    },
    {
     "speaker": "내레이션",
     "text": "민채의 눈이 천천히 감겼다. 다시는 뜨지 않았다."
    }
   ],
   "afterTitle": "전투 후"
  }
 ],
 "tagline": "아이돌을 꿈꾸던 소녀.\n유명세를 타고 S급 안전지대의 학교에 왔지만,\n그곳에서 만난 건… 태양보다 빛나는 한 아이였다.",
 "start": [
  {
   "speaker": "내레이션",
   "text": "아이돌을 꿈꾸던 소녀. 유명세를 타고 S급 안전지대의 학교에 왔지만, 그곳에서 만난 건… 태양보다 빛나는 한 아이였다."
  },
  {
   "speaker": "내레이션",
   "text": "B급 안전지대. 좁은 연습실 거울 앞."
  },
  {
   "speaker": "내레이션",
   "text": "이민채는 오늘도 혼자 춤 연습을 했다."
  },
  {
   "speaker": "이민채",
   "text": "하나, 둘, 셋… 좋아, 이번엔 안 틀렸어!",
   "expr": "웃음"
  },
  {
   "speaker": "내레이션",
   "text": "짧은 영상 하나가 퍼졌고, 민채는 조금 유명해졌다."
  },
  {
   "speaker": "내레이션",
   "text": "그리고 S급 안전지대 학교의 전학 허가서가 날아왔다."
  },
  {
   "speaker": "이민채",
   "text": "엄마, 나 진짜 S급 학교 가는 거야?"
  },
  {
   "speaker": "이민채",
   "text": "거기서 꼭 데뷔할게. 두고 봐!",
   "expr": "웃음"
  }
 ],
 "ending": [
  {
   "speaker": "내레이션",
   "text": "다음 날 아침. 학교는 여느 때와 같았다."
  },
  {
   "speaker": "김지수",
   "text": "유리야, 어제 그 애… 괜찮은 거야?"
  },
  {
   "speaker": "임유리",
   "text": "누구? 아, 걔. 몰라.",
   "expr": "웃음"
  },
  {
   "speaker": "임유리",
   "text": "그보다 지수야, 오늘은 뭐 하고 놀까?",
   "expr": "장난"
  },
  {
   "speaker": "내레이션",
   "text": "연습실 거울 앞엔, 아무도 오지 않았다."
  }
 ]
});

// ===== 스토리 챕터 6 「마지막 대답」 (시트 CH6 → python3 tools/ch6_import.py <csv> 로 생성. 직접 고쳐도 됨) =====
// 단일 루트(single): 주인공 문지아 (1~4 페이즈는 문지예·문지철). 같은 NPC 적 여러 명 가능(ids 중복). 10페이즈 승리 후 대사에서 지아 사망 → 엔딩 영상
window.STORY_DATA.chapters.push({
 "id": 6,
 "title": "CHAPTER 6",
 "subtitle": "마지막 대답",
 "rewardCards": {
  "10": "10267"
 },
 "rewardCard": null,
 "hero": "10110",
 "single": true,
 "phases": [
  {
   "no": 1,
   "mana": 130,
   "type": "normal",
   "enemyName": "수상한 남자",
   "title": "그림자",
   "enemies": {
    "ids": [
     "10210",
     "10151",
     "10151"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "문지예",
      "text": "오빠 그만!!! 그러다 사람 죽어요!!!",
      "expr": "angry"
     },
     {
      "speaker": "문지철",
      "text": "오..그런데 저 친구는 좀 치는데? 재밌어~",
      "expr": "playful"
     },
     {
      "speaker": "문지예",
      "text": "저기요~ 죽으면 안 됩니다!!",
      "expr": "base"
     },
     {
      "speaker": "수상한 남자",
      "text": "미친...",
      "expr": "hurt"
     }
    ]
   },
   "party": {
    "forced": [
     "10112",
     "10111"
    ],
    "solo": true
   },
   "hero": [
    "10112"
   ],
   "bossId": "10210"
  },
  {
   "no": 2,
   "mana": 130,
   "type": "normal",
   "enemyName": "불량배-D",
   "title": "왜 우리를?",
   "enemies": {
    "ids": [
     "10146",
     "10153",
     "10143",
     "10144",
     "10145"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "문지예",
      "text": "도대체 이 USB가 뭐라고 이렇게 난리지?",
      "expr": "base"
     },
     {
      "speaker": "내레이션",
      "text": "지예는 수상한 남자가 주고 간 USB의 내용을 분석했다. 그리고 놀라운 사실을 발견했다."
     },
     {
      "speaker": "내레이션",
      "text": "여왕벌 클럽 말살 계획. 문씨 3남매를 가장 빠르게 처리하는 방법..."
     },
     {
      "speaker": "문지예",
      "text": "이..이걸...그 귀족 임유리가 작성했다고? 왜? 우리를??",
      "expr": "surprised"
     },
     {
      "speaker": "내레이션",
      "text": "도저히 그 이유를 지예는 알 수 없었다."
     },
     {
      "speaker": "내레이션",
      "text": "하지만 이 사실을 언니나 오빠에게 말할 수 없었다.",
      "image": "img/story/ch6-03.webp"
     },
     {
      "speaker": "내레이션",
      "text": "그들이 알게 되면 지예가 제어할 수 없는 파국으로 치닫게 될 게 뻔하니까..."
     },
     {
      "speaker": "문지예",
      "text": "그래...걔들을 좀 더 파보자.",
      "expr": "base"
     },
     {
      "speaker": "내레이션",
      "text": "배척지의 뒷골목"
     },
     {
      "speaker": "문지예",
      "text": "거기요~~ 저 또 왔어요~",
      "expr": "playful"
     },
     {
      "speaker": "불량배-K",
      "text": "야!! 왜 또??????",
      "expr": "angry"
     },
     {
      "speaker": "불량배-D",
      "text": "저 꼬맹이..진짜 이번엔 가만두지 않는다!",
      "expr": "angry"
     }
    ]
   },
   "party": {
    "forced": [
     "10111"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10111"
   ],
   "bossId": "10146"
  },
  {
   "no": 3,
   "mana": 130,
   "type": "normal",
   "enemyName": "불량배-J",
   "title": "SS급 안전지대로",
   "enemies": {
    "ids": [
     "10152",
     "10152",
     "10152",
     "10152",
     "10152"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "불량배-K",
      "text": "아..언니..진짜 우리가 아는 건 그게 다에요.",
      "expr": "hurt"
     },
     {
      "speaker": "불량배-D",
      "text": "거기...갈 수는 있는데, 잘못하면 진짜 죽어요. 그냥...모른 척 하시는 게...",
      "expr": "base"
     },
     {
      "speaker": "문지예",
      "text": "아뇨. 가는 방법 알려주세요.",
      "expr": "base"
     },
     {
      "speaker": "내레이션",
      "text": "지예는 SS급 안전지대에 잠입할 수 있는 방법을 알아냈다."
     },
     {
      "speaker": "내레이션",
      "text": "그리고 귀족을 직접 만나서 협상을 해보겠다고 다짐했다."
     },
     {
      "speaker": "내레이션",
      "text": "안전지대로 가는 으슥한 골목길.",
      "image": "img/story/ch6-04.webp"
     },
     {
      "speaker": "불량배-J",
      "text": "거기! 너 뭐야?",
      "expr": "surprised"
     },
     {
      "speaker": "문지예",
      "text": "아...들켰네....",
      "expr": "surprised"
     }
    ]
   },
   "party": {
    "forced": [
     "10111"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10111"
   ],
   "bossId": "10152"
  },
  {
   "no": 4,
   "mana": 130,
   "type": "normal",
   "enemyName": "불량배-U",
   "title": "비 오는 밤에",
   "enemies": {
    "ids": [
     "10163",
     "10163",
     "10163",
     "10163",
     "10163"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "SS급 안전지대의 밤은 밝다."
     },
     {
      "speaker": "문지예",
      "text": "세상에...이런 곳은 진짜 처음 봐..아니다 정신 차리자 지예야. 빨리 임유리라는 사람을 찾아보자.",
      "expr": "surprised"
     },
     {
      "speaker": "내레이션",
      "text": "지예는 불량배들에게 들은 곳으로 갔다. 저 멀리 어떤 여자아이가 보인다."
     },
     {
      "speaker": "내레이션",
      "text": "붉은 눈, 짙은 남색의 머릿결...분명 저 아이가 임유리다."
     },
     {
      "speaker": "내레이션",
      "text": "하지만 그녀의 차가운 인상과 도도한 분위기에 압도되어 섣불리 앞에 나서기가 꺼려진다."
     },
     {
      "speaker": "내레이션",
      "text": "그때, 누군가가 지예의 어깨를 툭툭 쳤다."
     },
     {
      "speaker": "불량배-U",
      "text": "너 뭐니? 보아하니 이 동네 사람은 아닌데?",
      "expr": "playful"
     },
     {
      "speaker": "문지예",
      "text": "아..죄송해요. 저 갈 길 갈게요.",
      "expr": "base"
     },
     {
      "speaker": "불량배-U",
      "text": "거기 서봐 이년아!",
      "expr": "angry"
     },
     {
      "speaker": "문지예",
      "text": "왜 다짜고짜 욕이에요?",
      "expr": "surprised"
     }
    ]
   },
   "party": {
    "forced": [
     "10111"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE"
   },
   "hero": [
    "10111"
   ],
   "bossId": "10163",
   "after": [
    {
     "speaker": "임유리",
     "text": "에? 귀여운 게 걸렸네..후후",
     "expr": "playful"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 5,
   "mana": 130,
   "type": "normal",
   "enemyName": "불량배-X",
   "title": "실종",
   "enemies": {
    "ids": [
     "10166",
     "10163",
     "10163",
     "10163",
     "10163"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "사흘째 지예가 돌아오지 않는다."
     },
     {
      "speaker": "내레이션",
      "text": "지아와 지철은 지예를 찾아 헤맸지만 도저히 단서조차 찾을 수 없었다."
     },
     {
      "speaker": "문지아",
      "text": "지예야..도대체..어디에 있는 거야...",
      "expr": "sad"
     },
     {
      "speaker": "내레이션",
      "text": "배척지의 사람들은 경찰의 도움도 받기 힘들다."
     },
     {
      "speaker": "내레이션",
      "text": "지아는 위험을 무릅쓰고 배척지 밖으로 빠져나갔다."
     },
     {
      "speaker": "문지아",
      "text": "혹시..이런 아이를 보신 적이 있나요?",
      "expr": "sad"
     },
     {
      "speaker": "내레이션",
      "text": "지아는 울며 매일 그녀를 찾았지만 도저히 찾을 수 없다."
     },
     {
      "speaker": "내레이션",
      "text": "지예가 사라진 지 7일이 지난 아침...그날도 밤새 동생을 찾던 지아의 눈에 무언가가 밟혔다."
     },
     {
      "speaker": "문지아",
      "text": "어...어? 저..저게...뭐지?",
      "expr": "surprised"
     },
     {
      "speaker": "내레이션",
      "text": "하수도...작은 몸뚱아리가 쓰러져 있다.",
      "image": "img/story/ch6-05.webp"
     },
     {
      "speaker": "문지아",
      "text": "아..안돼!!! 지예야!!!!!!!!!!!!!!!!!!!!!!!!",
      "expr": "sad"
     },
     {
      "speaker": "불량배-U",
      "text": "어라? 저년 행색이 배척지에서 온 건데...신고하자!",
      "expr": "surprised"
     },
     {
      "speaker": "문지아",
      "text": "아아아악!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
      "expr": "sad"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10166"
  },
  {
   "no": 6,
   "mana": 130,
   "type": "normal",
   "enemyName": "불량배-X",
   "title": "재판",
   "enemies": {
    "ids": [
     "10166",
     "10166",
     "10166",
     "10166",
     "10166"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "범인은 너무 쉽게 특정되었다."
     },
     {
      "speaker": "내레이션",
      "text": "재판 당일, [증거부족]으로 그들은 풀려났다."
     },
     {
      "speaker": "내레이션",
      "text": "그리고 그들은 누군가에게 90도로 인사를 한다. 선그라스를 낀 아주 젊고 예쁜 여자아이에게.."
     },
     {
      "speaker": "문지아",
      "text": "도저히..이런 일은....이건..말도..안..돼.....흑..",
      "expr": "sad"
     },
     {
      "speaker": "내레이션",
      "text": "지아는 그녀에게 다가갔다."
     },
     {
      "speaker": "문지아",
      "text": "너...네가 배후냐?",
      "expr": "angry"
     },
     {
      "speaker": "임유리",
      "text": "흐응....누구?",
      "expr": "base"
     },
     {
      "speaker": "문지아",
      "text": "네가 내 동생 죽였냐고!!!!!!!!!!!!!",
      "expr": "angry"
     },
     {
      "speaker": "임유리",
      "text": "무슨 말인지 모르겠는데요? 후흥...",
      "expr": "playful"
     },
     {
      "speaker": "내레이션",
      "text": "그때 불량배들이 지아를 둘러 쌓았다."
     },
     {
      "speaker": "불량배-X",
      "text": "이게 죽으려고 미쳤나...누구 앞에서 소릴 질러?",
      "expr": "angry"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10166",
   "after": [
    {
     "speaker": "임유리",
     "text": "언니 좀 하네요? ㅋㅋ",
     "expr": "playful"
    },
    {
     "speaker": "내레이션",
     "text": "유리는 피를 흘리고 있는 지아에게 명함을 하나 던져줬다."
    },
    {
     "speaker": "임유리",
     "text": "나 보고 싶으면 일루 와. 이거 보여주면 언니라도 올 수 있어요.",
     "expr": "playful"
    },
    {
     "speaker": "문지아",
     "text": "너....내가....기필코..",
     "expr": "hurt"
    }
   ],
   "afterTitle": "전투 후"
  },
  {
   "no": 7,
   "mana": 130,
   "type": "normal",
   "enemyName": "최진규",
   "title": "첫 번째 싸움",
   "enemies": {
    "ids": [
     "10419",
     "10166",
     "10166",
     "10163",
     "10163"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "지아는 칼에 베인 배를 붕대로 감쌓았다. 그리고 자신이 아끼던 단검을 꺼냈다."
     },
     {
      "speaker": "문지아",
      "text": "이걸..또 쓰게 될 줄은 몰랐는데...",
      "expr": "hurt"
     },
     {
      "speaker": "내레이션",
      "text": "지아는 울다가 지쳐 잠든 지철을 바라봤다.",
      "image": "img/story/ch6-06.webp"
     },
     {
      "speaker": "문지아",
      "text": "저 덩치만 큰 바보는..그래..두고 나 혼자 간다.",
      "expr": "sad"
     },
     {
      "speaker": "내레이션",
      "text": "지아는 칼 한 자루를 갖고 배척지를 빠져나왔다."
     },
     {
      "speaker": "내레이션",
      "text": "그리고 유리가 말한 것 같이 그곳까지 거짓말 같이 아무 제재 없이 왔다."
     },
     {
      "speaker": "최진규",
      "text": "와..진짜 왔네? 그렇게 빨리 죽고 싶은 거야?",
      "expr": "playful"
     },
     {
      "speaker": "문지아",
      "text": "와라!",
      "expr": "angry"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10419"
  },
  {
   "no": 8,
   "mana": 130,
   "type": "normal",
   "enemyName": "곽진영",
   "title": "두 번째 싸움",
   "enemies": {
    "ids": [
     "10035",
     "10167",
     "10167",
     "10166",
     "10166"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "문지아",
      "text": "하악..하악....",
      "expr": "hurt"
     },
     {
      "speaker": "내레이션",
      "text": "지아는 가까스로 최진규를 물리쳤다. 하지만 위에서 다른 남자가 내려오고 있었다."
     },
     {
      "speaker": "곽진영",
      "text": "하하하..누님...대단한데? 진규형을 저렇게..ㅋㅋㅋ",
      "expr": "playful",
      "image": "img/story/ch6-07.webp"
     },
     {
      "speaker": "문지아",
      "text": "하아...하악...그래..너도..와봐!!!!!!!!!!",
      "expr": "angry"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10035"
  },
  {
   "no": 9,
   "mana": 130,
   "type": "normal",
   "enemyName": "인창수",
   "title": "세 번째 싸움",
   "enemies": {
    "ids": [
     "10321",
     "10168",
     "10168",
     "10167",
     "10167"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "지아는 곽진영을 쓰러뜨렸지만, 온몸은 만신창이다."
     },
     {
      "speaker": "내레이션",
      "text": "그녀는 피를 뚝뚝 흘리며 천천히 걸어간다."
     },
     {
      "speaker": "인창수",
      "text": "아....진짜....저런 거 건들이기 싫은데...누님. 그냥 가면 안 될까?",
      "expr": "base"
     },
     {
      "speaker": "문지아",
      "text": "으아아아아아아악!!!! 너도...와봐!!!!!!!",
      "expr": "angry"
     },
     {
      "speaker": "인창수",
      "text": "하아...진짜...이건..좀..아닌데?",
      "expr": "surprised"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10321"
  },
  {
   "no": 10,
   "mana": 130,
   "type": "boss",
   "enemyName": "임유리",
   "title": "마지막 대답",
   "enemies": {
    "ids": [
     "10325",
     "10168",
     "10168",
     "10168",
     "10168"
    ]
   },
   "lines": {
    "default": [
     {
      "speaker": "인창수",
      "text": "컥..컥.......와..누님..강하네....",
      "expr": "hurt"
     },
     {
      "speaker": "내레이션",
      "text": "만신창이가 된 지아는 피를 토하며 죽은 오성의 눈을 감겨주고, 다시 천천히 걷는다."
     },
     {
      "speaker": "내레이션",
      "text": "마침내 그녀가 있는 곳까지 왔다. 그녀는 공허한 눈빛으로 와인을 마시고 있었다.",
      "image": "img/story/ch6-08.webp"
     },
     {
      "speaker": "임유리",
      "text": "후흥..진짜 여기까지 왔네요? 언니 장해요~",
      "expr": "playful"
     },
     {
      "speaker": "문지아",
      "text": "너..너...진짜..왜..왜 그런..거야!!!!!!!!!!!!!!!",
      "expr": "angry"
     },
     {
      "speaker": "임유리",
      "text": "지금 그런 게 궁금해요? 헤헤..",
      "expr": "playful"
     },
     {
      "speaker": "문지아",
      "text": "으아아악!!!!!",
      "expr": "angry"
     }
    ]
   },
   "party": {
    "forced": [
     "10110"
    ],
    "noMale": true,
    "maxGrade": "HIGH RARE",
    "exclude": [
     "10111"
    ]
   },
   "hero": [
    "10110"
   ],
   "bossId": "10325",
   "final": true,
   "after": [
    {
     "speaker": "임유리",
     "text": "헤헤헤...언니. 언니는 100년 지나도 나한테 안 된다니까~",
     "expr": "playful"
    },
    {
     "speaker": "내레이션",
     "text": "지아는 입에서 피를 왈칵 토했다.",
     "image": "img/story/ch6-09.webp"
    },
    {
     "speaker": "문지아",
     "text": "헉..헉....너.....도대체..왜...",
     "expr": "hurt"
    },
    {
     "speaker": "임유리",
     "text": "사실...음...언니네한테는 별로 관심 없어.",
     "expr": "base"
    },
    {
     "speaker": "문지아",
     "text": ".....근데.....왜...",
     "expr": "hurt"
    },
    {
     "speaker": "임유리",
     "text": "언니...옆에 나리라는 년 알아? 임나리. 나 같이 생긴 년..",
     "expr": "base"
    },
    {
     "speaker": "내레이션",
     "text": "임나리...그녀가 있었기에 지아는 배척지에서 살아남을 수 있었고, 많은 힘을 키울 수 있었다.",
     "image": "img/story/ch6-10.webp"
    },
    {
     "speaker": "내레이션",
     "text": "임나리는 그곳에서 구원자라고 불리던 소녀였다."
    },
    {
     "speaker": "임유리",
     "text": "그년이..내 사촌동생인데....내가 그거...좀 잡으려고 하거든여.",
     "expr": "base"
    },
    {
     "speaker": "임유리",
     "text": "근데, 언니네가 좀 방해가 되더라고..먼지만큼? 후흥..",
     "expr": "playful"
    },
    {
     "speaker": "문지아",
     "text": "그...그래서....이러는..거야?",
     "expr": "hurt"
    },
    {
     "speaker": "임유리",
     "text": "아..지겹다. 언니도 이제 재미없어졌어. 잘 가요~",
     "expr": "playful"
    }
   ],
   "afterTitle": "전투 후"
  }
 ],
 "tagline": "배척지에서 [여왕벌 클럽]이라는 조직을 형성해 질서를 확립했다. 불과 17세의 나이에...지금은 BAR를 운영하며 활기차게 지내는데...",
 "warning": "이 챕터에는 폭력·죽음 묘사가 포함되어 있어요.",
 "start": [
  {
   "speaker": "내레이션",
   "text": "배척지 008, 한때 가장 악명 높은 배척지로 유명했다."
  },
  {
   "speaker": "내레이션",
   "text": "하지만, 몇 년 전부터 이곳은 사람이 살 수 있는 배척지 중 하나로 소문이 퍼졌다."
  },
  {
   "speaker": "내레이션",
   "text": "그리고 그 중심에는 [여왕벌 클럽]이라는 무장 단체가 있다."
  },
  {
   "speaker": "내레이션",
   "text": "그곳의 주인은 3명, 문지아, 문지철, 문지예 남매다.",
   "image": "img/story/ch6-01.webp"
  },
  {
   "speaker": "내레이션",
   "text": "강력한 카리스마와 통솔력으로 전투를 지휘하는 문지아."
  },
  {
   "speaker": "내레이션",
   "text": "괴력으로 상대를 제압하는 문지철."
  },
  {
   "speaker": "내레이션",
   "text": "그리고 똑똑한 협상가 문지예. 이 남매는 배척지 008을 사람 살 수 있는 곳으로 만들었다.",
   "image": "img/story/ch6-02.webp"
  },
  {
   "speaker": "문지아",
   "text": "지예야~ 너희 오빠 또 사고 칠라..",
   "expr": "playful"
  },
  {
   "speaker": "문지예",
   "text": "에공...네, 언니. 제가 말릴게요..",
   "expr": "base"
  },
  {
   "speaker": "문지아",
   "text": "부탁해 우리 예쁜이~~",
   "expr": "playful"
  }
 ],
 "ending": [],
 "endingVideo": "5UXd2Yv5p3E"
});

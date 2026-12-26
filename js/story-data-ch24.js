// ===== 스토리 챕터 24 「체크메이트」 (시트 CH24 + 전투정리2 → python3 tools/story_import.py 24 로 생성. 직접 고쳐도 됨) =====
// 단일 루트(single) · 페이즈 14개. 초상화 = STORY_DATA.portraits · chapterPortraits[24]. 적 레벨은 전투정리2 적LV → enemies.boost
// 엔딩 영상 Dp5M5CRSkkw (시트 ending 칸, 11/27). 챕터 배경 ch_bg_24 · ch_bg_pc_24 (11/27 형님 Drive). 마나 재충전·중간 프리미엄 소환권은 형님 결정으로 안 씀 (11/26). 마지막 페이즈 스페셜 소환권 10장은 첫 클리어 때 서버 지급(기존 챕터 일반 소환권 10·심연석 50과 별개, 11/27).
window.STORY_DATA.chapters.push({
 "id": 24,
 "title": "CHAPTER 24",
 "subtitle": "체크메이트",
 "rewardCard": null,
 "hero": "10323",
 "single": true,
 "phases": [
  {
   "no": 1,
   "type": "normal",
   "enemyName": "폭도A",
   "title": "Seraph",
   "enemies": {
    "ids": [
     "10544",
     "10544",
     "10544",
     "10544",
     "10544"
    ],
    "boost": {
     "10544": {
      "HP": 238,
      "ATK": 50,
      "DEF": 50,
      "storyLv": 50,
      "power": 9048
     }
    },
    "levels": {
     "10544": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "나리는 자신이 가진 모든 자산과 능력을 쏟아, 어려운 사람을 돕는 데 최선을 다했다."
     },
     {
      "speaker": "내레이션",
      "text": "그래서 그녀는 배척지 5구역에, 소녀들을 위한 보호소를 열었다.",
      "image": "img/story/ch24-009.webp"
     },
     {
      "speaker": "내레이션",
      "text": "불행한 소녀들이 하나둘 모이기 시작했다."
     },
     {
      "speaker": "장아유",
      "text": "나리. 오늘도 문 앞에 아이가 한 명 더 와 있어.",
      "expr": "보통"
     },
     {
      "speaker": "장세유",
      "text": "배고프대. 내가 먼저 데려올게.",
      "expr": "보통"
     },
     {
      "speaker": "최지연",
      "text": "...내가 주변을 한 바퀴 돌고 올게. 요즘은 밤이 뒤숭숭하니까.",
      "expr": "보통"
     }
    ]
   },
   "party": {
    "forced": [
     "10323",
     "10338",
     "10336",
     "10418"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60,
     "10338": 60,
     "10336": 60,
     "10418": 60
    },
    "battleLevels": {
     "10323": 1,
     "10338": 1,
     "10336": 1,
     "10418": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10544",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "얼마 후, 스스로 지킬 수 있는 힘이 필요하다고 생각한 나리는, 그곳을 여성들만의 무력 집단 Seraph로 발전시켰다."
    },
    {
     "speaker": "내레이션",
     "text": "장아유, 장세유, 최지연. 뛰어난 정예들이, 나리의 곁을 지켰다.",
     "image": "img/story/ch24-015.webp"
    },
    {
     "speaker": "임나리",
     "text": "여기는...너희의 집이 될 거야. 적어도, 오늘은 안전하게.",
     "expr": "보통"
    },
    {
     "speaker": "내레이션",
     "text": "Seraph의 일원들은 배척지 5구역을 조금 더 살기 좋은 곳으로 만들기 위해, 나리를 중심으로 노력했다."
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 2,
   "type": "normal",
   "enemyName": "문지아",
   "title": "5구역의 bar",
   "enemies": {
    "ids": [
     "10110",
     "10111",
     "10112"
    ],
    "boost": {
     "10110": {
      "HP": 582,
      "ATK": 97,
      "DEF": 125,
      "storyLv": 60,
      "power": 47773
     },
     "10111": {
      "HP": 327,
      "ATK": 33,
      "DEF": 65,
      "storyLv": 60,
      "power": 15346
     },
     "10112": {
      "HP": 1109,
      "ATK": 228,
      "DEF": 134,
      "storyLv": 60,
      "power": 101144
     }
    },
    "levels": {
     "10110": 1,
     "10111": 1,
     "10112": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "배척지 5구역에는, 어떤 남매가 운영하는 bar가 있었다."
     },
     {
      "speaker": "내레이션",
      "text": "폭력 사건 중 적지 않은 수가 그 bar의 일원과 연관되어 있다는 소문이 돌았다."
     },
     {
      "speaker": "임나리",
      "text": "(지역의 안전에 방해가 되면...한 번은 확인해야 해.)",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 그곳을 오래 관찰했다. 그러나 그 bar는, 오히려 부랑자의 쉼터 같은 곳이었다."
     },
     {
      "speaker": "내레이션",
      "text": "공권력이 미치지 않는 배척지에서, 비교적 이성적이고 합리적인 기준을 제시하는 자경단의 역할을 하고 있었다."
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "noMale": true,
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10110",
   "mana": 150,
   "after": [
    {
     "speaker": "문지아",
     "text": "구경 잘 했어? 들어오든가, 아니면 돌아가.",
     "expr": "보통"
    },
    {
     "speaker": "임나리",
     "text": "...방해하려고 온 건 아니에요. 다만, 소문이 많아서요.",
     "expr": "보통"
    },
    {
     "speaker": "문지아",
     "text": "소문은 여기 흔한 거야. 우린 그냥, 우리 선에서 막을 뿐이야.",
     "expr": "보통"
    },
    {
     "speaker": "내레이션",
     "text": "오히려 나리는, 이후 그 bar의 주인 삼남매와 아주 가까운 사이가 되었다.",
     "image": "img/story/ch24-026.webp"
    },
    {
     "speaker": "임나리",
     "text": "(차갑고 냉정해 보이지만...따뜻한 사람들이야. 나는 그걸 알아.)",
     "expr": "기쁨"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 3,
   "type": "normal",
   "enemyName": "문지예",
   "title": "7일",
   "enemies": {
    "ids": [
     "10111"
    ],
    "boost": {
     "10111": {
      "HP": 297,
      "ATK": 30,
      "DEF": 59,
      "storyLv": 50,
      "power": 13938
     }
    },
    "levels": {
     "10111": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "그렇게 조금씩 안정되어 가던 중, bar를 실질적으로 운영하던 큰 언니가 울상이 되어 나리를 찾아왔다.",
      "image": "img/story/ch24-028.webp"
     },
     {
      "speaker": "문지아",
      "text": "지예가...사라졌어. 5구역에서 그 애를 건드릴 수 있는 자는 없을 텐데...",
      "expr": "슬픔"
     },
     {
      "speaker": "문지아",
      "text": "그럼...다른 지역에서 흘러들어 온 건가?",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "배척지는 각각 분리되어 있었다."
     },
     {
      "speaker": "내레이션",
      "text": "통일정부에서는 배척지끼리 연합해 반란을 일으킬 것을 두려워했고, 배척지 사이의 물리적 통제는 철저했다."
     },
     {
      "speaker": "임나리",
      "text": "그렇다면...범인은 다른 배척지가 아니라, 안전지대 쪽에 있어요.",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "bar의 주인은 평소 차갑고 냉정해 보여도 따뜻한 사람이었고, 나리도 그 점을 잘 알고 있었다."
     },
     {
      "speaker": "내레이션",
      "text": "나리는 자신의 힘을 이용해, bar의 주인이 안전지대에서 혈육을 찾을 수 있도록 도와주었다."
     },
     {
      "speaker": "문지아",
      "text": "...고마워. 나리야...",
      "expr": "슬픔"
     }
    ]
   },
   "party": {
    "forced": [
     "10325",
     "10256",
     "10462"
    ],
    "mustLive": [
     "10325"
    ],
    "levels": {
     "10325": 60,
     "10256": 60,
     "10462": 60
    },
    "battleLevels": {
     "10325": 1,
     "10256": 1,
     "10462": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10111",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "그리고 7일 뒤, 차가운 소식이 돌아왔다. bar의 막내 지예는, 끝내 돌아오지 못했다."
    },
    {
     "speaker": "내레이션",
     "text": "이후 bar의 주인 남매는 실종되었고, bar는 폐쇄되었다.",
     "image": "img/story/ch24-038.webp"
    },
    {
     "speaker": "임나리",
     "text": "(왜...왜 이곳까지...)",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 4,
   "type": "normal",
   "enemyName": "최지연",
   "title": "한 날 한 시",
   "enemies": {
    "ids": [
     "10418",
     "10338",
     "10336"
    ],
    "boost": {
     "10418": {
      "HP": 1036,
      "ATK": 133,
      "DEF": 133,
      "storyLv": 50,
      "power": 109119
     },
     "10338": {
      "HP": 531,
      "ATK": 119,
      "DEF": 104,
      "storyLv": 50,
      "power": 42328
     },
     "10336": {
      "HP": 506,
      "ATK": 116,
      "DEF": 96,
      "storyLv": 50,
      "power": 41656
     }
    },
    "levels": {
     "10418": 1,
     "10338": 1,
     "10336": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "얼마 후, Seraph에도 큰일이 일어났다."
     }
    ]
   },
   "party": {
    "forced": [
     "10325",
     "10256",
     "10462"
    ],
    "mustLive": [
     "10325"
    ],
    "levels": {
     "10325": 60,
     "10256": 60,
     "10462": 60
    },
    "battleLevels": {
     "10325": 1,
     "10256": 1,
     "10462": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10418",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "나리가 본가가 있는 SSS급 안전지대에 가, 자리를 비운 사이였다."
    },
    {
     "speaker": "내레이션",
     "text": "5구역의 부랑자들이 Seraph를 침범했다. 나리가 급히 돌아왔을 때, 보호소는 이미 적막했다.",
     "image": "img/story/ch24-042.webp"
    },
    {
     "speaker": "임나리",
     "text": "아유...? 세유...? 지연아...!",
     "expr": "놀람"
    },
    {
     "speaker": "내레이션",
     "text": "장아유, 장세유, 최지연. 뛰어난 정예가 있었음에도, 그 뛰어난 멤버들조차 한날한시에 쓰러져 있었다.",
     "image": "img/story/ch24-044.webp"
    },
    {
     "speaker": "내레이션",
     "text": "그 이상의 광경은...보이지 않았다."
    },
    {
     "speaker": "임나리",
     "text": "거짓말이야...이런 건, 말이 안 돼...",
     "expr": "슬픔"
    },
    {
     "speaker": "임나리",
     "text": "(5구역 부랑자 중 아유와 세유를 이길 수 있는 능력자는 없어.)",
     "expr": "분노"
    },
    {
     "speaker": "임나리",
     "text": "(5구역 부랑자 중 최지연에게 이길 수 있는 능력자도 없어.)",
     "expr": "분노"
    },
    {
     "speaker": "임나리",
     "text": "(심지어 최지연과 장아유, 장세유를 동시에...어디에도 없어.)",
     "expr": "분노"
    },
    {
     "speaker": "임나리",
     "text": "(내가...내가 없었기 때문에...)",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 5,
   "type": "normal",
   "enemyName": "폭도B",
   "title": "피해자",
   "enemies": {
    "ids": [
     "10545",
     "10544",
     "10544",
     "10544",
     "10544"
    ],
    "boost": {
     "10545": {
      "HP": 238,
      "ATK": 59,
      "DEF": 40,
      "storyLv": 50,
      "power": 9119
     },
     "10544": {
      "HP": 238,
      "ATK": 50,
      "DEF": 50,
      "storyLv": 50,
      "power": 9048
     }
    },
    "levels": {
     "10545": 1,
     "10544": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "나리는 믿을 수 없었다. 피눈물을 쏟으며 절규했고, 눈에 보이는 5구역의 부랑자를 그대로 두지 않았다."
     },
     {
      "speaker": "임나리",
      "text": "왜...왜 그들을...!",
      "expr": "분노"
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10545",
   "mana": 200,
   "after": [
    {
     "speaker": "폭도B",
     "text": "자, 잠시...우리 그런 거 아니에요...!"
    },
    {
     "speaker": "폭도A",
     "text": "제발...우리도..."
    },
    {
     "speaker": "내레이션",
     "text": "그들은 공포에 질린 눈으로 나리를 보며 애원했다. 그 눈빛은 명확했다."
    },
    {
     "speaker": "내레이션",
     "text": "우리도 피해자예요. 제발..."
    },
    {
     "speaker": "내레이션",
     "text": "그날의 뒷모습은, 오래 기록되지 않았다. 나리는 주먹을 쥔 채, 그 자리에 서 있었다.",
     "image": "img/story/ch24-057.webp"
    },
    {
     "speaker": "임나리",
     "text": "(이게...내가 원하던 최선이었나...)",
     "expr": "슬픔"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 6,
   "type": "normal",
   "enemyName": "폭도B",
   "title": "선물",
   "enemies": {
    "ids": [
     "10545",
     "10544",
     "10544",
     "10544",
     "10544"
    ],
    "boost": {
     "10545": {
      "HP": 238,
      "ATK": 59,
      "DEF": 40,
      "storyLv": 50,
      "power": 9119
     },
     "10544": {
      "HP": 238,
      "ATK": 50,
      "DEF": 50,
      "storyLv": 50,
      "power": 9048
     }
    },
    "levels": {
     "10545": 1,
     "10544": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "며칠 후, 그녀에게 문자가 왔다."
     },
     {
      "speaker": "내레이션",
      "text": "우리 동생...언니 선물 잘 받았니? 왜 죄 없는 애들을 그렇게 죽여 대니?"
     },
     {
      "speaker": "임나리",
      "text": "...!",
      "expr": "놀람"
     }
    ]
   },
   "party": {
    "forced": [
     "10325",
     "10256",
     "10462"
    ],
    "mustLive": [
     "10325"
    ],
    "levels": {
     "10325": 60,
     "10256": 60,
     "10462": 60
    },
    "battleLevels": {
     "10325": 1,
     "10256": 1,
     "10462": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10545",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "메시지를 본 나리는 경악했다.",
     "image": "img/story/ch24-062.webp"
    },
    {
     "speaker": "임나리",
     "text": "(임유리...)",
     "expr": "놀람"
    },
    {
     "speaker": "임나리",
     "text": "(내가 10년 간 잊고 있었던...그 이름...)",
     "expr": "놀람"
    },
    {
     "speaker": "임나리",
     "text": "(네가 왜????)",
     "expr": "분노"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 7,
   "type": "normal",
   "enemyName": "강나빛",
   "title": "함정이에요",
   "enemies": {
    "ids": [
     "10002",
     "10196",
     "10197",
     "10198",
     "10199"
    ],
    "boost": {
     "10002": {
      "HP": 67,
      "ATK": 22,
      "DEF": 16,
      "storyLv": 50,
      "power": 1196
     },
     "10196": {
      "HP": 119,
      "ATK": 15,
      "DEF": 15,
      "storyLv": 50,
      "power": 1601
     },
     "10197": {
      "HP": 119,
      "ATK": 15,
      "DEF": 15,
      "storyLv": 50,
      "power": 1601
     },
     "10198": {
      "HP": 119,
      "ATK": 15,
      "DEF": 15,
      "storyLv": 50,
      "power": 1601
     },
     "10199": {
      "HP": 218,
      "ATK": 30,
      "DEF": 30,
      "storyLv": 50,
      "power": 7576
     }
    },
    "levels": {
     "10002": 1,
     "10196": 1,
     "10197": 1,
     "10198": 1,
     "10199": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "나리는 준비했다. 아니, 준비라기엔 너무나 치밀했다."
     },
     {
      "speaker": "내레이션",
      "text": "임유리가 어떤 존재인지, 그녀는 누구보다 잘 알고 있었다. 임씨 집안의 여성들 중에서도 손꼽히는 재능, 그리고 그 특유의 악마적 기질."
     },
     {
      "speaker": "내레이션",
      "text": "하지만 나리도 임씨 집안의 여성이었다. 그녀가 가진 것은 자비심뿐만이 아니었다."
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10002",
   "mana": 200,
   "after": [
    {
     "speaker": "강나빛",
     "text": "가지 마세요. 함정이에요.",
     "expr": "슬픔"
    },
    {
     "speaker": "임나리",
     "text": "아유도, 세유도, 지연이도...모두 나 때문에 죽었어. 내가 끝내야 해.",
     "expr": "슬픔"
    },
    {
     "speaker": "내레이션",
     "text": "나리는 고개를 저었다. Seraph의 잔존 멤버들은 더 이상 말리지 못했다."
    },
    {
     "speaker": "내레이션",
     "text": "나리는 3일 밤낮을 준비했다. 임유리의 저택 구조, 경비 배치, 각성 능력의 특성까지. 그녀는 자신의 모든 것을 걸었다.",
     "image": "img/story/ch24-072.webp"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 8,
   "type": "normal",
   "enemyName": "한서린",
   "title": "하수구",
   "enemies": {
    "ids": [
     "10506",
     "10507",
     "10462",
     "10256",
     "10072"
    ],
    "boost": {
     "10506": {
      "HP": 445,
      "ATK": 82,
      "DEF": 104,
      "storyLv": 50,
      "power": 32142
     },
     "10507": {
      "HP": 519,
      "ATK": 104,
      "DEF": 84,
      "storyLv": 50,
      "power": 34891
     },
     "10462": {
      "HP": 198,
      "ATK": 30,
      "DEF": 30,
      "storyLv": 50,
      "power": 6249
     },
     "10256": {
      "HP": 218,
      "ATK": 40,
      "DEF": 59,
      "storyLv": 50,
      "power": 10660
     },
     "10072": {
      "HP": 494,
      "ATK": 52,
      "DEF": 109,
      "storyLv": 50,
      "power": 26205
     }
    },
    "levels": {
     "10506": 1,
     "10507": 1,
     "10462": 1,
     "10256": 1,
     "10072": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "임유리의 저택은 안전지대 중심부의 거대한 저택이었다."
     },
     {
      "speaker": "내레이션",
      "text": "나리는 정문이 아닌, 측면의 하수구를 통해 침투했다.",
      "image": "img/story/ch24-074.webp"
     },
     {
      "speaker": "임나리",
      "text": "(임씨 집안 사람들이 가장 싫어하는 게 더러운 것이라는 걸...알았으니까.)",
      "expr": "보통"
     },
     {
      "speaker": "임나리",
      "text": "(여기 경비가 가장 허술할 거야.)",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "예상은 적중했다."
     },
     {
      "speaker": "한서린",
      "text": "...잠깐. 누가 왔나."
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10506",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "나리는 그림자처럼 저택 내부를 누볐다.",
     "image": "img/story/ch24-079.webp"
    },
    {
     "speaker": "내레이션",
     "text": "임유리의 방은 3층 가장 안쪽이었다."
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 9,
   "type": "normal",
   "enemyName": "임유리",
   "title": "언니가 기다렸어",
   "enemies": {
    "ids": [
     "10325"
    ],
    "boost": {
     "10325": {
      "HP": 1898,
      "ATK": 242,
      "DEF": 242,
      "storyLv": 50,
      "power": 223053
     }
    },
    "levels": {
     "10325": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "문을 열자, 임유리가 소파에 앉아 와인을 마시고 있었다.",
      "image": "img/story/ch24-081.webp"
     },
     {
      "speaker": "임유리",
      "text": "어머, 나리야. 진짜 왔네? 언니가 기다렸어.",
      "expr": "기쁨"
     },
     {
      "speaker": "임나리",
      "text": "유리 언니...왜 이런 짓을?",
      "expr": "분노"
     },
     {
      "speaker": "임유리",
      "text": "왜냐고?",
      "expr": "보통"
     },
     {
      "speaker": "임유리",
      "text": "재밌으니까? 아니, 그보다...나리야, 너 임씨 집안에서 혜리X 다음으로 재미없는 애였잖아.",
      "expr": "기쁨"
     },
     {
      "speaker": "임유리",
      "text": "그런데 갑자기 배척지에서 뭘 하는 거야? 보호소? Seraph? 하하, 너 정말 웃겨.",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 대답 대신 주변을 살폈다."
     },
     {
      "speaker": "임나리",
      "text": "(유리 능력은 강력하지만...집중력이 흐트러지면 약해져.)",
      "expr": "보통"
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "maxGrade": "SUPER RARE",
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10325",
   "mana": 150,
   "after": [
    {
     "speaker": "임나리",
     "text": "언니, 나도 임씨 집안 사람이야.",
     "expr": "보통"
    },
    {
     "speaker": "임유리",
     "text": "그래서? 너 각성자도 아니잖아.",
     "expr": "기쁨"
    },
    {
     "speaker": "내레이션",
     "text": "맞는 말이었다. 나리는 각성자가 아니었다."
    },
    {
     "speaker": "내레이션",
     "text": "하지만 그녀에게는, 임씨 집안의 여성으로서 타고난 전투 센스가 있었다."
    },
    {
     "speaker": "내레이션",
     "text": "그리고 그 센스는, 각성자의 능력을 뛰어넘을 수 있었다.",
     "image": "img/story/ch24-093.webp"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 10,
   "type": "normal",
   "enemyName": "임나리",
   "title": "끝났어",
   "enemies": {
    "ids": [
     "10323"
    ],
    "boost": {
     "10323": {
      "HP": 2001,
      "ATK": 259,
      "DEF": 224,
      "storyLv": 50,
      "power": 281972
     }
    },
    "levels": {
     "10323": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "임유리가 손을 휘두르자, 주변의 칼날이 나리를 향해 날아왔다."
     },
     {
      "speaker": "임나리",
      "text": "...!",
      "expr": "분노"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 재빠르게 몸을 낮추고, 벽을 차고 도약해 유리의 측면으로 파고들었다.",
      "image": "img/story/ch24-096.webp"
     },
     {
      "speaker": "임유리",
      "text": "오오!",
      "expr": "놀람"
     }
    ]
   },
   "party": {
    "forced": [
     "10325"
    ],
    "mustLive": [
     "10325"
    ],
    "levels": {
     "10325": 60
    },
    "battleLevels": {
     "10325": 1
    },
    "maxGrade": "SUPER RARE",
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10323",
   "mana": 150,
   "after": [
    {
     "speaker": "내레이션",
     "text": "유리가 당황한 순간, 나리는 유리의 팔을 꺾고 목을 조였다."
    },
    {
     "speaker": "임유리",
     "text": "크윽...!",
     "expr": "다침"
    },
    {
     "speaker": "임나리",
     "text": "언니, 끝났어.",
     "expr": "분노"
    },
    {
     "speaker": "내레이션",
     "text": "그러나 임유리가 웃었다."
    },
    {
     "speaker": "임유리",
     "text": "끝? 나리야...이제 시작이야.",
     "expr": "기쁨"
    },
    {
     "speaker": "내레이션",
     "text": "그 순간, 유리의 몸에서 엄청난 에너지가 뿜어져 나왔다. 나리는 튕겨져 나가 벽에 부딪혔다.",
     "image": "img/story/ch24-103.webp"
    },
    {
     "speaker": "임나리",
     "text": "각성...했어?",
     "expr": "놀람"
    },
    {
     "speaker": "임유리",
     "text": "헤헤헤...내가 말 안 했던가?",
     "expr": "기쁨"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 11,
   "type": "normal",
   "enemyName": "임유리",
   "title": "이제 시작이야",
   "enemies": {
    "ids": [
     "10325"
    ],
    "boost": {
     "10325": {
      "HP": 1898,
      "ATK": 242,
      "DEF": 242,
      "storyLv": 50,
      "power": 223053
     }
    },
    "levels": {
     "10325": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "임유리의 각성능력은, 이전과 차원이 달랐다."
     },
     {
      "speaker": "내레이션",
      "text": "나리는 필사적으로 저항했지만, 각성한 유리 앞에서는 역부족이었다."
     },
     {
      "speaker": "임유리",
      "text": "나리야, 너 정말 대단했어. 각성자도 아닌데 나를 이길 뻔했잖아.",
      "expr": "기쁨"
     }
    ]
   },
   "party": {
    "forced": [
     "10323"
    ],
    "mustLive": [
     "10323"
    ],
    "levels": {
     "10323": 60
    },
    "battleLevels": {
     "10323": 1
    },
    "maxGrade": "HIGH RARE",
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10325",
   "mana": 150,
   "after": [
    {
     "speaker": "내레이션",
     "text": "유리가 나리의 머리카락을 쓸어 올리며 말했다."
    },
    {
     "speaker": "임유리",
     "text": "그럼...이제 안녕.",
     "expr": "기쁨"
    },
    {
     "speaker": "임나리",
     "text": "언니...",
     "expr": "슬픔"
    },
    {
     "speaker": "내레이션",
     "text": "유리의 손에서 염동력이 일었다. 그 충격이 나리의 몸을 흔들었다.",
     "image": "img/story/ch24-112.webp"
    },
    {
     "speaker": "임나리",
     "text": "크...억...",
     "expr": "다침"
    },
    {
     "speaker": "내레이션",
     "text": "나리는 바닥에 무너졌다. 유리는 나리를 내려다보며 웃었다."
    },
    {
     "speaker": "임유리",
     "text": "역시 임씨 집안 여자는...재미있어. 너무 쉽게 끝나면 재미없잖아.",
     "expr": "기쁨"
    },
    {
     "speaker": "내레이션",
     "text": "유리는 나리를 쓰레기 하치장에 버렸다. 배척지와 안전지대의 경계, 아무도 관심 갖지 않는 곳이었다."
    },
    {
     "speaker": "임유리",
     "text": "잘 가, 나리야. 다음 생엔...좀 더 재밌는 애로 태어나.",
     "expr": "기쁨"
    },
    {
     "speaker": "내레이션",
     "text": "시간이 흘렀다. 쓰레기 하치장에 남겨진 나리는 차가워졌고, 아무도 그녀를 찾지 않았다.",
     "image": "img/story/ch24-118.webp"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 12,
   "type": "normal",
   "enemyName": "임나리",
   "title": "일어나",
   "enemies": {
    "ids": [
     "10323"
    ],
    "boost": {
     "10323": {
      "HP": 2001,
      "ATK": 259,
      "DEF": 224,
      "storyLv": 50,
      "power": 281972
     }
    },
    "levels": {
     "10323": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "그리고 어느 날, 그곳에 한 남자가 나타났다."
     },
     {
      "speaker": "내레이션",
      "text": "붉은 머리. 절대자라 불리는 남자, 김성진."
     },
     {
      "speaker": "내레이션",
      "text": "그는 쓰레기 더미 속에서 임나리를 발견하고, 눈을 빛냈다.",
      "image": "img/story/ch24-121.webp"
     },
     {
      "speaker": "김성진",
      "text": "좋은 그릇이 버려졌다...",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "그는 나리를 살폈다. 임씨 집안의 피. 각성하지 못했지만 뛰어난 신체. 그리고 무엇보다, 강한 의지."
     },
     {
      "speaker": "내레이션",
      "text": "마지막 순간까지 저항한 흔적이, 고스란히 남아 있었다."
     }
    ]
   },
   "party": {
    "forced": [
     "10060"
    ],
    "mustLive": [
     "10060"
    ],
    "levels": {
     "10060": 60
    },
    "battleLevels": {
     "10060": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10323",
   "mana": 200,
   "after": [
    {
     "speaker": "김성진",
     "text": "이 정도면...충분하다...",
     "expr": "보통"
    },
    {
     "speaker": "내레이션",
     "text": "김성진은 손을 나리의 이마에 얹었다. 어둠의 에너지가 나리의 몸속으로 흘러 들어갔다.",
     "image": "img/story/ch24-126.webp"
    },
    {
     "speaker": "김성진",
     "text": "일어나라...",
     "expr": "보통"
    },
    {
     "speaker": "내레이션",
     "text": "나리의 몸이 떨렸다. 그리고 천천히, 눈을 떴다."
    },
    {
     "speaker": "임나리",
     "text": "...",
     "expr": "보통"
    },
    {
     "speaker": "김성진",
     "text": "네 이름은 임나리... 기억 나는가?",
     "expr": "보통"
    },
    {
     "speaker": "내레이션",
     "text": "나리는 고개를 저었다. 아무것도 기억나지 않았다. 자신의 이름조차, 자신이 누구였는지조차."
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 13,
   "type": "normal",
   "enemyName": "폭도B",
   "title": "시험",
   "enemies": {
    "ids": [
     "10545",
     "10545",
     "10545",
     "10545",
     "10545"
    ],
    "boost": {
     "10545": {
      "HP": 238,
      "ATK": 59,
      "DEF": 40,
      "storyLv": 50,
      "power": 9119
     }
    },
    "levels": {
     "10545": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "김성진",
      "text": "괜찮다. 중요하지 않다.",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 자신의 손을 바라보았다. 이상하게도 힘이 느껴졌다. 그러나 그와 동시에, 가슴 한구석이 아렸다.",
      "image": "img/story/ch24-133.webp"
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "왜...이렇게 아프지?",
      "expr": "보통"
     },
     {
      "speaker": "김성진",
      "text": "네가...잊지 못한 무언가 있기 때문이다.",
      "expr": "보통"
     },
     {
      "speaker": "김성진",
      "text": "넌 나를 위해 일한다. 거부는 죽음이다.",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 고개를 숙였다. 거부할 힘도, 거부할 이유도 없었다. 그녀는 아무것도 기억나지 않았으니까."
     },
     {
      "speaker": "김성진",
      "text": "우선...몸이 기억하는지 보자. 가서, 저것들을 끝마쳐.",
      "expr": "보통"
     }
    ]
   },
   "party": {
    "forced": [
     "10546"
    ],
    "mustLive": [
     "10546"
    ],
    "levels": {
     "10546": 100
    },
    "battleLevels": {
     "10546": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10545",
   "mana": 200,
   "rules": {
    "maxTurns": 20
   }
  },
  {
   "no": 14,
   "type": "boss",
    "specialTickets": 10,
   "enemyName": "임유리",
   "title": "찾아야 해요",
   "enemies": {
    "ids": [
     "10325",
     "10325",
     "10325",
     "10325",
     "10325",
     "10325"
    ],
    "boost": {
     "10325": {
      "HP": 1898,
      "ATK": 242,
      "DEF": 242,
      "storyLv": 50,
      "power": 223053
     }
    },
    "levels": {
     "10325": 1
    }
   },
   "lines": {
    "default": [
     {
      "speaker": "내레이션",
      "text": "하지만 머릿속에, 희미하게 남아 있는 것들이 있었다."
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "(...언니...)",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "애틋한 목소리. 따뜻한 손길. 그리고."
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "(...너...)",
      "expr": "분노"
     },
     {
      "speaker": "내레이션",
      "text": "이름 모를 누군가에 대한 증오. 머릿속에서 지워지지 않는 감정들."
     },
     {
      "speaker": "내레이션",
      "text": "애틋함 셋. 그리고 제거해야 할 하나."
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "이게...뭐지?",
      "expr": "슬픔"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 자신의 가슴을 움켜쥐었다.",
      "image": "img/story/ch24-146.webp"
     },
     {
      "speaker": "김성진",
      "text": "일어서라.",
      "expr": "기쁨"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 아무 말 없이 일어섰다. 그녀의 눈에는 아무 감정도 없었다."
     },
     {
      "speaker": "내레이션",
      "text": "그러나 머릿속에는, 지워지지 않는 무언가가 계속 맴돌고 있었다."
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "(...유리...)",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "그 이름이 떠오를 때마다 가슴이 아팠다. 그러나 동시에, 손끝이 떨렸다."
     },
     {
      "speaker": "내레이션",
      "text": "분노인지, 슬픔인지, 아니면 그리움인지. 나리는 알 수 없었다. 그저...그 이름을 기억하고 있었다."
     },
     {
      "speaker": "내레이션",
      "text": "그리고 그 이름을 가진 자를, 반드시 찾아내야 한다는 것만은 확실했다."
     },
     {
      "speaker": "김성진",
      "text": "하고 싶은 게 있는가?",
      "expr": "보통"
     },
     {
      "speaker": "내레이션",
      "text": "나리는 천천히 고개를 들었다. 그녀의 눈빛은, 전과는 달랐다."
     },
     {
      "speaker": "임나리",
      "slug": "im_nari_awaken",
      "text": "찾아야 해요.",
      "expr": "보통"
     },
     {
      "speaker": "김성진",
      "text": "누구를 말인가?",
      "expr": "보통"
     }
    ]
   },
   "party": {
    "forced": [
     "10546",
     "10312"
    ],
    "mustLive": [],
    "levels": {
     "10546": 100,
     "10312": 100
    },
    "battleLevels": {
     "10546": 1,
     "10312": 1
    },
    "solo": true
   },
   "hero": [
    "10323"
   ],
   "bossId": "10325",
   "mana": 200,
   "after": [
    {
     "speaker": "내레이션",
     "text": "나리는 대답하지 않았다. 그저, 희미하게 웃었다."
    },
    {
     "speaker": "내레이션",
     "text": "새로운 악마가 탄생한 순간이었다.",
     "image": "img/story/ch24-159.webp"
    }
   ],
   "afterTitle": "전투 후",
   "rules": {
    "maxTurns": 20,
    "revive": [
     {
      "id": "10325",
      "delay": 2
     }
    ]
   },
   "awaken": {
    "on": "10546",
    "id": "10060",
    "storyLevel": 100,
    "battleLevel": 1
   },
   "final": true
  }
 ],
 "tagline": "",
 "warning": "이 챕터에는 폭력·폭동·죽음 묘사가 포함되어 있어요.",
 "start": [
  {
   "speaker": "내레이션",
   "text": "임나리는, 그 유명한 임씨 집안의 여성이었다."
  },
  {
   "speaker": "내레이션",
   "text": "사촌언니 임유리. 사촌동생 임혜리. 그리고 친언니 둘."
  },
  {
   "speaker": "내레이션",
   "text": "그녀는 SDC우주항공의 회장 임재훈의 막내딸로서, 태생부터 모든 것을 가진 존재였다."
  },
  {
   "speaker": "내레이션",
   "text": "나리의 언니들은 임씨 집안 여성답게, 악마 같은 기질을 타고났다."
  },
  {
   "speaker": "내레이션",
   "text": "그러나 특이하게도, 임혜리와 임나리는 그런 기질이 없었다.",
   "image": "img/story/ch24-006.webp"
  },
  {
   "speaker": "임나리",
   "text": "(나는...그냥, 할 수 있는 일을 하고 싶을 뿐이야.)",
   "expr": "보통"
  }
 ],
 "ending": [],
 "endingVideo": "Dp5M5CRSkkw"
});

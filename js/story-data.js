// ===== 스토리 모드 데이터 (대사·챕터 구성) =====
// 대사는 여기만 고치면 됩니다. speaker: 화자 이름, portrait: 'starter'(고른 캐릭터) | 'enemy'(이번 페이즈 첫 적) | 카드 id | null(나레이션)
// lines.default 는 공통 대사, lines[카드id] 가 있으면 그 캐릭터를 골랐을 때 그 대사를 씁니다.
window.STORY_DATA = {
  // 오프닝: 메인 스토리 첫 진입 시 1번 재생. video 경로를 넣으면 영상, 비어 있으면 자리표시 화면
  opening: { video: 'video/opening.mp4', poster: 'img/story/opening_poster.webp', title: 'OPENING', text: '' },
  starters: [
    { id: '10111', name: '문지예', tagline: '🔒' },
    { id: '10265', name: '용지혜', tagline: '🔒' },
    { id: '10224', name: '안리', tagline: '🔒' },
  ],
  // 스탯 포인트는 폐지 (2026-11-29). 포인트 1당 상승량 공식은 예전 강화 표시용으로만 남김
  statPoints: { normal: 0, boss: 0 },
  statPerPoint: { ATK: 1, HP: 5, DEF: 1 },
  // 같은 스탯에 넣은 포인트: statFull 개까지는 위 상승량 그대로, 그 뒤로는 절반 (합계는 버림)
  // 한 스탯에는 그 카드에 넣은 포인트 합계의 절반(올림)까지만. 예) 합계 7 → 한 스탯 최대 4
  statFull: 5,
  // 스탯 규칙 버전. 2 = 위 규칙 (예전 분배는 한 번 전부 돌려줌)
  statRuleV: 2,
  // 기본 리더 스킬 (스토리 전용): 리더 카드의 속성(class) 효과 + 클래스(attribute) 효과를 더해 아군 전체에 적용 (리더가 필드에 있는 동안).
  // atk·def·hp = 아군 비율, eAtk·eDef = 적 전체 감소 비율. 리더가 쓰러지면 효과가 꺼지고 아군 진영 HP −30% (1전투 1번)
  leader: {
    deathPenalty: 0.3,
    el: {
      FIRE: { name: '불', atk: 0.05 }, ICE: { name: '얼음', def: 0.05 }, WIND: { name: '바람', hp: 0.05 },
      DARK: { name: '어둠', atk: 0.03, hp: 0.03 }, LIGHT: { name: '빛', def: 0.03, hp: 0.03 }, ABYSS: { name: '심연', atk: 0.04, def: 0.02 }, VOID: { name: '공허', atk: 0.05, def: 0.03 },
    },
    cls: {
      CHARGE: { name: '돌격', atk: 0.03 }, DEFENSE: { name: '방어', def: 0.04 }, CRUSH: { name: '분쇄', atk: 0.02, def: 0.02 }, SUPPORT: { name: '지원', hp: 0.04 },
      DISTURB: { name: '교란', eAtk: 0.03 }, FASCINATION: { name: '매혹', eDef: 0.03 },
      OVERWHELMING: { name: '압도', atk: 0.05, def: 0.05 }, FURIOUS: { name: '격노', atk: 0.05, eDef: 0.05 },
      PHENOMENAL: { name: '경이', atk: 0.03, def: 0.03, hp: 0.04 }, EXTERMINATE: { name: '섬멸', atk: 0.04, eDef: 0.03, eAtk: 0.02 },
      BALANCE: { name: '균형', def: 0.04, hp: 0.04 }, UNLIMITED: { name: '무한', atk: 0.06, eDef: 0.03 },
    },
  },
  // 스토리 전투: 출전 카드 최대 장수 (전부 필드에서 시작, 손패·드로우 없음)
  battleCards: 5,
  // 보스전 상대 진영 HP: 챕터 순서대로 (챕터 1 = 500, 이후 챕터 1의 +50%씩). 표보다 뒤 챕터는 마지막 값 + 250씩.
  // 페이즈에 baseHp 를 직접 적으면 그 값이 우선. 보스 카드는 페이즈의 bossId → enemyName 과 같은 이름의 카드 → (ids 지정 시) 첫 카드 → 가장 강한 카드 순으로 정함
  bossBaseHp: [500, 750, 1000, 1250, 1500],
  chapters: [
    {
      id: 1, title: 'CHAPTER 1', subtitle: 'THE BRUTAL CITY',
      rewardCard: 'NORMAL',
      // 페이즈 첫 클리어 고정 보상 카드 (모든 루트 동일, 이미 있으면 한 장 더). js/story-clear-rewards.js 가 최종 값을 덮어씀
      rewardCards: { 1: '10248', 2: '10093', 3: '10298', 4: '10081', 5: '10308' },   // 예유진·남태은·이명진·김후·이윤이
      phases: [
        // enemyName: 전투 화면 상대 이름 / enemies: 노멀 카드 power 순위 구간 [from, to) 에서 count 장 / 또는 ids: ['카드id', ...] 로 직접 지정
        { no: 1, mana: 110, type: 'normal', enemyName: '적군', title: '(페이즈 1 제목)', tip: '출전 카드가 모두 필드에서 시작해요. 내 카드를 누르고 상대 카드를 눌러 공격해 보세요.', enemies: { count: 1, rank: [0, 30] },
          lines: { default: [
            { speaker: null, portrait: null, text: '(나레이션 대사 자리)' },
            { speaker: 'starter', portrait: 'starter', text: '(주인공 대사 자리)' },
            { speaker: 'enemy', portrait: 'enemy', text: '(적 대사 자리)' },
          ] } },
        { no: 2, mana: 110, type: 'normal', enemyName: '적군', title: '(페이즈 2 제목)', tip: 'MP가 차면 스킬을 쓸 수 있어요. 카드를 눌러 확인해 보세요.', enemies: { count: 2, rank: [0, 50] },
          lines: { default: [ { speaker: 'starter', portrait: 'starter', text: '(대사 자리)' }, { speaker: 'enemy', portrait: 'enemy', text: '(대사 자리)' } ] } },
        { no: 3, mana: 110, type: 'normal', enemyName: '적군', title: '(페이즈 3 제목)', tip: '상대 카드를 쓰러뜨리면 상대 MP 일부를 흡수해요.', enemies: { count: 2, rank: [30, 90] },
          lines: { default: [ { speaker: 'starter', portrait: 'starter', text: '(대사 자리)' }, { speaker: 'enemy', portrait: 'enemy', text: '(대사 자리)' } ] } },
        { no: 4, mana: 110, type: 'normal', enemyName: '적군', title: '(페이즈 4 제목)', tip: '속성 상성을 이용하면 더 큰 피해를 줄 수 있어요.', enemies: { count: 3, rank: [50, 120] },
          lines: { default: [ { speaker: 'starter', portrait: 'starter', text: '(대사 자리)' }, { speaker: 'enemy', portrait: 'enemy', text: '(대사 자리)' } ] } },
        { no: 5, mana: 110, type: 'boss', enemyName: '보스', title: '(보스전 제목)', tip: '보스전! 👑 보스는 진영 안에 있어 쓰러지지 않아요. 다른 카드를 피하거나 쓰러뜨리고 상대 진영 HP를 0으로 만드세요.', enemies: { count: 4, rank: [120, 203] },
          lines: { default: [ { speaker: 'enemy', portrait: 'enemy', text: '(보스 대사 자리)' }, { speaker: 'starter', portrait: 'starter', text: '(대사 자리)' } ] } },
      ],
    },
  ],
};

// ===== 문지예 전용 챕터 1 「브레이크」 (원문: 사용자 확정 대본, 수정 금지) =====
// 고른 캐릭터가 문지예일 때만 위 기본값을 덮어씁니다. 화자 이름과 같은 카드가 있으면 그 카드가 초상화로 나옵니다.
// 문지예 루트: 스토리 시트 CH1-2 탭 기준 (약자 M/M1=문지예, M2=문지철, S=수상한 남자, NA=내레이션, A~D·K·L=불량배 NPC)
window.STORY_DATA.chapters[0].byStarter = { '10111': {
  "subtitle": "브레이크",
  "phases": {
    "1": {
      "title": "수상한 남자",
      "enemyName": "수상한 남자",
      "enemies": {
        "ids": [
          "10210"
        ]
      },
      "lines": [
        {
          "speaker": "내레이션",
          "text": "생각보다 상대는 만만치 않다."
        },
        {
          "speaker": "내레이션",
          "text": "하지만 문지철, 이 괴물이 있다면 상대가 누구든 상관 없다."
        }
      ],
      "party": {
        "forced": [
          "10111",
          "10112"
        ]
      },
      "after": [
        {
          "speaker": "문지예",
          "text": "오빠..그만. 그러다 진짜 죽어요.",
          "expr": "놀람"
        },
        {
          "speaker": "문지철",
          "text": "헤헤...알...았어요. 그만...할게요.",
          "expr": "기쁨"
        },
        {
          "speaker": "수상한 남자",
          "text": "너희..생각보다 강하네..이거...받아라."
        },
        {
          "speaker": "문지예",
          "text": "이게 뭐죠? ",
          "expr": "놀람"
        },
        {
          "speaker": "내레이션",
          "text": "남자는 지예에게 수상한 USB를 건내주고 쩔뚝거리며 사라졌다."
        }
      ]
    },
    "2": {
      "title": "시비",
      "enemyName": "불량배-A",
      "enemies": {
        "ids": [
          "10143",
          "10144"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-A",
          "text": "너 여왕벌 세컨이지?"
        },
        {
          "speaker": "문지예",
          "text": "응? 여왕벌클럽 소속인데..왜요?",
          "expr": "보통"
        },
        {
          "speaker": "불량배-B",
          "text": "야..우리도 거기 좀 들어갈 수 없냐?"
        },
        {
          "speaker": "문지예",
          "text": "움..근데 저희 언니 허락이 있어야 해요.",
          "expr": "보통"
        },
        {
          "speaker": "불량배-B",
          "text": "에이..그럼 네가 한 번 테스트 해봐!"
        },
        {
          "speaker": "문지예",
          "text": "에? 저랑 싸우자고요? 싫은데...",
          "expr": "놀람"
        }
      ],
      "party": {
        "forced": [
          "10111"
        ]
      }
    },
    "3": {
      "title": "단서",
      "enemyName": "불량배-K",
      "enemies": {
        "ids": [
          "10153",
          "10143",
          "10144"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-A",
          "text": "와..너 되게 강하네. 우리가 졌다."
        },
        {
          "speaker": "문지예",
          "text": "응? 이렇게 쉽게 물러선다고???",
          "expr": "놀람"
        },
        {
          "speaker": "내레이션",
          "text": "지혜는 주머니에 있던 USB가 사라진 걸 알았다."
        },
        {
          "speaker": "문지예",
          "text": "야!! 이 소매치기들아!!!! ",
          "expr": "분노"
        },
        {
          "speaker": "내레이션",
          "text": "지혜는 불량배들을 급하게 쫓아갔고, 금방 그들을 찾았다."
        },
        {
          "speaker": "불량배-K",
          "text": "멍청아! 잘 했어야지!"
        },
        {
          "speaker": "불량배-A",
          "text": "에이..진짜 실력 함 보여주지 뭐."
        },
        {
          "speaker": "문지예",
          "text": "흥! 진짜로 한 번 들어와 보세요!",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10111"
        ]
      },
      "after": [
        {
          "speaker": "불량배-K",
          "text": "아...되게 세다. 안되겠다."
        },
        {
          "speaker": "문지예",
          "text": "근데, 그걸 왜 가져가려고 했던 거죠?",
          "expr": "보통"
        }
      ]
    },
    "4": {
      "title": "잠긴 파일",
      "enemyName": "불량배-L",
      "enemies": {
        "ids": [
          "10154",
          "10153",
          "10143",
          "10144"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-K",
          "text": "이거...사실 우리도 누가 가져오라고 했어."
        },
        {
          "speaker": "내레이션",
          "text": "저 멀리서 무섭게 생긴 여성이 다가온다."
        },
        {
          "speaker": "불량배-L",
          "text": "이X아! 그걸 말하면 어떡해?"
        },
        {
          "speaker": "불량배-K",
          "text": "아 언니..미안해요..."
        },
        {
          "speaker": "문지예",
          "text": "언니는 또 뭔가요?",
          "expr": "분노"
        },
        {
          "speaker": "불량배-L",
          "text": "애기야. 좋은 말로 할 때 그거 내놔라."
        },
        {
          "speaker": "문지예",
          "text": "그렇겐 안 되죠.",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10111"
        ]
      }
    },
    "5": {
      "title": "비밀은 어디에?",
      "enemyName": "불량배-D",
      "enemies": {
        "ids": [
          "10146",
          "10153",
          "10143",
          "10144",
          "10145"
        ]
      },
      "lines": [
        {
          "speaker": "문지예",
          "text": "자, 이제 말씀해보세요. ",
          "expr": "보통"
        },
        {
          "speaker": "불량배-L",
          "text": "으윽..사실 이거...무서운 귀족이....헉!!"
        },
        {
          "speaker": "내레이션",
          "text": "누군가가 불량배 여성을 급습했고, 여성은 기절했다."
        },
        {
          "speaker": "문지예",
          "text": "아악!! 이게 뭐 하는 짓이야!!",
          "expr": "분노"
        },
        {
          "speaker": "불량배-D",
          "text": "야야...그냥 내놓지 뭐 말이 많아? 너도 얘 같이 될거야."
        },
        {
          "speaker": "불량배-K",
          "text": "아...왜 우리까지..."
        },
        {
          "speaker": "불량배-D",
          "text": "야야. 안 죽었어. 시끄럽고, 저 꼬마나 잡아!"
        },
        {
          "speaker": "불량배-K",
          "text": "...네..."
        }
      ],
      "party": {
        "forced": [
          "10111"
        ]
      },
      "bossId": "10146"
    }
  },
  "intro": "구로 배척지 '여왕벌클럽'의 2인자.\n잔인한 언니와 오빠를 멈춰 세우는 단 하나의 브레이크.\n싸움은 약하지만, 사람의 마음을 읽는 데엔 누구보다 빠르다.",
  "start": [
    {
      "speaker": "내레이션",
      "text": "늦여름, 장마가 끝나지 않은 배척지 007 구역"
    },
    {
      "speaker": "내레이션",
      "text": "여왕벌클럽의 2인자와 3인자 뒤를 누군가가 따라온다."
    },
    {
      "speaker": "문지예",
      "text": "오빠...누가 미행하는데요?",
      "expr": "놀람"
    },
    {
      "speaker": "문지철",
      "text": "...응? 누가...우리...따라와요?...죽...여요?",
      "expr": "분노"
    },
    {
      "speaker": "문지예",
      "text": "오빠...사람 죽이는 거 아니랬잖아요!",
      "expr": "분노"
    },
    {
      "speaker": "문지철",
      "text": "헤헤..그럼...깔...끔하게...살...해할게요.",
      "expr": "기쁨"
    },
    {
      "speaker": "문지예",
      "text": "하아...저기요. 저희 미행하지 마세요.",
      "expr": "보통"
    },
    {
      "speaker": "수상한 남자",
      "text": "쳇...눈치 챘구나. ",
      "expr": "분노"
    },
    {
      "speaker": "문지철",
      "text": "!!! 저...선글래스...갖고...싶다!",
      "expr": "기쁨"
    }
  ],
  "ending": [
    {
      "speaker": "불량배-D",
      "text": "으윽...우린 그냥 심부름 꾼이다. 귀족이 시킨거다."
    },
    {
      "speaker": "문지예",
      "text": "귀족? 누구요?",
      "expr": "보통"
    },
    {
      "speaker": "불량배-D",
      "text": "하아...시X...말하면..안 되는데.."
    },
    {
      "speaker": "내레이션",
      "text": "지예는 불량배의 배를 걷어차며 소리쳤다."
    },
    {
      "speaker": "문지예",
      "text": "빨리 말 안해?",
      "expr": "분노"
    },
    {
      "speaker": "불량배-D",
      "text": "하아..유리님..SS의 귀족 임유리님이다."
    },
    {
      "speaker": "문지예",
      "text": "임유리? 그 유명한 임유리가? 왜??",
      "expr": "놀람"
    }
  ]
} };
window.STORY_DATA.noPortrait = ['내레이션', '쓰러진 남자', '???'];

// ===== 안리 전용 챕터 1 「불안한 여운」 (스토리 시트 CH1-3 탭 기준: AN=안리, H=홍가영, NA=내레이션, A~D·K·L=불량배 NPC) =====
window.STORY_DATA.chapters[0].byStarter['10224'] = {
  "subtitle": "불안한 여운",
  "phases": {
    "1": {
      "title": "위험지대",
      "enemyName": "불량배-A",
      "enemies": {
        "ids": [
          "10143"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-A",
          "text": "너 자신 있나봐? 운동 좀 했어?"
        },
        {
          "speaker": "안리",
          "text": "아뇨..근데 넌 먼지나게 혼내줄 수 있어요.",
          "expr": "보통"
        },
        {
          "speaker": "홍가영",
          "text": "나랑 가위바위보로 하자.",
          "expr": "기쁨"
        },
        {
          "speaker": "안리",
          "text": "아휴...가영아. 가위바위보!",
          "expr": "보통"
        },
        {
          "speaker": "홍가영",
          "text": "힝 졌네...",
          "expr": "슬픔"
        },
        {
          "speaker": "불량배-A",
          "text": "이것들이 장난하나?"
        }
      ],
      "party": {
        "forced": [
          "10224"
        ]
      }
    },
    "2": {
      "title": "들개들",
      "enemyName": "불량배-K",
      "enemies": {
        "ids": [
          "10153",
          "10143"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-K",
          "text": "어후..저 병X들은 여자한테 맞고 다니네"
        },
        {
          "speaker": "불량배-A",
          "text": "누님..쟤 보통이 아니에요.."
        },
        {
          "speaker": "불량배-K",
          "text": "어이 예쁘니들! 꺵값 좀 내야겠는데?"
        },
        {
          "speaker": "안리",
          "text": "나도 받아야해요.",
          "expr": "보통"
        },
        {
          "speaker": "불량배-K",
          "text": "엥? 무슨 말이야?"
        },
        {
          "speaker": "안리",
          "text": "너희 때문에 짜증나서 깽값 좀 받겠다고!!",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10224"
        ]
      }
    },
    "3": {
      "title": "안전지대?",
      "enemyName": "불량배-C",
      "enemies": {
        "ids": [
          "10145",
          "10144"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-C",
          "text": "와...조그만 X들이 미쳐부럿네~"
        },
        {
          "speaker": "불량배-B",
          "text": "아따 형님. 진짜 저X들 참교육이 필요함둥~"
        },
        {
          "speaker": "안리",
          "text": "뭐야 저 찐따들은...",
          "expr": "놀람"
        },
        {
          "speaker": "홍가영",
          "text": "ㅋㅋㅋ 말투 되게 구려!",
          "expr": "기쁨"
        },
        {
          "speaker": "불량배-C",
          "text": "아따, 니들 오늘 포 떠버릴 거구마~"
        },
        {
          "speaker": "불량배-B",
          "text": "저 애기들이 오늘 하직인사 하겟구먼유~"
        }
      ],
      "party": {
        "forced": [
          "10224"
        ]
      }
    },
    "4": {
      "title": "너희 좀비니?",
      "enemyName": "불량배-C",
      "enemies": {
        "ids": [
          "10145",
          "10154",
          "10153"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-L",
          "text": "에휴..남자들..진짜...병X들의 합창이야?"
        },
        {
          "speaker": "불량배-K",
          "text": "ㅋㅋㅋ 언니. 말 너무 웃겨요"
        },
        {
          "speaker": "안리",
          "text": "하아..진짜 뭐 이렇게 계속 나와?",
          "expr": "보통"
        },
        {
          "speaker": "홍가영",
          "text": "진짜 좀비같아. 내가 도와줄까~",
          "expr": "기쁨"
        },
        {
          "speaker": "안리",
          "text": "아니아니..내가 할게. 저것들..에휴..",
          "expr": "보통"
        },
        {
          "speaker": "불량배-C",
          "text": "누님들. 저거 같이 조지시구마~~"
        }
      ],
      "party": {
        "forced": [
          "10224"
        ]
      }
    },
    "5": {
      "title": "이유..그리고 여운",
      "enemyName": "불량배-D",
      "enemies": {
        "ids": [
          "10146",
          "10153",
          "10154",
          "10145"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-D",
          "text": "아그들아 괜찮나~"
        },
        {
          "speaker": "불량배-B",
          "text": "아 성님요..저것들이 말잉교..."
        },
        {
          "speaker": "불량배-B",
          "text": "뭔 혀가 그리 기냐? 성이 보여주꾸마.."
        },
        {
          "speaker": "안리",
          "text": "당신은, 좀 치나보네? 흥미 진진한데?",
          "expr": "분노"
        },
        {
          "speaker": "불량배-D",
          "text": "내가 한 주먹 하는디...꼬마들은 험한 것을 만난 거여!"
        },
        {
          "speaker": "안리",
          "text": "흥...얼마나 잘 치나 한 번 보자."
        }
      ],
      "party": {
        "forced": [
          "10224"
        ]
      },
      "bossId": "10146"
    }
  },
  "intro": "성동의 복싱 소녀, 전국체전 금메달리스트.\n유치원 때부터 함께한 단짝 가영과 매일 링에 오른다.\n짧고 묵직한 한 방. 시비는 사양하지만, 피하지도 않는다.",
  "start": [
    {
      "speaker": "내레이션",
      "text": "B급 안전지대. 하지만 사실상 모든 게 방치된 곳이다."
    },
    {
      "speaker": "홍가영",
      "text": "아..여기 진짜 안전지대 맞아?",
      "expr": "보통"
    },
    {
      "speaker": "안리",
      "text": "그러게말야...점점 더 척박해지는 거 같아.",
      "expr": "보통"
    },
    {
      "speaker": "홍가영",
      "text": "정말...좀 무섭다.",
      "expr": "보통"
    },
    {
      "speaker": "내레이션",
      "text": "저 멀리서 불량배들이 두 소녀를 보며 시비를 건다."
    },
    {
      "speaker": "불량배-A",
      "text": "어이~ 여기 통행료 있는 거 몰라? 지갑 다 털고 가라~"
    },
    {
      "speaker": "홍가영",
      "text": "하아..미친X들",
      "expr": "분노"
    }
  ],
  "ending": [
    {
      "speaker": "불량배-D",
      "text": "크윽… 이, 이런 꼬맹이한테….",
      "expr": "다침"
    },
    {
      "speaker": "내레이션",
      "text": "불량배 대장은 부축을 받으며 도망쳤다."
    },
    {
      "speaker": "불량배-D",
      "text": "너… 후회하게 될 거구마..."
    },
    {
      "speaker": "홍가영",
      "text": "뭐래? 저 병X은...ㅋㅋ",
      "expr": "기쁨"
    },
    {
      "speaker": "안리",
      "text": "흠...앞으로 더 귀찮아질 거 같네..",
      "expr": "보통"
    },
    {
      "speaker": "내레이션",
      "text": "그날 밤, 골목의 그림자는 더 짙어졌다."
    }
  ]
};

// ===== 용지혜 전용 챕터 1 「동생의 이름으로」 (원문: 사용자 확정 대본, 수정 금지) =====
// 용지혜 루트 「개미굴」: 스토리 시트 CH1 탭 기준 (약자 Y=용지혜, Y2=용지효, NA=내레이션, A~D·K·L=불량배 NPC)
window.STORY_DATA.chapters[0].byStarter['10265'] = {
  "subtitle": "개미굴",
  "phases": {
    "1": {
      "title": "배척지 입구",
      "enemyName": "불량배-A",
      "enemies": {
        "ids": [
          "10143"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-A",
          "text": "어? 진짜 왔네. 겁도 없이."
        },
        {
          "speaker": "용지혜",
          "text": "우리 지효 어디 있나요?",
          "expr": "분노"
        },
        {
          "speaker": "불량배-A",
          "text": "알려 줄 것 같아? 꺼져."
        },
        {
          "speaker": "용지혜",
          "text": "(무서워… 그래도 물러설 수 없어.)",
          "expr": "슬픔"
        },
        {
          "speaker": "용지혜",
          "text": "비켜요. 안 비키면…진짜 혼납니다!",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10265"
        ]
      }
    },
    "2": {
      "title": "사채업자",
      "enemyName": "불량배-K",
      "enemies": {
        "ids": [
          "10153",
          "10154"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-K",
          "text": "야..니 동생이 우리한테 빚졌어. 평생 앵벌이로 갚아야 해."
        },
        {
          "speaker": "불량배-L",
          "text": "한..100년 걸릴걸? ㅋㅋㅋ"
        },
        {
          "speaker": "용지혜",
          "text": "지효가 빚을 질 애가 아니에요.",
          "expr": "분노"
        },
        {
          "speaker": "불량배-K",
          "text": "그건 위에서 알아서 하는 거고~"
        },
        {
          "speaker": "용지혜",
          "text": "위? 그게 누군데요?",
          "expr": "놀람"
        },
        {
          "speaker": "불량배-L",
          "text": "이게 뭐 알고 싶은 게 이렇게 많아?"
        },
        {
          "speaker": "용지혜",
          "text": "너희는 안 되겠다. 그냥 맞자.",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10265"
        ]
      }
    },
    "3": {
      "title": "낡은 창고",
      "enemyName": "불량배-A",
      "enemies": {
        "ids": [
          "10143",
          "10144"
        ]
      },
      "lines": [
        {
          "speaker": "불량배-L",
          "text": "크윽… 창고. 창고로 데려갔어."
        },
        {
          "speaker": "내레이션",
          "text": "버려진 창고 앞, 불빛이 새어 나온다."
        },
        {
          "speaker": "불량배-B",
          "text": "여기까지 왔어? 끈질기네."
        },
        {
          "speaker": "불량배-A",
          "text": "아까 그X이야! 조심해!"
        },
        {
          "speaker": "용지혜",
          "text": "이번엔 안 봐줘요!",
          "expr": "분노"
        }
      ],
      "party": {
        "forced": [
          "10265"
        ]
      }
    },
    "4": {
      "title": "텅 빈 의자",
      "enemyName": "불량배-C",
      "enemies": {
        "ids": [
          "10145",
          "10144",
          "10153"
        ]
      },
      "lines": [
        {
          "speaker": "내레이션",
          "text": "창고 안, 의자에 묶인 끈만 남아 있다."
        },
        {
          "speaker": "용지혜",
          "text": "지효는…? 지효 어디 갔어!",
          "expr": "슬픔"
        },
        {
          "speaker": "불량배-C",
          "text": "한발 늦었네. 대장한테 넘겼어."
        },
        {
          "speaker": "불량배-K",
          "text": "히히히...지금쯤...대장한테 참교육받고 있을걸~"
        },
        {
          "speaker": "용지혜",
          "text": "...너희들 지금 장난해? 빨리 어디에 있는지 말 안 해?!",
          "expr": "분노"
        },
        {
          "speaker": "불량배-C",
          "text": "ㅋㅋㅋ 너도 같이 가자."
        }
      ],
      "party": {
        "forced": [
          "10265"
        ]
      }
    },
    "5": {
      "title": "개미굴",
      "enemyName": "불량배-D",
      "enemies": {
        "ids": [
          "10146",
          "10144",
          "10145",
          "10153",
          "10154"
        ]
      },
      "lines": [
        {
          "speaker": "용지효",
          "text": "언니...나.....미안...",
          "expr": "다침"
        },
        {
          "speaker": "용지혜",
          "text": "지효야!!!",
          "expr": "슬픔"
        },
        {
          "speaker": "내레이션",
          "text": "지혜는 쓰러진 지효에게 달려갔다. 지효의 몰골은 말이 아니었다."
        },
        {
          "speaker": "용지혜",
          "text": "비켜!!! 빨리 병원에!!!",
          "expr": "슬픔"
        },
        {
          "speaker": "불량배-D",
          "text": "감동의 재회네. ㅋㅋㅋ"
        },
        {
          "speaker": "용지혜",
          "text": "꺼져! 이러다 지효 죽는다고!!!",
          "expr": "분노"
        },
        {
          "speaker": "불량배-D",
          "text": "능력 되면 우리 재끼고 가라."
        }
      ],
      "party": {
        "forced": [
          "10265"
        ]
      },
      "bossId": "10146",
      "after": [
        {
          "speaker": "용지혜",
          "text": "아아...빨리...",
          "expr": "슬픔"
        },
        {
          "speaker": "용지효",
          "text": "언니...미안..근데..나",
          "expr": "다침"
        },
        {
          "speaker": "용지혜",
          "text": "지효야 말 하지마. 괜찮아! 빨리 병원에 가자.",
          "expr": "슬픔"
        },
        {
          "speaker": "용지효",
          "text": "언니..진짜..나 돈 안 빌렸...",
          "expr": "다침"
        },
        {
          "speaker": "내레이션",
          "text": "지효의 두 눈은 스르르 감겼고, 양 손은 힘 없이 쳐졌다.",
          "image": "img/story/ch1-5.webp"
        },
        {
          "speaker": "용지혜",
          "text": "안돼!!!!!!!!!!!!!!",
          "expr": "슬픔"
        }
      ]
    }
  },
  "intro": "강북의 주짓수 소녀. 시 대회 수상, 특기생 진학을 꿈꾼다.\n소심한 성격을 이기려고 매트 위에서 버텨 온 노력파.\n하나뿐인 동생 지효를 위해서라면, 두려움도 꺾는다.",
  "start": [
    {
      "speaker": "내레이션",
      "text": "B급 안전지대, 늦은 밤의 도장."
    },
    {
      "speaker": "용지혜",
      "text": "(지효가 왜 연락이 안 되지...)",
      "expr": "슬픔"
    },
    {
      "speaker": "내레이션",
      "text": "휴대폰이 울린다. 지효의 번호다."
    },
    {
      "speaker": "용지효",
      "text": "살려주세요!!",
      "expr": "슬픔"
    },
    {
      "speaker": "용지혜",
      "text": "지효야! 지효야!!!",
      "expr": "놀람"
    },
    {
      "speaker": "???",
      "text": "야야...시끄러!",
      "expr": "기쁨"
    },
    {
      "speaker": "용지혜",
      "text": "너 누구야!",
      "expr": "분노"
    },
    {
      "speaker": "???",
      "text": "니 동생 구하고 싶으면 일루 혼자 온나. ",
      "expr": "기쁨"
    },
    {
      "speaker": "내레이션",
      "text": "\"안돼! 언니 오면 안돼!!\" 지효의 외치는 소리가 들리며 전화가 끊겼다."
    },
    {
      "speaker": "용지혜",
      "text": "이...이 썩을...!",
      "expr": "분노"
    }
  ]
};

// ===== 스토리 전용 초상화 (img/story/portraits/<slug>_<표정>.webp) =====
// 표정 파일: base(기본) · angry(화남/분노) · smile(웃음) · sad(슬픔/우울) · surprised(놀람) · playful(장난)
// 대사 표정: "expr" 또는 "face" 키 (한글·영문 모두), 또는 speaker를 '문지예(화남)'처럼. 비우면 기본.
// 그 표정 파일이 없으면 비슷한 표정(exprAlt: 웃음↔장난) → <slug>_base → 카드 그림 순으로 대체.
window.STORY_DATA.portraits = { '문지예': 'mun_jiye', '문지아': 'mun_jia', '용지혜': 'yong_jihye', '안리': 'an_ri', '이민채': 'lee_minchae', '홍가영': 'hong_gayeong', '오명준': 'oh_myeongjun', '송철순': 'cheolsun', '문희찬': 'heechan', '곽재준': 'kwak_jaejun', '한겨울': 'han_gyeoul', '임유리': 'im_yuri', '진하린': 'jin_harin', '민유연': 'min_yuyeon', '민홍기': 'min_honggi', '유가을': 'yu_gaeul', '강태안': 'kang_taean', '강태준': 'kang_taejun', '이민수': 'lee_minsu', '김철민': 'kim_cheolmin', '유연 아버지': 'min_wangpyo', '유연 어머니': 'lee_miyeon', '[각성] 임유리': 'im_yuri_awake', '[각성] 임나리': 'im_nari_awaken', '오유나': 'o_yuna' ,
  // 11/30 형님 승인: 홍가영 hong_gayeong · 오명준 oh_myeongjun (옛 gayoung_* · myungjun_* 파일은 삭제하지 않음)
  // 10/31: 챕터 전용이던 표정 초상화를 모든 챕터 공용으로 (같은 이름 = 같은 인물만. 복장·나이 변형·[염원]·학부모·친구·선생님은 챕터 전용 유지, 챕터 전용 지정이 있으면 그쪽 우선)
  '서태우': 'seo_taeu', '윤진아': 'yun_jina', '고세린': 'go_serin', '소민섭': 'so_minseop', '박성관': 'park_seonggwan', '동지선': 'dong_jiseon', '박인아': 'park_ina', '최국선': 'choi_gukseon',   // 11/1 그림순이 (CH15 · CH3 에도 같은 인물)
  '안지윤': 'an_jiyun', '안소라': 'an_sora', '최윤아': 'choi_yuna', '최윤정': 'choi_yunjeong', '이지영': 'lee_jiyoung', '백시훈': 'baek_sihun', '한도겸': 'han_dogyeom', '오세찬': 'oh_sechan', '장민규': 'jang_mingyu', '배현오': 'bae_hyeono', '마동철': 'ma_dongcheol', '구태만': 'gu_taeman', '독곰': 'dokgom', '쇳덩이': 'soetdeongi', '바위': 'bawi', '서하늘': 'seo_haneul', '진다솜': 'jin_dasom', '권명호': 'kwon_myeongho', '남궁현': 'namgung_hyeon', '도강혁': 'do_ganghyeok', '김지수': 'kim_jisu', '김정란': 'kim_jeongran', '루비에르 회장 김정란': 'kim_jeongran', '김지우': 'kim_jiwoo', '안지수': 'an_jisu', '안혜진': 'an_hyejin', '한서린': 'han_seorin', '도예나': 'do_yena', '최태석': 'choi_taeseok', '강보람': 'kang_boram', '관장 안태호': 'an_taeho', '안태호': 'an_taeho', '이혜경': 'lee_hyegyeong', '이진경': 'lee_jingyeong', '김성진': 'kim_seongjin', '설달': 'seol_dal', '서오성': 'seo_oseong', '추나리': 'chu_nari', '윤우람': 'yun_uram', '백천주': 'baek_cheonju', '서진성': 'seo_jinseong', '풍건': 'pung_geon', '문재': 'mun_jae', '강철훈': 'kang_cheolhun', '강철진': 'kang_cheoljin', '김동욱': 'kim_dongwook',
  // 11/11 그림순이 CH16·17: 이영하(흉터 포함 전 표정) · 고정태 · 주예서 · 주예린 · 조윤하 · 최수아 · 강두식 · 이세라(영하 엄마)
  '이영하': 'lee_youngha', '고정태': 'go_jeongtae', '주예서': 'ju_yeseo', '주예린': 'ju_yerin', '조윤하': 'jo_yunha', '최수아': 'choi_sua', '강두식': 'kang_dusik', '이세라': 'lee_sera',
  // 11/17 그림순이 CH18·19: 임예리 · 장초롱 · 민지은 · 신아은 · 신예은 · 이예지(예리 엄마) · 우승찬 · 김신현 · 민왕표(홍기·유연 아버지, 옛 이름 민정훈) · 이미연(어머니, 옛 이름 한서아)
  // 유연 아버지·어머니(CH7)도 같은 인물이라 새 표정 초상화로 (옛 min_father/min_mother_base 는 파일만 남김)
  '임예리': 'im_yeri', '장초롱': 'jang_chorong', '민지은': 'min_jieun', '신아은': 'shin_aeun', '신예은': 'shin_yeeun', '이예지': 'lee_yeji', '우승찬': 'woo_seungchan', '김신현': 'kim_sinhyeon',
  '민왕표': 'min_wangpyo', '아버지 민왕표': 'min_wangpyo', '이미연': 'lee_miyeon', '어머니 이미연': 'lee_miyeon',
  // 11/26 림순이 4차 (CH20~24): 같은 이름 = 같은 인물 → 공용. 나이 변형·[각성]·조윤이 교복·송지아는 아래 챕터 전용
  '문유선': 'mun_yuseon', '정치성': 'jeong_chiseong', '정치욱': 'jeong_chiuk', '정치환': 'jeong_chihwan', '김대욱': 'kim_daeuk', '금어진': 'geum_eojin', '이로하': 'iroha', '황경민': 'hwang_gyeongmin',
  '고세연': 'go_seyeon', '정연아': 'jeong_yeona', '남다윤': 'nam_dayun', '송지은': 'song_jieun', '김준기': 'kim_jungi', '윤정호': 'yun_jeongho',
  '임나리': 'im_nari', '장아유': 'jang_ayu', '장세유': 'jang_seyu', '최지연': 'choi_jiyeon', '강나빛': 'kang_nabit',
  // 11/27 림순이 5차 6표정: CH2 김후·이명진·박오류·이영아(CH3 1줄 포함) · CH5 정아영·정서영
  // 11/30 형님 승인: 김후 환영 10082 는 kim_hu_hwanyeong 6표정. 살아있는 김후는 kim_hu. 정아영·정서영 슬롯은 그대로(그림만 교체)
  '김후': 'kim_hu', '김후 환영': 'kim_hu_hwanyeong', '이명진': 'lee_myeongjin', '박오류': 'park_oryu', '이영아': 'lee_yeonga', '정아영': 'jeong_ayeong', '정서영': 'jeong_seoyeong',
  // 11/29 불량배 K·L: 모든 챕터 공용. 챕터 0과 같은 대화 초상화(thug_k_base / thug_l_base, .story-portrait.sp).
  // 화자 '불량배K'·'불량배-K' → thug_k, '불량배L'·'불량배-L' → thug_l. A–J·M–Z 도 같은 대화 초상화(thug_*_base, .story-portrait.sp)를 쓴다.
  '불량배A': 'thug_a', '불량배-A': 'thug_a', '불량배B': 'thug_b', '불량배-B': 'thug_b', '불량배C': 'thug_c', '불량배-C': 'thug_c', '불량배D': 'thug_d', '불량배-D': 'thug_d', '불량배E': 'thug_e', '불량배-E': 'thug_e',
  '불량배F': 'thug_f', '불량배-F': 'thug_f', '불량배G': 'thug_g', '불량배-G': 'thug_g', '불량배H': 'thug_h', '불량배-H': 'thug_h', '불량배I': 'thug_i', '불량배-I': 'thug_i', '불량배J': 'thug_j', '불량배-J': 'thug_j',
  '불량배K': 'thug_k', '불량배-K': 'thug_k', '불량배L': 'thug_l', '불량배-L': 'thug_l',
  '불량배M': 'thug_m', '불량배-M': 'thug_m', '불량배N': 'thug_n', '불량배-N': 'thug_n', '불량배O': 'thug_o', '불량배-O': 'thug_o', '불량배P': 'thug_p', '불량배-P': 'thug_p', '불량배Q': 'thug_q', '불량배-Q': 'thug_q',
  '불량배R': 'thug_r', '불량배-R': 'thug_r', '불량배S': 'thug_s', '불량배-S': 'thug_s', '불량배T': 'thug_t', '불량배-T': 'thug_t', '불량배U': 'thug_u', '불량배-U': 'thug_u', '불량배V': 'thug_v', '불량배-V': 'thug_v',
  '불량배W': 'thug_w', '불량배-W': 'thug_w', '불량배X': 'thug_x', '불량배-X': 'thug_x', '불량배Y': 'thug_y', '불량배-Y': 'thug_y', '불량배Z': 'thug_z', '불량배-Z': 'thug_z',
  // 11/30 형님 승인: 최진규 10419 6표정 (CH6)
  '최진규': 'choi_jingyu',
  // 11/30 형님 승인: 대화창 초상 15명 (시트 6명 6표정 · 카드 참고 9명 base만)
  '문지철': 'mun_jicheol', '용지효': 'yong_jihyo', '구정휘': 'gu_jeonghwi', '임재만': 'im_jaeman',
  '폭도A': 'pokdo_a', '폭도B': 'pokdo_b',
  '하급 몽마': 'mongma_low', '상급 몽마': 'mongma_high',
  '소녀1': 'sonyeo_1', '소녀2': 'sonyeo_2', '소녀3': 'sonyeo_3', '소녀4': 'sonyeo_4',
  '윤희 아버지': 'yunhee_father', '[염원] 이민채': 'yeomwon_lee_minchae', '평가관': 'pyeonggagwan',
  // 12/24 그림순이: 그랜드 오픈 이벤트 「파우스트」 1·2순위 10명 6표정 (형님 승인)
  '하지혜(과거)': 'ha_jihye_past', '하지혜': 'ha_jihye', '박인영': 'park_inyoung', '김백중': 'kim_baekjung', '하지은': 'ha_jieun',
  '정지선': 'jeong_jiseon', '정미선': 'jeong_miseon', '봉인된 메피스토': 'mephisto_sealed', '메피스토': 'mephisto', '메피스토의 핵': 'mephisto_core',
  // 12/24 그림순이: 그랜드 오픈 이벤트 「파우스트」 3순위 부모님 2명 · 4순위 조연 7명 6표정 (형님 승인)
  // 부모님은 기존 챕터의 '아버지'·'어머니'·'아빠'·'엄마'와 겹치지 않게 '하지혜 아버지/어머니'로만 등록 (이벤트 챕터에서 '아버지'/'어머니'로 부를 때는 chapterPortraits 에 매핑)
  '하지혜 아버지': 'ha_father', '하지혜 어머니': 'ha_mother',
  '서민아': 'seo_mina', '신시은': 'shin_sieun', '오채원': 'oh_chaewon', '복광훈': 'bok_gwanghun', '복광준': 'bok_gwangjun', '김재섭': 'kim_jaeseop', '고병헌': 'go_byeongheon',
  // 12/25 그림순이: 그랜드 오픈 이벤트 「파우스트」 SP1~3 누락 일반 카드 6명 6표정 (형님 승인)
  '가윤우': 'ga_yunwoo', '강세연': 'gang_seyeon', '성재수': 'seong_jaesu', '안호선': 'an_hoseon', '예유나': 'ye_yuna', '오한음': 'oh_haneum' };
window.STORY_DATA.exprSlug = { '기본': 'base', '보통': 'base', '화남': 'angry', '분노': 'angry', '웃음': 'smile', '슬픔': 'sad', '놀람': 'surprised', '장난': 'playful',
  base: 'base', normal: 'base', angry: 'angry', smile: 'smile', sad: 'sad', surprised: 'surprised', playful: 'playful',
  '미침': 'crazy', '싸늘': 'cold', '우울': 'sad', crazy: 'crazy', cold: 'cold',
  '하품': 'yawn', '야비': 'sneer', '야비한미소': 'sneer', '짜증': 'angry', '당황': 'surprised', yawn: 'yawn', sneer: 'sneer', '기쁨': 'smile', '다침': 'hurt', '부상': 'hurt', hurt: 'hurt' };   // 챕터 0 시트 표정 (하품·야비한미소 전용 그림: im_yuri_c0_yawn / im_yuri_c0_sneer)
// 챕터 0 전용: 새 임유리 초상화 (im_yuri_c0_*). 챕터 4·6 은 기존 im_yuri_* 그대로
// 황보예: 챕터 0 전용 (hwangbo_ye_c0_*). 챕터 4 는 기존대로 카드 그림
// 송지아: 챕터 0 전용 (song_jia_c0_*). 다른 챕터는 그대로
// 챕터 8 「주홍글씨」 전용: 안지윤 3버전(교복·10세·중딩) · [염원] 안지윤 · 안소라 · 학부모1~6(=가해자 부모, 주홍글씨1~6) · 친구1~2. 하급/상급 몽마는 공용 초상(mongma_low·mongma_high, base만)
window.STORY_DATA.chapterPortraits = { 0: { '임유리': 'im_yuri_c0', '황보예': 'hwangbo_ye_c0', '송지아': 'song_jia_c0' },
  8: { '안지윤': 'an_jiyun', '초등학생 안지윤': 'an_jiyun_c10', '중학생 안지윤': 'an_jiyun_ms', '[염원] 안지윤': 'an_jiyun_wish', '안소라': 'an_sora',
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap(i => [[`학부모${i}`, `scarlet${i}`], [`가해자 부모${i}`, `scarlet${i}`]])), '친구1': 'an_jiyun_friend1', '친구2': 'an_jiyun_friend2', '친구3': 'an_jiyun_friend3'  },
  // 챕터 9~11: 최윤 세 자매 · [염원](유령) · 이지영 · 15인. 최윤희 복장은 대사 줄 slug (교복 기본 · 홈웨어 · 일상복 · 10장 1페이즈 딩초). 윤희 아버지는 공용 초상(yunhee_father, base만). CH10 몽마는 nightmare
  ...Object.fromEntries([9, 10, 11].map(c => [c, { '최윤희': 'choi_yunhee_school', '최윤아': 'choi_yuna', '최윤정': 'choi_yunjeong', '[염원] 최윤아': 'choi_yuna_wish', '[염원] 최윤정': 'choi_yunjeong_wish', '이지영': 'lee_jiyoung',
    '백시훈': 'baek_sihun', '한도겸': 'han_dogyeom', '오세찬': 'oh_sechan', '장민규': 'jang_mingyu', '배현오': 'bae_hyeono', '마동철': 'ma_dongcheol', '구태만': 'gu_taeman', '독곰': 'dokgom',
    '쇳덩이': 'soetdeongi', '바위': 'bawi', '서하늘': 'seo_haneul', '진다솜': 'jin_dasom', '권명호': 'kwon_myeongho', '남궁현': 'namgung_hyeon', '도강혁': 'do_ganghyeok' }])),
  // 챕터 12 「위대한 개츠비」: 김지수 · 김정란(할머니, 시트 화자 '루비에르 회장 김정란') · 김지우 · 안지수 · 안혜진 · 한서린 · 도예나 · 최태석 (그림순이 10/31)
  12: { '김지수': 'kim_jisu', '김정란': 'kim_jeongran', '루비에르 회장 김정란': 'kim_jeongran', '김지우': 'kim_jiwoo', '안지수': 'an_jisu', '안혜진': 'an_hyejin', '한서린': 'han_seorin', '도예나': 'do_yena', '최태석': 'choi_taeseok', '담임 선생님': 'teacher', '선생님': 'teacher' },
  // 챕터 13 「예전의 너로」: 안지수(기본 = 20살 an_jisu) · 강보람 · 관장 안태호(안지수 아버지). 어린 안지수는 대사 줄 slug 로 (P1 = an_jisu_7 · P2 = an_jisu_12, phaseSlug 참고)
  13: { '안지수': 'an_jisu', '강보람': 'kang_boram', '관장 안태호': 'an_taeho', '안태호': 'an_taeho', '김지우': 'kim_jiwoo', '김지수': 'kim_jisu', '한서린': 'han_seorin', '황보예': 'hwangbo_ye_c0' },
  // 챕터 14 「작은 아씨들」 (lee_hyegyeong_school = 이혜경 교복, 아직 대사에 안 씀)
  14: { '이혜경': 'lee_hyegyeong', '이진경': 'lee_jingyeong', '김성진': 'kim_seongjin', '설달': 'seol_dal', '서오성': 'seo_oseong', '추나리': 'chu_nari', '윤우람': 'yun_uram', '백천주': 'baek_cheonju', '서진성': 'seo_jinseong', '풍건': 'pung_geon', '문재': 'mun_jae', '강철훈': 'kang_cheolhun', '강철진': 'kang_cheoljin', '김동욱': 'kim_dongwook' },
  // 챕터 15 「검은 늪」 전용: 조윤이 교복(학교 장면 · 챕터 3 조윤이도 11/27부터 같은 교복 표정) · 할머니/아빠 = 윤진아 할머니·아버지 (챕터 14 '아빠'는 다른 인물)
  // 11/29 윤미리내 6표정은 이 챕터와 챕터 3만 (공용 portraits 아님)
  15: { '조윤이': 'jo_yuni_school', '할머니': 'yun_jina_grandma', '아빠': 'yun_jina_father', '윤진아 할머니': 'yun_jina_grandma', '윤진아 아버지': 'yun_jina_father', '윤미리내': 'yun_mirinae' },
  // 챕터 16 「젊은 베르테르의 슬픔」: 표정 초상화만 연결 (스토리 데이터 아직 없음).
  // 조윤이 복장은 시트에 명시 없어 교복 지정 안 함. 국선 엄마/아빠 초상화 아직 없음. '아빠'는 국선 아버지라 15장 윤진아 아버지 맵을 쓰지 않음.
  // '할머니'는 윤진아 할머니(단칸방). 16-11 적5 이영아 vs 이영하 는 시트가 아직 이영아.
  16: { '강두식': 'kang_dusik', '최수아': 'choi_sua', '조윤하': 'jo_yunha', '고정태': 'go_jeongtae', '주예서': 'ju_yeseo', '조윤이': 'jo_yuni_school', '할머니': 'yun_jina_grandma', '윤진아 할머니': 'yun_jina_grandma' },
  // 챕터 17 「폭풍의 언덕」: 표정 초상화만 연결 (스토리 데이터 아직 없음).
  // 최윤희 복장(교복/일상/홈웨어) 시트에 명시 없음. 영순 이모 초상화 아직 없음. 엔딩 영상 URL 빈칸.
  17: { '이영하': 'lee_youngha', '고정태': 'go_jeongtae', '이세라': 'lee_sera', '주예린': 'ju_yerin', '최윤희': 'choi_yunhee_school' },
  // 챕터 18 「BITTERSWEET」: 어린 임예리(9살)·어린 장초롱·어린 민지은(7살)은 챕터 전용 (나이 변형). 외삼촌·익명의 제보자 초상화 없음
  18: { '어린 임예리': 'im_yeri_child', '어린 장초롱': 'jang_chorong_child', '어린 민지은': 'min_jieun_child'  },
  // 11/26 림순이 4차: 21 젊은 금어진 = (과거)금어진 · 22 어린 고세린·어린 고세연·[각성] 고세연·조윤이(새 교복) · 23 어린 정연아·송지아(기존 song_jia_c0 그림)
  // 11/27 형님 '스토리에서는 표정이미지': 챕터 3 조윤이 카드 그림 → 새 교복 표정 (CH15·16·22 와 같은 jo_yuni_school)
  // 11/29 그림순이: 류하예·권예리 6표정은 챕터 3만. 윤미리내는 챕터 3·15.
  // 11/30 형님 승인: 권예강·안주연·표지아·최겨울·황예은은 조윤이 교복이라 챕터 3만 (공용 portraits 아님). 권예리는 kwon_yeri
  3: { '조윤이': 'jo_yuni_school', '류하예': 'ryu_haye', '윤미리내': 'yun_mirinae', '권예리': 'kwon_yeri',
    '권예강': 'kwon_yegang', '안주연': 'an_juyeon', '표지아': 'pyo_jia', '최겨울': 'choi_gyeoul', '황예은': 'hwang_yeeun' },
  // 11/30 형님 승인: 겨울 친구 A·B 6표정은 챕터 5만. '겨울 친구'·엄마는 초상화 없음
  5: { '겨울 친구 A': 'gyeoul_friend_a', '겨울 친구 B': 'gyeoul_friend_b' },
  // 11/29 그림순이: 인창수·곽진영 6표정은 챕터 6만 (공용 portraits 아님). playful 은 exprAlt → smile
  6: { '인창수': 'in_changsu', '곽진영': 'kwak_jinyeong' },
  // 11/27 림순이 5차: 어린 이로하(CH21 3줄) = iroha_child (9세 디자인 시트 기준)
  21: { '젊은 금어진': 'geum_eojin_past', '어린 이로하': 'iroha_child' },
  22: { '어린 고세린': 'go_serin_child', '어린 고세연': 'go_seyeon_child', '[각성] 고세연': 'go_seyeon_awaken', '조윤이': 'jo_yuni_school' },
  23: { '어린 정연아': 'jeong_yeona_child', '송지아': 'song_jia_c0' } };
// 11/27 림순이 5차 조연 (normal 1장 → <slug>_base, 다른 표정은 base 로 대체). 같은 이름 다른 인물이 있어 챕터별로만 추가 (기존 챕터 맵에 합침)
//  · CH15·16 할머니/CH15 아빠 = 기존 yun_jina_grandma·yun_jina_father 6표정 그대로 (새 grandmother·yun_jina_father 1장은 같은 인물이라 미등록)
//  · CH23 할머니(연아 할머니)·CH14/16 아빠·CH12 담임 선생님(teacher) 은 다른 인물이라 연결 안 함
for (const [c, m] of Object.entries({
  0: { '불량배L': 'thug_l', '불량배K': 'thug_k' },
  10: { '몽마': 'nightmare' },
  13: { '심판': 'referee' },
  14: { '상인': 'merchant', '원장': 'director' },
  15: { '담임 선생님': 'homeroom_teacher' },
  17: { '영순 이모': 'yeongsun_aunt' },
  18: { '외삼촌': 'uncle', '익명의 제보자': 'anonymous_tipster' },
  19: { '변호사': 'lawyer' },
  20: { '유선 엄마': 'yuseon_mother', '귓골목 정보원': 'informant' },
  21: { '신부님': 'priest', '신자': 'believer', '성당 아이': 'church_child', '코치': 'coach' },
  22: { '심판': 'referee', '뉴스 앵커': 'news_anchor', '아버지': 'go_serin_father' },   // 아버지 = 고세린 아버지 고형석 ('우리 세린이, 아빠가…')
  23: { '연아 어머니': 'yeona_mother', '연아 아버지': 'yeona_father', '할아버지': 'grandfather' } }))
  Object.assign(window.STORY_DATA.chapterPortraits[c] ||= {}, m);
// 페이즈별 화자 초상화 덮어쓰기 (임포트 스크립트가 대사 줄 slug 로 넣음): phaseSlug[챕터][페이즈][화자]
window.STORY_DATA.phaseSlug = { 13: { 1: { '안지수': 'an_jisu_7' }, 2: { '안지수': 'an_jisu_12' } }, 24: { 13: { '임나리': 'im_nari_awaken' }, 14: { '임나리': 'im_nari_awaken' } } };
window.STORY_DATA.exprAlt = { smile: 'playful', playful: 'smile', crazy: 'playful', cold: 'angry', sneer: 'playful', yawn: 'base', hurt: 'sad' };
// 챕터 0 임유리 시트에는 화난 표정이 없다. 없는 파일을 요청하지 않고 공용 화난 초상화를 쓴다.
// 스토리 대사 표정의 그림 파일이 없는 조합 → 화면 폴백(exprAlt → 공통 초상화 → base)이 고르는 실제 파일. 없는 파일을 먼저 요청해 404 가 나지 않게 미리 바꿔 줌.
// 다시 계산: 스토리 데이터에서 요청하는 <slug>_<표정>.webp 중 img/story/portraits 에 없는 것을 폴백 순서대로 찾음 (2026-12-20)
window.STORY_DATA.portraitAlias = { im_yuri_c0_angry: 'im_yuri_angry', an_jisu_12_smile: 'an_jisu_12_playful', an_jisu_7_smile: 'an_jisu_7_playful', an_jisu_smile: 'an_jisu_playful', an_jiyun_c10_smile: 'an_jiyun_c10_playful', an_jiyun_friend1_smile: 'an_jiyun_friend1_playful', an_jiyun_friend2_smile: 'an_jiyun_friend2_playful', an_jiyun_wish_smile: 'an_jiyun_wish_playful', an_sora_smile: 'an_sora_playful', baek_cheonju_smile: 'baek_cheonju_playful', baek_sihun_smile: 'baek_sihun_playful', believer_sad: 'believer_base', choi_gukseon_smile: 'choi_gukseon_playful', choi_jingyu_playful: 'choi_jingyu_smile', choi_yuna_smile: 'choi_yuna_playful', choi_yuna_wish_smile: 'choi_yuna_wish_playful', choi_yunhee_casual_smile: 'choi_yunhee_casual_playful', choi_yunhee_home_smile: 'choi_yunhee_home_playful', choi_yunhee_kid_sad: 'choi_yunhee_kid_base', choi_yunhee_school_smile: 'choi_yunhee_school_playful', choi_yunjeong_smile: 'choi_yunjeong_playful', choi_yunjeong_wish_smile: 'choi_yunjeong_wish_playful', chu_nari_smile: 'chu_nari_playful', church_child_sad: 'church_child_base', church_child_smile: 'church_child_base', coach_surprised: 'coach_base', dokgom_smile: 'dokgom_playful', go_serin_father_smile: 'go_serin_father_base', go_serin_smile: 'go_serin_playful', grandfather_smile: 'grandfather_base', gu_taeman_smile: 'gu_taeman_playful', han_dogyeom_smile: 'han_dogyeom_playful', han_gyeoul_smile: 'han_gyeoul_playful', homeroom_teacher_sad: 'homeroom_teacher_base', im_yuri_awake_cold: 'im_yuri_awake_base', im_yuri_hurt: 'im_yuri_sad', im_yuri_smile: 'im_yuri_playful', informant_surprised: 'informant_base', jin_harin_smile: 'jin_harin_playful', kim_dongwook_smile: 'kim_dongwook_playful', kim_jeongran_smile: 'kim_jeongran_playful', kim_jisu_smile: 'kim_jisu_playful', kim_jiwoo_smile: 'kim_jiwoo_playful', kim_seongjin_smile: 'kim_seongjin_playful', kwak_jinyeong_playful: 'kwak_jinyeong_smile', kwon_myeongho_smile: 'kwon_myeongho_playful', lee_hyegyeong_smile: 'lee_hyegyeong_playful', lee_jingyeong_smile: 'lee_jingyeong_playful', lee_jiyoung_smile: 'lee_jiyoung_playful', lee_minchae_hurt: 'lee_minchae_sad', lee_minchae_smile: 'lee_minchae_playful', ma_dongcheol_smile: 'ma_dongcheol_playful', merchant_angry: 'merchant_base', merchant_smile: 'merchant_base', min_yuyeon_smile: 'min_yuyeon_playful', mongma_high_angry: 'mongma_high_base', mongma_high_smile: 'mongma_high_base', mongma_low_smile: 'mongma_low_base', mun_jicheol_playful: 'mun_jicheol_smile', namgung_hyeon_smile: 'namgung_hyeon_playful', nightmare_angry: 'nightmare_base', nightmare_smile: 'nightmare_base', oh_sechan_smile: 'oh_sechan_playful', park_seonggwan_smile: 'park_seonggwan_playful', priest_sad: 'priest_base', priest_smile: 'priest_base', pung_geon_smile: 'pung_geon_playful', pyeonggagwan_smile: 'pyeonggagwan_base', scarlet1_smile: 'scarlet1_playful', scarlet2_smile: 'scarlet2_playful', scarlet3_smile: 'scarlet3_playful', seo_oseong_smile: 'seo_oseong_playful', so_minseop_smile: 'so_minseop_playful', soetdeongi_smile: 'soetdeongi_playful', thug_b_angry: 'thug_b_base', thug_b_smile: 'thug_b_base', thug_d_angry: 'thug_d_base', thug_g_smile: 'thug_g_base', thug_h_smile: 'thug_h_base', thug_j_smile: 'thug_j_base', thug_j_surprised: 'thug_j_base', thug_k_angry: 'thug_k_base', thug_k_hurt: 'thug_k_base', thug_o_surprised: 'thug_o_base', thug_p_smile: 'thug_p_base', thug_q_smile: 'thug_q_base', thug_r_smile: 'thug_r_base', thug_r_surprised: 'thug_r_base', thug_s_angry: 'thug_s_base', thug_s_smile: 'thug_s_base', thug_u_angry: 'thug_u_base', thug_u_playful: 'thug_u_base', thug_u_surprised: 'thug_u_base', thug_x_angry: 'thug_x_base', thug_z_sad: 'thug_z_base', uncle_angry: 'uncle_base', yeomwon_lee_minchae_angry: 'yeomwon_lee_minchae_base', yeomwon_lee_minchae_sad: 'yeomwon_lee_minchae_base', yeomwon_lee_minchae_smile: 'yeomwon_lee_minchae_base', yeona_father_sad: 'yeona_father_base', yeona_mother_sad: 'yeona_mother_base', yeongsun_aunt_sad: 'yeongsun_aunt_base', yun_jina_father_smile: 'yun_jina_father_playful', yun_jina_grandma_smile: 'yun_jina_grandma_playful', yun_jina_school_smile: 'yun_jina_school_playful', yun_jina_smile: 'yun_jina_playful', yunhee_father_smile: 'yunhee_father_base', yuseon_mother_sad: 'yuseon_mother_base' };

// ===== 일일 카드 뽑기 확률 (서버 supabase/gacha.sql 과 동일하게 유지) =====
window.STORY_DATA.gacha = { rates: [['NORMAL', 0.70], ['RARE', 0.20], ['HIGH RARE', 0.065], ['SUPER RARE', 0.03], ['ULTRA RARE', 0.005]],
  // 특수 뽑기 (프리미엄 소환권 1장 = 1회). 서버 supabase/story_gacha.sql 과 같게 유지. 10회는 HR 이상 1장 보장, 챕터 첫 클리어마다 프리미엄 소환권 +10
  special: [['NORMAL', 0.50], ['RARE', 0.30], ['HIGH RARE', 0.16], ['SUPER RARE', 0.032], ['ULTRA RARE', 0.008]], ticketsPerChapter: 10 };
window.rollGachaRarity = (r = Math.random(), rates = window.STORY_DATA.gacha.rates) => { let acc = 0; for (const [g, p] of rates) { acc += p; if (r < acc) return g; } return 'NORMAL'; };

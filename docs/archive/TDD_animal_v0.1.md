# TDD - 동물 원정대 기술 설계 문서
> Technical Design Document
> 최초 작성: 2026-02-25

---

## 1. 기술 스택 선택

| 항목 | 선택 | 이유 |
|---|---|---|
| 언어 | Vanilla JavaScript (ES6+) | 빌드 툴 없이 즉시 실행, 모바일 브라우저 완벽 지원 |
| 렌더링 | HTML + CSS (DOM 기반) | Canvas보다 터치 이벤트 처리 쉬움, 반응형 레이아웃 자연스러움 |
| 스타일 | CSS (변수 활용) | 프레임워크 없이 컴포넌트 스타일 관리 |
| 빌드 | 없음 (단일 HTML 파일 or 모듈 분리) | 플레이어가 파일 하나로 바로 열 수 있음 |
| 테스트 | Playwright (자동 플레이봇) | 밸런스 검증, AI 시뮬레이션 |
| 에셋 | 이모지 + CSS 스타일 | MVP 단계, 외부 의존 없음 |

**왜 Canvas가 아닌가?**
- 터치 이벤트(드래그, 탭)를 DOM으로 처리하는 게 모바일에서 훨씬 안정적
- CSS transition/animation으로 bounce 효과 구현 가능 (별도 애니메이션 엔진 불필요)
- 카드 레이아웃은 Flexbox가 Canvas 직접 그리기보다 유지보수 쉬움

---

## 2. 파일 구조

```
game1/
├── index.html              # 진입점, 게임 컨테이너
├── style.css               # 전역 스타일, 테마 변수
├── docs/
│   ├── GDD.md
│   ├── TDD.md
│   ├── ROADMAP.md
│   ├── DEVLOG.md
│   └── CHANGELOG.md
└── src/
    ├── data/
    │   ├── cards.js        # 카드 정의 (데이터만)
    │   ├── animals.js      # 동물 정의 (데이터만)
    │   └── challenges.js   # 도전 정의 (데이터만)
    ├── systems/
    │   ├── GameState.js    # 전체 게임 상태 관리 (단일 진실 공급원)
    │   ├── CardSystem.js   # 카드 드로우, 플레이, 덱 관리
    │   ├── AnimalSystem.js # 동물 스탯, 행복도, 진화 조건
    │   ├── ChallengeSystem.js # 도전 판정, 성공/실패 처리
    │   ├── MapSystem.js    # 지도 생성, 노드 이동
    │   └── ShopSystem.js   # 상점 로직
    ├── ui/
    │   ├── CardUI.js       # 카드 렌더링, 드래그
    │   ├── AnimalUI.js     # 동물 패널, 스탯 표시
    │   ├── MapUI.js        # 지도 화면
    │   └── OverlayUI.js    # 모달, 결과 화면, 이벤트 팝업
    └── main.js             # 초기화, 화면 전환 라우터
```

**왜 data / systems / ui 를 분리하는가?**
- `data/`: 수치 튜닝 시 코드 로직 건드리지 않고 숫자만 수정 가능
- `systems/`: 게임 로직은 UI와 완전 분리 → Playwright 테스트 시 UI 없이 시뮬레이션 가능
- `ui/`: 렌더링 책임만 가짐, 게임 상태를 직접 변경하지 않음

---

## 3. 핵심 데이터 구조

### 3-1. GameState (단일 진실 공급원)

```javascript
// 게임 전체 상태. 모든 시스템이 이 객체를 읽고, 이 객체만 수정한다.
const GameState = {
  phase: 'map',          // 'start' | 'map' | 'challenge' | 'shop' | 'rest' | 'gameover' | 'win'
  world: 1,              // 현재 월드 (1~3)
  gold: 0,

  animals: [
    {
      id: 'bear',
      name: '아기 곰',
      emoji: '🐻',
      stats: { strength: 4, speed: 1, cuteness: 2 },
      happiness: 30,      // 0이면 이탈
      maxHappiness: 30,
      evolutionCount: 0,  // 진화 조건 카운터
      evolved: false
    }
  ],

  deck: [],              // 전체 덱 (Card 객체 배열)
  hand: [],              // 현재 손패
  discardPile: [],       // 사용한 카드

  energy: 3,             // 현재 에너지
  maxEnergy: 3,

  currentChallenge: null, // 현재 도전 객체

  items: [],             // 보유 아이템 (패시브)

  map: null,             // MapSystem이 생성한 지도 객체
  currentNode: 0,

  stats: {               // 런 통계 (결과 화면용)
    challengesCleared: 0,
    animalsRecruited: 0,
    turnsPlayed: 0
  }
}
```

### 3-2. Card 객체

```javascript
{
  id: 'meat_lunch',
  name: '고기 도시락',
  emoji: '🥩',
  description: '곰의 힘 +5',
  cost: 1,               // 에너지 소모
  rarity: 'common',      // 'common' | 'rare' | 'epic'
  type: 'food',          // 'food' | 'training' | 'affection' | 'wild' | 'special'
  targetAnimal: 'bear',  // null이면 전체 대상
  effect: {
    stat: 'strength',    // 'strength' | 'speed' | 'cuteness' | 'happiness' | 'all'
    value: 5,
    multiplier: null     // 다음 카드 효과 배수 (있을 경우)
  }
}
```

### 3-3. Challenge 객체

```javascript
{
  id: 'cross_river',
  name: '강을 건너야 한다!',
  emoji: '🌊',
  description: '빠른 동물이 필요해요.',
  requirement: {
    stat: 'speed',       // 요구 스탯 종류
    value: 10            // 요구 합계
  },
  failPenalty: {
    type: 'happiness',
    value: -15           // 행복도 감소
  },
  successReward: {
    type: 'card_choice', // 'card_choice' | 'gold' | 'animal_recruit' | 'item'
    value: null
  },
  elite: false           // 엘리트 도전 여부
}
```

### 3-4. Animal 진화 조건

```javascript
// animals.js에 정의
{
  id: 'bear',
  evolutions: [
    {
      level: 1,
      name: '곰 전사',
      emoji: '🐻‍❄️',
      condition: { type: 'challenge_cleared', stat: 'strength', count: 5 },
      statBonus: { strength: 4, speed: 1, cuteness: 0 },
      passive: '힘 카드 효과 +20%'
    }
  ]
}
```

---

## 4. 시스템 간 인터페이스

```
[사용자 입력]
      ↓
[UI Layer] — 이벤트 수신, 렌더링만 담당
      ↓
[System Layer] — 게임 로직 처리, GameState 수정
      ↓
[GameState] — 단일 진실 공급원
      ↑
[UI Layer] — GameState를 읽어 화면 업데이트
```

**규칙:**
- UI는 절대 GameState를 직접 수정하지 않는다.
- System 함수는 항상 `(gameState, ...params) => newGameState` 형태.
- 화면 전환은 `main.js`의 라우터가 담당.

---

## 5. 핵심 게임 루프 흐름

```javascript
// 도전 한 번의 흐름
function playChallengeRound(gameState, cardId) {
  // 1. 에너지 확인
  // 2. 카드를 손패 → 사용 처리
  // 3. 카드 효과 적용 (스탯 계산)
  // 4. "턴 종료" 시 요구치 vs 현재 스탯 합산 비교
  // 5. 성공: 보상 처리 → 다음 노드로
  //    실패: 패널티 처리 → 행복도 체크 → 게임오버 여부
  // 6. 덱 리셋 (discard → deck)
  // 7. UI 업데이트
}
```

---

## 6. 모바일 대응 전략

| 항목 | 구현 방법 |
|---|---|
| 터치 카드 플레이 | 카드 탭 → 즉시 플레이 (드래그 불필요, MVP에서) |
| 화면 크기 | CSS `vw/vh` + Flexbox. 기준: 360px 이상 모든 기기 |
| 카드 크기 | 최소 터치 영역 48×48px 보장 |
| 폰트 | `clamp()` 사용, 모바일/PC 자동 조정 |
| 성능 목표 | 60fps (CSS transition만 사용, JS 애니메이션 자제) |

---

## 7. Playwright 테스트 전략

### 자동 플레이봇
- 랜덤 카드 선택 봇 (1000판 시뮬레이션)
- 최적 카드 선택 봇 (그리디 알고리즘)
- 두 봇의 승률 비교로 "실력이 통하는 게임인가" 검증

### 검증 지표
```
목표 승률: 랜덤봇 15~25% / 최적봇 45~60%
→ 격차가 크면: 실력이 의미있음 (좋음)
→ 격차가 없으면: 운빨 게임 (개선 필요)
→ 최적봇도 너무 낮으면: 너무 어려움
→ 랜덤봇도 너무 높으면: 너무 쉬움
```

---

## 8. 버전별 기술 목표

| MVP | 기술 목표 |
|---|---|
| MVP 1 | 단일 HTML 파일로 동작. GameState 기본 구조. 카드 탭 플레이. |
| MVP 2 | 파일 모듈 분리. MapSystem 구현. |
| MVP 3 | AnimalSystem 진화 로직. CSS 진화 애니메이션. |
| MVP 4 | Playwright 밸런스 시뮬레이션. 전체 런 성능 테스트. |
| MVP 5 | 코드 정리. 모바일 최적화 완성. |

---

*이 문서는 시스템 구현 전 반드시 참조. 수정 시 변경 이유를 DEVLOG에 기록.*

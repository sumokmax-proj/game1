# TDD — 박동 (PULSE) 기술 설계 문서

> 코딩 기준과 기술 구조. 구현 전 반드시 확인한다.
> 최초 작성: 2026-02-28

---

## 1. 기술 스택

| 항목 | 선택 | 이유 |
|---|---|---|
| **언어** | Vanilla JS (ES6+) | 빌드 도구 없음, 즉시 실행 가능 |
| **렌더링** | HTML5 Canvas 2D | 픽셀 단위 제어, 애니메이션 최적화 |
| **스타일** | CSS (최소화) | 게임 UI는 Canvas 내부에서 직접 그림 |
| **서버** | Node.js HTTP (정적 파일 서빙) | 포트 3300, 단순 파일 서버 |
| **번들러** | 없음 | 단일 HTML 파일 원칙 |
| **프레임워크** | 없음 | 의존성 0 |

---

## 2. 파일 구조

```
/home/ubuntu/game1/
├── index.html          ← 메인 게임 (단일 파일)
├── server.js           ← Node.js 정적 파일 서버
├── CLAUDE.md           ← 최우선 지침
├── docs/
│   ├── GDD.md
│   ├── TDD.md
│   ├── ROADMAP.md
│   ├── DEVLOG.md
│   ├── CHANGELOG.md
│   └── archive/        ← 구 프로젝트 문서
└── concept_*.html      ← 컨셉 피치덱 (참고용)
```

**원칙: 게임은 index.html 단일 파일로 완결된다.**
별도 JS 파일, CSS 파일, 이미지 파일 없음.

---

## 3. Canvas 좌표계

```
canvas.width  = COLS * CELL
canvas.height = ROWS * CELL + UI_HEIGHT

게임 영역: (0, UI_HEIGHT) ~ (canvas.width, canvas.height)
UI 영역:   (0, 0) ~ (canvas.width, UI_HEIGHT)

UI_HEIGHT = 40px  ← Sanity 바 영역
```

---

## 4. 게임 상태 (GameState)

```javascript
// 상수
const COLS = 15;       // 미로 가로 셀 수 (홀수)
const ROWS = 21;       // 미로 세로 셀 수 (홀수)
let   CELL = 24;       // 셀 픽셀 크기 (화면 크기에 따라 동적 계산)

// 미로
let maze = [];         // 2D 배열. 0=통로, 1=벽

// 엔티티
let player  = { x, y };   // 플레이어 위치 (셀 좌표)
let entity  = { x, y };   // 존재 위치
let exit    = { x, y };   // 출구 위치

// 게임 상태
let sanity    = 100;   // 0~100
let gameState = '';    // 'intro' | 'playing' | 'won' | 'lost'

// 시각 상태
let revealed   = {};   // 드러난 셀: "x,y" → CellInfo 객체
let pulseRings = [];   // 소나 링 애니메이션 배열
```

### CellInfo 객체 구조
```javascript
{
  x, y,              // 셀 좌표
  isWall,            // 벽 여부
  isEntity,          // 존재 여부 (가짜 포함)
  isExit,            // 출구 여부
  isFalse,           // Sanity 효과로 생성된 가짜 여부
  alpha,             // 현재 투명도 (0~1, 매 프레임 감소)
  maxAlpha,          // 최대 투명도
  ts,                // 생성 타임스탬프 (Date.now())
  dur,               // 지속 시간 (ms)
}
```

---

## 5. 핵심 알고리즘

### 5-1. 미로 생성 (DFS Recursive Backtracker)

```javascript
function genMaze() {
  // 1. 모든 셀을 벽(1)으로 초기화
  maze = Array.from({length:ROWS}, () => Array(COLS).fill(1));

  // 2. (1,1)에서 시작, DFS로 벽 제거
  function carve(x, y) {
    maze[y][x] = 0;
    const dirs = [[0,-2],[2,0],[0,2],[-2,0]].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of dirs) {
      const nx = x+dx, ny = y+dy;
      if (nx>0 && nx<COLS-1 && ny>0 && ny<ROWS-1 && maze[ny][nx] === 1) {
        maze[y+dy/2][x+dx/2] = 0; // 중간 벽 제거
        carve(nx, ny);
      }
    }
  }
  carve(1, 1);
}
```

### 5-2. 경로 탐색 (BFS)

```javascript
function bfs(fx, fy, tx, ty) {
  const q   = [{ x:fx, y:fy, path:[] }];
  const vis = new Set([`${fx},${fy}`]);
  while (q.length) {
    const { x, y, path } = q.shift();
    if (x===tx && y===ty) return path;
    for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const nx = x+dx, ny = y+dy, k = `${nx},${ny}`;
      if (nx>=0 && nx<COLS && ny>=0 && ny<ROWS && maze[ny][nx]===0 && !vis.has(k)) {
        vis.add(k);
        q.push({ x:nx, y:ny, path:[...path, {x:nx, y:ny}] });
      }
    }
  }
  return []; // 경로 없음
}
```

### 5-3. 소나 발사

```javascript
function sonar(fromX, fromY) {
  const MAX_R = 8;
  pulseRings.push({ r:0, maxR:MAX_R*CELL, alpha:1 });

  // 반경 내 모든 셀 드러내기
  for (let dy=-MAX_R; dy<=MAX_R; dy++) {
    for (let dx=-MAX_R; dx<=MAX_R; dx++) {
      if (Math.sqrt(dx*dx+dy*dy) > MAX_R) continue;
      const cx = fromX+dx, cy = fromY+dy;
      // 경계 체크 후 revealed에 추가
      // 출구는 영구 표시 (dur = Infinity)
      // 존재는 3초, 벽은 2초
    }
  }

  // Sanity 기반 가짜 블립 추가
  if (sanity < 70) {
    const count = Math.floor((70-sanity) / 12);
    // 랜덤 위치에 가짜 빨간 점 생성
  }
}
```

---

## 6. 게임 루프

```javascript
function loop(timestamp) {
  update(timestamp);  // 상태 갱신
  draw(timestamp);    // 렌더링
  requestAnimationFrame(loop);
}

function update(ts) {
  const dt = Math.min((ts - lastTime) / 1000, 0.1); // 최대 0.1초 클램프
  lastTime = ts;

  // 순서: 존재 이동 → Sanity 계산 → 셀 알파 감소 → 펄스 링 갱신
}
```

---

## 7. 입력 처리

### 터치 판별 기준
```javascript
touchend 이벤트에서:
- 이동 거리 < 16px AND 시간 < 350ms  → 탭 → sonar()
- 이동 거리 > 14px                   → 스와이프 → movePlayer(방향)
```

### 키보드
```javascript
'ArrowUp'|'w'|'W'    → movePlayer(0, -1)
'ArrowDown'|'s'|'S'  → movePlayer(0,  1)
'ArrowLeft'|'a'|'A'  → movePlayer(-1, 0)
'ArrowRight'|'d'|'D' → movePlayer(1,  0)
' '|'Enter'          → sonar()
```

---

## 8. 렌더링 레이어 (draw 순서)

```
1. 배경 (검정)
2. 드러난 셀들 (revealed) — 알파 감소 중
   2a. 빈 공간 (희미한 점)
   2b. 벽 (흰 사각점)
   2c. 가짜 존재 (연한 빨간 점)
   2d. 진짜 존재 (빨간 글로우, 회전 사각형)
   2e. 출구 (초록 글로우, 영구)
3. 소나 링 애니메이션 (플레이어 중심 확장 원)
4. 플레이어 (흰 원, 항상 표시)
5. UI (Sanity 바, 위험 연출)
6. 오버레이 (인트로 / 승리 / 패배 화면)
```

---

## 9. 성능 기준

- **목표 FPS**: 60fps (requestAnimationFrame)
- **Canvas 크기**: 디바이스 화면 기준 동적 계산, 최대 400×700
- **revealed 객체 크기**: 최대 COLS×ROWS = 315개. 메모리 이슈 없음
- **BFS 호출**: 존재 이동 시만 (1.3초마다 1회)

---

## 10. 서버

```javascript
// server.js
const http = require('http');
const fs   = require('fs');
const path = require('path');

// 포트 3300에서 /home/ubuntu/game1/ 정적 파일 서빙
// MIME 타입: html, js, css, png, json
```

실행:
```bash
nohup node /home/ubuntu/game1/server.js > /dev/null 2>&1 &
```

---

## 11. 코딩 원칙

1. **단일 파일 원칙**: 게임 전체가 index.html 하나에 들어간다
2. **의존성 없음**: CDN, npm 패키지, 외부 리소스 사용 금지
3. **모바일 우선**: 터치 이벤트가 클릭보다 우선
4. **`touch-action: none`**: 스크롤/핀치줌 방지 필수
5. **dt 클램프**: 탭 전환 등으로 발생하는 큰 dt 방지 (`Math.min(dt, 0.1)`)
6. **`user-select: none`**: 텍스트 선택 방지

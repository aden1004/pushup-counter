# 푸시업 자동 카운터 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 폰 카메라로 푸시업을 자동 카운팅하고, 그날 목표를 묻거나 안내한 뒤 세트별 기록을 구글 시트에 누적 저장하는 웹앱을 만든다.

**Architecture:** 빌드 없는 정적 웹앱(Vanilla ESM)을 Vercel에 HTTPS로 배포한다. 자세인식은 폰 브라우저에서 MediaPipe Pose Landmarker(CDN)로 처리한다. 기록은 사용자의 구글 시트에 바인딩된 Apps Script 웹앱이 받아 저장하고 오늘 목표·누적을 회신한다. 순수 로직(각도·카운팅·보정 판정·날짜)은 Node 내장 테스트 러너로 단위테스트한다.

**Tech Stack:** Vanilla JavaScript(ESM), MediaPipe Tasks Vision, Web Speech API, Google Apps Script, Node `node:test`(테스트, 의존성 0), Vercel(배포).

---

## 파일 구조

```
C:\PushupCounter\
├── package.json            # type:module, test 스크립트 (의존성 없음)
├── .gitignore
├── index.html              # 단일 페이지
├── styles.css
├── app/
│   ├── geometry.js         # [순수] 세 관절로 각도 계산
│   ├── counter.js          # [순수] 하강→상승 1회 카운팅 상태기계
│   ├── calibration.js      # [순수] 카메라 준비/보정 판정
│   ├── dates.js            # [순수] 로컬 날짜 키(YYYY-MM-DD)
│   ├── pose.js             # [브라우저] MediaPipe 로드·관절 추출
│   ├── voice.js            # [브라우저] 한국어 음성 카운트·안내
│   ├── sheets.js           # [브라우저] Apps Script 통신
│   └── main.js             # [브라우저] 전체 흐름 오케스트레이션
├── test/
│   ├── geometry.test.js
│   ├── counter.test.js
│   ├── calibration.test.js
│   └── dates.test.js
├── apps-script.gs          # 구글에 붙여넣을 코드
└── README.md               # 시트 1회 설정 + 배포 안내
```

**책임 분리 원칙.** `app/*.js`의 순수 모듈은 브라우저 API를 import하지 않는다(테스트가 Node에서 import 가능해야 함). 브라우저 전용 모듈은 순수 모듈을 가져다 쓰되, 테스트 대상이 아니다.

---

### Task 1: 프로젝트 스캐폴드

**Files:**
- Create: `package.json`
- Create: `.gitignore`

- [ ] **Step 1: package.json 작성**

```json
{
  "name": "pushup-counter",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
```

- [ ] **Step 2: .gitignore 작성**

```
node_modules/
.vercel/
.DS_Store
```

- [ ] **Step 3: 테스트 러너가 도는지 확인**

Run: `npm test`
Expected: 테스트 파일이 아직 없으므로 "no test files found" 또는 0 테스트로 종료(에러 아님). 명령 자체가 실행되면 통과.

- [ ] **Step 4: Commit**

```bash
git add package.json .gitignore
git commit -m "chore: 프로젝트 스캐폴드(package.json, gitignore)"
```

---

### Task 2: geometry.js — 관절 각도 계산 (순수)

**Files:**
- Create: `app/geometry.js`
- Test: `test/geometry.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/geometry.test.js`:

```js
// geometry.js의 각도 계산을 검증하는 단위테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleBetween } from '../app/geometry.js';

test('일직선이면 180도', () => {
  const a = { x: 0, y: 0 }, b = { x: 1, y: 0 }, c = { x: 2, y: 0 };
  assert.ok(Math.abs(angleBetween(a, b, c) - 180) < 1e-6);
});

test('직각이면 90도', () => {
  const a = { x: 0, y: 1 }, b = { x: 0, y: 0 }, c = { x: 1, y: 0 };
  assert.ok(Math.abs(angleBetween(a, b, c) - 90) < 1e-6);
});

test('길이가 0이면 null', () => {
  const a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 1, y: 0 };
  assert.equal(angleBetween(a, b, c), null);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/geometry.test.js`
Expected: FAIL — `angleBetween`를 찾을 수 없음(모듈 없음).

- [ ] **Step 3: 최소 구현 작성**

`app/geometry.js`:

```js
// 세 관절 좌표로 가운데(b) 관절의 각도(도)를 구하는 순수 함수
export function angleBetween(a, b, c) {
  const abx = a.x - b.x, aby = a.y - b.y;
  const cbx = c.x - b.x, cby = c.y - b.y;
  const magAb = Math.hypot(abx, aby);
  const magCb = Math.hypot(cbx, cby);
  if (magAb === 0 || magCb === 0) return null;
  let cos = (abx * cbx + aby * cby) / (magAb * magCb);
  cos = Math.max(-1, Math.min(1, cos));
  return (Math.acos(cos) * 180) / Math.PI;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/geometry.test.js`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add app/geometry.js test/geometry.test.js
git commit -m "feat: 관절 각도 계산 geometry.angleBetween"
```

---

### Task 3: counter.js — 푸시업 1회 카운팅 상태기계 (순수)

**Files:**
- Create: `app/counter.js`
- Test: `test/counter.test.js`

설계: 팔꿈치 각도가 `DOWN_ANGLE(90)` 이하로 내려갔다가 `UP_ANGLE(160)` 이상으로 올라오는 한 사이클을 1개로 센다. 두 임계값(히스테리시스)으로 떨림에 의한 중복 카운트를 막는다. 상태는 `{ count, phase }`, `phase`는 `'up' | 'down'`, 시작은 `'up'`.

- [ ] **Step 1: 실패하는 테스트 작성**

`test/counter.test.js`:

```js
// counter.js의 푸시업 카운팅 상태기계를 검증하는 단위테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterState, updateCounter } from '../app/counter.js';

function run(angles) {
  let s = createCounterState();
  for (const a of angles) s = updateCounter(s, a);
  return s.count;
}

test('완전한 하강→상승 1회 = 1개', () => {
  assert.equal(run([170, 90, 170]), 1);
});

test('얕은 하강(120도)은 세지 않음', () => {
  assert.equal(run([170, 120, 170]), 0);
});

test('바닥에서 머물러도 중복 카운트 없음', () => {
  assert.equal(run([170, 80, 80, 170, 170]), 1);
});

test('연속 2회는 2개', () => {
  assert.equal(run([170, 85, 165, 80, 170]), 2);
});

test('null 각도는 상태를 바꾸지 않음', () => {
  let s = createCounterState();
  s = updateCounter(s, 80);
  s = updateCounter(s, null);
  s = updateCounter(s, 170);
  assert.equal(s.count, 1);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/counter.test.js`
Expected: FAIL — 모듈/함수 없음.

- [ ] **Step 3: 최소 구현 작성**

`app/counter.js`:

```js
// 팔꿈치 각도 흐름으로 푸시업 1회(하강→상승)를 세는 순수 상태기계
export const DOWN_ANGLE = 90;
export const UP_ANGLE = 160;

export function createCounterState() {
  return { count: 0, phase: 'up' };
}

export function updateCounter(state, elbowAngle, opts = {}) {
  if (elbowAngle == null) return state;
  const down = opts.downAngle ?? DOWN_ANGLE;
  const up = opts.upAngle ?? UP_ANGLE;
  let { count, phase } = state;
  if (phase === 'up' && elbowAngle <= down) {
    phase = 'down';
  } else if (phase === 'down' && elbowAngle >= up) {
    phase = 'up';
    count += 1;
  }
  return { count, phase };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/counter.test.js`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add app/counter.js test/counter.test.js
git commit -m "feat: 푸시업 카운팅 상태기계 counter.updateCounter"
```

---

### Task 4: calibration.js — 카메라 준비/보정 판정 (순수)

**Files:**
- Create: `app/calibration.js`
- Test: `test/calibration.test.js`

설계: 입력은 좌우 8개 관절 `{ leftShoulder,rightShoulder,leftElbow,rightElbow,leftWrist,rightWrist,leftHip,rightHip }`, 각 관절은 `{ x, y, visibility }`(x,y는 0~1 정규화). 좌우 중 더 잘 보이는 쪽을 골라 그 쪽 어깨·팔꿈치·손목·엉덩이를 검사한다. 검사 항목은 (1) 신뢰도, (2) 화면 밖 잘림, (3) 측면 여부(양 어깨의 x 거리). 반환 `{ ready, issues, side }`.

- [ ] **Step 1: 실패하는 테스트 작성**

`test/calibration.test.js`:

```js
// calibration.js의 카메라 준비 판정을 검증하는 단위테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateReadiness } from '../app/calibration.js';

// 측면에서 잘 잡힌 기준 포즈(양 어깨 x가 거의 겹침)
function goodPose() {
  const v = 0.9;
  return {
    leftShoulder: { x: 0.50, y: 0.40, visibility: v },
    rightShoulder: { x: 0.52, y: 0.40, visibility: v },
    leftElbow: { x: 0.55, y: 0.55, visibility: v },
    rightElbow: { x: 0.56, y: 0.55, visibility: v },
    leftWrist: { x: 0.58, y: 0.70, visibility: v },
    rightWrist: { x: 0.59, y: 0.70, visibility: v },
    leftHip: { x: 0.45, y: 0.50, visibility: v },
    rightHip: { x: 0.46, y: 0.50, visibility: v },
  };
}

test('잘 잡힌 측면 포즈는 ready', () => {
  const r = evaluateReadiness(goodPose());
  assert.equal(r.ready, true);
  assert.deepEqual(r.issues, []);
});

test('관절 신뢰도가 낮으면 ready 아님', () => {
  const p = goodPose();
  p.rightWrist.visibility = 0.1;
  p.leftWrist.visibility = 0.1;
  const r = evaluateReadiness(p);
  assert.equal(r.ready, false);
  assert.ok(r.issues.some((s) => s.includes('관절')));
});

test('관절이 화면 밖이면 ready 아님', () => {
  const p = goodPose();
  p.rightWrist.x = 0.01;
  p.leftWrist.x = 0.01;
  const r = evaluateReadiness(p);
  assert.equal(r.ready, false);
  assert.ok(r.issues.some((s) => s.includes('화면 밖')));
});

test('정면(양 어깨가 멀리 떨어짐)이면 옆모습 안내', () => {
  const p = goodPose();
  p.leftShoulder.x = 0.35;
  p.rightShoulder.x = 0.65;
  const r = evaluateReadiness(p);
  assert.equal(r.ready, false);
  assert.ok(r.issues.some((s) => s.includes('옆모습')));
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/calibration.test.js`
Expected: FAIL — 모듈/함수 없음.

- [ ] **Step 3: 최소 구현 작성**

`app/calibration.js`:

```js
// 자세 관절 좌표로 카메라 준비(보정) 상태를 판정하는 순수 함수
export const DEFAULTS = { minVisibility: 0.5, frameMargin: 0.05, sideMaxShoulderDx: 0.12 };

function avgVis(...joints) {
  const vs = joints.map((j) => (j && j.visibility) || 0);
  return vs.reduce((a, b) => a + b, 0) / vs.length;
}

function inFrame(j, m) {
  return j.x >= m && j.x <= 1 - m && j.y >= m && j.y <= 1 - m;
}

export function evaluateReadiness(pose, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const issues = [];

  const leftVis = avgVis(pose.leftShoulder, pose.leftElbow, pose.leftWrist);
  const rightVis = avgVis(pose.rightShoulder, pose.rightElbow, pose.rightWrist);
  const side = rightVis >= leftVis ? 'right' : 'left';

  const joints = [
    ['어깨', pose[side + 'Shoulder']],
    ['팔꿈치', pose[side + 'Elbow']],
    ['손목', pose[side + 'Wrist']],
    ['엉덩이', pose[side + 'Hip']],
  ];

  const lowVis = joints.filter(([, j]) => !j || j.visibility < o.minVisibility);
  if (lowVis.length) {
    issues.push('관절이 잘 안 보여요. 몸 전체가 보이게 폰을 더 멀리/낮게 두세요.');
  }

  const out = joints.filter(([, j]) => j && !inFrame(j, o.frameMargin));
  if (out.length) {
    const names = out.map(([n]) => n).join('·');
    issues.push(`${names}이(가) 화면 밖이에요. 몸 전체가 들어오게 맞춰주세요.`);
  }

  const dx = Math.abs(pose.leftShoulder.x - pose.rightShoulder.x);
  if (dx > o.sideMaxShoulderDx) {
    issues.push('옆모습이 보이게 돌아서세요.');
  }

  return { ready: issues.length === 0, issues, side };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/calibration.test.js`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add app/calibration.js test/calibration.test.js
git commit -m "feat: 카메라 준비 판정 calibration.evaluateReadiness"
```

---

### Task 5: dates.js — 로컬 날짜 키 (순수)

**Files:**
- Create: `app/dates.js`
- Test: `test/dates.test.js`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/dates.test.js`:

```js
// dates.js의 날짜 키 생성을 검증하는 단위테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayKey } from '../app/dates.js';

test('YYYY-MM-DD로 0 패딩', () => {
  assert.equal(todayKey(new Date(2026, 5, 3)), '2026-06-03');
});

test('두 자리 달/일도 정상', () => {
  assert.equal(todayKey(new Date(2026, 10, 25)), '2026-11-25');
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test test/dates.test.js`
Expected: FAIL — 모듈/함수 없음.

- [ ] **Step 3: 최소 구현 작성**

`app/dates.js`:

```js
// 로컬 시간 기준 날짜 키(YYYY-MM-DD)를 만드는 순수 함수
export function todayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test test/dates.test.js`
Expected: PASS (2 tests)

- [ ] **Step 5: 전체 테스트 한 번에 확인**

Run: `npm test`
Expected: PASS — geometry/counter/calibration/dates 전체 통과.

- [ ] **Step 6: Commit**

```bash
git add app/dates.js test/dates.test.js
git commit -m "feat: 로컬 날짜 키 dates.todayKey"
```

---

### Task 6: pose.js — MediaPipe 로드·관절 추출 (브라우저, 수동 검증)

**Files:**
- Create: `app/pose.js`

MediaPipe Pose 랜드마크 인덱스: 11/12 어깨(좌/우), 13/14 팔꿈치, 15/16 손목, 23/24 엉덩이.

- [ ] **Step 1: 구현 작성**

`app/pose.js`:

```js
// MediaPipe Pose Landmarker를 로드하고 비디오 프레임에서 관절 좌표를 뽑는 모듈
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const IDX = {
  leftShoulder: 11, rightShoulder: 12,
  leftElbow: 13, rightElbow: 14,
  leftWrist: 15, rightWrist: 16,
  leftHip: 23, rightHip: 24,
};

let landmarker = null;

export async function initPose() {
  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  landmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

// video와 단조 증가 타임스탬프(ms)를 받아 관절 8개를 정규화 좌표로 반환. 사람이 없으면 null.
export function detect(video, timestampMs) {
  if (!landmarker) return null;
  const res = landmarker.detectForVideo(video, timestampMs);
  if (!res.landmarks || res.landmarks.length === 0) return null;
  const lm = res.landmarks[0];
  const pose = {};
  for (const [key, i] of Object.entries(IDX)) {
    const p = lm[i];
    pose[key] = { x: p.x, y: p.y, visibility: p.visibility ?? 1 };
  }
  return pose;
}
```

- [ ] **Step 2: 수동 검증 메모**

이 모듈은 브라우저·카메라가 필요해 단위테스트 대상이 아니다. Task 10에서 전체 앱을 폰으로 띄워 사람을 비췄을 때 `detect`가 관절을 반환하는지 콘솔로 확인한다.

- [ ] **Step 3: Commit**

```bash
git add app/pose.js
git commit -m "feat: MediaPipe Pose 로드·관절 추출 pose.js"
```

---

### Task 7: voice.js — 음성 카운트·안내 (브라우저, 수동 검증)

**Files:**
- Create: `app/voice.js`

- [ ] **Step 1: 구현 작성**

`app/voice.js`:

```js
// 한국어 음성으로 숫자·안내를 읽어주는 모듈 (Web Speech API)
export function speak(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  window.speechSynthesis.speak(u);
}

const KO = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

export function speakCount(n) {
  speak(n >= 1 && n <= 10 ? KO[n] : String(n));
}

export function announceGoal(goal) {
  speak(`오늘 목표는 ${goal}개입니다`);
}
```

- [ ] **Step 2: Commit**

```bash
git add app/voice.js
git commit -m "feat: 한국어 음성 카운트·목표 안내 voice.js"
```

---

### Task 8: sheets.js — Apps Script 통신 (브라우저, 수동 검증)

**Files:**
- Create: `app/sheets.js`

CORS 회피: 본문을 `text/plain`으로 보내 프리플라이트를 피한다. Apps Script 웹앱은 최종 응답(googleusercontent.com)에 `Access-Control-Allow-Origin: *`를 포함하므로 응답을 읽을 수 있다.

- [ ] **Step 1: 구현 작성**

`app/sheets.js`:

```js
// Apps Script 웹앱과 통신해 오늘 데이터를 조회하고 목표·세트를 기록하는 모듈
const KEY = 'pushup.sheetUrl';

export function getEndpoint() {
  return localStorage.getItem(KEY) || '';
}

export function setEndpoint(url) {
  localStorage.setItem(KEY, url.trim());
}

// { goal: number|null, cumulative: number, hasRecord: boolean }
export async function fetchToday() {
  const res = await fetch(getEndpoint(), { method: 'GET' });
  return res.json();
}

async function post(payload) {
  const res = await fetch(getEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export function saveGoal(goal) {
  return post({ action: 'setGoal', goal });
}

// { cumulative: number } 반환
export function logSet(count) {
  return post({ action: 'logSet', count });
}
```

- [ ] **Step 2: Commit**

```bash
git add app/sheets.js
git commit -m "feat: Apps Script 통신 sheets.js"
```

---

### Task 9: apps-script.gs — 구글에 붙여넣을 코드

**Files:**
- Create: `apps-script.gs`

`Log` 탭은 `[시각, 세트개수, 그날누적]`, `Goals` 탭은 `[날짜, 목표]`. 날짜는 모두 텍스트 `yyyy-MM-dd`로 저장/비교한다.

- [ ] **Step 1: 구현 작성**

`apps-script.gs`:

```js
// 푸시업 기록을 구글 시트에 저장하고 오늘 목표·누적을 회신하는 Apps Script 웹앱
function getSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
  }
  return sh;
}

function todayKey_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function dateKeyOf_(cell) {
  if (cell instanceof Date) {
    return Utilities.formatDate(cell, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(cell).slice(0, 10);
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function todayCumulative_() {
  var log = getSheet_('Log', ['시각', '세트개수', '그날누적']);
  var today = todayKey_();
  var data = log.getDataRange().getValues();
  var sum = 0, has = false;
  for (var i = 1; i < data.length; i++) {
    if (dateKeyOf_(data[i][0]) === today) {
      sum += Number(data[i][1]) || 0;
      has = true;
    }
  }
  return { sum: sum, has: has };
}

function todayGoal_() {
  var goals = getSheet_('Goals', ['날짜', '목표']);
  var today = todayKey_();
  var data = goals.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).slice(0, 10) === today) {
      return Number(data[i][1]) || 0;
    }
  }
  return null;
}

function doGet() {
  var c = todayCumulative_();
  return json_({ goal: todayGoal_(), cumulative: c.sum, hasRecord: c.has });
}

function doPost(e) {
  var body = JSON.parse(e.postData.contents);

  if (body.action === 'setGoal') {
    var goals = getSheet_('Goals', ['날짜', '목표']);
    var today = todayKey_();
    var data = goals.getDataRange().getValues();
    var goal = Number(body.goal) || 0;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).slice(0, 10) === today) {
        goals.getRange(i + 1, 2).setValue(goal);
        return json_({ ok: true, goal: goal });
      }
    }
    goals.appendRow([today, goal]);
    return json_({ ok: true, goal: goal });
  }

  if (body.action === 'logSet') {
    var log = getSheet_('Log', ['시각', '세트개수', '그날누적']);
    var before = todayCumulative_();
    var count = Number(body.count) || 0;
    var cumulative = before.sum + count;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    log.appendRow([now, count, cumulative]);
    return json_({ ok: true, cumulative: cumulative });
  }

  return json_({ ok: false, error: 'unknown action' });
}
```

- [ ] **Step 2: Commit**

```bash
git add apps-script.gs
git commit -m "feat: 구글 시트 기록 Apps Script(doGet/doPost)"
```

---

### Task 10: index.html + styles.css + main.js — 전체 흐름 (브라우저, 수동 검증)

**Files:**
- Create: `index.html`
- Create: `styles.css`
- Create: `app/main.js`

흐름: 시트 URL 미설정 → 설정 입력 → 저장. 오늘 데이터 조회 → 목표 없으면 묻고 저장, 있으면 음성 안내. 카메라 시작 → 매 프레임 자세 검출 → 보정(준비)·카운트다운·카운팅·이탈 일시정지 상태기계 → "세트 저장"으로 기록.

- [ ] **Step 1: index.html 작성**

`index.html`:

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>푸시업 카운터</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <!-- 최초 1회: 시트 URL 설정 -->
  <section id="setup" class="screen hidden">
    <h1>최초 설정</h1>
    <p>구글 Apps Script 웹앱 URL을 붙여넣으세요. (README 참고)</p>
    <input id="sheetUrl" type="url" placeholder="https://script.google.com/macros/s/.../exec" />
    <button id="saveUrl">저장</button>
  </section>

  <!-- 그날 첫 시작: 목표 입력 -->
  <section id="goalSetup" class="screen hidden">
    <h1>오늘 목표</h1>
    <p>오늘 할 푸시업 목표 개수를 입력하세요.</p>
    <input id="goalInput" type="number" min="1" inputmode="numeric" placeholder="예: 100" />
    <button id="saveGoal">시작</button>
  </section>

  <!-- 운동 화면 -->
  <section id="workout" class="screen hidden">
    <video id="video" playsinline muted></video>
    <div id="overlay">
      <div id="progress">오늘 0 / 목표 0</div>
      <div id="count">0</div>
      <div id="status"></div>
    </div>
    <button id="saveSet">세트 저장</button>
  </section>

  <script type="module" src="app/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: styles.css 작성**

`styles.css`:

```css
/* 푸시업 카운터 화면 스타일 — 큰 숫자 중심의 풀스크린 레이아웃 */
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #000; color: #fff; }
.hidden { display: none !important; }

.screen { min-height: 100vh; padding: 24px; }
#setup, #goalSetup {
  display: flex; flex-direction: column; gap: 16px;
  justify-content: center; align-items: stretch; max-width: 480px; margin: 0 auto;
}
#setup input, #goalSetup input {
  font-size: 20px; padding: 14px; border-radius: 10px; border: none;
}
button {
  font-size: 20px; padding: 16px; border: none; border-radius: 12px;
  background: #2e7d32; color: #fff; cursor: pointer;
}

#workout { position: relative; padding: 0; }
#video {
  width: 100vw; height: 100vh; object-fit: cover; transform: scaleX(-1);
  background: #111;
}
#overlay {
  position: absolute; inset: 0; pointer-events: none;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
#progress {
  position: absolute; top: env(safe-area-inset-top, 16px); left: 0; right: 0;
  text-align: center; font-size: 22px; text-shadow: 0 2px 6px #000;
}
#count {
  font-size: 40vw; font-weight: 800; line-height: 1; text-shadow: 0 4px 16px #000;
}
#status {
  position: absolute; bottom: 120px; left: 16px; right: 16px;
  text-align: center; font-size: 22px; text-shadow: 0 2px 6px #000;
  background: rgba(0,0,0,0.45); padding: 12px; border-radius: 12px;
}
#workout.ready #video { outline: 8px solid #2e7d32; outline-offset: -8px; }
#saveSet {
  position: absolute; bottom: env(safe-area-inset-bottom, 24px); left: 24px; right: 24px;
}
```

- [ ] **Step 3: main.js 작성**

`app/main.js`:

```js
// 전체 흐름을 오케스트레이션하는 진입점 — 설정·목표·카메라·보정·카운팅·기록
import { detect, initPose } from './pose.js';
import { evaluateReadiness } from './calibration.js';
import { createCounterState, updateCounter } from './counter.js';
import { angleBetween } from './geometry.js';
import { speakCount, announceGoal, speak } from './voice.js';
import { getEndpoint, setEndpoint, fetchToday, saveGoal, logSet } from './sheets.js';

const $ = (id) => document.getElementById(id);
const show = (id) => {
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
  $(id).classList.remove('hidden');
};

let goal = 0;
let cumulative = 0;
let counter = createCounterState();

// 보정/카운팅 상태기계용
const READY_HOLD_MS = 1500; // 준비 자세 유지 시간
const LOST_MS = 1500;       // 이탈 판정 시간
let phase = 'calibrating';  // 'calibrating' | 'countdown' | 'counting'
let readySince = null;
let lostSince = null;
let countdownEnds = 0;

function updateProgress() {
  $('progress').textContent = `오늘 ${cumulative + counter.count} / 목표 ${goal}`;
}

function setStatus(text) {
  $('status').textContent = text || '';
}

async function boot() {
  // 1) 시트 URL 설정
  if (!getEndpoint()) {
    show('setup');
    $('saveUrl').onclick = () => {
      const url = $('sheetUrl').value.trim();
      if (!url) return;
      setEndpoint(url);
      boot();
    };
    return;
  }

  // 2) 오늘 데이터 조회
  let today;
  try {
    today = await fetchToday();
  } catch (e) {
    show('setup');
    setStatus('시트 연결 실패. URL을 확인하세요.');
    return;
  }
  cumulative = today.cumulative || 0;

  // 3) 목표: 없으면 묻고, 있으면 안내
  if (today.goal == null) {
    show('goalSetup');
    $('saveGoal').onclick = async () => {
      const g = parseInt($('goalInput').value, 10);
      if (!g || g < 1) return;
      await saveGoal(g);
      goal = g;
      startWorkout();
    };
    return;
  }
  goal = today.goal;
  announceGoal(goal);
  startWorkout();
}

async function startWorkout() {
  show('workout');
  updateProgress();
  setStatus('카메라를 준비하는 중...');

  const video = $('video');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();

  await initPose();
  $('saveSet').onclick = onSaveSet;

  requestAnimationFrame(loop);
}

function loop(ts) {
  const video = $('video');
  const pose = detect(video, ts);

  if (!pose) {
    handleLost();
  } else if (phase === 'counting') {
    handleCounting(pose);
  } else {
    handleCalibration(pose, ts);
  }

  requestAnimationFrame(loop);
}

function handleCalibration(pose, ts) {
  $('workout').classList.remove('ready');
  const r = evaluateReadiness(pose);

  if (phase === 'countdown') {
    const left = Math.ceil((countdownEnds - ts) / 1000);
    if (left <= 0) {
      phase = 'counting';
      setStatus('');
    } else {
      setStatus(String(left));
    }
    return;
  }

  if (!r.ready) {
    readySince = null;
    setStatus(r.issues[0]);
    return;
  }

  // 준비됨 — 일정 시간 유지되면 카운트다운
  $('workout').classList.add('ready');
  if (readySince == null) readySince = ts;
  const held = ts - readySince;
  if (held >= READY_HOLD_MS) {
    phase = 'countdown';
    countdownEnds = ts + 3000;
    speak('준비, 셋, 둘, 하나');
  } else {
    setStatus('좋아요! 자세를 유지하세요.');
  }
}

function handleCounting(pose) {
  lostSince = null;
  const r = evaluateReadiness(pose);
  const side = r.side;
  const angle = angleBetween(
    pose[side + 'Shoulder'],
    pose[side + 'Elbow'],
    pose[side + 'Wrist']
  );
  const before = counter.count;
  counter = updateCounter(counter, angle);
  if (counter.count > before) {
    $('count').textContent = String(counter.count);
    speakCount(counter.count);
    updateProgress();
  }
}

function handleLost() {
  if (phase !== 'counting') {
    setStatus('사람이 보이지 않아요. 화면 안에 들어와 주세요.');
    return;
  }
  const ts = performance.now();
  if (lostSince == null) lostSince = ts;
  if (ts - lostSince >= LOST_MS) {
    phase = 'calibrating';
    readySince = null;
    setStatus('자세를 놓쳤어요. 위치를 다시 잡아주세요. (개수 유지)');
  }
}

async function onSaveSet() {
  const setCount = counter.count;
  if (setCount <= 0) return;
  setStatus('저장 중...');
  try {
    const res = await logSet(setCount);
    cumulative = res.cumulative;
  } catch (e) {
    cumulative += setCount;
  }
  counter = createCounterState();
  $('count').textContent = '0';
  phase = 'calibrating';
  readySince = null;
  updateProgress();
  setStatus(`저장됨! 다음 세트를 준비하세요.`);
}

boot();
```

- [ ] **Step 4: 로컬에서 띄워 정적 로딩 확인**

Run: `npx --yes serve -l 5000 .` (또는 임의 정적 서버)
브라우저(PC, localhost는 보안 컨텍스트라 카메라 허용됨)에서 `http://localhost:5000` 접속.
Expected: 시트 URL이 없으면 "최초 설정" 화면이 보인다. (시트 연동 전이므로 여기까지 확인.)

- [ ] **Step 5: Commit**

```bash
git add index.html styles.css app/main.js
git commit -m "feat: 전체 흐름 화면·오케스트레이션(index/styles/main)"
```

---

### Task 11: README + 배포

**Files:**
- Create: `README.md`

- [ ] **Step 1: README 작성**

`README.md`:

````markdown
# 푸시업 자동 카운터

폰 카메라로 푸시업을 자동으로 세고, 세트별 기록을 구글 시트에 누적 저장하는 웹앱.

## 1. 구글 시트 연동 (최초 1회)

1. 구글 시트를 새로 만든다.
2. 상단 메뉴 **확장 프로그램 → Apps Script**.
3. 기본 코드를 지우고 이 저장소의 `apps-script.gs` 내용을 전부 붙여넣고 저장.
4. **배포 → 새 배포 → 유형: 웹 앱**.
   - 실행: **나**
   - 액세스 권한: **모든 사용자**
5. 배포하면 나오는 **웹 앱 URL**(`.../exec`)을 복사.
6. 앱을 처음 열면 나오는 "최초 설정" 화면에 이 URL을 붙여넣는다.

`Log`, `Goals` 탭은 자동으로 생성된다.

## 2. 사용법

- 그날 처음 열면 **오늘 목표**를 묻는다. 이후 다시 열면 "오늘 목표는 N개입니다" 안내 후 진행.
- **옆모습**이 카메라에 보이도록 폰을 세로로 세워 바닥 근처에 두고, 몸 전체가 들어오게 맞춘다.
- 화면 안내대로 자세가 잡히면 3-2-1 후 카운팅이 시작된다.
- 한 세트가 끝나면 **세트 저장**을 누른다. 시각·개수·그날 누적이 시트에 한 줄 기록된다.

## 3. 로컬 실행 (개발)

```bash
npm test          # 순수 로직 단위테스트
npx serve .       # 정적 서버로 띄우기 (localhost는 카메라 허용)
```

## 4. 배포

정적 파일이므로 Vercel에 그대로 올린다.

```bash
npm i -g vercel
vercel --prod
```

배포된 HTTPS URL을 폰에서 열면 카메라가 동작한다.
````

- [ ] **Step 2: 전체 테스트 최종 확인**

Run: `npm test`
Expected: PASS — 전체 단위테스트 통과.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: README(시트 연동·사용법·배포)"
```

- [ ] **Step 4: Vercel 배포**

`vercel --prod`로 배포하고 나온 URL을 사용자에게 전달. (또는 Vercel MCP로 배포.)

---

## 수동 검증 체크리스트 (배포 후 폰)

- [ ] 폰에서 배포 URL 접속 → 카메라 권한 허용 → 영상이 보인다.
- [ ] 그날 첫 실행: 목표 입력 화면이 뜨고, 저장하면 시트 `Goals`에 행이 생긴다.
- [ ] 재실행: "오늘 목표는 N개입니다" 음성이 나오고 목표를 다시 묻지 않는다.
- [ ] 옆모습으로 자세를 잡으면 초록 테두리 + 3-2-1 후 카운팅 시작.
- [ ] 푸시업 1회마다 큰 숫자 증가 + "하나, 둘…" 음성.
- [ ] 화면에서 벗어나면 일시정지 안내가 뜨고, 복귀하면 개수를 유지한 채 이어 센다.
- [ ] "세트 저장" → 시트 `Log`에 [시각, 개수, 그날 누적] 한 줄 추가, 진행률 갱신.
- [ ] 같은 날 두 번째 세트 저장 시 누적이 이어진다.

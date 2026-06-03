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
      try {
        await saveGoal(g);
      } catch (e) {
        setStatus('목표 저장에 실패했어요. 시트 연결을 확인해주세요.');
        return;
      }
      goal = g;
      startWorkout();
    };
    return;
  }
  goal = today.goal;
  startWorkout(true);
}

async function startWorkout(announce = false) {
  show('workout');
  updateProgress();
  setStatus('카메라를 준비하는 중...');

  const video = $('video');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    await initPose();
    if (announce) announceGoal(goal);
  } catch (e) {
    setStatus('카메라를 시작할 수 없습니다. 카메라 권한을 허용했는지 확인하고 새로고침 해주세요.');
    return;
  }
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
    if (phase === 'countdown') {
      phase = 'calibrating';
      readySince = null;
      countdownEnds = 0;
    }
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
    cumulative = (typeof res.cumulative === 'number' && !Number.isNaN(res.cumulative))
      ? res.cumulative
      : cumulative + setCount;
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

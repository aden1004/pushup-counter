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
  const json = await res.json();
  if (json.ok === false) throw new Error(json.error || 'Apps Script error');
  return json;
}

export function saveGoal(goal) {
  return post({ action: 'setGoal', goal });
}

// { cumulative: number } 반환
export function logSet(count) {
  return post({ action: 'logSet', count });
}

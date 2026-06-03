// 로컬 시간 기준 날짜 키(YYYY-MM-DD)를 만드는 순수 함수
export function todayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

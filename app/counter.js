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

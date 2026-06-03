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

  if (pose.leftShoulder && pose.rightShoulder) {
    const dx = Math.abs(pose.leftShoulder.x - pose.rightShoulder.x);
    if (dx > o.sideMaxShoulderDx) {
      issues.push('옆모습이 보이게 돌아서세요.');
    }
  }

  return { ready: issues.length === 0, issues, side };
}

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

test('오른쪽이 더 잘 보이면 side는 right', () => {
  const p = goodPose();
  p.leftShoulder.visibility = 0.3;
  p.leftElbow.visibility = 0.3;
  p.leftWrist.visibility = 0.3;
  const r = evaluateReadiness(p);
  assert.equal(r.side, 'right');
  assert.equal(r.ready, true);
});

test('정면(양 어깨가 멀리 떨어짐)이면 옆모습 안내', () => {
  const p = goodPose();
  p.leftShoulder.x = 0.35;
  p.rightShoulder.x = 0.65;
  const r = evaluateReadiness(p);
  assert.equal(r.ready, false);
  assert.ok(r.issues.some((s) => s.includes('옆모습')));
});

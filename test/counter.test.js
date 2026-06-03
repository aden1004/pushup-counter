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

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

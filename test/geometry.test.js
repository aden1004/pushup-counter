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

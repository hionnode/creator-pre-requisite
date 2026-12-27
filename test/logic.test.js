import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configProblems, itemProblems, dayOf, daysKept, plan, promptFor, safeUrl } from '../public/logic.js';

test('the next step is the first one not done today', () => {
  const items = [{ kind: 'save', date: '2030-01-02' }, { kind: 'page', date: '2030-01-01' }];
  assert.equal(plan(items, '2030-01-02', false).next.kind, 'page');
  assert.equal(plan(items, '2030-01-02', true).next.kind, 'take');
  assert.equal(plan([...items, { kind: 'take', date: '2030-01-02' }], '2030-01-02', true).next, null);
});
test('a day counts with one save and one take', () => {
  assert.equal(daysKept([{ kind: 'save', date: 'a' }, { kind: 'take', date: 'a' }, { kind: 'save', date: 'b' }]), 1);
});
test('days follow the local clock', () => assert.equal(dayOf(new Date(2030, 0, 5, 0, 10)), '2030-01-05'));
test('ideas change daily and can be skipped', () => {
  assert.notEqual(promptFor(['a', 'b'], '2030-01-01'), promptFor(['a', 'b'], '2030-01-02'));
  assert.notEqual(promptFor(['a', 'b'], '2030-01-01'), promptFor(['a', 'b'], '2030-01-01', 1));
  assert.equal(promptFor([], '2030-01-01'), '');
});
test('only web links are opened', () => { assert.equal(safeUrl('javascript:alert(1)'), ''); assert.equal(safeUrl('https://example.com'), 'https://example.com/'); });
test('the examples in INTERVIEW.md are valid', () => {
  const blocks = [...readFileSync(new URL('../INTERVIEW.md', import.meta.url), 'utf8').matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
  assert.equal(blocks.length, 3);
  assert.deepEqual(configProblems(blocks[0]), []);
  assert.deepEqual(itemProblems(blocks[1]), []);
  assert.deepEqual(itemProblems(blocks[2]), []);
});
test('bad data is named', () => {
  assert.equal(configProblems({ start: '1 January', prompts: [], targets: { ideas: 3 }, tools: { write: { url: 'notes' } } }).length, 4);
  assert.equal(itemProblems({ id: 'item-0001', kind: 'save', date: '2030-01-01', at: '2030-01-01T09:00:00Z', title: 'x' }).length, 2);
});

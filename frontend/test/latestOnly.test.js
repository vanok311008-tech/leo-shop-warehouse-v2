import { expect, test } from 'bun:test';
import { latestOnly } from '../src/application/latestOnly.js';

test('ignores the answer of an outdated request', async () => {
  const finish = [];
  const applied = [];
  const { loading, run } = latestOnly(
    () => new Promise((resolve) => finish.push(resolve)),
    (value) => applied.push(value)
  );

  const first = run();
  const second = run();
  finish[1]('new');
  await second;
  finish[0]('old');
  await first;

  expect(applied).toEqual(['new']);
  expect(loading.value).toBe(false);
});

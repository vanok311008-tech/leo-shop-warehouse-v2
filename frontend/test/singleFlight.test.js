import { describe, expect, test } from 'bun:test';
import { singleFlight } from '../src/application/singleFlight.js';

describe('singleFlight', () => {
  test('ignores a repeated call while the first one is running', async () => {
    let calls = 0;
    let finish;
    const { pending, run } = singleFlight(() => {
      calls++;
      return new Promise((resolve) => (finish = resolve));
    });

    const first = run();
    await run();
    expect(pending.value).toBe(true);
    finish();
    await first;

    expect(calls).toBe(1);
    expect(pending.value).toBe(false);
  });

  test('unlocks after a failure', async () => {
    const { pending, run } = singleFlight(async () => {
      throw new Error('boom');
    });

    await expect(run()).rejects.toThrow('boom');
    expect(pending.value).toBe(false);
  });
});

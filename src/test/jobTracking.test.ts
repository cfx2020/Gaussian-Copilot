import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOutputFreshForSubmission,
  isSchedulerActiveState,
  isTerminalJobState,
  mapWithConcurrency,
  shouldConfirmTerminalState,
  summarizeCancelJobOutcomes,
} from '../submission/jobTracking';

test('scheduler queued and running states remain authoritative while a job is active', () => {
  assert.equal(isSchedulerActiveState('queued'), true);
  assert.equal(isSchedulerActiveState('running'), true);
  assert.equal(isSchedulerActiveState('completed'), false);
  assert.equal(isSchedulerActiveState('failed'), false);
});

test('only non-terminal tracked jobs need terminal confirmation', () => {
  assert.equal(shouldConfirmTerminalState('queued'), true);
  assert.equal(shouldConfirmTerminalState('running'), true);
  assert.equal(shouldConfirmTerminalState('unknown'), true);
  assert.equal(shouldConfirmTerminalState('completed'), false);
  assert.equal(shouldConfirmTerminalState('failed'), false);
  assert.equal(shouldConfirmTerminalState('cancelled'), false);
  assert.equal(isTerminalJobState('completed'), true);
});

test('output files older than the submission are rejected as stale', () => {
  const submittedAt = '2026-07-10T09:00:00.000Z';
  assert.equal(isOutputFreshForSubmission(submittedAt, Date.parse('2026-07-10T08:59:50.000Z')), false);
  assert.equal(isOutputFreshForSubmission(submittedAt, Date.parse('2026-07-10T09:00:01.000Z')), true);
});

test('output freshness tolerates coarse one-second filesystem timestamps', () => {
  const submittedAt = '2026-07-10T09:00:00.800Z';
  assert.equal(isOutputFreshForSubmission(submittedAt, Date.parse('2026-07-10T09:00:00.000Z')), true);
});

test('bounded concurrency preserves result order', async () => {
  let running = 0;
  let maxRunning = 0;
  const results = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async (value) => {
    running += 1;
    maxRunning = Math.max(maxRunning, running);
    await new Promise((resolve) => setTimeout(resolve, 2));
    running -= 1;
    return value * 10;
  });

  assert.deepEqual(results, [10, 20, 30, 40, 50]);
  assert.equal(maxRunning, 2);
});

test('batch cancellation summary keeps partial failures and skips separate', () => {
  assert.deepEqual(summarizeCancelJobOutcomes([
    { status: 'cancelled' },
    { status: 'cancelled' },
    { status: 'skipped' },
    { status: 'failed', message: '123.server: permission denied' },
  ]), {
    requested: 4,
    cancelled: 2,
    skipped: 1,
    failed: 1,
    failureMessages: ['123.server: permission denied'],
  });
});

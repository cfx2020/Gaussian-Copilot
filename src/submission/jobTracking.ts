import { JobState } from './types';

const OUTPUT_TIMESTAMP_TOLERANCE_MS = 1_000;

export interface CancelJobOutcome {
  status: 'cancelled' | 'skipped' | 'failed';
  message?: string;
}

export interface CancelJobsSummary {
  requested: number;
  cancelled: number;
  skipped: number;
  failed: number;
  failureMessages: string[];
}

export function isTerminalJobState(state: JobState): boolean {
  return state === 'completed' || state === 'failed' || state === 'cancelled';
}

export function shouldConfirmTerminalState(state: JobState): boolean {
  return !isTerminalJobState(state);
}

export function isSchedulerActiveState(state: JobState): boolean {
  return state === 'queued' || state === 'running';
}

export function isOutputFreshForSubmission(submittedAt: string, modifiedAtMs: number): boolean {
  const submittedAtMs = Date.parse(submittedAt);
  if (!Number.isFinite(submittedAtMs)) {
    return true;
  }

  return modifiedAtMs + OUTPUT_TIMESTAMP_TOLERANCE_MS >= submittedAtMs;
}

export function summarizeCancelJobOutcomes(outcomes: CancelJobOutcome[]): CancelJobsSummary {
  return {
    requested: outcomes.length,
    cancelled: outcomes.filter((outcome) => outcome.status === 'cancelled').length,
    skipped: outcomes.filter((outcome) => outcome.status === 'skipped').length,
    failed: outcomes.filter((outcome) => outcome.status === 'failed').length,
    failureMessages: outcomes
      .filter((outcome) => outcome.status === 'failed' && outcome.message)
      .map((outcome) => outcome.message as string),
  };
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  if (!items.length) {
    return [];
  }

  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex]);
    }
  });

  await Promise.all(workers);
  return results;
}

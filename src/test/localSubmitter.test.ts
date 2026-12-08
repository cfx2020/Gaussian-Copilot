import test, { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import childProcess = require('node:child_process');
import type { GaussianCopilotSettings } from '../config/settings';
import { LocalSubmitter, parseQstatUserOutput } from '../submission/localSubmitter';

const settings: GaussianCopilotSettings = {
  runCommandTemplate: 'gsub {file}',
  preCommands: [],
  batchDelayMs: 0,
  parser: { maxFrames: 500 },
  jobs: { autoRefreshSeconds: 0, username: 'alice' },
  viewer: {
    backgroundColor: 'white',
    style: 'ballStick',
    stickRadius: 0.18,
    sphereScale: 0.25,
    vibrationFps: 10,
    maxDisplayedFrequencies: 180,
    autoZoomOnFrameChange: false,
  },
  customTemplates: [],
};

interface CommandRun {
  command: string;
  shell?: string;
  args?: readonly string[];
}

function mockCommands(t: TestContext, outputFor: (command: string) => string | Error): CommandRun[] {
  const runs: CommandRun[] = [];
  type Callback = (error: Error | null, stdout: string, stderr: string) => void;
  const respond = (command: string, callback: Callback): void => {
    const output = outputFor(command);
    callback(output instanceof Error ? output : null, typeof output === 'string' ? output : '', '');
  };

  t.mock.method(childProcess, 'exec', (command: string, options: childProcess.ExecOptions, callback: Callback) => {
    runs.push({ command, shell: options.shell });
    respond(command, callback);
  });
  t.mock.method(childProcess, 'execFile', (shell: string, args: string[], _options: childProcess.ExecFileOptions, callback: Callback) => {
    const command = args[args.length - 1];
    runs.push({ command, shell, args });
    respond(command, callback);
  });
  return runs;
}

const extendedTable = `
Job ID          Username Queue    Jobname    SessID NDS TSK Memory Time  S Time
--------------- -------- -------- ---------- ------ --- --- ------ ----- - -----
12345.server    alice    normal   water-opt  10001   1   8    16gb 48:00 R 00:01
`;

const compactTable = `
Job ID                    Name             User            Time Use S Queue
------------------------- ---------------- --------------- -------- - -----
22345.server              ir-freq          alice           00:00:12 R normal
`;

const emptyTable = `
Job ID                    Name             User            Time Use S Queue
------------------------- ---------------- --------------- -------- - -----
`;

test('parseQstatUserOutput parses qstat -a -u table output', () => {
  const stdout = `
Job ID          Username Queue    Jobname    SessID NDS TSK Memory Time  S Time
--------------- -------- -------- ---------- ------ --- --- ------ ----- - -----
12345.server    linsay   normal   water-opt  10001   1   8    16gb 48:00 R 00:01
12346.server    linsay   normal   ts-search  10002   1   8    16gb 48:00 Q 00:00
`;

  assert.deepEqual(parseQstatUserOutput(stdout), [
    { id: '12345.server', name: 'water-opt', state: 'running' },
    { id: '12346.server', name: 'ts-search', state: 'queued' },
  ]);
});

test('parseQstatUserOutput parses qstat -u table output', () => {
  const stdout = `
Job ID                    Name             User            Time Use S Queue
------------------------- ---------------- --------------- -------- - -----
22345.server              ir-freq          linsay          00:00:12 R normal
22346.server              ligand-opt       linsay          00:00:00 Q normal
22347.server              water-opt        linsay          00:00:20 R Q
`;

  assert.deepEqual(parseQstatUserOutput(stdout), [
    { id: '22345.server', name: 'ir-freq', state: 'running' },
    { id: '22346.server', name: 'ligand-opt', state: 'queued' },
    { id: '22347.server', name: 'water-opt', state: 'running' },
  ]);
});

test('listUserJobs discovers jobs submitted outside the extension', async (t) => {
  const runs = mockCommands(t, () => extendedTable);

  assert.deepEqual(await new LocalSubmitter(settings).listUserJobs('alice'), [
    { id: '12345.server', name: 'water-opt', state: 'running' },
  ]);
  assert.equal(runs.length, 1);
  assert.match(runs[0].command, /qstat -a -u 'alice'$/);
});

test('listUserJobs falls back to the compact table when the extended query is empty or fails', async (t) => {
  for (const primaryOutput of [emptyTable, new Error('extended qstat unavailable')]) {
    await t.test(typeof primaryOutput === 'string' ? 'empty extended query' : 'failed extended query', async (subtest) => {
      const runs = mockCommands(subtest, (command) => /qstat -a -u /.test(command) ? primaryOutput : compactTable);

      assert.deepEqual(await new LocalSubmitter(settings).listUserJobs('alice'), [
        { id: '22345.server', name: 'ir-freq', state: 'running' },
      ]);
      assert.equal(runs.length, 2);
      assert.match(runs[1].command, /qstat -u 'alice'$/);
    });
  }
});

test('listUserJobs returns no jobs for successful empty scheduler tables', async (t) => {
  mockCommands(t, () => emptyTable);

  assert.deepEqual(await new LocalSubmitter(settings).listUserJobs('alice'), []);
});

test('listUserJobs reports a failed fallback after an empty primary query', async (t) => {
  mockCommands(t, (command) => /qstat -a -u /.test(command) ? emptyTable : new Error('qstat unavailable in extension shell'));

  await assert.rejects(new LocalSubmitter(settings).listUserJobs('alice'), /qstat unavailable in extension shell/);
});

test('listUserJobs preserves diagnostics when both scheduler queries fail', async (t) => {
  mockCommands(t, (command) => new Error(/qstat -a -u /.test(command) ? 'extended query failed' : 'compact query failed'));

  await assert.rejects(new LocalSubmitter(settings).listUserJobs('alice'), (error: Error) => {
    assert.match(error.message, /extended query failed/);
    assert.match(error.message, /compact query failed/);
    return true;
  });
});

test('scheduler commands load the Unix login environment without changing submission shell behavior', { skip: process.platform === 'win32' }, async (t) => {
  const runs = mockCommands(t, (command) => {
    if (/qstat -a -u /.test(command)) {
      return extendedTable;
    }
    if (/qstat -f /.test(command)) {
      return 'job_state = R';
    }
    return /gsub /.test(command) ? '54321.server' : '';
  });
  const submitter = new LocalSubmitter(settings);

  await submitter.listUserJobs('alice');
  await submitter.query('12345.server');
  await submitter.cancel('12345.server');
  const submission = await submitter.submit({
    localFilePath: '/tmp/water.gjf',
    fileName: 'water.gjf',
    baseName: 'water',
  });

  assert.equal(submission.jobId, '54321.server');
  assert.equal(runs.length, 4);
  for (const run of runs.slice(0, 3)) {
    assert.match(run.shell ?? '', /(?:^|\/)bash$/);
    assert.equal(run.args?.[0], '-lc');
  }
  assert.equal(runs[3].args, undefined);
  assert.match(runs[3].command, /gsub \/tmp\/water\.gjf$/);
});

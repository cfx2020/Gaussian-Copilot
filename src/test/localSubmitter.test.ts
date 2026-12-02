import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQstatUserOutput } from '../submission/localSubmitter';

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
`;

  assert.deepEqual(parseQstatUserOutput(stdout), [
    { id: '22345.server', name: 'ir-freq', state: 'running' },
    { id: '22346.server', name: 'ligand-opt', state: 'queued' },
  ]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { buildLaunchCommand, launchApplication, validateApplication } from '../launcher';

test('direct application arguments replace every placeholder or append the file', () => {
  const file = '/data/中文 molecule.log';
  assert.deepEqual(buildLaunchCommand('/opt/gview', file, [], 'linux'), {
    command: '/opt/gview', args: [file],
  });
  assert.deepEqual(buildLaunchCommand('/opt/gview', file, ['--mode', 'normal'], 'linux').args, ['--mode', 'normal', file]);
  assert.deepEqual(buildLaunchCommand('/opt/gview', file, ['--input={file}', '{file}:{file}'], 'linux').args, [
    `--input=${file}`, `${file}:${file}`,
  ]);
});

test('macOS app opens a document on every call and passes explicit app arguments', () => {
  const file = '/data/molecule.xyz';
  assert.deepEqual(buildLaunchCommand('/Applications/Avogadro2.app', file, [], 'darwin'), {
    command: '/usr/bin/open', args: ['-a', '/Applications/Avogadro2.app', file],
  });
  assert.deepEqual(buildLaunchCommand('/Applications/Avogadro2.app', file, ['--extra={file}'], 'darwin').args, [
    '-a', '/Applications/Avogadro2.app', file, '--args', `--extra=${file}`,
  ]);
  assert.deepEqual(buildLaunchCommand('/Applications/Avogadro2.app', file, ['--verbose'], 'darwin').args, [
    '-a', '/Applications/Avogadro2.app', file, '--args', '--verbose',
  ]);
});

test('Windows command scripts are rejected without a shell fallback', () => {
  for (const application of ['C:\\tools\\viewer.cmd', 'C:\\tools\\viewer.BAT']) {
    assert.throws(() => buildLaunchCommand(application, 'C:\\data\\molecule.log', [], 'win32'), /\.bat\/\.cmd/);
  }
});

test('real process receives spaces, Chinese, quotes, and shell characters literally', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gaussian-launch-test-'));
  try {
    const result = path.join(directory, 'argv.json');
    const marker = path.join(directory, 'injected');
    const file = path.join(directory, '中文 molecule & quoted.xyz');
    const literal = `; touch "${marker}"; $(touch "${marker}") \`touch "${marker}"\` ' " & |`;
    const script = "require('node:fs').writeFileSync(process.argv[1], JSON.stringify(process.argv.slice(2)))";
    await launchApplication(process.execPath, file, ['-e', script, result, literal, '--file={file}', '{file}']);
    assert.deepEqual(JSON.parse(await fs.readFile(result, 'utf8')), [literal, `--file=${file}`, file]);
    await assert.rejects(fs.access(marker), { code: 'ENOENT' });
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('missing or non-executable application and immediate nonzero exit fail', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gaussian-launch-test-'));
  try {
    const missing = path.join(directory, 'missing-viewer');
    await assert.rejects(launchApplication(missing, path.join(directory, 'input.log')), { code: 'ENOENT' });
    await assert.rejects(validateApplication('relative-viewer'), /绝对路径/);
    if (process.platform !== 'win32') {
      const blocked = path.join(directory, 'not-executable');
      await fs.writeFile(blocked, '#!/bin/sh\nexit 0\n', { mode: 0o600 });
      await assert.rejects(launchApplication(blocked, path.join(directory, 'input.log')), { code: 'EACCES' });
    }
    await assert.rejects(launchApplication(process.execPath, path.join(directory, 'input.log'), [
      '-e', 'process.exit(23)', '{file}',
    ]), /退出码 23/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

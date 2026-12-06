import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import test from 'node:test';
import { parseGaussianLog } from '../parser/gaussianLogParser';

test('Overview distinguishes TS searches from minimum optimizations using OPT options', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gaussian-calculation-type-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cases = [
    ['#p b3lyp/6-31g(d) opt=(ts,calcfc) freq', 'TS+FREQ'],
    ['#P Opt = ( CalcFC, TS, NoEigenTest ) Freq B3LYP/6-31G(d,p)', 'TS+FREQ'],
    ['#N b3lyp/6-31g(d,p) Opt (TS,CalcFC, MaxStep = 8) Freq', 'TS+FREQ'],
    ['# opt=ts freq external=gauma', 'TS+FREQ'],
    ['#p b3lyp/6-31g(d) opt=ts', 'TS'],
    ['#p b3lyp/6-31g(d) opt=(qst2,calcfc) freq', 'TS+FREQ'],
    ['#p b3lyp/6-31g(d) opt=(calcfc,qst3) freq', 'TS+FREQ'],
    ['#p b3lyp/6-31g(d) opt freq', 'OPT+FREQ'],
    ['#p b3lyp/6-31g(d) opt', 'OPT'],
    ['#p b3lyp/6-31g(d) freq', 'FREQ'],
    ['#p b3lyp/6-31g(d) sp', 'SP'],
    ['#p b3lyp/6-31g(d) opt=(noeigentest,nomicro) freq', 'OPT+FREQ'],
    ['#p b3lyp/6-31g(d) opt freq external="/tools/ts"', 'OPT+FREQ'],
    ['#p b3lyp/6-31g(d) freq external="/tools/opt ts"', 'FREQ'],
    ['#p b3lyp/6-31g(d) sp external="/tools/freq opt"', 'SP'],
    ['#p b3lyp/6-31g(d) opt freq external="/tools/irc"', 'OPT+FREQ'],
  ];
  for (const [route, expected] of cases) {
    const file = path.join(dir, 'calculation.log');
    await writeFile(file, route + '\n');
    const summary = await parseGaussianLog(file, 10);
    assert.equal(summary.overview.calculationType, expected, route);
  }
});

test('Overview reads TS and frequency keywords across Gaussian route print wrapping', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gaussian-calculation-type-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const route = '#p b3lyp/6-31g(d) opt=(calcfc,ts,noeigentest,maxcycle=30) freq';
  const width = route.indexOf('ts') + 1;
  const border = ' ' + '-'.repeat(width);
  const file = path.join(dir, 'wrapped.log');
  await writeFile(file, [
    border, ...route.match(new RegExp(`.{1,${width}}`, 'g'))!.map((line) => ' ' + line), border,
  ].join('\n'));
  const summary = await parseGaussianLog(file, 10);
  assert.equal(summary.inputRoute, route);
  assert.equal(summary.overview.calculationType, 'TS+FREQ');
});

test('Overview retains the optimization type when a Link1 frequency step follows', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gaussian-calculation-type-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'link1.log');
  for (const [optimization, expected] of [['opt=(calcfc,ts)', 'TS+FREQ'], ['opt', 'OPT+FREQ']]) {
    await writeFile(file, [
      ` #p b3lyp/6-31g(d) ${optimization}`,
      ' Normal termination of Gaussian 16.',
      ' Link1: Proceeding to internal job step number 2.',
      ' #p freq geom=allcheck guess=read',
    ].join('\n'));
    const summary = await parseGaussianLog(file, 10);
    assert.equal(summary.overview.calculationType, expected, optimization);
    assert.equal(summary.inputRoute, `#p b3lyp/6-31g(d) ${optimization}`);
  }
  await writeFile(file, [
    ' #p b3lyp/6-31g(d) sp',
    ' Link1: Proceeding to internal job step number 2.',
    ' #p b3lyp/6-31g(d) opt=(ts,calcfc) freq',
  ].join('\n'));
  assert.equal((await parseGaussianLog(file, 10)).overview.calculationType, 'SP');
});

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import test from 'node:test';
import { parseGaussianLog } from '../parser/gaussianLogParser';
import { buildTransitionStateRoute } from '../templates/transitionStateRoute';

test('both TS workflows retain external optimizer controls and choose their own Hessian and geometry', () => {
  const base = '#p nosymm 5d external=gauma';
  const route = '#p opt=(modredundant,nomicro,maxcycle=5) nosymm 5d external=gauma';
  assert.equal(buildTransitionStateRoute(route, 'calcfc'), base + ' opt=(calcfc,ts,nofreeze,noeigentest,nomicro,maxcycle=5)');
  assert.equal(buildTransitionStateRoute(route, 'readfc'), base + ' opt=(readfc,ts,nofreeze,noeigentest,nomicro,maxcycle=5) guess=read geom=check');
});

test('OPT options are independent of unrelated keywords, quoted commands and basis parentheses', () => {
  const method = '#N b3lyp/6-31G(d,p) scf=(maxcycle=42,xqc) external="/a b/opt guess=old"';
  const route = method + ' Opt (TS,ReadFC,Freeze,EigenTest,NoMicro, MaxStep = 8) Geom=AllCheck Guess=Read';
  assert.equal(buildTransitionStateRoute(route, 'calcfc'), method + ' opt=(calcfc,ts,nofreeze,noeigentest,NoMicro,MaxStep = 8)');
  assert.equal(buildTransitionStateRoute('# opt=NoMicro', 'calcfc'), '# opt=(calcfc,ts,nofreeze,noeigentest,NoMicro)');
  assert.equal(buildTransitionStateRoute('#p hf/sto-3g opt', 'readfc'), '#p hf/sto-3g opt=(readfc,ts,nofreeze,noeigentest) guess=read geom=check');
});

test('a Gaussian log retains the wrapped optimization route between other Link1 steps', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gaussian-ts-route-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'opt.log');
  const source = '#p opt=(modredundant,nomicro,maxcycle=5) nosymm 5d external=gauma';
  const width = source.indexOf('cycle=5');
  const border = ' ' + '-'.repeat(width);
  await writeFile(file, [
    ' #p hf/sto-3g sp', ' Link1: Proceeding to internal job step number 2.',
    border, ...source.match(new RegExp(`.{1,${width}}`, 'g'))!.map((line) => ' ' + line), border,
    ' Link1: Proceeding to internal job step number 3.', ' #p freq geom=allcheck guess=read',
  ].join('\n'));
  const summary = await parseGaussianLog(file, 10);
  assert.equal(summary.inputRoute, source);
});

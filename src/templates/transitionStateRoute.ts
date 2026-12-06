import { splitRouteFields } from '../parser/route';

// The TS buttons select the Hessian, release constraints, and generate one geometry.
const replacedOptOptions = new Set([
  'ts', 'saddle', 'qst2', 'qst3', 'path', 'optreactant', 'optproduct', 'bimolecular', 'conical', 'restart',
  'calcfc', 'readfc', 'rcfc', 'readcartesianfc', 'calchffc', 'calcall', 'recalcfc',
  'estmfc', 'newestmfc', 'fccards', 'staronly', 'vcd',
  'eigentest', 'noeigentest', 'freeze', 'nofreeze', 'modred', 'modredund', 'modredundant', 'addred', 'addredundant',
  'readoptimize', 'rdoptimize', 'readopt', 'rdopt', 'readfreeze', 'rdfreeze', 'addgic', 'readallgic',
  'initialharmonic', 'iharmonic', 'chkharmonic', 'charmonic', 'readharmonic', 'rharmonic',
]);

export function buildTransitionStateRoute(route: string, hessian: 'calcfc' | 'readfc'): string {
  const source = route.trim();
  const prefix = source.match(/^#(?:[pnt](?=\s|$))?/i)?.[0] ?? '';
  const keywords = [prefix || '#p'];
  const options = [hessian, 'ts', 'nofreeze', 'noeigentest'];
  for (const field of splitRouteFields(source.slice(prefix.length).trim())) {
    const key = field.split(/[\s=(]/, 1)[0].toLowerCase();
    if (key === 'guess' || key === 'geom' || key === '#') continue;
    if (key !== 'opt') {
      keywords.push(field);
      continue;
    }
    const value = field.slice(key.length).trim().replace(/^=\s*/, '');
    const list = value.startsWith('(') && value.endsWith(')') ? value.slice(1, -1) : value;
    for (const option of splitRouteFields(list.trim())) {
      const name = option.split(/[\s=(]/, 1)[0].toLowerCase();
      if (!replacedOptOptions.has(name)) options.push(option);
    }
  }
  keywords.push(`opt=(${options.join(',')})`);
  if (hessian === 'readfc') keywords.push('guess=read', 'geom=check');
  return keywords.join(' ');
}

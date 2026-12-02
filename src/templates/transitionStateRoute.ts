// The TS buttons select the Hessian, release constraints, and generate one geometry.
const replacedOptOptions = new Set([
  'ts', 'saddle', 'qst2', 'qst3', 'path', 'optreactant', 'optproduct', 'bimolecular', 'conical', 'restart',
  'calcfc', 'readfc', 'rcfc', 'readcartesianfc', 'calchffc', 'calcall', 'recalcfc',
  'estmfc', 'newestmfc', 'fccards', 'staronly', 'vcd',
  'eigentest', 'noeigentest', 'freeze', 'nofreeze', 'modred', 'modredund', 'modredundant', 'addred', 'addredundant',
  'readoptimize', 'rdoptimize', 'readopt', 'rdopt', 'readfreeze', 'rdfreeze', 'addgic', 'readallgic',
  'initialharmonic', 'iharmonic', 'chkharmonic', 'charmonic', 'readharmonic', 'rharmonic',
]);

// Gaussian accepts commas or whitespace between fields. Quoted commands and nested options are single fields.
function splitFields(text: string): string[] {
  const fields: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    } else if (depth === 0 && /[\s,]/.test(char)) {
      const end = i;
      while (i + 1 < text.length && /[\s,]/.test(text[i + 1])) i++;
      if (text[end - 1] === '=' || text[i + 1] === '=' || text[i + 1] === '(') continue;
      if (end > start) fields.push(text.slice(start, end));
      start = i + 1;
    }
  }
  if (start < text.length) fields.push(text.slice(start));
  return fields;
}

export function buildTransitionStateRoute(route: string, hessian: 'calcfc' | 'readfc'): string {
  const source = route.trim();
  const prefix = source.match(/^#(?:[pnt](?=\s|$))?/i)?.[0] ?? '';
  const keywords = [prefix || '#p'];
  const options = [hessian, 'ts', 'nofreeze', 'noeigentest'];
  for (const field of splitFields(source.slice(prefix.length).trim())) {
    const key = field.split(/[\s=(]/, 1)[0].toLowerCase();
    if (key === 'guess' || key === 'geom' || key === '#') continue;
    if (key !== 'opt') {
      keywords.push(field);
      continue;
    }
    const value = field.slice(key.length).trim().replace(/^=\s*/, '');
    const list = value.startsWith('(') && value.endsWith(')') ? value.slice(1, -1) : value;
    for (const option of splitFields(list.trim())) {
      const name = option.split(/[\s=(]/, 1)[0].toLowerCase();
      if (!replacedOptOptions.has(name)) options.push(option);
    }
  }
  keywords.push(`opt=(${options.join(',')})`);
  if (hessian === 'readfc') keywords.push('guess=read', 'geom=check');
  return keywords.join(' ');
}

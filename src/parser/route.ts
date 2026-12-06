// Gaussian accepts commas or whitespace between fields. Quoted commands and nested options are single fields.
export function splitRouteFields(text: string): string[] {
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

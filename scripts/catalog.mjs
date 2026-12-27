import { readFileSync } from 'node:fs';

import { isMap, packs, validate } from '../editor/rules.mjs';
export { validate };

export function parseTable(source, file) {
  const table = JSON.parse(source);
  if (!isMap(table)) throw new Error(file + ' 顶层应为对象');
  // Count keys before and after parsing, since JSON.parse keeps only the last duplicate.
  const keyCount = text => [...text.matchAll(/"(?:\\.|[^"\\])*"\s*:/gu)].length;
  if (keyCount(source) !== keyCount(JSON.stringify(table))) throw new Error(file + ' 存在重复字段');
  return table;
}

export function readCatalog() {
  const load = path => parseTable(readFileSync(new URL('../' + path, import.meta.url), 'utf8'), path);
  const families = load('data/families.json');
  const tables = Object.fromEntries(packs.map(key => [key, load('aliases/' + key + '.json')]));
  validate(families, tables);
  return tables;
}

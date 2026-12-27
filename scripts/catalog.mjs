import { readFileSync } from 'node:fs';

const packs = ['common', 'variants', 'pokemon', 'crossover', 'memes'];
const isMap = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
const isText = value => typeof value === 'string' && value.trim() === value && value.length > 0;
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s_·.\-]/gu, '');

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

export function validate(families, tables) {
  const ids = new Set();
  const names = new Set();
  for (const [root, members] of Object.entries(families)) {
    if (!isId(root) || !isMap(members) || !Object.hasOwn(members, root)) {
      throw new Error('家族缺少初始形态 ' + root);
    }
    for (const [id, label] of Object.entries(members)) {
      if (!isId(id) || !isText(label) || ids.has(id)) throw new Error('形态无效或重复 ' + id);
      ids.add(id);
      names.add(normalize(label.split('（')[0]));
    }
  }

  const seen = new Map();
  for (const pack of packs) {
    for (const [root, aliases] of Object.entries(tables[pack])) {
      const where = pack + '/' + root;
      if (!Object.hasOwn(families, root)) throw new Error('未知家族 ' + where);
      if (!Array.isArray(aliases) || !aliases.length) throw new Error('需要非空昵称数组 ' + where);
      for (const alias of aliases) {
        if (!isText(alias) || [...alias].length > 80 || !normalize(alias) ||
            /[\p{Cc}\p{Cf}]/u.test(alias)) throw new Error('昵称格式有误 ' + where);
        const key = normalize(alias);
        if (names.has(key)) throw new Error('与正式名称重复 ' + alias + ' ' + where);
        if (seen.has(key)) throw new Error('昵称重复 ' + alias + ' ' + seen.get(key) + ' / ' + where);
        seen.set(key, where);
      }
    }
  }
}

import { readFileSync } from 'node:fs';

const defaults = ['common', 'variants'];
const packs = [...defaults, 'pokemon', 'crossover', 'memes'];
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
  return compile(families, tables);
}

export function compile(families, tables) {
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
  const result = {};
  for (const pack of packs) {
    const entries = [];
    for (const [root, row] of Object.entries(tables[pack])) {
      const where = pack + '/' + root;
      if (!Object.hasOwn(families, root)) throw new Error('未知家族 ' + where);
      const members = families[root];
      if (!isMap(row) || Object.keys(row).length !== 2 || row.name !== members[root] ||
          !Array.isArray(row.aliases) || !row.aliases.length) throw new Error('请核对名称和字段 ' + where);
      const group = [Number(root), ...Object.keys(members).filter(id => id !== root).map(Number)];
      for (const alias of row.aliases) {
        if (!isText(alias) || [...alias].length > 80 || !normalize(alias) ||
            /[\p{Cc}\p{Cf}]/u.test(alias)) throw new Error('昵称格式有误 ' + where);
        const key = normalize(alias);
        if (names.has(key)) throw new Error('与正式名称重复 ' + alias + ' ' + where);
        if (seen.has(key)) throw new Error('昵称重复 ' + alias + ' ' + seen.get(key) + ' / ' + where);
        seen.set(key, where);
        entries.push([alias, group]);
      }
    }
    result[pack] = Object.fromEntries(entries);
  }
  const combine = keys => Object.assign(Object.create(null), ...keys.map(k => result[k]));
  return { ...result, default: combine(defaults), full: combine(packs) };
}

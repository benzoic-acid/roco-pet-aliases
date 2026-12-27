import { normalize, packs, validate } from './rules.mjs';

export const labels = {
  common: '常用昵称', variants: '谐音异写', pokemon: '宝可梦',
  arknights: '明日方舟', crossover: '其他作品', controversial: '争议性昵称',
};

// A shared boss belongs to one catalog entry but can appear on several rows.
export function displayRows(families, entries) {
  const byId = Object.assign({}, ...Object.values(families));
  const members = structuredClone(families);
  const routes = entries.map(({ ids, sharedBosses = [] }) => {
    for (const boss of sharedBosses) {
      if (boss < 5000 || !byId[boss] || ids.includes(boss)) throw new Error('首领编号有误 ' + boss);
      members[ids[0]][boss] = byId[boss];
    }
    return [...ids, ...sharedBosses].map(String);
  });
  return { members, routes };
}

export function formLabel(mid, name) {
  if (mid === '3743') return '单手';
  if (mid === '3660') return '双手';
  const label = name.match(/（(.+)）$/)?.[1] ?? '';
  return label.replace(/的样子$|形态$/, '').replace(/^本来$/, '');
}

// Prefer short numeric nicknames over partial IDs. #NN still selects a dex number.
function numericAliasRoots(tables, key) {
  if (!/^\d{1,2}$/.test(key)) return;
  const roots = new Set();
  for (const pack of packs) {
    for (const [id, names] of Object.entries(tables[pack])) {
      if (names.some(name => normalize(name) === key)) roots.add(id);
    }
  }
  return roots;
}

function matchesMember(mid, label, key) {
  const [name, form = ''] = normalize(label).split(/[()]/);
  if (mid.includes(key) || (name + form).includes(key) ||
      (name + normalize(formLabel(mid, label))).includes(key)) return true;
  if (!form) return false;
  for (let i = 1; i < key.length; i++) {
    const left = key.slice(0, i), right = key.slice(i);
    if (left.length >= 2 && name.includes(left) && form.includes(right)) return true;
    if (right.length >= 2 && name.includes(right) && form.includes(left)) return true;
  }
  return false;
}

export function findRoutes(routes, families, tables, query, numbers) {
  const key = normalize(query).replace(/[()]/g, '');
  if (!key) return routes;
  if (numbers && /^(?:#\d{1,3}|\d{3})$/.test(key)) {
    const no = key.replace('#', '').padStart(3, '0');
    return routes.filter(route => numbers.get(route[0]) === no);
  }
  const numericRoots = numericAliasRoots(tables, key);
  if (numericRoots?.size) return routes.filter(route => numericRoots.has(route[0]));
  const matches = routes.filter(route => route.some(mid => matchesMember(mid, families[route[0]][mid], key)));
  if (matches.length) return matches;
  const roots = new Set(findFamilies(families, tables, query));
  return routes.filter(route => roots.has(route[0]));
}

export function findFamilies(families, tables, query) {
  const key = normalize(query);
  const nameKey = key.replace(/[()]/g, '');
  const numericRoots = numericAliasRoots(tables, key);
  if (numericRoots?.size) return [...numericRoots];
  const names = [], aliases = [];
  for (const [id, members] of Object.entries(families)) {
    if (Object.entries(members).some(([mid, name]) => matchesMember(mid, name, nameKey))) {
      names.push(id);
    } else if (packs.some(pack => tables[pack][id]?.some(name => normalize(name).includes(key)))) {
      aliases.push(id);
    }
  }
  return names.length ? names : aliases;
}

export function changes(original, current) {
  const rows = [];
  for (const pack of packs) {
    const ids = new Set([...Object.keys(original[pack]), ...Object.keys(current[pack])]);
    for (const id of ids) {
      const before = original[pack][id] ?? [];
      const after = current[pack][id] ?? [];
      const add = after.filter(v => !before.includes(v));
      const remove = before.filter(v => !after.includes(v));
      if (add.length || remove.length) rows.push({ pack, id, add, remove });
    }
  }
  return rows;
}

// Persist edits instead of entire files so upstream additions survive a reload.
export function apply(families, base, edits) {
  const next = structuredClone(base);
  for (const { pack: source, id, add, remove } of edits) {
    // Restore browser drafts saved before the categories merged.
    const pack = source === 'memes' ? 'common' : source;
    if (!packs.includes(pack) || !Object.hasOwn(families, id) ||
        !Array.isArray(add) || !Array.isArray(remove)) throw new Error('草稿格式异常');
    const values = new Set(next[pack][id]);
    for (const name of remove) values.delete(name);
    for (const name of add) values.add(name);
    if (values.size) next[pack][id] = [...values];
    else delete next[pack][id];
  }
  validate(families, next);
  return next;
}

export function serialize(table) {
  const lines = Object.entries(table).map(([id, names]) =>
    '  "' + id + '": [' + names.map(n => JSON.stringify(n)).join(', ') + ']');
  return lines.length ? '{\n' + lines.join(',\n') + '\n}\n' : '{}\n';
}

export function report(families, edits) {
  const sections = edits.map(({id, pack, add, remove}) => {
    const lines = ['### ' + families[id][id] + ' · ' + id + ' · ' + labels[pack]];
    if (add.length) lines.push('新增 ' + JSON.stringify(add));
    if (remove.length) lines.push('移除 ' + JSON.stringify(remove));
    return lines.join('\n');
  });
  return sections.join('\n\n') + '\n\n### 使用场景或修改原因\n';
}

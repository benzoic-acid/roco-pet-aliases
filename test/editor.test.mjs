import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCatalog } from '../scripts/catalog.mjs';
import { displayRows, findRoutes, findFamilies, changes, apply, report, serialize } from '../editor/model.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const families = JSON.parse(read('data/families.json'));
const tables = readCatalog();

test('明日方舟昵称定位风铃鲨，争议性昵称可独立投稿', () => {
  assert.deepEqual(findFamilies(families, tables, '克莱门莎'), ['3115']);
  const delta = [{ pack: 'controversial', id: '3115', add: ['测试称呼'], remove: [] }];
  const next = apply(families, tables, delta);
  assert.deepEqual(changes(tables, next), delta);
  assert.match(report(families, delta), /争议性昵称/);
});

test('旧分类草稿中的增删合并到常用昵称', () => {
  const edit = { pack: 'memes', id: '3115', add: ['测试鱼'], remove: ['傻子鱼'] };
  const next = apply(families, tables, [edit]);
  assert.deepEqual(changes(tables, next), [{ ...edit, pack: 'common' }]);
});

test('每个形态在头像图集中都有唯一位置', () => {
  const ids = JSON.parse(read('editor/heads.json'));
  const members = Object.values(families).flatMap(group => Object.keys(group).map(Number));
  assert.deepEqual(ids.toSorted(), members.toSorted());
  assert.equal(new Set(ids).size, ids.length);
  for (let i = 0; i < Math.ceil(ids.length / 100); i++) {
    const image = readFileSync(new URL('../editor/heads-' + i + '.webp', import.meta.url));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
});

test('按图鉴顺序展示，覆盖所有家族和形态', () => {
  const entries = JSON.parse(read('editor/routes.json'));
  const routes = entries.map(row => row.ids);
  const numbers = new Map(entries.map(({ no, ids }) => [String(ids[0]), no]));
  const order = entries.map(row => Number(row.no));
  assert.deepEqual(order, order.toSorted((a, b) => a - b));
  assert.deepEqual(entries[0], { no: '001', ids: [3004, 5025, 5026, 5027, 5028] });
  assert.deepEqual(routes.filter(r => r[0] === 3001), [[3001, 3025, 3007, 5003, 5061]]);
  assert.equal(routes.filter(r => r[0] === 3550).length, 4);
  assert.equal(new Set(routes.map(route => route.filter(id => id < 5000).join())).size, routes.length);
  assert.deepEqual(routes.filter(r => r[0] === 3659), [[3659, 3743], [3659, 3660]]);
  const search = term => findRoutes(routes.map(r => r.map(String)), families, tables, term, numbers);
  for (const [term, id] of [['14', '3103'], ['３３', '3373']]) {
    assert.deepEqual(findFamilies(families, tables, term), [id]);
    assert.deepEqual(search(term).map(row => row[0]), [id]);
  }
  assert.deepEqual(search('#14'), search('014'));
  assert.equal(search('#001')[0][0], '3004');
  assert.deepEqual(search('002').map(row => row[0]), ['3001', '3891']);
  assert.deepEqual(search('圣火迪莫'), search('001'));
  assert.deepEqual(search('加油海葵'), [['3659','3743'],['3659','3660']]);
  assert.deepEqual(search('加油蟹单手'), [['3659','3743']]);
  assert.deepEqual(search('加油蟹（双手）'), [['3659','3660']]);
  for (const [id, size] of [[3136, 6], [3307, 8], [3124, 13]]) {
    const grouped = routes.filter(r => r[0] === id);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].length, size);
  }
  assert.equal(new Set(routes.map(r => r.join())).size, routes.length);
  for (const route of routes) {
    assert.equal(new Set(route).size, route.length);
    for (const id of route) assert.ok(Object.hasOwn(families[route[0]], id));
  }
  for (const [root, members] of Object.entries(families)) {
    const ids = routes.filter(route => String(route[0]) === root).flat().map(String);
    assert.deepEqual(new Set(ids), new Set(Object.keys(members)));
  }
});

test('同一首领可在不同家族显示，昵称归属保持独立', () => {
  const { members, routes } = displayRows(families, JSON.parse(read('editor/routes.json')));
  const search = q => findRoutes(routes, members, tables, q);
  const ducks = search('鸭吉吉国王');
  assert.deepEqual(ducks.map(row => row[0]), ['3012','3036','3452','3453','3495','3742']);
  assert.ok(ducks.every(row => row.at(-1) === '5006'));
  assert.deepEqual(search('烈火战神').map(row => row[0]), ['3003','3897']);
  assert.deepEqual(search('武斗酷猫').map(row => row[0]), ['3001','3891']);
  assert.deepEqual(search('钻石蜗').map(row => row[0]), ['3307']);
  assert.equal(search('杨桃抹茶')[0][0], '3124');
  assert.equal(families[3036][5006], undefined);
  assert.equal(members[3036][5006], '鸭吉吉国王');
  const draft = apply(families, tables, [{pack:'common', id:'3036', add:['紧实鸭测试'], remove:[]}]);
  assert.deepEqual(draft.common[3012], tables.common[3012]);
  for (const route of routes) {
    assert.equal(new Set(route).size, route.length);
    assert.ok(route.every(id => members[route[0]][id]));
  }
});

test('搜索形态、昵称和编号，正式名称优先', () => {
  const search = text => findFamilies(families, tables, text);
  assert.deepEqual(search('杰尼龟'), ['3055']);
  assert.deepEqual(search('粉蹦'), ['3298']);
  assert.deepEqual(search('３３０３'), ['3297']);
  assert.deepEqual(search('黑猫密探'), ['3568']);
  assert.deepEqual(search('岚鸟').sort(), ['3279', '3280', '3281', '3533']);
  assert.deepEqual(findFamilies(families, { ...tables, variants: {3001:['白发懒人甲']} }, '白发懒人'), ['3049']);
});

test('名称和形态片段可直接检索对应路线', () => {
  const { members, routes } = displayRows(families, JSON.parse(read('editor/routes.json')));
  const empty = Object.fromEntries(Object.keys(tables).map(pack => [pack, {}]));
  for (const [query, root] of [
    ['鸭吉吉等一等', '3453'], ['污染波波螺', '3511'], ['海枝枝黄', '3431'],
    ['丢丢(火山)', '3288'], ['岚鸟春', '3279'], ['岚鸟夏', '3280'], ['岚鸟秋', '3281'],
  ]) {
    assert.deepEqual(findRoutes(routes, members, empty, query).map(row => row[0]), [root], query);
    assert.deepEqual(findFamilies(families, empty, query), [root], query);
  }
});

test('共享昵称返回所有家族及其各条进化路线', () => {
  const { members, routes } = displayRows(families, JSON.parse(read('editor/routes.json')));
  const search = query => findRoutes(routes, members, tables, query).map(row => row[0]).sort();
  assert.deepEqual(search('老头虫'), ['3376', '3496']);
  assert.deepEqual(search('螃蟹'), ['3618', '3659', '3659', '3810']);
  assert.deepEqual(search('汤圆'), ['3010', '3228']);
  assert.deepEqual(search('石头人'), ['3014', '3103', '3109']);
  assert.deepEqual(search('蘑菇'), ['3145', '3239', '3378']);
  assert.deepEqual(search('乌龟'), ['3055', '3589']);
  assert.deepEqual(search('蝙蝠'), ['3010', '3321']);
  const next = apply(families, tables, [{pack:'common', id:'3001', add:['１４'], remove:[]}]);
  assert.deepEqual(findFamilies(families, next, '14').sort(), ['3001', '3103']);
  assert.deepEqual(findRoutes(routes, members, next, '14').map(row => row[0]).sort(), ['3001', '3103']);
});

test('草稿只更新改动的昵称，保留上游贡献，识别冲突', () => {
  const delta = [{ pack:'common', id:'3001', add:['甲乙测试'], remove:['胖猫'] }];
  const edited = apply(families, tables, delta);
  assert.deepEqual(changes(tables, edited), delta);
  const upstream = apply(families, tables, [{...delta[0], add:['丙丁测试'], remove:[]}]);
  assert.deepEqual(apply(families, upstream, delta).common[3001], ['丙丁测试','甲乙测试']);
  assert.deepEqual(apply(families, edited, delta), edited);
  assert.throws(() => apply(families, tables, [{...delta[0], pack:'variants', add:['胖猫'], remove:[]}]), /重复/);
  assert.match(report(families, delta), /喵喵.*3001.*常用昵称\n新增.*甲乙测试.*\n移除.*胖猫/);
});

test('下载格式与仓库逐字一致，移除最后一项时省略整个键', () => {
  for (const [pack, table] of Object.entries(tables)) {
    assert.equal(serialize(table), read('aliases/' + pack + '.json').replaceAll('\r\n', '\n'));
  }
  const next = apply(families, tables, [{pack:'common', id:'3001', add:[], remove:tables.common[3001]}]);
  assert.ok(!Object.hasOwn(next.common, '3001'));
});

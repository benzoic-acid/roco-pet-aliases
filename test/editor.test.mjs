import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCatalog } from '../scripts/catalog.mjs';
import { findFamilies, changes, apply, report, serialize } from '../editor/model.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const families = JSON.parse(read('data/families.json'));
const tables = readCatalog();

test('每个形态在头像图集中都有唯一位置', () => {
  const ids = JSON.parse(read('editor/heads.json'));
  const members = Object.values(families).flatMap(group => Object.keys(group).map(Number));
  assert.deepEqual(ids.toSorted(), members.toSorted());
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length <= 26 * 26);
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

test('草稿只更新改动的昵称，保留上游贡献，识别冲突', () => {
  const delta = [{ pack:'common', id:'3001', add:['甲乙测试'], remove:['胖猫'] }];
  const edited = apply(families, tables, delta);
  assert.deepEqual(changes(tables, edited), delta);
  const upstream = apply(families, tables, [{...delta[0], add:['丙丁测试'], remove:[]}]);
  assert.deepEqual(apply(families, upstream, delta).common[3001], ['丙丁测试','甲乙测试']);
  assert.deepEqual(apply(families, edited, delta), edited);
  assert.throws(() => apply(families, tables, [{...delta[0], add:['杰尼龟']}]), /重复/);
  assert.match(report(families, delta), /喵喵.*3001.*常用昵称\n新增.*甲乙测试.*\n移除.*胖猫/);
});

test('下载格式与仓库逐字一致，移除最后一项时省略整个键', () => {
  for (const [pack, table] of Object.entries(tables)) {
    assert.equal(serialize(table), read('aliases/' + pack + '.json').replaceAll('\r\n', '\n'));
  }
  const next = apply(families, tables, [{pack:'common', id:'3001', add:[], remove:tables.common[3001]}]);
  assert.ok(!Object.hasOwn(next.common, '3001'));
});

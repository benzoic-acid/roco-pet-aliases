import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTable, readCatalog, validate } from '../scripts/catalog.mjs';

const { common, variants, pokemon, arknights } = readCatalog();

test('常用昵称按初始形态 ID 聚合', () => {
  for (const [id, name] of [[3049, '懒人'], [3237, '怂猫'], [3577, '鱿鱼'], [3577, '鱿墨'],
    [3568, '黑猫'], [3436, '烟头'], [3442, '月光狮']]) {
    assert.ok(common[id].includes(name), name);
  }
});

test('颜色、季节和棋子阵营分别匹配', () => {
  for (const [id, names] of [
    [3297, ['紫蹦', '紫蹦蹦']], [3298, ['粉蹦', '粉蹦蹦']],
    [3279, ['岚鸟春', '春鸟']], [3280, ['岚鸟夏', '夏鸟']],
    [3281, ['岚鸟秋', '秋鸟']], [3533, ['岚鸟冬', '冬鸟']],
    [3550, ['白棋']], [3555, ['黑棋']],
  ]) {
    for (const name of names) assert.ok(common[id].includes(name), name);
  }
});

test('同一 ID 可以在各分类下独立提供昵称', () => {
  for (const id of [3508, 3511]) assert.ok(common[id].includes('菠萝'));
  assert.ok(variants[3055].includes('板板龟'));
  assert.ok(pokemon[3055].includes('杰尼龟'));
  assert.ok(pokemon[3799].includes('君主蛇'));
  assert.ok(common[3115].includes('傻子鱼'));
  assert.ok(arknights[3115].includes('克莱门莎'));
});

const families = { 1: { 1: '甲', 2: '乙' } };
const tables = { common: { 1: ['小Ａ'] }, variants: {}, pokemon: {}, arknights: {}, crossover: {}, controversial: {} };

test('校验家族 ID、昵称数组和文本格式', () => {
  assert.throws(() => parseTable('{"1":[],"1":[]}', 'test'), /重复字段/);
  assert.throws(() => validate(families, { ...tables, controversial: { 2: ['小乙'] } }), /未知家族/);
  assert.throws(() => validate({ ...families, 2: { 2: '乙' } }, tables), /形态无效或重复/);
  const check = value => validate(families, { ...tables, common: { 1: value } });
  for (const value of [[], '小甲', { name: '甲', aliases: ['小甲'] }]) {
    assert.throws(() => check(value), /非空昵称数组/);
  }
  for (const value of [' ', ' 小甲', '甲'.repeat(81), null, 123]) {
    assert.throws(() => check([value]), /格式/);
  }
});

test('拦截正式名称、同组及跨分类重复昵称', () => {
  const extra = aliases => ({ ...tables, variants: { 1: aliases } });
  assert.throws(() => validate(families, extra(['小 a'])), /昵称重复/);
  assert.throws(() => validate(families, extra(['小乙', '小乙'])), /昵称重复/);
  assert.throws(() => validate(families, extra(['乙'])), /正式名称/);
});

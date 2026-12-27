import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, parseTable, readCatalog } from '../scripts/catalog.mjs';

const catalog = readCatalog();
const all = catalog.full;

test('家族共享普通进化、分支和首领形态', () => {
  assert.deepEqual(all.懒人, [3049, 3101, 3102]);
  assert.deepEqual(all.怂猫, [3237, 3238]);
  assert.deepEqual(all.鱿鱼, [3577, 3578, 3579]);
  assert.deepEqual(all.鱿墨, all.鱿鱼);
  assert.deepEqual(all.黑猫, [3568, 3569, 5007]);
  assert.deepEqual(all.烟头, [3436, 3437]);
  assert.deepEqual(all.月光狮, [3442, 3443]);
});

test('同名的不同家族分别匹配', () => {
  assert.deepEqual(all.紫蹦, [3297, 3300, 3303]);
  assert.deepEqual(all.紫蹦蹦, all.紫蹦);
  assert.deepEqual(all.粉蹦, all.粉蹦蹦);
  assert.deepEqual(all.岚鸟春, [3279, 3282, 3285]);
  assert.deepEqual(all.岚鸟夏, [3280, 3283, 3286]);
  assert.deepEqual(all.岚鸟秋, [3281, 3284, 3287]);
  assert.deepEqual(all.岚鸟冬, [3533, 3028, 3037, 5014]);
  assert.deepEqual(all.粉蹦, [3298, 3301, 3304]);
  assert.deepEqual(all['雪绒鸟(秋)'], all.秋鸟);
  assert.deepEqual(all.秋鸟, [3281, 3284, 3287]);
  assert.ok(all.白棋.every(id => !all.黑棋.includes(id)));
});

test('默认包和可选包独立', () => {
  assert.deepEqual({ ...catalog.default }, { ...catalog.common, ...catalog.variants });
  assert.deepEqual({ ...all }, { ...catalog.default, ...catalog.pokemon, ...catalog.crossover, ...catalog.memes });
  assert.deepEqual(catalog.pokemon.杰尼龟, [3055, 3056, 3057]);
  assert.deepEqual(catalog.pokemon.君主蛇, [3799, 3800, 3801]);
  for (const pack of [catalog.pokemon, catalog.crossover, catalog.memes]) {
    for (const name of Object.keys(pack)) assert.ok(!Object.hasOwn(catalog.default, name));
  }
});

test('提示贡献者修正重复、无效 ID 和名称冲突', () => {
  const families = { 1: { 1: '甲', 2: '乙' } };
  const entry = { name: '甲', aliases: ['小Ａ'] };
  const packs = { common: { 1: entry }, variants: {}, pokemon: {}, crossover: {}, memes: {} };
  assert.throws(() => parseTable('{"1":{},"1":{}}', 'test'), /重复字段/);
  assert.throws(() => compile(families, { ...packs, memes: { 2: entry } }), /未知家族/);
  const extra = alias => ({ ...packs, variants: { 1: { ...entry, aliases: [alias] } } });
  assert.throws(() => compile(families, extra('小 a')), /昵称重复/);
  assert.throws(() => compile(families, extra('乙')), /正式名称/);
  assert.throws(() => compile(families, extra(' ')), /格式/);
  assert.throws(() => compile({ ...families, 2: { 2: '乙' } }, packs), /形态无效或重复/);
});

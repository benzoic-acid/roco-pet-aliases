# 洛克王国：世界 · 精灵昵称库

用昵称查找所有匹配的进化链。

**[在线编辑](https://benzoic-acid.github.io/roco-pet-aliases/)** · [下载词库](aliases) · [贡献指南](CONTRIBUTING.md)

## 接入

按需加载[常用昵称](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/common.json)、[谐音异写](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/variants.json) 或[其他分类](CONTRIBUTING.md#词库分类)。每个键是初始形态的 `petBaseId`，同一家族共享昵称。

```json
{
  "3001": ["胖猫"],
  "3002": ["蓝蓝", "大牌姐"]
}
```

<details>
<summary>合并多个词库 · Node.js 示例</summary>

同一 ID 的昵称需要合并。以下示例在仓库根目录运行。

```js
const packs = [
  require('./aliases/common.json'),
  require('./aliases/variants.json'),
  require('./aliases/pokemon.json')
]

const byFamily = new Map()
for (const pack of packs) {
  for (const [id, aliases] of Object.entries(pack)) {
    const root = Number(id)
    byFamily.set(root, [...(byFamily.get(root) ?? []), ...aliases])
  }
}

console.log(byFamily.get(3055)) // ['板板龟', '水泡龟', '杰尼龟']
```

搜索时先匹配正式名称，再查询昵称。一个昵称可能对应多个家族，例如「老头虫」同时对应金黄和枯叶两种旋叶虫。请保留所有匹配的初始形态 ID，分别从图鉴中查找家族成员。

</details>

<details>
<summary>旧版迁移</summary>

原 `dist/default.json` 对应 `common.json` 和 `variants.json`，原 `dist/full.json` 对应全部分类。仍需按昵称查询成员 ID 的项目可使用[旧版快照](https://github.com/benzoic-acid/roco-pet-aliases/tree/092a2b3cdc89905421cf5f0aaae37d4c6c90b04b/dist)。

</details>

项目代码和原创词库编排采用 [MIT 许可证](LICENSE)。游戏图像、名称及商标归各自权利人所有。

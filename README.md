# 洛克王国：世界 · 精灵昵称库

用玩家熟悉的叫法查找整条进化链。比如搜「烟头」能找到柴渣虫和燃薪虫，搜「鱿鱼」能找到墨鱿士及其两个进化分支。

[默认词库](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/dist/default.json) · [完整词库](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/dist/full.json) · [家族对照表](data/families.json) · [贡献指南](CONTRIBUTING.md)

## 接入

下载 [dist](dist) 中的 UTF-8 JSON。键是昵称，值是该家族的 `petBaseId` 数组。首项为初始形态，其余成员按 ID 排列，包含同一家族的分支和首领形态。数组顺序不表示进化路径。

```json
{
  "懒人": [3049, 3101, 3102],
  "怂猫": [3237, 3238],
  "鱿鱼": [3577, 3578, 3579]
}
```

建议先模糊匹配正式名称，未命中时再查询昵称。需要整链展示时，可用 [家族对照表](data/families.json) 将名称命中的形态扩展到所属家族。同名精灵可能有不同的家族，例如「春鸟」和「秋鸟」分别指向春天和秋天的岚鸟进化链。

| 词库 | 收录范围 | 默认包 |
| --- | --- | --- |
| [common](dist/common.json) | 常用简称、形态称呼，如「雪影」「紫蹦」 | 包含 |
| [variants](dist/variants.json) | 谐音、常见异写，如「樟脑丸」 | 包含 |
| [pokemon](dist/pokemon.json) | 宝可梦相关称呼，如「杰尼龟」「君主蛇」 | 可选 |
| [crossover](dist/crossover.json) | 其他作品相关称呼，欢迎补充 | 可选 |
| [memes](dist/memes.json) | 玩梗和戏称 | 可选 |

`default.json` 合并前两项，`full.json` 合并全部词库。需要自选时，可以在默认包上叠加独立词库。以下示例在仓库根目录用 Node.js 运行。

```js
const aliases = new Map(Object.entries({
  ...require('./dist/default.json'),
  ...require('./dist/pokemon.json')
}))
console.log(aliases.get('君主蛇')) // [3799, 3800, 3801]
```

应用可以随版本打包 JSON，或将下载地址中的 `main` 替换为提交号以固定数据版本。个人备注适合留在各应用本地。

## 共同维护

欢迎通过 [Issue](https://github.com/benzoic-acid/roco-pet-aliases/issues) 提供昵称、对应精灵和使用场景，或按[贡献指南](CONTRIBUTING.md)提交修改。

本项目由玩家维护。项目代码与原创词库编排采用 [MIT 许可证](LICENSE)。游戏及其他作品的名称和商标归各自权利人所有。

# 洛克王国：世界 · 精灵昵称库

**[打开精灵昵称簿](https://benzoic-acid.github.io/roco-pet-aliases/)** · [贡献指南](CONTRIBUTING.md)

按名称、昵称或 ID 搜索精灵。列表按初始精灵的图鉴编号排序，普通分支各占一行，毛毛、矿晶虫和脆筒甜甜按家族合并显示。共享的首领形态会在对应的各行显示，编辑昵称时以选中的初始形态 ID 为准。可以输入 `#001` 查找迪莫，或输入 `3004` 按形态 ID 搜索。点「查看改动」可以下载修改过的分类文件，或前往 GitHub 确认提交。草稿保存在当前浏览器。

## 开发者接入

按需下载 [aliases](aliases) 里的 JSON 文件，即可用玩家熟悉的叫法搜索精灵。每个键是初始形态的 `petBaseId`，值是整个进化家族共享的昵称数组。

```json
{
  "3001": ["胖猫"],
  "3002": ["蓝蓝", "大牌姐"],
  "3297": ["紫蹦蹦", "蹦蹦种子彩玉球", "紫蹦"],
  "3298": ["粉蹦", "粉蹦蹦", "蹦蹦种子短毛球"]
}
```

## 下载词库

建议从常用昵称和异写开始，其余分类按需加载。每个文件都可独立使用。

| JSON 下载 | 收录范围 | 示例 |
| --- | --- | --- |
| [common.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/common.json) | 常用简称、形态称呼 | 雪影、紫蹦 |
| [variants.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/variants.json) | 谐音、常见异写 | 樟脑丸、板板龟 |
| [pokemon.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/pokemon.json) | 宝可梦相关称呼 | 杰尼龟、君主蛇 |
| [crossover.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/crossover.json) | 其他作品相关称呼 | 欢迎补充 |
| [memes.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/memes.json) | 玩梗、戏称 | 洗脚鸟 |

## 接入示例

同一个 ID 可以出现在多个文件中。合并时请拼接数组，直接覆盖键会丢掉其他分类的昵称。下面的 Node.js 示例在仓库根目录运行。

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

搜索时先模糊匹配正式名称，再查昵称。应用根据自己的图鉴数据把命中的初始形态 ID 展开为家族成员，包括分支和首领形态。同名的独立家族按 ID 区分，例如彩玉球和短毛球的初始形态分别是 3297 和 3298。

## 版本迁移

使用旧版 `dist/default.json` 的项目可加载 `common.json` 和 `variants.json`，使用 `dist/full.json` 的项目可加载全部五个文件。新格式按家族 ID 查询昵称。仍依赖“昵称 → 成员 ID 数组”的应用可以暂时使用[旧版固定快照](https://github.com/benzoic-acid/roco-pet-aliases/tree/092a2b3cdc89905421cf5f0aaae37d4c6c90b04b/dist)，把原下载地址中的 `main` 换为 `092a2b3cdc89905421cf5f0aaae37d4c6c90b04b` 即可。

## 共同维护

欢迎[提交昵称](https://github.com/benzoic-acid/roco-pet-aliases/issues/new)或按[贡献指南](CONTRIBUTING.md)修改词库。[家族对照表](data/families.json)供贡献者查找 ID 和自动校验使用。

本项目由玩家维护。项目代码与原创词库编排采用 [MIT 许可证](LICENSE)。头像图集仅供辨认精灵，图像、游戏名称及商标的权利归各自权利人所有。MIT 许可范围限于本项目的原创内容。

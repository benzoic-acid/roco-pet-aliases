# 维护精灵昵称

## 使用在线编辑器

1. 打开[精灵昵称簿](https://benzoic-acid.github.io/roco-pet-aliases/)，按正式名、昵称或 ID 搜索。选中家族后核对形态和头像。
2. 选择对应分类，输入昵称后按回车或点「添加」。点昵称旁的 × 可以移除。已确认的改动保存在当前浏览器。
3. 点「查看改动」核对增删内容，选择「提交 Issue」，登录后补充使用场景并确认发布公开 Issue。维护者审核后合并。改动较多时，请按页面提示复制到 Issue 正文。提交后可以清空本地草稿。
4. 如需提交 PR，请下载有变动的分类文件，核对后替换对应的 `aliases/*.json`，提交到自己的分支，再点「从分支发起 PR」。
5. 有写入权限的维护者可按[首次设置](GITHUB_LOGIN.md)启动本机维护服务，点「维护者保存」，核对账号和改动后选择「保存到 main」。

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1` 后可访问 [本地编辑器](http://127.0.0.1:8000/)。`editor/routes.json` 每行的 `no` 是初始精灵的三位图鉴编号，`ids` 按展示顺序列出家族成员。毛毛、矿晶虫和脆筒甜甜各占一行。`sharedBosses` 可引用其他家族中已登记的首领形态 ID，仅用于展示与搜索。按 `no` 升序排列，同号按图鉴形态顺序排列。头像按 `editor/heads.json` 中的形态 ID 顺序排列，每 100 个为一张图集，每行 10 格，每格 56 × 56 像素。添加新形态时请同步补充路线、图集和索引。

## 直接修改词库

可以直接[提交 Issue](https://github.com/benzoic-acid/roco-pet-aliases/issues/new)，说明昵称、精灵、形态和常见使用场景。若要提交 PR，请按以下步骤修改。

1. 在 [data/families.json](data/families.json) 搜索精灵名称。外层键是初始形态 ID，内层列出家族成员。请核对颜色、季节和地区。
2. 按[分类说明](#词库分类)选择 [aliases](aliases) 下的文件。找到初始形态 ID 后向数组追加昵称。首次出现的家族按数字升序插入一行。删除最后一个昵称时一并移除该行。
3. 在仓库根目录使用 Node.js 20 或更新版本执行 `npm test`，提交修改并在 PR 中说明叫法来源。GitHub 也会自动运行校验。

例如「烟头」适用于柴渣虫和燃薪虫，使用初始形态柴渣虫的 ID。

```json
{
  "3436": ["烟头"]
}
```

## 词库分类

| JSON 下载 | 收录范围 | 示例 |
| --- | --- | --- |
| [common.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/common.json) | 常用昵称、简称和形态称呼 | 雪影、紫蹦、洗脚鸟 |
| [variants.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/variants.json) | 谐音、常见异写 | 樟脑丸、板板龟 |
| [pokemon.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/pokemon.json) | 宝可梦相关称呼 | 杰尼龟、君主蛇 |
| [arknights.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/arknights.json) | 明日方舟相关称呼 | 克莱门莎 |
| [crossover.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/crossover.json) | 其他作品相关称呼 | 猿神、原神 |
| [controversial.json](https://raw.githubusercontent.com/benzoic-acid/roco-pet-aliases/main/aliases/controversial.json) | 争议性昵称，可能带有贬义或冒犯意味 | 科比、坤哥 |

## 收录规则

先按正式名和形态搜索。像「鸭吉吉等一等」这样的名称与形态组合可直接检索。词库收录「沙漏鸭」这类玩家称呼。

- 同一昵称可以指向多个家族，请在每个适用的家族下分别添加。同一家族内每个昵称只收录一次，跨分类也要去重。
- 昵称长度为 1 至 80 个字符。校验会统一全半角和大小写，忽略空白、下划线、连字符、中点和英文句点。正式名称由应用自身检索。
- 个人备注、账号信息和交易记录请留在本地。
- 新增家族或成员时，请同步补充家族对照表并在 PR 中说明核对依据。分支共享初始形态，同名的独立家族分别建组。每个成员 ID 只属于一组。

编辑器可使用 [JSON Schema](schema/aliases.schema.json) 校验文件结构。自动测试还会核对家族 ID、正式名称和跨分类冲突。

提交贡献即表示同意将所提交的原创内容按本仓库的 [MIT 许可证](LICENSE) 发布。

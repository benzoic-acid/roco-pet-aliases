# 维护者直接保存

## 使用本机 GitHub 账号

1. 先接受[仓库协作邀请](https://github.com/benzoic-acid/roco-pet-aliases/invitations)。仓库所有者可直接进行下一步。
2. 安装 [Node.js 20 或更新版本](https://nodejs.org/) 和 [GitHub CLI](https://cli.github.com/)，[下载项目 ZIP](https://github.com/benzoic-acid/roco-pet-aliases/archive/refs/heads/main.zip) 并解压。
3. Windows 上双击「维护昵称.cmd」，首次使用按提示在 GitHub 登录自己的账号。其他系统在项目目录运行 `gh auth login`，然后执行 `node scripts/maintain.mjs`。编辑期间保持窗口开启。
4. 在[在线昵称库](https://benzoic-acid.github.io/roco-pet-aliases/)点「查看改动 → 维护者保存」。新标签页的地址应以 `http://127.0.0.1:18761/` 开头。核对账号、目标仓库及全部增删内容，点「保存到 main」后查看提交记录。
5. 确认成功后，返回原标签页清空已提交的草稿。等 GitHub Pages 更新后刷新页面。完成维护后按 Ctrl+C 关闭本机服务。

本机服务只监听回环地址，使用 GitHub CLI 的当前账号。每次保存都会核对最新词库和写入权限。遇到冲突时请保留草稿，刷新后重新核对。若端口已被其他程序占用，请先确认运行的是本项目的维护服务。

## 普通投稿与可选的托管登录

「查看改动」保留公开 Issue 和分类文件下载。贡献者可以把下载的文件放入自己的分支，核对差异后[发起 PR](https://github.com/benzoic-acid/roco-pet-aliases/compare)。配置登录后，拥有仓库写入权限的用户可以直接点「保存到 main」。每次保存产生一个公开提交，沿用仓库的分支保护规则。

### GitHub App 接入

1. 在 GitHub 开发者设置注册 GitHub App。主页与用户授权回调 URL 都填写 `https://benzoic-acid.github.io/roco-pet-aliases/`，保留结尾斜杠。关闭 Webhook，仓库权限选择 Contents 读写，将应用安装到 `benzoic-acid/roco-pet-aliases`。
2. 使用 Node.js 20 或更新版本运行后端。通过托管平台的环境变量设置 `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`、`EDITOR_URL`。其中 `EDITOR_URL` 必须与回调 URL 完全一致。密钥只存入服务端的密钥管理器。GitHub Pages 会公开仓库文件。
3. 在仓库目录运行 `node scripts/github-server.mjs`。默认监听 `127.0.0.1:8787`，可用 `HOST` 和 `PORT` 调整。通过 HTTPS 反向代理提供服务，为登录和换取授权的请求设置速率限制，关闭请求正文和授权头日志。服务使用内存会话，部署单实例，重启后需重新登录。
4. 将 `editor/github.js` 的 `endpoint` 设为后端 HTTPS 地址，末尾省略斜杠。发布静态页面后，在「查看改动」点「GitHub 登录」。登录后核对账号和改动，再点击「保存到 main」。GitHub Pages 更新可能稍有延迟。

### 检查

本地联调可用独立的测试应用，回调和 `EDITOR_URL` 均设为 `http://127.0.0.1:8000/`，服务地址设为 `http://127.0.0.1:8787`。前端在仓库根目录用 `python -m http.server 8000 --bind 127.0.0.1` 启动。保存目标固定为正式仓库的 main 分支。本地执行 `npm test` 使用模拟接口验证写入逻辑。

GitHub 授权使用 state 和 PKCE。GitHub 用户令牌留在服务端，浏览器仅在当前页面内存中持有 30 分钟有效的会话凭据。登录跳转会重新加载页面，先按回车确认当前输入。保存时会重新检查权限，从同一提交读取完整词库，并校验所改家族的原值。遇到并发修改时保留草稿，待在线词库更新后刷新并重新核对。

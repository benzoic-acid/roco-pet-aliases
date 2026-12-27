import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { prepare, save, failure } from './github-save.mjs';
import { labels } from '../editor/model.mjs';

const host = '127.0.0.1:18761';
const origin = 'http://' + host;

// Only fixed GitHub API paths from github-save.mjs are used. gh owns authentication.
export function cli(path, body) {
  return new Promise((resolve, reject) => {
    const args = ['api', '--hostname', 'github.com', path];
    if (body) args.push('--input', '-');
    const child = execFile('gh', args, { windowsHide: true, timeout: 25000,
      env: { ...process.env, GH_PROMPT_DISABLED: '1' } }, (error, stdout) => {
      if (error) return reject(failure(502, body
        ? '无法确认提交结果。请检查仓库提交记录和分支权限。'
        : '读取 GitHub 失败，请检查网络和 gh auth status。'));
      try { resolve(JSON.parse(stdout)); }
      catch { reject(failure(502, 'GitHub 返回了无法识别的结果。')); }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(body ? JSON.stringify(body) : '');
  });
}

export function maintenanceServer(api = cli) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    if (req.headers.host !== host) return res.writeHead(403).end();
    try {
      if (req.method === 'GET' && ['/', '/maintain.js', '/style.css'].includes(req.url)) {
        const file = req.url === '/' ? '/maintain.html' : req.url;
        const type = file.endsWith('.js') ? 'javascript' : file.endsWith('.css') ? 'css' : 'html';
        const content = await readFile(new URL('../editor' + file, import.meta.url));
        return res.writeHead(200, { 'Content-Type': 'text/' + type + '; charset=utf-8' }).end(content);
      }
      if (req.method !== 'POST' || req.headers.origin !== origin ||
          req.headers['content-type'] !== 'application/json' ||
          !['/preview', '/save'].includes(req.url)) return res.writeHead(403).end();
      let text = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 128000) throw failure(413, '请分批提交。');
      }
      const { edits, login } = JSON.parse(text);
      const user = await api('/user');
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/preview') {
        const { delta, families } = await prepare(api, edits);
        return res.end(JSON.stringify({ login: user.login, rows: delta.map(e => ({
          title: families[e.id][e.id] + ' · ' + e.id + ' · ' + labels[e.pack],
          add: e.add, remove: e.remove,
        })) }));
      }
      if (!user.login || user.login !== login) throw failure(409, '账号已切换，请重新核对。');
      res.end(JSON.stringify(await save(api, edits)));
    } catch (error) {
      res.writeHead(error.status || 400, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ error: error.status ? error.message : '读取失败，请从昵称库重新打开。' }));
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = maintenanceServer();
  if (process.argv.includes('--temporary')) {
    const timeout = setTimeout(() => server.close(), 30 * 60 * 1000);
    timeout.unref();
    server.on('request', () => timeout.refresh());
  }
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? '端口已占用，请检查维护服务是否已开启。' : error.message);
    process.exitCode = 1;
  });
  server.listen(18761, '127.0.0.1', () => console.log('维护服务已启动。请在昵称库中选择「查看改动 → 维护者保存」。按 Ctrl+C 停止。'));
}

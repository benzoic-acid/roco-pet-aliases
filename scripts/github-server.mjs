import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { failure, permission, save } from './github-save.mjs';

const { GITHUB_CLIENT_ID: client, GITHUB_CLIENT_SECRET: secret, EDITOR_URL: editor } = process.env;
if (!client || !secret || !editor) throw new Error('请配置 GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET 和 EDITOR_URL');
const { origin } = new URL(editor);
const sessions = new Map();
setInterval(() => {
  for (const [key, session] of sessions) if (session.expires <= Date.now()) sessions.delete(key);
}, 60000).unref();

function github(token) {
  return async (path, body) => {
    const response = await fetch('https://api.github.com' + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.status === 401) throw failure(401, '授权已过期，请重新登录。');
    if (!response.ok) throw failure(502, 'GitHub 请求失败，请核对应用安装和仓库权限。');
    return response.json();
  };
}

async function route(path, body, key) {
  if (path === '/login') {
    if (![body.state, body.challenge].every(v => typeof v === 'string' && /^[\w-]{43}$/.test(v))) {
      throw failure(400, '登录参数无效。');
    }
    const params = new URLSearchParams({ client_id: client, redirect_uri: editor,
      state: body.state, code_challenge: body.challenge, code_challenge_method: 'S256' });
    return { url: 'https://github.com/login/oauth/authorize?' + params };
  }
  if (path === '/exchange') {
    if (typeof body.code !== 'string' || typeof body.verifier !== 'string' || !/^[\w-]{43}$/.test(body.verifier)) {
      throw failure(400, '请重新登录。');
    }
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { Accept: 'application/json' }, redirect: 'error',
      signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ client_id: client, client_secret: secret, redirect_uri: editor,
        code: body.code, code_verifier: body.verifier }),
    });
    const token = (await response.json()).access_token;
    if (!token) throw failure(401, 'GitHub 授权失败，请重新登录。');
    const api = github(token);
    const { login } = await api('/user');
    if (!await permission(api)) return { login, writable: false };
    const session = randomBytes(32).toString('base64url');
    sessions.set(session, { api, expires: Date.now() + 1800000 });
    return { login, writable: true, session };
  }
  if (path === '/logout') { sessions.delete(key); return {}; }
  const session = sessions.get(key);
  if (!session || session.expires <= Date.now()) throw failure(401, '会话已过期，请重新登录。');
  if (path === '/save') return save(session.api, body.edits);
  throw failure(404, '未知操作。');
}

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.headers.origin !== origin) return res.writeHead(403).end();
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return res.writeHead(400).end();
  try {
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 128000) throw failure(413, '改动过多，请分批提交。');
    }
    const result = await route(req.url, JSON.parse(raw), req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
    res.end(JSON.stringify(result));
  } catch (error) {
    const known = Number.isInteger(error.status);
    res.writeHead(known ? error.status : 502).end(JSON.stringify({
      error: known ? error.message : '无法确认 GitHub 操作结果，请核对仓库记录。',
    }));
  }
}).listen(Number(process.env.PORT || 8787), process.env.HOST || '127.0.0.1');

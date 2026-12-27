// 配置见 GITHUB_LOGIN.md。这里只填写服务地址。
export const endpoint = '';
const pendingKey = 'roco-pet-aliases:github:pending';
let session;
export let account;

async function request(path, data = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (session) headers.Authorization = 'Bearer ' + session;
  const response = await fetch(endpoint + path, {
    method: 'POST', headers, body: JSON.stringify(data), credentials: 'omit', redirect: 'error',
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json();
  if (!response.ok) {
    if ([401, 403].includes(response.status)) { account = null; session = null; }
    throw new Error(result.error || '请求失败，请重试。');
  }
  return result;
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function login() {
  if (account) {
    try { if (session) await request('/logout'); }
    finally { session = null; account = null; }
    return;
  }
  const state = encode(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const { url } = await request('/login', { state, challenge: encode(new Uint8Array(digest)) });
  sessionStorage.setItem(pendingKey, JSON.stringify({ state, verifier, time: Date.now() }));
  location.assign(url);
}

export async function finishLogin() {
  const params = new URLSearchParams(location.search);
  if (!endpoint || !params.has('state') || !(params.has('code') || params.has('error'))) return false;
  history.replaceState(null, '', location.pathname + location.hash);
  const pending = JSON.parse(sessionStorage.getItem(pendingKey));
  sessionStorage.removeItem(pendingKey);
  if (!pending || pending.state !== params.get('state') || Date.now() - pending.time > 600000 ||
      !params.has('code')) throw new Error('登录取消或已过期，请重新登录。');
  const result = await request('/exchange', { code: params.get('code'), verifier: pending.verifier });
  session = result.session;
  account = { login: result.login, writable: result.writable };
  return true;
}

export function publish(edits, original) {
  return request('/save', {
    edits: edits.map(e => ({ ...e, before: original[e.pack][e.id] ?? [] })),
  });
}

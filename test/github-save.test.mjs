import test from 'node:test';
import assert from 'node:assert/strict';
import { packs } from '../editor/rules.mjs';
import { save } from '../scripts/github-save.mjs';
import { maintenanceServer } from '../scripts/maintain.mjs';
import { request } from 'node:http';
import { once } from 'node:events';

const edit = { id: '1', pack: 'common', before: ['旧称'], add: ['新称'], remove: ['旧称'] };
function fixture() {
  const commits = [];
  const files = Object.fromEntries(packs.map(pack => ['aliases/' + pack + '.json', {}]));
  files['data/families.json'] = { 1: { 1: '甲' }, 2: { 2: '乙' } };
  files['aliases/common.json'] = { 1: ['旧称'], 2: ['他人新增'] };
  const api = async (path, data) => {
    const repo = '/repos/benzoic-acid/roco-pet-aliases';
    if (path === repo) return { permissions: { push: true } };
    if (path === repo + '/git/ref/heads/main') return { object: { sha: 'base' } };
    if (path === '/graphql') {
      commits.push(data.variables.input);
      return { data: { createCommitOnBranch: { commit: { oid: 'saved' } } } };
    }
    assert.ok(path.startsWith(repo + '/contents/') && path.endsWith('?ref=base'));
    const file = files[path.split('/contents/')[1].split('?')[0]];
    return { content: Buffer.from(JSON.stringify(file)).toString('base64') };
  };
  return { api, commits };
}

test('维护者保存多个分类时绑定同一版本，保留其他家族的更新', async () => {
  const { api, commits } = fixture();
  const result = await save(api, [edit, { ...edit, before: [], remove: [], pack: 'variants', add: ['异写'] }]);
  assert.equal(result.oid, 'saved');
  assert.equal(commits.length, 1);
  const [input] = commits;
  assert.equal(input.expectedHeadOid, 'base');
  assert.deepEqual(input.branch, { repositoryNameWithOwner: 'benzoic-acid/roco-pet-aliases', branchName: 'main' });
  const files = Object.fromEntries(input.fileChanges.additions.map(f =>
    [f.path, JSON.parse(Buffer.from(f.contents, 'base64').toString())]));
  assert.deepEqual(files, {
    'aliases/common.json': { 1: ['新称'], 2: ['他人新增'] },
    'aliases/variants.json': { 1: ['异写'] },
  });
});

test('拒绝只读账号、过期草稿、正式名和任意路径', async () => {
  const { api, commits } = fixture();
  await assert.rejects(save(async () => ({ permissions: { push: false } }), [edit]), { status: 403 });
  await assert.rejects(save(api, [{ ...edit, before: [] }]), { status: 409 });
  await assert.rejects(save(api, [{ ...edit, add: ['甲'] }]), { status: 400 });
  await assert.rejects(save(api, [{ ...edit, pack: '../data/families' }]), { status: 400 });
  assert.equal(commits.length, 0);
});

test('本机维护页只在同源确认并核对账号后保存', async t => {
  const { api, commits } = fixture();
  const server = maintenanceServer((path, data) => path === '/user' ? { login: 'editor' } : api(path, data));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const send = (path, login, origin = 'http://127.0.0.1:18761') => new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port: server.address().port, path, method: 'POST',
      headers: { Host: '127.0.0.1:18761', Origin: origin, 'Content-Type': 'application/json' },
    }, res => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve([res.statusCode, text && JSON.parse(text)]));
    });
    req.on('error', reject);
    req.end(JSON.stringify({ edits: [edit], login }));
  });
  const [status, preview] = await send('/preview');
  assert.equal(status, 200);
  assert.equal(preview.login, 'editor');
  assert.deepEqual(preview.rows, [{ title: '甲 · 1 · 常用昵称', add: ['新称'], remove: ['旧称'] }]);
  assert.equal((await send('/save', 'editor', 'https://example.org'))[0], 403);
  assert.equal((await send('/save', 'other'))[0], 409);
  assert.equal(commits.length, 0);
  assert.deepEqual(await send('/save', 'editor'), [200, { oid: 'saved' }]);
  assert.equal(commits.length, 1);
});

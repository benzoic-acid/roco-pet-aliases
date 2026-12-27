import { packs, validate } from '../editor/rules.mjs';
import { apply, changes, serialize } from '../editor/model.mjs';

const repo = 'benzoic-acid/roco-pet-aliases';
const base = '/repos/' + repo;
export function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

export async function permission(api) {
  const info = await api(base);
  return info.permissions?.push === true;
}

export async function prepare(api, edits) {
  if (!await permission(api)) throw failure(403, '当前账号没有写入权限，可以提交 Issue。');
  if (!Array.isArray(edits) || !edits.length || edits.some(e =>
    !packs.includes(e?.pack) || !/^[1-9]\d*$/.test(e.id) || typeof e.id !== 'string' ||
    ![e.add, e.remove, e.before].every(list => Array.isArray(list) && list.every(n => typeof n === 'string')))) {
    throw failure(400, '提交格式有误。');
  }
  const { object: { sha } } = await api(base + '/git/ref/heads/main');
  const read = async path => {
    const file = await api(base + '/contents/' + path + '?ref=' + sha);
    return JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
  };
  const [families, ...files] = await Promise.all([
    read('data/families.json'), ...packs.map(p => read('aliases/' + p + '.json')),
  ]);
  const original = Object.fromEntries(packs.map((p, i) => [p, files[i]]));
  validate(families, original);
  for (const { pack, id, before } of edits) {
    if (JSON.stringify(original[pack][id] ?? []) !== JSON.stringify(before)) {
      throw failure(409, '该家族的昵称已更新，请刷新后重新核对草稿。');
    }
  }
  let next;
  try { next = apply(families, original, edits); }
  catch { throw failure(400, '昵称校验失败，请核对名称、家族和分类。'); }
  const delta = changes(original, next);
  if (!delta.length) throw failure(409, '没有可提交的改动。');
  const count = new Set(delta.map(e => e.id)).size;
  const additions = [...new Set(delta.map(e => e.pack))].map(pack => ({
    path: 'aliases/' + pack + '.json',
    contents: Buffer.from(serialize(next[pack])).toString('base64'),
  }));
  const input = {
    branch: { repositoryNameWithOwner: repo, branchName: 'main' },
    expectedHeadOid: sha, fileChanges: { additions },
    message: { headline: '更新 ' + count + ' 个精灵家族的昵称' },
  };
  return { input, delta, families };
}

export async function save(api, edits) {
  const { input } = await prepare(api, edits);
  const result = await api('/graphql', {
    query: 'mutation Save($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}',
    variables: { input },
  });
  const oid = result.data?.createCommitOnBranch?.commit?.oid;
  if (!oid) throw failure(409, '提交未完成，请核对分支权限和远端更新，或改用 PR。');
  return { oid };
}

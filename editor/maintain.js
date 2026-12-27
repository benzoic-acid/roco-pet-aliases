const status = document.querySelector('#status');
const commit = document.querySelector('#commit');
const payload = location.hash.slice(1);
history.replaceState(null, '', '/');

async function request(path, data) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data), redirect: 'error' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function start() {
  if (!payload) {
    status.textContent = '本机维护服务已就绪。请从昵称库的「查看改动」打开维护者保存。';
    return;
  }
  const edits = JSON.parse(decodeURIComponent(payload));
  const { login, rows } = await request('/preview', { edits });
  status.textContent = '@' + login + ' · 请逐条核对下列改动，确认后将公开提交到 GitHub。';
  for (const { title, add, remove } of rows) {
    const row = document.createElement('div');
    row.className = 'change';
    row.textContent = title;
    for (const [tag, prefix, names] of [['ins', '＋ ', add], ['del', '− ', remove]]) {
      for (const name of names) {
        const item = document.createElement(tag);
        item.textContent = prefix + name;
        row.append(item);
      }
    }
    document.querySelector('#diff').append(row);
  }
  commit.disabled = false;
  commit.onclick = async () => {
    commit.disabled = true;
    status.textContent = '正在提交…';
    try {
      const { oid } = await request('/save', { edits, login });
      status.textContent = '已保存。请返回昵称库清空这批草稿，等待在线词库刷新。';
      const result = document.querySelector('#result');
      result.href = 'https://github.com/benzoic-acid/roco-pet-aliases/commit/' + oid;
      result.textContent = '查看提交 ' + oid.slice(0, 7);
      commit.hidden = true;
    } catch (error) {
      status.textContent = error.message + ' 请核对提交记录，再从昵称库重新打开。';
    }
  };
}
start().catch(error => { status.textContent = error.message + ' 请返回昵称库重试。'; });

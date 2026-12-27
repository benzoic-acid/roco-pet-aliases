import { normalize, packs, validate } from './rules.mjs';
import { apply, changes, displayRows, findRoutes, formLabel, labels, report, serialize } from './model.mjs?v=shared-bosses';
import { icon } from './icons.js';
import * as github from './github.js';

const $ = id => document.getElementById(id);
const storageKey = 'roco-pet-aliases:edits:v1';
let routes, active, numbers, members;
let families, original, tables, portraits, selected, visible, edits, changed, mode = 'all';
let toastTimer, saved = true, conflict = false;
const drafts = new Map();
const short = name => name.split('（')[0];
const el = (tag, cls = '', text = '') => {
  const item = document.createElement(tag);
  item.className = cls;
  item.textContent = text;
  return item;
};

function button(label, key, action, cls = '', text = '') {
  const node = el('button', cls);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.title = label;
  if (key) node.append(icon(key));
  if (text) node.append(text);
  node.onclick = action;
  return node;
}

function toast(text) {
  const box = $('toast');
  (document.querySelector('dialog[open]') || document.body).append(box);
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 3300);
}

const backgrounds = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.style.backgroundImage = 'url(./editor/heads-' + target.dataset.sheet + '.webp)';
    backgrounds.unobserve(target);
  }
}, { rootMargin: '240px' });

function head(id) {
  const item = el('span', 'head');
  const pos = portraits.get(id);
  if (pos != null) {
    item.dataset.sheet = Math.floor(pos / 100);
    item.style.backgroundPosition = (pos % 10) * 100 / 9 + '% ' + (Math.floor(pos / 10) % 10) * 100 / 9 + '%';
    backgrounds.observe(item);
  }
  return item;
}

function count(id) {
  return packs.reduce((sum, p) => sum + (tables[p][id]?.length ?? 0), 0);
}

function list(scroll = false) {
  const q = $('query').value;
  visible = findRoutes(routes, members, tables, q, numbers).filter(route => {
    const id = route[0];
    return (mode === 'all' || (mode === 'empty' && !count(id)) ||
      (mode === 'filled' && count(id)) || (mode === 'changed' && changed.has(id)));
  });
  $('total').textContent = visible.length + ' / ' + routes.length + ' 条';
  const rows = document.createDocumentFragment();
  backgrounds.disconnect();
  for (const route of visible) {
    const id = route[0];
    const family = members[id];
    const item = button(route.map(mid => family[mid]).join(' '), null, () => select(route), 'pet');
    const chain = el('span','chain');
    const compact = route.length > 8;
    const shown = compact ? route.slice(0, 5) : route;
    if (shown.length > 5) item.classList.add('dense');
    shown.forEach(mid => {
      const name = family[mid];
      const part = el('span','member');
      const form = formLabel(mid, name);
      const boss = Number(mid) >= 5000;
      part.title = '#' + mid + ' ' + name;
      part.append(head(mid), el('strong', '', short(name)));
      if (form || boss) part.append(el('small', '', boss ? '首领' : form));
      chain.append(part);
    });
    if (compact) {
      const more = el('span', 'more', '…');
      more.title = route.slice(shown.length).map(mid => family[mid]).join('、');
      chain.append(more);
    }
    const extra = el('span', 'stats');
    const total = count(id);
    extra.append(el('small', '', '#' + numbers.get(id)), el('em', '', changed.has(id) ? '已修改' : total ? total + ' 个昵称' : '待补充'));
    item.append(chain, extra);
    if (route === active) item.setAttribute('aria-current', 'true');
    rows.append(item);
  }
  if (!visible.length) rows.append(el('p', 'hint', mode === 'changed' && !q ? '还没有改动' : '没有匹配的进化链'));
  $('families').replaceChildren(rows);
  if (scroll) document.querySelector('.pet[aria-current]')?.scrollIntoView({ block: 'nearest' });
  const index = visible.indexOf(active);
  $('prev').disabled = index <= 0;
  $('next').disabled = index < 0 || index === visible.length - 1;
}

function select(route, show = true) {
  active = route;
  selected = route[0];
  if (show) document.body.classList.add('detail');
  const family = members[selected];
  $('title').textContent = short(family[selected]) + '家族';
  $('number').textContent = '#' + numbers.get(selected) + '　ID ' + selected;
  const branches = routes.filter(row => row[0] === selected).length;
  $('form').textContent = branches > 1 ? branches + ' 条路线共用' : formLabel(selected, family[selected]);
  const labels = route.map(mid => {
    const name = family[mid];
    const detail = Number(mid) >= 5000 ? '首领' : formLabel(mid, name);
    return el('span', '', short(name) + (detail ? '（' + detail + '）' : ''));
  });
  if (route.length > 8) {
    const more = el('details');
    const summary = el('summary', '', '查看全部 ' + route.length + ' 个形态');
    const list = el('div', 'all-forms');
    list.append(...labels);
    more.append(summary, list);
    $('faces').replaceChildren(more);
  } else {
    $('faces').replaceChildren(...labels);
  }
  $('pane').scrollTop = 0;
  list(true);
  draw();
}

function draw() {
  $('rows').replaceChildren(...packs.map(pack => {
    const row = el('div', 'row');
    const title = el('strong', 'row-title', labels[pack]);
    const tags = el('div', 'tags');
    for (const name of tables[pack][selected] ?? []) {
      const tag = el('span', 'chip', name);
      tag.append(button('移除' + name, 'x', () => edit(pack, [], [name])));
      tags.append(tag);
    }
    row.append(title, tags, makeInput(pack));
    return row;
  }));
  $('reset').disabled = !changed.has(selected);
  $('summary').textContent = Object.keys(members[selected]).length + ' 个形态　' + count(selected) + ' 个昵称';
  $('count').textContent = edits.reduce((sum, {add, remove}) => sum + add.length + remove.length, 0);
  $('saved').replaceChildren();
  if (conflict) $('saved').textContent = '草稿冲突，查看改动';
  else if (edits.length) $('saved').append(icon('check'), saved ? '草稿已保存至本机' : '仅本页暂存');
}

function makeInput(pack) {
  const key = selected + pack;
  const form = el('form', 'edit');
  const input = el('input');
  input.value = drafts.get(key) || '';
  input.placeholder = '输入昵称';
  input.setAttribute('aria-label', '输入' + labels[pack]);
  input.autocomplete = 'off';
  input.oninput = () => drafts.set(key, input.value);
  const ok = button('添加' + labels[pack], null, null, 'add', '添加');
  ok.type = 'submit';
  const cancel = () => { drafts.delete(key); input.value = ''; };
  input.onkeydown = event => {
    if (event.key === 'Escape' && !event.isComposing) cancel();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return input.focus();
    for (const other of packs) {
      if (tables[other][selected]?.some(n => normalize(n) === normalize(name))) {
        toast('这个昵称已收录在 ' + families[selected][selected] + ' · ' + labels[other]);
        return input.select();
      }
    }
    if (edit(pack, [name], [])) {
      document.querySelectorAll('.edit input')[packs.indexOf(pack)].focus();
    } else input.focus();
  };
  form.append(input, ok);
  return form;
}

function edit(pack, add, remove) {
  if (conflict) return review();
  try {
    const next = apply(families, tables, [{ pack, id: selected, add, remove }]);
    if (add.length) drafts.delete(selected + pack);
    update(changes(original, next));
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

function update(delta) {
  tables = apply(families, original, delta);
  edits = changes(original, tables);
  changed = new Set(edits.map(row => row.id));
  try {
    if (edits.length) localStorage.setItem(storageKey, JSON.stringify(edits));
    else localStorage.removeItem(storageKey);
    saved = true;
  } catch { saved = false; }
  list();
  draw();
}

function restore(all) {
  $('question').textContent = all ? '清空全部本地改动？' : '还原当前家族的昵称？';
  const dialog = $('confirm');
  dialog.returnValue = '';
  dialog.onclose = () => {
    if (dialog.returnValue !== 'yes') return;
    if (all) {
      conflict = false;
      drafts.clear();
      $('changes').close();
    } else for (const p of packs) drafts.delete(selected + p);
    update(all ? [] : edits.filter(row => row.id !== selected));
  };
  dialog.showModal();
}

function download(file, text) {
  const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
  const link = el('a');
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function review(message = '') {
  const diff = $('diff');
  const issue = $('issue');
  const outputs = $('exports');
  const show = edits.length && !conflict;
  const writer = github.account?.writable;
  $('account').hidden = !github.endpoint;
  $('identity').textContent = github.account
    ? '@' + github.account.login + (writer ? ' · 可直接保存' : ' · 只读')
    : !saved && edits.length ? '浏览器无法保存草稿，请先下载改动文件。' : '维护者可登录 GitHub 直接保存';
  $('login').textContent = github.account ? '退出登录' : 'GitHub 登录';
  $('login').disabled = !github.account && !saved && !!edits.length;
  $('publish').hidden = !show || !writer;
  issue.classList.toggle('primary', !writer);
  $('copy').hidden = issue.hidden = !show;
  $('clear').hidden = !show && !conflict;
  diff.replaceChildren();
  outputs.replaceChildren();
  $('instructions').textContent = '改动保存在浏览器中。提交前请核对昵称和所属家族。';
  if (conflict) {
    $('instructions').textContent = '旧草稿与当前词库有冲突。请先下载备份，清空后再重新编辑。';
    outputs.append(button('下载草稿', 'download', () => download('draft.json', localStorage.getItem(storageKey)), '', '下载草稿'));
  } else if (!show) {
    diff.append(el('p','hint','还没有改动。输入昵称后按回车，或点昵称旁的 × 移除。'));
  } else {
    for (const {id, pack, add, remove} of edits) {
      const row = el('div','change');
      row.append(el('b','', families[id][id] + ' · #' + id + ' · ' + labels[pack]));
      if (add.length) row.append(el('ins','', '＋ ' + add.join('、')));
      if (remove.length) row.append(el('del','', '− ' + remove.join('、')));
      diff.append(row);
    }
    outputs.append('下载已改分类');
    for (const pack of new Set(edits.map(e => e.pack))) {
      const file = pack + '.json';
      outputs.append(button('下载 ' + file, 'download', () => download(file, serialize(tables[pack])), '', file));
    }
    const pr = el('a', '', '从分支发起 PR ↗');
    pr.href = 'https://github.com/benzoic-acid/roco-pet-aliases/compare';
    pr.target = '_blank';
    pr.rel = 'noopener';
    pr.title = '先将下载的分类文件提交到你的分支，再选择该分支发起 PR';
    outputs.append(pr);
    if (!github.endpoint) {
      const local = el('a', 'primary', '维护者保存');
      const payload = edits.map(e => ({ ...e, before: original[e.pack][e.id] ?? [] }));
      local.href = 'http://127.0.0.1:18761/#' + encodeURIComponent(JSON.stringify(payload));
      local.target = '_blank';
      local.rel = 'noopener noreferrer';
      local.title = '先启动维护昵称.cmd，再用本机 GitHub 账号核对并保存到 main';
      const help = el('a', '', '首次设置 ↗');
      help.href = 'https://github.com/benzoic-acid/roco-pet-aliases/blob/main/GITHUB_LOGIN.md';
      help.target = '_blank';
      help.rel = 'noopener';
      const tools = el('div', 'line');
      tools.style.width = '100%';
      tools.append(local, el('small', '', '需要先启动本机维护服务'), help);
      outputs.append(tools);
    }
    const body = report(families, edits);
    const link = new URL('https://github.com/benzoic-acid/roco-pet-aliases/issues/new');
    link.searchParams.set('title', '昵称更新 · ' + families[edits[0].id][edits[0].id] +
      (changed.size > 1 ? ' 等 ' + changed.size + ' 个家族' : ''));
    link.searchParams.set('body', body);
    const big = link.href.length > 7000;
    if (big) link.searchParams.delete('body');
    $('instructions').textContent = big ? '通过 Issue 投稿时，请复制改动并粘贴到正文。'
      : '普通投稿请选择「提交 Issue」。维护者可以直接保存到 main。';
    issue.href = link.href;
    if (writer) $('instructions').textContent = '保存会将下列改动一次性提交到 main，并公开显示在 GitHub。';
    $('copy').onclick = async () => {
      try { await navigator.clipboard.writeText(body); toast('已复制改动'); }
      catch {
        const area = el('textarea');
        area.value = body;
        area.readOnly = true;
        diff.replaceChildren(area);
        area.select();
        toast('请手动复制选中的内容');
      }
    };
  }
  if (message) $('instructions').textContent = message;
  if (!$('changes').open) $('changes').showModal();
}

async function runAccountAction(action) {
  const dialog = $('changes');
  const prevent = event => event.preventDefault();
  dialog.addEventListener('cancel', prevent);
  dialog.inert = true;
  $('identity').textContent = '正在连接 GitHub…';
  let message;
  try { message = await action(); }
  catch (error) {
    message = error instanceof TypeError || error.name === 'TimeoutError'
      ? '连接中断，请先检查 GitHub 上的提交记录。草稿已保留。' : error.message;
  } finally {
    dialog.inert = false;
    dialog.removeEventListener('cancel', prevent);
    review(message);
  }
}

async function start() {
  document.querySelectorAll('[data-icon]').forEach(node => node.replaceWith(icon(node.dataset.icon)));
  const load = async path => {
    const response = await fetch(path, {cache: 'no-cache'});
    if (!response.ok) throw new Error(path);
    return response.json();
  };
  const [groups, ids, chains, ...data] = await Promise.all([
    load('data/families.json'), load('editor/heads.json'), load('editor/routes.json'),
    ...packs.map(pack => load('aliases/' + pack + '.json')),
  ]);
  families = groups;
  numbers = new Map(chains.map(({no, ids}) => [String(ids[0]), no]));
  ({ routes, members } = displayRows(groups, chains));
  portraits = new Map(ids.map((id, i) => [String(id), i]));
  original = Object.fromEntries(packs.map((pack, i) => [pack, data[i]]));
  validate(families, original);
  let stored;
  try { stored = localStorage.getItem(storageKey); } catch { saved = false; }
  tables = original;
  if (stored) {
    try { tables = apply(families, original, JSON.parse(stored)); }
    catch { conflict = true; }
  }
  edits = changes(original, tables);
  changed = new Set(edits.map(e => e.id));
  function filter() {
    list();
    if (visible.length && !visible.includes(active)) select(visible[0], false);
    $('families').scrollTop = 0;
  }
  $('query').oninput = filter;
  for (const tab of document.querySelectorAll('[data-mode]')) tab.onclick = () => {
    mode = tab.dataset.mode;
    for (const node of document.querySelectorAll('[data-mode]')) node.setAttribute('aria-pressed', node === tab);
    filter();
  };
  $('back').onclick = () => { document.body.classList.remove('detail'); list(true); };
  $('prev').onclick = () => select(visible[visible.indexOf(active) - 1]);
  $('next').onclick = () => select(visible[visible.indexOf(active) + 1]);
  $('reset').onclick = () => restore(false);
  $('clear').onclick = () => restore(true);
  $('review').onclick = () => review();
  $('login').onclick = () => runAccountAction(github.login);
  $('publish').onclick = () => runAccountAction(async () => {
    const { oid } = await github.publish(edits, original);
    original = tables;
    // A second tab may have changed the stored draft while GitHub was saving.
    let latest;
    try { latest = localStorage.getItem(storageKey); } catch { saved = false; }
    if (latest && latest !== JSON.stringify(edits)) {
      edits = [];
      changed.clear();
      conflict = true;
      list();
      draw();
      return '已保存 ' + oid.slice(0, 7) + '。其他标签页的草稿已保留，请刷新页面。';
    }
    update([]);
    if (!saved) return '已保存到 main · ' + oid.slice(0, 7) + '。浏览器未能清除草稿，请检查本地存储。';
    return '已保存到 main · ' + oid.slice(0, 7) + '。在线词库将在页面部署后更新。';
  });
  $('close').onclick = () => $('changes').close();
  select(routes.find(row => row[0] === edits[0]?.id) ?? routes[0], false);
  try { if (await github.finishLogin()) review(); }
  catch (error) { review(error.message); }
}
start().catch(error => {
  $('families').textContent = location.protocol === 'file:' ? '请通过本地 HTTP 服务或在线编辑器打开。' : '读取失败，请刷新页面。' + error.message;
  console.error(error);
});

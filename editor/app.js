import { normalize, packs, validate } from './rules.mjs';
import { apply, changes, findFamilies, labels, report, serialize } from './model.mjs';
import { icon } from './icons.js';

const $ = id => document.getElementById(id);
const storageKey = 'roco-pet-aliases:edits:v1';
const meta = {
  common: ['玩家常用叫法', '#a06616', '#fff0c8'],
  variants: ['谐音、常见错字', '#326d9b', '#e0f0fa'],
  pokemon: ['宝可梦相关称呼', '#b65147', '#ffe6df'],
  crossover: ['其他游戏或动漫', '#7958a7', '#f0e7fb'],
  memes: ['梗和趣味称呼', '#247761', '#dcf2e7'],
};
const colors = ['#dcefd5','#dceefa','#ffead5','#eee4fa','#fff0c9'];
let families, original, tables, portraits, selected, visible, edits, changed, mode = 'all';
let toastTimer, saved = true, conflict = false;
const drafts = new Map();
const short = name => name.split('（')[0];
const detail = name => name.match(/（(.+)）$/)?.[1] ?? '';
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

function head(id) {
  const item = el('span', 'head');
  item.style.setProperty('--bg', colors[(Number(id) - 3001) % colors.length]);
  const pos = portraits.get(id);
  if (pos == null) {
    item.classList.add('fallback');
    item.textContent = short(families[id]?.[id] || '？')[0];
  } else {
    item.style.setProperty('--x', (pos % 26) * 4 + '%');
    item.style.setProperty('--y', Math.floor(pos / 26) * 4 + '%');
  }
  return item;
}

function count(id) {
  return packs.reduce((sum, p) => sum + (tables[p][id]?.length ?? 0), 0);
}

function list(scroll = false) {
  const q = $('query').value;
  visible = findFamilies(families, tables, q).filter(id =>
    mode === 'all' || (mode === 'empty' && !count(id)) ||
    (mode === 'filled' && count(id)) || (mode === 'changed' && changed.has(id)));
  $('total').textContent = visible.length + ' / ' + Object.keys(families).length + ' 组';
  const rows = document.createDocumentFragment();
  for (const id of visible) {
    const label = families[id][id];
    const item = button(label, null, () => select(id), 'pet');
    const title = el('span');
    const form = detail(label);
    const member = q && Object.values(families[id]).find(n => normalize(n).includes(normalize(q)));
    const info = member && member !== label ? member : form && form !== '本来的样子' ? form : '';
    title.append(el('strong', '', short(label)), el('small', '', '#' + id + (info ? ' · ' + info : '')));
    const total = count(id);
    const dirty = changed.has(id);
    item.append(head(id), title, el('em', dirty ? 'dirty' : '', dirty ? '已修改' : total ? total + ' 个昵称' : '待补充'));
    if (id === selected) item.setAttribute('aria-current', 'true');
    rows.append(item);
  }
  if (!visible.length) rows.append(el('p', 'hint', mode === 'changed' && !q ? '还没有改动' : '没有匹配的家族，试试其他关键词或筛选条件。'));
  $('families').replaceChildren(rows);
  if (scroll) document.querySelector('.pet[aria-current]')?.scrollIntoView({ block: 'nearest' });
  const index = visible.indexOf(selected);
  $('prev').disabled = index <= 0;
  $('next').disabled = index < 0 || index === visible.length - 1;
}

function select(id, show = true) {
  selected = id;
  if (show) document.body.classList.add('detail');
  const family = families[id];
  $('title').textContent = short(family[id]) + '家族';
  $('number').textContent = '#' + id;
  const form = detail(family[id]);
  $('form').textContent = form === '本来的样子' ? '' : form;
  const faces = Object.keys(family).sort((a, b) => portraits.get(a) - portraits.get(b));
  $('faces').classList.toggle('many', faces.length > 5);
  $('faces').classList.toggle('five', faces.length === 5);
  $('faces').replaceChildren(...faces.map(mid => {
    const name = family[mid];
    const face = el('div', 'face');
    face.title = name + ' #' + mid;
    face.setAttribute('aria-label', face.title);
    const tag = el('b', '', short(name));
    if (faces.filter(k => short(family[k]) === short(name)).length > 1) {
      tag.append(el('small', '', detail(name) || '#' + mid));
    }
    face.append(head(mid), tag);
    return face;
  }));
  $('pane').scrollTop = 0;
  list(true);
  draw();
}

function draw() {
  $('rows').replaceChildren(...packs.map(pack => {
    const row = el('div', 'row');
    const [description, tone, pale] = meta[pack];
    row.style.setProperty('--tone', tone);
    row.style.setProperty('--pale', pale);
    const title = el('div', 'row-title');
    const label = el('div');
    label.append(el('strong', '', labels[pack]), el('small', '', description));
    title.append(icon(pack), label);
    const tags = el('div', 'tags');
    for (const name of tables[pack][selected] ?? []) {
      const tag = el('span', 'chip', name);
      tag.append(button('移除' + name, 'x', () => edit(pack, [], [name])));
      tags.append(tag);
    }
    const add = button('添加' + labels[pack], 'plus', () => openInput(pack, add), 'add', '添加昵称');
    tags.append(add);
    row.append(title, tags);
    if (drafts.has(selected + pack)) openInput(pack, add, false);
    return row;
  }));
  $('reset').disabled = !changed.has(selected);
  $('summary').textContent = Object.keys(families[selected]).length + ' 个形态 · ' + count(selected) + ' 个昵称';
  $('count').textContent = edits.reduce((sum, {add, remove}) => sum + add.length + remove.length, 0);
  $('saved').replaceChildren();
  if (conflict) $('saved').textContent = '草稿冲突，查看改动';
  else if (edits.length) $('saved').append(icon('check'), saved ? '草稿已保存至本机' : '仅本页暂存');
}

function openInput(pack, add, focus = true) {
  const key = selected + pack;
  const form = el('form', 'edit');
  const input = el('input');
  input.value = drafts.get(key) || '';
  input.placeholder = '输入昵称，回车添加';
  input.setAttribute('aria-label', '输入' + labels[pack]);
  input.autocomplete = 'off';
  input.oninput = () => drafts.set(key, input.value);
  const ok = button('确认添加', 'check', null);
  ok.type = 'submit';
  const cancel = () => { drafts.delete(key); form.replaceWith(add); add.focus(); };
  input.onkeydown = event => {
    if (event.key === 'Escape' && !event.isComposing) cancel();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return input.focus();
    for (const other of packs) {
      for (const [id, names] of Object.entries(tables[other])) {
        if (names.some(n => normalize(n) === normalize(name))) {
          toast('这个昵称已收录在 ' + families[id][id] + ' · ' + labels[other]);
          return input.select();
        }
      }
    }
    if (!edit(pack, [name], [])) input.focus();
  };
  form.append(input, ok, button('取消添加', 'x', cancel));
  add.replaceWith(form);
  if (focus) input.focus();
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

function review() {
  const diff = $('diff');
  const issue = $('issue');
  const outputs = $('exports');
  const show = edits.length && !conflict;
  $('copy').hidden = issue.hidden = !show;
  $('clear').hidden = !show && !conflict;
  diff.replaceChildren();
  outputs.replaceChildren();
  $('instructions').textContent = '改动保存在浏览器中。提交前请核对昵称和所属家族。';
  if (conflict) {
    $('instructions').textContent = '旧草稿与当前词库有冲突。请先下载备份，清空后再重新编辑。';
    outputs.append(button('下载草稿', 'download', () => download('draft.json', localStorage.getItem(storageKey)), '', '下载草稿'));
  } else if (!show) {
    diff.append(el('p','hint','还没有改动。点「添加昵称」并按回车，或点昵称旁的 × 移除。'));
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
    const body = report(families, edits);
    const link = new URL('https://github.com/benzoic-acid/roco-pet-aliases/issues/new');
    link.searchParams.set('title', '昵称更新 · ' + families[edits[0].id][edits[0].id] +
      (changed.size > 1 ? ' 等 ' + changed.size + ' 个家族' : ''));
    link.searchParams.set('body', body);
    const big = link.href.length > 7000;
    if (big) link.searchParams.delete('body');
    $('instructions').textContent = (big ? '改动较多，请先复制改动，粘贴到 GitHub Issue 正文。' : '将打开预填的 GitHub Issue。') +
      '请补充原因并确认发布。内容将公开，由维护者审核合并。';
    issue.href = link.href;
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
  $('changes').showModal();
}

async function start() {
  document.querySelectorAll('[data-icon]').forEach(node => node.replaceWith(icon(node.dataset.icon)));
  const load = async path => {
    const response = await fetch(path, {cache: 'no-cache'});
    if (!response.ok) throw new Error(path);
    return response.json();
  };
  const [groups, ids, ...data] = await Promise.all([
    load('data/families.json'), load('editor/heads.json'),
    ...packs.map(pack => load('aliases/' + pack + '.json')),
  ]);
  families = groups;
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
    if (visible.length && !visible.includes(selected)) select(visible[0], false);
    $('families').scrollTop = 0;
  }
  $('query').oninput = filter;
  for (const tab of document.querySelectorAll('[data-mode]')) tab.onclick = () => {
    mode = tab.dataset.mode;
    for (const node of document.querySelectorAll('[data-mode]')) node.setAttribute('aria-pressed', node === tab);
    filter();
  };
  $('back').onclick = () => { document.body.classList.remove('detail'); list(true); };
  $('prev').onclick = () => select(visible[visible.indexOf(selected) - 1]);
  $('next').onclick = () => select(visible[visible.indexOf(selected) + 1]);
  $('reset').onclick = () => restore(false);
  $('clear').onclick = () => restore(true);
  $('review').onclick = review;
  $('close').onclick = () => $('changes').close();
  select(edits[0]?.id ?? Object.keys(families)[0], false);
}
start().catch(error => {
  $('families').textContent = location.protocol === 'file:' ? '请通过本地 HTTP 服务或在线编辑器打开。' : '读取失败，请刷新页面。' + error.message;
  console.error(error);
});

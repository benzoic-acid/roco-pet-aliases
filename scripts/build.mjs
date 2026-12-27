import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readCatalog } from './catalog.mjs';

const catalog = readCatalog();
const check = process.argv.includes('--check');
const out = new URL('../dist/', import.meta.url);
if (!check) mkdirSync(out, { recursive: true });

for (const [pack, entries] of Object.entries(catalog)) {
  const target = new URL(pack + '.json', out);
  const lines = Object.entries(entries).map(([name, ids]) =>
    '  ' + JSON.stringify(name) + ': [' + ids.join(', ') + ']');
  const contents = lines.length ? '{\n' + lines.join(',\n') + '\n}\n' : '{}\n';
  if (check) {
    if (readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== contents) {
      throw new Error('请执行 npm run build 更新 dist/' + pack + '.json');
    }
  } else {
    writeFileSync(target, contents);
  }
  console.log(pack, lines.length);
}

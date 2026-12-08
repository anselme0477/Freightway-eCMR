import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const enPath = path.join(root, 'src/i18n/locales/en.ts');
const enSrc = fs.readFileSync(enPath, 'utf8');

function extractEntries(src) {
  const map = new Map();
  const re = /^\s+'([^']+)':\s*'((?:\\'|[^'])*)',?\s*$/gm;
  let m;
  while ((m = re.exec(src)) !== null) {
    map.set(m[1], m[2].replace(/\\'/g, "'"));
  }
  return map;
}

const enMap = extractEntries(enSrc);
const enOrder = [...enMap.keys()];
const locales = ['bg', 'de', 'es', 'fr', 'nl', 'pl', 'ro', 'ru', 'tr'];

for (const loc of locales) {
  const fp = path.join(root, 'src/i18n/locales', `${loc}.ts`);
  const locMap = extractEntries(fs.readFileSync(fp, 'utf8'));
  const lines = enOrder.map((key) => {
    const val = (locMap.get(key) ?? enMap.get(key) ?? key).replace(/'/g, "\\'");
    return `  '${key}': '${val}',`;
  });
  const out = `import type { Dict } from './en';

const ${loc}: Dict = {
${lines.join('\n')}
};

export default ${loc};
`;
  fs.writeFileSync(fp, out);
  console.log(loc, 'keys', lines.length);
}
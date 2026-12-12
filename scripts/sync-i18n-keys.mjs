import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const enPath = path.join(root, 'src/i18n/locales/en.ts');
const enText = fs.readFileSync(enPath, 'utf8');
const match = enText.match(/export const en = (\{[\s\S]*\}) as const;/);
if (!match) throw new Error('Could not parse en.ts');
const enObj = eval(`(${match[1]})`);
const keys = Object.keys(enObj);

const localesDir = path.join(root, 'src/i18n/locales');
for (const file of fs.readdirSync(localesDir)) {
  if (file === 'en.ts') continue;
  const fp = path.join(localesDir, file);
  let text = fs.readFileSync(fp, 'utf8');
  let added = 0;
  for (const k of keys) {
    if (text.includes(`'${k}':`)) continue;
    const val = enObj[k].replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
    const entry =
      enObj[k].includes('\n')
        ? `  '${k}':\n    '${val}',`
        : `  '${k}': '${val}',`;
    const next = text.replace(/\n\};\r?\n\r?\nexport default/, `\n${entry}\n};\n\nexport default`);
    if (next !== text) {
      text = next;
      added++;
    }
  }
  fs.writeFileSync(fp, text);
  console.log(file, 'added', added);
}
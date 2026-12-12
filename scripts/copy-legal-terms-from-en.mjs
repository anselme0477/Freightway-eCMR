import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const enPath = path.join(root, 'src/i18n/locales/en.ts');
const enText = fs.readFileSync(enPath, 'utf8');
const enLines = enText.split('\n');
const startIdx = enLines.findIndex((l) => l.includes("'legal.terms.title'"));
const endIdx = enLines.findIndex((l, i) => i > startIdx && l.trim().startsWith("'nav."));
if (startIdx < 0 || endIdx < 0) throw new Error('Could not locate legal.terms block in en.ts');
const termsBlock = enLines.slice(startIdx, endIdx).join('\n');

const localesDir = path.join(root, 'src/i18n/locales');
for (const file of fs.readdirSync(localesDir)) {
  if (file === 'en.ts') continue;
  let lines = fs.readFileSync(path.join(localesDir, file), 'utf8').split('\n');

  // Drop broken tail: from first legal.terms through closing `};` (sync may have split strings)
  const firstTerm = lines.findIndex((l) => l.includes("'legal.terms."));
  const exportIdx = lines.findIndex((l) => l.startsWith('export default'));
  if (firstTerm >= 0 && exportIdx > firstTerm) {
    // Keep lines before first legal.terms; remove until `};` before export
    const closeIdx = lines.findIndex((l, i) => i > firstTerm && l.trim() === '};');
    if (closeIdx >= 0) {
      const chunk = lines.slice(firstTerm, closeIdx);
      const preserved = chunk.filter(
        (l) => /^\s+'[^']+':/.test(l) && !l.includes("'legal.terms."),
      );
      const before = lines.slice(0, firstTerm);
      const after = lines.slice(closeIdx);
      lines = [...before, termsBlock, ...preserved, ...after];
    }
  } else {
    // Insert before `};`
    const closeIdx = lines.findIndex((l) => l.trim() === '};');
    if (closeIdx < 0) throw new Error(`No }; in ${file}`);
    lines = [...lines.slice(0, closeIdx), termsBlock, ...lines.slice(closeIdx)];
  }

  fs.writeFileSync(path.join(localesDir, file), lines.join('\n'));
  console.log('fixed', file);
}
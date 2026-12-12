import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const MARKETING = [
  'faq.title',
  'faq.q1',
  'faq.a1',
  'faq.q2',
  'faq.a2',
  'faq.q3',
  'faq.a3',
  'faq.q4',
  'faq.a4',
  'faq.q5',
  'faq.a5',
  'faq.q6',
  'faq.a6',
  'faq.q7',
  'faq.a7',
  'faq.q8',
  'faq.a8',
  'faq.q9',
  'faq.a9',
  'faq.q10',
  'faq.a10',
  'legal.privacy.title',
  'legal.privacy.updated',
  'legal.privacy.s1.title',
  'legal.privacy.s1.body',
  'legal.privacy.s2.title',
  'legal.privacy.s2.body',
  'legal.privacy.s3.title',
  'legal.privacy.s3.body',
];
const TERMS = [
  'legal.terms.title',
  'legal.terms.updated',
  'legal.terms.provider',
  'legal.terms.s1.title',
  'legal.terms.s1.body',
  'legal.terms.s2.title',
  'legal.terms.s2.body',
  'legal.terms.s3.title',
  'legal.terms.s3.body',
  'legal.terms.s4.title',
  'legal.terms.s4.body',
  'legal.terms.s5.title',
  'legal.terms.s5.body',
];
const KEYS = [...MARKETING, ...TERMS];

const EN_MARKERS = [
  'Frequently asked questions',
  'What is FreightWay CMR?',
  'Privacy notice',
  'Terms of use',
  'How do drivers join my company?',
  'Do you store all my CMRs',
  'Who we are',
  'Service scope & legal compliance',
];

function keysInFile(fp) {
  if (!fs.existsSync(fp)) return [];
  const t = fs.readFileSync(fp, 'utf8');
  return KEYS.filter((k) => t.includes(`'${k}':`));
}

function extractValueSnippet(filePath, key) {
  const t = fs.readFileSync(filePath, 'utf8');
  const re = new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*(?:'([^']{0,80})'|\\n\\s*'([^']{0,80})')`);
  const m = t.match(re);
  return (m && (m[1] || m[2])) || '';
}

const langs = ['en', 'bg', 'de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'ro', 'ru', 'tr'];
const localesDir = path.join(root, 'src/i18n/locales');
const mdir = path.join(root, 'src/i18n/marketingLegal');

console.log('=== Key coverage (runtime: non-en uses marketingLegal/*.ts + terms/*.ts overrides) ===\n');

let issues = 0;
for (const lang of langs) {
  const loc = path.join(localesDir, `${lang}.ts`);
  let overrideKeys = [];
  if (lang !== 'en') {
    const base = keysInFile(path.join(mdir, `${lang}.ts`));
    const terms = keysInFile(path.join(mdir, 'terms', `${lang}.ts`));
    overrideKeys = [...new Set([...base, ...terms])];
  }
  const sourceKeys = lang === 'en' ? keysInFile(loc) : overrideKeys;
  const missing = KEYS.filter((k) => !sourceKeys.includes(k));
  if (missing.length) {
    console.log(`${lang}: MISSING ${missing.length} keys -> ${missing.join(', ')}`);
    issues++;
  } else {
    console.log(`${lang}: OK (${sourceKeys.length}/${KEYS.length} keys)`);
  }
}

console.log('\n=== English leakage in marketingLegal overrides (should be empty for non-en) ===\n');

for (const lang of langs.filter((l) => l !== 'en')) {
  const files = [path.join(mdir, `${lang}.ts`), path.join(mdir, 'terms', `${lang}.ts`)];
  const hits = [];
  for (const fp of files) {
    if (!fs.existsSync(fp)) continue;
    const content = fs.readFileSync(fp, 'utf8');
    for (const marker of EN_MARKERS) {
      if (content.includes(marker)) hits.push(`${path.basename(fp)} contains "${marker}"`);
    }
  }
  if (hits.length) {
    console.log(`${lang}:`);
    hits.forEach((h) => console.log('  -', h));
    issues++;
  }
}

console.log('\n=== Locale files still holding OLD English FAQ/Privacy (overridden at runtime, but stale) ===\n');

const staleLocales = [];
for (const lang of langs.filter((l) => l !== 'en')) {
  const loc = path.join(localesDir, `${lang}.ts`);
  const t = fs.readFileSync(loc, 'utf8');
  if (t.includes('legacy public storage')) {
    staleLocales.push(`${lang}.ts faq.a4 still mentions legacy public storage`);
    issues++;
  }
  if (t.includes("'faq.q1': 'What is FreightWay CMR?'")) {
    staleLocales.push(`${lang}.ts faq block still English (overridden if marketingLegal present)`);
  }
}
if (staleLocales.length) staleLocales.forEach((s) => console.log('-', s));
else console.log('(none critical — overrides win)');

console.log('\n=== Same structure: compare faq.q1 title per language (sample) ===\n');
for (const lang of langs) {
  let snippet = '';
  if (lang === 'en') {
    snippet = extractValueSnippet(path.join(localesDir, 'en.ts'), 'faq.q1');
  } else {
    snippet = extractValueSnippet(path.join(mdir, `${lang}.ts`), 'faq.q1');
  }
  console.log(`${lang}: ${snippet}`);
}

console.log(`\n=== Done: ${issues} issue group(s) ===`);
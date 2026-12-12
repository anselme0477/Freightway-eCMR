import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const KEYS = [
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

function parseEn() {
  const enText = fs.readFileSync(path.join(root, 'src/i18n/locales/en.ts'), 'utf8');
  const m = enText.match(/export const en = (\{[\s\S]*\}) as const;/);
  return eval(`(${m[1]})`);
}

/** Naive extract: eval each lang module by transforming to JSON-ish */
async function loadLangPack(lang) {
  if (lang === 'en') return parseEn();
  const { pathToFileURL } = await import('url');
  const base = (
    await import(pathToFileURL(path.join(root, 'src/i18n/marketingLegal', `${lang}.ts`)).href)
  ).default;
  const terms = (
    await import(pathToFileURL(path.join(root, 'src/i18n/marketingLegal/terms', `${lang}.ts`)).href)
  ).default;
  return { ...base, ...terms };
}

function paragraphs(text) {
  return text.split(/\n\n+/).filter(Boolean).length;
}

function topicFlags(text) {
  return {
    legacyPublic: /legacy public storage/i.test(text),
    gdprStaging: /GDPR staging|staging RGPD|DSGVO-Staging|staging GDPR/i.test(text),
    sha256: /SHA-256/i.test(text),
    webhook: /webhook/i.test(text),
    eidas: /eIDAS/i.test(text),
    belgianLaw: /Belgian|belge|belgisch|België|Bélgica|Belgio|België/i.test(text),
    tenFaq: true,
  };
}

const en = parseEn();
const langs = ['en', 'bg', 'de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'ro', 'ru', 'tr'];
const packs = { en };
for (const lang of langs.filter((l) => l !== 'en')) {
  packs[lang] = await loadLangPack(lang);
}

console.log('=== Same content parity vs English (structure + topic markers) ===\n');

let issues = 0;
const identicalToEn = [];
const paraMismatch = [];
const topicMismatch = [];

for (const key of KEYS) {
  const enVal = en[key];
  if (!enVal) {
    console.log('MISSING in en.ts:', key);
    issues++;
    continue;
  }
  const enParas = paragraphs(enVal);
  const enTopics = key === 'faq.a4' || key === 'legal.terms.s3.body' ? topicFlags(enVal) : null;

  for (const lang of langs.filter((l) => l !== 'en')) {
    const val = packs[lang][key];
    if (!val) {
      console.log(`${lang} missing key ${key}`);
      issues++;
      continue;
    }
    if (val === enVal) identicalToEn.push(`${lang} ${key}`);
    if (paragraphs(val) !== enParas && (key.endsWith('.body') || key.startsWith('faq.a')))
      paraMismatch.push(`${lang} ${key}: ${paragraphs(val)} paras vs en ${enParas}`);
    if (enTopics) {
      const t = topicFlags(val);
      if (enTopics.legacyPublic && t.legacyPublic) topicMismatch.push(`${lang} ${key} still mentions legacy public`);
      if (enTopics.gdprStaging && !t.gdprStaging)
        topicMismatch.push(`${lang} ${key} missing GDPR-staging topic`);
      if (enTopics.sha256 && !t.sha256) topicMismatch.push(`${lang} ${key} missing SHA-256 mention`);
    }
  }
}

console.log('Keys per language:', langs.map((l) => `${l}=${KEYS.filter((k) => packs[l][k]).length}`).join(', '));
console.log('\nParagraph structure mismatches (may be OK for translation):', paraMismatch.length);
if (paraMismatch.length) paraMismatch.slice(0, 8).forEach((x) => console.log('  -', x));
if (paraMismatch.length > 8) console.log(`  ... +${paraMismatch.length - 8} more`);

console.log('\nTopic mismatches (substance):', topicMismatch.length || 'none');
topicMismatch.forEach((x) => console.log('  -', x));

console.log('\nStrings identical to English (untranslated):', identicalToEn.length || 'none');
identicalToEn.forEach((x) => console.log('  -', x));

console.log('\n=== FAQ count (questions only) ===');
for (const lang of langs) {
  const qs = KEYS.filter((k) => /^faq\.q\d+$/.test(k) && packs[lang][k]);
  console.log(`${lang}: ${qs.length} questions`);
}

console.log('\n=== Terms sections ===');
for (const lang of langs) {
  const secs = [1, 2, 3, 4, 5].filter((n) => packs[lang][`legal.terms.s${n}.title`]);
  console.log(`${lang}: ${secs.length}/5 sections`);
}

console.log(`\n=== Summary: ${issues + topicMismatch.length + identicalToEn.length} substantive issue(s) ===`);
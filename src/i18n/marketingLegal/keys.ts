import type { TranslationKey } from '../locales/en';

/** FAQ + privacy notice strings shown on public marketing pages */
export const MARKETING_LEGAL_KEYS = [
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
] as const satisfies readonly TranslationKey[];

export type MarketingLegalKey = (typeof MARKETING_LEGAL_KEYS)[number];
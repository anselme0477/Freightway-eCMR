import type { LangCode } from '../../i18n/I18nProvider';

export type ReportCategory = 'fraud' | 'harassment' | 'discrimination' | 'safety' | 'environment' | 'corruption' | 'data_privacy' | 'other';

export type ReportStatus = 'new' | 'in_review' | 'closed';

export type ReportMessage = {
  sender: 'reporter' | 'admin';
  body: string;
  created_at: string;
};

export type ReportThread = {
  id?: string;
  category: ReportCategory;
  status: ReportStatus;
  created_at: string;
  messages: ReportMessage[];
};

export type ReportSummary = {
  id: string;
  category: ReportCategory;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
  message_count: number;
};

export const REPORT_CATEGORIES: ReportCategory[] = [
  'fraud',
  'harassment',
  'discrimination',
  'safety',
  'environment',
  'corruption',
  'data_privacy',
  'other',
];

export const REPORT_STATUSES: ReportStatus[] = ['new', 'in_review', 'closed'];

export function buildReportUrl(slug: string, lang: LangCode): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}#report?slug=${encodeURIComponent(slug)}&lang=${encodeURIComponent(lang)}`;
}

export function parseReportHash(): { slug: string; lang: LangCode } | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash.startsWith('report?')) return null;
  const params = new URLSearchParams(hash.split('?')[1]);
  const slug = params.get('slug');
  const lang = params.get('lang') as LangCode | null;
  if (!slug) return null;
  return { slug, lang: lang ?? 'en' };
}

import { type ReactNode } from 'react';
import { useI18n, type TranslationKey } from '../../i18n/I18nProvider';
import { useRouter } from '../../lib/router';

const articleClass =
  'mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8';

function MarketingArticle({ titleKey, children }: { titleKey: TranslationKey; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <article className={articleClass}>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t(titleKey)}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{children}</div>
    </article>
  );
}

function FaqItem({ qKey, aKey }: { qKey: TranslationKey; aKey: TranslationKey }) {
  const { t } = useI18n();
  return (
    <div className="border-t border-slate-100 pt-4 first:border-0 first:pt-0 dark:border-slate-800">
      <h2 className="font-semibold text-slate-900 dark:text-white">{t(qKey)}</h2>
      <p className="mt-2">{t(aKey)}</p>
    </div>
  );
}

function LegalSection({ titleKey, bodyKey }: { titleKey: TranslationKey; bodyKey: TranslationKey }) {
  const { t } = useI18n();
  return (
    <section>
      <h2 className="font-semibold text-slate-900 dark:text-white">{t(titleKey)}</h2>
      <p className="mt-2 whitespace-pre-line">{t(bodyKey)}</p>
    </section>
  );
}

export function FaqPage() {
  return (
    <MarketingArticle titleKey="faq.title">
      <FaqItem qKey="faq.q1" aKey="faq.a1" />
      <FaqItem qKey="faq.q2" aKey="faq.a2" />
      <FaqItem qKey="faq.q3" aKey="faq.a3" />
      <FaqItem qKey="faq.q4" aKey="faq.a4" />
      <FaqItem qKey="faq.q5" aKey="faq.a5" />
      <FaqItem qKey="faq.q6" aKey="faq.a6" />
      <FaqItem qKey="faq.q7" aKey="faq.a7" />
      <FaqItem qKey="faq.q8" aKey="faq.a8" />
      <FaqItem qKey="faq.q9" aKey="faq.a9" />
      <FaqItem qKey="faq.q10" aKey="faq.a10" />
    </MarketingArticle>
  );
}

export function PrivacyPage() {
  const { t } = useI18n();
  return (
    <MarketingArticle titleKey="legal.privacy.title">
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('legal.privacy.updated')}</p>
      <LegalSection titleKey="legal.privacy.s1.title" bodyKey="legal.privacy.s1.body" />
      <LegalSection titleKey="legal.privacy.s2.title" bodyKey="legal.privacy.s2.body" />
      <LegalSection titleKey="legal.privacy.s3.title" bodyKey="legal.privacy.s3.body" />
    </MarketingArticle>
  );
}

export function TermsPage() {
  const { t } = useI18n();
  return (
    <MarketingArticle titleKey="legal.terms.title">
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('legal.terms.updated')}</p>
      <p className="text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-300">{t('legal.terms.provider')}</p>
      <LegalSection titleKey="legal.terms.s1.title" bodyKey="legal.terms.s1.body" />
      <LegalSection titleKey="legal.terms.s2.title" bodyKey="legal.terms.s2.body" />
      <LegalSection titleKey="legal.terms.s3.title" bodyKey="legal.terms.s3.body" />
      <LegalSection titleKey="legal.terms.s4.title" bodyKey="legal.terms.s4.body" />
      <LegalSection titleKey="legal.terms.s5.title" bodyKey="legal.terms.s5.body" />
    </MarketingArticle>
  );
}

export function HomeMarketingPage() {
  const { t } = useI18n();
  const { navigate } = useRouter();
  return (
    <article className={articleClass}>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('landing.headline')}</h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{t('landing.subhead')}</p>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-300">
        <li>{t('landing.bullet1')}</li>
        <li>{t('landing.bullet2')}</li>
        <li>{t('landing.bullet3')}</li>
      </ul>
      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
        >
          {t('home.goDashboard')}
        </button>
        <a href="#track" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-600 dark:text-slate-100">
          {t('landing.footerTrack')}
        </a>
      </div>
    </article>
  );
}

export function MarketingRoutePage({ route }: { route: 'faq' | 'privacy' | 'terms' | 'home' }) {
  switch (route) {
    case 'faq':
      return <FaqPage />;
    case 'privacy':
      return <PrivacyPage />;
    case 'terms':
      return <TermsPage />;
    case 'home':
      return <HomeMarketingPage />;
    default:
      return null;
  }
}
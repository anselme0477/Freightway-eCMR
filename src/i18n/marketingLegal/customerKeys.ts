import type { TranslationKey } from '../locales/en';

/** Public marketing chrome: contact modal, footer, nav links */
export const CUSTOMER_UI_KEYS = [
  'nav.home',
  'nav.contact',
  'nav.faq',
  'nav.privacy',
  'nav.terms',
  'contact.title',
  'contact.subtitle',
  'contact.name',
  'contact.email',
  'contact.message',
  'contact.subjectPrefix',
  'contact.send',
  'contact.cancel',
  'contact.dragHint',
  'home.goDashboard',
] as const satisfies readonly TranslationKey[];

/** Bulgarian locale file still uses English landing copy */
export const CUSTOMER_LANDING_KEYS = [
  'landing.metaTitle',
  'landing.metaDescription',
  'landing.headline',
  'landing.subhead',
  'landing.bullet1',
  'landing.bullet2',
  'landing.bullet3',
  'landing.ctaTrial',
  'landing.ctaSignIn',
  'landing.ctaDriver',
  'landing.driverHint',
  'landing.footerTrack',
  'landing.footerVerify',
  'landing.footerContact',
] as const satisfies readonly TranslationKey[];

export type CustomerUiKey = (typeof CUSTOMER_UI_KEYS)[number];
export type CustomerLandingKey = (typeof CUSTOMER_LANDING_KEYS)[number];
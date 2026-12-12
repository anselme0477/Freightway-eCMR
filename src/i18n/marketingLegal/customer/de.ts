import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerDe: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Start',
  'nav.contact': 'Kontakt',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Datenschutz',
  'nav.terms': 'Nutzungsbedingungen',
  'contact.title': 'Kontakt',
  'contact.subtitle':
    'Ihre Nachricht öffnet die E-Mail-App an {email}. Wir antworten in der Regel innerhalb von zwei Werktagen.',
  'contact.name': 'Ihr Name',
  'contact.email': 'Ihre E-Mail',
  'contact.message': 'Nachricht',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'E-Mail öffnen',
  'contact.cancel': 'Abbrechen',
  'contact.dragHint': 'Ziehen zum Verschieben',
  'home.goDashboard': 'Zum Dashboard',
};

export default customerDe;
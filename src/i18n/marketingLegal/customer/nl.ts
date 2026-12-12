import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerNl: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Home',
  'nav.contact': 'Contact',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Privacy',
  'nav.terms': 'Gebruiksvoorwaarden',
  'contact.title': 'Contact',
  'contact.subtitle':
    'Uw bericht opent uw e-mailapp naar {email}. We antwoorden meestal binnen twee werkdagen.',
  'contact.name': 'Uw naam',
  'contact.email': 'Uw e-mail',
  'contact.message': 'Bericht',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'E-mail openen',
  'contact.cancel': 'Annuleren',
  'contact.dragHint': 'Sleep om te verplaatsen',
  'home.goDashboard': 'Naar dashboard',
};

export default customerNl;
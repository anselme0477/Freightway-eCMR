import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerRo: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Acasă',
  'nav.contact': 'Contact',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Confidențialitate',
  'nav.terms': 'Termeni de utilizare',
  'contact.title': 'Contact',
  'contact.subtitle':
    'Mesajul deschide aplicația de e-mail către {email}. Răspundem de obicei în două zile lucrătoare.',
  'contact.name': 'Numele dvs.',
  'contact.email': 'E-mail',
  'contact.message': 'Mesaj',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Deschide e-mail',
  'contact.cancel': 'Anulare',
  'contact.dragHint': 'Trageți pentru a muta',
  'home.goDashboard': 'Mergi la tablou de bord',
};

export default customerRo;
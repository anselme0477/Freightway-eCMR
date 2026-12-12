import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerTr: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Ana sayfa',
  'nav.contact': 'Bize ulaşın',
  'nav.faq': 'SSS',
  'nav.privacy': 'Gizlilik',
  'nav.terms': 'Kullanım koşulları',
  'contact.title': 'Bize ulaşın',
  'contact.subtitle':
    'Mesajınız {email} için e-posta uygulamanızı açar. Genelde iki iş günü içinde yanıtlarız.',
  'contact.name': 'Adınız',
  'contact.email': 'E-postanız',
  'contact.message': 'Mesaj',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'E-postayı aç',
  'contact.cancel': 'İptal',
  'contact.dragHint': 'Taşımak için sürükleyin',
  'home.goDashboard': 'Panele git',
};

export default customerTr;
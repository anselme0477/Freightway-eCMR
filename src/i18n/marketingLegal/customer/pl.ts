import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerPl: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Strona główna',
  'nav.contact': 'Kontakt',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Prywatność',
  'nav.terms': 'Warunki użytkowania',
  'contact.title': 'Kontakt',
  'contact.subtitle':
    'Wiadomość otworzy aplikację e-mail na adres {email}. Zwykle odpowiadamy w ciągu dwóch dni roboczych.',
  'contact.name': 'Imię i nazwisko',
  'contact.email': 'Adres e-mail',
  'contact.message': 'Wiadomość',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Otwórz e-mail',
  'contact.cancel': 'Anuluj',
  'contact.dragHint': 'Przeciągnij, aby przesunąć',
  'home.goDashboard': 'Przejdź do pulpitu',
};

export default customerPl;
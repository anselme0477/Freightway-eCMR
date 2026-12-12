import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerFr: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Accueil',
  'nav.contact': 'Nous contacter',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Confidentialité',
  'nav.terms': "Conditions d'utilisation",
  'contact.title': 'Nous contacter',
  'contact.subtitle':
    'Votre message ouvre votre application e-mail vers {email}. Nous répondons en général sous deux jours ouvrables.',
  'contact.name': 'Votre nom',
  'contact.email': 'Votre e-mail',
  'contact.message': 'Message',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Ouvrir l’e-mail',
  'contact.cancel': 'Annuler',
  'contact.dragHint': 'Glisser pour déplacer',
  'home.goDashboard': 'Aller au tableau de bord',
};

export default customerFr;
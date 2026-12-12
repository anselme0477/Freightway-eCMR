import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerIt: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Home',
  'nav.contact': 'Contattaci',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Privacy',
  'nav.terms': 'Termini di utilizzo',
  'contact.title': 'Contattaci',
  'contact.subtitle':
    'Il messaggio apre la app e-mail verso {email}. Rispondiamo di solito entro due giorni lavorativi.',
  'contact.name': 'Il tuo nome',
  'contact.email': 'La tua e-mail',
  'contact.message': 'Messaggio',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Apri e-mail',
  'contact.cancel': 'Annulla',
  'contact.dragHint': 'Trascina per spostare',
  'home.goDashboard': 'Vai alla dashboard',
};

export default customerIt;
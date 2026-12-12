import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerPt: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Início',
  'nav.contact': 'Contacto',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Privacidade',
  'nav.terms': 'Termos de utilização',
  'contact.title': 'Contacto',
  'contact.subtitle':
    'A mensagem abre a aplicação de e-mail para {email}. Respondemos normalmente em dois dias úteis.',
  'contact.name': 'O seu nome',
  'contact.email': 'O seu e-mail',
  'contact.message': 'Mensagem',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Abrir e-mail',
  'contact.cancel': 'Cancelar',
  'contact.dragHint': 'Arraste para mover',
  'home.goDashboard': 'Ir para o painel',
};

export default customerPt;
import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerEs: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Inicio',
  'nav.contact': 'Contacto',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Privacidad',
  'nav.terms': 'Condiciones de uso',
  'contact.title': 'Contacto',
  'contact.subtitle':
    'Su mensaje abre su aplicación de correo hacia {email}. Solemos responder en dos días laborables.',
  'contact.name': 'Su nombre',
  'contact.email': 'Su correo',
  'contact.message': 'Mensaje',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Abrir correo',
  'contact.cancel': 'Cancelar',
  'contact.dragHint': 'Arrastre para mover',
  'home.goDashboard': 'Ir al panel',
};

export default customerEs;
import type { Dict } from '../../locales/en';
import type { CustomerUiKey } from '../customerKeys';

const customerRu: Pick<Dict, CustomerUiKey> = {
  'nav.home': 'Главная',
  'nav.contact': 'Связаться с нами',
  'nav.faq': 'FAQ',
  'nav.privacy': 'Конфиденциальность',
  'nav.terms': 'Условия использования',
  'contact.title': 'Связаться с нами',
  'contact.subtitle':
    'Сообщение откроет почтовое приложение на {email}. Обычно отвечаем в течение двух рабочих дней.',
  'contact.name': 'Ваше имя',
  'contact.email': 'Ваш e-mail',
  'contact.message': 'Сообщение',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Открыть почту',
  'contact.cancel': 'Отмена',
  'contact.dragHint': 'Перетащите, чтобы переместить',
  'home.goDashboard': 'Перейти в панель',
};

export default customerRu;
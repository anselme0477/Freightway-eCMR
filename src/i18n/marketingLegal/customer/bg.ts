import type { Dict } from '../../locales/en';
import type { CustomerLandingKey, CustomerUiKey } from '../customerKeys';

const customerBg: Pick<Dict, CustomerUiKey | CustomerLandingKey> = {
  'nav.home': 'Начало',
  'nav.contact': 'Свържете се с нас',
  'nav.faq': 'ЧЗВ',
  'nav.privacy': 'Поверителност',
  'nav.terms': 'Условия за ползване',
  'contact.title': 'Свържете се с нас',
  'contact.subtitle':
    'Съобщението отваря имейл приложението към {email}. Обикновено отговаряме в рамките на два работни дни.',
  'contact.name': 'Вашето име',
  'contact.email': 'Вашият имейл',
  'contact.message': 'Съобщение',
  'contact.subjectPrefix': 'FreightWay — ',
  'contact.send': 'Отвори имейл',
  'contact.cancel': 'Отказ',
  'contact.dragHint': 'Плъзнете, за да преместите',
  'home.goDashboard': 'Към таблото',
  'landing.metaTitle': 'FreightWay — електронна CMR за европейски автомобилен превоз',
  'landing.metaDescription':
    'e-CMR за автопаркове в Европа: пробен период за диспечери, приложение за шофьори с код, възлагане на поръчки и одитна следа. Многоезично.',
  'landing.headline': 'Електронна CMR за европейски автомобилен превоз — диспечери и шофьори на едно място.',
  'landing.subhead':
    'FreightWay помага на превозвачи и диспечери да създават и възлагат CMR, да канят шофьори и да пазят одитна следа. Шофьорите се присъединяват с код от екипа и виждат активните поръчки на телефона.',
  'landing.bullet1': 'Безплатен пробен период — създайте фирмата, добавете шофьори, импортирайте списък.',
  'landing.bullet2': 'До пет активни поръчки на шофьор — потвърждение в края на смяната.',
  'landing.bullet3': 'За ЕС превоз — проследяване и проверка, многоезичен екип.',
  'landing.ctaTrial': 'Започнете пробен период',
  'landing.ctaSignIn': 'Вход',
  'landing.ctaDriver': 'Аз съм шофьор',
  'landing.driverHint': 'Нужна е покана от диспечера (имейл в списъка + код за присъединяване).',
  'landing.footerTrack': 'Проследяване на пратка',
  'landing.footerVerify': 'Проверка на PDF',
  'landing.footerContact': 'Контакт: {email}',
};

export default customerBg;
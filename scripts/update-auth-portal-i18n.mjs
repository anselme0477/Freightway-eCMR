import fs from 'fs';
import path from 'path';

const portalByLang = {
  de: {
    'auth.portal.title': 'Büro oder Fahrer',
    'auth.portal.subtitle': 'Anmeldeweg wählen — nicht Ihre Admin- oder Dispositionsrolle.',
    'auth.portal.company': 'Firmenbüro',
    'auth.portal.companyHint': 'Testversion, Anmeldung oder Arbeitsbereich für Admin und Disposition.',
    'auth.portal.driverHint': 'Anmelden, dann den Beitrittscode der Firma eingeben.',
    'auth.portal.switch': 'Büro / Fahrer wechseln',
    'auth.portal.idleTitle': 'Loslegen',
    'auth.portal.idleHint':
      'Testversion oder Büro-Anmeldung für den Firmenbereich. „Ich bin Fahrer“ für die App unterwegs.',
    'auth.portal.rolesAfterSignIn':
      'Admin- und Dispositionszugang vergibt Ihre Firma nach der Anmeldung unter Einstellungen → Team.',
    'auth.role.admin': 'Administrator',
    'auth.role.dispatch': 'Disposition',
  },
  fr: {
    'auth.portal.title': 'Bureau ou chauffeur',
    'auth.portal.subtitle': 'Choisissez comment vous connectez — pas votre rôle admin ou répartition.',
    'auth.portal.company': 'Bureau entreprise',
    'auth.portal.companyHint': 'Essai, connexion ou espace pour admins et répartition.',
    'auth.portal.driverHint': 'Connectez-vous, puis saisissez le code d’adhésion de l’entreprise.',
    'auth.portal.switch': 'Basculer bureau / chauffeur',
    'auth.portal.idleTitle': 'Commencer',
    'auth.portal.idleHint':
      'Essai gratuit ou connexion bureau pour l’espace entreprise. « Je suis chauffeur » pour la route.',
    'auth.portal.rolesAfterSignIn':
      'L’entreprise attribue l’accès admin et répartition dans Paramètres → Équipe après connexion.',
    'auth.role.admin': 'Administrateur',
    'auth.role.dispatch': 'Répartition',
  },
  nl: {
    'auth.portal.title': 'Kantoor of chauffeur',
    'auth.portal.subtitle': 'Kies hoe u inlogt — niet uw admin- of plannerrol.',
    'auth.portal.company': 'Bedrijfskantoor',
    'auth.portal.companyHint': 'Proef, inloggen of workspace voor admins en planners.',
    'auth.portal.driverHint': 'Log in en voer daarna de joincode van uw bedrijf in.',
    'auth.portal.switch': 'Wissel kantoor / chauffeur',
    'auth.portal.idleTitle': 'Aan de slag',
    'auth.portal.idleHint': 'Gratis proef of kantoor-login voor het bedrijf. « Ik ben chauffeur » voor onderweg.',
    'auth.portal.rolesAfterSignIn':
      'Uw bedrijf wijst admin- en plannertoegang toe via Instellingen → Team na het inloggen.',
    'auth.role.admin': 'Beheerder',
    'auth.role.dispatch': 'Planner',
  },
  es: {
    'auth.portal.title': 'Oficina o conductor',
    'auth.portal.subtitle': 'Elija cómo entra — no su rol de admin o tráfico.',
    'auth.portal.company': 'Oficina de la empresa',
    'auth.portal.companyHint': 'Prueba, acceso o espacio para admins y tráfico.',
    'auth.portal.driverHint': 'Entre y luego introduzca el código de su empresa.',
    'auth.portal.switch': 'Cambiar oficina / conductor',
    'auth.portal.idleTitle': 'Empezar',
    'auth.portal.idleHint': 'Prueba gratuita u oficina para el espacio de empresa. « Soy conductor » para la carretera.',
    'auth.portal.rolesAfterSignIn':
      'La empresa asigna acceso admin y tráfico en Ajustes → Equipo tras el acceso.',
    'auth.role.admin': 'Administrador',
    'auth.role.dispatch': 'Tráfico',
  },
  it: {
    'auth.portal.title': 'Ufficio o autista',
    'auth.portal.subtitle': 'Scegli come accedi — non il ruolo admin o traffico.',
    'auth.portal.company': 'Ufficio aziendale',
    'auth.portal.companyHint': 'Prova, accesso o workspace per admin e traffico.',
    'auth.portal.driverHint': 'Accedi, poi inserisci il codice dell’azienda.',
    'auth.portal.switch': 'Cambia ufficio / autista',
    'auth.portal.idleTitle': 'Inizia',
    'auth.portal.idleHint': 'Prova gratuita o accesso ufficio. « Sono autista » per la strada.',
    'auth.portal.rolesAfterSignIn':
      'L’azienda assegna admin e traffico in Impostazioni → Team dopo l’accesso.',
    'auth.role.admin': 'Amministratore',
    'auth.role.dispatch': 'Traffico',
  },
  pt: {
    'auth.portal.title': 'Escritório ou motorista',
    'auth.portal.subtitle': 'Escolha como entra — não o papel de admin ou tráfego.',
    'auth.portal.company': 'Escritório da empresa',
    'auth.portal.companyHint': 'Teste, entrada ou espaço para admins e tráfego.',
    'auth.portal.driverHint': 'Entre e depois introduza o código da empresa.',
    'auth.portal.switch': 'Alternar escritório / motorista',
    'auth.portal.idleTitle': 'Começar',
    'auth.portal.idleHint': 'Teste grátis ou escritório para a empresa. « Sou motorista » na estrada.',
    'auth.portal.rolesAfterSignIn':
      'A empresa atribui acesso admin e tráfego em Definições → Equipa após entrar.',
    'auth.role.admin': 'Administrador',
    'auth.role.dispatch': 'Tráfego',
  },
  pl: {
    'auth.portal.title': 'Biuro lub kierowca',
    'auth.portal.subtitle': 'Wybierz sposób logowania — nie rolę admina ani dyspozytora.',
    'auth.portal.company': 'Biuro firmy',
    'auth.portal.companyHint': 'Próba, logowanie lub przestrzeń dla adminów i dyspozytorów.',
    'auth.portal.driverHint': 'Zaloguj się, potem wpisz kod dołączenia od firmy.',
    'auth.portal.switch': 'Zmień biuro / kierowca',
    'auth.portal.idleTitle': 'Zacznij',
    'auth.portal.idleHint': 'Bezpłatna próba lub logowanie biurowe. « Jestem kierowcą » w trasie.',
    'auth.portal.rolesAfterSignIn':
      'Firma nadaje dostęp admin i dyspozytornia w Ustawienia → Zespół po logowaniu.',
    'auth.role.admin': 'Administrator',
    'auth.role.dispatch': 'Dyspozytornia',
  },
  ro: {
    'auth.portal.title': 'Birou sau șofer',
    'auth.portal.subtitle': 'Alegeți cum vă conectați — nu rolul de admin sau dispecer.',
    'auth.portal.company': 'Biroul companiei',
    'auth.portal.companyHint': 'Probă, autentificare sau spațiu pentru admini și dispeceri.',
    'auth.portal.driverHint': 'Conectați-vă, apoi introduceți codul de la companie.',
    'auth.portal.switch': 'Schimbă birou / șofer',
    'auth.portal.idleTitle': 'Începeți',
    'auth.portal.idleHint': 'Probă gratuită sau birou pentru companie. « Sunt șofer » pe drum.',
    'auth.portal.rolesAfterSignIn':
      'Compania atribuie acces admin și dispecerat în Setări → Echipă după autentificare.',
    'auth.role.admin': 'Administrator',
    'auth.role.dispatch': 'Dispecerat',
  },
  ru: {
    'auth.portal.title': 'Офис или водитель',
    'auth.portal.subtitle': 'Выберите способ входа — не роль админа или диспетчера.',
    'auth.portal.company': 'Офис компании',
    'auth.portal.companyHint': 'Пробный период, вход или пространство для админов и диспетчеров.',
    'auth.portal.driverHint': 'Войдите, затем введите код присоединения от компании.',
    'auth.portal.switch': 'Сменить офис / водитель',
    'auth.portal.idleTitle': 'Начать',
    'auth.portal.idleHint': 'Пробный период или вход в офис. « Я водитель » для рейсов.',
    'auth.portal.rolesAfterSignIn':
      'Компания назначает доступ админа и диспетчерской в Настройки → Команда после входа.',
    'auth.role.admin': 'Администратор',
    'auth.role.dispatch': 'Диспетчерская',
  },
  tr: {
    'auth.portal.title': 'Ofis veya şoför',
    'auth.portal.subtitle': 'Nasıl giriş yapacağınızı seçin — admin veya sevkiyat rolü değil.',
    'auth.portal.company': 'Şirket ofisi',
    'auth.portal.companyHint': 'Deneme, giriş veya admin ve sevkiyat için çalışma alanı.',
    'auth.portal.driverHint': 'Giriş yapın, ardından şirketin katılım kodunu girin.',
    'auth.portal.switch': 'Ofis / şoför değiştir',
    'auth.portal.idleTitle': 'Başlayın',
    'auth.portal.idleHint': 'Ücretsiz deneme veya ofis girişi. Yolda için « Şoförüm ».',
    'auth.portal.rolesAfterSignIn':
      'Şirket, girişten sonra Ayarlar → Ekip üzerinden admin ve sevkiyat erişimi verir.',
    'auth.role.admin': 'Yönetici',
    'auth.role.dispatch': 'Sevkiyat',
  },
  bg: {
    'auth.portal.title': 'Офис или шофьор',
    'auth.portal.subtitle': 'Изберете как влизате — не ролята админ или диспечер.',
    'auth.portal.company': 'Офис на фирмата',
    'auth.portal.companyHint': 'Пробен период, вход или пространство за админи и диспечери.',
    'auth.portal.driverHint': 'Влезте, после въведете кода от фирмата.',
    'auth.portal.switch': 'Смяна офис / шофьор',
    'auth.portal.idleTitle': 'Започнете',
    'auth.portal.idleHint': 'Безплатен пробен период или офис вход. « Аз съм шофьор » на път.',
    'auth.portal.rolesAfterSignIn':
      'Фирмата дава достъп админ и диспечер в Настройки → Екип след вход.',
    'auth.role.admin': 'Администратор',
    'auth.role.dispatch': 'Диспечер',
  },
};

const authPath = path.join(process.cwd(), 'src/i18n/authTranslations.ts');
let authSrc = fs.readFileSync(authPath, 'utf8');

for (const [lang, keys] of Object.entries(portalByLang)) {
  const blockRe = new RegExp(`(${lang}:\\s*\\{[\\s\\S]*?)(\\n\\s*\\},)`, 'm');
  const match = authSrc.match(blockRe);
  if (!match) {
    console.warn('no block', lang);
    continue;
  }
  let block = match[1];
  for (const [key, value] of Object.entries(keys)) {
    const keyRe = new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'[\\s\\S]*?',`, 'm');
    const keyReMulti = new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*\\n\\s*'[\\s\\S]*?',`, 'm');
    const escaped = value.replace(/'/g, "\\'");
    const line = `'${key}': '${escaped}',`;
    if (keyRe.test(block) || keyReMulti.test(block)) {
      block = block.replace(keyReMulti, line).replace(keyRe, line);
    } else {
      block += `\n    ${line}`;
    }
  }
  authSrc = authSrc.replace(match[0], `${block}${match[2]}`);
}

fs.writeFileSync(authPath, authSrc);

const localesDir = path.join(process.cwd(), 'src/i18n/locales');
const enPortal = fs.readFileSync(path.join(localesDir, 'en.ts'), 'utf8');
const extract = (key) => {
  const m = enPortal.match(new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'([\\s\\S]*?)',`));
  return m?.[1] ?? null;
};
const keys = [
  'landing.ctaSignIn',
  'landing.driverHint',
  'auth.portal.title',
  'auth.portal.subtitle',
  'auth.portal.company',
  'auth.portal.companyHint',
  'auth.portal.driverHint',
  'auth.portal.switch',
  'auth.portal.idleTitle',
  'auth.portal.idleHint',
  'auth.portal.rolesAfterSignIn',
];
const enValues = Object.fromEntries(keys.map((k) => [k, extract(k)]));

for (const file of fs.readdirSync(localesDir)) {
  if (!file.endsWith('.ts') || file === 'en.ts') continue;
  let t = fs.readFileSync(path.join(localesDir, file), 'utf8');
  for (const [key, value] of Object.entries(enValues)) {
    if (!value) continue;
    const keyRe = new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'[\\s\\S]*?',`);
    const line = `'${key}': '${value.replace(/'/g, "\\'")}',`;
    if (keyRe.test(t)) t = t.replace(keyRe, line);
    else t = t.replace(/^export const \w+ = \{\n/, (m) => `${m}  ${line}\n`);
  }
  fs.writeFileSync(path.join(localesDir, file), t);
}

console.log('Updated auth portal copy');
import type { Dict } from '../locales/en';
import bg from './bg';
import de from './de';
import es from './es';
import fr from './fr';
import it from './it';
import nl from './nl';
import pl from './pl';
import pt from './pt';
import ro from './ro';
import ru from './ru';
import tr from './tr';
import termsBg from './terms/bg';
import termsDe from './terms/de';
import termsEs from './terms/es';
import termsFr from './terms/fr';
import termsIt from './terms/it';
import termsNl from './terms/nl';
import termsPl from './terms/pl';
import termsPt from './terms/pt';
import termsRo from './terms/ro';
import termsRu from './terms/ru';
import termsTr from './terms/tr';
import customerBg from './customer/bg';
import customerDe from './customer/de';
import customerEs from './customer/es';
import customerFr from './customer/fr';
import customerIt from './customer/it';
import customerNl from './customer/nl';
import customerPl from './customer/pl';
import customerPt from './customer/pt';
import customerRo from './customer/ro';
import customerRu from './customer/ru';
import customerTr from './customer/tr';

function merge(...parts: Partial<Dict>[]): Partial<Dict> {
  return Object.assign({}, ...parts);
}

/** Native FAQ, privacy, terms, contact modal and nav/footer copy (en uses locale file). */
export const MARKETING_LEGAL_TRANSLATIONS: Partial<Record<string, Partial<Dict>>> = {
  bg: merge(bg, termsBg, customerBg),
  de: merge(de, termsDe, customerDe),
  es: merge(es, termsEs, customerEs),
  fr: merge(fr, termsFr, customerFr),
  it: merge(it, termsIt, customerIt),
  nl: merge(nl, termsNl, customerNl),
  pl: merge(pl, termsPl, customerPl),
  pt: merge(pt, termsPt, customerPt),
  ro: merge(ro, termsRo, customerRo),
  ru: merge(ru, termsRu, customerRu),
  tr: merge(tr, termsTr, customerTr),
};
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

function merge(a: Partial<Dict>, b: Partial<Dict>): Partial<Dict> {
  return { ...a, ...b };
}

/** Native FAQ, privacy and terms copy merged when user selects a language (en uses locale file). */
export const MARKETING_LEGAL_TRANSLATIONS: Partial<Record<string, Partial<Dict>>> = {
  bg: merge(bg, termsBg),
  de: merge(de, termsDe),
  es: merge(es, termsEs),
  fr: merge(fr, termsFr),
  it: merge(it, termsIt),
  nl: merge(nl, termsNl),
  pl: merge(pl, termsPl),
  pt: merge(pt, termsPt),
  ro: merge(ro, termsRo),
  ru: merge(ru, termsRu),
  tr: merge(tr, termsTr),
};
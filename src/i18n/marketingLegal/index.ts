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

/** Native FAQ + privacy copy merged when user selects a language (en uses locale file). */
export const MARKETING_LEGAL_TRANSLATIONS: Partial<Record<string, Partial<Dict>>> = {
  bg,
  de,
  es,
  fr,
  it,
  nl,
  pl,
  pt,
  ro,
  ru,
  tr,
};
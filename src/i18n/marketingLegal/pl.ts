import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const pl: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Często zadawane pytania',
  'faq.q1': 'Czym jest FreightWay CMR?',
  'faq.a1':
    'FreightWay to aplikacja webowa do e-CMR: dyspozytorzy tworzą i przypisują przesyłki, kierowcy zbierają podpisy i zdjęcia, a Państwo eksportują PDF z linkami track i verify do kontroli drogowych.',
  'faq.q2': 'Jak kierowcy dołączają do mojej firmy?',
  'faq.a2':
    'Właściciel lub dyspozytor dodaje e-mail kierowcy w Zespole i udostępnia kod dołączenia. Kierowca loguje się w portalu Kierowca i wpisuje kod raz.',
  'faq.q3': 'Czym są track i verify?',
  'faq.a3':
    'Track pokazuje ograniczony status przesyłki dla referencji lub kodu. Verify sprawdza, czy pobrany PDF nadal odpowiada odciskowi zapisanym przy eksporcie.',
  'faq.q4': 'Gdzie przechowywane są moje dane?',
  'faq.a4':
    'Dane operacyjne są w obszarze FreightWay (hostowany PostgreSQL). Zdjęcia korzystają z prywatnego stagingu RODO (czasowo ograniczone) we wszystkich planach; Pro i Enterprise mogą wysyłać eksporty na webhook HTTPS. PDF generujecie na swoich urządzeniach — przechowujemy odciski, nie pliki PDF. Ustawienia → Archiwum.',
  'faq.q5': 'Jak zmienić plan lub anulować?',
  'faq.a5':
    'Plany i rozliczenia w Ustawienia → Rozliczenia. Pomoc: admin@freightway.eu.',
  'faq.q6': 'Czy przechowujecie wszystkie CMR i zdjęcia przez lata?',
  'faq.a6':
    'Nie. FreightWay służy codziennej pracy i integralności, nie jako jedyne archiwum prawne 7–10 lat. Pobierajcie i archiwizujcie PDF, używajcie webhooka lub archiwum lokalnego od Pro+ i spełniajcie obowiązki przechowywania. Metadane i odciski SHA-256 mogą być przechowywane dłużej zgodnie z regulaminem.',
  'faq.q7': 'Jakiego rodzaju podpisy elektroniczne stosujecie?',
  'faq.a7':
    'Strony podpisują w aplikacji; podpis jest przy przesyłce. To dowód woli na platformie, nie automatycznie kwalifikowany podpis eIDAS, chyba że podłączycie kwalifikowanego dostawcę.',
  'faq.q8': 'Czy kierowcy mogą pracować przy słabym łączu?',
  'faq.a8':
    'Moduł kierowcy obsługuje kolejkę i synchronizację po powrocie sieci (Plus i wyżej, wersja próbna wliczona). Nadal powinni eksportować lub udostępniać PDF do kontroli.',
  'faq.q9': 'Co zmieniają plany subskrypcji?',
  'faq.a9':
    'Wszystkie: panel dyspozytora i trasy. Plus: portal kierowcy, zdjęcia szkód, sync offline, ESG. Pro: archiwum webhook, Google Calendar, eksport UBL e-mail itd. Enterprise: sygnalista, Peppol, import PDF, branding PDF. Limity i ceny w Ustawienia → Rozliczenia.',
  'faq.q10': 'Jak zacząć jako dyspozytor?',
  'faq.a10':
    'Zaloguj się, otwórz panel, utwórz lub przypisz przesyłkę. Udostępnij kod z Zespołu. Po odbiorze i dostawie zbierz podpisy, wyeksportuj PDF i użyj track lub verify w razie potrzeby.',
  'legal.privacy.title': 'Informacja o prywatności',
  'legal.privacy.updated':
    'Ostatnia aktualizacja: grudzień 2025. Wersja produktowa — skonsultuj z prawnikiem przed użyciem prawnym.',
  'legal.privacy.s1.title': 'Kim jesteśmy',
  'legal.privacy.s1.body':
    'FreightWay CMR jest dla przewoźników drogowych i dyspozytorów w UE. Prywatność: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Przetwarzane dane',
  'legal.privacy.s2.body':
    'Przetwarzamy konto, pola CMR/przesyłki, podpisy, zdarzenia GPS audytu, przesłane dokumenty i metadane rozliczeń. Publiczne track/verify pokazują tylko to, co dyspozytor zapieczętował do kontroli drogowej.',
  'legal.privacy.s3.title': 'Państwa prawa',
  'legal.privacy.s3.body':
    'Na mocy RODO mogą Państwo żądać dostępu, sprostowania, eksportu lub usunięcia danych. Napisz na admin@freightway.eu; odpowiemy w terminach ustawowych.',
};

export default pl;
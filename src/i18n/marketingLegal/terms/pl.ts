import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsPl: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Warunki użytkowania',
  'legal.terms.updated':
    'Warunki produktu zgodne z aplikacją FreightWay e-CMR. Nie stanowią porady prawnej — przed użyciem produkcyjnym skonsultuj z belgijskim prawnikiem.',
  'legal.terms.provider':
    'Data wejścia w życie: grudzień 2025 · Dostawca: [Podmiot prawny, np. Freightway BV], [Miasto], Belgia · Numer przedsiębiorstwa (KBO/BCE): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Zakres usługi i zgodność prawna (Belgia i UE)',
  'legal.terms.s1.body':
    'FreightWay e-CMR to usługa programowa do tworzenia, przypisywania, podpisywania, eksportu i weryfikacji elektronicznych list przewozowych (e-CMR) w transporcie drogowym. Wspiera procesy zgodne z cyfryzacją CMR (w tym Protokół dodatkowy z 2008 r. tam, gdzie ratyfikowany), praktyką e-CMR Beneluksu i celami eFTI UE (rozporządzenie (UE) 2020/1056), bez zastępowania własnej oceny prawnej.\n\nOdpowiadacie za potwierdzenie, że e-CMR (oraz publiczne linki track/verify) są akceptowane na każdej trasie, granicy i w umowie, oraz za papierowe CMR lub inne kopie zapasowe, gdy wymaga tego prawo lub kontrahent.',
  'legal.terms.s2.title': '2. Podpisy elektroniczne i integralność kryptograficzna',
  'legal.terms.s2.body':
    'Kierowcy i strony podpisują w aplikacji; podpisy są przy przesyłce. To dowód woli na platformie, nie automatycznie kwalifikowany podpis eIDAS, chyba że zintegrujecie kwalifikowanego dostawcę zaufania.\n\nPrzy eksporcie PDF usługa oblicza odcisk SHA-256 bajtów pliku i może go zapisać przy przesyłce. Pieczętowanie do kontroli drogowej, zdarzenia audytu i (jeśli włączone) kody weryfikacji wspierają integralność i śledzalność. Przesyłki niezmienne lub aktywowane ograniczają zmiany według reguł workspace. Korekty są w historii i audycie, bez cichego nadpisywania widoków drogowych.',
  'legal.terms.s3.title': '3. Hosting danych, retencja i minimalizacja (RODO)',
  'legal.terms.s3.body':
    'W przeciwieństwie do rejestru wyłącznie „zero storage”, FreightWay hostuje dane operacyjne: konto i najemcę, pola CMR, podpisy, audyt i GPS, które włączycie, rozliczenia i odciski kryptograficzne. Przetwarzanie używa PostgreSQL i magazynu obiektów w chmurze (hosting EOG w produkcji).\n\nZdjęcia kierowcy domyślnie w prywatnym stagingu RODO (zwykle 48 h, potem purge). PDF generujecie na urządzeniach; przechowujemy odciski SHA-256, nie pliki PDF. W Ustawienia → Archiwum klienci Professional i Enterprise mogą wysyłać eksport na webhook HTTPS lub regulować TTL stagingu. Kontrola dostępu (w tym RLS), szyfrowanie w tranzycie i minimalizacja (purge stagingu, ograniczone dane publiczne po pieczęci). SHA-256 nie odtwarza PDF; metadane do usunięcia lub TTL.',
  'legal.terms.s4.title': '4. Obowiązki użytkownika i archiwizacja ustawowa',
  'legal.terms.s4.body':
    'Wyłącznie odpowiadacie za poprawność danych transportowych, opisów towarów, wag, odniesień celnych i stron wprowadzanych przez użytkowników. Skonfigurujcie archiwum i retencję zgodnie z belgijskimi przepisami podatkowymi, rachunkowymi i transportowymi (w tym wieloletnia retencja), pobierajcie i archiwizujcie PDF, zapewnijcie dokumentację przy kontrolach (cyfrową lub papierową).\n\nChrońcie dane logowania, kody dołączenia i dostęp dyspozytora. Plany, okres próbny i rozliczenia w Ustawienia → Rozliczenia. Możemy zawiesić dostęp przy nadużyciu, ryzyku bezpieczeństwa lub braku płatności.',
  'legal.terms.s5.title': '5. Prywatność, bezpieczeństwo, prawo właściwe i odpowiedzialność',
  'legal.terms.s5.body':
    'Przetwarzamy dane osobowe (kierowcy, kontakty, podpisy, audyt lokalizacji) na podstawie RODO i belgijskiej ustawy z 30 lipca 2018 r. Zob. #privacy. Nie sprzedajemy danych. Ujawnienie partnerom przez produkt, podwykonawcom hostingu lub organom, gdy wymaga tego prawo (np. belgijska policja, urząd celny lub inspekcja mobilności).\n\nPrawo właściwe: prawo belgijskie. Spory podlegają wyłącznej właściwości sądu ds. przedsiębiorstw (Ondernemingsrechtbank / Tribunal de l\'entreprise) w [waszym okręgu sądowym, np. Antwerpia lub Turnhout], chyba że bezwzględnie obowiązują przepisy konsumenckie.\n\nUsługa świadczona z należytą starannością. O ile prawo na to pozwala, łączna odpowiedzialność ograniczona do opłat za ostatnie dwanaście miesięcy przed roszczeniem.',
};

export default termsPl;
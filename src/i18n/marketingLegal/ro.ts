import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const ro: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Întrebări frecvente',
  'faq.q1': 'Ce este FreightWay CMR?',
  'faq.a1':
    'FreightWay este o aplicație web pentru fluxuri e-CMR: dispecerii creează și alocă expedieri, șoferii captează semnături și fotografii, iar dumneavoastră exportați PDF cu linkuri track și verify pentru controale rutiere.',
  'faq.q2': 'Cum se alătură șoferii companiei mele?',
  'faq.a2':
    'Un proprietar sau dispecer adaugă e-mailul șoferului în Echipă și distribuie codul de înscriere. Șoferul se conectează în portalul Șofer și introduce codul o dată.',
  'faq.q3': 'Ce sunt track și verify?',
  'faq.a3':
    'Track arată un status limitat al expedierii pentru o referință sau cod. Verify verifică dacă un PDF descărcat corespunde amprentei salvate la export.',
  'faq.q4': 'Unde sunt stocate datele mele?',
  'faq.a4':
    'Datele operaționale sunt în spațiul FreightWay (PostgreSQL găzduit). Fotografiile folosesc staging GDPR privat (limitat în timp) la toate planurile; Pro și Enterprise pot trimite exporturi către webhook HTTPS. PDF-urile se generează pe dispozitivele dumneavoastră — stocăm amprente, nu fișierele PDF. Setări → Arhivă.',
  'faq.q5': 'Cum fac upgrade sau anulez?',
  'faq.a5':
    'Planuri și facturare la Setări → Facturare. Ajutor cont, confidențialitate sau tehnic: admin@freightway.eu.',
  'faq.q6': 'Păstrați toate CMR-urile și fotografiile ani la rând?',
  'faq.a6':
    'Nu. FreightWay este pentru operarea zilnică și integritate, nu ca singur arhiv legal 7–10 ani. Descărcați și salvați PDF-urile, folosiți webhook sau arhivă locală de la Pro+ și respectați obligațiile de păstrare. Metadatele și amprentele SHA-256 pot fi păstrate mai mult, conform termenilor.',
  'faq.q7': 'Ce tip de semnături electronice folosiți?',
  'faq.a7':
    'Părțile semnează în aplicație; semnătura este pe expediere. Este dovadă de intenție pe platformă, nu semnătură eIDAS calificată automat, decât dacă integrați un furnizor calificat.',
  'faq.q8': 'Pot șoferii lucra cu conexiune slabă?',
  'faq.a8':
    'Modulul șofer suportă coadă și sincronizare la revenirea rețelei (Plus și superior, inclus în probă). Trebuie totuși să exporte sau distribuie PDF pentru controale.',
  'faq.q9': 'Ce schimbă planurile de abonament?',
  'faq.a9':
    'Toate includ tabloul dispecer și curse. Plus: portal șofer, fotografii daune, sync offline, ESG. Pro: arhivă webhook, Google Calendar, export UBL e-mail etc. Enterprise: avertizor, Peppol, import PDF, branding PDF. Limite și prețuri la Setări → Facturare.',
  'faq.q10': 'Cum încep ca dispecer?',
  'faq.a10':
    'Conectați-vă, deschideți tabloul, creați sau alocați o expediere. Distribuiți codul din Echipă. După ridicare și livrare, colectați semnături, exportați PDF și folosiți track sau verify dacă e nevoie.',
  'legal.privacy.title': 'Notificare de confidențialitate',
  'legal.privacy.updated':
    'Ultima actualizare: decembrie 2025. Ciornă produs — cereți revizuire juridică înainte de utilizare legală.',
  'legal.privacy.s1.title': 'Cine suntem',
  'legal.privacy.s1.body':
    'FreightWay CMR este pentru transportatori rutieri și dispeceri în UE. Confidențialitate: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Date pe care le prelucrăm',
  'legal.privacy.s2.body':
    'Prelucrăm cont, câmpuri CMR/expediere, semnături, evenimente GPS de audit pe care le activați, documente încărcate și metadate de facturare. Track/verify public expun doar ce a sigilat dispecerul pentru control rutier.',
  'legal.privacy.s3.title': 'Drepturile dumneavoastră',
  'legal.privacy.s3.body':
    'Conform GDPR puteți solicita acces, rectificare, export sau ștergere. Scrieți la admin@freightway.eu; răspundem în termenele legale.',
};

export default ro;
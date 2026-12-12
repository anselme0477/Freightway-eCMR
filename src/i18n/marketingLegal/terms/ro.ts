import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsRo: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Termeni de utilizare',
  'legal.terms.updated':
    'Termeni de produs aliniați aplicației FreightWay e-CMR. Nu constituie consultanță juridică — revizuiți cu consilier belgian înainte de utilizare în producție.',
  'legal.terms.provider':
    'Data intrării în vigoare: decembrie 2025 · Furnizor: [Entitatea dvs. juridică, ex. Freightway BV], [Oraș], Belgia · Număr de întreprindere (KBO/BCE): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Domeniul serviciului și conformitatea legală (Belgia și UE)',
  'legal.terms.s1.body':
    'FreightWay e-CMR este un serviciu software pentru crearea, atribuirea, semnarea, exportul și verificarea notelor de expediție electronice (e-CMR) pentru transport rutier. Sprijină fluxuri conforme cu digitalizarea CMR (inclusiv Protocolul adițional din 2008 acolo unde este ratificat), practica e-CMR Benelux și obiectivele eFTI UE (Regulamentul (UE) 2020/1056), fără a înlocui evaluarea juridică proprie.\n\nSunteți responsabil să confirmați că un e-CMR (și linkurile publice track/verify) este acceptat pe fiecare rută, frontieră și contract, și să aveți CMR pe hârtie sau alte copii când legea sau partenerul o cere.',
  'legal.terms.s2.title': '2. Semnături electronice și integritate criptografică',
  'legal.terms.s2.body':
    'Șoferii și părțile semnează în aplicație; semnăturile sunt pe expediere. Este dovadă de intenție pe platformă, nu semnătură electronică calificată eIDAS automat, decât dacă implementați un furnizor calificat.\n\nLa export PDF serviciul calculează o amprentă SHA-256 a octeților fișierului și o poate stoca pe expediere. Sigilarea pentru control rutier, evenimentele de audit și (dacă este activat) codurile de verificare susțin integritatea și trasabilitatea. Expedierile imuabile sau activate limitează modificările conform regulilor spațiului de lucru. Amendamentele apar în istoric și audit, fără suprascriere tăcută a vederilor sigilate.',
  'legal.terms.s3.title': '3. Găzduire date, retenție și minimizare (GDPR)',
  'legal.terms.s3.body':
    'Spre deosebire de un registru doar „zero storage”, FreightWay găzduiește date operaționale: cont și tenant, câmpuri CMR, semnături, audit și GPS activate, facturare și amprente criptografice. Procesarea folosește PostgreSQL și stocare obiecte în cloud (găzduire SEE în producție).\n\nFotografiile șoferului folosesc implicit staging GDPR privat (de obicei 48 h, apoi purge). PDF-urile sunt generate pe dispozitivele dvs.; stocăm amprente SHA-256, nu fișierele PDF. În Setări → Arhivă, clienții Professional și Enterprise pot trimite exporturi către webhook HTTPS sau ajusta TTL staging. Controale de acces (incl. RLS), cifrare în tranzit și minimizare (purge staging, date publice limitate după sigilare). SHA-256 nu reconstruiește PDF; metadatele rămân până la ștergere sau TTL.',
  'legal.terms.s4.title': '4. Responsabilitățile utilizatorului și arhivarea legală',
  'legal.terms.s4.body':
    'Sunteți singurul responsabil pentru corectitudinea datelor de transport, descrierilor, greutăților, referințelor vamale și părților introduse de utilizatori. Configurați arhiva și retenția conform regulilor fiscale, contabile și de transport belgiene (inclusiv retenție pe ani), descărcați și salvați PDF, asigurați documentație validă la controale (digital sau hârtie).\n\nProtejați credențialele, codurile de aderare și accesul dispecerului. Planuri, probă și facturare în Setări → Facturare. Putem suspenda accesul la abuz, risc de securitate sau neplată.',
  'legal.terms.s5.title': '5. Confidențialitate, securitate, lege aplicabilă și răspundere',
  'legal.terms.s5.body':
    'Prelucrăm date personale (șoferi, contacte, semnături, audit locație) conform GDPR și legii belgiene din 30 iulie 2018. Vezi #privacy. Nu vindem datele dvs. Divulgarea către parteneri prin produs, subcontractanți sau autorități când legea o cere (ex. poliția belgiană, vamă sau inspecția mobilității).\n\nLege aplicabilă: drept belgian. Litigiile sunt de competența exclusivă a tribunalului întreprinderii (Ondernemingsrechtbank / Tribunal de l\'entreprise) din [districtul dvs. judiciar, ex. Anvers sau Turnhout], dacă normele imperative de consum nu prevăd altfel.\n\nServiciul este furnizat cu diligență rezonabilă. Exceptând unde legea interzice limitarea, răspunderea agregată este limitată la taxele plătite în cele douăsprezece luni anterioare cererii.',
};

export default termsRo;
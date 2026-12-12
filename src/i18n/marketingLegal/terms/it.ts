import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsIt: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Termini di utilizzo',
  'legal.terms.updated':
    'Termini di prodotto allineati all\'applicazione FreightWay e-CMR. Non costituiscono consulenza legale — far revisionare da consulente belga prima dell\'uso in produzione.',
  'legal.terms.provider':
    'Data di efficacia: dicembre 2025 · Fornitore: [Vostra entità legale, es. Freightway BV], [Città], Belgio · Numero di impresa (BCE/KBO): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Ambito del servizio e conformità legale (Belgio e UE)',
  'legal.terms.s1.body':
    'FreightWay e-CMR è un servizio software per creare, assegnare, firmare, esportare e verificare lettere di vettura elettroniche (e-CMR) per il trasporto su strada. Supporta flussi coerenti con la digitalizzazione della CMR (incluso il Protocollo aggiuntivo del 2008 dove ratificato), pratica e-CMR del Benelux e obiettivi eFTI UE (Regolamento (UE) 2020/1056), senza sostituire la vostra valutazione legale.\n\nSiete responsabili di verificare che un e-CMR (e link pubblici track/verify) sia accettato su ogni percorso, confine e contratto, e di avere CMR cartacee o altri backup quando richiesto.',
  'legal.terms.s2.title': '2. Firme elettroniche e integrità crittografica',
  'legal.terms.s2.body':
    'Autisti e parti firmano nell\'app; le firme sono sulla spedizione. È prova di intento sulla piattaforma, non firma elettronica qualificata eIDAS automatica salvo integrazione di un trust service qualificato.\n\nAll\'export PDF il servizio calcola un\'impronta SHA-256 dei byte del file e può conservarla sulla spedizione. Sigillatura per controllo stradale, audit e (se attivi) codici di verifica supportano integrità e tracciabilità. Spedizioni immutabili o attivate limitano le modifiche secondo le regole del workspace. Gli emendamenti compaiono in cronologia e audit senza sovrascrivere silenziosamente le viste sigillate.',
  'legal.terms.s3.title': '3. Hosting dati, conservazione e minimizzazione (GDPR)',
  'legal.terms.s3.body':
    'A differenza di un registro solo «zero storage», FreightWay ospita dati operativi: account e tenant, campi CMR, firme, audit e GPS che abilitate, fatturazione e impronte crittografiche. L\'elaborazione usa PostgreSQL e object storage nel nostro stack cloud (hosting SEE in produzione).\n\nLe foto autista usano staging GDPR privato per impostazione predefinita (tipicamente 48 ore, poi purge). I PDF sono generati sui vostri dispositivi; conserviamo impronte SHA-256, non i file PDF. In Impostazioni → Archivio, tenant Professional ed Enterprise possono inviare export a webhook HTTPS o regolare TTL staging. Controlli di accesso (incl. RLS), crittografia in transito e minimizzazione (purge staging, payload track pubblici limitati dopo sigillatura). SHA-256 non ricostruisce un PDF; i metadati restano fino a cancellazione o TTL.',
  'legal.terms.s4.title': '4. Responsabilità dell\'utente e archiviazione legale',
  'legal.terms.s4.body':
    'Siete unicamente responsabili dell\'esattezza di dati di trasporto, descrizioni, pesi, riferimenti doganali e anagrafiche inserite dagli utenti. Configurate archivio e conservazione secondo norme fiscali, contabili e di trasporto belghe (inclusa conservazione pluriennale), scaricate e backup PDF, e assicurate documentazione valida ai controlli (digitale o cartacea).\n\nProteggete credenziali, codici di adesione e accesso dispatcher. Piani, trial e fatturazione in Impostazioni → Fatturazione. Possiamo sospendere per abuso, rischio sicurezza o mancato pagamento.',
  'legal.terms.s5.title': '5. Privacy, sicurezza, legge applicabile e responsabilità',
  'legal.terms.s5.body':
    'Trattiamo dati personali (autisti, contatti, firme, audit posizione) secondo GDPR e legge belga del 30 luglio 2018. Vedi #privacy. Non vendiamo i vostri dati. Divulgazione a partner via prodotto, sub-responsabili o autorità quando richiesto dalla legge (es. polizia, dogane o ispezione mobilità belghe).\n\nLegge applicabile: diritto belga. Le controversie sono di competenza esclusiva del tribunale d\'impresa (Ondernemingsrechtbank / Tribunal de l\'entreprise) di [vostro distretto giudiziario, es. Anversa o Turnhout], salvo norme imperative a tutela dei consumatori.\n\nIl servizio è fornito con diligenza ragionevole. Salvo dove la legge vieta limitazioni, la responsabilità aggregata è limitata ai corrispettivi pagati nei dodici mesi precedenti il reclamo.',
};

export default termsIt;
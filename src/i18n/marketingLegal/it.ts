import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const it: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Domande frequenti',
  'faq.q1': "Che cos'è FreightWay CMR?",
  'faq.a1':
    'FreightWay è un\'app web per i flussi e-CMR: i dispatcher creano e assegnano spedizioni, gli autisti acquisiscono firme e foto, ed esportate PDF con link track e verify per controlli stradali.',
  'faq.q2': 'Come si uniscono gli autisti alla mia azienda?',
  'faq.a2':
    'Un titolare o dispatcher aggiunge l\'e-mail dell\'autista in Team e condivide il codice di accesso. L\'autista accede al portale Autista e inserisce il codice una volta.',
  'faq.q3': 'Cosa sono track e verify?',
  'faq.a3':
    'Track mostra uno stato limitato per riferimento o codice di verifica. Verify controlla che un PDF scaricato corrisponda ancora all\'impronta salvata in export.',
  'faq.q4': 'Dove sono conservati i miei dati?',
  'faq.a4':
    'I dati operativi sono nel workspace FreightWay (PostgreSQL ospitato). Le foto usano staging GDPR privato (a tempo) su tutti i piani; Pro ed Enterprise possono inviare export al webhook HTTPS. I PDF sono generati sui vostri dispositivi; conserviamo impronte, non i file PDF. Vedi Impostazioni → Archivio.',
  'faq.q5': 'Come cambio piano o disdico?',
  'faq.a5':
    'Piani e fatturazione in Impostazioni → Fatturazione. Aiuto account, privacy o tecnico: admin@freightway.eu.',
  'faq.q6': 'Conservate tutti i CMR e le foto per anni?',
  'faq.a6':
    'No. FreightWay serve per operatività e integrità, non come unico archivio legale 7–10 anni. Scaricate e archiviate i PDF, usate webhook o archivio locale da Pro+ e rispettate gli obbligi di conservazione. Metadati e impronte SHA-256 possono restare più a lungo come da termini.',
  'faq.q7': 'Che tipo di firme elettroniche usate?',
  'faq.a7':
    'Le parti firmano nell\'app; la firma è sul documento di trasporto. È prova di intento sulla piattaforma, non firma eIDAS qualificata automatica salvo integrazione di un trust service qualificato.',
  'faq.q8': 'Gli autisti possono lavorare con connessione scarsa?',
  'faq.a8':
    'Il modulo autista supporta coda e sync al ritorno della rete (Plus e superiori, prova inclusa). Devono comunque esportare o condividere PDF per i controlli.',
  'faq.q9': 'Cosa cambiano gli abbonamenti?',
  'faq.a9':
    'Tutti i piani: dashboard dispatcher e viaggi. Plus: portale autista, foto danni, sync offline, ESG. Pro: archivio webhook, Google Calendar, export UBL e-mail, ecc. Enterprise: whistleblowing, Peppol, import PDF ordini, branding PDF. Limiti e prezzi in Impostazioni → Fatturazione.',
  'faq.q10': 'Come inizio come dispatcher?',
  'faq.a10':
    'Accedi, apri la dashboard, crea o assegna una spedizione. Condividi il codice da Team. Dopo ritiro e consegna, raccogli firme, esporta il PDF e usa track o verify se serve.',
  'legal.privacy.title': 'Informativa sulla privacy',
  'legal.privacy.updated':
    'Ultimo aggiornamento: dicembre 2025. Bozza prodotto — fate revisione legale prima dell\'uso giuridico.',
  'legal.privacy.s1.title': 'Chi siamo',
  'legal.privacy.s1.body':
    'FreightWay CMR è per vettori stradali e dispatcher nell\'UE. Privacy: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Dati che trattiamo',
  'legal.privacy.s2.body':
    'Trattiamo account, campi CMR/spedizione, firme, eventi GPS di audit che attivate, documenti caricati e metadati di fatturazione. Track/verify pubblici mostrano solo ciò che il dispatcher ha sigillato per il controllo stradale.',
  'legal.privacy.s3.title': 'I vostri diritti',
  'legal.privacy.s3.body':
    'In base al GDPR potete chiedere accesso, rettifica, export o cancellazione. Scrivere a admin@freightway.eu; risponderemo nei termini di legge.',
};

export default it;
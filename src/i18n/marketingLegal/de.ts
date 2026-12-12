import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const de: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Häufig gestellte Fragen',
  'faq.q1': 'Was ist FreightWay CMR?',
  'faq.a1':
    'FreightWay ist eine Web-App für elektronische CMR-Abläufe: Disponenten erstellen und zuweisen Sendungen, Fahrer erfassen Unterschriften und Fotos, Sie exportieren PDFs mit Track- und Verify-Links für Straßenkontrollen.',
  'faq.q2': 'Wie treten Fahrer meinem Unternehmen bei?',
  'faq.a2':
    'Inhaber oder Disponent hinterlegen die Fahrer-E-Mail unter Team und teilen den Beitrittscode. Der Fahrer meldet sich im Fahrerportal an und gibt den Code einmal ein.',
  'faq.q3': 'Was sind Track und Verify?',
  'faq.a3':
    'Track zeigt einen begrenzten Sendungsstatus per Referenz oder Verifizierungscode. Verify prüft, ob ein heruntergeladenes PDF noch mit dem beim Export gespeicherten Fingerabdruck übereinstimmt.',
  'faq.q4': 'Wo werden meine Daten gespeichert?',
  'faq.a4':
    'Betriebsdaten liegen in Ihrem FreightWay-Arbeitsbereich (gehostetes PostgreSQL). Fahrerfotos nutzen standardmäßig private DSGVO-Staging-Speicherung (zeitlich begrenzt) in allen Plänen; Pro und Enterprise können Exporte an Ihren HTTPS-Webhook senden. PDFs werden auf Ihren Geräten erzeugt — wir speichern Fingerabdrücke, nicht Ihre PDF-Dateien. Siehe Einstellungen → Archiv.',
  'faq.q5': 'Wie upgrade oder kündige ich?',
  'faq.a5':
    'Pläne und Abrechnung unter Einstellungen → Abrechnung. Hilfe zu Konto, Datenschutz oder Technik: admin@freightway.eu.',
  'faq.q6': 'Speichern Sie alle meine CMR und Fotos jahrelang?',
  'faq.a6':
    'Nein. FreightWay dient dem Tagesgeschäft und der Integritätsprüfung, nicht als einzige 7–10-jährige Legalarchiv. Laden Sie PDFs herunter und sichern Sie sie, nutzen Sie Webhook oder lokales Archiv ab Pro+ und erfüllen Sie Ihre Aufbewahrungspflichten. Sendungsmetadaten und SHA-256-Fingerabdrücke können länger gespeichert werden, siehe AGB.',
  'faq.q7': 'Welche elektronischen Signaturen nutzen Sie?',
  'faq.a7':
    'Fahrer und Parteien signieren in der App; die Unterschrift wird am Sendungsdatensatz gespeichert. Das ist Nachweis des Willens auf der Plattform, keine automatisch qualifizierte eIDAS-Signatur, sofern Sie keinen qualifizierten Vertrauensdienst anbinden.',
  'faq.q8': 'Können Fahrer bei schlechter Verbindung arbeiten?',
  'faq.a8':
    'Das Fahrermodul unterstützt Warteschlangen und Sync bei wiederhergestellter Verbindung (Plus und höher, in der Testphase enthalten). Fahrer sollten dennoch PDFs exportieren oder teilen für Kontrollen.',
  'faq.q9': 'Was ändern die Abonnementpläne?',
  'faq.a9':
    'Alle Pläne: Disponenten-Dashboard und Fahrten. Plus: Fahrerportal, Schadenfotos, Offline-Sync, ESG. Pro: Webhook-Archiv, Google Kalender, UBL-E-Mail-Export u. a. Enterprise: Hinweisgeber, Peppol, PDF-Import, PDF-Branding. Limits und Preise unter Einstellungen → Abrechnung.',
  'faq.q10': 'Wie starte ich als Disponent?',
  'faq.a10':
    'Anmelden, Dashboard öffnen, Sendung erstellen oder zuweisen. Beitrittscode aus Team-Einstellungen teilen. Nach Abholung und Zustellung Unterschriften sammeln, PDF exportieren, Track- oder Verify-Links bei Bedarf nutzen.',
  'legal.privacy.title': 'Datenschutzhinweis',
  'legal.privacy.updated':
    'Stand: Dezember 2025. Produktentwurf — lassen Sie ihn vor rechtlicher Verwendung von Ihrem Rechtsberater prüfen.',
  'legal.privacy.s1.title': 'Wer wir sind',
  'legal.privacy.s1.body':
    'FreightWay CMR richtet sich an EU-Straßengüterverkehr und Disponenten. Datenschutzanfragen: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Welche Daten wir verarbeiten',
  'legal.privacy.s2.body':
    'Wir verarbeiten Kontodaten, CMR-/Sendungsfelder, Unterschriften, von Ihnen erfasste GPS-Audit-Ereignisse, hochgeladene Dokumente und Abrechnungsmetadaten. Öffentliches Track/Verify zeigt nur, was der Disponent für die Straßenansicht versiegelt hat.',
  'legal.privacy.s3.title': 'Ihre Rechte',
  'legal.privacy.s3.body':
    'Nach DSGVO können Sie Auskunft, Berichtigung, Export oder Löschung personenbezogener Daten verlangen. Schreiben Sie an admin@freightway.eu; wir antworten innerhalb der gesetzlichen Fristen.',
};

export default de;
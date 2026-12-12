import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsDe: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Nutzungsbedingungen',
  'legal.terms.updated':
    'Produktbedingungen abgestimmt auf die FreightWay-e-CMR-Anwendung. Keine Rechtsberatung — vor Produktiveinsatz belgischen Rechtsbeistand einbeziehen.',
  'legal.terms.provider':
    'Gültig ab: Dezember 2025 · Anbieter: [Ihre Rechtsperson, z. B. Freightway BV], [Stadt], Belgien · Unternehmensnummer (KBO/BCE): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Leistungsumfang und Rechtskonformität (Belgien & EU)',
  'legal.terms.s1.body':
    'FreightWay e-CMR ist ein Softwaredienst zum Erstellen, Zuweisen, Signieren, Exportieren und Verifizieren elektronischer Frachtbriefe (e-CMR) im Straßengüterverkehr. Er unterstützt Abläufe im Einklang mit der Digitalisierung des CMR-Übereinkommens (einschließlich des Zusatzprotokolls von 2008, wo ratifiziert), Benelux-e-CMR-Praxis und EU-eFTI-Zielen (Verordnung (EU) 2020/1056), ohne Ihre eigene Rechtsprüfung zu ersetzen.\n\nSie sind dafür verantwortlich zu prüfen, dass ein e-CMR (und öffentliche Track-/Verify-Links) auf jeder Strecke, Grenze und jedem Vertrag akzeptiert wird, und Papier-CMR oder andere Backups mitzuführen, wenn Recht oder Vertragspartner dies verlangen.',
  'legal.terms.s2.title': '2. Elektronische Signaturen und kryptografische Integrität',
  'legal.terms.s2.body':
    'Fahrer und Parteien signieren in der Anwendung mit erfassten Signaturen am Sendungsdatensatz. Das ist Nachweis des Willens auf der Plattform; keine automatisch qualifizierten eIDAS-Signaturen, sofern Ihre Organisation keinen qualifizierten Vertrauensdienst implementiert.\n\nBeim PDF-Export berechnet der Dienst einen SHA-256-Fingerabdruck der Dateibytes und kann ihn speichern. Versiegelung für Straßenkontrolle, Audit-Ereignisse und (falls aktiviert) Verifizierungscodes sichern Integrität und Nachvollziehbarkeit. Unveränderliche oder aktivierte Sendungen begrenzen Änderungen gemäß Ihren Workspace-Regeln. Änderungen erscheinen in Historie und Audit, ohne versiegelte Straßenansichten still zu überschreiben.',
  'legal.terms.s3.title': '3. Datenhosting, Aufbewahrung und Minimierung (DSGVO)',
  'legal.terms.s3.body':
    'Anders als ein reines „Zero-Storage“-Register hostet FreightWay Betriebsdaten: Konto und Mandant, CMR-Felder, Signaturen, von Ihnen aktivierte GPS-/Audit-Ereignisse, Abrechnung und kryptografische Fingerabdrücke. Die Verarbeitung nutzt PostgreSQL und Objektspeicher über unseren Cloud-Stack (EEA-Hosting in Produktion).\n\nFahrerfotos nutzen standardmäßig privates DSGVO-Staging (typisch 48 Stunden, dann automatische Löschung). PDFs werden auf Ihren Geräten erzeugt; wir speichern SHA-256-Fingerabdrücke, nicht Ihre PDF-Dateien. Unter Einstellungen → Archiv können Professional- und Enterprise-Mandanten Exporte an einen HTTPS-Webhook senden oder die Staging-TTL anpassen. Zugriffskontrollen (einschließlich RLS), Verschlüsselung in Transit und Datenminimierung (Staging-Purge, begrenzte öffentliche Track-Daten nach Versiegelung) gelten. SHA-256 lässt sich nicht zum PDF zurückrechnen; Sendungsmetadaten bleiben bis zur Löschung oder Ablauf der TTL.',
  'legal.terms.s4.title': '4. Pflichten der Nutzer und gesetzliche Archivierung',
  'legal.terms.s4.body':
    'Sie sind allein verantwortlich für die Richtigkeit von Transportdaten, Warenbeschreibungen, Gewichten, Zollangaben und Parteidaten Ihrer Nutzer. Archiv und Aufbewahrung müssen belgischen Steuer-, Buchführungs- und Transportregeln entsprechen (einschließlich mehrjähriger Aufbewahrung), PDFs herunterladen und sichern, und Fahrer müssen gültige Unterlagen bei Kontrollen vorlegen (digital oder Papier).\n\nZugangsdaten, Join-Codes und Dispatcher-Zugang schützen. Pläne, Tests und Abrechnung unter Einstellungen → Abrechnung. Wir können bei Missbrauch, Sicherheitsrisiko oder Zahlungsausfall sperren.',
  'legal.terms.s5.title': '5. Datenschutz, Sicherheit, anwendbares Recht und Haftung',
  'legal.terms.s5.body':
    'Personenbezogene Daten (z. B. Fahrer, Kontakte, Signaturen, Standort-Audit) verarbeiten wir nach DSGVO und belgischem Gesetz vom 30. Juli 2018. Siehe #privacy. Wir verkaufen Ihre Daten nicht. Weitergabe an Partner über das Produkt, Hosting-Unterauftragnehmer oder Behörden bei gesetzlicher Pflicht (z. B. belgische Polizei, Zoll, Mobilitätsinspektion) ist möglich.\n\nAnwendbares Recht: belgisches Recht. Streitigkeiten unterliegen der ausschließlichen Zuständigkeit des zuständigen Handelsgerichts (Ondernemingsrechtbank / Tribunal de l\'entreprise) von [Ihr Gerichtsbezirk, z. B. Antwerpen oder Turnhout], soweit zwingendes Verbraucherrecht nichts anderes vorsieht.\n\nDer Dienst wird mit angemessener Sorgfalt erbracht. Soweit gesetzlich zulässig, ist unsere Gesamthaftung auf die in den zwölf Monaten vor dem Anspruch gezahlten Entgelte begrenzt.',
};

export default termsDe;
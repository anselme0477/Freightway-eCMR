import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsNl: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Gebruiksvoorwaarden',
  'legal.terms.updated':
    'Productvoorwaarden afgestemd op de FreightWay e-CMR-applicatie. Geen juridisch advies — laat door Belgisch counsel beoordelen vóór productiegebruik.',
  'legal.terms.provider':
    'Ingangsdatum: december 2025 · Aanbieder: [Uw rechtspersoon, bijv. Freightway BV], [Stad], België · Ondernemingsnummer (KBO/BCE): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Dienstverlening en rechtmatigheid (België en EU)',
  'legal.terms.s1.body':
    'FreightWay e-CMR is een softwaredienst om elektronische vrachtbrieven (e-CMR) voor wegvervoer te maken, toe te wijzen, te ondertekenen, te exporteren en te verifiëren. Het ondersteunt workflows in lijn met digitalisering van het CMR-verdrag (waar geratificeerd het Aanvullend Protocol van 2008), Benelux e-CMR-praktijk en EU eFTI (Verordening (EU) 2020/1056), zonder uw eigen juridische beoordeling te vervangen.\n\nU bent verantwoordelijk om te bevestigen dat een e-CMR (en openbare track-/verify-links) op elke route, grens en in elk contract wordt aanvaard, en papieren CMR\'s of andere back-ups mee te voeren wanneer wet of contractpartij dat vereist.',
  'legal.terms.s2.title': '2. Elektronische handtekeningen en cryptografische integriteit',
  'legal.terms.s2.body':
    'Chauffeurs en partijen tekenen in de applicatie; handtekeningen worden bij de zending bewaard. Dat is bewijs van intentie op het platform, geen automatisch gekwalificeerde eIDAS-handtekening tenzij u een gekwalificeerde vertrouwensdienst implementeert.\n\nBij PDF-export berekent de dienst een SHA-256-vingerafdruk van de bestandsbytes en kan die op de zending opslaan. Verzegeling voor wegcontrole, auditgebeurtenissen en (indien ingeschakeld) verificatiecodes ondersteunen integriteit en traceerbaarheid. Onveranderlijke of geactiveerde zendingen beperken wijzigingen volgens uw workspace-regels. Wijzigingen verschijnen in historiek en audit in plaats van stille overschrijving van verzegelde weergaven.',
  'legal.terms.s3.title': '3. Gegevenshosting, bewaren en minimisering (AVG)',
  'legal.terms.s3.body':
    'In tegenstelling tot een uitsluitend „zero-storage”-register host FreightWay operationele gegevens: account en tenant, CMR-velden, handtekeningen, door u ingeschakelde GPS-/auditgebeurtenissen, facturatie en cryptografische vingerafdrukken. Verwerking gebruikt PostgreSQL en objectopslag via onze cloudstack (EEA-hosting in productie).\n\nChauffeursfoto\'s gebruiken standaard privé GDPR-staging (typisch 48 uur, daarna automatische purge). PDF\'s worden op uw apparaten gemaakt; wij slaan SHA-256-vingerafdrukken op, niet uw PDF-bestanden. Onder Instellingen → Archief kunnen Professional- en Enterprise-klanten exporten naar een HTTPS-webhook sturen of staging-TTL aanpassen. Toegangscontrole (inclusief RLS), versleuteling in transit en dataminimalisatie (staging-purge, beperkte publieke track-data na verzegeling) zijn van toepassing. SHA-256 is niet omkeerbaar naar PDF; zendingmetadata blijft tot verwijdering of verloop van TTL.',
  'legal.terms.s4.title': '4. Verantwoordelijkheden gebruiker en wettelijke archivering',
  'legal.terms.s4.body':
    'U bent uitsluitend verantwoordelijk voor de juistheid van transportgegevens, goederenbeschrijvingen, gewichten, douanereferenties en partijgegevens die uw gebruikers invoeren. Stel archief en bewaartermijnen in volgens Belgische fiscale, boekhoudkundige en transportregels (inclusief meerjarige bewaring waar van toepassing), download en back-up PDF\'s, en zorg dat chauffeurs geldige documentatie kunnen tonen bij controles (digitaal of papier).\n\nBescherm inloggegevens, join-codes en dispatcher-toegang. Abonnementen, proefperiodes en facturatie staan onder Instellingen → Facturatie. Wij kunnen toegang opschorten bij misbruik, beveiligingsrisico of wanbetaling.',
  'legal.terms.s5.title': '5. Privacy, beveiliging, toepasselijk recht en aansprakelijkheid',
  'legal.terms.s5.body':
    'Wij verwerken persoonsgegevens (bijv. chauffeurs, contacten, handtekeningen, locatie-audit) onder de EU-AVG en de Belgische wet van 30 juli 2018. Zie #privacy. Wij verkopen uw gegevens niet. Bekendmaking kan plaatsvinden aan partners via het product, aan subverwerkers of aan bevoegde autoriteiten wanneer de wet dit vereist (bijv. Belgische politie, douane of mobiliteitsinspectie).\n\nToepasselijk recht: Belgisch recht. Geschillen vallen onder de exclusieve bevoegdheid van de ondernemingsrechtbank (Ondernemingsrechtbank / Tribunal de l\'entreprise) van [uw gerechtelijk arrondissement, bijv. Antwerpen of Turnhout], tenzij dwingend consumentenrecht anders bepaalt.\n\nDe dienst wordt met redelijke zorg verleend. Voor zover wettelijk toegestaan is onze totale aansprakelijkheid beperkt tot de vergoeding betaald voor de dienst in de twaalf maanden vóór de claim.',
};

export default termsNl;
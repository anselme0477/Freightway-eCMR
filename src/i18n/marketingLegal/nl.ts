import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const nl: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Veelgestelde vragen',
  'faq.q1': 'Wat is FreightWay CMR?',
  'faq.a1':
    'FreightWay is een webapp voor elektronische CMR-workflows: planners maken zendingen aan en wijzen ze toe, chauffeurs leggen handtekeningen en foto’s vast, en u exporteert PDF’s met track- en verify-links voor wegcontroles.',
  'faq.q2': 'Hoe sluiten chauffeurs zich aan bij mijn bedrijf?',
  'faq.a2':
    'Een eigenaar of planner voegt het e-mailadres van de chauffeur toe in Team en deelt de joincode. De chauffeur logt in op het chauffeursportaal en voert de code één keer in.',
  'faq.q3': 'Wat zijn track en verify?',
  'faq.a3':
    'Track toont beperkte zendingstatus bij een referentie of verificatiecode. Verify controleert of een gedownload PDF nog overeenkomt met de vingerafdruk bij export.',
  'faq.q4': 'Waar worden mijn gegevens opgeslagen?',
  'faq.a4':
    'Operationele gegevens staan in uw FreightWay-omgeving (gehost PostgreSQL). Chauffeursfoto’s gebruiken standaard privé GDPR-staging (tijdgebonden) op alle plannen; Pro en Enterprise kunnen exports naar uw HTTPS-webhook sturen. PDF’s worden op uw apparaten gemaakt — wij slaan vingerafdrukken op, niet uw PDF-bestanden. Zie Instellingen → Archief.',
  'faq.q5': 'Hoe upgrade of zeg ik op?',
  'faq.a5':
    'Plannen en facturatie onder Instellingen → Facturatie. Hulp bij account, privacy of techniek: admin@freightway.eu.',
  'faq.q6': 'Bewaren jullie al mijn CMR’s en foto’s jarenlang?',
  'faq.a6':
    'Nee. FreightWay is bedoeld voor dagelijkse operatie en integriteitscontrole, niet als uw enige 7–10 jarige wettelijke archief. Download en backup PDF’s, gebruik webhook of lokaal archief vanaf Pro+, en volg uw bewaarplichten. Zendingmetadata en SHA-256-vingerafdrukken kunnen langer bewaard worden zoals in onze voorwaarden.',
  'faq.q7': 'Welk soort elektronische handtekeningen gebruiken jullie?',
  'faq.a7':
    'Partijen tekenen in de app; de handtekening wordt bij de zending bewaard. Dat is bewijs van intentie op het platform, geen automatisch gekwalificeerde eIDAS-handtekening tenzij u een gekwalificeerde trustdienst koppelt.',
  'faq.q8': 'Kunnen chauffeurs werken met slechte verbinding?',
  'faq.a8':
    'De chauffeursmodule ondersteunt wachtrij en sync bij terugkeer van verbinding (Plus en hoger, in proefperiode inbegrepen). Chauffeurs moeten nog steeds PDF’s exporteren of delen voor controles.',
  'faq.q9': 'Wat verandert er per abonnement?',
  'faq.a9':
    'Alle plannen: dispatcherdashboard en ritten. Plus: chauffeursportaal, schadefoto’s, offline sync, ESG. Pro: webhook-archief, Google Agenda, UBL-e-mailexport, enz. Enterprise: klokkenluidersysteem, Peppol, PDF-import, PDF-branding. Limieten en prijzen onder Instellingen → Facturatie.',
  'faq.q10': 'Hoe begin ik als planner?',
  'faq.a10':
    'Log in, open het dashboard, maak of wijs een zending toe. Deel de joincode via Team. Na ophalen en afleveren handtekeningen verzamelen, PDF exporteren, track of verify gebruiken indien nodig.',
  'legal.privacy.title': 'Privacyverklaring',
  'legal.privacy.updated':
    'Laatst bijgewerkt: december 2025. Productconcept — laat door uw jurist beoordelen vóór juridisch gebruik.',
  'legal.privacy.s1.title': 'Wie wij zijn',
  'legal.privacy.s1.body':
    'FreightWay CMR is bedoeld voor EU-wegbrengers en planners. Privacy: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Gegevens die we verwerken',
  'legal.privacy.s2.body':
    'We verwerken accountgegevens, CMR-/zendingvelden, handtekeningen, GPS-auditgebeurtenissen die u vastlegt, geüploade documenten en facturatiemetadata. Publieke track/verify tonen alleen wat de planner voor wegcontrole heeft verzegeld.',
  'legal.privacy.s3.title': 'Uw rechten',
  'legal.privacy.s3.body':
    'Onder de AVG kunt u inzage, correctie, export of verwijdering van persoonsgegevens vragen. Mail admin@freightway.eu; wij reageren binnen de wettelijke termijnen.',
};

export default nl;
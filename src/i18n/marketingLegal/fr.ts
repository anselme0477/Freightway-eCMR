import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const fr: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Questions fréquentes',
  'faq.q1': "Qu'est-ce que FreightWay CMR ?",
  'faq.a1':
    "FreightWay est une application web pour les flux e-CMR : les dispatcheurs créent et assignent les envois, les chauffeurs capturent signatures et photos, et vous exportez des PDF avec liens de suivi et de vérification pour les contrôles routiers.",
  'faq.q2': 'Comment les chauffeurs rejoignent-ils mon entreprise ?',
  'faq.a2':
    "Un propriétaire ou dispatcheur ajoute l'e-mail du chauffeur dans l'équipe et partage le code d'adhésion. Le chauffeur se connecte au portail Chauffeur et saisit le code une fois.",
  'faq.q3': 'Que sont le suivi (track) et la vérification (verify) ?',
  'faq.a3':
    "Le suivi affiche un statut limité pour une référence ou un code de vérification. La vérification contrôle qu'un PDF téléchargé correspond encore à l'empreinte enregistrée lors de l'export.",
  'faq.q4': 'Où sont stockées mes données ?',
  'faq.a4':
    "Les données opérationnelles sont dans votre espace FreightWay (PostgreSQL hébergé). Les photos passent par un stockage temporaire RGPD (durée limitée) sur tous les forfaits ; Pro et Enterprise peuvent envoyer les exports vers votre webhook HTTPS. Les PDF sont générés sur vos appareils — nous stockons les empreintes, pas vos fichiers PDF. Voir Réglages → Archivage.",
  'faq.q5': 'Comment changer de forfait ou annuler ?',
  'faq.a5':
    'Forfaits et facturation : Réglages → Facturation. Aide compte, confidentialité ou technique : admin@freightway.eu.',
  'faq.q6': 'Conservez-vous tous mes CMR et photos pendant des années ?',
  'faq.a6':
    "Non. FreightWay sert à l'exploitation quotidienne et à l'intégrité des documents, pas comme seule archive légale de 7 à 10 ans. Téléchargez et sauvegardez les PDF, utilisez le webhook ou l'archive locale en Pro+, et respectez vos obligations de conservation. Nous pouvons conserver métadonnées et empreintes SHA-256 plus longtemps, comme indiqué dans nos conditions.",
  'faq.q7': 'Quel type de signatures électroniques utilisez-vous ?',
  'faq.a7':
    "Les parties signent dans l'application ; la signature est enregistrée sur l'envoi. C'est une preuve d'intention sur la plateforme, pas automatiquement une signature électronique qualifiée eIDAS, sauf si vous intégrez un prestataire qualifié.",
  'faq.q8': 'Les chauffeurs peuvent-ils travailler avec une mauvaise connexion ?',
  'faq.a8':
    "Le module chauffeur prend en charge des envois en file d'attente et synchronisés au retour du réseau (Plus et plus, inclus à l'essai). Les chauffeurs doivent quand même exporter ou partager les PDF pour les contrôles.",
  'faq.q9': 'Que changent les abonnements ?',
  'faq.a9':
    "Tous les forfaits incluent le tableau de bord dispatcheur et les trajets. Plus débloque le portail chauffeur, photos de dommages, sync hors ligne et ESG. Pro ajoute archivage webhook, Google Calendar, export UBL par e-mail, etc. Enterprise ajoute lanceur d'alerte, Peppol, import PDF commande et personnalisation PDF. Limites et prix : Réglages → Facturation.",
  'faq.q10': 'Par où commencer en tant que dispatcheur ?',
  'faq.a10':
    "Connectez-vous, ouvrez le tableau de bord, créez ou assignez un envoi. Partagez le code d'adhésion depuis l'équipe. Après chargement et livraison, collectez les signatures, exportez le PDF et utilisez suivi ou vérification si besoin.",
  'legal.privacy.title': 'Notice de confidentialité',
  'legal.privacy.updated':
    "Dernière mise à jour : décembre 2025. Version produit — faites valider par votre conseil juridique avant usage juridique.",
  'legal.privacy.s1.title': 'Qui sommes-nous',
  'legal.privacy.s1.body':
    'FreightWay CMR est destiné aux transporteurs routiers et dispatcheurs en Europe. Demandes vie privée : admin@freightway.eu.',
  'legal.privacy.s2.title': 'Données traitées',
  'legal.privacy.s2.body':
    "Nous traitons les comptes, champs CMR/envoi, signatures, événements GPS d'audit que vous activez, documents téléversés et métadonnées de facturation. Le suivi/vérification public n'expose que ce que le dispatcheur a scellé pour la vue contrôle routier.",
  'legal.privacy.s3.title': 'Vos droits',
  'legal.privacy.s3.body':
    "Selon le RGPD, vous pouvez demander l'accès, la rectification, l'export ou l'effacement des données personnelles. Écrivez à admin@freightway.eu ; nous répondrons dans les délais légaux.",
};

export default fr;
/** Bilingual FR/EN labels for CMR boxes (PDF v2). */
export type CmrPdfBilingualLabel = { fr: string; en: string };

export const CMR_PDF_TITLE: CmrPdfBilingualLabel = {
  fr: 'Lettre de voiture — CMR',
  en: 'Consignment note — CMR',
};

export const CMR_PDF_SECTIONS = {
  transport: { fr: 'Transport', en: 'Transport' },
  parties: { fr: 'Parties contractantes', en: 'Contracting parties' },
  goods: { fr: 'Marchandises', en: 'Goods' },
  carriage: { fr: 'Transport et paiement', en: 'Carriage and payment' },
  signatures: { fr: 'Signatures', en: 'Signatures' },
  audit: { fr: 'Journal horodaté', en: 'Timestamp log' },
} as const satisfies Record<string, CmrPdfBilingualLabel>;

export const CMR_PDF_FIELDS: Record<string, CmrPdfBilingualLabel> = {
  reference: { fr: 'Référence', en: 'Reference' },
  officialNumber: { fr: 'N° CMR officiel', en: 'Official CMR no.' },
  status: { fr: 'Statut', en: 'Status' },
  truck: { fr: 'Immatriculation tracteur', en: 'Truck licence plate' },
  trailer: { fr: 'Immatriculation remorque', en: 'Trailer licence plate' },
  driver: { fr: 'Chauffeur', en: 'Driver' },
  box1: { fr: '1 Expéditeur', en: '1 Sender' },
  box2: { fr: '2 Destinataire', en: '2 Consignee' },
  box3: { fr: '3 Lieu de livraison', en: '3 Place of delivery' },
  box4: { fr: '4 Lieu et date de prise en charge', en: '4 Place and date of taking over' },
  box5: { fr: '5 Documents annexés', en: '5 Attached documents' },
  box6: { fr: '6 Marques et numéros', en: '6 Marks and numbers' },
  box7: { fr: '7 Nombre de colis', en: '7 Number of packages' },
  box8: { fr: '8 Mode d’emballage', en: '8 Method of packing' },
  box9: { fr: '9 Nature de la marchandise', en: '9 Nature of goods' },
  box10: { fr: '10 No statistique / HS', en: '10 Statistical no. / HS' },
  box11: { fr: '11 Poids brut (kg)', en: '11 Gross weight (kg)' },
  box12: { fr: '12 Volume (m³)', en: '12 Volume (m³)' },
  box13: { fr: '13 Instructions de l’expéditeur', en: '13 Sender instructions' },
  box14: { fr: '14 Paiement du transport', en: '14 Carriage payment' },
  box15: { fr: '15 Contre-remboursement', en: '15 Cash on delivery' },
  box16: { fr: '16 Transporteur', en: '16 Carrier' },
  box17: { fr: '17 Transporteurs successifs', en: '17 Successive carriers' },
  box18: { fr: '18 Réserves du transporteur', en: '18 Carrier reservations' },
  box19: { fr: '19 Conventions particulières', en: '19 Special agreements' },
  box20: { fr: '20 Clause CMR (chap. V art. 14)', en: '20 CMR Convention clause' },
  box21: { fr: '21 Établi à', en: '21 Established in' },
  adr: { fr: 'ADR — marchandises dangereuses', en: 'ADR — dangerous goods' },
  pallets: { fr: 'Échange europalettes', en: 'Europallet exchange' },
  location: { fr: 'Dernière position connue', en: 'Last known location' },
  received: { fr: 'Reçu le', en: 'Received' },
  approval: { fr: 'Approbation', en: 'Approval' },
  legalStatus: { fr: 'Statut juridique', en: 'Legal status' },
  documentHash: { fr: 'Empreinte document (SHA-256)', en: 'Document fingerprint (SHA-256)' },
  verificationCode: { fr: 'Code de vérification routière', en: 'Roadside verification code' },
  generated: { fr: 'Généré le', en: 'Generated' },
};

export function formatBilingualLabel(label: CmrPdfBilingualLabel): string {
  return `${label.fr} / ${label.en}`;
}
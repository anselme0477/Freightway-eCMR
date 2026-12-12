import { emptyLegalData } from './cmrLegal';
import type { EcmrOrder } from './types';

const DOCUMENT_POOL = [
  'https://images.pexels.com/photos/6169133/pexels-photo-6169133.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/6667676/pexels-photo-6667676.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/6169576/pexels-photo-6169576.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/7857567/pexels-photo-7857567.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/8696371/pexels-photo-8696371.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
];

export function pickMockDocument(seed: number): string {
  return DOCUMENT_POOL[Math.abs(seed) % DOCUMENT_POOL.length];
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function seedOrder(
  index: number,
  fields: Pick<EcmrOrder, 'referenceNumber' | 'truckLicensePlate' | 'trailerLicensePlate' | 'driverName' | 'status' | 'cargoDetails'>,
  minutes: number,
): EcmrOrder {
  const timestamp = minutesAgo(minutes);
  return {
    ...fields,
    id: `seed-ecmr-${index}`,
    officialCmrNumber: null,
    activatedAt: null,
    immutableAt: null,
    legalData: emptyLegalData(),
    timestamp,
    documentUrls: [pickMockDocument(index)],
    history: [{ status: fields.status, at: timestamp, source: 'driver' }],
    approvedAt: null,
    signatures: [],
    locationStamp: null,
    fieldNotes: [],
    sealedAt: null,
    roadsideVisibleUntil: null,
    sealExportHash: null,
    verificationCode: null,
    exportHashAt: null,
    createdByUserId: null,
  };
}

export const SEED_ORDERS: EcmrOrder[] = [
  seedOrder(
    0,
    {
      referenceNumber: 'ECMR-2026-00412',
      truckLicensePlate: 'BX-742-LK',
      trailerLicensePlate: 'TR-118-AB',
      driverName: 'Jan de Vries',
      status: 'In Transit',
      cargoDetails: 'Diesel EN 590, 24.000 l, ADR class 3',
    },
    95,
  ),
  seedOrder(
    1,
    {
      referenceNumber: 'ECMR-2026-00413',
      truckLicensePlate: 'GH-391-PQ',
      trailerLicensePlate: 'TR-204-CD',
      driverName: 'Pieter Jansen',
      status: 'Discrepancy',
      cargoDetails: 'Industrial solvents, 18.500 l, ADR class 3',
    },
    48,
  ),
  seedOrder(
    2,
    {
      referenceNumber: 'ECMR-2026-00414',
      truckLicensePlate: 'KR-508-TV',
      trailerLicensePlate: 'TR-331-EF',
      driverName: 'Ahmet Yilmaz',
      status: 'Loading',
      cargoDetails: 'Food-grade glycerine, 22.000 l',
    },
    22,
  ),
  seedOrder(
    3,
    {
      referenceNumber: 'ECMR-2026-00415',
      truckLicensePlate: 'LN-115-WZ',
      trailerLicensePlate: 'TR-472-GH',
      driverName: 'Marek Nowak',
      status: 'Completed',
      cargoDetails: 'Bio-ethanol, 26.000 l, ADR class 3',
    },
    260,
  ),
  seedOrder(
    4,
    {
      referenceNumber: 'ECMR-2026-00416',
      truckLicensePlate: 'SK-226-MN',
      trailerLicensePlate: 'TR-509-JK',
      driverName: 'Lukas Becker',
      status: 'Unloading',
      cargoDetails: 'Automotive coolant, 9.600 l, ADR class 6.1',
    },
    34,
  ),
  seedOrder(
    5,
    {
      referenceNumber: 'ECMR-2026-00417',
      truckLicensePlate: 'WX-764-RS',
      trailerLicensePlate: 'TR-613-LM',
      driverName: 'Anna Kowalczyk',
      status: 'Draft',
      cargoDetails: 'Rapeseed oil, 20.000 l',
    },
    12,
  ),
  seedOrder(
    6,
    {
      referenceNumber: 'ECMR-2026-00418',
      truckLicensePlate: 'DV-073-GT',
      trailerLicensePlate: 'TR-742-PQ',
      driverName: 'Sven Lindqvist',
      status: 'Completed',
      cargoDetails: 'Lubricating base oil, 21.400 l, ADR class 9',
    },
    410,
  ),
  seedOrder(
    7,
    {
      referenceNumber: 'ECMR-2026-00419',
      truckLicensePlate: 'MT-419-BV',
      trailerLicensePlate: 'TR-088-XY',
      driverName: 'Dimitar Petrov',
      status: 'In Transit',
      cargoDetails: 'Acetone, 16.200 l, ADR class 3',
    },
    140,
  ),
];

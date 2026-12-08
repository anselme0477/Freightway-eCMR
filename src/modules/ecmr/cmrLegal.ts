export type CmrParty = {
  name: string;
  address: string;
  country: string;
  vatEori: string;
  licensePermit: string;
};

export type CmrAdrBlock = {
  enabled: boolean;
  unNumber: string;
  adrClass: string;
  packingGroup: string;
  tunnelRestrictionCode: string;
};

export type CmrLegalData = {
  box1Sender: CmrParty;
  box2Consignee: CmrParty;
  box3PlaceOfDelivery: string;
  box4PlaceAndDateTakingOver: string;
  box5AttachedDocuments: string;
  box6SpecialMarks: string;
  box7PackageCount: string;
  box8PackingMethod: string;
  box9NatureOfGoods: string;
  box10HsCode: string;
  box11GrossWeightKg: string;
  box12VolumeM3: string;
  box13SenderInstructions: string;
  box14CarriagePayment: '' | 'carriage_paid' | 'carriage_forward';
  box15CashOnDelivery: string;
  box16Carrier: CmrParty;
  box17SuccessiveCarriers: string;
  box18CarrierReservations: string;
  box19SpecialAgreements: string;
  box20ConventionClause: boolean;
  box21EstablishedIn: string;
  adr: CmrAdrBlock;
  europalletsLoaded: string;
  europalletsUnloaded: string;
  europalletsExchanged: string;
  europalletsOpenBalance: string;
  clientReference: string;
  /** Optional planned route distance (km) for carbon reporting */
  routeDistanceKm: string;
};

export const EMPTY_PARTY: CmrParty = {
  name: '',
  address: '',
  country: '',
  vatEori: '',
  licensePermit: '',
};

export function emptyLegalData(): CmrLegalData {
  return {
    box1Sender: { ...EMPTY_PARTY },
    box2Consignee: { ...EMPTY_PARTY },
    box3PlaceOfDelivery: '',
    box4PlaceAndDateTakingOver: '',
    box5AttachedDocuments: '',
    box6SpecialMarks: '',
    box7PackageCount: '',
    box8PackingMethod: '',
    box9NatureOfGoods: '',
    box10HsCode: '',
    box11GrossWeightKg: '',
    box12VolumeM3: '',
    box13SenderInstructions: '',
    box14CarriagePayment: '',
    box15CashOnDelivery: '',
    box16Carrier: { ...EMPTY_PARTY },
    box17SuccessiveCarriers: '',
    box18CarrierReservations: '',
    box19SpecialAgreements: '',
    box20ConventionClause: true,
    box21EstablishedIn: '',
    adr: {
      enabled: false,
      unNumber: '',
      adrClass: '',
      packingGroup: '',
      tunnelRestrictionCode: '',
    },
    europalletsLoaded: '',
    europalletsUnloaded: '',
    europalletsExchanged: '',
    europalletsOpenBalance: '',
    clientReference: '',
    routeDistanceKm: '',
  };
}

export function parseLegalData(value: unknown): CmrLegalData {
  const base = emptyLegalData();
  if (typeof value !== 'object' || value === null) return base;
  const raw = value as Record<string, unknown>;

  const party = (key: string, fallback: CmrParty): CmrParty => {
    const p = raw[key];
    if (typeof p !== 'object' || p === null) return fallback;
    const o = p as Record<string, unknown>;
    return {
      name: typeof o.name === 'string' ? o.name : fallback.name,
      address: typeof o.address === 'string' ? o.address : fallback.address,
      country: typeof o.country === 'string' ? o.country : fallback.country,
      vatEori: typeof o.vatEori === 'string' ? o.vatEori : fallback.vatEori,
      licensePermit: typeof o.licensePermit === 'string' ? o.licensePermit : fallback.licensePermit,
    };
  };

  const str = (key: keyof CmrLegalData, fallback: string) =>
    typeof raw[key] === 'string' ? (raw[key] as string) : fallback;

  const adrRaw = raw.adr;
  const adr: CmrAdrBlock =
    typeof adrRaw === 'object' && adrRaw !== null
      ? {
          enabled: !!(adrRaw as CmrAdrBlock).enabled,
          unNumber: typeof (adrRaw as CmrAdrBlock).unNumber === 'string' ? (adrRaw as CmrAdrBlock).unNumber : '',
          adrClass: typeof (adrRaw as CmrAdrBlock).adrClass === 'string' ? (adrRaw as CmrAdrBlock).adrClass : '',
          packingGroup:
            typeof (adrRaw as CmrAdrBlock).packingGroup === 'string' ? (adrRaw as CmrAdrBlock).packingGroup : '',
          tunnelRestrictionCode:
            typeof (adrRaw as CmrAdrBlock).tunnelRestrictionCode === 'string'
              ? (adrRaw as CmrAdrBlock).tunnelRestrictionCode
              : '',
        }
      : base.adr;

  return {
    ...base,
    box1Sender: party('box1Sender', base.box1Sender),
    box2Consignee: party('box2Consignee', base.box2Consignee),
    box16Carrier: party('box16Carrier', base.box16Carrier),
    box3PlaceOfDelivery: str('box3PlaceOfDelivery', ''),
    box4PlaceAndDateTakingOver: str('box4PlaceAndDateTakingOver', ''),
    box5AttachedDocuments: str('box5AttachedDocuments', ''),
    box6SpecialMarks: str('box6SpecialMarks', ''),
    box7PackageCount: str('box7PackageCount', ''),
    box8PackingMethod: str('box8PackingMethod', ''),
    box9NatureOfGoods: str('box9NatureOfGoods', ''),
    box10HsCode: str('box10HsCode', ''),
    box11GrossWeightKg: str('box11GrossWeightKg', ''),
    box12VolumeM3: str('box12VolumeM3', ''),
    box13SenderInstructions: str('box13SenderInstructions', ''),
    box14CarriagePayment:
      raw.box14CarriagePayment === 'carriage_paid' || raw.box14CarriagePayment === 'carriage_forward'
        ? raw.box14CarriagePayment
        : '',
    box15CashOnDelivery: str('box15CashOnDelivery', ''),
    box17SuccessiveCarriers: str('box17SuccessiveCarriers', ''),
    box18CarrierReservations: str('box18CarrierReservations', ''),
    box19SpecialAgreements: str('box19SpecialAgreements', ''),
    box20ConventionClause: typeof raw.box20ConventionClause === 'boolean' ? raw.box20ConventionClause : true,
    box21EstablishedIn: str('box21EstablishedIn', ''),
    adr,
    europalletsLoaded: str('europalletsLoaded', ''),
    europalletsUnloaded: str('europalletsUnloaded', ''),
    europalletsExchanged: str('europalletsExchanged', ''),
    europalletsOpenBalance: str('europalletsOpenBalance', ''),
    clientReference: str('clientReference', ''),
    routeDistanceKm: str('routeDistanceKm', ''),
  };
}

export function syncLegalFromLegacyOrder(
  legal: CmrLegalData,
  cargoDetails: string,
  driverName: string,
): CmrLegalData {
  return {
    ...legal,
    box9NatureOfGoods: legal.box9NatureOfGoods || cargoDetails,
    box16Carrier: {
      ...legal.box16Carrier,
      name: legal.box16Carrier.name || driverName,
    },
  };
}
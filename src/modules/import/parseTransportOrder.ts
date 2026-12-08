import type { CmrLegalData } from '../ecmr/cmrLegal';
import { emptyLegalData } from '../ecmr/cmrLegal';

export type TransportOrderDraft = {
  referenceNumber?: string;
  truckLicensePlate?: string;
  trailerLicensePlate?: string;
  driverName?: string;
  cargoDetails?: string;
  legalPatch: Partial<CmrLegalData>;
};

function firstMatch(text: string, pattern: RegExp): string | undefined {
  const m = text.match(pattern);
  return m?.[1]?.trim();
}

function normalizePlateToken(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function parseTransportOrderText(text: string): TransportOrderDraft {
  const flat = text.replace(/\s+/g, ' ');
  const legal = emptyLegalData();
  const draft: TransportOrderDraft = { legalPatch: {} };

  const ref =
    firstMatch(flat, /(?:ref(?:erence)?|order|cmr|shipment)[:\s#]*([A-Z0-9][A-Z0-9./_-]{3,})/i) ??
    firstMatch(flat, /\b(LOAD-\d{4}-\d+)\b/i);
  if (ref) draft.referenceNumber = ref;

  const truck =
    firstMatch(flat, /(?:truck|tractor|plate|licen[cs]e)[:\s]*([A-Z0-9-]{5,12})/i) ??
    firstMatch(flat, /\b([1-9]-[A-Z]{3}-\d{3})\b/i);
  if (truck) draft.truckLicensePlate = normalizePlateToken(truck);

  const trailer = firstMatch(flat, /(?:trailer|semi)[:\s]*([A-Z0-9-]{5,12})/i);
  if (trailer) draft.trailerLicensePlate = normalizePlateToken(trailer);

  const driver = firstMatch(flat, /(?:driver|chauffeur|conducteur)[:\s]*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s.'-]{2,40})/i);
  if (driver) draft.driverName = driver.replace(/\s{2,}/g, ' ').trim();

  const gross = firstMatch(flat, /(?:gross|bruto|poids)[^\d]{0,12}(\d+[.,]?\d*)\s*kg/i);
  if (gross) {
    legal.box11GrossWeightKg = gross.replace(',', '.');
    draft.legalPatch.box11GrossWeightKg = legal.box11GrossWeightKg;
  }

  const volume = firstMatch(flat, /(?:volume|m³|m3)[:\s]*(\d+[.,]?\d*)/i);
  if (volume) {
    legal.box12VolumeM3 = volume.replace(',', '.');
    draft.legalPatch.box12VolumeM3 = legal.box12VolumeM3;
  }

  const packages = firstMatch(flat, /(?:packages|colli|pallets?)[:\s]*(\d+)/i);
  if (packages) {
    legal.box7PackageCount = packages;
    draft.legalPatch.box7PackageCount = packages;
  }

  const un = firstMatch(flat, /\bUN\s*(\d{4})\b/i);
  if (un) {
    legal.adr = { ...legal.adr, enabled: true, unNumber: un };
    draft.legalPatch.adr = legal.adr;
  }

  const clientRef = firstMatch(flat, /(?:client|customer)\s*ref(?:erence)?[:\s]*([A-Z0-9][A-Z0-9./_-]{2,})/i);
  if (clientRef) {
    legal.clientReference = clientRef;
    draft.legalPatch.clientReference = clientRef;
  }

  const senderBlock = firstMatch(flat, /(?:sender|expéditeur|afzender)[:\s]+(.{10,120}?)(?:consignee|recipient|delivery|$)/i);
  if (senderBlock) {
    legal.box1Sender = { ...legal.box1Sender, name: senderBlock.slice(0, 80) };
    draft.legalPatch.box1Sender = legal.box1Sender;
  }

  const delivery = firstMatch(flat, /(?:delivery|unload|destination)[:\s]+(.{8,100}?)(?:loading|pickup|weight|$)/i);
  if (delivery) {
    legal.box3PlaceOfDelivery = delivery.slice(0, 120);
    draft.legalPatch.box3PlaceOfDelivery = legal.box3PlaceOfDelivery;
  }

  const loading = firstMatch(flat, /(?:loading|pickup|take[\s-]?over)[:\s]+(.{8,100}?)(?:delivery|weight|$)/i);
  if (loading) {
    legal.box4PlaceAndDateTakingOver = loading.slice(0, 120);
    draft.legalPatch.box4PlaceAndDateTakingOver = legal.box4PlaceAndDateTakingOver;
  }

  const nature = firstMatch(flat, /(?:goods|nature|cargo|product)[:\s]+(.{6,80}?)(?:weight|gross|adr|$)/i);
  if (nature) {
    draft.cargoDetails = nature.slice(0, 200);
    legal.box9NatureOfGoods = nature.slice(0, 120);
    draft.legalPatch.box9NatureOfGoods = legal.box9NatureOfGoods;
  }

  return draft;
}
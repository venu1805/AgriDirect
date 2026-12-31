export type WeightUnit = 'kg' | 'quintal' | 'tonne';

const UNIT_FACTORS_TO_KG: Record<WeightUnit, number> = {
  kg: 1,
  quintal: 100,
  tonne: 1000,
};

export function toKg(quantity: number, unit: WeightUnit): number {
  const factor = UNIT_FACTORS_TO_KG[unit] ?? 1;
  return Number((quantity * factor).toFixed(2));
}

export function fromKg(quantityKg: number, unit: WeightUnit): number {
  const factor = UNIT_FACTORS_TO_KG[unit] ?? 1;
  return Number((quantityKg / factor).toFixed(3));
}

export function pricePerUnitFromKg(pricePerKg: number, unit: WeightUnit): number {
  const factor = UNIT_FACTORS_TO_KG[unit] ?? 1;
  return Number((pricePerKg * factor).toFixed(2));
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

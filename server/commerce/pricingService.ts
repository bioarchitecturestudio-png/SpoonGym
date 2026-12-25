export interface ServerPricingResult {
  quantity: number;
  serviceLevel: "CUSTOM" | "SMALL SERIES" | "PROFESSIONAL" | "INDUSTRIAL";
  baseDesignCost: number;
  customizationCost: number;
  materialCost: number;
  fabricationCost: number;
  finishingCost: number;
  packagingCost: number;
  estimatedDeliveryCost: number;
  volumeDiscountPercentage: number;
  volumeDiscountAmount: number;
  subtotal: number;
  estimatedTaxes: number;
  total: number;
  unitPrice: number;
  currency: string;
}

export function calculateServerPricing(
  parameters: {
    overallLength: number;
    maximumWidth: number;
    bowlDepth?: number;
    handleThickness?: number;
    curvature?: number;
    hasSlots?: boolean;
  },
  quantity: number,
  serviceLevel: "CUSTOM" | "SMALL SERIES" | "PROFESSIONAL" | "INDUSTRIAL",
  currency = "USD"
): ServerPricingResult {
  const overallLength = Math.max(50, Math.min(2500, parameters.overallLength || 210));
  const maximumWidth = Math.max(15, Math.min(400, parameters.maximumWidth || 44));
  const bowlDepth = Math.max(0, Math.min(150, parameters.bowlDepth || 8));
  const handleThickness = Math.max(4, Math.min(80, parameters.handleThickness || 12));
  const curvature = parameters.curvature || 0;
  const hasSlots = Boolean(parameters.hasSlots);

  // 1. Raw billet stock volume (cm3)
  const roughVolCm3 = (overallLength / 10) * (maximumWidth / 10) * ((handleThickness + bowlDepth) / 10);
  const timberVolumeCost = roughVolCm3 * 0.04; // Kiln-dried sustainably harvested hardwood stock

  // 2. Base fabrication & CNC toolpath milling time
  let baseFabUnit = 24 + overallLength * 0.04 + bowlDepth * 0.35;
  if (hasSlots) baseFabUnit += 8;
  if (curvature > 60) baseFabUnit += 5;

  // 3. Service Level multiplier
  let serviceMultiplier = 1.0;
  let finishingUnit = 12;
  let packagingUnit = 6;

  switch (serviceLevel) {
    case "CUSTOM":
      serviceMultiplier = 1.6;
      finishingUnit = 22; // Multi-step organic botanical oil + artisanal wax hand buff
      packagingUnit = 14; // Presentation heirloom wooden gift box
      break;
    case "SMALL SERIES":
      serviceMultiplier = 1.25;
      finishingUnit = 16;
      packagingUnit = 9;
      break;
    case "PROFESSIONAL":
      serviceMultiplier = 1.1;
      finishingUnit = 12; // NSF food-grade mineral oil immersion
      packagingUnit = 6;
      break;
    case "INDUSTRIAL":
      serviceMultiplier = 0.95;
      finishingUnit = 8; // Bulk vacuum saturation
      packagingUnit = 4; // Bulk palletized crate
      break;
  }

  // 4. Volume Discount Tier
  let discountPercent = 0;
  if (quantity >= 100) discountPercent = 40;
  else if (quantity >= 50) discountPercent = 32;
  else if (quantity >= 25) discountPercent = 24;
  else if (quantity >= 10) discountPercent = 16;
  else if (quantity >= 5) discountPercent = 10;

  const unitBase = 15;
  const unitCustomization = Math.round(18 * serviceMultiplier * 100) / 100;
  const unitMaterial = Math.max(8, Math.round(timberVolumeCost * 100) / 100);
  const unitFab = Math.round(baseFabUnit * serviceMultiplier * 100) / 100;
  const unitFinish = finishingUnit;
  const unitPackage = packagingUnit;

  const totalBase = Math.round(unitBase * quantity * 100) / 100;
  const totalCustomization = Math.round(unitCustomization * quantity * 100) / 100;
  const totalMaterial = Math.round(unitMaterial * quantity * 100) / 100;
  const totalFab = Math.round(unitFab * quantity * 100) / 100;
  const totalFinish = Math.round(unitFinish * quantity * 100) / 100;
  const totalPackage = Math.round(unitPackage * quantity * 100) / 100;

  const rawGrossTotal = totalBase + totalCustomization + totalMaterial + totalFab + totalFinish + totalPackage;
  const volumeDiscountAmount = Math.round(rawGrossTotal * (discountPercent / 100) * 100) / 100;
  const subtotal = Math.round((rawGrossTotal - volumeDiscountAmount) * 100) / 100;

  // Insured Freight
  let estimatedDeliveryCost = 18;
  if (overallLength > 800) estimatedDeliveryCost = 35;
  if (quantity > 20) estimatedDeliveryCost += Math.round(quantity * 0.8);

  const estimatedTaxes = Math.round((subtotal + estimatedDeliveryCost) * 0.08 * 100) / 100;
  const total = Math.round((subtotal + estimatedDeliveryCost + estimatedTaxes) * 100) / 100;
  const unitPrice = Math.round((total / quantity) * 100) / 100;

  return {
    quantity,
    serviceLevel,
    baseDesignCost: totalBase,
    customizationCost: totalCustomization,
    materialCost: totalMaterial,
    fabricationCost: totalFab,
    finishingCost: totalFinish,
    packagingCost: totalPackage,
    estimatedDeliveryCost,
    volumeDiscountPercentage: discountPercent,
    volumeDiscountAmount,
    subtotal,
    estimatedTaxes,
    total,
    unitPrice,
    currency,
  };
}

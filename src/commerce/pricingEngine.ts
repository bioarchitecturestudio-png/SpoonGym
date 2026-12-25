import { DesignParameters, PricingBreakdown, ServiceLevel } from "../types/design";

export function calculatePricing(
  params: DesignParameters,
  quantity: number,
  serviceLevel: ServiceLevel,
  currency = "USD"
): PricingBreakdown {
  const { overallLength, maximumWidth, bowlDepth, handleThickness, curvature, hasSlots } = params;

  // 1. Material solid volume calculation (cm3)
  const roughVolCm3 = (overallLength / 10) * (maximumWidth / 10) * (((handleThickness || 12) + (bowlDepth || 10)) / 10);
  const timberVolumeCost = (roughVolCm3 * 0.04); // ~$0.04 per cm3 of premium kiln-dried hardwood

  // 2. Base fabrication & CNC toolpath time cost
  let baseFabUnit = 24 + (overallLength * 0.04) + (bowlDepth * 0.35);
  if (hasSlots) baseFabUnit += 8;
  if (curvature > 60) baseFabUnit += 5;

  // 3. Service Level multiplier
  let serviceMultiplier = 1.0;
  let finishingUnit = 12;
  let packagingUnit = 6;

  switch (serviceLevel) {
    case "CUSTOM":
      serviceMultiplier = 1.6;
      finishingUnit = 22; // Multi-step organic oil + botanical wax hand buff
      packagingUnit = 14; // Presentation gift box with wax seal
      break;
    case "SMALL SERIES":
      serviceMultiplier = 1.25;
      finishingUnit = 16;
      packagingUnit = 9;
      break;
    case "PROFESSIONAL":
      serviceMultiplier = 1.1;
      finishingUnit = 12; // NSF food-safe oil dip
      packagingUnit = 6;
      break;
    case "INDUSTRIAL":
      serviceMultiplier = 0.95;
      finishingUnit = 8; // Bulk vacuum tank oil saturation
      packagingUnit = 4; // Bulk palletized crate
      break;
  }

  // 4. Quantity scale economics (Volume discount schedule)
  let discountPercent = 0;
  if (quantity >= 100) discountPercent = 40;
  else if (quantity >= 50) discountPercent = 32;
  else if (quantity >= 25) discountPercent = 24;
  else if (quantity >= 10) discountPercent = 16;
  else if (quantity >= 5) discountPercent = 10;

  const unitBase = 15;
  const unitCustomization = 18 * serviceMultiplier;
  const unitMaterial = Math.max(8, Math.round(timberVolumeCost * 100) / 100);
  const unitFab = Math.round(baseFabUnit * serviceMultiplier * 100) / 100;
  const unitFinish = finishingUnit;
  const unitPackage = packagingUnit;

  const totalBase = unitBase * quantity;
  const totalCustomization = unitCustomization * quantity;
  const totalMaterial = unitMaterial * quantity;
  const totalFab = unitFab * quantity;
  const totalFinish = unitFinish * quantity;
  const totalPackage = unitPackage * quantity;

  const rawUnitSum = unitBase + unitCustomization + unitMaterial + unitFab + unitFinish + unitPackage;
  const grossTotal = rawUnitSum * quantity;

  const volumeDiscountAmount = Math.round(grossTotal * (discountPercent / 100) * 100) / 100;
  const subtotal = Math.round((grossTotal - volumeDiscountAmount) * 100) / 100;

  // Delivery estimation (weight & span basis)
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

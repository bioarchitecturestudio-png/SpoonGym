import { FabricationCenter } from "../types/design";

export const FABRICATION_CENTERS: FabricationCenter[] = [
  {
    id: "fac_safker_coacalco",
    name: "SAFKER Soluciones",
    city: "Coacalco",
    state: "Estado de México",
    country: "Mexico",
    active: true,
    capabilities: [
      "Large-Format 3-Axis & 5-Axis CNC Milling",
      "Heavy-Duty Hardwood Utensil & Paddle Shaping",
      "Food-Grade Mineral Oil & Beeswax Vacuum Dip",
      "Laser Serial Etching & Custom Brand Marking",
      "Precision Symmetrical Profile Verification",
    ],
    materials: [
      "Hard Rock Maple",
      "American Black Walnut",
      "White Ash",
      "Mesquite",
      "White Oak",
      "Beech",
      "European Cherry",
    ],
    productCategories: [
      "BAKERY PADDLE",
      "CARNITAS PADDLE",
      "INDUSTRIAL UTENSIL",
      "BREWERY UTENSIL",
      "CLASSIC SPOON",
      "DEEP SPOON",
      "LADLE",
      "MOLE SPOON",
      "CUSTOM",
    ],
    serviceLevels: ["CUSTOM", "SMALL SERIES", "PROFESSIONAL", "INDUSTRIAL"],
    equipmentCapabilities: [
      "Large 1800mm x 1200mm CNC Gantry Mill",
      "4-Axis Rotary Carving Spindle",
      "Rotary Drum Finisher",
      "Controlled Humidity Timber Curing Kiln",
      "High-Precision Laser Scan Verification",
    ],
    finishingCapabilities: [
      "Pure Tung Oil Immersion",
      "Food-Safe Organic Beeswax Buff",
      "High-Temp NSF Culinary Wax",
      "Bevelled Edge Relief",
      "Micro-Chamfered Handle Edges",
    ],
    maximumDimensions: {
      lengthMm: 1800,
      widthMm: 450,
      thicknessMm: 75,
    },
    minimumDimensions: {
      lengthMm: 100,
      widthMm: 20,
    },
    capacityProfile: "Industrial",
    availabilityStatus: "Available",
    deliveryZones: ["Mexico National", "North America Express", "International Freight"],
    contact: {
      email: "contacto@safker.com.mx",
      phone: "+52 55 5874 9000",
      leadContact: "Ing. Alejandro Morales — Production Director",
    },
    publicDescription: "Specialized precision digital fabrication atelier with heavy-duty large-format CNC capability for commercial utensils, bakery paddles, culinary cauldrons, and custom series production.",
    highlights: [
      "Exclusive base fabrication partner for custom utensil quoting and CNC manufacturing",
      "Full envelope support: from 100mm dessert spoons to 1800mm commercial paddles",
      "Specialized food-safe vacuum oil impregnation facility",
      "Turnaround: 3-5 business days for prototypes, 7-10 for series",
    ],
  },
];

export function getFacilityById(id?: string): FabricationCenter {
  return FABRICATION_CENTERS[0];
}


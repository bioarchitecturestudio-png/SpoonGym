import { HolePerforationItem, Point2D } from "../types/design";
import {
  calculatePolygonFillets,
  generateCenteredRectangle,
  generateRegularPolygon,
  generateSlotPolygon,
  sampleFilletedPolygon,
} from "./fillet";

export interface EvaluatedPerforationInstance {
  id: string;
  name: string;
  center: Point2D;
  rawVertices: Point2D[];
  svgPath: string;
  filletRadius: number;
}

/**
 * Generates all instances (with patterns and CAD fillets) for a perforation configuration
 */
export function evaluatePerforationItem(
  item: HolePerforationItem
): EvaluatedPerforationInstance[] {
  if (!item.enabled) return [];

  const centers: Point2D[] = [];
  const count = Math.max(1, item.patternCount || 1);
  const spacing = item.patternSpacing || 15;

  if (item.pattern === "single") {
    centers.push({ ...item.center });
  } else if (item.pattern === "linear_x") {
    const totalSpan = (count - 1) * spacing;
    const startX = item.center.x - totalSpan / 2;
    for (let i = 0; i < count; i++) {
      centers.push({
        x: startX + i * spacing,
        y: item.center.y,
      });
    }
  } else if (item.pattern === "linear_y") {
    const totalSpan = (count - 1) * spacing;
    const startY = item.center.y - totalSpan / 2;
    for (let i = 0; i < count; i++) {
      centers.push({
        x: item.center.x,
        y: startY + i * spacing,
      });
    }
  } else if (item.pattern === "grid") {
    const rows = Math.max(1, Math.round(Math.sqrt(count)));
    const cols = Math.ceil(count / rows);
    const startX = item.center.x - ((cols - 1) * spacing) / 2;
    const startY = item.center.y - ((rows - 1) * spacing) / 2;

    let placed = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (placed >= count) break;
        centers.push({
          x: startX + c * spacing,
          y: startY + r * spacing,
        });
        placed++;
      }
    }
  } else if (item.pattern === "radial") {
    const radialRadius = spacing;
    const step = (2 * Math.PI) / count;
    for (let i = 0; i < count; i++) {
      const angle = i * step;
      centers.push({
        x: item.center.x + radialRadius * Math.cos(angle),
        y: item.center.y + radialRadius * Math.sin(angle),
      });
    }
  }

  const results: EvaluatedPerforationInstance[] = [];

  centers.forEach((center, idx) => {
    let rawVertices: Point2D[] = [];

    if (item.shapeType === "regular_polygon") {
      rawVertices = generateRegularPolygon(
        center,
        item.sides || 6,
        item.radius || 8,
        item.rotationDeg || 0
      );
    } else if (item.shapeType === "slot") {
      rawVertices = generateSlotPolygon(
        center,
        item.width || 24,
        item.height || 6,
        item.rotationDeg || 0
      );
    } else if (item.shapeType === "rectangle") {
      rawVertices = generateCenteredRectangle(
        center,
        item.width || 14,
        item.height || 14,
        item.rotationDeg || 0
      );
    } else if (item.shapeType === "circle") {
      rawVertices = generateRegularPolygon(center, 24, item.radius || 6, 0);
    } else if (item.shapeType === "custom_polyline") {
      const basePts =
        item.customVertices && item.customVertices.length >= 3
          ? item.customVertices
          : [
              { x: -10, y: -8 },
              { x: 10, y: -8 },
              { x: 14, y: 0 },
              { x: 10, y: 8 },
              { x: -10, y: 8 },
              { x: -14, y: 0 },
            ];
      const rotRad = ((item.rotationDeg || 0) * Math.PI) / 180;
      const cos = Math.cos(rotRad);
      const sin = Math.sin(rotRad);

      rawVertices = basePts.map((p) => ({
        x: center.x + p.x * cos - p.y * sin,
        y: center.y + p.x * sin + p.y * cos,
      }));
    }

    const { svgPath } = calculatePolygonFillets(
      rawVertices,
      item.filletRadius || 0,
      item.perVertexFillets,
      true
    );

    results.push({
      id: `${item.id}_inst_${idx}`,
      name: `${item.name} #${idx + 1}`,
      center,
      rawVertices,
      svgPath,
      filletRadius: item.filletRadius || 0,
    });
  });

  return results;
}

/**
 * Evaluates all enabled custom perforations in design parameters
 */
export function evaluateAllPerforations(
  perforations?: HolePerforationItem[]
): EvaluatedPerforationInstance[] {
  if (!perforations || perforations.length === 0) return [];
  const all: EvaluatedPerforationInstance[] = [];
  for (const item of perforations) {
    all.push(...evaluatePerforationItem(item));
  }
  return all;
}

/**
 * Standard perforation presets (Brewing paddle slots, Honeycomb aerator, Colander strainer, etc.)
 */
export const PERFORATION_PRESETS: {
  id: string;
  name: string;
  tagline: string;
  createConfig: (bowlLength: number, bowlWidth: number) => HolePerforationItem;
}[] = [
  {
    id: "preset_brew_3slot",
    name: "Brewmaster 3-Slot Hydrodynamic Array",
    tagline: "Classic filleted slots for mashing grain and beer wort aeration",
    createConfig: (bowlLength, bowlWidth) => ({
      id: `perf_brew_${Date.now()}`,
      name: "Brewing Mash Slots",
      shapeType: "slot",
      center: { x: Math.round(bowlLength * 0.5), y: 0 },
      radius: 12,
      width: Math.round(Math.min(30, bowlLength * 0.18)),
      height: Math.round(Math.min(50, bowlWidth * 0.45)),
      sides: 4,
      rotationDeg: 90,
      filletRadius: 3.5,
      pattern: "linear_x",
      patternCount: 3,
      patternSpacing: Math.round(bowlLength * 0.22),
      enabled: true,
    }),
  },
  {
    id: "preset_hex_aerator",
    name: "Honeycomb Wort Aeration Matrix",
    tagline: "Filleted hexagonal lattice for maximum fluid shear and clump dispersion",
    createConfig: (bowlLength, bowlWidth) => ({
      id: `perf_hex_${Date.now()}`,
      name: "Hex Wort Aerator",
      shapeType: "regular_polygon",
      center: { x: Math.round(bowlLength * 0.52), y: 0 },
      radius: Math.round(Math.min(10, bowlWidth * 0.14)),
      width: 16,
      height: 16,
      sides: 6,
      rotationDeg: 30,
      filletRadius: 2.5,
      pattern: "linear_x",
      patternCount: 4,
      patternSpacing: Math.round(Math.min(22, bowlLength * 0.18)),
      enabled: true,
    }),
  },
  {
    id: "preset_colander_drain",
    name: "Colander Rapid-Drain Lattice",
    tagline: "Filleted diamond apertures for skimming broth and blanching vegetables",
    createConfig: (bowlLength, bowlWidth) => ({
      id: `perf_colander_${Date.now()}`,
      name: "Colander Drain Grid",
      shapeType: "regular_polygon",
      center: { x: Math.round(bowlLength * 0.5), y: 0 },
      radius: Math.round(Math.min(8, bowlWidth * 0.12)),
      width: 12,
      height: 12,
      sides: 4,
      rotationDeg: 45,
      filletRadius: 2.0,
      pattern: "grid",
      patternCount: 6,
      patternSpacing: Math.round(Math.min(16, bowlWidth * 0.24)),
      enabled: true,
    }),
  },
  {
    id: "preset_honey_dipper",
    name: "Viscous Honey / Syrup Flow Ports",
    tagline: "Rounded elongated slots calibrated for viscous fluids and syrups",
    createConfig: (bowlLength, bowlWidth) => ({
      id: `perf_honey_${Date.now()}`,
      name: "Honey Flow Slots",
      shapeType: "slot",
      center: { x: Math.round(bowlLength * 0.52), y: 0 },
      radius: 10,
      width: Math.round(Math.min(36, bowlLength * 0.22)),
      height: Math.round(Math.min(7, bowlWidth * 0.16)),
      sides: 4,
      rotationDeg: 0,
      filletRadius: 3.5,
      pattern: "linear_y",
      patternCount: 3,
      patternSpacing: Math.round(Math.min(14, bowlWidth * 0.22)),
      enabled: true,
    }),
  },
  {
    id: "preset_single_center_hole",
    name: "Single Calibrated Tasting / Vent Aperture",
    tagline: "Single central filleted perforation for sauce portioning and reduction tasting",
    createConfig: (bowlLength, bowlWidth) => ({
      id: `perf_center_${Date.now()}`,
      name: "Center Vent Hole",
      shapeType: "regular_polygon",
      center: { x: Math.round(bowlLength * 0.5), y: 0 },
      radius: Math.round(Math.min(14, bowlWidth * 0.22)),
      width: 20,
      height: 20,
      sides: 8,
      rotationDeg: 22.5,
      filletRadius: 4.0,
      pattern: "single",
      patternCount: 1,
      patternSpacing: 0,
      enabled: true,
    }),
  },
];

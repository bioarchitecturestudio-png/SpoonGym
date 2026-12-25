import { DesignParameters, DimensionItem, GeometryPath, Point2D, UnitType } from "../types/design";
import { calculatePathBoundingBox } from "../geometry/bezier";

export const MM_TO_INCH = 0.0393701;
export const INCH_TO_MM = 25.4;

export function convertMmToUnit(valMm: number, unit: UnitType): number {
  if (unit === "in") {
    return valMm * MM_TO_INCH;
  }
  return valMm;
}

export function convertUnitToMm(val: number, unit: UnitType): number {
  if (unit === "in") {
    return val * INCH_TO_MM;
  }
  return val;
}

export function formatDimension(valMm: number, unit: UnitType, includeUnit = true): string {
  if (unit === "in") {
    const inches = valMm * MM_TO_INCH;
    return `${inches.toFixed(2)}${includeUnit ? ' "' : ''}`;
  }
  return `${Math.round(valMm)}${includeUnit ? " mm" : ""}`;
}

/**
 * Computes automatic engineering dimensions from top and front geometry
 */
export function generateAutoDimensions(
  params: DesignParameters,
  topGeometry: GeometryPath,
  frontGeometry: GeometryPath
): DimensionItem[] {
  const topBbox = calculatePathBoundingBox(topGeometry);
  const frontBbox = calculatePathBoundingBox(frontGeometry);

  const halfWidth = topBbox.width / 2;
  const overallL = topBbox.length || params.overallLength;
  const maxW = topBbox.width || params.maximumWidth;
  const bowlL = params.bowlLength;
  const bowlW = params.bowlWidth || maxW;
  const bowlD = params.bowlDepth;
  const handleL = params.handleLength || (overallL - bowlL);
  const neckW = params.neckWidth;

  const dims: DimensionItem[] = [
    // 1. Overall Length Dimension (Placed below utensil along X axis)
    {
      id: "dim_overall_length",
      type: "overall",
      label: "Overall Length",
      valueMm: overallL,
      startPoint: { x: 0, y: -halfWidth - 25 },
      endPoint: { x: overallL, y: -halfWidth - 25 },
      offset: 25,
      isAuto: true,
    },
    // 2. Maximum Width Dimension (Placed across the widest section of the bowl)
    {
      id: "dim_max_width",
      type: "vertical",
      label: "Max Width",
      valueMm: maxW,
      startPoint: { x: bowlL * 0.45, y: -bowlW / 2 },
      endPoint: { x: bowlL * 0.45, y: bowlW / 2 },
      offset: 15,
      isAuto: true,
    },
    // 3. Bowl Length Dimension (Placed above the bowl)
    {
      id: "dim_bowl_length",
      type: "horizontal",
      label: "Bowl Length",
      valueMm: bowlL,
      startPoint: { x: 0, y: halfWidth + 18 },
      endPoint: { x: bowlL, y: halfWidth + 18 },
      offset: 18,
      isAuto: true,
    },
    // 4. Handle Length Dimension (Placed above the handle)
    {
      id: "dim_handle_length",
      type: "horizontal",
      label: "Handle Length",
      valueMm: handleL,
      startPoint: { x: bowlL, y: halfWidth + 18 },
      endPoint: { x: overallL, y: halfWidth + 18 },
      offset: 18,
      isAuto: true,
    },
    // 5. Neck Width Dimension
    {
      id: "dim_neck_width",
      type: "vertical",
      label: "Neck Pinch",
      valueMm: neckW,
      startPoint: { x: bowlL + 25, y: -neckW / 2 },
      endPoint: { x: bowlL + 25, y: neckW / 2 },
      offset: 10,
      isAuto: true,
    },
    // 6. Bowl Depth Dimension (From Front Elevation)
    {
      id: "dim_bowl_depth",
      type: "vertical",
      label: "Bowl Depth",
      valueMm: bowlD,
      startPoint: { x: bowlL * 0.48, y: 0 },
      endPoint: { x: bowlL * 0.48, y: -bowlD },
      offset: 12,
      isAuto: true,
    },
  ];

  return dims;
}

/**
 * Creates a manual dimension measurement between two arbitrary points
 */
export function createManualDimension(
  p1: Point2D,
  p2: Point2D,
  type: "linear" | "horizontal" | "vertical" = "linear",
  offset = 20
): DimensionItem {
  let valMm = 0;
  if (type === "horizontal") {
    valMm = Math.abs(p2.x - p1.x);
  } else if (type === "vertical") {
    valMm = Math.abs(p2.y - p1.y);
  } else {
    valMm = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  return {
    id: `dim_manual_${Date.now()}`,
    type,
    label: `Measure ${Math.round(valMm)} mm`,
    valueMm: valMm,
    startPoint: p1,
    endPoint: p2,
    offset,
    isAuto: false,
  };
}

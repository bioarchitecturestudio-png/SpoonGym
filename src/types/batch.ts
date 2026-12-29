import {
  DesignParameters,
  HandleCustomization,
  WoodFinish,
} from "./design";

export type BatchItemStatus = "queued" | "audited" | "flagged" | "approved";

export interface BatchSpoonItem {
  id: string;
  orderIndex: number; // 1-based ordered production sequence
  sku: string;
  inscription: string; // custom name or text carved/engraved on the spoon
  region: "handle" | "head";
  surface: "upper" | "lower";
  technique: HandleCustomization["technique"];
  vectorPreset?: HandleCustomization["vectorPreset"];
  woodId: WoodFinish;
  overallLengthMm?: number;
  notes?: string;
  status: BatchItemStatus;
  originNodeId: string;
  originNodeLabel: string;
  branchName: string;
  parameters: DesignParameters;
}

export interface BatchSpreadsheetColumnMap {
  inscription: number;
  sku: number;
  quantity: number;
  region: number;
  technique: number;
  wood: number;
  length: number;
  notes: number;
}

export interface ParsedSpreadsheetTable {
  headers: string[];
  rows: string[][];
  suggestedMap: BatchSpreadsheetColumnMap;
}

import {
  DesignParameters,
  GeometryPath,
  HandleCustomization,
  WoodFinish,
} from "../types/design";
import {
  BatchSpoonItem,
  BatchSpreadsheetColumnMap,
  ParsedSpreadsheetTable,
} from "../types/batch";
import {
  DEFAULT_HANDLE_CUSTOMIZATION,
  findBestCarvingPlane,
} from "../geometry/engravingPlaneEngine";

const WOOD_ALIAS_MAP: Array<{ match: RegExp; wood: WoodFinish }> = [
  { match: /walnut|nuez|nogal/i, wood: "wood_walnut" },
  { match: /cherry|cerezo/i, wood: "wood_cherry" },
  { match: /maple|arce/i, wood: "wood_maple" },
  { match: /olive|olivo/i, wood: "wood_olive" },
  { match: /ash|fresno/i, wood: "wood_ash" },
  { match: /oak|roble|encino/i, wood: "wood_oak" },
];

export function resolveWoodFromCell(raw: string, fallback: WoodFinish): WoodFinish {
  const clean = raw.trim();
  if (!clean) return fallback;
  for (const entry of WOOD_ALIAS_MAP) {
    if (entry.match.test(clean)) return entry.wood;
  }
  return fallback;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function detectDelimiter(sample: string): string {
  const firstLine = sample.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  const tabs = (firstLine.match(/\t/g) ?? []).length;
  const semis = (firstLine.match(/;/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  if (tabs >= commas && tabs >= semis && tabs > 0) return "\t";
  if (semis > commas && semis > 0) return ";";
  return ",";
}

function autoMapColumns(headers: string[]): BatchSpreadsheetColumnMap {
  const find = (re: RegExp) => headers.findIndex((h) => re.test(h.trim()));
  let inscription = find(/^(name|text|inscription|label|guest|engraving|custom|nombre|texto)/i);
  if (inscription < 0) inscription = 0;
  return {
    inscription,
    sku: find(/^(sku|id|code|ref|order|codigo)/i),
    quantity: find(/^(qty|quantity|count|cant|cantidad|copies)/i),
    region: find(/^(region|zone|place|placement|location|zona)/i),
    technique: find(/^(technique|method|carve|process|tecnica)/i),
    wood: find(/^(wood|species|material|madera|finish)/i),
    length: find(/^(length|len|overall|size_mm|largo|mm)/i),
    notes: find(/^(note|notes|comment|remark|nota|notas)/i),
  };
}

/**
 * Parses CSV, TSV, or spreadsheet-pasted plain text into headers, rows,
 * and an automatic column mapping.
 */
export function parseSpreadsheetText(rawText: string): ParsedSpreadsheetTable {
  const cleaned = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    return {
      headers: [],
      rows: [],
      suggestedMap: {
        inscription: -1,
        sku: -1,
        quantity: -1,
        region: -1,
        technique: -1,
        wood: -1,
        length: -1,
        notes: -1,
      },
    };
  }

  const delimiter = detectDelimiter(cleaned);
  const rawLines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return {
      headers: [],
      rows: [],
      suggestedMap: autoMapColumns([]),
    };
  }

  const firstCells = splitDelimitedLine(rawLines[0], delimiter);
  const looksLikeHeader = firstCells.some((c) =>
    /^(name|text|inscription|label|guest|engraving|sku|id|qty|quantity|wood|species|region|zone|technique|length|notes|nombre|cantidad|madera)/i.test(
      c
    )
  );

  let headers: string[];
  let dataLines: string[];
  if (looksLikeHeader && rawLines.length > 1) {
    headers = firstCells.map((h, i) => h || `Col ${i + 1}`);
    dataLines = rawLines.slice(1);
  } else {
    const colCount = firstCells.length;
    headers = Array.from({ length: colCount }, (_, i) => (i === 0 ? "Name" : `Col ${i + 1}`));
    dataLines = rawLines;
  }

  const rows = dataLines.map((line) => splitDelimitedLine(line, delimiter));
  return {
    headers,
    rows,
    suggestedMap: autoMapColumns(headers),
  };
}

export function buildBatchItemsFromTable(args: {
  table: ParsedSpreadsheetTable;
  columnMap: BatchSpreadsheetColumnMap;
  originParams: DesignParameters;
  originTopGeometry?: GeometryPath;
  originNodeId: string;
  originNodeLabel: string;
  branchName: string;
  defaultWoodId: WoodFinish;
  defaultRegion: "handle" | "head";
  defaultSurface: "upper" | "lower";
  defaultTechnique: HandleCustomization["technique"];
  defaultVectorPreset?: HandleCustomization["vectorPreset"];
  skuPrefix?: string;
}): BatchSpoonItem[] {
  const {
    table,
    columnMap,
    originParams,
    originTopGeometry,
    originNodeId,
    originNodeLabel,
    branchName,
    defaultWoodId,
    defaultRegion,
    defaultSurface,
    defaultTechnique,
    defaultVectorPreset,
    skuPrefix = "SPN",
  } = args;

  const baseCarving: HandleCustomization = {
    ...DEFAULT_HANDLE_CUSTOMIZATION,
    ...(originParams.handleCustomization ?? {}),
    enabled: true,
    autoBestPlane: true,
  };

  // Precompute best planes for handle & head once per batch for fast generation
  const handlePlane = findBestCarvingPlane(originParams, originTopGeometry, "handle", defaultSurface);
  const headPlane = findBestCarvingPlane(originParams, originTopGeometry, "head", defaultSurface);
  void handlePlane;
  void headPlane;

  const items: BatchSpoonItem[] = [];
  let seq = 1;

  for (const row of table.rows) {
    const text = (columnMap.inscription >= 0 ? row[columnMap.inscription] : row[0]) ?? "";
    const trimmed = text.trim();
    if (!trimmed) continue;

    const rawQty = columnMap.quantity >= 0 ? parseInt(row[columnMap.quantity] || "1", 10) : 1;
    const qty = Number.isFinite(rawQty) ? Math.max(1, Math.min(50, rawQty)) : 1;

    const rawSku = columnMap.sku >= 0 ? (row[columnMap.sku] ?? "").trim() : "";
    const rawRegion = columnMap.region >= 0 ? (row[columnMap.region] ?? "").toLowerCase() : "";
    const region: "handle" | "head" =
      /head|bowl|scoop|cabeza/.test(rawRegion)
        ? "head"
        : /handle|grip|mango/.test(rawRegion)
          ? "handle"
          : defaultRegion;

    const rawTech = columnMap.technique >= 0 ? (row[columnMap.technique] ?? "").toLowerCase() : "";
    const technique: HandleCustomization["technique"] = /laser|burn|mark|grab/.test(rawTech)
      ? "laser_marked"
      : /carve|cnc|vbit|tall/.test(rawTech)
        ? "carved"
        : defaultTechnique;

    const woodRaw = columnMap.wood >= 0 ? (row[columnMap.wood] ?? "") : "";
    const woodId = resolveWoodFromCell(woodRaw, defaultWoodId);

    const lenRaw = columnMap.length >= 0 ? parseFloat(row[columnMap.length] || "") : NaN;
    const overallLengthMm =
      Number.isFinite(lenRaw) && lenRaw >= 100 && lenRaw <= 600 ? Math.round(lenRaw) : undefined;

    const notes = columnMap.notes >= 0 ? (row[columnMap.notes] ?? "").trim() : "";

    for (let k = 0; k < qty; k++) {
      const sku = rawSku
        ? qty > 1
          ? `${rawSku}-${k + 1}`
          : rawSku
        : `${skuPrefix}-${String(seq).padStart(3, "0")}`;

      const clonedParams: DesignParameters = JSON.parse(JSON.stringify(originParams));
      if (overallLengthMm) {
        const ratio = overallLengthMm / Math.max(80, clonedParams.overallLength || 220);
        clonedParams.overallLength = overallLengthMm;
        clonedParams.bowlLength = Math.round((clonedParams.bowlLength || 68) * ratio);
        clonedParams.handleLength = Math.max(20, overallLengthMm - clonedParams.bowlLength);
      }
      clonedParams.handleCustomization = {
        ...baseCarving,
        enabled: true,
        text: trimmed,
        targetRegion: region,
        surfaceSide: defaultSurface,
        technique,
        vectorPreset: defaultVectorPreset ?? baseCarving.vectorPreset ?? "none",
        autoBestPlane: true,
        offsetX: 0,
        offsetY: 0,
      };

      items.push({
        id: `batch_${Date.now()}_${seq}_${Math.floor(Math.random() * 1000)}`,
        orderIndex: seq,
        sku,
        inscription: trimmed,
        region,
        surface: defaultSurface,
        technique,
        vectorPreset: defaultVectorPreset ?? baseCarving.vectorPreset ?? "none",
        woodId,
        overallLengthMm: clonedParams.overallLength,
        notes,
        status: "queued",
        originNodeId,
        originNodeLabel,
        branchName,
        parameters: clonedParams,
      });
      seq++;
    }
  }

  return items;
}

export function exportBatchItemsToCsv(items: BatchSpoonItem[]): string {
  const header = ["Order", "SKU", "Inscription", "Region", "Surface", "Technique", "Wood", "Length_mm", "Status", "Branch", "Notes"];
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    header.join(","),
    ...items.map((it) =>
      [
        it.orderIndex,
        it.sku,
        it.inscription,
        it.region,
        it.surface,
        it.technique,
        it.woodId,
        it.overallLengthMm ?? "",
        it.status,
        it.branchName,
        it.notes ?? "",
      ]
        .map(esc)
        .join(",")
    ),
  ];
  return lines.join("\n");
}

export function createSampleBatchCsv(preset: "studio_12" | "event_50" | "edition_100"): string {
  const names = [
    "Elena", "Mateo", "Clara", "Julian", "Sofia", "Arthur",
    "Maya", "Lucas", "Nora", "Tomas", "Ines", "Gabriel",
    "Hannah", "Marco", "Iris", "David", "Camila", "Leon",
    "Vera", "Diego", "Lina", "Hugo", "Alma", "Simon",
    "Sienna", "Oscar", "Freya", "Felix", "Mila", "Rafael",
    "Eva", "Bruno", "Celia", "Daniel", "Naomi", "Victor",
    "Ada", "Emilio", "Tessa", "Adrian", "Zoe", "Enzo",
    "Ruby", "Caleb", "Isla", "Martin", "Aurelia", "Sebastian",
    "Paloma", "Joaquin",
  ];
  const woods = ["Walnut", "Cherry", "Maple", "Oak", "Ash", "Olive"];
  const count = preset === "studio_12" ? 12 : preset === "event_50" ? 50 : 100;
  const rows = ["SKU,Name,Qty,Region,Technique,Wood,Notes"];
  for (let i = 0; i < count; i++) {
    const baseName = names[i % names.length];
    const displayName =
      i >= names.length
        ? `${baseName} · ${String(i + 1).padStart(2, "0")}`
        : i === 7 && preset === "event_50"
          ? "Alexander & Bartholomew" // intentionally long test row to demonstrate fit audit flagging!
          : baseName;
    const region = i % 9 === 8 ? "head" : "handle";
    const tech = i % 4 === 0 ? "laser_marked" : "carved";
    const wood = woods[i % woods.length];
    const note = i === 0 ? "Priority proof" : "";
    rows.push(`SPN-${String(i + 1).padStart(3, "0")},${displayName},1,${region},${tech},${wood},${note}`);
  }
  return rows.join("\n");
}

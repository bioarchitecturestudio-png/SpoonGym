import { jsPDF } from "jspdf";
import {
  buildMach3SplitToolFiles,
  GcodeOperationKey,
  GcodePrecisionConfig,
  GcodeProgram,
} from "../analysis/gcodeToolpathEngine";

/**
 * Generates a crisp, printable 1-page Letter Mach3 3-Axis Shop Traveler PDF
 * combining English G-code/control labels with Español de México operator guides.
 */
export function buildMach3ShopSheetPdf(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "Spoon"
): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
  });

  const pageW = 215.9;
  const pageH = 279.4;
  const margin = 12;
  const contentW = pageW - margin * 2;
  let y = 12;

  const ink = [18, 25, 38] as const;
  const muted = [92, 104, 122] as const;
  const accent = [14, 116, 144] as const;
  const amber = [180, 83, 9] as const;
  const teal = [15, 118, 110] as const;
  const border = [203, 213, 225] as const;
  const softBg = [244, 247, 250] as const;

  const splitFiles = buildMach3SplitToolFiles(program, precision, projectName);
  const stockW = Math.round(program.stockBounds.maxX - program.stockBounds.minX);
  const stockD = Math.round(program.stockBounds.maxZ - program.stockBounds.minZ);
  const stockH = Math.round(program.stockBounds.topY - program.stockBounds.bottomY);
  const bedOk = stockW <= precision.bedLengthMm && stockD <= precision.bedWidthMm;

  // --- HEADER BAND ---
  doc.setFillColor(...ink);
  doc.rect(margin, y, contentW, 20, "F");
  doc.setFillColor(...amber);
  doc.rect(margin, y + 18.4, contentW, 1.6, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("SPOONGYM · MACH3 3-AXIS SHOP TRAVELER", margin + 4, y + 7.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Hoja de taller (1.22 × 2.44 m) · Project: ${projectName} · Material: ${program.woodName}`,
    margin + 4,
    y + 13
  );

  // Position A / B Badge on top right
  const badgeColor = program.sequence === "A" ? [217, 119, 6] : [2, 132, 199];
  doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
  doc.roundedRect(margin + contentW - 44, y + 4, 40, 10.5, 1.8, 1.8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`POSITION ${program.sequence}`, margin + contentW - 24, y + 8.7, { align: "center" });
  doc.setFontSize(6.4);
  doc.text(
    program.sequence === "A" ? "CARA SUPERIOR · BOWL" : "REVERSO · SPINE FLIP",
    margin + contentW - 24,
    y + 12.6,
    { align: "center" }
  );

  y += 24;

  // --- SUMMARY KPI STRIP ---
  const kpis = [
    { label: "STOCK BILLET", val: `${stockW}×${stockD}×${stockH} mm`, sub: bedOk ? "Fits 1220×2440" : "CHECK BED!" },
    { label: "ORIGIN / OFFSET", val: `${program.originCode ?? "G54"} (${program.originMode})`, sub: `Safe Z +${program.safeZMm} mm` },
    { label: "TOLERANCE / CUSP", val: `${precision.toleranceMm.toFixed(3)} mm`, sub: `Est. ${program.avgScallopUm} µm` },
    { label: "CYCLE / Z RANGE", val: `${program.estMinutes} min`, sub: `Z ${program.zMinMm}..${program.zMaxMm} mm` },
    { label: "MOTION MODE", val: precision.cvMode === "exact_stop" ? "G61 Exact" : `G64 P${precision.cvToleranceMm.toFixed(2)}`, sub: precision.manualToolChangePause ? "M0 Tool Pause" : "Auto ATC" },
  ];
  const kpiW = contentW / kpis.length;
  kpis.forEach((k, i) => {
    const kx = margin + i * kpiW;
    doc.setFillColor(...softBg);
    doc.setDrawColor(...border);
    doc.rect(kx, y, kpiW - 1.2, 14, "FD");
    doc.setTextColor(...muted);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.8);
    doc.text(k.label, kx + 2.2, y + 4.2);
    doc.setTextColor(...ink);
    doc.setFontSize(8.2);
    doc.text(k.val, kx + 2.2, y + 8.8);
    doc.setTextColor(...accent);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.1);
    doc.text(k.sub, kx + 2.2, y + 12.2);
  });

  y += 18;

  // --- SECTION 1: A/B FLIP-IN-PLACE REGISTRATION DIAGRAM ---
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("1. A/B FLIP-IN-PLACE REGISTRATION  ·  Guía de volteo en la misma posición", margin, y + 3);
  y += 5;

  const diagH = 44;
  doc.setFillColor(250, 252, 254);
  doc.setDrawColor(...border);
  doc.rect(margin, y, contentW, diagH, "FD");

  // Left half: Vector diagram
  const dx = margin + 4;
  const dy = y + 3.5;
  const dw = 104;
  // Fixed rear fence
  doc.setFillColor(245, 158, 11);
  doc.rect(dx + 8, dy + 2, dw - 14, 4.5, "F");
  doc.setTextColor(120, 53, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.2);
  doc.text("FIXED REAR FENCE · TOPE TRASERO FIJO (NO MOVER)", dx + 8 + (dw - 14) / 2, dy + 5.2, { align: "center" });

  // Left datum stop
  doc.setFillColor(14, 165, 233);
  doc.rect(dx + 4, dy + 7.5, 4, 21, "F");

  // Stock rectangle
  doc.setFillColor(238, 224, 206);
  doc.setDrawColor(146, 98, 57);
  doc.rect(dx + 9, dy + 7.5, dw - 16, 22, "FD");

  // Centerline flip axis
  doc.setDrawColor(14, 116, 144);
  doc.setLineDashPattern([1.6, 1.2], 0);
  if (precision.flipAxis === "x") {
    doc.line(dx + 6, dy + 18.5, dx + dw - 4, dy + 18.5);
  } else {
    doc.line(dx + 9 + (dw - 16) / 2, dy + 6.5, dx + 9 + (dw - 16) / 2, dy + 31.5);
  }
  doc.setLineDashPattern([], 0);

  // Spoon silhouette
  doc.setFillColor(program.sequence === "A" ? 252 : 186, program.sequence === "A" ? 211 : 230, program.sequence === "A" ? 77 : 253);
  doc.setDrawColor(program.sequence === "A" ? 180 : 3, program.sequence === "A" ? 83 : 105, program.sequence === "A" ? 9 : 161);
  doc.ellipse(dx + 34, dy + 18.5, 13, 6.2, "FD");
  doc.roundedRect(dx + 45, dy + 16, 36, 5, 2.2, 2.2, "FD");

  // Dowel pins
  if (precision.includeIndexPins) {
    doc.setFillColor(22, 163, 74);
    doc.circle(dx + 14.5, dy + 18.5, 2.1, "F");
    doc.circle(dx + dw - 12.5, dy + 18.5, 2.1, "F");
    doc.setTextColor(21, 128, 61);
    doc.setFontSize(5);
    doc.text(`PIN Ø${precision.indexPinDiaMm}`, dx + 14.5, dy + 24.5, { align: "center" });
    doc.text(`PIN Ø${precision.indexPinDiaMm}`, dx + dw - 12.5, dy + 24.5, { align: "center" });
  }

  // G54 origin marker
  doc.setFillColor(2, 132, 199);
  doc.circle(dx + 9, dy + 29.5, 1.5, "F");
  doc.setTextColor(3, 105, 161);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.2);
  doc.text("G54 (0,0)", dx + 12, dy + 33.8);

  // Front movable clamps
  doc.setFillColor(20, 184, 166);
  doc.rect(dx + 24, dy + 31.2, 16, 3.6, "F");
  doc.rect(dx + dw - 44, dy + 31.2, 16, 3.6, "F");
  doc.setTextColor(...teal);
  doc.setFontSize(4.9);
  doc.text("FRONT CAMS ONLY · SOLTAR SOLO LEVAS FRONTALES", dx + 9 + (dw - 16) / 2, dy + 37.8, { align: "center" });

  // Right half: Español de México flip hints
  const hx = margin + 114;
  const hw = contentW - 118;
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.text(
    `Flip Axis: ${precision.flipAxis.toUpperCase()}  |  Pins: Ø${precision.indexPinDiaMm} mm (±${precision.indexPinOffsetMm} mm)`,
    hx,
    y + 7.5
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(51, 65, 85);
  const flipLines = [
    "1. Posición A: Fija el tope trasero y barrena los 2 pernos",
    "   guía hasta la cama de sacrificio antes de desbastar.",
    "2. Volteo A → B: Afloja solo las levas frontales, gira 180°",
    `   sobre el eje ${precision.flipAxis.toUpperCase()} y baja directo en los mismos pernos.`,
    "3. Posición B: Conserva el mismo cero G54 XY; usa la",
    "   cama de sacrificio como Z=0 si buscas espesor exacto.",
    `4. Prensas: ${program.clampStyle ?? "corner_l"} · Stickout: ${program.stickoutMm ?? 22} mm`,
  ];
  doc.text(flipLines, hx, y + 13, { lineHeightFactor: 1.45 });
  void hw;

  y += diagH + 6;

  // --- SECTION 2: T1-T4 TOOLING & TOLERANCE TABLE ---
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    `2. TOOLING & PARAMETERS (${precision.multiToolMode ? "MULTI-TOOL T1–T4" : "SINGLE-TOOL T1"})`,
    margin,
    y + 3
  );
  y += 5;

  const tCols = [10, 34, 28, 16, 18, 16, 22, 16, 31.9];
  const tHeaders = ["TOOL", "OPERATION", "TYPE", "Ø mm", "RPM", "FEED", "STEP", "Z-STEP", "CUTTER NAME"];
  doc.setFillColor(...ink);
  doc.rect(margin, y, contentW, 6.2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  let cx = margin;
  tHeaders.forEach((h, i) => {
    doc.text(h, cx + 1.5, y + 4.2);
    cx += tCols[i];
  });
  y += 6.2;

  const opRows: Array<{ key: GcodeOperationKey; label: string }> = [
    { key: "horizontal", label: "Horiz. Rough" },
    { key: "parallel", label: "Parallel Finish" },
    { key: "drill_pocket", label: "Drill / Pocket" },
    { key: "cutout", label: "Cutout + Tabs" },
  ];
  opRows.forEach((row, idx) => {
    const cfg = precision.ops[row.key];
    doc.setFillColor(idx % 2 === 0 ? 255 : 244, idx % 2 === 0 ? 255 : 247, idx % 2 === 0 ? 255 : 250);
    doc.setDrawColor(...border);
    doc.rect(margin, y, contentW, 6.8, "FD");
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2);
    const stepStr =
      cfg.stepMode === "mm"
        ? `${cfg.stepoverMm.toFixed(2)} mm`
        : `${cfg.stepoverPct}% (${((cfg.diameterMm * cfg.stepoverPct) / 100).toFixed(2)})`;
    const vals = [
      `T${cfg.toolNumber}`,
      row.label,
      cfg.toolType.replace("_", " "),
      cfg.diameterMm.toFixed(2),
      `${cfg.rpm}`,
      `F${cfg.feedMmMin}`,
      stepStr,
      `${cfg.stepdownMm.toFixed(2)}`,
      cfg.name.slice(0, 22),
    ];
    let rx = margin;
    vals.forEach((v, i) => {
      if (i === 0) doc.setFont("helvetica", "bold");
      else doc.setFont("helvetica", "normal");
      doc.text(v, rx + 1.5, y + 4.6);
      rx += tCols[i];
    });
    y += 6.8;
  });

  y += 6;

  // --- SECTION 3: PER-TOOL .TAP RUN ORDER ---
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("3. STANDALONE .TAP RUN ORDER  ·  Secuencia de archivos por herramienta", margin, y + 3);
  y += 5;

  const fCols = [14, 48, 16, 18, 16, 79.9];
  const fHeaders = ["DONE", "OPERATION", "TOOL", "MOVES", "EST.", "FILENAME (.TAP)"];
  doc.setFillColor(51, 65, 85);
  doc.rect(margin, y, contentW, 5.8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.8);
  cx = margin;
  fHeaders.forEach((h, i) => {
    doc.text(h, cx + 1.5, y + 4.0);
    cx += fCols[i];
  });
  y += 5.8;

  splitFiles.forEach((f, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(...border);
    doc.rect(margin, y, contentW, 6.4, "FD");
    // Checkbox
    doc.setDrawColor(...ink);
    doc.rect(margin + 4.2, y + 1.8, 2.8, 2.8);
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    let rx = margin + fCols[0];
    doc.text(f.labelEn, rx + 1.5, y + 4.3);
    rx += fCols[1];
    doc.text(`T${f.toolNumber ?? 1}`, rx + 1.5, y + 4.3);
    rx += fCols[2];
    doc.text(`${f.moveCount}`, rx + 1.5, y + 4.3);
    rx += fCols[3];
    doc.text(`${f.estMin} m`, rx + 1.5, y + 4.3);
    rx += fCols[4];
    doc.setTextColor(...muted);
    doc.setFontSize(5.4);
    doc.text(f.filename.slice(0, 56), rx + 1.5, y + 4.2);
    y += 6.4;
  });

  y += 6;

  // --- SECTION 4: ESPAÑOL DE MÉXICO OPERATOR CHECKLIST ---
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("4. LISTA DE VERIFICACIÓN DEL OPERADOR (Español de México)", margin, y + 3);
  y += 5;

  const checks = [
    "Confirmar que el tablón o rama esté firme, plano en la base y libre de tornillos en la zona de corte.",
    "Fijar tope trasero y tope izquierdo G54 (no moverlos entre Posición A y Posición B).",
    "Verificar boquilla ER, torque y longitud libre de cada fresa (G43 H#) según la tabla superior.",
    "Establecer cero XY en G54 y cero Z en la cara superior del material con galga o probador.",
    "Correr prueba en aire a Z +15 mm antes del primer corte real para validar recorrido y prensas.",
    "Encender extracción de polvo / mascarilla (especialmente con maderas duras o Parota).",
    "En cambio de fresa manual: esperar paro total (M5), cambiar herramienta y volver a dar cero Z.",
    "Al terminar Posición A: revisar pestañas intactas, soltar solo levas frontales y voltear 180°.",
  ];
  doc.setFillColor(...softBg);
  doc.setDrawColor(...border);
  const checkBoxH = checks.length * 5.6 + 4;
  doc.rect(margin, y, contentW, checkBoxH, "FD");
  checks.forEach((txt, i) => {
    const cy = y + 5 + i * 5.6;
    doc.setDrawColor(...accent);
    doc.rect(margin + 3, cy - 2.6, 2.8, 2.8);
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.6);
    doc.text(txt, margin + 8, cy);
  });
  y += checkBoxH + 5;

  // --- ACTIVE WARNINGS (if any) ---
  if (program.warnings.length > 0 && y < pageH - 36) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    const wList = program.warnings.slice(0, 4);
    const wH = 6 + wList.length * 4.4;
    doc.rect(margin, y, contentW, wH, "FD");
    doc.setTextColor(...amber);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.text("ACTIVE PRE-FLIGHT WARNINGS · ADVERTENCIAS:", margin + 3, y + 4.2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.1);
    wList.forEach((w, i) => {
      doc.text(`• ${w.slice(0, 112)}`, margin + 3, y + 8.2 + i * 4.4);
    });
    y += wH + 4;
  }

  // --- SIGN-OFF BAR ---
  const footY = Math.min(Math.max(y + 2, pageH - 28), pageH - 26);
  doc.setDrawColor(...border);
  doc.line(margin, footY, margin + 62, footY);
  doc.line(margin + 70, footY, margin + 132, footY);
  doc.line(margin + 140, footY, margin + contentW, footY);
  doc.setTextColor(...muted);
  doc.setFontSize(6);
  doc.text("Operador / Operator", margin, footY + 3.4);
  doc.text("Fecha / Date", margin + 70, footY + 3.4);
  doc.text("Notas de tolerancia / Notes", margin + 140, footY + 3.4);

  // Discreet footer
  doc.setFontSize(6);
  doc.setTextColor(120, 130, 145);
  doc.text(
    "SpoonGym · Made by David Hernández Melgarejo for bioarchitecturestudio.com · MIT Open Source",
    pageW / 2,
    pageH - 7,
    { align: "center" }
  );

  return doc;
}

export function downloadMach3ShopSheetPdf(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon"
): string {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const doc = buildMach3ShopSheetPdf(program, precision, projectName);
  const filename = `${safeName}_Mach3_ShopSheet_Side${program.sequence}.pdf`;
  doc.save(filename);
  return filename;
}

export function buildMach3ShopSheetPdfBlob(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon"
): Blob {
  const doc = buildMach3ShopSheetPdf(program, precision, projectName);
  return doc.output("blob");
}

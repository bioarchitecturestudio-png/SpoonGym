import { jsPDF } from "jspdf";
import { GeometryPath } from "../types/design";
import { BatchSpoonItem } from "../types/batch";
import {
  auditCarvingFit,
  drawVectorPresetOnCanvas,
  findBestCarvingPlane,
} from "../geometry/engravingPlaneEngine";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";

/**
 * Renders a razor-sharp architectural orthographic spoon schematic onto a canvas
 * with well-defined outer edges, centerline, bowl cavity contour, best-plane
 * carving box, and the actual custom carved text / vector emblem.
 */
export function drawBatchSpoonSchematic(
  canvas: HTMLCanvasElement,
  item: BatchSpoonItem,
  topGeometry: GeometryPath | undefined,
  options: {
    isLight: boolean;
    flagged: boolean;
    selected?: boolean;
  }
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = options.isLight
    ? options.flagged
      ? "#fdf6f3"
      : "#fbfaf7"
    : options.flagged
      ? "#1e1616"
      : "#0c1320";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const ink = options.isLight ? "#191614" : "#e2e8f0";
  const inkSoft = options.isLight ? "rgba(25,22,20,0.28)" : "rgba(226,232,240,0.26)";
  const accent = options.flagged
    ? "#b45309"
    : options.isLight
      ? "#0369a1"
      : "#38bdf8";

  const L = Math.max(80, item.parameters.overallLength || 220);
  const padX = Math.max(14, w * 0.08);
  const usableW = w - padX * 2;
  const scaleX = usableW / L;

  // Sample half-widths along spoon
  const steps = 40;
  let maxHalfW = 10;
  const samples: Array<{ x: number; hw: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * L;
    const s = evaluateSpoonSurfaceHeight(x, 0, item.parameters, topGeometry, "upper");
    const hw = Math.max(0.8, s.halfW);
    if (hw > maxHalfW) maxHalfW = hw;
    samples.push({ x, hw });
  }
  const usableH = h * 0.62;
  const scaleY = Math.min(scaleX, (usableH * 0.5) / maxHalfW);
  const cy = h * 0.5;
  const toX = (xMm: number) => padX + xMm * scaleX;
  const toY = (latMm: number) => cy + latMm * scaleY;

  // Centerline dash-dot drafting axis
  ctx.save();
  ctx.strokeStyle = inkSoft;
  ctx.lineWidth = Math.max(0.8, h * 0.006);
  ctx.setLineDash([6, 4, 1.5, 4]);
  ctx.beginPath();
  ctx.moveTo(padX - 6, cy);
  ctx.lineTo(w - padX + 6, cy);
  ctx.stroke();
  ctx.restore();

  // Outer silhouette fill + crisp CAD ink contour
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const px = toX(samples[i].x);
    const py = toY(-samples[i].hw);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    ctx.lineTo(toX(samples[i].x), toY(samples[i].hw));
  }
  ctx.closePath();

  ctx.fillStyle = options.isLight ? "rgba(255,255,255,0.92)" : "rgba(30,41,59,0.55)";
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.4, h * 0.015);
  ctx.lineJoin = "round";
  ctx.stroke();

  // Bowl inner cavity contour line (well-defined secondary CAD weight)
  const bowlL = Math.min(item.parameters.bowlLength || 68, L * 0.6);
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const x = bowlL * 0.08 + (i / 20) * (bowlL * 0.8);
    const s = evaluateSpoonSurfaceHeight(x, 0, item.parameters, topGeometry, "upper");
    const py = toY(-s.halfW * 0.72);
    if (i === 0) ctx.moveTo(toX(x), py);
    else ctx.lineTo(toX(x), py);
  }
  for (let i = 20; i >= 0; i--) {
    const x = bowlL * 0.08 + (i / 20) * (bowlL * 0.8);
    const s = evaluateSpoonSurfaceHeight(x, 0, item.parameters, topGeometry, "upper");
    ctx.lineTo(toX(x), toY(s.halfW * 0.72));
  }
  ctx.closePath();
  ctx.strokeStyle = inkSoft;
  ctx.lineWidth = Math.max(0.8, h * 0.008);
  ctx.stroke();
  ctx.restore();

  // Best flat plane carving zone box
  const plane = findBestCarvingPlane(
    item.parameters,
    topGeometry,
    item.region,
    item.surface
  );
  const bx = toX(plane.xCenter - plane.flatLengthMm * 0.5);
  const bw = Math.max(18, plane.flatLengthMm * scaleX);
  const bh = Math.max(10, plane.flatWidthMm * scaleY);
  const by = cy - bh * 0.5;

  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(0.9, h * 0.009);
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.restore();

  // Carved inscription / vector mark inside the best plane zone
  const hc = item.parameters.handleCustomization;
  const cxZone = toX(plane.xCenter);
  const display = hc?.isUppercase ? item.inscription.toUpperCase() : item.inscription;
  const hasVec = item.vectorPreset && item.vectorPreset !== "none" && item.vectorPreset !== "custom_svg";

  ctx.save();
  ctx.fillStyle = ink;
  if (hasVec && item.vectorPreset) {
    drawVectorPresetOnCanvas(ctx, item.vectorPreset, cxZone - bw * 0.28, cy, Math.min(bh * 0.85, 18), ink, 1.4);
  }
  const maxTextPx = Math.max(7, Math.min(bh * 0.68, (hc?.fontSizeMm || 5.2) * scaleY * 1.15));
  ctx.font = `600 ${maxTextPx}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(display, hasVec ? cxZone + bw * 0.08 : cxZone, cy + 0.5);
  ctx.restore();
}

/**
 * Generates a multi-page landscape A4 PDF containing the full schematic
 * production audit array (well-defined outer edges + custom names) and manifest.
 */
export function exportBatchAuditPdf(
  batchName: string,
  items: BatchSpoonItem[],
  topGeometry?: GeometryPath
): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageW = 297;
  const pageH = 210;
  const margin = 12;
  const cols = 4;
  const rows = 4;
  const perPage = cols * rows;
  const gapX = 5;
  const gapY = 5;
  const cellW = (pageW - margin * 2 - gapX * (cols - 1)) / cols;
  const cellH = (pageH - 36 - margin - gapY * (rows - 1)) / rows;

  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = 480;
  tempCanvas.height = 170;

  const totalPages = Math.max(1, Math.ceil(items.length / perPage));

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) doc.addPage("a4", "landscape");

    // Clean cotton-paper sheet background
    doc.setFillColor(253, 252, 249);
    doc.rect(0, 0, pageW, pageH, "F");

    // Header band
    doc.setTextColor(24, 22, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(`SpoonGym Production Audit · ${batchName}`, margin, 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(96, 90, 84);
    const flaggedCount = items.filter((it) => {
      const plane = findBestCarvingPlane(it.parameters, topGeometry, it.region, it.surface);
      return !auditCarvingFit(it.inscription, it.parameters.handleCustomization, plane).fits;
    }).length;
    doc.text(
      `Total: ${items.length} spoons  |  Fit warnings: ${flaggedCount}  |  Sheet ${p + 1} of ${totalPages}`,
      margin,
      19
    );
    doc.setDrawColor(24, 22, 20);
    doc.setLineWidth(0.35);
    doc.line(margin, 22, pageW - margin, 22);

    const slice = items.slice(p * perPage, (p + 1) * perPage);
    slice.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = margin + col * (cellW + gapX);
      const y = 26 + row * (cellH + gapY);

      const plane = findBestCarvingPlane(item.parameters, topGeometry, item.region, item.surface);
      const fit = auditCarvingFit(item.inscription, item.parameters.handleCustomization, plane);

      // Cell frame
      doc.setDrawColor(fit.fits ? 200 : 180, fit.fits ? 196 : 83, fit.fits ? 188 : 9);
      doc.setLineWidth(fit.fits ? 0.2 : 0.45);
      doc.rect(x, y, cellW, cellH);

      // Render high-res schematic canvas
      drawBatchSpoonSchematic(tempCanvas, item, topGeometry, {
        isLight: true,
        flagged: !fit.fits,
      });
      const imgData = tempCanvas.toDataURL("image/png");
      doc.addImage(imgData, "PNG", x + 1, y + 6, cellW - 2, cellH - 16);

      // Top metadata row
      doc.setTextColor(24, 22, 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.2);
      doc.text(`${String(item.orderIndex).padStart(2, "0")} · ${item.sku}`, x + 2, y + 4.3);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(fit.fits ? 80 : 180, fit.fits ? 76 : 83, fit.fits ? 72 : 9);
      doc.text(fit.fits ? item.status.toUpperCase() : "OVERFLOW", x + cellW - 2, y + 4.3, {
        align: "right",
      });

      // Bottom inscription & spec line
      doc.setTextColor(24, 22, 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(item.inscription.slice(0, 28), x + 2, y + cellH - 5.2);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.2);
      doc.setTextColor(102, 96, 90);
      const woodLabel = item.woodId.replace("wood_", "");
      doc.text(
        `${item.region} · ${item.technique === "carved" ? "CNC" : "Laser"} · ${woodLabel}`,
        x + 2,
        y + cellH - 1.8
      );
    });
  }

  const safeSlug = batchName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "batch";
  doc.save(`spoongym-audit-${safeSlug}-${items.length}.pdf`);
}

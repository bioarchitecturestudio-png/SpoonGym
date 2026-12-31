import React, { useMemo, useRef, useState } from "react";
import {
  Box,
  Check,
  Download,
  FileCode2,
  Gauge,
  Scan,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import {
  buildMach3SplitToolFiles,
  downloadGcodeFile,
  downloadMach3SetupScript,
  downloadMach3ShopPackZip,
  downloadMach3SplitFile,
  GcodeOperationKey,
  GcodeOpToolConfig,
  GcodePrecisionConfig,
  GcodeProgram,
  GcodeSequence,
} from "../../analysis/gcodeToolpathEngine";
import {
  BranchScanParams,
  buildBranchDatumSkimTap,
  DEFAULT_BRANCH_SCAN_PARAMS,
  measureParametricBranchVolume,
  MeasuredStockVolume,
  parseWoodScanFile,
} from "../../geometry/branchStockScanner";
import { GcodeCollisionReport } from "../../analysis/gcodeVerificationEngine";
import {
  ClampStockForm,
  computeStockScrewZones,
  DEFAULT_PLYWOOD_CLAMP_PARAMS,
  downloadTextFile,
  generateNestedPlywoodClamps,
  PlywoodClampKind,
  PlywoodClampParams,
} from "../../geometry/plywoodClampGenerator";
import { CncToolType } from "../../analysis/cncMachiningCalculator";
import { useLanguage } from "../../state/useLanguage";
import {
  applyHardwoodPresetToPrecision,
  deleteToolLibraryEntry,
  loadSavedToolLibrary,
  MEXICAN_HARDWOOD_PRESETS,
  SavedToolLibraryEntry,
  saveToolLibraryEntry,
} from "../../materials/workshopToolLibrary";

export type CncLabTab = "cam" | "scanner" | "clamps";

interface CncPrecisionLabModalProps {
  isOpen: boolean;
  initialTab?: CncLabTab;
  precision: GcodePrecisionConfig;
  program: GcodeProgram | null;
  sequence: GcodeSequence;
  onChangeSequence: (seq: GcodeSequence) => void;
  projectName: string;
  spoonLengthMm: number;
  spoonWidthMm: number;
  spoonThicknessMm: number;
  spoonVolumeCm3: number;
  woodName: string;
  woodDensityGcm3?: number;
  isLightStage?: boolean;
  collisionReport?: GcodeCollisionReport | null;
  onChangePrecision: (next: GcodePrecisionConfig) => void;
  onSendScannedStockToTable: (volume: MeasuredStockVolume, branchParams: BranchScanParams) => void;
  onApplyClampConfigToTable?: (cfg: {
    plywoodThicknessMm: 12 | 18;
    screwInsetMm: number;
    screwDepthMm: number;
    includeGusset: boolean;
    cylindricalBark: boolean;
    stockLengthMm: number;
    stockWidthMm: number;
    stockThicknessMm: number;
  }) => void;
  onClose: () => void;
}

const TOOL_TYPE_OPTIONS: Array<{ id: CncToolType; en: string; es: string }> = [
  { id: "upcut_spiral", en: "Upcut Spiral", es: "Espiral Upcut" },
  { id: "downcut_spiral", en: "Downcut Spiral", es: "Espiral Downcut" },
  { id: "compression", en: "Compression", es: "Compresión" },
  { id: "ball_nose", en: "Ball Nose", es: "Punta de Bola" },
  { id: "tapered_ball", en: "Tapered Ball", es: "Cónica de Bola" },
  { id: "v_bit", en: "V-Bit 60°", es: "Broca V 60°" },
];

const OP_META: Array<{ key: GcodeOperationKey; en: string; es: string; descEn: string; descEs: string; accent: string }> = [
  {
    key: "horizontal",
    en: "Horizontal Roughing",
    es: "Desbaste Horizontal",
    descEn: "High-MRR Z-level stock clearing",
    descEs: "Limpieza por niveles Z de alto avance",
    accent: "text-amber-400",
  },
  {
    key: "parallel",
    en: "Parallel Finishing",
    es: "Acabado Paralelo",
    descEn: "Ultra-smooth 3D bowl & handle sweep",
    descEs: "Pasadas finas para acabado espejo en cuenco",
    accent: "text-sky-400",
  },
  {
    key: "drill_pocket",
    en: "Drill / Pocketing",
    es: "Barrenado / Cajera",
    descEn: "Hanging hole, fillet & chamfer pocket",
    descEs: "Perforación, redondeo y chaflán del mango",
    accent: "text-teal-400",
  },
  {
    key: "cutout",
    en: "Perimeter Cutout",
    es: "Corte Perimetral",
    descEn: "Full-depth profile + holding tabs",
    descEs: "Contorno final con pestañas de sujeción",
    accent: "text-emerald-400",
  },
];

export const CncPrecisionLabModal: React.FC<CncPrecisionLabModalProps> = ({
  isOpen,
  initialTab = "cam",
  precision,
  program,
  sequence,
  onChangeSequence,
  projectName,
  spoonLengthMm,
  spoonWidthMm,
  spoonThicknessMm,
  spoonVolumeCm3,
  woodName,
  woodDensityGcm3 = 0.64,
  collisionReport,
  onChangePrecision,
  onSendScannedStockToTable,
  onApplyClampConfigToTable,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEs = language === "es";

  const [tab, setTab] = useState<CncLabTab>(initialTab);
  const [branchParams, setBranchParams] = useState<BranchScanParams>({
    ...DEFAULT_BRANCH_SCAN_PARAMS,
    lengthMm: Math.max(180, Math.round(spoonLengthMm + 46)),
    startDiaMm: Math.max(54, Math.round(spoonWidthMm + 28)),
    midDiaMm: Math.max(46, Math.round(spoonWidthMm + 16)),
    endDiaMm: Math.max(36, Math.round(spoonWidthMm * 0.72 + 20)),
    spoonOffsetXMm: 0,
    spoonOffsetZMm: 0,
    spoonRotDeg: 0,
  });
  const [uploadedScan, setUploadedScan] = useState<MeasuredStockVolume | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [clampParams, setClampParams] = useState<PlywoodClampParams>({
    ...DEFAULT_PLYWOOD_CLAMP_PARAMS,
    stockLengthMm: Math.max(180, Math.round(spoonLengthMm + 52)),
    stockWidthMm: Math.max(64, Math.round(spoonWidthMm + 36)),
    stockThicknessMm: Math.max(22, Math.round(spoonThicknessMm + 16)),
    branchDiameterMm: Math.max(54, Math.round(spoonWidthMm + 26)),
    indexPinSpanMm: Math.round(spoonLengthMm + 36),
    indexPinDiaMm: precision.indexPinDiaMm,
  });
  const [clampViewMode, setClampViewMode] = useState<"both" | "map" | "sheet">("both");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [libraryName, setLibraryName] = useState("");
  const [savedLibrary, setSavedLibrary] = useState<SavedToolLibraryEntry[]>(() =>
    loadSavedToolLibrary()
  );
  const [activeWoodTip, setActiveWoodTip] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  const parametricMeasured = useMemo(
    () =>
      measureParametricBranchVolume(
        branchParams,
        spoonLengthMm,
        spoonWidthMm,
        spoonThicknessMm,
        spoonVolumeCm3,
        woodDensityGcm3
      ),
    [branchParams, spoonLengthMm, spoonWidthMm, spoonThicknessMm, spoonVolumeCm3, woodDensityGcm3]
  );

  const activeVolume = uploadedScan ?? parametricMeasured;

  const clampLayout = useMemo(
    () => generateNestedPlywoodClamps(clampParams),
    [clampParams]
  );

  const screwZonePlan = useMemo(
    () => computeStockScrewZones(clampParams, spoonLengthMm, spoonWidthMm),
    [clampParams, spoonLengthMm, spoonWidthMm]
  );

  const splitTapFiles = useMemo(
    () =>
      program
        ? buildMach3SplitToolFiles(program, precision, projectName, collisionReport)
        : [],
    [program, precision, projectName, collisionReport]
  );

  if (!isOpen) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2400);
  };

  const updateOp = (key: GcodeOperationKey, patch: Partial<GcodeOpToolConfig>) => {
    const cur = precision.ops[key];
    const next: GcodeOpToolConfig = { ...cur, ...patch };
    // Keep % and mm stepover synchronized cleanly
    const dia = Math.max(0.5, next.diameterMm);
    if (patch.stepoverPct !== undefined && patch.stepoverMm === undefined) {
      next.stepoverMm = Number(((dia * next.stepoverPct) / 100).toFixed(2));
    } else if (patch.stepoverMm !== undefined && patch.stepoverPct === undefined) {
      next.stepoverPct = Number(Math.max(1, Math.min(90, (next.stepoverMm / dia) * 100)).toFixed(1));
    } else if (patch.diameterMm !== undefined) {
      if (next.stepMode === "percent") {
        next.stepoverMm = Number(((dia * next.stepoverPct) / 100).toFixed(2));
      } else {
        next.stepoverPct = Number(Math.max(1, Math.min(90, (next.stepoverMm / dia) * 100)).toFixed(1));
      }
    }
    onChangePrecision({
      ...precision,
      ops: { ...precision.ops, [key]: next },
    });
  };

  const applySmoothPreset = () => {
    onChangePrecision({
      ...precision,
      multiToolMode: true,
      toleranceMm: 0.015,
      cuspTargetUm: 8,
      finishAllowanceMm: 0.0,
      cvMode: "constant_velocity",
      cvToleranceMm: 0.03,
      ops: {
        ...precision.ops,
        parallel: {
          ...precision.ops.parallel,
          diameterMm: 3.175,
          stepMode: "percent",
          stepoverPct: 6,
          stepoverMm: 0.19,
          rpm: 18500,
          feedMmMin: 2200,
        },
        horizontal: {
          ...precision.ops.horizontal,
          stepdownMm: 2.0,
          allowanceMm: 0.6,
        },
      },
    });
    flash(
      isEs
        ? "Perfil de acabado espejo aplicado (cresta ~8 µm)"
        : "Ultra-smooth finishing profile applied (~8 µm cusp)"
    );
  };

  const handleUploadScan = async (file: File) => {
    try {
      setScanError(null);
      const measured = await parseWoodScanFile(
        file,
        spoonLengthMm,
        spoonWidthMm,
        spoonThicknessMm,
        spoonVolumeCm3,
        woodDensityGcm3
      );
      setUploadedScan(measured);
      setClampParams((prev) => ({
        ...prev,
        branchDiameterMm: measured.recommendedClampDiaMm,
      }));
      flash(
        isEs
          ? `Escaneo medido: ${measured.volumeCm3} cm³ (${measured.triangleCount} triángulos)`
          : `Scan measured: ${measured.volumeCm3} cm³ (${measured.triangleCount} tris)`
      );
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Failed to parse 3D file.");
    }
  };

  const buildSvgPoly = (pts: Array<[number, number]>) =>
    pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(" ") + " Z";

  const bedFitsSpoon =
    spoonLengthMm + 24 <= precision.bedLengthMm && spoonWidthMm + 20 <= precision.bedWidthMm;

  const cuspUm = (() => {
    const p = precision.ops.parallel;
    const stepMm = p.stepMode === "mm" ? p.stepoverMm : (p.diameterMm * p.stepoverPct) / 100;
    return Math.round((Math.pow(stepMm, 2) / (8 * Math.max(0.25, p.diameterMm * 0.5))) * 1000);
  })();

  const inputCls =
    "w-full bg-slate-900/90 border border-slate-700/80 rounded px-2 py-1 text-[10.5px] font-mono text-slate-100 tabular-nums focus:outline-none focus:border-cyan-400";
  const labelCls = "block text-[8.5px] uppercase tracking-wider text-slate-400 mb-0.5 font-bold";

  return (
    <div className="fixed inset-0 z-[100020] flex items-center justify-center p-3 bg-black/65 backdrop-blur-[2px]">
      <div className="w-[min(96vw,1020px)] max-h-[90vh] flex flex-col bg-[#080E1A] border border-cyan-500/35 rounded-xl shadow-2xl overflow-hidden font-mono text-slate-100">
        {/* Header */}
        <div className="px-4 py-2.5 bg-[#050A14] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-white truncate">
                {isEs
                  ? "Laboratorio CNC de Precisión · Mach3 1.22×2.44 m"
                  : "Precision CNC Fabrication Lab · Mach3 1.22×2.44 m"}
              </h2>
            </div>
            <p className="text-[9.5px] text-slate-400 truncate mt-0.5">
              {isEs
                ? "Herramientas por operación, tolerancias, escáner 3D de ramas y generador de prensas en triplay"
                : "Multi-operation tooling, tolerances, 3D branch stock scanner & plywood clamp generator"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {feedback && (
              <span className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[9.5px] font-bold flex items-center gap-1">
                <Check className="w-3 h-3" />
                {feedback}
              </span>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded border border-white/10 text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stock-First Pipeline Navigation Tabs */}
        <div className="px-4 py-1.5 bg-[#0A1220] border-b border-white/10 flex flex-wrap items-center gap-1.5 shrink-0">
          {(
            [
              {
                id: "clamps",
                icon: Box,
                label: isEs
                  ? "01 Sujetar Stock (L-Clamps 12/18mm)"
                  : "01 Hold Stock (12/18mm L-Clamps)",
              },
              {
                id: "scanner",
                icon: Scan,
                label: isEs
                  ? "02 Rama / Corteza y Volumen"
                  : "02 Branch / Bark Stock Volume",
              },
              {
                id: "cam",
                icon: Gauge,
                label: isEs
                  ? "03 Mach3 CAM y Tolerancias"
                  : "03 Mach3 CAM & Tolerances",
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide flex items-center gap-1.5 border transition-colors ${
                  active
                    ? "bg-cyan-500/18 border-cyan-400/70 text-cyan-200"
                    : "bg-white/[0.03] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.07]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <span
            className={`ml-auto px-2 py-0.5 rounded border text-[8.5px] font-bold uppercase tabular-nums ${
              screwZonePlan.fitsSpoon
                ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                : "bg-red-950/50 border-red-500/40 text-red-300"
            }`}
          >
            {screwZonePlan.fitsSpoon
              ? isEs
                ? `✓ Zona Segura ${Math.round(screwZonePlan.safeLengthMm)}×${Math.round(screwZonePlan.safeWidthMm)} mm`
                : `✓ Safe Zone ${Math.round(screwZonePlan.safeLengthMm)}×${Math.round(screwZonePlan.safeWidthMm)} mm`
              : isEs
              ? "⚠ Cuchara toca tornillos"
              : "⚠ Spoon enters screw zone"}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: MACH3 MULTI-OP CAM & TOLERANCES */}
          {tab === "cam" && (
            <div className="space-y-4">
              {/* Top Mode & Tolerance Bar */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <div>
                  <span className={labelCls}>{isEs ? "Modo de Herramienta" : "Tooling Mode"}</span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => onChangePrecision({ ...precision, multiToolMode: true })}
                      className={`py-1 rounded text-[9.5px] font-bold border ${
                        precision.multiToolMode
                          ? "bg-amber-500/20 border-amber-400/70 text-amber-200"
                          : "bg-slate-900/60 border-slate-700 text-slate-400"
                      }`}
                    >
                      {isEs ? "Multi (T1–T4)" : "Multi (T1–T4)"}
                    </button>
                    <button
                      onClick={() => onChangePrecision({ ...precision, multiToolMode: false })}
                      className={`py-1 rounded text-[9.5px] font-bold border ${
                        !precision.multiToolMode
                          ? "bg-amber-500/20 border-amber-400/70 text-amber-200"
                          : "bg-slate-900/60 border-slate-700 text-slate-400"
                      }`}
                    >
                      {isEs ? "1 Fresa (T1)" : "Single (T1)"}
                    </button>
                  </div>
                </div>

                <div>
                  <span className={labelCls}>
                    {isEs ? "Tolerancia Cordal (mm)" : "Chordal Tolerance (mm)"}
                  </span>
                  <input
                    type="number"
                    step={0.005}
                    min={0.005}
                    max={0.25}
                    value={precision.toleranceMm}
                    onChange={(e) =>
                      onChangePrecision({
                        ...precision,
                        toleranceMm: Math.max(0.005, Math.min(0.25, parseFloat(e.target.value) || 0.025)),
                      })
                    }
                    className={inputCls}
                  />
                </div>

                <div>
                  <span className={labelCls}>
                    {isEs ? "Sobremetal Acabado (mm)" : "Finish Allowance (mm)"}
                  </span>
                  <input
                    type="number"
                    step={0.05}
                    min={0}
                    max={2.0}
                    value={precision.finishAllowanceMm}
                    onChange={(e) =>
                      onChangePrecision({
                        ...precision,
                        finishAllowanceMm: Math.max(0, Math.min(2, parseFloat(e.target.value) || 0)),
                      })
                    }
                    className={inputCls}
                  />
                </div>

                <div>
                  <span className={labelCls}>
                    {isEs ? "Modo Movimiento Mach3" : "Mach3 Motion Mode"}
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => onChangePrecision({ ...precision, cvMode: "constant_velocity" })}
                      className={`py-1 rounded text-[9px] font-bold border ${
                        precision.cvMode === "constant_velocity"
                          ? "bg-cyan-500/20 border-cyan-400/70 text-cyan-200"
                          : "bg-slate-900/60 border-slate-700 text-slate-400"
                      }`}
                    >
                      G64 CV
                    </button>
                    <button
                      onClick={() => onChangePrecision({ ...precision, cvMode: "exact_stop" })}
                      className={`py-1 rounded text-[9px] font-bold border ${
                        precision.cvMode === "exact_stop"
                          ? "bg-cyan-500/20 border-cyan-400/70 text-cyan-200"
                          : "bg-slate-900/60 border-slate-700 text-slate-400"
                      }`}
                    >
                      G61 Exact
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Smooth Summary & Auto-Optimize */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-950/35 border border-emerald-500/25">
                <div className="flex flex-wrap items-center gap-3 text-[10px] tabular-nums">
                  <span className="flex items-center gap-1 text-emerald-300 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {bedFitsSpoon
                      ? isEs
                        ? "Cabe en cama Mach3 1220×2440 mm"
                        : "Fits Mach3 1220×2440 mm bed"
                      : isEs
                      ? "Excede cama CNC"
                      : "Exceeds CNC bed"}
                  </span>
                  <span className="text-slate-300">
                    {isEs ? "Cresta estimada:" : "Est. cusp:"}{" "}
                    <strong className={cuspUm <= 18 ? "text-emerald-300" : "text-amber-300"}>
                      {cuspUm} µm
                    </strong>
                  </span>
                  {program && (
                    <span className="text-slate-300">
                      {program.estMinutes} min · {program.totalLines} {isEs ? "líneas" : "lines"}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={applySmoothPreset}
                    className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-[9.5px] font-bold flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    {isEs ? "Optimizar Acabado Espejo" : "Auto-Tune Mirror Finish"}
                  </button>
                  <label className="flex items-center gap-1.5 text-[9.5px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={precision.manualToolChangePause}
                      onChange={(e) =>
                        onChangePrecision({ ...precision, manualToolChangePause: e.target.checked })
                      }
                      className="accent-cyan-400"
                    />
                    {isEs ? "Pausa M0 cambio fresa" : "M0 tool-change pause"}
                  </label>
                </div>
              </div>

              {/* Mexican Hardwood Presets & Saved Workshop Bit Library */}
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[9.5px] font-bold uppercase text-amber-300">
                      Mexican Hardwood Presets · Maderas Mexicanas
                    </span>
                    <div className="text-[8.5px] text-slate-400">
                      {activeWoodTip ?? "Selecciona una madera para aplicar RPM, avance, paso y tolerancia recomendados."}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MEXICAN_HARDWOOD_PRESETS.map((wood) => (
                      <button
                        key={wood.id}
                        onClick={() => {
                          onChangePrecision(applyHardwoodPresetToPrecision(precision, wood));
                          setActiveWoodTip(`${wood.nameEs} (${wood.densityGcm3} g/cm³): ${wood.guideEs}`);
                          flash(`Preset applied: ${wood.nameEn}`);
                        }}
                        className="px-2 py-1 rounded border border-white/12 bg-slate-900/80 hover:border-amber-400/60 hover:bg-amber-500/12 text-[9px] font-bold text-slate-200 flex items-center gap-1.5 transition-colors"
                        title={wood.guideEs}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0 border border-white/25"
                          style={{ backgroundColor: wood.swatchHex }}
                        />
                        {wood.nameEn}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Persistent Workshop Bit Library */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                  <span className="text-[8.5px] font-bold uppercase text-slate-400 shrink-0">
                    Saved Bit Library:
                  </span>
                  <input
                    type="text"
                    value={libraryName}
                    onChange={(e) => setLibraryName(e.target.value)}
                    placeholder="Recipe name (e.g. Parota 3.175mm)"
                    className="bg-slate-900/90 border border-slate-700/80 rounded px-2 py-1 text-[9.5px] font-mono text-slate-100 w-48 focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={() => {
                      const next = saveToolLibraryEntry(
                        libraryName || `${woodName} T1-T4`,
                        precision
                      );
                      setSavedLibrary(next);
                      setLibraryName("");
                      flash("Tool recipe saved to library");
                    }}
                    className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 text-[9px] font-bold"
                  >
                    Save Preset
                  </button>
                  <div className="flex flex-wrap gap-1">
                    {savedLibrary.map((entry) => (
                      <div
                        key={entry.id}
                        className="inline-flex items-center rounded border border-white/12 bg-slate-900/70 overflow-hidden"
                      >
                        <button
                          onClick={() => {
                            onChangePrecision(entry.precision);
                            flash(`Loaded: ${entry.name}`);
                          }}
                          className="px-2 py-0.5 text-[8.5px] font-bold text-slate-200 hover:bg-white/10"
                          title={`Load saved tooling (${entry.savedAt})`}
                        >
                          {entry.name}
                        </button>
                        <button
                          onClick={() => {
                            setSavedLibrary(deleteToolLibraryEntry(entry.id));
                          }}
                          className="px-1 py-0.5 text-[8.5px] text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                          title="Delete saved preset"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Position A & Position B Same-Place Flip Workstation */}
              <div className="p-3 rounded-xl bg-[#06101e] border border-cyan-500/25 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-bold uppercase text-cyan-300">
                      {isEs
                        ? "Posición A / Posición B · Mismo Punto de Sujeción (Flip-in-Place)"
                        : "Position A / Position B · Same-Place Clamping Flip"}
                    </div>
                    <div className="text-[8.5px] text-slate-400">
                      {isEs
                        ? "Maquina ambas caras con el mismo origen G54 sin mover las prensas fijas"
                        : "Machine both sides using the exact same G54 origin without moving fixed clamps"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onChangeSequence("A")}
                      className={`px-2.5 py-1 rounded border text-[9.5px] font-bold uppercase ${
                        sequence === "A"
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : "bg-slate-900 text-slate-300 border-slate-700 hover:text-white"
                      }`}
                    >
                      {isEs ? "Posición A · Superior" : "Position A · Top"}
                    </button>
                    <button
                      onClick={() => onChangeSequence("B")}
                      className={`px-2.5 py-1 rounded border text-[9.5px] font-bold uppercase ${
                        sequence === "B"
                          ? "bg-sky-500 text-slate-950 border-sky-400"
                          : "bg-slate-900 text-slate-300 border-slate-700 hover:text-white"
                      }`}
                    >
                      {isEs ? "Posición B · Reverso" : "Position B · Flip"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  {/* Live Flip Registration Diagram */}
                  <div className="md:col-span-6 p-2 rounded-lg bg-[#040912] border border-white/10">
                    <svg viewBox="0 0 360 116" className="w-full h-28">
                      {/* Fixed Rear Datum Fence (does not move between A & B) */}
                      <rect x="26" y="8" width="308" height="10" rx="2" fill="rgba(245,158,11,0.35)" stroke="#f59e0b" strokeWidth="1" />
                      <text x="180" y="15.5" fill="#fde68a" fontSize="6.5" fontFamily="monospace" textAnchor="middle">
                        {isEs ? "TOPE TRASERO FIJO (NO MOVER EN A → B)" : "FIXED REAR FENCE (LOCKED FOR A → B)"}
                      </text>
                      {/* Stock Footprint (identical for A & B) */}
                      <rect x="34" y="24" width="292" height="62" rx="4" fill="rgba(180,120,62,0.18)" stroke="#d99b52" strokeWidth="1.2" />
                      {/* Centerline Flip Axis */}
                      <line
                        x1={precision.flipAxis === "x" ? 20 : 180}
                        y1={precision.flipAxis === "x" ? 55 : 20}
                        x2={precision.flipAxis === "x" ? 340 : 180}
                        y2={precision.flipAxis === "x" ? 55 : 92}
                        stroke="#22d3ee"
                        strokeDasharray="5 3"
                        strokeWidth="1.2"
                      />
                      {/* Spoon silhouette inside same clamping zone */}
                      <ellipse cx="105" cy="55" rx="38" ry="18" fill={sequence === "A" ? "rgba(245,158,11,0.32)" : "rgba(56,189,248,0.28)"} stroke={sequence === "A" ? "#fbbf24" : "#38bdf8"} strokeWidth="1.3" />
                      <rect x="138" y="49" width="136" height="12" rx="6" fill={sequence === "A" ? "rgba(245,158,11,0.32)" : "rgba(56,189,248,0.28)"} stroke={sequence === "A" ? "#fbbf24" : "#38bdf8"} strokeWidth="1.3" />
                      <text x="180" y="57.5" fill="#f8fafc" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                        {sequence === "A"
                          ? isEs
                            ? "POS A · CUENCO"
                            : "POS A · BOWL"
                          : isEs
                          ? "POS B · ESPALDA"
                          : "POS B · SPINE"}
                      </text>
                      {/* Symmetric A/B Registration Dowel Pins */}
                      {precision.includeIndexPins && (
                        <>
                          <circle cx="48" cy="55" r="5" fill="#22c55e" stroke="#052e16" strokeWidth="1.2" />
                          <circle cx="312" cy="55" r="5" fill="#22c55e" stroke="#052e16" strokeWidth="1.2" />
                          <text x="48" y="72" fill="#86efac" fontSize="6" fontFamily="monospace" textAnchor="middle">PIN Ø{precision.indexPinDiaMm}</text>
                          <text x="312" y="72" fill="#86efac" fontSize="6" fontFamily="monospace" textAnchor="middle">PIN Ø{precision.indexPinDiaMm}</text>
                        </>
                      )}
                      {/* G54 Origin Marker */}
                      <circle cx="34" cy="86" r="3.5" fill="#38bdf8" />
                      <text x="40" y="99" fill="#7dd3fc" fontSize="6.5" fontFamily="monospace">G54 (0,0)</text>
                      {/* Movable Front Cam Clamps (only these release during flip) */}
                      <rect x="64" y="91" width="60" height="12" rx="3" fill="rgba(20,184,166,0.35)" stroke="#14b8a6" strokeWidth="1" />
                      <rect x="236" y="91" width="60" height="12" rx="3" fill="rgba(20,184,166,0.35)" stroke="#14b8a6" strokeWidth="1" />
                      <text x="180" y="100" fill="#5eead4" fontSize="6.5" fontFamily="monospace" textAnchor="middle">
                        {isEs ? "SOLTAR SOLO LEVAS FRONTALES AL VOLTEAR" : "RELEASE FRONT CAMS ONLY TO FLIP"}
                      </text>
                    </svg>
                  </div>

                  {/* Flip Controls & Concise Hints */}
                  <div className="md:col-span-6 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <span className={labelCls}>{isEs ? "Eje de Giro" : "Flip Axis"}</span>
                        <select
                          value={precision.flipAxis}
                          onChange={(e) =>
                            onChangePrecision({ ...precision, flipAxis: e.target.value as "x" | "y" })
                          }
                          className={inputCls}
                        >
                          <option value="x">{isEs ? "Eje X (Frente)" : "X-Axis (Front)"}</option>
                          <option value="y">{isEs ? "Eje Y (Lateral)" : "Y-Axis (Side)"}</option>
                        </select>
                      </div>
                      <div>
                        <span className={labelCls}>{isEs ? "Ø Perno Guía" : "Pin Ø (mm)"}</span>
                        <input
                          type="number"
                          step={1}
                          min={3}
                          max={12}
                          value={precision.indexPinDiaMm}
                          onChange={(e) => {
                            const dia = Math.max(3, Math.min(12, parseFloat(e.target.value) || 6));
                            onChangePrecision({ ...precision, indexPinDiaMm: dia });
                            setClampParams((cp) => ({ ...cp, indexPinDiaMm: dia }));
                          }}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <span className={labelCls}>{isEs ? "Separación" : "Pin Offset"}</span>
                        <input
                          type="number"
                          step={2}
                          min={8}
                          max={60}
                          value={precision.indexPinOffsetMm}
                          onChange={(e) => {
                            const off = Math.max(8, Math.min(60, parseFloat(e.target.value) || 18));
                            onChangePrecision({ ...precision, indexPinOffsetMm: off });
                            setClampParams((cp) => ({
                              ...cp,
                              indexPinSpanMm: Math.round(spoonLengthMm + off * 2),
                            }));
                          }}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <ul className="text-[8.5px] leading-snug text-slate-300 space-y-1 bg-white/[0.025] rounded-lg p-2 border border-white/5">
                      <li>
                        <strong className="text-amber-300">1. {isEs ? "Posición A:" : "Position A:"}</strong>{" "}
                        {isEs
                          ? "Fija el tope trasero y barrena los 2 pernos guía hasta la cama de sacrificio antes de desbastar."
                          : "Lock the rear datum fence and drill both centerline pins into the spoilboard first."}
                      </li>
                      <li>
                        <strong className="text-teal-300">2. {isEs ? "Volteo:" : "Flip:"}</strong>{" "}
                        {isEs
                          ? `Afloja solo las levas frontales, gira 180° sobre eje ${precision.flipAxis.toUpperCase()} y baja directo en los mismos pernos.`
                          : `Release front cams only, flip 180° across ${precision.flipAxis.toUpperCase()}-axis, and seat straight onto the pins.`}
                      </li>
                      <li>
                        <strong className="text-sky-300">3. {isEs ? "Posición B:" : "Position B:"}</strong>{" "}
                        {isEs
                          ? "Conserva el cero G54 XY; usa la cama de sacrificio como Z=0 si buscas espesor exacto sin escalón."
                          : "Keep the same G54 XY zero; reference spoilboard Z if you want zero step ridge between A and B."}
                      </li>
                    </ul>

                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[9px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={precision.includeIndexPins}
                          onChange={(e) =>
                            onChangePrecision({ ...precision, includeIndexPins: e.target.checked })
                          }
                          className="accent-emerald-400"
                        />
                        {isEs ? "Incluir barrenos guía en G-Code A" : "Emit index pin drills in Side A G-Code"}
                      </label>
                      <button
                        onClick={() => {
                          setClampParams((cp) => ({
                            ...cp,
                            kind: "flip_cradle",
                            includeIndexPins: true,
                            indexPinDiaMm: precision.indexPinDiaMm,
                            indexPinSpanMm: Math.round(spoonLengthMm + precision.indexPinOffsetMm * 2),
                          }));
                          setTab("clamps");
                        }}
                        className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[8.5px] font-bold hover:bg-emerald-500/30"
                      >
                        {isEs ? "Cortar Plantilla A/B →" : "Build A/B Flip Jig →"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-Operation Tool Assignment Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {OP_META.map((op) => {
                  const cfg = precision.ops[op.key];
                  const disabled = !precision.multiToolMode && op.key !== "horizontal";
                  return (
                    <div
                      key={op.key}
                      className={`p-3 rounded-xl border space-y-2.5 transition-opacity ${
                        disabled
                          ? "bg-white/[0.015] border-white/5 opacity-55"
                          : "bg-white/[0.03] border-white/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className={`text-[10.5px] font-bold uppercase ${op.accent}`}>
                            T{cfg.toolNumber} · {isEs ? op.es : op.en}
                          </div>
                          <div className="text-[8.5px] text-slate-400">
                            {isEs ? op.descEs : op.descEn}
                          </div>
                        </div>
                        <div className="flex rounded overflow-hidden border border-slate-700">
                          {(["percent", "mm"] as const).map((m) => (
                            <button
                              key={m}
                              disabled={disabled}
                              onClick={() => updateOp(op.key, { stepMode: m })}
                              className={`px-2 py-0.5 text-[8.5px] font-bold ${
                                cfg.stepMode === m
                                  ? "bg-cyan-500 text-slate-950"
                                  : "bg-slate-900 text-slate-400"
                              }`}
                            >
                              {m === "percent" ? "%" : "mm"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <span className={labelCls}>{isEs ? "Tipo de Fresa" : "Tool Type"}</span>
                          <select
                            disabled={disabled}
                            value={cfg.toolType}
                            onChange={(e) =>
                              updateOp(op.key, { toolType: e.target.value as CncToolType })
                            }
                            className={inputCls}
                          >
                            {TOOL_TYPE_OPTIONS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {isEs ? t.es : t.en}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <span className={labelCls}>Ø (mm)</span>
                          <input
                            disabled={disabled}
                            type="number"
                            step={0.125}
                            min={0.5}
                            max={25.4}
                            value={cfg.diameterMm}
                            onChange={(e) =>
                              updateOp(op.key, {
                                diameterMm: Math.max(0.5, parseFloat(e.target.value) || 3.175),
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        <div>
                          <span className={labelCls}>RPM</span>
                          <input
                            disabled={disabled}
                            type="number"
                            step={500}
                            min={3000}
                            max={24000}
                            value={cfg.rpm}
                            onChange={(e) =>
                              updateOp(op.key, { rpm: Math.max(3000, parseInt(e.target.value, 10) || 16000) })
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <span className={labelCls}>{isEs ? "Avance" : "Feed"}</span>
                          <input
                            disabled={disabled}
                            type="number"
                            step={100}
                            min={150}
                            max={12000}
                            value={cfg.feedMmMin}
                            onChange={(e) =>
                              updateOp(op.key, {
                                feedMmMin: Math.max(150, parseInt(e.target.value, 10) || 1200),
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <span className={labelCls}>
                            {cfg.stepMode === "percent"
                              ? isEs
                                ? "Paso %"
                                : "Step %"
                              : isEs
                              ? "Paso mm"
                              : "Step mm"}
                          </span>
                          {cfg.stepMode === "percent" ? (
                            <input
                              disabled={disabled}
                              type="number"
                              step={1}
                              min={2}
                              max={85}
                              value={cfg.stepoverPct}
                              onChange={(e) =>
                                updateOp(op.key, {
                                  stepoverPct: Math.max(2, Math.min(85, parseFloat(e.target.value) || 10)),
                                })
                              }
                              className={inputCls}
                            />
                          ) : (
                            <input
                              disabled={disabled}
                              type="number"
                              step={0.05}
                              min={0.05}
                              max={20}
                              value={cfg.stepoverMm}
                              onChange={(e) =>
                                updateOp(op.key, {
                                  stepoverMm: Math.max(0.05, parseFloat(e.target.value) || 0.25),
                                })
                              }
                              className={inputCls}
                            />
                          )}
                        </div>
                        <div>
                          <span className={labelCls}>Z-Step</span>
                          <input
                            disabled={disabled}
                            type="number"
                            step={0.1}
                            min={0.2}
                            max={12}
                            value={cfg.stepdownMm}
                            onChange={(e) =>
                              updateOp(op.key, {
                                stepdownMm: Math.max(0.2, parseFloat(e.target.value) || 1.5),
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                      <div className="text-[8.5px] text-slate-500 flex justify-between tabular-nums">
                        <span>
                          {isEs ? "Paso lateral:" : "Stepover:"}{" "}
                          <strong className="text-slate-300">
                            {cfg.stepoverMm.toFixed(2)} mm ({cfg.stepoverPct}%)
                          </strong>
                        </span>
                        <span>
                          {isEs ? "Bajada:" : "Plunge:"} {cfg.plungeMmMin} mm/min
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Corner L-Clamp Bounding-Box & Screw Safety Audit */}
              {collisionReport && (
                <div
                  className={`px-3 py-2 rounded-xl border text-[9.5px] flex flex-wrap items-center justify-between gap-2 ${
                    collisionReport.screwHits > 0 || collisionReport.bowlScrewHits > 0 || collisionReport.clampHits > 0
                      ? "bg-red-950/50 border-red-500/60 text-red-200"
                      : "bg-emerald-950/35 border-emerald-500/35 text-emerald-200"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {collisionReport.screwHits > 0 || collisionReport.bowlScrewHits > 0 || collisionReport.clampHits > 0
                        ? `⚠ Hits: L-Clamp ${collisionReport.clampHits} · Path×Screw ${collisionReport.screwHits} · Bowl×Screw ${collisionReport.bowlScrewHits}${
                            collisionReport.collidingScrewIds.length > 0
                              ? ` (${collisionReport.collidingScrewIds
                                  .map((id) => ["FL", "FR", "BL", "BR"][id] ?? `#${id + 1}`)
                                  .join(", ")})`
                              : ""
                          }`
                        : `✓ ${collisionReport.clampBoxes.length} L-Clamp boxes & 4 screw zones clear${
                            collisionReport.minScrewClearanceMm !== null
                              ? ` (min clearance +${collisionReport.minScrewClearanceMm.toFixed(1)} mm)`
                              : ""
                          }`}
                    </span>
                  </div>
                  <span className="text-[8.5px] opacity-85">
                    {collisionReport.screwHits > 0 || collisionReport.bowlScrewHits > 0
                      ? "Guía ES-MX: El cuenco o la trayectoria cruza un tornillo. Amplía el stock o reduce Zona Torn. X."
                      : "Guía ES-MX: Cajas L-Clamp y tornillos libres — listo para Mach3."}
                  </span>
                </div>
              )}

              {/* Mach3 Per-Tool .tap + Combined Master + ZIP Shop Pack */}
              <div className="p-3 rounded-xl bg-[#050d1a] border border-cyan-500/25 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-cyan-300">
                      {isEs
                        ? `Paquete Mach3 · Posición ${sequence} (${splitTapFiles.length} archivos por fresa + Maestro)`
                        : `Mach3 Shop Export · Position ${sequence} (${splitTapFiles.length} per-tool files + Master)`}
                    </div>
                    <div className="text-[8.5px] text-slate-400">
                      {isEs
                        ? `Cama: ${precision.bedWidthMm} × ${precision.bedLengthMm} mm · CV ${precision.cvToleranceMm} mm · Parqueo X${precision.parkXMm} Y${precision.parkYMm} Z${precision.parkZMm}`
                        : `Bed: ${precision.bedWidthMm} × ${precision.bedLengthMm} mm · CV ${precision.cvToleranceMm} mm · Park X${precision.parkXMm} Y${precision.parkYMm} Z${precision.parkZMm}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      disabled={!program}
                      onClick={async () => {
                        if (program) {
                          const { downloadMach3ShopSheetPdf } = await import(
                            "../../export/mach3ShopSheetPdf"
                          );
                          const fn = downloadMach3ShopSheetPdf(program, precision, projectName);
                          flash(`PDF saved: ${fn}`);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-[9.5px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      Shop Sheet PDF
                    </button>
                    <button
                      disabled={!program}
                      onClick={() => {
                        if (program) {
                          downloadMach3SetupScript(
                            program,
                            precision,
                            projectName,
                            language,
                            collisionReport
                          );
                          flash(isEs ? "Hoja Mach3 descargada (.txt)" : "Mach3 setup sheet downloaded");
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-slate-100 text-[9.5px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-amber-300" />
                      Setup (.txt)
                    </button>
                    <button
                      disabled={!program}
                      onClick={() => {
                        if (program) {
                          downloadGcodeFile(program, projectName, collisionReport);
                          flash(isEs ? "Maestro combinado descargado" : "Combined master downloaded");
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[9.5px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Master (.tap)
                    </button>
                    <button
                      disabled={!program}
                      onClick={async () => {
                        if (!program) return;
                        const res = await downloadMach3ShopPackZip(
                          program,
                          precision,
                          projectName,
                          language,
                          collisionReport
                        );
                        flash(
                          isEs
                            ? `ZIP listo: ${res.fileCount} archivos (+PDF)`
                            : `ZIP exported: ${res.fileCount} files (+PDF)`
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[9.5px] font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Pack (.ZIP)
                    </button>
                  </div>
                </div>

                {splitTapFiles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                    {splitTapFiles.map((f) => {
                      const hasWarn = f.content.includes("*** WARNING:");
                      return (
                        <button
                          key={f.id}
                          onClick={() => {
                            downloadMach3SplitFile(f);
                            flash(isEs ? `Descargado ${f.filename}` : `Downloaded ${f.filename}`);
                          }}
                          className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                            hasWarn
                              ? "bg-red-950/35 hover:bg-red-950/55 border-red-500/55 hover:border-red-400"
                              : "bg-white/[0.03] hover:bg-cyan-500/12 border-white/10 hover:border-cyan-400/45"
                          }`}
                          title={
                            hasWarn
                              ? `${f.filename} — contains clearance warning comments`
                              : f.filename
                          }
                        >
                          <div className="min-w-0">
                            <div className="text-[9.5px] font-bold text-slate-100 truncate flex items-center gap-1.5">
                              <span className="truncate">{isEs ? f.labelEs : f.labelEn}</span>
                              {hasWarn && (
                                <span className="text-[8px] font-bold text-red-300 shrink-0">
                                  ⚠ WARN
                                </span>
                              )}
                            </div>
                            <div className="text-[8px] text-slate-400 tabular-nums truncate">
                              T{f.toolNumber ?? 1} · Ø{f.toolDiaMm.toFixed(2)}mm · {f.moveCount} mov · ~{f.estMin}m
                            </div>
                          </div>
                          <Download
                            className={`w-3.5 h-3.5 shrink-0 ${
                              hasWarn ? "text-red-400" : "text-cyan-300"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: 3D STOCK SCANNER & VOLUME FITTER */}
          {tab === "scanner" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-3">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-cyan-300">
                      {isEs ? "Subir Escaneo 3D (.STL / .OBJ)" : "Upload 3D Scan (.STL / .OBJ)"}
                    </span>
                    {uploadedScan && (
                      <button
                        onClick={() => setUploadedScan(null)}
                        className="text-[8.5px] text-amber-300 underline"
                      >
                        {isEs ? "Usar rama paramétrica" : "Use parametric branch"}
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".stl,.obj"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadScan(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-lg border border-dashed border-cyan-400/50 bg-cyan-500/10 hover:bg-cyan-500/18 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    {uploadedScan?.fileName
                      ? uploadedScan.fileName
                      : isEs
                      ? "Cargar STL (binario/ASCII) u OBJ"
                      : "Load STL (binary/ASCII) or OBJ"}
                  </button>
                  {scanError && (
                    <div className="text-[9px] text-red-400 bg-red-950/40 p-1.5 rounded">
                      {scanError}
                    </div>
                  )}
                </div>

                {/* Parametric Semi-Cleaned Branch Modeler */}
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase text-amber-300">
                    {isEs ? "Rama Semi-Limpia Paramétrica" : "Parametric Semi-Cleaned Branch"}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className={labelCls}>{isEs ? "Largo (mm)" : "Length (mm)"}</span>
                      <input
                        type="number"
                        min={100}
                        max={900}
                        value={branchParams.lengthMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, lengthMm: Number(e.target.value) || 240 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Curvatura / Arco" : "Bow / Arch (mm)"}</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        max={30}
                        value={branchParams.bowMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, bowMm: Number(e.target.value) || 0 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Ø Base / Cuenco" : "Root Ø (mm)"}</span>
                      <input
                        type="number"
                        min={24}
                        max={200}
                        value={branchParams.startDiaMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, startDiaMm: Number(e.target.value) || 68 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Ø Centro / Medio" : "Mid Ø (mm)"}</span>
                      <input
                        type="number"
                        min={20}
                        max={200}
                        value={
                          branchParams.midDiaMm ??
                          Math.round((branchParams.startDiaMm + branchParams.endDiaMm) * 0.5)
                        }
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, midDiaMm: Number(e.target.value) || 60 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Ø Punta / Mango" : "Tip Ø (mm)"}</span>
                      <input
                        type="number"
                        min={20}
                        max={160}
                        value={branchParams.endDiaMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, endDiaMm: Number(e.target.value) || 48 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Irregularidad Nudos" : "Knot Relief (mm)"}</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        max={12}
                        value={branchParams.knotAmpMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, knotAmpMm: Number(e.target.value) || 0 });
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div className="col-span-2">
                      <span className={labelCls}>{isEs ? "Cara Plana Base / Desbaste Skim (mm)" : "Flat Datum / Skim Depth (mm)"}</span>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        max={30}
                        value={branchParams.barkFlatMm}
                        onChange={(e) => {
                          setUploadedScan(null);
                          setBranchParams({ ...branchParams, barkFlatMm: Number(e.target.value) || 0 });
                        }}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {/* Spoon Nudge & Rotate Inside 3D Branch Silhouette */}
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[8.5px] uppercase font-bold text-cyan-300">
                        {isEs ? "Ubicar Cuchara en la Rama" : "Spoon Fit Inside Branch"}
                      </span>
                      <button
                        onClick={() =>
                          setBranchParams({
                            ...branchParams,
                            spoonOffsetXMm: 0,
                            spoonOffsetZMm: 0,
                            spoonRotDeg: 0,
                          })
                        }
                        className="text-[7.5px] uppercase text-slate-400 hover:text-white underline"
                      >
                        {isEs ? "Centrar" : "Center"}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <span className={labelCls}>Offset X</span>
                        <input
                          type="number"
                          step={2}
                          min={-40}
                          max={40}
                          value={branchParams.spoonOffsetXMm ?? 0}
                          onChange={(e) =>
                            setBranchParams({
                              ...branchParams,
                              spoonOffsetXMm: Number(e.target.value) || 0,
                            })
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <span className={labelCls}>Offset Z</span>
                        <input
                          type="number"
                          step={2}
                          min={-30}
                          max={30}
                          value={branchParams.spoonOffsetZMm ?? 0}
                          onChange={(e) =>
                            setBranchParams({
                              ...branchParams,
                              spoonOffsetZMm: Number(e.target.value) || 0,
                            })
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <span className={labelCls}>Rotate °</span>
                        <input
                          type="number"
                          step={1}
                          min={-25}
                          max={25}
                          value={branchParams.spoonRotDeg ?? 0}
                          onChange={(e) =>
                            setBranchParams({
                              ...branchParams,
                              spoonRotDeg: Number(e.target.value) || 0,
                            })
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <p className="text-[7.8px] text-slate-400 leading-snug">
                      {isEs
                        ? "Ajusta X, Z y giro para esquivar nudos o grietas dentro de la corteza antes de fijar."
                        : "Guía ES-MX: Mueve X, Z y giro para esquivar nudos o grietas dentro de la rama."}
                    </p>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="space-y-1.5">
                  <button
                    onClick={() => {
                      onSendScannedStockToTable(activeVolume, branchParams);
                      setClampParams((prev) => ({
                        ...prev,
                        kind: "l_corner_4pt",
                        stockForm: "cylindrical_bark",
                        stockLengthMm: Math.round(activeVolume.lengthMm),
                        stockWidthMm: Math.round(activeVolume.widthMm),
                        stockThicknessMm: Math.max(18, Math.round(activeVolume.thicknessMm)),
                        branchDiameterMm: activeVolume.recommendedClampDiaMm,
                      }));
                      flash(
                        isEs
                          ? "Volumen con prensas L-Clamp enviado a la mesa 3D"
                          : "Branch stock + L-Clamp zones sent to 3D table"
                      );
                    }}
                    className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10.5px] font-bold uppercase"
                  >
                    {isEs ? "Enviar Rama y Zonas de Tornillos a la Mesa 3D" : "Send Branch Stock & Screw Zones to Table"}
                  </button>
                  <button
                    onClick={() => {
                      const skim = buildBranchDatumSkimTap(branchParams, {
                        woodName,
                        feedMmMin: Math.min(2400, precision.ops.horizontal.feedMmMin || 1800),
                        rpm: precision.ops.horizontal.rpm || 14000,
                      });
                      downloadTextFile(skim.gcode, skim.fileName);
                      flash(
                        `Skim-pass .tap saved (${skim.passes} Z-passes, ~${skim.estMinutes} min)`
                      );
                    }}
                    className="w-full py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[9.5px] font-bold uppercase flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {`Auto-Skim Datum Pass (.TAP · ${Math.max(2, Math.round(branchParams.barkFlatMm || 8))}mm)`}
                  </button>
                  <button
                    onClick={() => {
                      setClampParams((prev) => ({
                        ...prev,
                        kind: "l_corner_4pt",
                        stockForm: "cylindrical_bark",
                        stockLengthMm: Math.round(activeVolume.lengthMm),
                        stockWidthMm: Math.round(activeVolume.widthMm),
                        stockThicknessMm: Math.max(18, Math.round(activeVolume.thicknessMm)),
                        branchDiameterMm: activeVolume.recommendedClampDiaMm,
                      }));
                      setTab("clamps");
                    }}
                    className="w-full py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-cyan-200 text-[9.5px] font-bold uppercase"
                  >
                    {isEs
                      ? `Ajustar 4 L-Clamps para Rama Ø${activeVolume.recommendedClampDiaMm} mm →`
                      : `Design 4-Pt L-Clamps for Ø${activeVolume.recommendedClampDiaMm} mm Bark →`}
                  </button>
                </div>
              </div>

              {/* Live Measurements + SVG Orthographic Preview */}
              <div className="md:col-span-7 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      k: isEs ? "Volumen Real" : "True Volume",
                      v: `${activeVolume.volumeCm3} cm³`,
                      c: "text-cyan-300",
                    },
                    {
                      k: isEs ? "Dimensiones" : "Bounding Box",
                      v: `${Math.round(activeVolume.lengthMm)}×${Math.round(activeVolume.widthMm)}×${Math.round(activeVolume.thicknessMm)}`,
                      c: "text-white",
                    },
                    {
                      k: isEs ? "Peso Est." : "Est. Weight",
                      v: `${activeVolume.estimatedWeightG} g`,
                      c: "text-amber-300",
                    },
                    {
                      k: isEs ? "Merma" : "Waste",
                      v: `${activeVolume.wastePct}%`,
                      c: activeVolume.fitOk ? "text-emerald-300" : "text-red-400",
                    },
                  ].map((stat) => (
                    <div
                      key={stat.k}
                      className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10"
                    >
                      <div className="text-[7.5px] uppercase text-slate-400">{stat.k}</div>
                      <div className={`text-[12px] font-bold tabular-nums mt-0.5 ${stat.c}`}>
                        {stat.v}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Fit Status Banner */}
                <div
                  className={`px-3 py-2 rounded-lg border text-[10px] font-bold flex items-center justify-between gap-2 ${
                    activeVolume.fitOk
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                      : "bg-red-950/40 border-red-500/40 text-red-300"
                  }`}
                >
                  <span>
                    {activeVolume.fitOk
                      ? isEs
                        ? `✓ La cuchara (${Math.round(spoonLengthMm)}×${Math.round(spoonWidthMm)} mm) cabe dentro de la rama`
                        : `✓ Spoon (${Math.round(spoonLengthMm)}×${Math.round(spoonWidthMm)} mm) fits inside stock volume`
                      : isEs
                      ? `⚠ Volumen ajustado: revisa márgenes en largo/ancho/espesor`
                      : `⚠ Tight fit: increase branch size or scale spoon down`}
                  </span>
                  <span className="text-[9px] tabular-nums opacity-85">
                    +{activeVolume.minMarginXMm} / +{activeVolume.minMarginWMm} / +{activeVolume.minMarginTMm} mm
                  </span>
                </div>

                {/* SVG Top + Cross-Section Overlay */}
                <div className="p-3 rounded-xl bg-[#040812] border border-white/10 space-y-2">
                  <div className="text-[8.5px] uppercase text-slate-400 flex justify-between">
                    <span>
                      {isEs
                        ? `Vista Superior (XY) · ${woodName}`
                        : `Top View (XY) · ${woodName}`}
                    </span>
                    <span>
                      {activeVolume.triangleCount} {isEs ? "triángulos" : "tris"} ·{" "}
                      {activeVolume.surfaceAreaCm2} cm²
                    </span>
                  </div>
                  <svg
                    viewBox={`${-activeVolume.lengthMm * 0.58} ${-activeVolume.widthMm * 0.72} ${activeVolume.lengthMm * 1.16} ${activeVolume.widthMm * 1.44}`}
                    className="w-full h-40 bg-[#070d18] rounded border border-white/5"
                  >
                    <path
                      d={buildSvgPoly(activeVolume.topOutline)}
                      fill="rgba(180, 120, 62, 0.25)"
                      stroke="#d99b52"
                      strokeWidth={Math.max(1.2, activeVolume.lengthMm * 0.008)}
                    />
                    {/* Target spoon bounding silhouette (nudged & rotated live inside 3-station branch) */}
                    <g
                      transform={`translate(${branchParams.spoonOffsetXMm ?? 0} ${
                        branchParams.spoonOffsetZMm ?? 0
                      }) rotate(${branchParams.spoonRotDeg ?? 0})`}
                    >
                      <rect
                        x={-spoonLengthMm * 0.5}
                        y={-spoonWidthMm * 0.5}
                        width={spoonLengthMm}
                        height={spoonWidthMm}
                        rx={spoonWidthMm * 0.4}
                        fill="rgba(56, 189, 248, 0.18)"
                        stroke="#38bdf8"
                        strokeDasharray="4 3"
                        strokeWidth={Math.max(1, activeVolume.lengthMm * 0.006)}
                      />
                    </g>
                    {/* 3-station reference ticks (Root / Mid / Tip) */}
                    {[-0.48, 0, 0.48].map((frac, idx) => (
                      <line
                        key={idx}
                        x1={activeVolume.lengthMm * frac}
                        y1={-activeVolume.widthMm * 0.62}
                        x2={activeVolume.lengthMm * frac}
                        y2={activeVolume.widthMm * 0.62}
                        stroke="rgba(251, 191, 36, 0.32)"
                        strokeDasharray="3 3"
                        strokeWidth={Math.max(0.7, activeVolume.lengthMm * 0.004)}
                      />
                    ))}
                  </svg>

                  <div className="text-[8.5px] uppercase text-slate-400 flex justify-between">
                    <span>{isEs ? "Sección Transversal + Cuna de Prensa" : "Cross-Section + Clamp Cradle"}</span>
                    <span>Ø {activeVolume.recommendedClampDiaMm} mm</span>
                  </div>
                  <svg
                    viewBox={`${-Math.max(60, activeVolume.widthMm) * 0.85} ${-Math.max(60, activeVolume.thicknessMm) * 0.85} ${Math.max(60, activeVolume.widthMm) * 1.7} ${Math.max(60, activeVolume.thicknessMm) * 1.7}`}
                    className="w-full h-28 bg-[#070d18] rounded border border-white/5"
                  >
                    <path
                      d={buildSvgPoly(activeVolume.crossSection)}
                      fill="rgba(180, 120, 62, 0.28)"
                      stroke="#d99b52"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={0}
                      cy={0}
                      r={activeVolume.recommendedClampDiaMm * 0.5}
                      fill="none"
                      stroke="#22d3ee"
                      strokeDasharray="3 3"
                      strokeWidth={1.1}
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {/* TAB: 4-POINT 12/18MM PLYWOOD CORNER L-CLAMP GENERATOR & SCREW ZONES */}
          {tab === "clamps" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-2.5">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      {isEs ? "Prensas L de 4 Puntos (Triplay 12/18mm)" : "4-Point Corner L-Clamp (12/18mm Ply)"}
                    </span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-bold">
                      {clampLayout.partCount} PCS
                    </span>
                  </div>

                  {/* Clamp Kind Picker */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "l_corner_4pt", en: "4-Pt Corner L-Clamp (Table + Stock Screw)", es: "Escuadra L 4-Puntos (Mesa + Madera)" },
                        { id: "flip_cradle", en: "A/B Flip-Jig Plate", es: "Plantilla Volteo A/B" },
                        { id: "v_cradle", en: "V-Jaw Bark Cradle", es: "Cuna en V p/ Corteza" },
                        { id: "cam_holddown", en: "Cam-Lock Spiral", es: "Leva Excéntrica" },
                        { id: "fork_slot", en: "Fork Strap Clamp", es: "Brida Ranurada" },
                        { id: "corner_brace", en: "1-Piece Datum L-Stop", es: "Tope Escuadra 1 Pza" },
                      ] as Array<{ id: PlywoodClampKind; en: string; es: string }>
                    ).map((k) => (
                      <button
                        key={k.id}
                        onClick={() =>
                          setClampParams({
                            ...clampParams,
                            kind: k.id,
                            quantity: k.id === "l_corner_4pt" ? 4 : k.id === "flip_cradle" ? 1 : Math.max(2, clampParams.quantity),
                          })
                        }
                        className={`px-2 py-1.5 rounded text-[9px] font-bold border text-left ${
                          k.id === "l_corner_4pt" ? "col-span-2" : ""
                        } ${
                          clampParams.kind === k.id
                            ? "bg-amber-500/20 border-amber-400/70 text-amber-200"
                            : "bg-slate-900/60 border-slate-700 text-slate-400 hover:text-white"
                        }`}
                      >
                        {isEs ? k.es : k.en}
                      </button>
                    ))}
                  </div>

                  {/* Plywood 12 mm / 18 mm Selector + Screw Specs */}
                  <div className="p-2 rounded-lg bg-[#050b16] border border-cyan-500/25 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[8px] uppercase font-bold text-cyan-300">
                        {isEs ? "Espesor de Triplay (Estructural)" : "Plywood Sheet Thickness"}
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        {([12, 18] as const).map((th) => (
                          <button
                            key={th}
                            onClick={() => setClampParams({ ...clampParams, plywoodThicknessMm: th })}
                            className={`px-2.5 py-0.5 rounded text-[9px] font-bold border ${
                              (clampParams.plywoodThicknessMm <= 14.5 ? 12 : 18) === th
                                ? "bg-cyan-500/25 border-cyan-400 text-cyan-100"
                                : "bg-slate-900/70 border-slate-700 text-slate-400"
                            }`}
                          >
                            {th} mm
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[7.8px] text-slate-300 tabular-nums">
                      <div>
                        <span className="text-slate-500">{isEs ? "Mesa:" : "Table:"} </span>
                        {clampLayout.screwRec.tableScrewLabel}
                      </div>
                      <div>
                        <span className="text-slate-500">{isEs ? "Stock:" : "Stock:"} </span>
                        {clampLayout.screwRec.stockScrewLabel}
                      </div>
                      <div>
                        <span className="text-slate-500">{isEs ? "Caja/Espiga:" : "Mortise:"} </span>
                        {clampLayout.screwRec.mortiseWidthMm} mm
                      </div>
                      <div>
                        <span className="text-slate-500">{isEs ? "Guía / Avell.:" : "Pilot / Csk:"} </span>
                        Ø{clampLayout.screwRec.pilotDrillMm} / Ø{clampLayout.screwRec.countersinkMm}
                      </div>
                    </div>
                    <p className="text-[8px] leading-snug text-amber-200/85 pt-0.5">
                      {clampLayout.screwRec.guideEs}
                    </p>
                  </div>

                  {/* Stock Material Geometry: Flat/Slabbed vs Cylindrical + Natural Bark */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "slabbed", en: "Flat / Slabbed Billet", es: "Bloque / Tabla Plana" },
                        { id: "cylindrical_bark", en: "Cylindrical + Bark", es: "Rama Cilíndrica c/ Corteza" },
                      ] as Array<{ id: ClampStockForm; en: string; es: string }>
                    ).map((sf) => (
                      <button
                        key={sf.id}
                        onClick={() => setClampParams({ ...clampParams, stockForm: sf.id })}
                        className={`px-2 py-1.5 rounded text-[8.5px] font-bold border ${
                          clampParams.stockForm === sf.id
                            ? "bg-emerald-500/20 border-emerald-400/70 text-emerald-200"
                            : "bg-slate-900/60 border-slate-700 text-slate-400"
                        }`}
                      >
                        {isEs ? sf.es : sf.en}
                      </button>
                    ))}
                  </div>

                  {/* Core Parameters (Stock + Screw Keep-Out + CNC Sheet) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className={labelCls}>{isEs ? "Largo Stock" : "Stock L mm"}</span>
                      <input
                        type="number"
                        min={120}
                        max={600}
                        value={clampParams.stockLengthMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, stockLengthMm: Number(e.target.value) || 270 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Ancho Stock" : "Stock W mm"}</span>
                      <input
                        type="number"
                        min={40}
                        max={300}
                        value={clampParams.stockWidthMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, stockWidthMm: Number(e.target.value) || 86 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Espesor/Ø" : "Thick/Ø mm"}</span>
                      <input
                        type="number"
                        min={16}
                        max={160}
                        value={clampParams.stockForm === "cylindrical_bark" ? clampParams.branchDiameterMm : clampParams.stockThicknessMm}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 40;
                          setClampParams(
                            clampParams.stockForm === "cylindrical_bark"
                              ? { ...clampParams, branchDiameterMm: v, stockThicknessMm: v, stockWidthMm: Math.max(40, v) }
                              : { ...clampParams, stockThicknessMm: v }
                          );
                        }}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Zona Torn. X" : "Screw Inset"}</span>
                      <input
                        type="number"
                        min={8}
                        max={55}
                        value={clampParams.screwInsetMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, screwInsetMm: Number(e.target.value) || 18 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Prof. Torn." : "Screw Depth"}</span>
                      <input
                        type="number"
                        min={8}
                        max={45}
                        value={clampParams.screwDepthMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, screwDepthMm: Number(e.target.value) || 20 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Cantidad" : "Qty"}</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={clampParams.quantity}
                        onChange={(e) =>
                          setClampParams({
                            ...clampParams,
                            quantity: Math.max(1, Math.min(12, parseInt(e.target.value, 10) || 4)),
                          })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Fresa Ø" : "Bit Ø"}</span>
                      <input
                        type="number"
                        step={0.125}
                        min={2}
                        max={12.7}
                        value={clampParams.toolDiameterMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, toolDiameterMm: Number(e.target.value) || 6.35 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Kerf mm" : "Kerf mm"}</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={1.2}
                        value={clampParams.kerfToleranceMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, kerfToleranceMm: Number(e.target.value) || 0.25 })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <span className={labelCls}>{isEs ? "Paso Z" : "Z-Step"}</span>
                      <input
                        type="number"
                        step={0.5}
                        min={1}
                        max={12}
                        value={clampParams.stepdownMm}
                        onChange={(e) =>
                          setClampParams({ ...clampParams, stepdownMm: Number(e.target.value) || 4.5 })
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {/* Toggle options */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 text-[8.5px]">
                    <label className="flex items-center gap-1 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={clampParams.includeGusset}
                        onChange={(e) => setClampParams({ ...clampParams, includeGusset: e.target.checked })}
                        className="accent-amber-400"
                      />
                      {isEs ? "Costillas 90°" : "90° Gussets"}
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={clampParams.dogboneFillets}
                        onChange={(e) => setClampParams({ ...clampParams, dogboneFillets: e.target.checked })}
                        className="accent-purple-400"
                      />
                      {isEs ? "Dogbone" : "Dogbone"}
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={clampParams.includeIndexPins}
                        onChange={(e) => setClampParams({ ...clampParams, includeIndexPins: e.target.checked })}
                        className="accent-emerald-400"
                      />
                      {isEs ? `Pernos A/B` : `A/B Pins`}
                    </label>
                  </div>
                </div>

                {/* Primary Pipeline Action: Send 4-Pt L-Clamps & Screw Keep-Out Zones to 3D Table */}
                {onApplyClampConfigToTable && (
                  <button
                    onClick={() => {
                      const ply: 12 | 18 = clampParams.plywoodThicknessMm <= 14.5 ? 12 : 18;
                      onApplyClampConfigToTable({
                        plywoodThicknessMm: ply,
                        screwInsetMm: clampParams.screwInsetMm,
                        screwDepthMm: clampParams.screwDepthMm,
                        includeGusset: clampParams.includeGusset,
                        cylindricalBark: clampParams.stockForm === "cylindrical_bark",
                        stockLengthMm: clampParams.stockLengthMm,
                        stockWidthMm: clampParams.stockWidthMm,
                        stockThicknessMm:
                          clampParams.stockForm === "cylindrical_bark"
                            ? clampParams.branchDiameterMm
                            : clampParams.stockThicknessMm,
                      });
                      flash(
                        isEs
                          ? `4 L-Clamps (${ply}mm) y zonas de tornillos aplicadas a la mesa 3D`
                          : `4-Pt L-Clamps (${ply}mm) & screw zones applied to 3D table`
                      );
                    }}
                    className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold uppercase"
                  >
                    {isEs
                      ? `Aplicar 4 L-Clamps (${clampLayout.screwRec.plywoodMm}mm) y Zonas Seguras en 3D`
                      : `Apply 4-Pt L-Clamps (${clampLayout.screwRec.plywoodMm}mm) & Screw Zones to 3D`}
                  </button>
                )}

                {/* Exports */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      downloadTextFile(
                        clampLayout.svgExportString,
                        `l_clamps_${clampLayout.screwRec.plywoodMm}mm_${clampParams.stockForm}.svg`,
                        "image/svg+xml"
                      );
                      flash(isEs ? "SVG limpio descargado" : "Clean CAD SVG downloaded");
                    }}
                    className="py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[9.5px] font-bold"
                  >
                    .SVG
                  </button>
                  <button
                    onClick={() => {
                      downloadTextFile(
                        clampLayout.dxfString,
                        `l_clamps_${clampLayout.screwRec.plywoodMm}mm_${clampParams.stockForm}.dxf`,
                        "application/dxf"
                      );
                      flash(isEs ? "DXF por capas descargado" : "Layered DXF downloaded");
                    }}
                    className="py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[9.5px] font-bold"
                  >
                    .DXF
                  </button>
                  <button
                    onClick={() => {
                      downloadTextFile(
                        clampLayout.gcodeString,
                        `l_clamps_${clampLayout.screwRec.plywoodMm}mm_${clampParams.stockForm}_mach3.tap`
                      );
                      flash(isEs ? "G-Code Mach3 descargado" : "Mach3 G-Code downloaded");
                    }}
                    className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[9.5px] font-bold"
                  >
                    Mach3 .TAP
                  </button>
                </div>
              </div>

              {/* Right Column: Dual Preview (4-Point Screw Zone Map + Nested 12/18mm Plywood Cut Sheet) */}
              <div className="md:col-span-7 p-3 rounded-xl bg-[#040812] border border-white/10 flex flex-col space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px]">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "both", label: isEs ? "Ambos" : "Both" },
                        { id: "map", label: isEs ? "Mapa Tornillos" : "Screw Map" },
                        { id: "sheet", label: isEs ? "Hoja Triplay" : "Cut Sheet" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setClampViewMode(m.id)}
                        className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase border ${
                          clampViewMode === m.id
                            ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200"
                            : "bg-slate-900/60 border-slate-700 text-slate-400"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-emerald-300 font-bold tabular-nums">
                    {clampLayout.usedWidthMm}×{clampLayout.usedHeightMm} mm · {clampLayout.passes} Z · ~{clampLayout.estMinutes} min ·{" "}
                    {clampLayout.fitsBed ? "OK 1.22×2.44m" : "EXCEEDS BED"}
                  </span>
                </div>

                {/* Top Preview: 4-Point Corner L-Clamp & Screw Keep-Out Map */}
                {(clampViewMode === "both" || clampViewMode === "map") && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[8px] uppercase text-slate-400">
                      <span>
                        {isEs
                          ? "Esquema Superior · Sujeción en 4 Esquinas + Zonas Prohibidas p/ Tornillos"
                          : "Top Setup Map · 4-Corner L-Clamps & Screw Keep-Out Zones"}
                      </span>
                      <span className={screwZonePlan.fitsSpoon ? "text-emerald-300 font-bold" : "text-red-400 font-bold"}>
                        {screwZonePlan.safeLengthMm} × {screwZonePlan.safeWidthMm} mm
                      </span>
                    </div>
                    <div
                      className={`w-full ${clampViewMode === "both" ? "h-[168px]" : "h-[330px]"} bg-[#070d18] rounded-lg border border-white/5 flex items-center justify-center p-1.5 overflow-hidden`}
                      dangerouslySetInnerHTML={{ __html: screwZonePlan.setupMapSvgString }}
                    />
                  </div>
                )}

                {/* Bottom Preview: Annotated Nested 12/18 mm Plywood Cut Sheet */}
                {(clampViewMode === "both" || clampViewMode === "sheet") && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[8px] uppercase text-slate-400">
                      <span>
                        {isEs
                          ? `Hoja CNC Anidada · Triplay ${clampLayout.screwRec.plywoodMm} mm`
                          : `Nested CNC Cut Sheet · ${clampLayout.screwRec.plywoodMm} mm Plywood`}
                      </span>
                      <span>
                        {clampLayout.mortiseCount} {isEs ? "cajas" : "mortises"} · {clampLayout.screwHoleCount}{" "}
                        {isEs ? "guías" : "pilots"} · {clampLayout.totalTabs} {isEs ? "pestañas" : "tabs"}
                      </span>
                    </div>
                    <div
                      className={`w-full ${clampViewMode === "both" ? "h-[195px]" : "h-[330px]"} bg-[#070d18] rounded-lg border border-white/5 flex items-center justify-center p-1.5 overflow-hidden`}
                      dangerouslySetInnerHTML={{ __html: clampLayout.svgString }}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[8px] text-slate-400 pt-0.5 border-t border-white/10">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      {isEs ? "Corte" : "Outer"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                      {isEs ? `Caja ${clampLayout.screwRec.mortiseWidthMm}mm` : `Mortise ${clampLayout.screwRec.mortiseWidthMm}mm`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose-400" />
                      {isEs ? "Torn. Madera" : "Wood Screws"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-400" />
                      {isEs ? "Ranura Mesa" : "Table Slot"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-teal-400" />
                      {isEs ? "Pestañas" : "Tabs"}
                    </span>
                  </span>
                  <span className="text-slate-300">
                    {isEs
                      ? "Orden G-code: Cajas → Tornillos → Ranuras → Perímetro"
                      : "Cut order: Mortise → Pilots → Slots → Outer"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

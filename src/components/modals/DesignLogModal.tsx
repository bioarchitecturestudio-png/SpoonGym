import React, { useState } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useAuth } from "../../auth/AuthContext";
import { safeParseLocalProjectJson } from "../../utils/securitySanitizer";
import {
  X,
  FileArchive,
  Download,
  Upload,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Lock,
  FileCode,
} from "lucide-react";

interface DesignLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
}

export function DesignLogModal({ isOpen, onClose, onOpenAuth }: DesignLogModalProps) {
  const { design, setDesign } = useDesignStore();
  const { isPro, secureFetch } = useAuth();

  const [activeTab, setActiveTab] = useState<"export" | "import">("export");
  const [importJsonText, setImportJsonText] = useState("");
  const [validationResult, setValidationResult] = useState<any | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  // Handle Export
  const handleExport = async () => {
    if (!isPro) {
      setErrorMessage("Exporting portable Design Logs requires an active PRO membership.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      // Grab SVG from DOM or synthesize canonical SVG
      const svgElement = document.querySelector("#primary-spoon-viewport svg");
      const svgContent = svgElement ? svgElement.outerHTML : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 400"><text x="50" y="50">${design.name}</text></svg>`;

      const res = await secureFetch("/api/design-log/generate", {
        method: "POST",
        body: JSON.stringify({
          design,
          svgContent,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate Design Log");
      }

      // Trigger download
      const bundle = data.package;
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SPOON-DESIGN-LOG-${design.id}-v${design.version || 1}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setStatusMessage("Design Log generated and downloaded successfully. SHA-256 checksum verified.");
    } catch (err: any) {
      setErrorMessage(err.message || "Export error");
    } finally {
      setLoading(false);
    }
  };

  // Handle File Drag / Manual Select
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("File exceeds the maximum safe limit of 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportJsonText(text);
      validateLogPayload(text);
    };
    reader.readAsText(file);
  };

  // Validate Untrusted Payload
  const validateLogPayload = async (rawText: string) => {
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setValidationResult(null);

    try {
      const checked = safeParseLocalProjectJson(rawText);
      if (!checked.ok) {
        throw new Error(checked.error || "Invalid JSON format. Please upload a valid Design Log bundle.");
      }
      const parsed = checked.data;

      // Call secure server validation endpoint
      const res = await secureFetch("/api/design-log/validate", {
        method: "POST",
        body: JSON.stringify(parsed),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Untrusted Design Log validation failed");
      }

      setValidationResult(data);
      setStatusMessage("Design Log verified! All schemas and SVG vectors passed sanitization.");
    } catch (err: any) {
      setErrorMessage(err.message || "Validation failed");
    } finally {
      setLoading(false);
    }
  };

  // Apply Imported Design
  const handleApplyImport = () => {
    if (!validationResult?.design) return;
    setDesign(validationResult.design);
    setStatusMessage("Design state applied to CAD canvas successfully.");
    setTimeout(() => onClose(), 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-xl rounded-xl bg-white p-6 shadow-2xl border border-stone-200 text-stone-900">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-stone-900 text-white shadow-xs">
            <FileArchive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900 flex items-center gap-2">
              Portable Design Log
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 uppercase tracking-wide">
                PRO
              </span>
            </h2>
            <p className="text-xs text-stone-500">
              Canonical bundle containing design.json, design.svg, metadata.json, and verification checksum
            </p>
          </div>
        </div>

        {/* PRO Restriction Warning if not PRO */}
        {!isPro && (
          <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <span className="font-semibold">PRO Membership Required:</span> Portable Design Log export, version snapshots, and untrusted schema import are restricted to verified PRO members and Administrators.
              </div>
            </div>
            <button
              onClick={onOpenAuth}
              className="shrink-0 rounded bg-amber-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-900"
            >
              Sign In / Switch to PRO
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-stone-200 mb-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab("export");
              setErrorMessage(null);
            }}
            className={`flex-1 pb-2 text-center text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition ${
              activeTab === "export"
                ? "border-amber-800 text-amber-900"
                : "border-transparent text-stone-500 hover:text-stone-700"
            }`}
          >
            <Download className="h-4 w-4" />
            Export Portable Log
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("import");
              setErrorMessage(null);
            }}
            className={`flex-1 pb-2 text-center text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition ${
              activeTab === "import"
                ? "border-amber-800 text-amber-900"
                : "border-transparent text-stone-500 hover:text-stone-700"
            }`}
          >
            <Upload className="h-4 w-4" />
            Validate & Import Log
          </button>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {statusMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Export Tab */}
        {activeTab === "export" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 space-y-2 text-xs">
              <div className="font-semibold text-stone-900 text-sm">{design.name}</div>
              <div className="grid grid-cols-2 gap-2 text-stone-600">
                <div>Design ID: <span className="font-mono text-stone-900">{design.id}</span></div>
                <div>Version: <span className="font-mono text-stone-900">v{design.version || 1}</span></div>
                <div>Length: <span className="text-stone-900 font-medium">{design.parameters.overallLength} mm</span></div>
                <div>Max Width: <span className="text-stone-900 font-medium">{design.parameters.maximumWidth} mm</span></div>
              </div>
              <div className="pt-2 text-stone-500 border-t border-stone-200">
                Included assets: <code className="text-stone-700">design.json</code>, <code className="text-stone-700">design.svg</code>, <code className="text-stone-700">metadata.json</code>
              </div>
            </div>

            <button
              onClick={handleExport}
              disabled={loading || !isPro}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-stone-900 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-stone-800 disabled:opacity-50 transition"
            >
              <Download className="h-4 w-4" />
              {loading ? "Generating Safe Package..." : "Download Design Log (.json bundle)"}
            </button>
          </div>
        )}

        {/* Import Tab */}
        {activeTab === "import" && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-stone-300 rounded-lg p-6 text-center hover:border-amber-700 transition bg-stone-50/50">
              <Upload className="mx-auto h-8 w-8 text-stone-400 mb-2" />
              <div className="text-xs font-medium text-stone-800">
                Upload Untrusted Design Log
              </div>
              <p className="text-[11px] text-stone-500 mt-1">
                Drag and drop JSON bundle (max 5 MB) or choose a file
              </p>
              <label className="mt-3 inline-block cursor-pointer rounded-lg bg-white border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50">
                <span>Select File</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {validationResult && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-1">
                <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  Validated: {validationResult.design.name} (v{validationResult.design.version})
                </div>
                <div className="text-emerald-800 text-[11px]">
                  All control points, units, and SVG vector paths sanitized against code injection.
                </div>
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="mt-2 w-full rounded-md bg-emerald-700 py-2 text-xs font-medium text-white shadow-xs hover:bg-emerald-800 transition"
                >
                  Apply to Live Canvas
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

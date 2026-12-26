import React from "react";
import { X, Sparkles } from "lucide-react";

interface WhatsNewModalProps {
  isLightStage: boolean;
  isWarmMineral: boolean;
  onClose: () => void;
}

const RELEASES = [
  {
    version: "v1.1",
    title: "Mach3 Layer Trace, Collision Checking & G-Code Import",
    items: [
      "New Mach3 Sim layer-by-layer trace mode with Z-slice cutting plane, isolated/stacked views, and single-layer replay.",
      "External Mach3 (.tap) and GRBL (.nc/.gcode) importer with G20/G21, G90/G91, G2/G3 arc linearization, and auto slice detection.",
      "Deterministic collision checker detecting fixture clamp hits, spoilboard floor over-cuts, low rapid strikes, and surface gouges with 3D beacons.",
      "Compact floating Mach3 DRO readout card with live feed-rate override (50%–150%), keyboard shortcuts, and smart virtual woodcraft context.",
    ],
  },
  {
    version: "v1.0",
    title: "SpoonGym — Generative spoon generator",
    items: [
      "Rebranded to SpoonGym with refreshed minimalist vector emblem, opening presentation, metadata, and README.",
      "New Increase / Decrease Mesh Density step controls (24×12 to 240×96) and one-click Refine Topology optimizer.",
      "Curvature-adaptive CDF ring packing, rim-locking Taubin fairing (0×–6×), pure quad-flow wireframe, and live quad quality metrics.",
      "Local zero-API-key woodcraft & CNC Fabrication Advisor plus hardened safe JSON import and annotation sanitization.",
    ],
  },
  {
    version: "v0.9",
    title: "3D Export, Shop Pack & Grain Optimizer",
    items: [
      "Binary STL, Wavefront OBJ (welded normals + optional relief layer), and 3MF exports in mm Z-Up CAD coordinates.",
      "Single-click CNC Shop Pack (.zip) bundling meshes, Seq A/B G-code, SVG/DXF sheets, and a full Setup Sheet.",
      "Live Hankinson grain-angle strength optimizer (-45° to +45°) with 3D wood fiber overlay inside Stress Analytics.",
      "Auto-arranged single active floating panel system keeping the 3D viewport unobstructed.",
    ],
  },
  {
    version: "v0.8",
    title: "Animated Cutting Simulation & 3-Axis G-Code Preview",
    items: [
      "Interactive metric GRBL/LinuxCNC .nc toolpath overlay with Rough, Semi, Finish, Cutout tabs, and G0 rapids.",
      "Real-time subtractive heightfield wood removal simulation with Solid/X-Ray/Ghost billet modes and chip particles.",
      "Live removed volume telemetry (cm³ and %) synchronized to timeline scrubbing and Seq A/B flip.",
    ],
  },
  {
    version: "v0.7",
    title: "Floating Action Tree, 3D Annotations & Remesh Engine",
    items: [
      "Ultra-transparent movable, collapsible Action History Tree with tint presets, frame toggle, and saved position.",
      "3D architectural leader annotations showing volume, mass, surface area, stock waste, bowl mL, and custom pins.",
      "Animated differential growth playback with steps, density, growth rate, and expansion-zone targeting.",
      "Dedicated Remesh tab with uniform, curvature-adaptive, and volume-preserving Taubin fairing modes.",
    ],
  },
  {
    version: "v0.6",
    title: "Crystal Frosted Shaders & CNC Chipsize Calculator",
    items: [
      "Warm gray-terracotta Crystal Frosted & Terracotta Ghost shaders with live opacity and Acrylic Wood preview.",
      "8-species USDA Wood Handbook structural dataset linked to Euler-Bernoulli bending stress & chipload physics.",
    ],
  },
];

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isLightStage,
  isWarmMineral,
  onClose,
}) => {
  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/95 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_40px_rgba(59,49,45,0.14)]"
      : "bg-white/95 border border-slate-900/14 text-slate-900 shadow-[0_14px_40px_rgba(15,23,42,0.14)]"
    : "bg-[#0d1524]/95 border border-white/20 text-white shadow-[0_16px_44px_rgba(0,0,0,0.52)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/12"
      : "border-slate-900/10"
    : "border-white/14";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/80";

  return (
    <aside
      aria-label="What's New Changelog"
      className={`fixed right-3 top-[56px] z-30 w-[336px] max-w-[calc(100vw-1.5rem)] max-h-[72vh] flex flex-col rounded-xl font-mono text-[10px] overflow-hidden ${panelCls}`}
    >
      <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${hairline}`}>
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 opacity-80" />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em]">
            What&apos;s New
          </span>
          <span className={`text-[8.5px] ${muted}`}>· v1.1</span>
        </div>
        <button
          onClick={onClose}
          className={`p-1 rounded transition-colors ${
            isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"
          }`}
          title="Close changelog"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3.5 space-y-3 overflow-y-auto">
        {RELEASES.map((rel) => (
          <div key={rel.version} className={`space-y-1 pb-2.5 border-b last:border-b-0 last:pb-0 ${hairline}`}>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-[10px] px-1.5 py-0.5 rounded border border-current/20">
                {rel.version}
              </span>
              <span className="font-bold text-[10px] leading-tight">{rel.title}</span>
            </div>
            <ul className={`space-y-1 pl-3 list-disc font-sans text-[10.5px] leading-snug ${muted}`}>
              {rel.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </aside>
  );
};

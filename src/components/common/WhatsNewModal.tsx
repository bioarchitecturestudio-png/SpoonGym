import React from "react";
import { X, Sparkles } from "lucide-react";

interface WhatsNewModalProps {
  isLightStage: boolean;
  isWarmMineral: boolean;
  onClose: () => void;
}

const RELEASES = [
  {
    version: "v1.4",
    title: "Unified Matte Minimal UI, Grain Stress Hub & Shortcuts",
    items: [
      "Unified all drawers, modals, and floating HUDs to a serene matte cotton-paper borderless style with clean whitespace separation.",
      "Consolidated Stress & Grain controls (grain angle -45°..+45°, fibers, overlay blend, MOR & SF) into one hub while keeping Grain Stress directly on the default wood view.",
      "Added clean keyboard shortcuts (1–4 views, O/P/N tools, W grain stress, S section view, H dock toggle, ? guide) with input focus protection.",
      "Added a 4-step Quick Guide walkthrough for first-time makers and simplified the Tools menu to remove redundant entries.",
    ],
  },
  {
    version: "v1.3",
    title: "Batch Multi-Origin CNC, Auto-Avoid Clamps & Focus Presets",
    items: [
      "Combined G54–G59 batch G-code export across all visible stocks with automatic M0 pause and operator prompt blocks between origins.",
      "One-click Auto-Avoid Clamps fix raising colliding and low-clearance moves to a guaranteed safe Z plane with instant re-verification.",
      "New Custom CNC Bits library inside Table Bay with shank, flute length, and stickout settings, JSON import/export, and live assignment to active stocks.",
      "Added LinuxCNC (.ngc) and Marlin (.gcode) post-processors, cantilever bit deflection and thin-wall safety alerts, plus Design / Inspect / Sim cockpit focus presets.",
    ],
  },
  {
    version: "v1.2",
    title: "Cockpit Multi-Origin Bay, Virtual Tools & Safety Gate",
    items: [
      "True G54–G59 multi-origin array on the cockpit table: clicking or dragging any stock shifts the spoon, cross-section ring, G-code path, and cutting simulation onto that stock's origin.",
      "Per-stock wood species, clamp style, machine preset, CNC bit, RPM, feed rate, stepover %, and hide/shade inactive stock controls persisted inside each project.",
      "Drag stocks and virtual tools directly on the 3D table with T-slot grid snapping (5/10 mm; hold Shift for free placement).",
      "Clickable virtual table tools (Vernier caliper, bit set, dowel jig, square, knife, compass) plus a streamlined top bar and Safety Gate warning with explicit override before G-code export.",
    ],
  },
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
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_10px_32px_rgba(59,49,45,0.08)]"
      : "bg-white/92 border border-slate-900/8 text-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.07)]"
    : "bg-[#0d1524]/92 border border-white/12 text-white shadow-[0_14px_38px_rgba(0,0,0,0.44)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const badgeBg = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.07] text-[#3b312d]"
      : "bg-slate-900/[0.06] text-slate-900"
    : "bg-white/10 text-white";

  return (
    <aside
      aria-label="What's New Changelog"
      className={`fixed right-3 top-[56px] z-30 w-[336px] max-w-[calc(100vw-1.5rem)] max-h-[72vh] flex flex-col rounded-xl font-mono text-[10px] overflow-hidden ${panelCls}`}
    >
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 opacity-70" />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em]">
            What&apos;s New
          </span>
          <span className={`text-[8.5px] tabular-nums ${muted}`}>· {RELEASES[0].version}</span>
        </div>
        <button
          onClick={onClose}
          className={`p-1 rounded-lg transition-colors ${
            isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"
          }`}
          title="Close changelog"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-4 pb-4 pt-1 space-y-4 overflow-y-auto">
        {RELEASES.map((rel) => (
          <div key={rel.version} className="space-y-1.5">
            <div className="flex items-baseline gap-2">
              <span className={`font-bold text-[9.5px] px-1.5 py-0.5 rounded tabular-nums ${badgeBg}`}>
                {rel.version}
              </span>
              <span className="font-bold text-[10px] leading-tight">{rel.title}</span>
            </div>
            <ul className={`space-y-1 pl-3.5 list-disc font-sans text-[10.5px] leading-snug ${muted}`}>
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

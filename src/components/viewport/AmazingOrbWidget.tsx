import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  Compass,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Eye,
  Layers,
  Palette,
  Scissors,
  Sliders,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Orbit,
  X,
} from "lucide-react";
import { bubbleAudio } from "../../utils/bubbleAudio";

export type SimpleShaderMode =
  | "studio_fidelity"
  | "timber_satin"
  | "cad_blueprint"
  | "fea_stress"
  | "minimal_wire"
  | "simple_diffuse"
  | "wood_gouraud"
  | "wire_toon"
  | "anime_cel"
  | "warm_timber"
  | "manga_sketch";

export type ToonShaderMode = SimpleShaderMode;

interface AmazingOrbWidgetProps {
  // Main camera angles in degrees
  azimuthDeg: number;
  elevationDeg: number;
  distance: number;
  minDistance?: number;
  maxDistance?: number;
  isAutoRotating: boolean;
  toonMode: ToonShaderMode;
  clipSlicePercent: number; // 0 to 100
  onOrbitChange: (azimuth: number, elevation: number) => void;
  onDistanceChange: (newDistance: number) => void;
  onToggleAutoRotate: () => void;
  onSelectToonMode: (mode: ToonShaderMode) => void;
  onSelectStandardView: (view: "top" | "front" | "side" | "iso" | "bottom") => void;
  onResetCamera: () => void;
  onClipSliceChange: (percent: number) => void;
}

export const AmazingOrbWidget: React.FC<AmazingOrbWidgetProps> = ({
  azimuthDeg,
  elevationDeg,
  distance,
  minDistance = 60,
  maxDistance = 600,
  isAutoRotating,
  toonMode,
  clipSlicePercent,
  onOrbitChange,
  onDistanceChange,
  onToggleAutoRotate,
  onSelectToonMode,
  onSelectStandardView,
  onResetCamera,
  onClipSliceChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingOrbRef = useRef(false);
  const dragStartPosRef = useRef<{ x: number; y: number; az: number; el: number }>({
    x: 0,
    y: 0,
    az: azimuthDeg,
    el: elevationDeg,
  });

  const [isExpanded, setIsExpanded] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });
  const [showToonMenu, setShowToonMenu] = useState(false);
  const [showSliceSlider, setShowSliceSlider] = useState(false);

  // Render the holographic 3D trackball sphere
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const cx = width / 2;
    const cy = height / 2;
    const radius = width * 0.4;

    ctx.clearRect(0, 0, width, height);

    // 1. Ambient Outer Halo
    const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, radius * 1.25);
    haloGrad.addColorStop(0, "rgba(6, 182, 212, 0.25)");
    haloGrad.addColorStop(0.6, "rgba(59, 130, 246, 0.1)");
    haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // 2. Base Sphere Sphere Shading
    const sphereGrad = ctx.createRadialGradient(
      cx - radius * 0.35,
      cy - radius * 0.35,
      radius * 0.1,
      cx,
      cy,
      radius
    );
    sphereGrad.addColorStop(0, "#1E293B");
    sphereGrad.addColorStop(0.5, "#0F172A");
    sphereGrad.addColorStop(0.9, "#050811");
    sphereGrad.addColorStop(1, "#020617");

    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer Bezel Ring
    ctx.strokeStyle = "rgba(6, 182, 212, 0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. 3D Rotation Transform from Azimuth and Elevation
    const azRad = (azimuthDeg * Math.PI) / 180;
    const elRad = (elevationDeg * Math.PI) / 180;

    const cosAz = Math.cos(azRad);
    const sinAz = Math.sin(azRad);
    const cosEl = Math.cos(elRad);
    const sinEl = Math.sin(elRad);

    // Helper: 3D point project to 2D
    const project3D = (x: number, y: number, z: number) => {
      // Rotate around Y by azimuth
      const x1 = x * cosAz - z * sinAz;
      const z1 = x * sinAz + z * cosAz;

      // Rotate around X by elevation
      const y2 = y * cosEl - z1 * sinEl;
      const z2 = y * sinEl + z1 * cosEl;

      return {
        px: cx + x1 * radius,
        py: cy - y2 * radius,
        depth: z2,
      };
    };

    // 4. Latitude / Longitude Grid Lines
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(6, 182, 212, 0.25)";

    // Meridian lines
    for (let lng = 0; lng < 360; lng += 45) {
      const lngRad = (lng * Math.PI) / 180;
      ctx.beginPath();
      let first = true;
      for (let lat = -90; lat <= 90; lat += 10) {
        const latRad = (lat * Math.PI) / 180;
        const x = Math.cos(latRad) * Math.sin(lngRad);
        const y = Math.sin(latRad);
        const z = Math.cos(latRad) * Math.cos(lngRad);

        const p = project3D(x, y, z);
        if (p.depth > -0.1) {
          if (first) {
            ctx.moveTo(p.px, p.py);
            first = false;
          } else {
            ctx.lineTo(p.px, p.py);
          }
        } else {
          first = true;
        }
      }
      ctx.stroke();
    }

    // Latitude circles
    for (let lat = -60; lat <= 60; lat += 30) {
      const latRad = (lat * Math.PI) / 180;
      const rRing = Math.cos(latRad);
      const yRing = Math.sin(latRad);

      ctx.beginPath();
      let first = true;
      for (let angle = 0; angle <= 360; angle += 12) {
        const rad = (angle * Math.PI) / 180;
        const x = Math.sin(rad) * rRing;
        const z = Math.cos(rad) * rRing;

        const p = project3D(x, yRing, z);
        if (p.depth > -0.1) {
          if (first) {
            ctx.moveTo(p.px, p.py);
            first = false;
          } else {
            ctx.lineTo(p.px, p.py);
          }
        } else {
          first = true;
        }
      }
      ctx.stroke();
    }

    // 5. Cardinal Coordinate Axes (X = Red, Y = Green, Z = Blue)
    const axisLen = 0.85;

    // Center Origin
    const origin = project3D(0, 0, 0);

    const drawAxis = (x: number, y: number, z: number, color: string, label: string) => {
      const tip = project3D(x, y, z);
      ctx.beginPath();
      ctx.moveTo(origin.px, origin.py);
      ctx.lineTo(tip.px, tip.py);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Axis Tip Dot
      ctx.beginPath();
      ctx.arc(tip.px, tip.py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Label
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(label, tip.px + 4, tip.py + 3);
    };

    drawAxis(axisLen, 0, 0, "#EF4444", "X"); // Red X
    drawAxis(0, axisLen, 0, "#10B981", "Y"); // Green Y
    drawAxis(0, 0, axisLen, "#3B82F6", "Z"); // Blue Z

    ctx.restore();

    // 6. Holographic Specular Rim Sheen
    const sheenGrad = ctx.createLinearGradient(
      cx - radius * 0.7,
      cy - radius * 0.7,
      cx + radius * 0.7,
      cy + radius * 0.7
    );
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.4)");
    sheenGrad.addColorStop(0.3, "rgba(255, 255, 255, 0.05)");
    sheenGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.arc(cx - radius * 0.2, cy - radius * 0.2, radius * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Cardinal Ring markers
    ctx.font = "bold 8px monospace";
    ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
    ctx.textAlign = "center";
    ctx.fillText("N", cx, cy - radius - 3);
    ctx.fillText("S", cx, cy + radius + 9);
    ctx.fillText("E", cx + radius + 7, cy + 3);
    ctx.fillText("W", cx - radius - 7, cy + 3);
  }, [azimuthDeg, elevationDeg]);

  // Orb Mouse Drag Handler
  const handleMouseDownOrb = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    isDraggingOrbRef.current = true;
    dragStartPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      az: azimuthDeg,
      el: elevationDeg,
    };

    bubbleAudio.playBubbleSnap();

    const handleMouseMove = (ev: MouseEvent) => {
      if (!isDraggingOrbRef.current) return;
      const dx = ev.clientX - dragStartPosRef.current.x;
      const dy = ev.clientY - dragStartPosRef.current.y;

      const sensitivity = 0.75;
      const newAz = (dragStartPosRef.current.az + dx * sensitivity) % 360;
      const newEl = Math.max(-85, Math.min(85, dragStartPosRef.current.el - dy * sensitivity));

      onOrbitChange(newAz, newEl);
    };

    const handleMouseUp = () => {
      isDraggingOrbRef.current = false;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // Zoom Handler
  const handleZoom = (factor: number) => {
    bubbleAudio.playClick();
    const newDist = Math.max(minDistance, Math.min(maxDistance, distance * factor));
    onDistanceChange(newDist);
  };

  if (!isExpanded) {
    return (
      <div
        id="amazing-orb-widget-collapsed"
        className="absolute bottom-3 right-3 z-30 select-none pointer-events-auto"
      >
        <button
          id="btn-expand-orb-widget"
          onClick={() => {
            bubbleAudio.playClick();
            setIsExpanded(true);
          }}
          className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-2xl bg-[#0B0F19]/95 hover:bg-slate-900 border border-cyan-500/60 shadow-[0_0_20px_rgba(6,182,212,0.35)] flex items-center justify-center text-cyan-400 transition-all hover:scale-105 active:scale-95 touch-manipulation group"
          title="Open 3D Gyroscope & Attitude Orb"
        >
          <Orbit className="w-5 h-5 group-hover:rotate-45 transition-transform" />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse border-2 border-[#0B0F19]" />
        </button>
      </div>
    );
  }

  return (
    <div
      id="amazing-orb-widget"
      className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 select-none flex flex-col items-end pointer-events-auto max-w-[calc(100vw-24px)]"
    >
      {/* Widget Container */}
      <div className="bg-[#0B0F19]/95 backdrop-blur-2xl border border-cyan-500/40 rounded-3xl p-3 shadow-[0_0_35px_rgba(6,182,212,0.18)] transition-all duration-300 w-72 max-w-full">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-2 border-b border-white/10 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#06b6d4]" />
            <span className="text-[11px] font-mono font-bold tracking-widest text-cyan-300 uppercase">
              3D GYRO-ORB
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Auto-Turntable Button */}
            <button
              onClick={() => {
                bubbleAudio.playClick();
                onToggleAutoRotate();
              }}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1 transition-all ${
                isAutoRotating
                  ? "bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(6,182,212,0.6)]"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              }`}
              title="Toggle Continuous Turntable Orbit"
            >
              <RotateCw className={`w-3 h-3 ${isAutoRotating ? "animate-spin" : ""}`} />
              <span>SPIN</span>
            </button>

            {/* Collapse/Minimize to Small Icon */}
            <button
              id="btn-collapse-orb-widget"
              onClick={() => {
                bubbleAudio.playClick();
                setIsExpanded(false);
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Collapse to small icon"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <div className="space-y-3">
            {/* Central Trackball Sphere Area & Attitude Readout */}
            <div className="flex items-center justify-between gap-3">
              {/* The Glowing 3D Orb Canvas */}
              <div
                className="relative cursor-grab active:cursor-grabbing group p-1"
                onMouseDown={handleMouseDownOrb}
                title="Drag Trackball Orb to orbit 3D view in any direction"
              >
                <canvas
                  ref={canvasRef}
                  width={110}
                  height={110}
                  className="rounded-full shadow-inner transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-[9px] font-mono text-cyan-300 bg-slate-950/80 px-1.5 py-0.5 rounded-full border border-cyan-500/40 shadow">
                    ORBIT
                  </span>
                </div>
              </div>

              {/* Live Telemetry & Zoom Sliders */}
              <div className="flex-1 flex flex-col justify-between py-0.5 space-y-1.5 font-mono text-[10px]">
                <div className="bg-slate-950/70 p-1.5 rounded-xl border border-slate-800 space-y-0.5">
                  <div className="flex justify-between text-slate-400">
                    <span>AZIMUTH:</span>
                    <span className="text-cyan-300 font-bold">{Math.round(azimuthDeg)}°</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>ELEVATION:</span>
                    <span className="text-cyan-300 font-bold">{Math.round(elevationDeg)}°</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>ZOOM DIST:</span>
                    <span className="text-amber-400 font-bold">{Math.round(distance)} mm</span>
                  </div>
                </div>

                {/* Quick Zoom Bar */}
                <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
                  <button
                    onClick={() => handleZoom(1.2)}
                    className="p-1 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3 h-3" />
                  </button>
                  <input
                    type="range"
                    min={minDistance}
                    max={maxDistance}
                    value={distance}
                    onChange={(e) => onDistanceChange(Number(e.target.value))}
                    className="flex-1 accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <button
                    onClick={() => handleZoom(0.8)}
                    className="p-1 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Standard Ortho/Iso Snap Views Grid */}
            <div className="grid grid-cols-5 gap-1 pt-1 border-t border-white/5 text-[10px] font-mono">
              <button
                onClick={() => {
                  bubbleAudio.playBubbleSnap();
                  onSelectStandardView("top");
                }}
                className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-600/30 hover:text-cyan-300 text-slate-300 border border-slate-800 font-bold text-center transition-all active:scale-95"
                title="Top Plan View [X/Y]"
              >
                TOP
              </button>
              <button
                onClick={() => {
                  bubbleAudio.playBubbleSnap();
                  onSelectStandardView("front");
                }}
                className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-600/30 hover:text-cyan-300 text-slate-300 border border-slate-800 font-bold text-center transition-all active:scale-95"
                title="Front Profile View [X/Z]"
              >
                FRONT
              </button>
              <button
                onClick={() => {
                  bubbleAudio.playBubbleSnap();
                  onSelectStandardView("side");
                }}
                className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-600/30 hover:text-cyan-300 text-slate-300 border border-slate-800 font-bold text-center transition-all active:scale-95"
                title="Lateral Cross View [Y/Z]"
              >
                SIDE
              </button>
              <button
                onClick={() => {
                  bubbleAudio.playBubbleSnap();
                  onSelectStandardView("iso");
                }}
                className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-600/30 hover:text-cyan-300 text-slate-300 border border-slate-800 font-bold text-center transition-all active:scale-95"
                title="Isometric 3D Axonometric"
              >
                ISO
              </button>
              <button
                onClick={() => {
                  bubbleAudio.playBubbleSnap();
                  onSelectStandardView("bottom");
                }}
                className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-600/30 hover:text-cyan-300 text-slate-300 border border-slate-800 font-bold text-center transition-all active:scale-95"
                title="Bottom Hull & Keel View"
              >
                BTM
              </button>
            </div>

            {/* Simple Shader Mode Selector */}
            <div className="pt-1.5 border-t border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                <Palette className="w-3.5 h-3.5 text-emerald-400" />
                <span>SHADER:</span>
              </div>
              <div className="relative">
                <button
                  onClick={() => setShowToonMenu(!showToonMenu)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1 shadow"
                >
                  <span className="capitalize">
                    {toonMode === "studio_fidelity" || toonMode === "simple_diffuse" || toonMode === "anime_cel"
                      ? "Studio Fidelity"
                      : toonMode === "timber_satin" || toonMode === "wood_gouraud" || toonMode === "warm_timber"
                      ? "Timber Satin"
                      : toonMode === "cad_blueprint"
                      ? "CAD Blueprint"
                      : toonMode === "fea_stress"
                      ? "FEA Stress"
                      : "Wireframe"}
                  </span>
                  <ChevronDown className="w-3 h-3" />
                </button>

                {showToonMenu && (
                  <div className="absolute bottom-full right-0 mb-1 w-52 bg-slate-950/95 border border-emerald-500/40 rounded-xl p-1 shadow-2xl z-50 flex flex-col gap-0.5 font-mono text-[10px]">
                    {(
                      [
                        { id: "studio_fidelity", label: "Studio Fidelity (Low GPU)" },
                        { id: "timber_satin", label: "Natural Timber Satin" },
                        { id: "cad_blueprint", label: "CAD Technical Blueprint" },
                        { id: "fea_stress", label: "FEA Stress Flow" },
                        { id: "minimal_wire", label: "Minimal Wireframe" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          bubbleAudio.playClick();
                          onSelectToonMode(m.id);
                          setShowToonMenu(false);
                        }}
                        className={`px-2 py-1 text-left rounded-lg transition-all ${
                          toonMode === m.id ||
                          (m.id === "studio_fidelity" && (toonMode === "simple_diffuse" || toonMode === "anime_cel")) ||
                          (m.id === "timber_satin" && (toonMode === "wood_gouraud" || toonMode === "warm_timber")) ||
                          (m.id === "minimal_wire" && toonMode === "wire_toon")
                            ? "bg-emerald-600/40 text-emerald-300 font-bold border border-emerald-500/40"
                            : "text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Cross-Section Cutaway Slice Inspector */}
            <div className="pt-1.5 border-t border-white/5 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <button
                  onClick={() => setShowSliceSlider(!showSliceSlider)}
                  className="flex items-center gap-1.5 text-slate-300 hover:text-white"
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-400" />
                  <span>SECTION CUTAWAY:</span>
                  <span className="text-amber-400 font-bold">{clipSlicePercent}%</span>
                </button>
                {clipSlicePercent > 0 && (
                  <button
                    onClick={() => onClipSliceChange(0)}
                    className="text-[9px] text-slate-500 hover:text-amber-400"
                  >
                    RESET
                  </button>
                )}
              </div>
              {showSliceSlider && (
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={clipSlicePercent}
                  onChange={(e) => onClipSliceChange(Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer mt-1"
                />
              )}
            </div>

            {/* Footer Reset & Fit Action */}
            <div className="pt-1 border-t border-white/5 flex items-center justify-between text-[10px] font-mono">
              <button
                onClick={() => {
                  bubbleAudio.playWindowZoom();
                  onResetCamera();
                }}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center gap-1 transition-all border border-slate-800"
              >
                <Maximize2 className="w-3 h-3 text-cyan-400" />
                <span>CENTER & FIT</span>
              </button>

              <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                FAST SHADER
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

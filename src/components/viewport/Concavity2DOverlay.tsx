import React from "react";
import {
  SpoonConcavityDefinition,
  UnitType,
  ViewMode,
  Point2D,
} from "../../types/design";
import {
  sampleEggContour2D,
  sampleEggSectionFront2D,
  getEffectiveConcavityDims,
} from "../../geometry/spoonConcavity";

export interface Concavity2DOverlayProps {
  concavity: SpoonConcavityDefinition;
  viewMode: ViewMode;
  units: UnitType;
  zoomLevel: number;
  onStartDragHandle: (
    handleType:
      | "concavity_move"
      | "concavity_scale_x_front"
      | "concavity_scale_x_back"
      | "concavity_scale_y"
      | "concavity_scale_uniform"
      | "concavity_depth"
      | "concavity_tilt"
      | "concavity_asymmetry",
    startPoint: Point2D
  ) => void;
}

export const Concavity2DOverlay: React.FC<Concavity2DOverlayProps> = ({
  concavity,
  viewMode,
  units,
  zoomLevel,
  onStartDragHandle,
}) => {
  if (!concavity.enabled) return null;

  const isFront = viewMode === "front";
  const dims = getEffectiveConcavityDims(concavity);
  const cx = concavity.centerX;
  const cy = concavity.centerY || 0;
  const cz = concavity.centerZ || 0;

  const halfL = dims.effLength / 2;
  const halfW = dims.effWidth / 2;
  const depth = dims.effDepth;

  // Visual scaling helpers
  const sWeight = 1.0 / zoomLevel;
  const hRadius = 4.5 / zoomLevel;

  // =========================================================================
  // TOP VIEW RENDERING (PLAN VIEW OVOID GHOST, AXES, ANNOTATIONS, HANDLES)
  // =========================================================================
  if (!isFront) {
    const contour = sampleEggContour2D(concavity, 64);
    const svgPathD = contour.svgPath;

    // Key points
    const tipX = cx - halfL;
    const rearX = cx + halfL;
    const topY = cy + halfW;
    const botY = cy - halfW;

    return (
      <g id="concavity-2d-top-overlay" className="select-none">
        {/* 1. Ghosted Cutter Body (Cyan translucent wash) */}
        {concavity.showGhostedCutter && (
          <path
            d={svgPathD}
            fill="rgba(6, 182, 212, 0.12)"
            stroke="#06b6d4"
            strokeWidth={1.5 * sWeight}
            strokeDasharray={`${5 * sWeight},${3 * sWeight}`}
          />
        )}

        {/* 2. Technical Lines and Center Axes */}
        <g id="concavity-top-technical-axes" opacity="0.85">
          {/* Longitudinal Axis Line */}
          <line
            x1={tipX - 12}
            y1={cy}
            x2={rearX + 12}
            y2={cy}
            stroke="#06b6d4"
            strokeWidth={0.8 * sWeight}
            strokeDasharray={`${8 * sWeight},${3 * sWeight},${2 * sWeight},${3 * sWeight}`}
          />

          {/* Transverse Axis Line (Section A-A datum) */}
          <line
            x1={cx}
            y1={botY - 14}
            x2={cx}
            y2={topY + 14}
            stroke="#06b6d4"
            strokeWidth={0.8 * sWeight}
            strokeDasharray={`${8 * sWeight},${3 * sWeight},${2 * sWeight},${3 * sWeight}`}
          />

          {/* Section A-A Cut Indicators */}
          <g id="section-a-a-indicators">
            {/* Upper Section A marker */}
            <line
              x1={cx - 5}
              y1={topY + 14}
              x2={cx + 5}
              y2={topY + 14}
              stroke="#38bdf8"
              strokeWidth={2 * sWeight}
            />
            <polygon
              points={`${cx},${topY + 7} ${cx - 3 * sWeight},${topY + 12} ${cx + 3 * sWeight},${topY + 12}`}
              fill="#38bdf8"
            />
            <g transform={`translate(${cx + 8}, ${topY + 18}) scale(1, -1)`}>
              <text
                fill="#38bdf8"
                fontSize={8 * sWeight}
                fontFamily="monospace"
                fontWeight="bold"
              >
                A
              </text>
            </g>

            {/* Lower Section A marker */}
            <line
              x1={cx - 5}
              y1={botY - 14}
              x2={cx + 5}
              y2={botY - 14}
              stroke="#38bdf8"
              strokeWidth={2 * sWeight}
            />
            <polygon
              points={`${cx},${botY - 7} ${cx - 3 * sWeight},${botY - 12} ${cx + 3 * sWeight},${botY - 12}`}
              fill="#38bdf8"
            />
            <g transform={`translate(${cx + 8}, ${botY - 18}) scale(1, -1)`}>
              <text
                fill="#38bdf8"
                fontSize={8 * sWeight}
                fontFamily="monospace"
                fontWeight="bold"
              >
                A
              </text>
            </g>
          </g>
        </g>

        {/* 3. Technical Dimension Annotations */}
        <g id="concavity-top-annotations" pointerEvents="none">
          {/* Dimension Tag: Length */}
          <g transform={`translate(${cx}, ${topY + 6}) scale(1, -1)`}>
            <rect
              x={-30 * sWeight}
              y={-7 * sWeight}
              width={60 * sWeight}
              height={14 * sWeight}
              rx={3 * sWeight}
              fill="#082f49"
              stroke="#0ea5e9"
              strokeWidth={0.7 * sWeight}
            />
            <text
              x={0}
              y={3 * sWeight}
              fill="#e0f2fe"
              fontSize={7.5 * sWeight}
              fontFamily="monospace"
              fontWeight="bold"
              textAnchor="middle"
            >
              L: {dims.effLength.toFixed(1)} {units}
            </text>
          </g>

          {/* Dimension Tag: Width */}
          <g transform={`translate(${tipX - 16}, ${cy}) scale(1, -1)`}>
            <rect
              x={-26 * sWeight}
              y={-7 * sWeight}
              width={52 * sWeight}
              height={14 * sWeight}
              rx={3 * sWeight}
              fill="#082f49"
              stroke="#0ea5e9"
              strokeWidth={0.7 * sWeight}
            />
            <text
              x={0}
              y={3 * sWeight}
              fill="#e0f2fe"
              fontSize={7.5 * sWeight}
              fontFamily="monospace"
              fontWeight="bold"
              textAnchor="middle"
            >
              W: {dims.effWidth.toFixed(1)}
            </text>
          </g>

          {/* Asymmetry notation */}
          {concavity.eggAsymmetry !== 0 && (
            <g transform={`translate(${rearX + 16}, ${cy}) scale(1, -1)`}>
              <text
                x={0}
                y={3 * sWeight}
                fill="#38bdf8"
                fontSize={7 * sWeight}
                fontFamily="monospace"
                textAnchor="middle"
              >
                κ: {concavity.eggAsymmetry > 0 ? `+${concavity.eggAsymmetry}%` : `${concavity.eggAsymmetry}%`}
              </text>
            </g>
          )}
        </g>

        {/* 4. Interactive Drag Handles */}
        <g id="concavity-top-interactive-handles">
          {/* Center Move Crosshair Handle */}
          <g
            className="cursor-move group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_move", { x: cx, y: cy });
            }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={6 * sWeight}
              fill="#0284c7"
              stroke="#e0f2fe"
              strokeWidth={1.5 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <circle cx={cx} cy={cy} r={2 * sWeight} fill="#f8fafc" />
            <title>Drag to reposition spoon concavity cutter (X, Y)</title>
          </g>

          {/* Tip Nose Handle (Non-Uniform Scale X tip elongation) */}
          <g
            className="cursor-ew-resize group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_scale_x_front", { x: tipX, y: cy });
            }}
          >
            <circle
              cx={tipX}
              cy={cy}
              r={hRadius}
              fill="#06b6d4"
              stroke="#ffffff"
              strokeWidth={1.2 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <title>Drag to scale bowl tip length (Non-Uniform X)</title>
          </g>

          {/* Rear Base Handle (Non-Uniform Scale X rear) */}
          <g
            className="cursor-ew-resize group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_scale_x_back", { x: rearX, y: cy });
            }}
          >
            <circle
              cx={rearX}
              cy={cy}
              r={hRadius}
              fill="#06b6d4"
              stroke="#ffffff"
              strokeWidth={1.2 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <title>Drag to scale bowl throat length (Non-Uniform X)</title>
          </g>

          {/* Flank Lateral Handle Top (Non-Uniform Scale Y / Width) */}
          <g
            className="cursor-ns-resize group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_scale_y", { x: cx, y: topY });
            }}
          >
            <circle
              cx={cx}
              cy={topY}
              r={hRadius}
              fill="#0ea5e9"
              stroke="#ffffff"
              strokeWidth={1.2 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <title>Drag to scale bowl width (Non-Uniform Y)</title>
          </g>

          {/* Flank Lateral Handle Bottom (Non-Uniform Scale Y / Width) */}
          <g
            className="cursor-ns-resize group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_scale_y", { x: cx, y: botY });
            }}
          >
            <circle
              cx={cx}
              cy={botY}
              r={hRadius}
              fill="#0ea5e9"
              stroke="#ffffff"
              strokeWidth={1.2 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <title>Drag to scale bowl width (Non-Uniform Y)</title>
          </g>

          {/* Corner Handle (Uniform Scale) */}
          <g
            className="cursor-nwse-resize group"
            onMouseDown={(e) => {
              e.stopPropagation();
              onStartDragHandle("concavity_scale_uniform", {
                x: tipX + 5,
                y: topY - 5,
              });
            }}
          >
            <rect
              x={tipX + 4 - 3.5 * sWeight}
              y={topY - 4 - 3.5 * sWeight}
              width={7 * sWeight}
              height={7 * sWeight}
              fill="#f59e0b"
              stroke="#ffffff"
              strokeWidth={1.2 * sWeight}
              rx={1.5 * sWeight}
              className="hover:scale-125 transition-transform"
            />
            <title>Drag corner for Uniform Scale</title>
          </g>
        </g>
      </g>
    );
  }

  // =========================================================================
  // FRONT VIEW RENDERING (REAL SECTION A-A & ELEVATION, SOLID DIFFERENCE, WATERTIGHT SHELL)
  // =========================================================================
  const section = sampleEggSectionFront2D(concavity, 60);

  // Upper cavity curve (Scooped hollow surface)
  const cavityPathD = section.cavitySvgPath;

  // Lower watertight shell curve
  const shellPathD = section.shellSvgPath;

  // Watertight hatched solid difference volume polygon
  const solidDifferencePolygonD = section.hatchSvgPath;

  const tipX = cx - halfL;
  const rearX = cx + halfL;
  const lowestCavityZ = cz - depth;

  return (
    <g id="concavity-2d-front-section-overlay" className="select-none">
      {/* 1. Solid Watertight Shell Hatched / Tinted Ribbon */}
      <path
        d={solidDifferencePolygonD}
        fill="rgba(16, 185, 129, 0.18)"
        stroke="none"
      />

      {/* 2. Ghosted Cutter Outline in Elevation */}
      {concavity.showGhostedCutter && (
        <path
          d={cavityPathD}
          fill="none"
          stroke="#06b6d4"
          strokeWidth={1.8 * sWeight}
          strokeDasharray={`${5 * sWeight},${2.5 * sWeight}`}
        />
      )}

      {/* 3. Watertight Solid Outer Shell Boundary Curve */}
      <path
        d={shellPathD}
        fill="none"
        stroke="#10b981"
        strokeWidth={2.0 * sWeight}
      />

      {/* 4. Section A-A Technical Lines & Axis Helpers */}
      <g id="concavity-front-technical-helpers" opacity="0.9">
        {/* Rake Tilt Axis Reference Line */}
        {(() => {
          const tiltRad = (concavity.tiltAngleDeg * Math.PI) / 180;
          const tiltLen = halfL * 1.15;
          const x1 = cx - Math.cos(tiltRad) * tiltLen;
          const z1 = cz + Math.sin(tiltRad) * tiltLen;
          const x2 = cx + Math.cos(tiltRad) * tiltLen;
          const z2 = cz - Math.sin(tiltRad) * tiltLen;

          return (
            <line
              x1={x1}
              y1={z1}
              x2={x2}
              y2={z2}
              stroke="#38bdf8"
              strokeWidth={0.8 * sWeight}
              strokeDasharray={`${6 * sWeight},${3 * sWeight}`}
            />
          );
        })()}

        {/* Center Vertical Sagitta Line */}
        <line
          x1={cx}
          y1={cz + 6}
          x2={cx}
          y2={lowestCavityZ - 6}
          stroke="#f59e0b"
          strokeWidth={0.9 * sWeight}
          strokeDasharray={`${4 * sWeight},${2 * sWeight}`}
        />

        {/* Depth Dimension Ticks */}
        <line
          x1={cx - 6}
          y1={cz}
          x2={cx + 6}
          y2={cz}
          stroke="#f59e0b"
          strokeWidth={1.0 * sWeight}
        />
        <line
          x1={cx - 6}
          y1={lowestCavityZ}
          x2={cx + 6}
          y2={lowestCavityZ}
          stroke="#f59e0b"
          strokeWidth={1.0 * sWeight}
        />
      </g>

      {/* 5. Technical Section Annotations */}
      <g id="concavity-front-annotations" pointerEvents="none">
        {/* Depth Sagitta Value Badge */}
        <g transform={`translate(${cx + 12}, ${(cz + lowestCavityZ) / 2}) scale(1, -1)`}>
          <rect
            x={-2 * sWeight}
            y={-8 * sWeight}
            width={64 * sWeight}
            height={16 * sWeight}
            rx={3 * sWeight}
            fill="#451a03"
            stroke="#f59e0b"
            strokeWidth={0.8 * sWeight}
          />
          <text
            x={30 * sWeight}
            y={3.5 * sWeight}
            fill="#fef3c7"
            fontSize={8 * sWeight}
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="middle"
          >
            DEPTH: {depth.toFixed(1)} {units}
          </text>
        </g>

        {/* Watertight Shell Thickness Annotation */}
        <g transform={`translate(${cx - 16}, ${lowestCavityZ - concavity.wallThickness - 6}) scale(1, -1)`}>
          <rect
            x={-36 * sWeight}
            y={-7 * sWeight}
            width={72 * sWeight}
            height={14 * sWeight}
            rx={3 * sWeight}
            fill="#064e3b"
            stroke="#10b981"
            strokeWidth={0.8 * sWeight}
          />
          <text
            x={0}
            y={3 * sWeight}
            fill="#a7f3d0"
            fontSize={7.5 * sWeight}
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="middle"
          >
            SHELL: {concavity.wallThickness.toFixed(1)} mm
          </text>
        </g>

        {/* Section Title Badge */}
        <g transform={`translate(${tipX}, ${cz + 14}) scale(1, -1)`}>
          <text
            x={0}
            y={0}
            fill="#38bdf8"
            fontSize={8.5 * sWeight}
            fontFamily="monospace"
            fontWeight="bold"
          >
            SECTION A-A (REAL ELEVATION)
          </text>
        </g>
      </g>

      {/* 6. Interactive Drag Handles in Section View */}
      <g id="concavity-front-interactive-handles">
        {/* Center Move Handle (reposition X and Z in elevation) */}
        <g
          className="cursor-move group"
          onMouseDown={(e) => {
            e.stopPropagation();
            onStartDragHandle("concavity_move", { x: cx, y: cz });
          }}
        >
          <circle
            cx={cx}
            cy={cz}
            r={6 * sWeight}
            fill="#0284c7"
            stroke="#ffffff"
            strokeWidth={1.5 * sWeight}
            className="hover:scale-125 transition-transform"
          />
          <circle cx={cx} cy={cz} r={2 * sWeight} fill="#f8fafc" />
          <title>Drag to place/move cutter center in elevation (X, Z)</title>
        </g>

        {/* Depth Sagitta Handle (Drag vertically to adjust depth) */}
        <g
          className="cursor-ns-resize group"
          onMouseDown={(e) => {
            e.stopPropagation();
            onStartDragHandle("concavity_depth", { x: cx, y: lowestCavityZ });
          }}
        >
          <circle
            cx={cx}
            cy={lowestCavityZ}
            r={hRadius}
            fill="#f59e0b"
            stroke="#ffffff"
            strokeWidth={1.2 * sWeight}
            className="hover:scale-125 transition-transform"
          />
          <title>Drag to change scoop depth ($D$)</title>
        </g>

        {/* Longitudinal Length Handle (Left / Front) */}
        <g
          className="cursor-ew-resize group"
          onMouseDown={(e) => {
            e.stopPropagation();
            onStartDragHandle("concavity_scale_x_front", { x: tipX, y: cz });
          }}
        >
          <circle
            cx={tipX}
            cy={cz}
            r={hRadius}
            fill="#06b6d4"
            stroke="#ffffff"
            strokeWidth={1.2 * sWeight}
            className="hover:scale-125 transition-transform"
          />
          <title>Drag to scale longitudinal section length</title>
        </g>

        {/* Longitudinal Length Handle (Right / Rear) */}
        <g
          className="cursor-ew-resize group"
          onMouseDown={(e) => {
            e.stopPropagation();
            onStartDragHandle("concavity_scale_x_back", { x: rearX, y: cz });
          }}
        >
          <circle
            cx={rearX}
            cy={cz}
            r={hRadius}
            fill="#06b6d4"
            stroke="#ffffff"
            strokeWidth={1.2 * sWeight}
            className="hover:scale-125 transition-transform"
          />
          <title>Drag to scale longitudinal section length</title>
        </g>

        {/* Tilt Dial Handle */}
        {(() => {
          const tiltRad = (concavity.tiltAngleDeg * Math.PI) / 180;
          const handleDist = halfL * 0.9;
          const tiltHandleX = cx + Math.cos(tiltRad) * handleDist;
          const tiltHandleZ = cz - Math.sin(tiltRad) * handleDist;

          return (
            <g
              className="cursor-pointer group"
              onMouseDown={(e) => {
                e.stopPropagation();
                onStartDragHandle("concavity_tilt", {
                  x: tiltHandleX,
                  y: tiltHandleZ,
                });
              }}
            >
              <circle
                cx={tiltHandleX}
                cy={tiltHandleZ}
                r={hRadius}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth={1.2 * sWeight}
                className="hover:scale-125 transition-transform"
              />
              <title>Drag to adjust rake tilt angle (Pitch $\theta$)</title>
            </g>
          );
        })()}
      </g>
    </g>
  );
};

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  ControlPoint,
  DesignState,
  DimensionItem,
  Point2D,
  ToolMode,
  SpoonConcavityDefinition,
} from "../../types/design";
import { formatDimension } from "../../dimensions/dimensionEngine";
import {
  geometryPathToSvgD,
  geometryPathToPolylineSvgD,
  getPolylineSegments,
} from "../../geometry/bezier";
import { evaluateAllPerforations } from "../../geometry/holeGenerator";
import { useDesignStore } from "../../state/useDesignStore";
import { PressureHeatmapSvgLayer, PressureAnalysisHud } from "./PressureHeatmapOverlay";
import { Concavity2DOverlay } from "./Concavity2DOverlay";
import { getDefaultSpoonConcavity } from "../../geometry/spoonConcavity";
import { Compass, X } from "lucide-react";
import { bubbleAudio } from "../../utils/bubbleAudio";

interface CanvasViewportProps {
  design: DesignState;
  activeTool: ToolMode;
  activePointId: string | null;
  zoomLevel: number;
  panOffset: Point2D;
  onUpdatePoint: (
    pointId: string,
    newX: number,
    newY: number,
    handleIn?: Point2D,
    handleOut?: Point2D
  ) => void;
  onSelectPoint: (pointId: string | null, handleType?: "point" | "in" | "out" | null) => void;
  onPanChange: (pan: Point2D) => void;
  onZoomChange: (zoom: number) => void;
  onAutoFocus?: () => void;
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  design,
  activeTool,
  activePointId,
  zoomLevel,
  panOffset,
  onUpdatePoint,
  onSelectPoint,
  onPanChange,
  onZoomChange,
  onAutoFocus,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Interaction dragging states
  const [isPanning, setIsPanning] = useState(false);
  const [dragStartMouse, setDragStartMouse] = useState<Point2D | null>(null);
  const [activeDragTarget, setActiveDragTarget] = useState<{
    pointId: string;
    type:
      | "point"
      | "in"
      | "out"
      | "rotational_dial"
      | "rotational_radius"
      | "concavity_move"
      | "concavity_scale_x_front"
      | "concavity_scale_x_back"
      | "concavity_scale_y"
      | "concavity_scale_uniform"
      | "concavity_depth"
      | "concavity_tilt"
      | "concavity_asymmetry";
    initialX: number;
    initialY: number;
    initialHandleIn: Point2D;
    initialHandleOut: Point2D;
    initialConcavity?: SpoonConcavityDefinition;
    dragStartWorld: Point2D;
    dragStartScreen: Point2D;
    hasMoved: boolean;
  } | null>(null);

  const [mouseCanvasCoords, setMouseCanvasCoords] = useState<{ x: number; y: number } | null>(null);
  const [rotationalAngleDeg, setRotationalAngleDeg] = useState<number | null>(null);
  const [isLandmarksCollapsed, setIsLandmarksCollapsed] = useState(true);

  const {
    topGeometry,
    frontGeometry,
    parameters,
    gridSettings,
    snapSettings,
    displaySettings,
    units,
  } = design;

  const isFrontView = displaySettings.viewMode === "front";
  const activeGeometry = isFrontView ? frontGeometry : topGeometry;

  const setHolesModalOpen = useDesignStore((s) => s.setHolesModalOpen);
  const setCustomizationModalOpen = useDesignStore((s) => s.setCustomizationModalOpen);

  const customPerforationsEvaluated = React.useMemo(() => {
    return evaluateAllPerforations(parameters.customPerforations);
  }, [parameters.customPerforations]);

  // Keyboard shortcut listener for deleting points
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activePointId && (e.key === "Delete" || e.key === "Backspace")) {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        e.preventDefault();
        import("../../state/useDesignStore").then(({ useDesignStore }) => {
          useDesignStore.getState().deleteControlPoint(activePointId);
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePointId]);

  // Convert Screen pixel coordinates to World Model (mm) coordinates
  const screenToWorld = useCallback(
    (screenX: number, screenY: number): Point2D => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.width / 2 + panOffset.x;
      const centerY = rect.height / 2 + panOffset.y;

      const worldX = (screenX - rect.left - centerX) / zoomLevel;
      // In Top view: +X is length (right), +Y is width (up in world, so inverted screenY)
      const worldY = -(screenY - rect.top - centerY) / zoomLevel;

      return { x: worldX, y: worldY };
    },
    [panOffset, zoomLevel]
  );

  // Convert World Model (mm) coordinates to Screen pixels
  const worldToScreen = useCallback(
    (worldX: number, worldY: number): Point2D => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.width / 2 + panOffset.x;
      const centerY = rect.height / 2 + panOffset.y;

      const screenX = centerX + worldX * zoomLevel;
      const screenY = centerY - worldY * zoomLevel;

      return { x: screenX, y: screenY };
    },
    [panOffset, zoomLevel]
  );

  // Canvas background rendering (Adaptive virtual grid, datum axes, origin markers)
  const drawGrid = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !containerRef.current) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = (canvas.width = containerRef.current.clientWidth);
    const height = (canvas.height = containerRef.current.clientHeight);

    ctx.clearRect(0, 0, width, height);

    // Warm slate-walnut atelier drafting mat with subtle radial spotlight
    const centerX = width / 2 + panOffset.x;
    const centerY = height / 2 + panOffset.y;
    const bgGrad = ctx.createRadialGradient(
      centerX,
      centerY,
      20,
      centerX,
      centerY,
      Math.max(width, height) * 0.72
    );
    bgGrad.addColorStop(0, "#181412");
    bgGrad.addColorStop(0.55, "#100d0b");
    bgGrad.addColorStop(1, "#090706");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (displaySettings.showGrid) {
      const gridSpacingMm = gridSettings.spacing || 10;
      const stepPixels = gridSpacingMm * zoomLevel;

      // In high performance mode, only draw major divisions to minimize canvas path ops
      if (displaySettings.highPerformanceMode) {
        const majorStep = stepPixels * (gridSettings.subdivisions || 5);
        if (majorStep > 15) {
          ctx.beginPath();
          ctx.strokeStyle = "rgba(45, 41, 38, 0.7)";
          ctx.lineWidth = 0.75;

          const majorStartX = centerX % majorStep;
          for (let x = majorStartX; x < width; x += majorStep) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
          }

          const majorStartY = centerY % majorStep;
          for (let y = majorStartY; y < height; y += majorStep) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
          }
          ctx.stroke();
        }
      } else if (stepPixels > 4) {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(41, 37, 36, 0.65)";
        ctx.lineWidth = 0.5;

        // Vertical grid lines
        const startX = centerX % stepPixels;
        for (let x = startX; x < width; x += stepPixels) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }

        // Horizontal grid lines
        const startY = centerY % stepPixels;
        for (let y = startY; y < height; y += stepPixels) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();

        // Major subdivisions every 5 / 10 intervals
        const majorStep = stepPixels * (gridSettings.subdivisions || 5);
        if (majorStep > 20) {
          ctx.beginPath();
          ctx.strokeStyle = "rgba(68, 64, 60, 0.75)";
          ctx.lineWidth = 1.0;

          const majorStartX = centerX % majorStep;
          for (let x = majorStartX; x < width; x += majorStep) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
          }

          const majorStartY = centerY % majorStep;
          for (let y = majorStartY; y < height; y += majorStep) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
          }
          ctx.stroke();
        }
      }
    }

    // Datum Axes
    if (displaySettings.showAxes) {
      // X Datum Axis (Utensil Centerline)
      ctx.beginPath();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.6)"; // Amber
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 4]);
      ctx.moveTo(0, centerY);
      ctx.lineTo(width, centerY);
      ctx.stroke();

      // Y Datum Axis
      ctx.beginPath();
      ctx.strokeStyle = "rgba(16, 185, 129, 0.6)"; // Emerald
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 4]);
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, height);
      ctx.stroke();
      ctx.setLineDash([]); // Reset
    }

    // Center Origin Indicator
    ctx.beginPath();
    ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
  }, [panOffset, zoomLevel, gridSettings, displaySettings]);

  useEffect(() => {
    drawGrid();
    const handleResize = () => drawGrid();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [drawGrid]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
    const newZoom = Math.max(0.15, Math.min(8.0, zoomLevel * zoomFactor));

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left - rect.width / 2;
      const mouseY = e.clientY - rect.top - rect.height / 2;

      // Zoom centered at mouse cursor position
      const newPanX = mouseX - (mouseX - panOffset.x) * (newZoom / zoomLevel);
      const newPanY = mouseY - (mouseY - panOffset.y) * (newZoom / zoomLevel);

      onPanChange({ x: newPanX, y: newPanY });
      onZoomChange(newZoom);
    }
  };

  // Mouse down on container (Pan start or background click or Add Point tool)
  const handleMouseDown = (e: React.MouseEvent) => {
    const worldCoord = screenToWorld(e.clientX, e.clientY);

    // If active tool is "add_point", create a free control point without grid at clicked position!
    if (activeTool === "add_point" && e.button === 0) {
      e.preventDefault();
      import("../../state/useDesignStore").then(({ useDesignStore }) => {
        useDesignStore.getState().addFreeControlPoint(worldCoord.x, worldCoord.y);
      });
      return;
    }

    // Middle click OR Space+Left Click initiates Pan
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault();
      setIsPanning(true);
      setDragStartMouse({ x: e.clientX, y: e.clientY });
    } else if (e.button === 0 && e.target === containerRef.current) {
      // Clicked on empty canvas background -> deselect
      onSelectPoint(null);
    }
  };

  // Double click on canvas to add a free control point without grid
  const handleDoubleClick = (e: React.MouseEvent) => {
    const worldCoord = screenToWorld(e.clientX, e.clientY);
    import("../../state/useDesignStore").then(({ useDesignStore }) => {
      useDesignStore.getState().addFreeControlPoint(worldCoord.x, worldCoord.y);
    });
  };

  // Mouse move on container
  const handleMouseMove = (e: React.MouseEvent) => {
    const worldCoord = screenToWorld(e.clientX, e.clientY);
    setMouseCanvasCoords(worldCoord);

    if (isPanning && dragStartMouse) {
      const dx = e.clientX - dragStartMouse.x;
      const dy = e.clientY - dragStartMouse.y;
      onPanChange({ x: panOffset.x + dx, y: panOffset.y + dy });
      setDragStartMouse({ x: e.clientX, y: e.clientY });
      return;
    }

    if (activeDragTarget) {
      const distScreen = Math.hypot(
        e.clientX - activeDragTarget.dragStartScreen.x,
        e.clientY - activeDragTarget.dragStartScreen.y
      );

      // Deadzone threshold: keep point 100% steady when simply clicking/pointing to select!
      if (!activeDragTarget.hasMoved && distScreen < 3) {
        return;
      }

      if (!activeDragTarget.hasMoved) {
        setActiveDragTarget((prev) => (prev ? { ...prev, hasMoved: true } : null));
      }

      const dxWorld = worldCoord.x - activeDragTarget.dragStartWorld.x;
      const dyWorld = worldCoord.y - activeDragTarget.dragStartWorld.y;

      let targetX = activeDragTarget.initialX + dxWorld;
      let targetY = activeDragTarget.initialY + dyWorld;

      // Snapping to grid ONLY if enabled AND user is NOT holding the Alt key (free movement)
      const isAltFreeMovement = e.altKey || !snapSettings.enabled;
      if (!isAltFreeMovement && snapSettings.mode === "grid") {
        const snapStep = gridSettings.spacing || 10;
        targetX = Math.round(targetX / snapStep) * snapStep;
        targetY = Math.round(targetY / snapStep) * snapStep;
      }

      if (activeDragTarget.type === "point") {
        onUpdatePoint(
          activeDragTarget.pointId,
          targetX,
          targetY,
          activeDragTarget.initialHandleIn,
          activeDragTarget.initialHandleOut
        );
      } else if (activeDragTarget.type === "in") {
        // HandleIn vector relative to point position
        const pt = activeGeometry.points.find((p) => p.id === activeDragTarget.pointId);
        if (pt) {
          const relHandleIn = { x: targetX - pt.x, y: targetY - pt.y };
          // If smooth, handleOut mirrors handleIn
          const relHandleOut = pt.smooth ? { x: -relHandleIn.x, y: -relHandleIn.y } : pt.handleOut;
          onUpdatePoint(pt.id, pt.x, pt.y, relHandleIn, relHandleOut);
        }
      } else if (activeDragTarget.type === "out") {
        // HandleOut vector relative to point position
        const pt = activeGeometry.points.find((p) => p.id === activeDragTarget.pointId);
        if (pt) {
          const relHandleOut = { x: targetX - pt.x, y: targetY - pt.y };
          const relHandleIn = pt.smooth ? { x: -relHandleOut.x, y: -relHandleOut.y } : pt.handleIn;
          onUpdatePoint(pt.id, pt.x, pt.y, relHandleIn, relHandleOut);
        }
      } else if (activeDragTarget.type === "rotational_dial") {
        // Rotate the tangent vector in-situ around the point
        const pt = activeGeometry.points.find((p) => p.id === activeDragTarget.pointId);
        if (pt) {
          const dx = worldCoord.x - pt.x;
          const dy = worldCoord.y - pt.y;
          const angle = Math.atan2(dy, dx);
          let deg = Math.round((angle * 180) / Math.PI);
          if (deg < 0) deg += 360;
          setRotationalAngleDeg(deg);

          const lenIn = Math.hypot(pt.handleIn.x, pt.handleIn.y) || 12;
          const lenOut = Math.hypot(pt.handleOut.x, pt.handleOut.y) || 12;

          const newHandleOut = {
            x: Math.cos(angle) * lenOut,
            y: Math.sin(angle) * lenOut,
          };
          const newHandleIn = {
            x: -Math.cos(angle) * lenIn,
            y: -Math.sin(angle) * lenIn,
          };

          onUpdatePoint(pt.id, pt.x, pt.y, newHandleIn, newHandleOut);
        }
      } else if (activeDragTarget.type === "rotational_radius") {
        // Adjust the tangent smoothness/tension length
        const pt = activeGeometry.points.find((p) => p.id === activeDragTarget.pointId);
        if (pt) {
          const dist = Math.max(3, Math.hypot(worldCoord.x - pt.x, worldCoord.y - pt.y));
          const currentAngle = Math.atan2(pt.handleOut.y, pt.handleOut.x);

          const newHandleOut = {
            x: Math.cos(currentAngle) * dist,
            y: Math.sin(currentAngle) * dist,
          };
          const newHandleIn = {
            x: -Math.cos(currentAngle) * dist,
            y: -Math.sin(currentAngle) * dist,
          };

          onUpdatePoint(pt.id, pt.x, pt.y, newHandleIn, newHandleOut);
        }
      } else if (activeDragTarget.type.startsWith("concavity_")) {
        const initConcavity =
          activeDragTarget.initialConcavity ||
          parameters.spoonConcavity ||
          getDefaultSpoonConcavity(parameters);

        if (activeDragTarget.type === "concavity_move") {
          if (isFrontView) {
            const newCenterX = Math.max(5, initConcavity.centerX + dxWorld);
            const newCenterZ = initConcavity.centerZ + dyWorld;
            useDesignStore.getState().updateSpoonConcavity({
              centerX: Math.round(newCenterX * 10) / 10,
              centerZ: Math.round(newCenterZ * 10) / 10,
            });
          } else {
            const newCenterX = Math.max(5, initConcavity.centerX + dxWorld);
            const newCenterY = initConcavity.centerY + dyWorld;
            useDesignStore.getState().updateSpoonConcavity({
              centerX: Math.round(newCenterX * 10) / 10,
              centerY: Math.round(newCenterY * 10) / 10,
            });
          }
        } else if (activeDragTarget.type === "concavity_scale_x_front") {
          const deltaL = -dxWorld * 2;
          const newLength = Math.max(15, initConcavity.length + deltaL);
          useDesignStore.getState().updateSpoonConcavity({
            length: Math.round(newLength * 10) / 10,
          });
        } else if (activeDragTarget.type === "concavity_scale_x_back") {
          const deltaL = dxWorld * 2;
          const newLength = Math.max(15, initConcavity.length + deltaL);
          useDesignStore.getState().updateSpoonConcavity({
            length: Math.round(newLength * 10) / 10,
          });
        } else if (activeDragTarget.type === "concavity_scale_y") {
          const deltaW = Math.abs(worldCoord.y - initConcavity.centerY) * 2;
          const newWidth = Math.max(10, deltaW / (initConcavity.uniformScale || 1.0));
          useDesignStore.getState().updateSpoonConcavity({
            width: Math.round(newWidth * 10) / 10,
          });
        } else if (activeDragTarget.type === "concavity_scale_uniform") {
          const baseCenterY = isFrontView ? initConcavity.centerZ : initConcavity.centerY;
          const initialDist = Math.hypot(
            activeDragTarget.dragStartWorld.x - initConcavity.centerX,
            activeDragTarget.dragStartWorld.y - baseCenterY
          );
          const currentDist = Math.hypot(
            worldCoord.x - initConcavity.centerX,
            worldCoord.y - baseCenterY
          );
          const ratio = currentDist / Math.max(1, initialDist);
          const newUniformScale = Math.max(
            0.3,
            Math.min(2.5, (initConcavity.uniformScale || 1.0) * ratio)
          );
          useDesignStore.getState().updateSpoonConcavity({
            uniformScale: Math.round(newUniformScale * 100) / 100,
          });
        } else if (activeDragTarget.type === "concavity_depth") {
          const newDepth = Math.max(
            2,
            Math.min(45, initConcavity.centerZ - worldCoord.y)
          );
          useDesignStore.getState().updateSpoonConcavity({
            depth: Math.round(newDepth * 10) / 10,
          });
        } else if (activeDragTarget.type === "concavity_tilt") {
          const angleRad = Math.atan2(
            -(worldCoord.y - initConcavity.centerZ),
            worldCoord.x - initConcavity.centerX
          );
          const deg = Math.round((angleRad * 180) / Math.PI);
          const clampedDeg = Math.max(-20, Math.min(30, deg));
          useDesignStore.getState().updateSpoonConcavity({
            tiltAngleDeg: clampedDeg,
          });
        }
      }
    }
  };

  const handleMouseUp = () => {
    if (activeDragTarget && activeDragTarget.hasMoved) {
      if (activeDragTarget.type.startsWith("concavity_")) {
        useDesignStore.getState().pushHistory(
          "Transform Spoon Concavity",
          `Manipulated spoon concavity ovoid cutter (${activeDragTarget.type})`
        );
      } else {
        useDesignStore.getState().pushHistory(
          "Move Control Point",
          `Moved point ${activeDragTarget.pointId} in XY space`
        );
      }
    }
    setIsPanning(false);
    setActiveDragTarget(null);
    setDragStartMouse(null);
    setRotationalAngleDeg(null);
  };

  const handleStartConcavityDrag = useCallback(
    (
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
    ) => {
      const currentConcavity =
        parameters.spoonConcavity || getDefaultSpoonConcavity(parameters);
      setActiveDragTarget({
        pointId: "spoon_concavity_cutter",
        type: handleType,
        initialX: startPoint.x,
        initialY: startPoint.y,
        initialHandleIn: { x: 0, y: 0 },
        initialHandleOut: { x: 0, y: 0 },
        initialConcavity: JSON.parse(JSON.stringify(currentConcavity)),
        dragStartWorld: startPoint,
        dragStartScreen: worldToScreen(startPoint.x, startPoint.y),
        hasMoved: false,
      });
    },
    [parameters, worldToScreen]
  );

  // SVG Path generation
  const mainSvgPathD = geometryPathToSvgD(activeGeometry);
  const polylineResolution = displaySettings.polylineResolution || 8;
  const polylineSvgPathD = geometryPathToPolylineSvgD(activeGeometry, polylineResolution);
  const polylineSegments = displaySettings.showPolylinePreview
    ? getPolylineSegments(activeGeometry, polylineResolution)
    : [];

  return (
    <div
      ref={containerRef}
      id="viewport-canvas-container"
      className="relative w-full h-full overflow-hidden select-none cursor-crosshair bg-stone-950"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Canvas 2D background (Virtual Adaptive Grid) */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* SVG Interactive Geometry & Dimension Overlay */}
      <svg
        className="absolute inset-0 w-full h-full overflow-visible"
        style={{ pointerEvents: "auto" }}
      >
        <defs>
          {/* Wood Species Gradients */}
          <linearGradient id="walnutWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b1704" />
            <stop offset="25%" stopColor="#542a12" />
            <stop offset="55%" stopColor="#78350f" />
            <stop offset="80%" stopColor="#92400e" />
            <stop offset="100%" stopColor="#451a03" />
          </linearGradient>

          <linearGradient id="cherryWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#581c0c" />
            <stop offset="30%" stopColor="#7c2d12" />
            <stop offset="65%" stopColor="#9a3412" />
            <stop offset="85%" stopColor="#c2410c" />
            <stop offset="100%" stopColor="#7c2d12" />
          </linearGradient>

          <linearGradient id="mapleWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#854d0e" />
            <stop offset="35%" stopColor="#a16207" />
            <stop offset="70%" stopColor="#ca8a04" />
            <stop offset="90%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>

          <linearGradient id="oliveWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2b1c09" />
            <stop offset="25%" stopColor="#573d11" />
            <stop offset="50%" stopColor="#855813" />
            <stop offset="75%" stopColor="#a16207" />
            <stop offset="100%" stopColor="#3f2e18" />
          </linearGradient>

          <linearGradient id="ashWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#54442a" />
            <stop offset="30%" stopColor="#79623d" />
            <stop offset="65%" stopColor="#a28555" />
            <stop offset="85%" stopColor="#c0a371" />
            <stop offset="100%" stopColor="#634f31" />
          </linearGradient>

          <linearGradient id="oakWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#46321b" />
            <stop offset="30%" stopColor="#664929" />
            <stop offset="60%" stopColor="#8d673c" />
            <stop offset="85%" stopColor="#b08552" />
            <stop offset="100%" stopColor="#573c1d" />
          </linearGradient>

          <linearGradient id="technicalBlueprint" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(255, 77, 0, 0.08)" />
            <stop offset="50%" stopColor="rgba(255, 77, 0, 0.16)" />
            <stop offset="100%" stopColor="rgba(255, 77, 0, 0.08)" />
          </linearGradient>

          {/* Longitudinal Wood Grain Flow Pattern */}
          <pattern id="woodGrainTexture" width="80" height="20" patternUnits="userSpaceOnUse">
            <line x1="0" y1="4" x2="80" y2="4" stroke="rgba(0,0,0,0.08)" strokeWidth="0.5" />
            <line x1="0" y1="9" x2="80" y2="9.5" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
            <line x1="0" y1="15" x2="80" y2="14.5" stroke="rgba(0,0,0,0.06)" strokeWidth="0.75" />
          </pattern>

          <filter id="subtleGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000" floodOpacity="0.6" />
          </filter>
        </defs>

        {/* Utensil Vector Body */}
        <g
          transform={`translate(${
            containerRef.current ? containerRef.current.clientWidth / 2 + panOffset.x : 0
          }, ${
            containerRef.current ? containerRef.current.clientHeight / 2 + panOffset.y : 0
          }) scale(${zoomLevel}, ${-zoomLevel})`}
        >
          {/* Main Utensil Profile Path */}
          <path
            d={mainSvgPathD}
            fill={
              displaySettings.renderStyle === "wood_walnut"
                ? "url(#walnutWood)"
                : displaySettings.renderStyle === "wood_cherry"
                ? "url(#cherryWood)"
                : displaySettings.renderStyle === "wood_maple"
                ? "url(#mapleWood)"
                : displaySettings.renderStyle === "wood_olive"
                ? "url(#oliveWood)"
                : displaySettings.renderStyle === "wood_ash"
                ? "url(#ashWood)"
                : displaySettings.renderStyle === "wood_oak"
                ? "url(#oakWood)"
                : "url(#technicalBlueprint)"
            }
            stroke={
              displaySettings.renderStyle === "technical"
                ? "#FF4D00"
                : displaySettings.renderStyle === "wood_cherry"
                ? "#f97316"
                : displaySettings.renderStyle === "wood_maple"
                ? "#fbbf24"
                : displaySettings.renderStyle === "wood_olive"
                ? "#eab308"
                : displaySettings.renderStyle === "wood_ash"
                ? "#e2d1a6"
                : displaySettings.renderStyle === "wood_oak"
                ? "#d4a974"
                : "#f59e0b"
            }
            strokeWidth={1.8 / zoomLevel}
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={displaySettings.highPerformanceMode ? undefined : "url(#subtleGlow)"}
            className="transition-colors duration-200"
          />

          {/* Pressure-Point Analysis & Durability Heatmap Overlay */}
          {displaySettings.showPressureAnalysis && (
            <PressureHeatmapSvgLayer
              design={design}
              zoomLevel={zoomLevel}
              mouseWorldCoords={mouseCanvasCoords}
              mainSvgPathD={mainSvgPathD}
            />
          )}

          {/* Polyline Preview (Facet Chord Segments & Vertex Cage) */}
          {displaySettings.showPolylinePreview && (
            <g id="polyline-chord-cage" className="pointer-events-none">
              {/* Polyline Segment Path */}
              <path
                d={polylineSvgPathD}
                fill="none"
                stroke="#06b6d4"
                strokeWidth={1.6 / zoomLevel}
                strokeDasharray={`${5 / zoomLevel},${3 / zoomLevel}`}
              />
              {/* Discrete Vertex Points */}
              {polylineSegments.map((seg, idx) => (
                <g key={`poly_seg_${idx}`}>
                  <circle
                    cx={seg.p1.x}
                    cy={seg.p1.y}
                    r={2.2 / zoomLevel}
                    fill="#0891b2"
                    stroke="#cffafe"
                    strokeWidth={0.8 / zoomLevel}
                  />
                  {/* Subtle index badge on every 4th segment */}
                  {idx % 4 === 0 && (
                    <g transform={`translate(${seg.midpoint.x}, ${seg.midpoint.y}) scale(1, -1)`}>
                      <circle cx={0} cy={0} r={4 / zoomLevel} fill="#0e7490" />
                      <text
                        x={0}
                        y={2 / zoomLevel}
                        fill="#cffafe"
                        fontSize={5 / zoomLevel}
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        {idx + 1}
                      </text>
                    </g>
                  )}
                </g>
              ))}
            </g>
          )}

          {/* Organic Wood Grain Overlay - Omitted in High Performance mode for smooth 60fps interaction */}
          {displaySettings.renderStyle !== "technical" && !displaySettings.highPerformanceMode && (
            <path
              d={mainSvgPathD}
              fill="url(#woodGrainTexture)"
              style={{ mixBlendMode: "overlay", pointerEvents: "none" }}
            />
          )}

          {/* Slots / Perforations (For brewery paddles or drainage ladles) */}
          {parameters.hasSlots && (
            <g id="paddle-slots">
              {Array.from({ length: parameters.slotCount || 3 }).map((_, idx) => {
                const count = parameters.slotCount || 3;
                const startX = parameters.bowlLength * 0.25;
                const endX = parameters.bowlLength * 0.75;
                const step = (endX - startX) / (count + 1);
                const slotX = startX + step * (idx + 1);
                const slotH = parameters.bowlWidth * 0.38;

                return (
                  <rect
                    key={`slot_${idx}`}
                    x={slotX - 3}
                    y={-slotH / 2}
                    width={6}
                    height={slotH}
                    rx={3}
                    fill="#0c0a09"
                    stroke="#f59e0b"
                    strokeWidth={1.2 / zoomLevel}
                  />
                );
              })}
            </g>
          )}

          {/* Hanging Hole Perforation & Lanyard Lace (At Handle / Stick End) */}
          {parameters.hasHangingHole && (
            <g id="hanging-hole-assembly">
              {(() => {
                const holeOffset = parameters.hangingHoleOffset || 22;
                const holeX = parameters.overallLength - holeOffset;
                const holeR = (parameters.hangingHoleDiameter || 12) / 2;
                const lanyard = parameters.hangingLanyard || "leather_lace";
                const customLaceColor = parameters.hangingLaceColor || (
                  lanyard === "leather_lace"
                    ? "#92400e"
                    : lanyard === "brass_grommet"
                    ? "#eab308"
                    : lanyard === "twine"
                    ? "#d97706"
                    : "#a16207"
                );

                return (
                  <>
                    {/* Hanging Lace / Cord (extending through the hole and hanging past handle butt) */}
                    {lanyard !== "none" && (
                      <g id="hanging-lanyard-cord" className="pointer-events-none">
                        {/* Shadow of the lace */}
                        <path
                          d={`M ${holeX} 0 C ${holeX + 25} -14, ${parameters.overallLength + 20} -18, ${parameters.overallLength + 55} -6 C ${parameters.overallLength + 65} 0, ${parameters.overallLength + 55} 12, ${parameters.overallLength + 25} 16 C ${holeX + 20} 10, ${holeX + 8} 4, ${holeX} 0`}
                          fill="none"
                          stroke="rgba(0, 0, 0, 0.4)"
                          strokeWidth={3.5 / zoomLevel}
                          strokeLinecap="round"
                        />
                        {/* Main Lace Cord */}
                        <path
                          d={`M ${holeX} 0 C ${holeX + 25} -14, ${parameters.overallLength + 20} -18, ${parameters.overallLength + 55} -6 C ${parameters.overallLength + 65} 0, ${parameters.overallLength + 55} 12, ${parameters.overallLength + 25} 16 C ${holeX + 20} 10, ${holeX + 8} 4, ${holeX} 0`}
                          fill="none"
                          stroke={customLaceColor}
                          strokeWidth={2.4 / zoomLevel}
                          strokeLinecap="round"
                          strokeDasharray={lanyard === "hemp_cord" ? `${4 / zoomLevel},${1.5 / zoomLevel}` : undefined}
                        />
                        {/* Knot / Loop Accent */}
                        <circle
                          cx={parameters.overallLength + 45}
                          cy={-2}
                          r={2.5 / zoomLevel}
                          fill={customLaceColor}
                        />
                      </g>
                    )}

                    {/* Outer Bevel / Chamfer Perimeter */}
                    <circle
                      cx={holeX}
                      cy={0}
                      r={holeR + 2.5}
                      fill="none"
                      stroke="rgba(245, 158, 11, 0.45)"
                      strokeWidth={0.8 / zoomLevel}
                      strokeDasharray={`${3 / zoomLevel},${2 / zoomLevel}`}
                    />

                    {/* Brass Grommet Ring (if selected) */}
                    {lanyard === "brass_grommet" && (
                      <circle
                        cx={holeX}
                        cy={0}
                        r={holeR + 1.8}
                        fill="none"
                        stroke="#eab308"
                        strokeWidth={1.8 / zoomLevel}
                      />
                    )}

                    {/* Inner Cutout Hole Body */}
                    <circle
                      cx={holeX}
                      cy={0}
                      r={holeR}
                      fill="#0c0a09"
                      stroke="#f59e0b"
                      strokeWidth={1.4 / zoomLevel}
                    />

                    {/* Hole Inner Shadow Depth */}
                    <path
                      d={`M ${holeX - holeR * 0.7} -${holeR * 0.7} A ${holeR} ${holeR} 0 0 1 ${holeX + holeR * 0.7} ${holeR * 0.7}`}
                      fill="none"
                      stroke="rgba(0, 0, 0, 0.75)"
                      strokeWidth={1.6 / zoomLevel}
                    />
                  </>
                );
              })()}
            </g>
          )}

          {/* Bakery Peel Chisel Nose & Leading Bevel Indicator */}
          {parameters.leadingBevelAngleDeg && parameters.leadingBevelAngleDeg > 0 && (
            <g id="peel-chisel-bevel" className="pointer-events-none">
              <path
                d={`M ${parameters.bowlLength * 0.18} -${parameters.bowlWidth * 0.42} Q ${parameters.bowlLength * 0.14} 0 ${parameters.bowlLength * 0.18} ${parameters.bowlWidth * 0.42}`}
                fill="none"
                stroke="rgba(245, 158, 11, 0.55)"
                strokeWidth={1 / zoomLevel}
                strokeDasharray={`${5 / zoomLevel},${3 / zoomLevel}`}
              />
            </g>
          )}

          {/* Inner Bowl Contour Ridge (Visual Depth indication) */}
          {parameters.bowlDepth > 5 && (
            <ellipse
              cx={parameters.bowlLength * 0.45}
              cy={0}
              rx={parameters.bowlLength * 0.32}
              ry={parameters.bowlWidth * 0.36}
              fill="rgba(0, 0, 0, 0.25)"
              stroke="rgba(245, 158, 11, 0.35)"
              strokeWidth={1 / zoomLevel}
              strokeDasharray={`${4 / zoomLevel},${3 / zoomLevel}`}
            />
          )}

          {/* 🌟 Custom CAD Fillet Perforations (Brewing paddles, aerators, colanders) */}
          {customPerforationsEvaluated.length > 0 && (
            <g id="custom-fillet-perforations" className="cursor-pointer" onClick={() => setHolesModalOpen(true)}>
              {customPerforationsEvaluated.map((inst) => (
                <g key={inst.id}>
                  {/* Shadow / Bevel Void */}
                  <path
                    d={inst.svgPath}
                    fill="#0c0a09"
                    stroke="#f59e0b"
                    strokeWidth={1.2 / zoomLevel}
                  />
                  {/* Chamfer line */}
                  <path
                    d={inst.svgPath}
                    fill="none"
                    stroke="rgba(245, 158, 11, 0.45)"
                    strokeWidth={0.5 / zoomLevel}
                    strokeDasharray={`${2 / zoomLevel},${1.5 / zoomLevel}`}
                  />
                </g>
              ))}
            </g>
          )}

          {/* 🌟 Handle Customization Inscription (Laser Marked or Carved) */}
          {parameters.handleCustomization?.enabled && parameters.handleCustomization?.text && (
            <g
              id="handle-customization-layer"
              className="cursor-pointer group"
              onClick={() => setCustomizationModalOpen(true)}
            >
              {(() => {
                const c = parameters.handleCustomization;
                const displayText = c.isUppercase ? c.text.toUpperCase() : c.text;
                const bLen = parameters.bowlLength || 80;
                const hLen = parameters.handleLength || 150;
                const baseX =
                  c.zone === "upper_grip"
                    ? bLen + hLen * 0.22
                    : c.zone === "butt_end"
                    ? bLen + hLen * 0.78
                    : bLen + hLen * 0.5;
                const posX = baseX + (c.offsetX || 0);
                const posY = c.offsetY || 0;
                const rot = -(c.rotationDeg || 0);

                const anchor =
                  c.alignment === "left"
                    ? "start"
                    : c.alignment === "right"
                    ? "end"
                    : "middle";

                const vAlign =
                  c.verticalAlign === "top"
                    ? "hanging"
                    : c.verticalAlign === "bottom"
                    ? "baseline"
                    : "central";

                return (
                  <g
                    transform={`translate(${posX}, ${posY}) rotate(${rot}) scale(1, -1)`}
                  >
                    {c.technique === "laser_marked" ? (
                      <>
                        {/* Burnt Thermal Glow Halo */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={anchor}
                          dominantBaseline={vAlign}
                          fontFamily={c.fontFamily}
                          fontSize={`${c.fontSizeMm}px`}
                          fontWeight={c.isBold ? "bold" : "normal"}
                          fontStyle={c.isItalic ? "italic" : "normal"}
                          fill="#451a03"
                          stroke="#78350f"
                          strokeWidth={0.6 / zoomLevel}
                          opacity="0.85"
                          style={{ letterSpacing: `${c.letterSpacingMm}px` }}
                        >
                          {displayText}
                        </text>
                        {/* Deep Charred Core */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={anchor}
                          dominantBaseline={vAlign}
                          fontFamily={c.fontFamily}
                          fontSize={`${c.fontSizeMm}px`}
                          fontWeight={c.isBold ? "bold" : "normal"}
                          fontStyle={c.isItalic ? "italic" : "normal"}
                          fill={
                            c.charFinish === "amber_toast"
                              ? "#78350f"
                              : c.charFinish === "deep_carbon"
                              ? "#09090b"
                              : "#1c1917"
                          }
                          style={{ letterSpacing: `${c.letterSpacingMm}px` }}
                        >
                          {displayText}
                        </text>
                      </>
                    ) : (
                      <>
                        {/* 3D Carved Bevel Highlight */}
                        <text
                          x="-0.3"
                          y="-0.3"
                          textAnchor={anchor}
                          dominantBaseline={vAlign}
                          fontFamily={c.fontFamily}
                          fontSize={`${c.fontSizeMm}px`}
                          fontWeight={c.isBold ? "bold" : "normal"}
                          fontStyle={c.isItalic ? "italic" : "normal"}
                          fill="rgba(255, 255, 255, 0.45)"
                          style={{ letterSpacing: `${c.letterSpacingMm}px` }}
                        >
                          {displayText}
                        </text>
                        {/* 3D Carved Pocket Drop Shadow */}
                        <text
                          x="0.4"
                          y="0.4"
                          textAnchor={anchor}
                          dominantBaseline={vAlign}
                          fontFamily={c.fontFamily}
                          fontSize={`${c.fontSizeMm}px`}
                          fontWeight={c.isBold ? "bold" : "normal"}
                          fontStyle={c.isItalic ? "italic" : "normal"}
                          fill="rgba(0, 0, 0, 0.85)"
                          style={{ letterSpacing: `${c.letterSpacingMm}px` }}
                        >
                          {displayText}
                        </text>
                        {/* Carved Wood Bed */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={anchor}
                          dominantBaseline={vAlign}
                          fontFamily={c.fontFamily}
                          fontSize={`${c.fontSizeMm}px`}
                          fontWeight={c.isBold ? "bold" : "normal"}
                          fontStyle={c.isItalic ? "italic" : "normal"}
                          fill="#271307"
                          style={{ letterSpacing: `${c.letterSpacingMm}px` }}
                        >
                          {displayText}
                        </text>
                      </>
                    )}
                  </g>
                );
              })()}
            </g>
          )}

          {/* Spoon Concavity & Ovoid Ghost Cutter 2D Overlay */}
          {parameters.spoonConcavity && (
            <Concavity2DOverlay
              concavity={parameters.spoonConcavity}
              viewMode={displaySettings.viewMode}
              units={units}
              zoomLevel={zoomLevel}
              onStartDragHandle={handleStartConcavityDrag}
            />
          )}

          {/* Dimension Overlays */}
          {displaySettings.showDimensions && design.dimensions && (
            <g id="svg-dimension-overlays">
              {design.dimensions.map((dim: DimensionItem) => {
                const p1 = dim.startPoint;
                const p2 = dim.endPoint;
                const midX = (p1.x + p2.x) / 2;
                const midY = (p1.y + p2.y) / 2;
                const isHoriz = Math.abs(p2.y - p1.y) < Math.abs(p2.x - p1.x);

                return (
                  <g key={dim.id} className="select-none">
                    {/* Leader Line */}
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#f59e0b"
                      strokeWidth={1 / zoomLevel}
                      strokeDasharray={`${3 / zoomLevel},${2 / zoomLevel}`}
                    />
                    {/* End Ticks */}
                    <circle cx={p1.x} cy={p1.y} r={2.5 / zoomLevel} fill="#f59e0b" />
                    <circle cx={p2.x} cy={p2.y} r={2.5 / zoomLevel} fill="#f59e0b" />

                    {/* Dimension Label Badge */}
                    <g transform={`translate(${midX}, ${midY}) scale(1, -1)`}>
                      <rect
                        x={-28 / zoomLevel}
                        y={-9 / zoomLevel}
                        width={56 / zoomLevel}
                        height={18 / zoomLevel}
                        rx={4 / zoomLevel}
                        fill="#1c1917"
                        stroke="#f59e0b"
                        strokeWidth={0.8 / zoomLevel}
                      />
                      <text
                        x={0}
                        y={3.5 / zoomLevel}
                        fill="#fef3c7"
                        fontSize={10 / zoomLevel}
                        fontFamily="monospace"
                        fontWeight="600"
                        textAnchor="middle"
                      >
                        {formatDimension(dim.valueMm, units)}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* Control Polygon, Bézier Handles, and Points */}
          {displaySettings.showControlPoints && (
            <g id="svg-control-points-layer">
              {activeGeometry.points.map((pt: ControlPoint) => {
                const isSelected = activePointId === pt.id;

                const handleInWorld = { x: pt.x + pt.handleIn.x, y: pt.y + pt.handleIn.y };
                const handleOutWorld = { x: pt.x + pt.handleOut.x, y: pt.y + pt.handleOut.y };

                return (
                  <g key={pt.id} className="control-point-node">
                    {/* Tangent Handle Lines (when selected or showHandles enabled) */}
                    {(isSelected || displaySettings.showHandles) && (
                      <>
                        {/* Handle In Line */}
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={handleInWorld.x}
                          y2={handleInWorld.y}
                          stroke="#06b6d4"
                          strokeWidth={1.2 / zoomLevel}
                        />
                        {/* Handle In Control Dot */}
                        <circle
                          cx={handleInWorld.x}
                          cy={handleInWorld.y}
                          r={4.5 / zoomLevel}
                          fill="#0891b2"
                          stroke="#cffafe"
                          strokeWidth={1.2 / zoomLevel}
                          className="cursor-pointer hover:scale-125"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            onSelectPoint(pt.id, "in");
                            setActiveDragTarget({
                              pointId: pt.id,
                              type: "in",
                              initialX: pt.x,
                              initialY: pt.y,
                              initialHandleIn: pt.handleIn,
                              initialHandleOut: pt.handleOut,
                              dragStartWorld: screenToWorld(e.clientX, e.clientY),
                              dragStartScreen: { x: e.clientX, y: e.clientY },
                              hasMoved: false,
                            });
                          }}
                        />

                        {/* Handle Out Line */}
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={handleOutWorld.x}
                          y2={handleOutWorld.y}
                          stroke="#10b981"
                          strokeWidth={1.2 / zoomLevel}
                        />
                        {/* Handle Out Control Dot */}
                        <circle
                          cx={handleOutWorld.x}
                          cy={handleOutWorld.y}
                          r={4.5 / zoomLevel}
                          fill="#059669"
                          stroke="#d1fae5"
                          strokeWidth={1.2 / zoomLevel}
                          className="cursor-pointer hover:scale-125"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            onSelectPoint(pt.id, "out");
                            setActiveDragTarget({
                              pointId: pt.id,
                              type: "out",
                              initialX: pt.x,
                              initialY: pt.y,
                              initialHandleIn: pt.handleIn,
                              initialHandleOut: pt.handleOut,
                              dragStartWorld: screenToWorld(e.clientX, e.clientY),
                              dragStartScreen: { x: e.clientX, y: e.clientY },
                              hasMoved: false,
                            });
                          }}
                        />
                      </>
                    )}

                    {/* Primary Node Anchor Point */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={(isSelected ? 7 : 5) / zoomLevel}
                      fill={isSelected ? "#f59e0b" : "#fafaf9"}
                      stroke={isSelected ? "#ffffff" : "#44403c"}
                      strokeWidth={2 / zoomLevel}
                      className="cursor-grab active:cursor-grabbing hover:scale-110"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        onSelectPoint(pt.id, "point");
                        setActiveDragTarget({
                          pointId: pt.id,
                          type: "point",
                          initialX: pt.x,
                          initialY: pt.y,
                          initialHandleIn: pt.handleIn,
                          initialHandleOut: pt.handleOut,
                          dragStartWorld: screenToWorld(e.clientX, e.clientY),
                          dragStartScreen: { x: e.clientX, y: e.clientY },
                          hasMoved: false,
                        });
                      }}
                    />

                    {/* 🔄 ON-SITE ROTATIONAL TANGENT & SMOOTHNESS WIDGET */}
                    {isSelected && (
                      <g className="rotational-tangent-widget">
                        {/* 1. Outer Radial Angle Dial Ring */}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={28 / zoomLevel}
                          fill="none"
                          stroke="rgba(245, 158, 11, 0.4)"
                          strokeWidth={1.5 / zoomLevel}
                          strokeDasharray={`${3 / zoomLevel}, ${3 / zoomLevel}`}
                          className="cursor-pointer hover:stroke-amber-400"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setActiveDragTarget({
                              pointId: pt.id,
                              type: "rotational_dial",
                              initialX: pt.x,
                              initialY: pt.y,
                              initialHandleIn: pt.handleIn,
                              initialHandleOut: pt.handleOut,
                              dragStartWorld: screenToWorld(e.clientX, e.clientY),
                              dragStartScreen: { x: e.clientX, y: e.clientY },
                              hasMoved: false,
                            });
                          }}
                        />

                        {/* Cardinal Angle Snapping Ticks (0, 45, 90, 135, 180, 225, 270, 315) */}
                        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                          const rad = (deg * Math.PI) / 180;
                          const r1 = 25 / zoomLevel;
                          const r2 = 31 / zoomLevel;
                          const x1 = pt.x + Math.cos(rad) * r1;
                          const y1 = pt.y + Math.sin(rad) * r1;
                          const x2 = pt.x + Math.cos(rad) * r2;
                          const y2 = pt.y + Math.sin(rad) * r2;

                          return (
                            <line
                              key={deg}
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke={deg % 90 === 0 ? "#f59e0b" : "rgba(245, 158, 11, 0.6)"}
                              strokeWidth={(deg % 90 === 0 ? 1.5 : 0.8) / zoomLevel}
                              className="cursor-pointer hover:stroke-white"
                              title={`Snap tangent to ${deg}°`}
                              onClick={(e) => {
                                e.stopPropagation();
                                const lenIn = Math.hypot(pt.handleIn.x, pt.handleIn.y) || 12;
                                const lenOut = Math.hypot(pt.handleOut.x, pt.handleOut.y) || 12;
                                onUpdatePoint(
                                  pt.id,
                                  pt.x,
                                  pt.y,
                                  { x: -Math.cos(rad) * lenIn, y: -Math.sin(rad) * lenIn },
                                  { x: Math.cos(rad) * lenOut, y: Math.sin(rad) * lenOut }
                                );
                              }}
                            />
                          );
                        })}

                        {/* Rotational Grip Dial Indicator */}
                        {(() => {
                          const currentAngle = Math.atan2(pt.handleOut.y, pt.handleOut.x);
                          const gripX = pt.x + Math.cos(currentAngle) * (28 / zoomLevel);
                          const gripY = pt.y + Math.sin(currentAngle) * (28 / zoomLevel);
                          return (
                            <g
                              className="cursor-ew-resize group"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                setActiveDragTarget({
                                  pointId: pt.id,
                                  type: "rotational_dial",
                                  initialX: pt.x,
                                  initialY: pt.y,
                                  initialHandleIn: pt.handleIn,
                                  initialHandleOut: pt.handleOut,
                                  dragStartWorld: screenToWorld(e.clientX, e.clientY),
                                  dragStartScreen: { x: e.clientX, y: e.clientY },
                                  hasMoved: false,
                                });
                              }}
                            >
                              <circle
                                cx={gripX}
                                cy={gripY}
                                r={4.5 / zoomLevel}
                                fill="#f59e0b"
                                stroke="#ffffff"
                                strokeWidth={1.5 / zoomLevel}
                                className="group-hover:scale-125 drop-shadow"
                              />
                            </g>
                          );
                        })()}

                        {/* Radius / Tension Grip */}
                        {(() => {
                          const currentAngle = Math.atan2(pt.handleOut.y, pt.handleOut.x);
                          const radiusDist = Math.hypot(pt.handleOut.x, pt.handleOut.y);
                          const tensionX = pt.x + Math.cos(currentAngle) * (radiusDist + 8 / zoomLevel);
                          const tensionY = pt.y + Math.sin(currentAngle) * (radiusDist + 8 / zoomLevel);
                          return (
                            <g
                              className="cursor-ns-resize group"
                              title="Drag to adjust curve tension / handle length"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                setActiveDragTarget({
                                  pointId: pt.id,
                                  type: "rotational_radius",
                                  initialX: pt.x,
                                  initialY: pt.y,
                                  initialHandleIn: pt.handleIn,
                                  initialHandleOut: pt.handleOut,
                                  dragStartWorld: screenToWorld(e.clientX, e.clientY),
                                  dragStartScreen: { x: e.clientX, y: e.clientY },
                                  hasMoved: false,
                                });
                              }}
                            >
                              <rect
                                x={tensionX - 3 / zoomLevel}
                                y={tensionY - 3 / zoomLevel}
                                width={6 / zoomLevel}
                                height={6 / zoomLevel}
                                fill="#3b82f6"
                                stroke="#ffffff"
                                strokeWidth={1 / zoomLevel}
                                className="group-hover:scale-125"
                              />
                            </g>
                          );
                        })()}

                        {/* On-Site Live Angle Badge & Quick Modifiers */}
                        <g transform={`translate(${pt.x}, ${pt.y - 36 / zoomLevel})`}>
                          <rect
                            x={-34 / zoomLevel}
                            y={-8 / zoomLevel}
                            width={68 / zoomLevel}
                            height={16 / zoomLevel}
                            rx={4 / zoomLevel}
                            fill="#18181b"
                            stroke="#f59e0b"
                            strokeWidth={1 / zoomLevel}
                            opacity="0.95"
                          />
                          <text
                            x="0"
                            y={3 / zoomLevel}
                            fill="#fde68a"
                            fontSize={8.5 / zoomLevel}
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            ∠ {rotationalAngleDeg !== null ? rotationalAngleDeg : Math.round(((Math.atan2(pt.handleOut.y, pt.handleOut.x) * 180) / Math.PI + 360) % 360)}° {pt.smooth ? "(Smooth)" : "(Sharp)"}
                          </text>
                        </g>

                        {/* Quick On-Site Action Floating Mini Buttons */}
                        <g transform={`translate(${pt.x}, ${pt.y + 36 / zoomLevel})`}>
                          {/* Add Free Point Nearby Button */}
                          <g
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              import("../../state/useDesignStore").then(({ useDesignStore }) => {
                                useDesignStore.getState().addFreeControlPoint(pt.x + 15, pt.y);
                              });
                            }}
                          >
                            <rect
                              x={-42 / zoomLevel}
                              y={-7 / zoomLevel}
                              width={38 / zoomLevel}
                              height={14 / zoomLevel}
                              rx={3 / zoomLevel}
                              fill="#047857"
                              stroke="#a7f3d0"
                              strokeWidth={0.7 / zoomLevel}
                            />
                            <text
                              x={-23 / zoomLevel}
                              y={2.5 / zoomLevel}
                              fill="#ecfdf5"
                              fontSize={7.5 / zoomLevel}
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              + Free Pt
                            </text>
                          </g>

                          {/* Delete Point Button */}
                          <g
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              import("../../state/useDesignStore").then(({ useDesignStore }) => {
                                useDesignStore.getState().deleteControlPoint(pt.id);
                              });
                            }}
                          >
                            <rect
                              x={4 / zoomLevel}
                              y={-7 / zoomLevel}
                              width={38 / zoomLevel}
                              height={14 / zoomLevel}
                              rx={3 / zoomLevel}
                              fill="#b91c1c"
                              stroke="#fca5a5"
                              strokeWidth={0.7 / zoomLevel}
                            />
                            <text
                              x={23 / zoomLevel}
                              y={2.5 / zoomLevel}
                              fill="#fef2f2"
                              fontSize={7.5 / zoomLevel}
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              🗑️ Delete
                            </text>
                          </g>
                        </g>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}
        </g>
      </svg>

      {/* 🎯 AUTOFOCUS & CENTER ZOOM FLOATING TOOL */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        {onAutoFocus && (
          <button
            id="btn-autofocus-spoon"
            onClick={onAutoFocus}
            className="px-3 py-1.5 bg-amber-500/90 hover:bg-amber-500 text-slate-950 font-mono text-xs font-black uppercase tracking-wider rounded-xl shadow-[0_4px_20px_rgba(245,158,11,0.4)] flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
            title="Autofocus & Center Zoom directly over Spoon [F]"
          >
            <span className="text-base">🎯</span>
            <span>Autofocus Spoon</span>
          </button>
        )}
      </div>

      {/* 🧭 SPOON CAD SCROLL BANNER & ATELIER MINIMAP RAIL (COLLAPSIBLE INTO SMALL ICON) */}
      {isLandmarksCollapsed ? (
        <button
          id="btn-expand-landmarks-icon"
          onClick={() => {
            bubbleAudio.playClick();
            setIsLandmarksCollapsed(false);
          }}
          className="absolute bottom-3 left-3 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-2xl bg-[#0c0a09]/95 hover:bg-stone-900 border border-amber-500/50 text-amber-400 shadow-[0_4px_20px_rgba(0,0,0,0.6)] flex items-center justify-center transition-all hover:scale-105 active:scale-95 touch-manipulation backdrop-blur-md group"
          title="Open Spoon Landmarks & Navigation Bar"
        >
          <Compass className="w-5 h-5 group-hover:rotate-45 transition-transform" />
          <span className="sr-only">Open Spoon Landmarks</span>
        </button>
      ) : (
        <div
          id="spoon-scroll-banner"
          className="absolute bottom-3 left-3 right-3 sm:left-4 sm:right-auto z-20 max-w-2xl bg-[#0c0a09]/95 backdrop-blur-md border border-amber-500/40 rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-2xl flex items-center justify-between gap-2 sm:gap-3 text-xs select-none animate-fadeIn"
        >
          {/* Left: Scroll Track & Quick Landmark Jumps */}
          <div className="flex items-center gap-2 overflow-x-auto scroll-smooth overscroll-x-contain touch-pan-x scrollbar-none py-0.5">
            <span className="text-[10px] font-mono font-bold text-amber-500 uppercase tracking-wider flex items-center gap-1 shrink-0">
              <span>🗺️</span>
              <span>Landmarks:</span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  onPanChange({ x: 220, y: panOffset.y });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-400 border border-stone-700/60 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Jump to Spoon Bowl Tip"
              >
                🥄 Tip (0mm)
              </button>
              <button
                onClick={() => {
                  onPanChange({ x: 120, y: panOffset.y });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-400 border border-stone-700/60 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Jump to Bowl Basin Center"
              >
                🥣 Basin (~40mm)
              </button>
              <button
                onClick={() => {
                  onPanChange({ x: 0, y: panOffset.y });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-400 border border-stone-700/60 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Jump to Neck Transition"
              >
                🌿 Neck (~90mm)
              </button>
              <button
                onClick={() => {
                  onPanChange({ x: -140, y: panOffset.y });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-400 border border-stone-700/60 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Jump to Handle Body"
              >
                🪵 Handle (~160mm)
              </button>
              <button
                onClick={() => {
                  onPanChange({ x: -260, y: panOffset.y });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-400 border border-stone-700/60 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Jump to Handle Tail Tip"
              >
                ✨ Tail (~220mm)
              </button>
              <button
                onClick={() => {
                  onPanChange({ x: 0, y: 0 });
                }}
                className="min-h-[44px] sm:min-h-[28px] px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[11px] sm:text-[10px] font-mono transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
                title="Center Origin (0,0)"
              >
                🎯 Origin (0,0)
              </button>
            </div>
          </div>

          {/* Right: Quick Pan Offset, Zoom indicator & Collapse Button */}
          <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] text-stone-400 border-l border-stone-800 pl-2">
            <div className="hidden sm:flex items-center gap-1">
              <span>Zoom:</span>
              <span className="text-amber-400 font-bold">{Math.round(zoomLevel * 100)}%</span>
            </div>
            <button
              id="btn-collapse-landmarks-bar"
              onClick={() => {
                bubbleAudio.playClick();
                setIsLandmarksCollapsed(true);
              }}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
              title="Collapse into small icon"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Pressure-Point & Durability Heatmap Analysis HUD Card */}
      {displaySettings.showPressureAnalysis && (
        <PressureAnalysisHud design={design} />
      )}
    </div>
  );
};

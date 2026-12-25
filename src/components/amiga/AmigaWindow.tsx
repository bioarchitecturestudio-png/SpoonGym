import React, { useState, useRef } from "react";
import { WidgetWindowState, BubbleTheme } from "../../types/windowLayout";
import { bubbleAudio } from "../../utils/bubbleAudio";
import { Minus, X, Layers, Sparkles, Magnet, Scaling, Flame, Zap, Droplet, Move } from "lucide-react";

interface BubbleWindowProps {
  windowState: WidgetWindowState;
  theme?: BubbleTheme;
  children: React.ReactNode;
  onUpdatePosition: (id: string, x: number, y: number) => void;
  onUpdateDimensions?: (id: string, width: number, height: number) => void;
  onToggleCollapse: (id: string) => void;
  onClose: (id: string) => void;
  onFocus: (id: string) => void;
  onCycleDepth?: (id: string) => void;
}

export const BubbleWindow: React.FC<BubbleWindowProps> = ({
  windowState,
  theme = "sapphire_bubble",
  children,
  onUpdatePosition,
  onUpdateDimensions,
  onToggleCollapse,
  onClose,
  onFocus,
  onCycleDepth,
}) => {
  const {
    id,
    title,
    x,
    y,
    width,
    height,
    isCollapsed,
    isVisible,
    zIndex,
    dockedTo,
    frameColorOverride,
    elementalBlastEffect,
  } = windowState;

  const isDraggingRef = useRef(false);
  const isResizingRef = useRef(false);
  const lastTapTimeRef = useRef(0);
  const [isMovableMode, setIsMovableMode] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [bounceScale, setBounceScale] = useState(1);
  const [liveDimensions, setLiveDimensions] = useState<{ width: number; height: number } | null>(null);

  const dragStartRef = useRef<{
    mouseX: number;
    mouseY: number;
    winX: number;
    winY: number;
    winW: number;
    winH: number;
  }>({
    mouseX: 0,
    mouseY: 0,
    winX: 0,
    winY: 0,
    winW: width,
    winH: height || 300,
  });

  const activateMoveAndDrag = (clientX: number, clientY: number) => {
    onFocus(id);
    setIsMovableMode(true);
    isDraggingRef.current = true;
    dragStartRef.current = {
      mouseX: clientX,
      mouseY: clientY,
      winX: x,
      winY: y,
      winW: width,
      winH: height || 300,
    };
    bubbleAudio.playBubbleSnap();
  };

  const handleMouseDownFrame = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    // Don't drag if clicking interactive elements inside the window
    const interactiveTarget = (e.target as HTMLElement).closest(
      "button, input, select, textarea, canvas, a, [data-no-drag], [role='slider'], .nodrag, .resize-handle"
    );
    if (interactiveTarget) return;

    onFocus(id);

    // If double-clicking with mouse, activate movable mode
    if (e.detail === 2) {
      setIsMovableMode(true);
      bubbleAudio.playBubbleSnap();
    }

    isDraggingRef.current = true;
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      winX: x,
      winY: y,
      winW: width,
      winH: height || 300,
    };

    const handleMouseMove = (ev: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = ev.clientX - dragStartRef.current.mouseX;
      const dy = ev.clientY - dragStartRef.current.mouseY;

      const screenW = window.innerWidth;
      const screenH = window.innerHeight;

      const newX = Math.max(4, Math.min(screenW - 60, dragStartRef.current.winX + dx));
      const newY = Math.max(48, Math.min(screenH - 40, dragStartRef.current.winY + dy));

      onUpdatePosition(id, newX, newY);
    };

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        // Subtle organic bounce on release
        setBounceScale(1.02);
        setTimeout(() => setBounceScale(1), 160);
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // Mobile Touch Handlers: Double-Tap to Move Drag & Drop
  const handleTouchStartFrame = (e: React.TouchEvent) => {
    const interactiveTarget = (e.target as HTMLElement).closest(
      "button, input, select, textarea, canvas, a, [data-no-drag], [role='slider'], .nodrag, .resize-handle"
    );
    if (interactiveTarget) return;

    onFocus(id);
    const touch = e.touches[0];
    const now = Date.now();
    const timeDiff = now - lastTapTimeRef.current;
    lastTapTimeRef.current = now;

    // Double tap detected (< 380ms)
    if (timeDiff < 380) {
      e.preventDefault();
      activateMoveAndDrag(touch.clientX, touch.clientY);
    } else if (isMovableMode) {
      // In movable mode, touching immediately moves
      isDraggingRef.current = true;
      dragStartRef.current = {
        mouseX: touch.clientX,
        mouseY: touch.clientY,
        winX: x,
        winY: y,
        winW: width,
        winH: height || 300,
      };
    }
  };

  const handleTouchMoveFrame = (e: React.TouchEvent) => {
    if (!isDraggingRef.current) return;
    if (e.cancelable) e.preventDefault();
    const touch = e.touches[0];
    const dx = touch.clientX - dragStartRef.current.mouseX;
    const dy = touch.clientY - dragStartRef.current.mouseY;

    const screenW = window.innerWidth;
    const screenH = window.innerHeight;

    const newX = Math.max(4, Math.min(screenW - 50, dragStartRef.current.winX + dx));
    const newY = Math.max(48, Math.min(screenH - 40, dragStartRef.current.winY + dy));

    onUpdatePosition(id, newX, newY);
  };

  const handleTouchEndFrame = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setBounceScale(1.02);
      setTimeout(() => setBounceScale(1), 160);
      bubbleAudio.playBubbleSnap();
    }
  };

  const handleDoubleClickFrame = (e: React.MouseEvent) => {
    e.stopPropagation();
    activateMoveAndDrag(e.clientX, e.clientY);
  };

  // Drag-to-Resize Handler at Bottom-Right Corner (Mouse + Touch)
  const handleMouseDownResize = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.button !== 0 || !onUpdateDimensions) return;

    onFocus(id);
    isResizingRef.current = true;
    setIsResizing(true);

    const startW = width;
    const startH = height || 300;
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      winX: x,
      winY: y,
      winW: startW,
      winH: startH,
    };
    setLiveDimensions({ width: startW, height: startH });

    const handleMouseMoveResize = (ev: MouseEvent) => {
      if (!isResizingRef.current) return;
      const dx = ev.clientX - dragStartRef.current.mouseX;
      const dy = ev.clientY - dragStartRef.current.mouseY;

      const newW = Math.max(220, Math.min(window.innerWidth - x - 20, dragStartRef.current.winW + dx));
      const newH = Math.max(120, Math.min(window.innerHeight - y - 20, dragStartRef.current.winH + dy));

      setLiveDimensions({ width: Math.round(newW), height: Math.round(newH) });
      onUpdateDimensions(id, Math.round(newW), Math.round(newH));
    };

    const handleMouseUpResize = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        setIsResizing(false);
        setLiveDimensions(null);
        bubbleAudio.playBubbleSnap();
      }
      window.removeEventListener("mousemove", handleMouseMoveResize);
      window.removeEventListener("mouseup", handleMouseUpResize);
    };

    window.addEventListener("mousemove", handleMouseMoveResize);
    window.addEventListener("mouseup", handleMouseUpResize);
  };

  const handleTouchStartResize = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!onUpdateDimensions) return;
    const touch = e.touches[0];
    onFocus(id);
    isResizingRef.current = true;
    setIsResizing(true);

    const startW = width;
    const startH = height || 300;
    dragStartRef.current = {
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      winX: x,
      winY: y,
      winW: startW,
      winH: startH,
    };
    setLiveDimensions({ width: startW, height: startH });
  };

  const handleTouchMoveResize = (e: React.TouchEvent) => {
    if (!isResizingRef.current) return;
    if (e.cancelable) e.preventDefault();
    const touch = e.touches[0];
    const dx = touch.clientX - dragStartRef.current.mouseX;
    const dy = touch.clientY - dragStartRef.current.mouseY;

    const newW = Math.max(200, Math.min(window.innerWidth - x - 10, dragStartRef.current.winW + dx));
    const newH = Math.max(120, Math.min(window.innerHeight - y - 20, dragStartRef.current.winH + dy));

    setLiveDimensions({ width: Math.round(newW), height: Math.round(newH) });
    onUpdateDimensions?.(id, Math.round(newW), Math.round(newH));
  };

  const handleTouchEndResize = () => {
    if (isResizingRef.current) {
      isResizingRef.current = false;
      setIsResizing(false);
      setLiveDimensions(null);
      bubbleAudio.playBubbleSnap();
    }
  };

  const handleHeaderDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    activateMoveAndDrag(e.clientX, e.clientY);
  };

  if (!isVisible) return null;

  // Theme Stylings
  let headerGradient = "from-[#1E293B] via-[#0F172A] to-[#1E293B]";
  let borderGlow = "border-blue-500/30 shadow-[0_8px_32px_rgba(0,0,0,0.6)]";
  let pillColor = "bg-blue-600/80 text-blue-100";
  let bodyBg = "bg-[#0B0F19]/95 backdrop-blur-xl";

  if (theme === "obsidian_bubble") {
    headerGradient = "from-[#18181B] via-[#09090B] to-[#18181B]";
    borderGlow = "border-zinc-700/50 shadow-[0_8px_32px_rgba(0,0,0,0.8)]";
    pillColor = "bg-amber-500/20 text-amber-300 border border-amber-500/40";
    bodyBg = "bg-[#09090B]/98 backdrop-blur-xl";
  } else if (theme === "forest_bubble") {
    headerGradient = "from-[#064E3B] via-[#022C22] to-[#064E3B]";
    borderGlow = "border-emerald-500/40 shadow-[0_8px_32px_rgba(0,20,10,0.6)]";
    pillColor = "bg-emerald-600/80 text-emerald-100";
    bodyBg = "bg-[#031A14]/95 backdrop-blur-xl";
  } else if (theme === "solar_bubble") {
    headerGradient = "from-[#7C2D12] via-[#451A03] to-[#7C2D12]";
    borderGlow = "border-amber-600/40 shadow-[0_8px_32px_rgba(30,10,0,0.6)]";
    pillColor = "bg-amber-600/80 text-amber-100";
    bodyBg = "bg-[#1A0B05]/95 backdrop-blur-xl";
  }

  // Dynamic override when gnome transformed frame with Super Power
  const customBorderStyle = frameColorOverride
    ? {
        borderColor: frameColorOverride,
        boxShadow: `0 0 25px ${frameColorOverride}44, 0 12px 35px rgba(0,0,0,0.8)`,
      }
    : undefined;

  return (
    <div
      id={`bubble-win-${id}`}
      onMouseDown={handleMouseDownFrame}
      onDoubleClick={handleDoubleClickFrame}
      onTouchStart={handleTouchStartFrame}
      onTouchMove={handleTouchMoveFrame}
      onTouchEnd={handleTouchEndFrame}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed select-none flex flex-col rounded-2xl border transition-[transform,border-color,box-shadow] duration-200 ${
        isMovableMode
          ? "ring-2 ring-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)] cursor-move touch-none"
          : "cursor-grab active:cursor-grabbing"
      } ${
        frameColorOverride ? "" : borderGlow
      } ${bodyBg} ${
        elementalBlastEffect ? "animate-pulse scale-[1.03]" : ""
      }`}
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        maxWidth: "calc(100vw - 16px)",
        height: isCollapsed ? "auto" : height ? `${height}px` : "auto",
        zIndex: elementalBlastEffect ? 99999 : isMovableMode ? 9990 : zIndex || 30,
        transform: `scale(${bounceScale})`,
        ...customBorderStyle,
      }}
    >
      {/* 🖐️ Mobile Double-Click Drag & Drop Active Badge Indicator */}
      {isMovableMode && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setIsMovableMode(false);
            bubbleAudio.playBubbleSnap();
          }}
          onTouchStart={(e) => {
            e.stopPropagation();
            setIsMovableMode(false);
            bubbleAudio.playBubbleSnap();
          }}
          className="absolute -top-9 left-1/2 -translate-x-1/2 px-3.5 py-1 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 text-xs font-mono font-black rounded-full shadow-2xl flex items-center gap-1.5 cursor-pointer z-50 animate-bounce hover:scale-105 active:scale-95 border border-amber-300 whitespace-nowrap"
          title="Drag anywhere to move. Tap to drop & lock in place"
        >
          <Move className="w-3.5 h-3.5 animate-spin" />
          <span>DRAG TO MOVE • TAP TO DROP</span>
        </div>
      )}

      {/* 💥 ELEMENTAL SUPER POWER MELTING BLAST FX OVERLAY */}
      {elementalBlastEffect && (
        <div className="absolute inset-0 z-50 rounded-2xl overflow-hidden pointer-events-none flex flex-col items-center justify-center backdrop-blur-sm">
          {elementalBlastEffect.type === "acid" && (
            <div className="absolute inset-0 bg-emerald-950/70 border-4 border-emerald-400 rounded-2xl flex flex-col items-center justify-center p-3 animate-pulse shadow-[0_0_50px_#10b981]">
              <div className="text-3xl animate-bounce">🧪</div>
              <div className="text-emerald-300 font-mono font-black text-xs sm:text-sm tracking-widest text-center mt-1 uppercase drop-shadow-[0_0_10px_#10b981]">
                ⚡ ACID CORROSION BLAST! ⚡
              </div>
              <div className="text-xs text-emerald-200 font-mono text-center mt-0.5">
                {elementalBlastEffect.gnomeName} dissolved & reconstituted the frame in Emerald Acid!
              </div>
              {/* Dripping Acid particles */}
              <div className="absolute bottom-0 left-0 right-0 h-4 bg-gradient-to-t from-emerald-500 to-transparent animate-ping opacity-60" />
            </div>
          )}

          {elementalBlastEffect.type === "lava" && (
            <div className="absolute inset-0 bg-orange-950/75 border-4 border-orange-500 rounded-2xl flex flex-col items-center justify-center p-3 animate-pulse shadow-[0_0_50px_#f97316]">
              <div className="text-3xl animate-bounce">🌋</div>
              <div className="text-orange-300 font-mono font-black text-xs sm:text-sm tracking-widest text-center mt-1 uppercase drop-shadow-[0_0_10px_#f97316]">
                🔥 MOLTEN LAVA ERUPTION! 🔥
              </div>
              <div className="text-xs text-orange-200 font-mono text-center mt-0.5">
                {elementalBlastEffect.gnomeName} forged the frame in Magma Fire!
              </div>
              <div className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-amber-400 to-transparent animate-pulse opacity-80" />
            </div>
          )}

          {elementalBlastEffect.type === "black_matter" && (
            <div className="absolute inset-0 bg-purple-950/80 border-4 border-purple-400 rounded-2xl flex flex-col items-center justify-center p-3 animate-pulse shadow-[0_0_60px_#a855f7]">
              <div className="text-3xl animate-spin">🌌</div>
              <div className="text-purple-200 font-mono font-black text-xs sm:text-sm tracking-widest text-center mt-1 uppercase drop-shadow-[0_0_12px_#c084fc]">
                ✨ VOID CONDENSATION BLAST! ✨
              </div>
              <div className="text-xs text-purple-200 font-mono text-center mt-0.5">
                {elementalBlastEffect.gnomeName} transmuted the frame via Dark Void Matter!
              </div>
              <div className="absolute inset-0 border-2 border-dashed border-purple-300 animate-spin opacity-50" />
            </div>
          )}
        </div>
      )}

      {/* Magnetic Snapping Indicator Tag */}
      {dockedTo && (
        <div className="absolute -top-3.5 left-6 px-2.5 py-0.5 bg-blue-500 text-xs font-mono font-bold text-white rounded-full flex items-center gap-1 shadow-md z-40 pointer-events-none">
          <Magnet className="w-3 h-3" />
          <span>DOCKED</span>
        </div>
      )}

      {/* Resizing Live Dimension Tooltip Pill */}
      {isResizing && liveDimensions && (
        <div className="absolute -bottom-9 right-2 px-3 py-1 bg-amber-500 text-black text-xs font-mono font-extrabold rounded-md shadow-xl z-50 pointer-events-none animate-pulse flex items-center gap-1.5">
          <Scaling className="w-3.5 h-3.5" />
          <span>{liveDimensions.width} × {liveDimensions.height} px</span>
        </div>
      )}

      {/* Bubble Pill Header */}
      <div
        onDoubleClick={handleHeaderDoubleClick}
        className={`h-9.5 bg-gradient-to-r ${headerGradient} rounded-t-2xl border-b border-white/10 flex items-center justify-between px-3 relative select-none`}
        style={frameColorOverride ? { borderBottomColor: `${frameColorOverride}66` } : undefined}
      >
        {/* Left: Soft Capsule Indicator & Title */}
        <div className="flex items-center gap-2 overflow-hidden mr-2">
          <div className="flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]"
              style={{ backgroundColor: frameColorOverride || "#34D399" }}
            />
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />
          </div>
          <span className="text-xs font-mono font-bold tracking-wider text-white uppercase truncate">
            {title}
          </span>
          {/* Subtle Dimension Pill on Hover */}
          {(isHovered || isResizing) && !isCollapsed && (
            <span className="hidden sm:inline-block text-xs font-mono text-slate-300 bg-black/40 px-2 py-0.5 rounded border border-white/10">
              {width}×{height || 300}
            </span>
          )}
        </div>

        {/* Right: Bubble Action Gadgets */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Move mode toggle button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMovableMode(!isMovableMode);
              bubbleAudio.playBubbleSnap();
            }}
            title={isMovableMode ? "Lock position" : "Double-click/tap window to drag & drop on mobile"}
            className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
              isMovableMode
                ? "bg-amber-500 text-black shadow-[0_0_8px_#f59e0b]"
                : "bg-white/5 hover:bg-white/15 text-white/70 hover:text-white"
            }`}
          >
            <Move className="w-2.5 h-2.5" />
          </button>

          {/* Depth / Layer cycle button */}
          {onCycleDepth && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                bubbleAudio.playClick();
                onCycleDepth(id);
              }}
              title="Push Window Behind"
              className="w-5 h-5 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
            >
              <Layers className="w-2.5 h-2.5" />
            </button>
          )}

          {/* Minimize / Expand Toggle */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(id);
            }}
            title={isCollapsed ? "Expand Pod" : "Collapse Pod"}
            className="w-5 h-5 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
          >
            <Minus className="w-2.5 h-2.5" />
          </button>

          {/* Close Bubble */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose(id);
            }}
            title="Close Window"
            className="w-5 h-5 rounded-full bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      {/* Bubble Body Content Area */}
      {!isCollapsed && (
        <div className="flex-1 w-full overflow-hidden rounded-b-2xl flex flex-col bg-inherit relative">
          {children}

          {/* 📐 DRAG-TO-RESIZE HANDLE AT BOTTOM-RIGHT CORNER */}
          {onUpdateDimensions && (
            <div
              onMouseDown={handleMouseDownResize}
              onTouchStart={handleTouchStartResize}
              onTouchMove={handleTouchMoveResize}
              onTouchEnd={handleTouchEndResize}
              className="resize-handle absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize flex items-center justify-center group z-30 hover:bg-amber-500/20 rounded-br-2xl transition-colors touch-none"
              title="Drag to customize window dimensions (W × H)"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className="text-slate-500 group-hover:text-amber-400 transition-colors"
              >
                <path
                  d="M8 2 L2 8 M9 5 L5 9 M9 8 L8 9"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AmigaWindow = BubbleWindow;


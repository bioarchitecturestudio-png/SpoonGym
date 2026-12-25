import { useState, useCallback, useEffect } from "react";
import { WidgetWindowState, LayoutPreset, BubbleTheme } from "../types/windowLayout";
import { bubbleAudio } from "../utils/bubbleAudio";

const STORAGE_KEY = "spooncad_bubble_layout_v3";
const THEME_STORAGE_KEY = "spooncad_bubble_theme_v3";

const getDefaultWindows = (screenW: number, screenH: number): Record<string, WidgetWindowState> => {
  const isMobile = screenW < 768;
  const defaultW = isMobile ? Math.min(340, screenW - 24) : 340;
  const rightX = isMobile ? 12 : Math.max(20, screenW - 360);
  const bottomY = Math.max(100, screenH - 260);

  return {
    parameters: {
      id: "parameters",
      title: "PARAMETRIC STUDIO",
      x: rightX,
      y: 48,
      width: defaultW,
      height: Math.min(540, screenH - 180),
      isCollapsed: false,
      isVisible: false,
      zIndex: 30,
      colorAccent: "#3B82F6",
    },
    stats: {
      id: "stats",
      title: "TELEMETRY & TIMBER SPECS",
      x: rightX,
      y: Math.min(screenH - 230, 600),
      width: defaultW,
      height: 210,
      isCollapsed: false,
      isVisible: false,
      zIndex: 31,
      colorAccent: "#10B981",
    },
    sanctuary: {
      id: "sanctuary",
      title: "🥣 THE SACRED SPOON GROTTO",
      x: isMobile ? 12 : 32,
      y: 52,
      width: defaultW,
      height: 480,
      isCollapsed: false,
      isVisible: false,
      zIndex: 35,
      colorAccent: "#F59E0B",
    },
    gizmo: {
      id: "gizmo",
      title: "TRANSFORM TOOLS",
      x: isMobile ? 12 : 32,
      y: bottomY,
      width: isMobile ? Math.min(230, screenW - 24) : 230,
      height: 180,
      isCollapsed: false,
      isVisible: false,
      zIndex: 25,
      colorAccent: "#8B5CF6",
    },
    coords: {
      id: "coords",
      title: "DATUM COORDS & ZOOM",
      x: isMobile ? 12 : Math.max(30, Math.floor(screenW / 2 - 290)),
      y: Math.max(40, screenH - 126),
      width: isMobile ? Math.min(580, screenW - 24) : 580,
      height: 98,
      isCollapsed: false,
      isVisible: false,
      zIndex: 26,
      colorAccent: "#06B6D4",
    },
    pointControl: {
      id: "pointControl",
      title: "POINT WIDGET CONTROL",
      x: 32,
      y: 52,
      width: 330,
      height: 440,
      isCollapsed: false,
      isVisible: false,
      zIndex: 36,
      colorAccent: "#F59E0B",
    },
    pipeline: {
      id: "pipeline",
      title: "CONCEPTUAL SYSTEM ARCHITECTURE",
      x: Math.max(30, Math.floor(screenW / 2 - 280)),
      y: 52,
      width: 560,
      height: 520,
      isCollapsed: false,
      isVisible: false,
      zIndex: 45,
      colorAccent: "#EC4899",
    },
  };
};

export function useWindowLayout() {
  const [windows, setWindows] = useState<Record<string, WidgetWindowState>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === "object" && parsed.parameters) {
            if (parsed.coords && (parsed.coords.height < 80 || parsed.coords.width < 450)) {
              const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
              const screenH = typeof window !== "undefined" ? window.innerHeight : 800;
              parsed.coords.width = 580;
              parsed.coords.height = 98;
              parsed.coords.x = Math.max(30, Math.floor(screenW / 2 - 290));
              parsed.coords.y = Math.max(40, screenH - 126);
            }
            return parsed;
          }
        }
      } catch {}
    }
    const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const screenH = typeof window !== "undefined" ? window.innerHeight : 800;
    return getDefaultWindows(screenW, screenH);
  });

  const [theme, setTheme] = useState<BubbleTheme>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as BubbleTheme;
        if (savedTheme) return savedTheme;
      } catch {}
    }
    return "sapphire_bubble";
  });

  const [topZIndex, setTopZIndex] = useState(40);

  // Save to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(windows));
    } catch {}
  }, [windows]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  // Update position with magnetic bubble snapping & clustering
  const updatePosition = useCallback((id: string, newX: number, newY: number) => {
    setWindows((prev) => {
      const current = prev[id];
      if (!current) return prev;

      let finalX = newX;
      let finalY = newY;
      let dockedTo: string | null = null;
      let dockPos: "right" | "bottom" | "left" | "top" | undefined = undefined;

      const SNAP_THRESHOLD = 32;

      // Check proximity to all other visible windows for magnetic bubble docking
      const windowList = Object.values(prev) as WidgetWindowState[];
      windowList.forEach((other) => {
        if (!other || other.id === id || !other.isVisible) return;
        const otherW = other.width;
        const otherH = other.isCollapsed ? 40 : (other.height || 300);

        // Snap to Right edge of other window
        if (Math.abs(newX - (other.x + otherW + 8)) < SNAP_THRESHOLD && Math.abs(newY - other.y) < 40) {
          finalX = other.x + otherW + 6;
          finalY = other.y;
          dockedTo = other.id;
          dockPos = "right";
        }
        // Snap to Left edge of other window
        else if (Math.abs(newX + current.width + 8 - other.x) < SNAP_THRESHOLD && Math.abs(newY - other.y) < 40) {
          finalX = other.x - current.width - 6;
          finalY = other.y;
          dockedTo = other.id;
          dockPos = "left";
        }
        // Snap to Bottom of other window
        else if (Math.abs(newY - (other.y + otherH + 8)) < SNAP_THRESHOLD && Math.abs(newX - other.x) < 40) {
          finalY = other.y + otherH + 6;
          finalX = other.x;
          dockedTo = other.id;
          dockPos = "bottom";
        }
      });

      if (dockedTo && !current.dockedTo) {
        bubbleAudio.playBubbleSnap();
      }

      return {
        ...prev,
        [id]: {
          ...current,
          x: finalX,
          y: finalY,
          dockedTo,
          dockPosition: dockPos,
        },
      };
    });
  }, []);

  // Update window size (dimension customization)
  const updateDimensions = useCallback((id: string, newWidth: number, newHeight: number) => {
    setWindows((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          width: Math.max(180, Math.min(1600, newWidth)),
          height: Math.max(120, Math.min(1200, newHeight)),
        },
      };
    });
  }, []);

  // Trigger elemental super blast animation on window and transform its frame color
  const triggerWindowBlast = useCallback(
    (
      id: string,
      blastType: "acid" | "lava" | "black_matter",
      gnomeName: string,
      newColor: string
    ) => {
      setWindows((prev) => {
        const current = prev[id];
        if (!current) return prev;
        return {
          ...prev,
          [id]: {
            ...current,
            elementalBlastEffect: {
              type: blastType,
              startTime: Date.now(),
              gnomeName,
            },
          },
        };
      });

      // After blast finishes (2.5s), transform the frame color permanently
      setTimeout(() => {
        setWindows((prev) => {
          const current = prev[id];
          if (!current) return prev;
          return {
            ...prev,
            [id]: {
              ...current,
              frameColorOverride: newColor,
              elementalBlastEffect: null,
            },
          };
        });
      }, 2600);
    },
    []
  );

  // Toggle collapsed / expanded state
  const toggleCollapse = useCallback((id: string) => {
    bubbleAudio.playClick();
    setWindows((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, isCollapsed: !current.isCollapsed },
      };
    });
  }, []);

  // Toggle visibility (close / open)
  const toggleVisibility = useCallback((id: string) => {
    bubbleAudio.playWindowZoom();
    setWindows((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, isVisible: !current.isVisible },
      };
    });
  }, []);

  // Focus window (bring to top z-index)
  const focusWindow = useCallback((id: string) => {
    setTopZIndex((prevZ) => {
      const nextZ = prevZ + 1;
      setWindows((prev) => {
        const current = prev[id];
        if (!current || current.zIndex === nextZ) return prev;
        return {
          ...prev,
          [id]: { ...current, zIndex: nextZ },
        };
      });
      return nextZ;
    });
  }, []);

  // Cycle window depth
  const cycleDepth = useCallback((id: string) => {
    setWindows((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, zIndex: 10 },
      };
    });
  }, []);

  // Apply Layout Presets (Default, Cascade, Tile, Dock-Right, Workbench)
  const applyLayout = useCallback((preset: LayoutPreset) => {
    bubbleAudio.playWindowZoom();
    const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const screenH = typeof window !== "undefined" ? window.innerHeight : 800;

    if (preset === "default") {
      setWindows(getDefaultWindows(screenW, screenH));
      return;
    }

    if (preset === "cascade") {
      const ids = ["parameters", "stats", "sanctuary", "gizmo", "coords"];
      setWindows((prev) => {
        const updated = { ...prev };
        ids.forEach((id, idx) => {
          if (updated[id]) {
            updated[id] = {
              ...updated[id],
              x: 40 + idx * 45,
              y: 50 + idx * 35,
              isVisible: true,
              isCollapsed: false,
              zIndex: 30 + idx,
              dockedTo: null,
            };
          }
        });
        return updated;
      });
      return;
    }

    if (preset === "auto-array") {
      setWindows((prev) => {
        const visibleIds = Object.keys(prev).filter((k) => k !== "pipeline" && prev[k].isVisible);
        const keys = visibleIds.length > 0 ? visibleIds : ["sanctuary", "parameters", "stats", "gizmo", "coords"];
        const updated = { ...prev };
        
        const count = keys.length;
        const cols = count <= 2 ? count : count <= 4 ? 2 : 3;
        const rows = Math.ceil(count / cols);
        const marginX = 24;
        const marginY = 46;
        const gap = 16;
        const availableW = screenW - marginX * 2;
        const availableH = screenH - marginY - 40;
        const slotW = Math.floor((availableW - (cols - 1) * gap) / cols);
        const slotH = Math.floor((availableH - (rows - 1) * gap) / rows);

        keys.forEach((key, index) => {
          const col = index % cols;
          const row = Math.floor(index / cols);
          const xPos = marginX + col * (slotW + gap);
          const yPos = marginY + row * (slotH + gap);

          if (updated[key]) {
            updated[key] = {
              ...updated[key],
              x: xPos,
              y: yPos,
              width: Math.min(Math.max(260, slotW), updated[key].width || 340),
              height: Math.min(Math.max(160, slotH), 540),
              isVisible: true,
              isCollapsed: false,
              zIndex: 30 + index,
              dockedTo: null,
            };
          }
        });

        return updated;
      });
      return;
    }

    if (preset === "tile") {
      const halfW = Math.floor((screenW - 70) / 2);
      const halfH = Math.floor((screenH - 130) / 2);
      setWindows((prev) => ({
        ...prev,
        sanctuary: {
          ...prev.sanctuary,
          x: 24,
          y: 48,
          width: Math.min(360, halfW),
          height: halfH,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
        parameters: {
          ...prev.parameters,
          x: screenW - 360,
          y: 48,
          width: 340,
          height: halfH,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
        gizmo: {
          ...prev.gizmo,
          x: 24,
          y: 58 + halfH,
          width: Math.min(250, halfW),
          height: halfH - 20,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
        stats: {
          ...prev.stats,
          x: screenW - 360,
          y: 58 + halfH,
          width: 340,
          height: halfH - 20,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
      }));
      return;
    }

    if (preset === "dock-right") {
      const rightX = Math.max(20, screenW - 360);
      setWindows((prev) => ({
        ...prev,
        parameters: {
          ...prev.parameters,
          x: rightX,
          y: 48,
          width: 340,
          height: Math.min(540, screenH - 260),
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
        stats: {
          ...prev.stats,
          x: rightX,
          y: screenH - 220,
          width: 340,
          height: 190,
          isVisible: true,
          isCollapsed: false,
          dockedTo: "parameters",
          dockPosition: "bottom",
        },
        sanctuary: {
          ...prev.sanctuary,
          x: 30,
          y: 50,
          isVisible: false,
          dockedTo: null,
        },
        gizmo: {
          ...prev.gizmo,
          x: 30,
          y: screenH - 230,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
        coords: {
          ...prev.coords,
          x: Math.max(30, Math.floor(screenW / 2 - 290)),
          y: Math.max(40, screenH - 126),
          width: 580,
          height: 98,
          isVisible: true,
          isCollapsed: false,
          dockedTo: null,
        },
      }));
      return;
    }

    if (preset === "workbench") {
      setWindows((prev) => ({
        ...prev,
        sanctuary: {
          ...prev.sanctuary,
          x: 25,
          y: 50,
          width: 350,
          height: 480,
          isVisible: true,
          isCollapsed: false,
          zIndex: 35,
          dockedTo: null,
        },
        parameters: {
          ...prev.parameters,
          x: screenW - 360,
          y: 48,
          width: 340,
          height: 490,
          isVisible: true,
          isCollapsed: false,
          zIndex: 30,
          dockedTo: null,
        },
        stats: {
          ...prev.stats,
          x: screenW - 360,
          y: 550,
          width: 340,
          height: 220,
          isVisible: true,
          isCollapsed: false,
          zIndex: 31,
          dockedTo: "parameters",
          dockPosition: "bottom",
        },
        gizmo: {
          ...prev.gizmo,
          x: 25,
          y: screenH - 230,
          width: 230,
          height: 180,
          isVisible: true,
          isCollapsed: false,
          zIndex: 25,
          dockedTo: null,
        },
        coords: {
          ...prev.coords,
          x: Math.max(25, Math.floor(screenW / 2 - 290)),
          y: Math.max(40, screenH - 126),
          width: 580,
          height: 98,
          isVisible: true,
          isCollapsed: false,
          zIndex: 26,
          dockedTo: null,
        },
      }));
    }
  }, []);

  return {
    windows,
    theme,
    setTheme,
    updatePosition,
    updateDimensions,
    triggerWindowBlast,
    toggleCollapse,
    toggleVisibility,
    focusWindow,
    cycleDepth,
    applyLayout,
  };
}

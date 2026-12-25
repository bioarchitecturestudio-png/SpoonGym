export interface WidgetWindowState {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height?: number;
  isCollapsed: boolean;
  isVisible: boolean;
  zIndex: number;
  iconName?: string;
  dockedTo?: string | null; // ID of window it is magnetically grouped with
  dockPosition?: "right" | "bottom" | "left" | "top";
  colorAccent?: string;
  bounceEnergy?: number;
  frameColorOverride?: string;
  elementalBlastEffect?: {
    type: "acid" | "lava" | "black_matter";
    startTime: number;
    gnomeName: string;
  } | null;
}

export type LayoutPreset =
  | "default"
  | "cascade"
  | "tile"
  | "dock-right"
  | "workbench"
  | "auto-array";

export type BubbleTheme = "sapphire_bubble" | "obsidian_bubble" | "forest_bubble" | "solar_bubble";


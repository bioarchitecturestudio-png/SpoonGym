import * as THREE from "three";

export type ViewportQualityPresetId = "draft" | "balanced" | "studio" | "ultra" | "custom";
export type ViewportPixelScaleMode = "auto" | "0.5" | "0.75" | "1.0" | "1.5" | "2.0" | "2.5";
export type ViewportViewTransform = "agx" | "aces" | "neutral" | "standard";
export type ViewportShadowRes = 0 | 1024 | 2048 | 4096;
export type ViewportAnisotropy = 1 | 4 | 8 | 16;

export interface ViewportQualityConfig {
  preset: ViewportQualityPresetId;
  pixelScale: ViewportPixelScaleMode;
  dynamicOrbitScale: boolean; // Like Blender smooth navigation: briefly lowers DPR while orbiting
  viewTransform: ViewportViewTransform; // Blender 4.x Color Management View Transform
  exposureEv: number; // Exposure in stops (-2.0 .. +2.0 EV)
  shadowMapRes: ViewportShadowRes;
  shadowRadius: number; // Soft PCF shadow edge radius
  anisotropy: ViewportAnisotropy;
  focalLengthMm: number; // 36x24mm full-frame equivalent lens (Blender default 50mm)
  showPerspectiveGrid: boolean;
  gridMajorSpacingMm: number;
  gridSubdivisions: number;
  gridAxisColors: boolean;
  gridOpacity: number;
}

export const VIEWPORT_QUALITY_STORAGE_KEY = "spoongym_viewport_quality_v1";

/** Default matches Blender 4.x crisp studio viewport adapted smoothly for WebGL */
export const DEFAULT_VIEWPORT_QUALITY: ViewportQualityConfig = {
  preset: "studio",
  pixelScale: "auto",
  dynamicOrbitScale: true,
  viewTransform: "agx",
  exposureEv: 0.12,
  shadowMapRes: 2048,
  shadowRadius: 2.5,
  anisotropy: 8,
  focalLengthMm: 50,
  showPerspectiveGrid: true,
  gridMajorSpacingMm: 50,
  gridSubdivisions: 5,
  gridAxisColors: true,
  gridOpacity: 0.62,
};

export const VIEWPORT_QUALITY_PRESETS: Record<
  Exclude<ViewportQualityPresetId, "custom">,
  {
    label: string;
    subtitle: string;
    config: Omit<
      ViewportQualityConfig,
      | "preset"
      | "focalLengthMm"
      | "showPerspectiveGrid"
      | "gridMajorSpacingMm"
      | "gridSubdivisions"
      | "gridAxisColors"
      | "gridOpacity"
    >;
  }
> = {
  draft: {
    label: "Draft",
    subtitle: "2× pixel size · fast orbit",
    config: {
      pixelScale: "0.5",
      dynamicOrbitScale: true,
      viewTransform: "agx",
      exposureEv: 0.12,
      shadowMapRes: 0,
      shadowRadius: 1.5,
      anisotropy: 1,
    },
  },
  balanced: {
    label: "Balanced",
    subtitle: "Native 1× · 1K shadows",
    config: {
      pixelScale: "1.0",
      dynamicOrbitScale: true,
      viewTransform: "agx",
      exposureEv: 0.12,
      shadowMapRes: 1024,
      shadowRadius: 2.0,
      anisotropy: 4,
    },
  },
  studio: {
    label: "Studio",
    subtitle: "HiDPI Auto · AgX · 2K",
    config: {
      pixelScale: "auto",
      dynamicOrbitScale: true,
      viewTransform: "agx",
      exposureEv: 0.12,
      shadowMapRes: 2048,
      shadowRadius: 2.5,
      anisotropy: 8,
    },
  },
  ultra: {
    label: "Ultra",
    subtitle: "2.5× SSAA · 4K · 16× AF",
    config: {
      pixelScale: "2.5",
      dynamicOrbitScale: false,
      viewTransform: "agx",
      exposureEv: 0.12,
      shadowMapRes: 4096,
      shadowRadius: 3.0,
      anisotropy: 16,
    },
  },
};

export const VIEW_TRANSFORM_LABELS: Array<{
  id: ViewportViewTransform;
  label: string;
  hint: string;
}> = [
  { id: "agx", label: "AgX", hint: "Blender 4.x default — preserves highlight hue & rich wood tone" },
  { id: "aces", label: "ACES", hint: "High-contrast filmic rolloff" },
  { id: "neutral", label: "Neutral", hint: "Khronos PBR Neutral for color-accurate material review" },
  { id: "standard", label: "Standard", hint: "Raw sRGB without filmic compression" },
];

export const FOCAL_LENGTH_PRESETS = [28, 35, 50, 85] as const;

/**
 * Converts a Blender 36×24mm full-frame sensor focal length (mm) to Three.js vertical FOV (degrees).
 * Matches Blender's default 50mm lens (~27° vertical FOV) or 35mm (~37.8°).
 */
export function focalLengthMmToFovDeg(focalLengthMm: number, sensorHeightMm = 24): number {
  const safeMm = Math.max(16, Math.min(135, focalLengthMm || 50));
  return Number(((2 * Math.atan(sensorHeightMm / (2 * safeMm)) * 180) / Math.PI).toFixed(2));
}

export function resolveThreeToneMapping(transform: ViewportViewTransform): THREE.ToneMapping {
  switch (transform) {
    case "agx":
      return THREE.AgXToneMapping;
    case "aces":
      return THREE.ACESFilmicToneMapping;
    case "neutral":
      return THREE.NeutralToneMapping;
    case "standard":
      return THREE.NoToneMapping;
    default:
      return THREE.AgXToneMapping;
  }
}

/**
 * Computes exposure multiplier from EV stops (Blender Color Management convention).
 * AgX in Three.js defaults slightly brighter than ACES at equal exposure, so we apply a gentle 0.92 base trim.
 */
export function resolveToneMappingExposure(
  transform: ViewportViewTransform,
  exposureEv: number
): number {
  const evGain = Math.pow(2, Math.max(-2, Math.min(2, exposureEv || 0)));
  if (transform === "agx") return Number((0.92 * evGain).toFixed(3));
  if (transform === "neutral") return Number((0.96 * evGain).toFixed(3));
  if (transform === "standard") return Number((0.95 * evGain).toFixed(3));
  return Number((1.0 * evGain).toFixed(3));
}

/**
 * Resolves the effective WebGLRenderer pixel ratio considering device DPI,
 * software WebGL guard, and dynamic orbit navigation scaling.
 */
export function resolveEffectivePixelRatio(
  config: ViewportQualityConfig,
  isSoftwareGl: boolean,
  isInteracting: boolean
): number {
  if (isSoftwareGl) return 1;
  const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

  let target: number;
  if (config.pixelScale === "auto") {
    target = Math.min(nativeDpr, 2.0);
  } else if (config.pixelScale === "0.5") {
    target = Math.max(0.5, nativeDpr * 0.5);
  } else if (config.pixelScale === "0.75") {
    target = Math.max(0.75, nativeDpr * 0.75);
  } else {
    target = parseFloat(config.pixelScale) || 1.0;
  }

  const clamped = Math.max(0.5, Math.min(2.5, target));
  if (isInteracting && config.dynamicOrbitScale && clamped > 1.0) {
    return Math.max(1.0, Number((clamped * 0.65).toFixed(2)));
  }
  return Number(clamped.toFixed(2));
}

export function loadViewportQualityPrefs(): ViewportQualityConfig {
  if (typeof window === "undefined") return DEFAULT_VIEWPORT_QUALITY;
  try {
    const raw = window.localStorage.getItem(VIEWPORT_QUALITY_STORAGE_KEY);
    if (!raw) return DEFAULT_VIEWPORT_QUALITY;
    const parsed = JSON.parse(raw) as Partial<ViewportQualityConfig>;
    return {
      ...DEFAULT_VIEWPORT_QUALITY,
      ...parsed,
      exposureEv:
        typeof parsed.exposureEv === "number"
          ? Math.max(-2, Math.min(2, parsed.exposureEv))
          : DEFAULT_VIEWPORT_QUALITY.exposureEv,
      focalLengthMm:
        typeof parsed.focalLengthMm === "number"
          ? Math.max(16, Math.min(135, parsed.focalLengthMm))
          : DEFAULT_VIEWPORT_QUALITY.focalLengthMm,
      shadowRadius:
        typeof parsed.shadowRadius === "number"
          ? Math.max(0.5, Math.min(6, parsed.shadowRadius))
          : DEFAULT_VIEWPORT_QUALITY.shadowRadius,
      gridMajorSpacingMm:
        typeof parsed.gridMajorSpacingMm === "number"
          ? Math.max(10, Math.min(200, parsed.gridMajorSpacingMm))
          : DEFAULT_VIEWPORT_QUALITY.gridMajorSpacingMm,
      gridSubdivisions:
        typeof parsed.gridSubdivisions === "number"
          ? Math.max(1, Math.min(16, Math.round(parsed.gridSubdivisions)))
          : DEFAULT_VIEWPORT_QUALITY.gridSubdivisions,
      gridOpacity:
        typeof parsed.gridOpacity === "number"
          ? Math.max(0.1, Math.min(1, parsed.gridOpacity))
          : DEFAULT_VIEWPORT_QUALITY.gridOpacity,
    };
  } catch {
    return DEFAULT_VIEWPORT_QUALITY;
  }
}

export function saveViewportQualityPrefs(config: ViewportQualityConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIEWPORT_QUALITY_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function formatShortViewTransform(transform: ViewportViewTransform): string {
  switch (transform) {
    case "agx":
      return "AgX";
    case "aces":
      return "ACES";
    case "neutral":
      return "Neutral";
    case "standard":
      return "Std";
  }
}

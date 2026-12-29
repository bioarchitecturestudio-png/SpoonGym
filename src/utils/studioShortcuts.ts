export type StudioShortcutAction =
  | { type: "camera"; view: "iso" | "top" | "side" | "front" }
  | { type: "tool"; tool: "orbit" | "pull" | "pinch" }
  | { type: "toggle_grain_stress" }
  | { type: "toggle_section_hud" }
  | { type: "toggle_dock" }
  | { type: "toggle_guide" };

export interface ShortcutDefinition {
  keys: string;
  label: string;
  group: "Views" | "Tools" | "Modes";
}

export const STUDIO_SHORTCUT_LIST: ShortcutDefinition[] = [
  { keys: "1 / 2 / 3 / 4", label: "Iso, Top, Side, Front camera", group: "Views" },
  { keys: "O / P / N", label: "Orbit, Pull/Push, Pinch tool", group: "Tools" },
  { keys: "W", label: "Toggle Grain Stress on wood", group: "Modes" },
  { keys: "S", label: "Toggle Section View HUD", group: "Modes" },
  { keys: "H", label: "Show or hide bottom dock", group: "Modes" },
  { keys: "?", label: "Open or close Quick Guide", group: "Modes" },
];

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: {
    tagName?: string;
    isContentEditable?: boolean;
  } | null;
}

export function isEditableEventTarget(
  target: KeyEventLike["target"]
): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = (target.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Pure resolver for SpoonGym 3D studio keyboard shortcuts.
 * Returns null when focus is inside a form control or modifier keys are pressed.
 */
export function resolveStudioShortcut(
  e: KeyEventLike
): StudioShortcutAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (isEditableEventTarget(e.target)) return null;

  const key = e.key;
  const lower = key.toLowerCase();

  if (key === "1") return { type: "camera", view: "iso" };
  if (key === "2") return { type: "camera", view: "top" };
  if (key === "3") return { type: "camera", view: "side" };
  if (key === "4") return { type: "camera", view: "front" };

  if (lower === "o") return { type: "tool", tool: "orbit" };
  if (lower === "p") return { type: "tool", tool: "pull" };
  if (lower === "n") return { type: "tool", tool: "pinch" };

  if (lower === "w") return { type: "toggle_grain_stress" };
  if (lower === "s") return { type: "toggle_section_hud" };
  if (lower === "h") return { type: "toggle_dock" };
  if (key === "?") return { type: "toggle_guide" };

  return null;
}

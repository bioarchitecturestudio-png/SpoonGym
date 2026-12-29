import assert from "node:assert/strict";
import { evaluateHankinsonStrength } from "../src/geometry/grainFlow3D";
import { getWoodStructuralRecord } from "../src/materials/woodStructuralDataset";
import { DEFAULT_STRESS_CONFIG } from "../src/analysis/stressField3D";
import {
  isEditableEventTarget,
  resolveStudioShortcut,
  STUDIO_SHORTCUT_LIST,
} from "../src/utils/studioShortcuts";

// 1. Validate Hankinson anisotropic bending strength monotonicity across wood species
for (const woodId of ["wood_walnut", "wood_cherry", "wood_maple", "wood_olive"] as const) {
  const wood = getWoodStructuralRecord(woodId);
  const s0 = evaluateHankinsonStrength(wood, 0);
  const s15 = evaluateHankinsonStrength(wood, 15);
  const s30 = evaluateHankinsonStrength(wood, 30);
  const s45 = evaluateHankinsonStrength(wood, 45);
  const sNeg30 = evaluateHankinsonStrength(wood, -30);

  assert.equal(s0.riskLevel, "optimal", `${woodId}: 0° should be optimal`);
  assert.equal(s15.riskLevel, "mild", `${woodId}: 15° should be mild runout`);
  assert.equal(s30.riskLevel, "high", `${woodId}: 30° should be high risk`);
  assert.equal(s45.riskLevel, "high", `${woodId}: 45° should be high risk`);
  assert.ok(s0.effMorMpa > s15.effMorMpa, `${woodId}: 0° MOR must exceed 15°`);
  assert.ok(s15.effMorMpa > s30.effMorMpa, `${woodId}: 15° MOR must exceed 30°`);
  assert.ok(s30.effMorMpa > s45.effMorMpa, `${woodId}: 30° MOR must exceed 45°`);
  assert.equal(s30.effMorMpa, sNeg30.effMorMpa, `${woodId}: Hankinson must be symmetric`);
  assert.equal(s0.retentionPct, 100, `${woodId}: 0° retention must be 100%`);
}
console.log("PASS [1/4]: Hankinson grain-angle strength monotonicity & symmetry");

// 2. Validate DEFAULT_STRESS_CONFIG defaults for Hankinson wood overlay
assert.equal(DEFAULT_STRESS_CONFIG.woodStressOverlay, false, "Overlay should default off");
assert.ok(
  typeof DEFAULT_STRESS_CONFIG.woodStressOpacity === "number" &&
    DEFAULT_STRESS_CONFIG.woodStressOpacity >= 0.1 &&
    DEFAULT_STRESS_CONFIG.woodStressOpacity <= 1.0,
  "Default overlay opacity must sit in [0.1, 1.0]"
);
assert.equal(DEFAULT_STRESS_CONFIG.grainAngleDeg, 0, "Default grain angle must be 0°");
console.log("PASS [2/4]: DEFAULT_STRESS_CONFIG integrity (wood overlay & opacity)");

// 3. Validate studio keyboard shortcut mappings
assert.deepEqual(resolveStudioShortcut({ key: "1" }), { type: "camera", view: "iso" });
assert.deepEqual(resolveStudioShortcut({ key: "2" }), { type: "camera", view: "top" });
assert.deepEqual(resolveStudioShortcut({ key: "3" }), { type: "camera", view: "side" });
assert.deepEqual(resolveStudioShortcut({ key: "4" }), { type: "camera", view: "front" });
assert.deepEqual(resolveStudioShortcut({ key: "o" }), { type: "tool", tool: "orbit" });
assert.deepEqual(resolveStudioShortcut({ key: "P" }), { type: "tool", tool: "pull" });
assert.deepEqual(resolveStudioShortcut({ key: "n" }), { type: "tool", tool: "pinch" });
assert.deepEqual(resolveStudioShortcut({ key: "w" }), { type: "toggle_grain_stress" });
assert.deepEqual(resolveStudioShortcut({ key: "S" }), { type: "toggle_section_hud" });
assert.deepEqual(resolveStudioShortcut({ key: "h" }), { type: "toggle_dock" });
assert.deepEqual(resolveStudioShortcut({ key: "?" }), { type: "toggle_guide" });
assert.equal(resolveStudioShortcut({ key: "x" }), null);
assert.ok(STUDIO_SHORTCUT_LIST.length >= 6, "Shortcut cheatsheet must list core mappings");
console.log("PASS [3/4]: Studio keyboard shortcut mapping coverage");

// 4. Validate modifier & editable-input guards
assert.equal(isEditableEventTarget({ tagName: "INPUT" }), true);
assert.equal(isEditableEventTarget({ tagName: "textarea" }), true);
assert.equal(isEditableEventTarget({ tagName: "SELECT" }), true);
assert.equal(isEditableEventTarget({ tagName: "DIV", isContentEditable: true }), true);
assert.equal(isEditableEventTarget({ tagName: "DIV" }), false);
assert.equal(resolveStudioShortcut({ key: "w", target: { tagName: "INPUT" } }), null);
assert.equal(resolveStudioShortcut({ key: "s", ctrlKey: true }), null);
assert.equal(resolveStudioShortcut({ key: "h", metaKey: true }), null);
assert.equal(resolveStudioShortcut({ key: "1", altKey: true }), null);
console.log("PASS [4/4]: Shortcut modifier & input-element safety guards");
console.log("ALL APP VERIFICATION CHECKS PASSED");

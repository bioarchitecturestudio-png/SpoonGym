import assert from "node:assert/strict";
import { buildGcodeToolpathProgram } from "../src/analysis/gcodeToolpathEngine";
import {
  applyFeedOverrideToProgram,
  getStockClampBoxes,
  parseExternalGcodeFile,
  runGcodeCollisionCheck,
} from "../src/analysis/gcodeVerificationEngine";
import {
  computeCncMachining,
  DEFAULT_CNC_CALC_INPUT,
} from "../src/analysis/cncMachiningCalculator";
import { getDefaultSurfacePattern } from "../src/geometry/surfacePatternEngine";
import { DesignParameters } from "../src/types/design";

const sampleParams: DesignParameters = {
  overallLength: 220,
  maximumWidth: 48,
  bowlWidth: 48,
  bowlLength: 68,
  bowlDepth: 11,
  handleLength: 152,
  handleWidth: 16,
  neckWidth: 12,
  handleThickness: 7,
  curvature: 0.35,
  taper: 0.25,
  symmetry: true,
  surfacePattern: {
    ...getDefaultSurfacePattern(),
    enabled: false,
    cncBlockThicknessMm: 32,
  },
  cncTabs: {
    enabled: true,
    count: 4,
    widthMm: 6.5,
    heightMm: 2.8,
    style: "ramped_3d",
    offsetShiftPct: 0,
  },
};

const cncResult = computeCncMachining(DEFAULT_CNC_CALC_INPUT, sampleParams);

// 1. Validate GRBL / Mach3 / MASSO generation & layer monotonicity
for (const post of ["grbl", "mach3", "masso"] as const) {
  const prog = buildGcodeToolpathProgram(
    sampleParams,
    undefined,
    DEFAULT_CNC_CALC_INPUT,
    cncResult,
    "A",
    110,
    { postProcessor: post, finishStrategy: "contour", originMode: "corner", dustCollector: true }
  );
  assert.ok(prog.moves.length > 100, `${post}: expected >100 moves`);
  assert.ok(prog.layers.length >= 6, `${post}: expected >=6 Z layers`);
  assert.equal(prog.postProcessor, post);
  if (post === "mach3") {
    assert.ok(prog.gcodeText.startsWith("%\nO0100"), "Mach3 header missing % / O0100");
    assert.ok(prog.gcodeText.includes("M30"), "Mach3 footer missing M30");
    assert.match(prog.moves[0].gcodeText, /^N\d+\s+G/, "Mach3 move missing N-block prefix");
  }
  for (let i = 1; i < prog.moves.length; i++) {
    assert.ok(
      prog.moves[i].layerIndex >= prog.moves[i - 1].layerIndex,
      `${post}: layerIndex must be monotonically non-decreasing`
    );
  }
}
console.log("PASS [1/4]: GRBL, Mach3 (.tap), and MASSO generation + layer monotonicity");

// 2. Validate external Mach3/GRBL parser (G20 inches, G91 incremental, G2/G3 arcs, comments)
const baseProg = buildGcodeToolpathProgram(
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  cncResult,
  "A",
  110,
  { postProcessor: "mach3", finishStrategy: "raster", originMode: "center" }
);
const sampleTap = [
  "%",
  "O0200 (TEST IMPORT)",
  "G20 G90 G17",
  "S18000 M3",
  "G0 X0 Y0 Z0.25",
  "G1 Z-0.1 F20",
  "G1 X1.0 Y0",
  "G2 X2.0 Y0 I0.5 J0",
  "G91",
  "G1 Z-0.2",
  "G1 X-1.0 Y0",
  "G90",
  "G1 Z-0.5",
  "G1 X0 Y0",
  "G0 Z0.25",
  "M30",
  "%",
].join("\n");
const imported = parseExternalGcodeFile(sampleTap, {
  sequence: "A",
  originMode: "center",
  stockBounds: baseProg.stockBounds,
  midX: 110,
  toolDiaMm: 6.35,
});
assert.equal(imported.postProcessor, "mach3", "Should detect Mach3 dialect");
assert.ok(imported.moves.length > 8, "Arc linearization should expand moves");
assert.ok(Math.abs(imported.zMinMm - -12.7) < 0.2, `Expected G20 -0.5in == -12.7mm, got ${imported.zMinMm}`);
assert.ok(imported.layers.length >= 1, "Imported program should auto-detect slices");
assert.ok(imported.warnings.some((w) => w.includes("G20")), "Should warn about G20 inch conversion");
console.log("PASS [2/4]: External .tap/.nc parser (G20, G91, G2 arc linearization, auto layers)");

// 3. Validate collision detection (clamp hit, floor over-cut, low rapid strike)
const clamps = getStockClampBoxes(baseProg.stockBounds);
const targetClamp = clamps[0];
const clampCenterCncX = (targetClamp.minX + targetClamp.maxX) * 0.5;
const clampCenterCncY = -((targetClamp.minZ + targetClamp.maxZ) * 0.5);
const badTap = [
  "G21 G90",
  "G0 X0 Y0 Z6",
  `G1 X${clampCenterCncX.toFixed(1)} Y${clampCenterCncY.toFixed(1)} Z-2 F900`, // hits Clamp 1
  "G1 X0 Y0 Z-40 F900", // spoilboard floor over-cut
  "G0 X0 Y0 Z-1", // low rapid
  "G0 X50 Y0 Z-1", // rapid strike across stock
].join("\n");
const badProg = parseExternalGcodeFile(badTap, {
  sequence: "A",
  originMode: "center",
  stockBounds: baseProg.stockBounds,
  midX: 110,
  toolDiaMm: 6.35,
});
const badReport = runGcodeCollisionCheck(badProg);
assert.ok(badReport.clampHits >= 1, `Expected clamp hit, got ${badReport.clampHits}`);
assert.ok(badReport.floorHits >= 1, `Expected floor hit, got ${badReport.floorHits}`);
assert.ok(badReport.rapidStrikes >= 1, `Expected rapid strike, got ${badReport.rapidStrikes}`);
assert.equal(badReport.safe, false, "Colliding program must not be marked safe");
console.log(
  `PASS [3/4]: Collision engine caught clamp(${badReport.clampHits}), floor(${badReport.floorHits}), rapid(${badReport.rapidStrikes})`
);

// 4. Validate live Feed-Rate Override updates cycle time and chipload
const fastProg = applyFeedOverrideToProgram(baseProg, 150, DEFAULT_CNC_CALC_INPUT);
const slowProg = applyFeedOverrideToProgram(baseProg, 50, DEFAULT_CNC_CALC_INPUT);
assert.ok(fastProg.estMinutes < baseProg.estMinutes, "150% override should cut cycle time");
assert.ok(slowProg.estMinutes > baseProg.estMinutes, "50% override should raise cycle time");
console.log(
  `PASS [4/4]: Feed override cycle time 50%=${slowProg.estMinutes}m | 100%=${baseProg.estMinutes}m | 150%=${fastProg.estMinutes}m`
);
console.log("ALL G-CODE VERIFICATION CHECKS PASSED");

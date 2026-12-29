import assert from "node:assert/strict";
import {
  buildBatchMultiOriginGcode,
  buildGcodeToolpathProgram,
  getPostProcessorExtension,
} from "../src/analysis/gcodeToolpathEngine";
import {
  applyFeedOverrideToProgram,
  autoAvoidClampCollisions,
  checkActiveMoveClampCollision,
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

// 5. Validate G54-G59 multi-origin headers & stock metadata
for (const code of ["G54", "G55", "G56", "G59"] as const) {
  for (const post of ["grbl", "mach3", "masso"] as const) {
    const prog = buildGcodeToolpathProgram(
      sampleParams,
      undefined,
      DEFAULT_CNC_CALC_INPUT,
      cncResult,
      "A",
      110,
      {
        postProcessor: post,
        finishStrategy: "raster",
        originMode: "corner",
        originCode: code,
        clampStyle: "low_profile",
        stockLabel: `Test Blank ${code}`,
      }
    );
    assert.equal(prog.originCode, code);
    assert.equal(prog.clampStyle, "low_profile");
    assert.ok(prog.gcodeText.includes(code), `${post} header missing origin code ${code}`);
    assert.ok(prog.gcodeText.includes(`Test Blank ${code}`), `${post} header missing stock label`);
  }
}
console.log("PASS [5/6]: Multi-origin G54-G59 headers & stock metadata across GRBL, Mach3, and MASSO");

// 6. Validate clampStyle collision differentiation (corner_l vs low_profile vs vacuum vs none)
const cornerBoxes = getStockClampBoxes(baseProg.stockBounds, "corner_l");
const lowBoxes = getStockClampBoxes(baseProg.stockBounds, "low_profile");
const vacBoxes = getStockClampBoxes(baseProg.stockBounds, "vacuum");
const noneBoxes = getStockClampBoxes(baseProg.stockBounds, "none");
assert.equal(cornerBoxes.length, 4, "corner_l should return 4 clamp boxes");
assert.equal(lowBoxes.length, 4, "low_profile should return 4 low clamp boxes");
assert.ok(lowBoxes[0].maxY < cornerBoxes[0].maxY, "low_profile clamps must sit lower than corner_l");
assert.equal(vacBoxes.length, 0, "vacuum pods sit underneath and must not block top cutter");
assert.equal(noneBoxes.length, 0, "none clampStyle must return 0 boxes");

const cornerHitReport = runGcodeCollisionCheck(badProg, undefined, undefined, "corner_l");
const vacuumHitReport = runGcodeCollisionCheck(badProg, undefined, undefined, "vacuum");
assert.ok(cornerHitReport.clampHits >= 1, "corner_l should catch the clamp hit");
assert.equal(vacuumHitReport.clampHits, 0, "vacuum should not report corner clamp hits");
console.log("PASS [6/6]: Clamp-style collision checks (corner_l, low_profile, vacuum, none)");

// 7. Validate real-time active move clamp collision indicator
const clamp0 = cornerBoxes[0];
const cx = (clamp0.minX + clamp0.maxX) * 0.5;
const cy = (clamp0.minY + clamp0.maxY) * 0.5;
const cz = (clamp0.minZ + clamp0.maxZ) * 0.5;
const baseMove = badProg.moves[0];

const intersectHit = checkActiveMoveClampCollision(
  { ...baseMove, x0: cx, y0: cy, z0: cz, x1: cx, y1: cy, z1: cz },
  baseProg.stockBounds,
  6.35,
  "A",
  "corner_l"
);
assert.equal(intersectHit?.state, "intersect", "Direct move inside clamp must return intersect");
assert.equal(intersectHit?.clampId, clamp0.id, "Intersect must identify matching clampId");
assert.equal(intersectHit?.clearanceMm, 0);

const nearHit = checkActiveMoveClampCollision(
  { ...baseMove, x0: clamp0.maxX + 6, y0: cy, z0: cz, x1: clamp0.maxX + 6, y1: cy, z1: cz },
  baseProg.stockBounds,
  6.35,
  "A",
  "corner_l"
);
assert.equal(nearHit?.state, "near", "Move within 6mm envelope must return near");
assert.ok(nearHit && nearHit.clearanceMm > 0 && nearHit.clearanceMm < 6, "Near clearance should be between 0 and 6mm");

const safeHit = checkActiveMoveClampCollision(
  { ...baseMove, x0: 0, y0: 40, z0: 0, x1: 0, y1: 40, z1: 0 },
  baseProg.stockBounds,
  6.35,
  "A",
  "corner_l"
);
assert.equal(safeHit, null, "Clear move well above stock must return null");

const vacHit = checkActiveMoveClampCollision(
  { ...baseMove, x0: cx, y0: cy, z0: cz, x1: cx, y1: cy, z1: cz },
  baseProg.stockBounds,
  6.35,
  "A",
  "vacuum"
);
assert.equal(vacHit, null, "Vacuum clamp style must not trigger corner clamp collision warning");
console.log("PASS [7/7]: Real-time active move clamp collision indicator (intersect, near, safe, vacuum)");

// 8. Validate LinuxCNC (.ngc) & Marlin (.gcode) post-processors + dialect detection
const linuxProg = buildGcodeToolpathProgram(
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  cncResult,
  "A",
  110,
  { postProcessor: "linuxcnc", finishStrategy: "raster", originMode: "corner", dustCollector: true }
);
assert.equal(getPostProcessorExtension("linuxcnc"), "ngc");
assert.ok(linuxProg.gcodeText.includes("G64 P0.05"), "LinuxCNC missing path blending G64");
assert.ok(linuxProg.gcodeText.includes("M2"), "LinuxCNC missing M2 end");
const marlinProg = buildGcodeToolpathProgram(
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  cncResult,
  "A",
  110,
  { postProcessor: "marlin", finishStrategy: "raster", originMode: "corner", dustCollector: true }
);
assert.equal(getPostProcessorExtension("marlin"), "gcode");
assert.ok(marlinProg.gcodeText.includes("M18"), "Marlin missing M18 stepper disable");
assert.equal(
  parseExternalGcodeFile(linuxProg.gcodeText, {
    sequence: "A",
    originMode: "corner",
    stockBounds: linuxProg.stockBounds,
    midX: 110,
    toolDiaMm: 6.35,
  }).postProcessor,
  "linuxcnc"
);
assert.equal(
  parseExternalGcodeFile(marlinProg.gcodeText, {
    sequence: "A",
    originMode: "corner",
    stockBounds: marlinProg.stockBounds,
    midX: 110,
    toolDiaMm: 6.35,
  }).postProcessor,
  "marlin"
);
console.log("PASS [8/10]: LinuxCNC (.ngc) & Marlin (.gcode) generation + parser detection");

// 9. Validate batch multi-origin G54-G59 export with M0 pauses (skipping hidden stocks)
const batchStocks = [
  {
    id: "s1",
    name: "Walnut Blank",
    woodId: "wood_walnut",
    lengthMm: 240,
    widthMm: 68,
    thicknessMm: 32,
    offsetX: 0,
    offsetZ: 0,
    rotationDeg: 0,
    isActive: true,
    visible: true,
    originCode: "G54" as const,
    clampStyle: "corner_l" as const,
  },
  {
    id: "s2",
    name: "Hidden Oak",
    woodId: "wood_oak",
    lengthMm: 240,
    widthMm: 68,
    thicknessMm: 32,
    offsetX: 0,
    offsetZ: 120,
    rotationDeg: 0,
    isActive: false,
    visible: false,
    originCode: "G55" as const,
    clampStyle: "corner_l" as const,
  },
  {
    id: "s3",
    name: "Cherry Blank",
    woodId: "wood_cherry",
    lengthMm: 240,
    widthMm: 68,
    thicknessMm: 30,
    offsetX: 280,
    offsetZ: 0,
    rotationDeg: 0,
    isActive: false,
    visible: true,
    originCode: "G56" as const,
    clampStyle: "low_profile" as const,
  },
];
const batch = buildBatchMultiOriginGcode(
  batchStocks,
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  "A",
  110,
  { postProcessor: "mach3", finishStrategy: "raster", originMode: "corner", dustCollector: true }
);
assert.equal(batch.stockCount, 2, "Hidden stock should be skipped in batch export");
assert.deepEqual(batch.origins, ["G54", "G56"]);
assert.ok(batch.gcodeText.includes("M0"), "Batch export must include M0 pause between origins");
assert.ok(batch.gcodeText.includes("G54") && batch.gcodeText.includes("G56"));
assert.ok(!batch.gcodeText.includes("Hidden Oak"), "Hidden stock must not appear in batch output");
console.log("PASS [9/10]: Batch G54-G59 export with M0 pauses (skips hidden stocks)");

// 10. Validate one-click Auto-Avoid clamps & stickout deflection physics
const avoidRes = autoAvoidClampCollisions(badProg, "corner_l", 22);
assert.ok(avoidRes.adjustedMoves >= 1, "Auto-Avoid must lift at least one colliding move");
const postAvoidReport = runGcodeCollisionCheck(avoidRes.program, undefined, undefined, "corner_l", 22);
assert.equal(postAvoidReport.clampHits, 0, "Auto-Avoid must clear all clamp collisions");

const shortStick = computeCncMachining({ ...DEFAULT_CNC_CALC_INPUT, stickoutMm: 16 }, sampleParams);
const longStick = computeCncMachining({ ...DEFAULT_CNC_CALC_INPUT, stickoutMm: 52 }, sampleParams);
assert.ok(
  longStick.toolDeflectionMm > shortStick.toolDeflectionMm,
  "Longer tool stickout must increase cantilever deflection"
);
assert.ok(shortStick.minWallThicknessMm > 0, "Min wall thickness must be positive");
console.log(
  `PASS [10/10]: Auto-Avoid cleared clamp hits (raised ${avoidRes.adjustedMoves} moves to Z${avoidRes.safeZMm}) + deflection (${shortStick.toolDeflectionMm}→${longStick.toolDeflectionMm}mm)`
);

// 11. Validate origin shift table headers, G10 L2 offsets, pauseBeforeFirstStock, and comment sanitization
const batchModalTest = buildBatchMultiOriginGcode(
  [batchStocks[0], batchStocks[2]],
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  "A",
  110,
  {
    postProcessor: "linuxcnc",
    finishStrategy: "raster",
    originMode: "corner",
    dustCollector: true,
    pauseBeforeFirstStock: true,
    pauseBetweenOrigins: true,
    emitG10ShiftHeaders: true,
    customPauseNote: "Probe Z(top); ok",
  }
);
assert.ok(batchModalTest.gcodeText.includes("ORIGIN SHIFT TABLE"), "Batch header missing origin shift table");
assert.ok(batchModalTest.gcodeText.includes("G10 L2 P1"), "Missing G10 L2 P1 shift header");
assert.ok(batchModalTest.gcodeText.includes("G10 L2 P3"), "Missing G10 L2 P3 shift header for G56");
assert.equal(batchModalTest.pauseCount, 2, "Expected 2 M0 pauses (before #1 and between #1/#2)");
assert.ok(batchModalTest.sections.length === 2, "Expected 2 origin section metadata entries");
assert.ok(batchModalTest.previewLines.length > 10, "Expected compact previewLines for modal");
assert.ok(!batchModalTest.gcodeText.includes("Z(top); ok"), "G-code comment chars in custom note must be sanitized");

const dupTest = buildBatchMultiOriginGcode(
  [batchStocks[0], { ...batchStocks[2], originCode: "G54" as const }],
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  "A",
  110,
  { postProcessor: "grbl" }
);
assert.deepEqual(dupTest.duplicateOrigins, ["G54"], "Should flag duplicate origin codes");
console.log("PASS [11/11]: Batch modal origin shift table, G10 L2 headers, M0 prompts & duplicate guard");

// 12. Validate per-origin dwell overrides (G4 P / Marlin G4 S) & monotonic spindle speed ramps
const rampTest = buildBatchMultiOriginGcode(
  [batchStocks[0], batchStocks[2]],
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  "A",
  110,
  {
    postProcessor: "grbl",
    defaultDwellSec: 2.0,
    perStockDwellSec: { s1: 1.5, s3: 4.0 },
    spindleRampEnabled: true,
    spindleRampSteps: 4,
    spindleRampDurationSec: 4.0,
  }
);
assert.ok(rampTest.gcodeText.includes("G4 P1.50"), "Missing s1 dwell G4 P1.50");
assert.ok(rampTest.gcodeText.includes("G4 P4.00"), "Missing s3 dwell G4 P4.00");
assert.equal(rampTest.sections[0].rampSteps.length, 4, "Expected 4 ramp steps");
for (let i = 1; i < rampTest.sections[0].rampSteps.length; i++) {
  assert.ok(
    rampTest.sections[0].rampSteps[i].rpm >= rampTest.sections[0].rampSteps[i - 1].rpm,
    "Spindle ramp steps must climb monotonically"
  );
}
assert.ok(rampTest.totalDwellSec > 10, `Expected combined ramp+dwell > 10s, got ${rampTest.totalDwellSec}`);

const marlinDwellTest = buildBatchMultiOriginGcode(
  [batchStocks[0]],
  sampleParams,
  undefined,
  DEFAULT_CNC_CALC_INPUT,
  "A",
  110,
  { postProcessor: "marlin", defaultDwellSec: 3.5, spindleRampEnabled: false }
);
assert.ok(marlinDwellTest.gcodeText.includes("G4 S3.5"), "Marlin dwell must format as G4 S3.5");
console.log(
  `PASS [12/12]: Per-origin dwell (G4 P / Marlin G4 S) & 4-step spindle ramps (${rampTest.totalDwellSec}s total)`
);
console.log("ALL G-CODE VERIFICATION CHECKS PASSED");

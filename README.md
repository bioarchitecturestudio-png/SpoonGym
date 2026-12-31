# SpoonGym — Generative Spoon Generator & Mach3 CNC Studio

**Local-first, open-source parametric woodcraft CAD/CAM studio for natural branch or regular billet stock, pole-free Catmull-Clark quad sculpting, lines-only surface textures, structural simulation, and double-sequence 3-axis Mach3 CNC machining.**

Built for woodworkers, product designers, makerspaces, luthiers, and CNC fabrication labs who want to move cleanly from **clamping a piece of wood on the table** to **precision-registered 3-axis spoon machining** directly in the browser — with zero required API keys, zero token burn, and full local privacy, whether running a desktop `3018` router or an industrial VFD gantry.

> **License & Language Convention:** **MIT Open Source** — free forever, with no paywalls, subscriptions, or cloud lock-in. Technical G-code labels and CAD controls use **English**; workshop setup sheets and operator safety guides include **Español de México**.

---

## Table of Contents
1. [Unified 01–06 Manufacturing Pipeline](#unified-0106-manufacturing-pipeline)
2. [Key Engineering Upgrades](#key-engineering-upgrades)
3. [Complete Feature Overview](#complete-feature-overview)
4. [Wood Structural Engineering Dataset](#wood-structural-engineering-dataset)
5. [Double-Sequence 3-Axis Mach3 Workflow](#double-sequence-3-axis-mach3-workflow)
6. [Complete Export Process Pack (06 Export)](#complete-export-process-pack-06-export)
7. [Tech Stack & Architecture](#tech-stack--architecture)
8. [Keyboard Shortcuts](#keyboard-shortcuts)
9. [Local Development](#local-development)
10. [Contributing](#contributing)

---

## Unified 01–06 Manufacturing Pipeline

Every entry point in the app — the top navigation bar, the floating **Workflow Pipeline** helper, the **System Pipeline** window, and the **Quick Guide** — follows the same six-stage order:

| Stage | Module | What You Control |
| :---: | :--- | :--- |
| **`01`** | **Stock & L-Clamps** | Choose rectangular hardwood blanks **or** cylindrical bark-branch sections (root, mid, and tip diameters + auto-skim pass). Configure **12 mm** or **18 mm** plywood 4-point corner L-clamps with exact screw hole coordinates on the Mach3 table. |
| **`02`** | **Vector 2D (1:1)** | Edit **Top** outline and **Front** elevation Bézier curves, dimensions, hanging holes, perforations, and engraving. Both views are sampled at `32 pts/segment` and synchronized directly to `03 3D Sculpt`. |
| **`03`** | **3D Quad Sculpt** | Refine a watertight, pole-free **Catmull-Clark subdivided quad mesh** using subdividing planes, 3D pull/push/pinch handles, remesh density, fillet/chamfer edges, and deterministic **lines-only texture patterning** (`Parallel Lines`, `Contour Iso`, `Hybrid Lines`, or `Off`). |
| **`04`** | **Simulate & Optimize** | Run Euler-Bernoulli cantilever bending stress, Hankinson anisotropic wood grain angle (`-45°..+45°`), deflection exaggeration, and material/mass optimization directly on hardwood PBR finishes. |
| **`05`** | **Mach3 CAM & Screw Checks** | Configure feeds/speeds, chipload, stepover, and multi-origin `G54–G59` setups. Inspect bright-red **corner L-clamp screw collision zones** in 3D and verify clearance warning comments inside `.tap` G-code. |
| **`06`** | **Export Process Pack** | Download individual formats or the complete pipeline-organized **`.zip`**: binary `.stl`, `.obj`, `.3mf`, **both fabrication diagrams** (Dimensioned Drawing SVG + Double-Sequence CNC Flip SVG & layered R12 DXF), Mach3 Seq A & B `.tap` G-code, printable Letter PDF shop sheet, JSON state, and manufacturing README. |

---

## Key Engineering Upgrades

- **Pole-Free Catmull-Clark Quad Subdivision (`src/geometry/quadSubdivEngine.ts`):** Every 3D spoon mesh is built from a closed, all-quad control cage with rounded quad end-caps and refined via Catmull-Clark subdivision (`maxValence: 4`, `minValence: 3`, zero polar pinch singularities at the tip, butt, or lateral rims, `openEdges: 0`, `nonManifoldEdges: 0`, Euler `V - E + F = 2`).
- **Exact 02 Vector 2D ↔ 03 3D Sculpt Sync:** `sculptMeshEngine.ts`, `spoon3DGenerator.ts`, and `surfacePatternEngine.ts` share unified `32`-sample Bézier curve evaluation, smooth endpoint interpolation (no hard tip/butt width jump), live `frontGeometry` elevation envelope blending (dragging Front view handles updates the 3D bowl depth, neck rise, and handle arch immediately), and exact radial chord-sag circumradius compensation (`1 / cos(π / baseR)`).
- **Lines-Only Texture Patterning (Differential Growth Removed):** Replaced differential growth with crisp, CNC-friendly deterministic line textures only — **Parallel Lines**, **Contour Iso**, and **Hybrid Lines** (parallel ribs paired with clean outer/mid iso-contour rings) — keeping SVG, DXF, 3D previews, and PDF spec sheets unified and lightweight.
- **Natural Bark Branches & 12/18 mm Plywood Corner L-Clamps:** Supports irregular cylindrical branch sections with root/mid/tip diameters and an auto-skim pass, plus visual 3D rendering of 12 mm and 18 mm plywood L-clamps with precise screw coordinates, bounding-box collision checks against bowl/toolpath geometry, bright-red 3D collision highlights, and `.tap` clearance warning comments.

---

## Complete Feature Overview

### 1. Parametric 3D Sculpting & Pole-Free Quad Mesh Engine
- **Pure-Quad Catmull-Clark Loft:** Smooth manifold transition from the concave bowl through the neck throat into the handle, with outward-facing CCW winding, welded seam normals, and zero extreme-side pole pinching.
- **Direct 3D Control Handles:** Switch between `Orbit`, `Pull/Push` (elevation sculpting), and `Pinch` (width flare/taper) directly on the 3D model.
- **Subdividing Planes & Trimming:** Add, reposition, delete, pinch, flare, thicken, or trim (`Trim L` / `Trim R`) cross-sectional planes along the spoon spine.
- **Ghosted Bowl Concavity Cutter:** Toggleable ovoid cutter preview to inspect lip clearance and internal hollow depth.
- **Branching Action History Tree:** Transparent floating history tree supporting non-destructive branches, ghost comparison, and instant rollback.

### 2. Minimalist Optical Rendering & Live Acrylic Opacity
Single-pass analytical GLSL shaders paired with cached procedural PBR hardwood maps:
- **Hardwood PBR & Acrylic Wood:** `Walnut`, `Cherry`, `Olivewood`, `Maple`, `Ash`, `Ebony`, and `Beech`. Lowering opacity below `100%` automatically switches to dual-pass clear-acrylic encased wood preview.
- **Studio Inspection Modes:** `Crystal Frosted`, `Terracotta Ghost`, `Hyper White`, `X-Ray Scan`, `Titanium`, `Clay`, `Strain Field` (FEA heatmap), and `Wireframe`.

### 3. Deterministic Lines-Only Surface Patterning
Mulberry32 PRNG (`seed`-driven) projects 2D carving vectors onto curved 3D spoon surfaces using finite-difference normals:
- **Modes:** `Parallel Lines` (angled harmonic waves), `Contour Iso` (nested silhouette contours), `Hybrid Lines` (parallel + outer/mid contour rings), and `Off`.
- **Zone Clipping & Rim Safety:** Target `Bowl`, `Handle`, or `Full` with `Space`, `Angle`, `Wave`, `Iso Rings`, `Rim Inset`, and `Width` controls.
- **4 Single-Draw-Call 3D Styles:** `Ridges` (raised bevel ribbons), `Groove` (flush V-bit engraving), `Laser` (hairline wireframe), and `Nodes` (plunge cadence markers).
- **Double-Sequence Visualizers:** Toggle `Back` (mirrored Sequence B underside relief) and `Stock` (CNC billet wireframe with 4 asymmetric registration dowel pins).

### 4. Structural Stress Simulation & Section Bending Analytics
Euler-Bernoulli cantilever beam mechanics ($M(x)$, $I_{xx} = \frac{b \cdot t^3}{12}$, $Z = \frac{b \cdot t^2}{6}$) coupled with Hankinson anisotropic grain strength ($E(\theta)$, $\text{MOR}(\theta)$) across 8 kiln-dried USDA *Wood Handbook* species:
- **3D Heatmaps:** Von Mises Stress, Signed Tension/Compression, and Safety Factor with iso-stress contour bands and elastic flex preview.
- **Floating Section Bending HUD:** Scrubbable longitudinal `σ(x)` & `M(x)` chart synced to a live 3D slicing ring, cross-section bowtie, neutral axis, and load arrow.

### 5. Garage-to-Industry 3-Axis CNC Chipload, Simulation & Mach3 Safety
- **Machine Presets:** `Desktop 3018 (0.3 kW)`, `Hobby Belt / Shapeoko (1.0 kW)`, `Prosumer Leadscrew / PrintNC (1.5 kW)`, and `Industrial 3-Axis VFD (3.0 kW)`.
- **Cutter Profiles:** `Ball Nose`, `Tapered Ball Nose`, `Upcut Spiral`, `Downcut Spiral`, `Compression`, and `60° V-Bit` with configurable stickout, diameter, and flute count.
- **Corner L-Clamp Screw Collision Safety:** Computes bounding boxes for 12 mm and 18 mm plywood L-clamps and screw zones, highlights intersections in **bright red** in 3D, and embeds clearance warning comments directly into Mach3 `.tap` files.
- **Animated Cutting Simulation & Multi-Origin Bay:** Heightfield wood removal (`Solid` / `X-Ray` / `Ghost`) with chip particles, removed cm³ telemetry, and clickable `G54–G59` blanks.
- **Post-Processors:** Mach3 (`.tap`), GRBL, MASSO, LinuxCNC (`.ngc`), and Marlin (`.gcode`) with layer-by-layer trace, floating Mach3 DRO, and external G-code import.

### 6. Project Workspace, Library & Documentation Aids
- **Starter Presets, Local Library & Design Log:** Save, duplicate, and inspect designs locally with safe prototype-stripped JSON import/export.
- **QR Fabrication Cards & Procedural PDF Plates:** Seed-based multi-page A4 comparison plates and printable 1-page Letter Mach3 shop travelers (English labels + Español de México operator checklists).

---

## Wood Structural Engineering Dataset

Kiln-dried (`~12% MC`) mechanical & CNC machinability benchmarks derived from USDA *Wood Handbook* data:

| Species | Botanical | Density (kg/m³) | Janka (lbf / N) | $E_L$ (GPa) | $G_{LR}$ (GPa) | MOR (MPa) | Comp $\parallel$ (MPa) | Shear $\parallel$ (MPa) | Target Chip (mm)* | Burn Risk | Tear-Out |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Walnut** | *Juglans nigra* | 650 | 1010 / 4490 | 11.6 | 0.85 | 101 | 52.3 | 9.4 | 0.055–0.19 | Low | Low |
| **Maple** | *Acer saccharum* | 710 | 1450 / 6450 | 12.6 | 0.94 | 109 | 54.0 | 16.1 | 0.060–0.20 | High | Med |
| **Cherry** | *Prunus serotina* | 580 | 950 / 4230 | 10.3 | 0.79 | 85 | 49.0 | 11.7 | 0.065–0.22 | High | Low |
| **Olivewood** | *Olea europaea* | 880 | 2710 / 12050 | 14.8 | 1.18 | 115 | 64.5 | 15.6 | 0.040–0.14 | Med | High |
| **White Ash** | *Fraxinus americana* | 670 | 1320 / 5870 | 12.0 | 0.89 | 103 | 51.1 | 13.2 | 0.055–0.19 | Low | Med |
| **White Oak** | *Quercus alba* | 750 | 1360 / 6050 | 12.3 | 0.88 | 99 | 51.3 | 13.8 | 0.050–0.175 | Med | Med |
| **Beech** | *Fagus sylvatica* | 720 | 1450 / 6460 | 11.9 | 0.92 | 104 | 53.0 | 14.0 | 0.055–0.185 | Med | Low |
| **Ebony** | *Diospyros crassiflora* | 1050 | 3080 / 13700 | 16.9 | 1.48 | 158 | 79.0 | 17.1 | 0.025–0.095 | High | High |

*\*Reference chipload per tooth for a 6.35 mm (1/4") 2-flute spiral bit; dynamically scaled in the app for selected tool diameter, bit profile, and machine rigidity.*

---

## Double-Sequence 3-Axis Mach3 Workflow

1. **Stage 01 — Hold Stock & Mount Clamps:** Secure a kiln-dried rectangular blank or cylindrical bark-branch section using **12 mm or 18 mm plywood 4-point corner L-clamps**. For bark branches, record root/mid/tip diameters and enable the **auto-skim pass**.
2. **Stage 02 — Verify 2D Silhouette & Elevation:** Confirm Top and Front Bézier vectors fit cleanly inside the safe zone between the 4 clamp screw coordinates.
3. **Stage 03 — Sculpt & Texture:** Shape the pole-free quad mesh and apply `Parallel Lines`, `Contour Iso`, or `Hybrid Lines` relief textures.
4. **Stage 04 — Validate Stress & Grain:** Check Euler-Bernoulli safety factors and Hankinson grain alignment.
5. **Stage 05 — Run Mach3 Collision Check & Seq A (Top Face):** Review bright-red screw clearance alerts, inspect `.tap` header comments, drill 4 asymmetric dowel pin holes (`REG_PINS`), rough/finish the concave bowl, engrave line reliefs (`SEQ_A_PARALLEL`, `SEQ_A_CONTOUR_ISO`), and score the perimeter (`SEQ_A_CUT`).
6. **Flip Around Y-Axis & Run Seq B (Back Face):** Re-seat the blank on the registration pins, carve the ergonomic underside spine relief, and cut the final perimeter (`SEQ_B_CUT`) leaving holding tabs.
7. **Post-Process:** Release tabs, sand following the species grit guide, and cure with food-safe tung oil or beeswax/mineral oil.

---

## Complete Export Process Pack (`06 Export`)

The **Complete Manufacturing ZIP** organizes every artifact by process stage:

```text
<design_id>_manufacturing_package.zip
├── 01_Stock_And_Fixtures/
│   └── fixture_metadata.json          # Stock bounds, 12/18 mm corner L-clamp spec & quad mesh stats
├── 02_Vector_Diagrams/
│   ├── 01_design_drawings.svg         # Diagram 1: Dimensioned technical engineering drawing (mm)
│   ├── 02_double_sequence_cnc.svg     # Diagram 2: Double-sequence CNC flip (Seq A/B + pins + lines)
│   ├── design_vector.svg              # Clean 1:1 Bézier silhouette for laser/CAM
│   ├── design.dxf                     # Single-layer AutoCAD R12 DXF outline
│   └── design_cnc_double_sequence.dxf # Layered R12 DXF (STOCK_BLOCK, REG_PINS, SEQ_A_CUT, SEQ_A_PARALLEL, SEQ_A_CONTOUR_ISO, SEQ_B_CUT)
├── 03_3D_Mesh_STL/
│   ├── spoon_quad_subdiv_zup.stl      # Binary IEEE-754 STL (mm, Z-up, pole-free Catmull-Clark quads)
│   ├── spoon_quad_subdiv.obj          # Wavefront OBJ (mm, Z-up)
│   └── spoon_quad_subdiv.3mf          # 3MF archive (mm, Z-up)
├── 04_GCode/
│   ├── seqA_mach3.tap                 # Mach3 Sequence A G-code with L-clamp screw clearance warnings
│   └── seqB_mach3.tap                 # Mach3 Sequence B G-code with L-clamp screw clearance warnings
└── 05_Documentation/
    ├── design_state.json              # Canonical DesignState for deterministic reload
    ├── mach3_shop_sheet.pdf           # Printable Letter Mach3 shop traveler (ENG / ESP-MX)
    ├── metadata.json                  # Physical params, bounding box, mesh & tooling metadata
    └── README_MANUFACTURING.txt       # Complete workshop process & safety summary
```

Every file above is also individually downloadable directly from the **`06 Export`** modal.

---

## Tech Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Zustand, Lucide Icons, Motion, Recharts
- **3D Rendering:** Three.js `r186` (analytical GLSL optical/acrylic/FEA shaders, procedural PBR CanvasTextures, `RoomEnvironment` PMREM reflections, on-demand rendering)
- **Export & Utilities:** `jsPDF` (lazy-loaded), `jszip`, `qrcode`, `zod`
- **Key Modules:**
  - `src/geometry/quadSubdivEngine.ts` — Pole-free closed all-quad control cage & Catmull-Clark subdivision engine
  - `src/geometry/sculptMeshEngine.ts` — 1:1 `topGeometry` + `frontGeometry` synced loft, curvature-adaptive CDF, chord-sag compensation, Taubin fairing & fillet/chamfer
  - `src/geometry/spoon3DGenerator.ts` — Unified 32-sample parametric 3D generator using pole-free quad subdivision
  - `src/geometry/topoMeshOverlay3D.ts` — Pure quad-flow wireframe, iso-elevation contours & sharp edge overlay
  - `src/geometry/surfacePatternEngine.ts` — Deterministic Mulberry32 **lines-only** texture generator (`parallel` & `contour_iso`), double-sequence SVG & 6-layer R12 DXF exporters
  - `src/geometry/patternMeshBuilder.ts` — Single-draw-call merged 3D ridges, grooves, laser wire, plunge dots & CNC stock cage
  - `src/analysis/stressField3D.ts` & `src/geometry/grainFlow3D.ts` — Euler-Bernoulli stress & Hankinson anisotropic wood grain solver
  - `src/analysis/cncMachiningCalculator.ts` & `src/analysis/gcodeToolpathEngine.ts` — Chipload physics, Mach3 `.tap`/`.nc` generator, built-in corner L-clamp screw collision checks & warning comment injection
  - `src/export/exportEngine.ts` — Unified `01–05` ZIP process pack, SVG/DXF, `.stl`/`.obj`/`.3mf`, Seq A/B `.tap`, lazy PDF shop sheet & JSON exporters
  - `src/export/mesh3DExportEngine.ts` — IEEE-754 binary STL, OBJ, 3MF & shop-pack builders
  - `src/export/mach3ShopSheetPdf.ts` & `src/export/proceduralPdfGenerator.ts` — Bilingual Mach3 shop traveler & seeded line-texture comparison plates
  - `src/components/amiga/AmigaWorkbenchMenuBar.tsx` — Unified `01 Stock` → `06 Export` top navigation bar
  - `src/components/modals/ExportModal.tsx` — Full `06 Export` process pack modal
  - `src/components/viewport/ThreeDStudioViewport.tsx` — Unified WebGL studio, 12/18 mm plywood L-clamps, red screw collision zones, cutting simulation & docked controls

---

## Keyboard Shortcuts

| Keys | Action |
| :--- | :--- |
| `1` / `2` / `3` / `4` | Switch camera to Iso, Top, Side, or Front |
| `O` / `P` / `N` | Switch sculpt tool to Orbit, Pull/Push, or Pinch |
| `W` | Toggle Hankinson **Grain Stress** overlay on wood render |
| `S` | Toggle permanent **Section View** HUD |
| `H` | Collapse or expand the bottom control dock |
| `?` | Open or close the **Quick Guide** & shortcut sheet |

---

## Local Development

```bash
# Install dependencies
npm install

# Start local dev server (Express + Vite on port 3000)
npm run dev

# Type-check TypeScript
npm run lint

# Run automated verification checks (G-code + Hankinson/shortcuts)
npm run test:gcode
npm run test:app

# Build for production
npm run build

# Run production build
npm start
```

---

## Contributing

Pull requests, new hardwood species benchmarks, post-processor modules, and UX refinements are warmly welcome under the **MIT License**.

For collaborations, educational partnerships, or custom industrial CAD/CAM deployments of **SpoonGym**, use the in-app **Request Premium Service** form or open an issue on GitHub.
